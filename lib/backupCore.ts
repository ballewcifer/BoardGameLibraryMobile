/**
 * The database half of Export / Import Backup, kept free of Expo imports so it
 * can be exercised directly against a plain SQLite database in a test.
 * lib/backup.ts wraps it with the file picker, sharing and cover-photo I/O.
 *
 * A backup carries the whole library — every game row, the collections and
 * which games are in them — plus friends, plays, loans and per-game
 * customisations. Restoring therefore works on a device that has never synced
 * with BoardGameGeek (and recovers games that were added individually and
 * aren't in a BGG collection, which a re-sync could never bring back).
 */

export interface SqlDb {
  getAllSync<T = any>(sql: string, params?: any[]): T[];
  getFirstSync<T = any>(sql: string, params?: any[]): T | null;
  runSync(sql: string, params?: any[]): { lastInsertRowId: number };
}

export const BACKUP_VERSION = 6;

export interface ImportResult {
  games:          number;
  collections:    number;
  members:        number;
  plays:          number;
  loans:          number;
  customisations: number;
  /** Friend groups added (groups already here by name are left alone, only gaining missing friends). */
  groups:         number;
  /** Already on this device, or not importable. */
  skipped:        number;
  /** Plays / loans / customisations whose game isn't on this device. */
  noGame:         number;
}

function nowIso(): string {
  return new Date().toISOString().slice(0, 19);
}

// ── Export ────────────────────────────────────────────────────────────────────

/** Everything in the backup that comes straight from the database. The
 * customisations still carry `image_path` so the caller can embed the photo,
 * then must drop it (the path means nothing on another device). */
export function collectTables(db: SqlDb) {
  const members = db.getAllSync('SELECT * FROM users ORDER BY id');

  // Full rows for every game. image_path is device-local, so it's dropped —
  // custom cover photos travel with the customisations below.
  const games = db.getAllSync<any>('SELECT * FROM games ORDER BY bgg_id');
  for (const g of games) delete g.image_path;

  const collections = db.getAllSync('SELECT * FROM collections ORDER BY id');
  const game_collections = db.getAllSync('SELECT game_id, collection_id FROM game_collections');

  const plays = db.getAllSync(
    'SELECT plays.*, games.name AS game_name FROM plays ' +
    'LEFT JOIN games ON games.bgg_id = plays.game_id ' +
    'ORDER BY plays.played_at DESC'
  );

  const loans = db.getAllSync(
    'SELECT loans.*, games.name AS game_name, ' +
    '       users.first_name, users.last_name ' +
    'FROM loans ' +
    'LEFT JOIN games ON games.bgg_id = loans.game_id ' +
    'LEFT JOIN users ON users.id     = loans.user_id ' +
    'ORDER BY loans.checked_out_at DESC'
  );

  const customisations = db.getAllSync<any>(
    'SELECT bgg_id, name, tags, is_favorite, has_insert, is_unplayed, ' +
    '       my_comment, my_rating, best_players, is_cooperative, manual_fields, image_path, ' +
    '       own, bgg_status ' +
    'FROM games ' +
    'WHERE tags IS NOT NULL OR is_favorite = 1 OR has_insert = 1 OR is_unplayed = 1 ' +
    '   OR my_comment IS NOT NULL OR my_rating IS NOT NULL ' +
    '   OR best_players IS NOT NULL OR is_cooperative IS NOT NULL OR image_path IS NOT NULL ' +
    "   OR own = 0 OR (bgg_status IS NOT NULL AND bgg_status != 'own')"
  );

  // Groups of friends. Members go by name, not id, since ids differ between devices.
  const friend_groups = db.getAllSync<{ id: number; name: string; created_at: string }>(
    'SELECT * FROM friend_groups ORDER BY id').map(g => ({
      name: g.name,
      created_at: g.created_at,
      members: db.getAllSync<{ first_name: string; last_name: string }>(
        'SELECT users.first_name, users.last_name FROM friend_group_members ' +
        'JOIN users ON users.id = friend_group_members.user_id WHERE friend_group_members.group_id = ? ' +
        'ORDER BY users.id', [g.id]),
    }));

  return { members, games, collections, game_collections, plays, loans, customisations, friend_groups };
}

// ── Import ────────────────────────────────────────────────────────────────────

/**
 * Merge a parsed backup into the database. Never overwrites a game row that is
 * already on the device (a fresh BGG sync is newer); it only fills in games
 * that are missing, then re-applies the user's own data on top.
 *
 * `imagePaths` maps bgg_id → the on-device file a restored cover photo was
 * written to (done by the caller, since it needs the file system).
 */
export function restoreTables(
  db: SqlDb, data: any, imagePaths: Record<number, string> = {},
): ImportResult {
  const counts: ImportResult = {
    games: 0, collections: 0, members: 0, plays: 0, loans: 0, customisations: 0, groups: 0, skipped: 0, noGame: 0,
  };
  const gameExists = (id: number) =>
    !!db.getFirstSync('SELECT bgg_id FROM games WHERE bgg_id = ?', [id]);

  // ── Games ────────────────────────────────────────────────────────────────
  // First, so everything below can find them. Columns come from the live
  // schema, so a backup from a different app version still imports the fields
  // both sides know about. Backups before v5 only carried manually added games
  // (negative bgg_id), under `manual_games`.
  const gameCols = new Set(
    db.getAllSync<{ name: string }>('PRAGMA table_info(games)').map(c => c.name));
  const incoming: any[] = Array.isArray(data.games) ? data.games : (data.manual_games ?? []);
  for (const g of incoming) {
    if (typeof g.bgg_id !== 'number' || !g.name) { counts.skipped++; continue; }
    if (gameExists(g.bgg_id)) continue;   // already here — not a skip, nothing lost
    const cols = Object.keys(g).filter(k => gameCols.has(k) && k !== 'image_path');
    db.runSync(
      `INSERT INTO games (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      cols.map(k => g[k] ?? null)
    );
    counts.games++;
  }

  // ── Members ──────────────────────────────────────────────────────────────
  // Map old IDs → new IDs so loans/collections can reference the right users.
  const userIdMap: Record<number, number> = {};
  for (const m of (data.members ?? [])) {
    const existing = db.getFirstSync<{ id: number }>(
      'SELECT id FROM users WHERE first_name = ? AND last_name = ?',
      [m.first_name, m.last_name]
    );
    if (existing) {
      userIdMap[m.id] = existing.id;
      if (m.is_favorite) db.runSync('UPDATE users SET is_favorite = 1 WHERE id = ?', [existing.id]);
      counts.skipped++;
    } else {
      const r = db.runSync(
        'INSERT INTO users (first_name, last_name, bgg_username, created_at, is_favorite) VALUES (?, ?, ?, ?, ?)',
        [m.first_name, m.last_name, m.bgg_username ?? null, m.created_at ?? nowIso(), m.is_favorite ? 1 : 0]
      );
      userIdMap[m.id] = r.lastInsertRowId;
      counts.members++;
    }
  }

  // ── Friend groups ────────────────────────────────────────────────────────
  // A group with the same name already here keeps its own members and only gains the missing
  // ones; nothing is ever removed.
  for (const g of (data.friend_groups ?? [])) {
    if (!g?.name) continue;
    let gid = db.getFirstSync<{ id: number }>(
      'SELECT id FROM friend_groups WHERE name = ? COLLATE NOCASE', [g.name])?.id;
    if (gid == null) {
      gid = db.runSync('INSERT INTO friend_groups (name, created_at) VALUES (?, ?)',
        [g.name, g.created_at ?? nowIso()]).lastInsertRowId;
      counts.groups++;
    }
    for (const m of (g.members ?? [])) {
      const u = db.getFirstSync<{ id: number }>(
        'SELECT id FROM users WHERE first_name = ? AND last_name = ?', [m.first_name, m.last_name]);
      if (u) db.runSync('INSERT OR IGNORE INTO friend_group_members (group_id, user_id) VALUES (?, ?)', [gid, u.id]);
    }
  }

  // ── Collections and which games are in them ──────────────────────────────
  const collIdMap: Record<number, number> = {};
  for (const c of (data.collections ?? [])) {
    const existing = c.bgg_username
      ? db.getFirstSync<{ id: number }>('SELECT id FROM collections WHERE bgg_username = ? COLLATE NOCASE ORDER BY id LIMIT 1', [c.bgg_username])
      : db.getFirstSync<{ id: number }>('SELECT id FROM collections WHERE name = ? AND bgg_username IS NULL', [c.name]);
    if (existing) {
      collIdMap[c.id] = existing.id;
    } else {
      const r = db.runSync(
        'INSERT INTO collections (name, bgg_username, created_at, last_synced, owner_user_id) ' +
        'VALUES (?, ?, ?, ?, ?)',
        [c.name, c.bgg_username ?? null, c.created_at ?? nowIso(), c.last_synced ?? null,
         c.owner_user_id != null ? (userIdMap[c.owner_user_id] ?? null) : null]
      );
      collIdMap[c.id] = r.lastInsertRowId;
      counts.collections++;
    }
  }
  for (const gc of (data.game_collections ?? [])) {
    const collectionId = collIdMap[gc.collection_id];
    if (collectionId == null || !gameExists(gc.game_id)) continue;
    db.runSync(
      'INSERT OR IGNORE INTO game_collections (game_id, collection_id) VALUES (?, ?)',
      [gc.game_id, collectionId]
    );
  }

  // ── Plays ────────────────────────────────────────────────────────────────
  for (const p of (data.plays ?? [])) {
    const exists = db.getFirstSync(
      'SELECT id FROM plays WHERE game_id = ? AND played_at = ?',
      [p.game_id, p.played_at]
    );
    if (exists) { counts.skipped++; continue; }
    if (!gameExists(p.game_id)) { counts.noGame++; continue; }
    db.runSync(
      'INSERT INTO plays (game_id, played_at, player_names, winner, notes, duration_minutes, scores) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?)',
      [p.game_id, p.played_at, p.player_names ?? null, p.winner ?? null,
       p.notes ?? null, p.duration_minutes ?? null, p.scores ?? null]
    );
    counts.plays++;
  }

  // ── Loans ────────────────────────────────────────────────────────────────
  for (const l of (data.loans ?? [])) {
    const mappedUserId = userIdMap[l.user_id] ?? l.user_id;
    const exists = db.getFirstSync(
      'SELECT id FROM loans WHERE game_id = ? AND checked_out_at = ?',
      [l.game_id, l.checked_out_at]
    );
    if (exists) { counts.skipped++; continue; }
    if (!gameExists(l.game_id)) { counts.noGame++; continue; }
    db.runSync(
      'INSERT INTO loans (game_id, user_id, checked_out_at, returned_at, due_date, notes) ' +
      'VALUES (?, ?, ?, ?, ?, ?)',
      [l.game_id, mappedUserId, l.checked_out_at, l.returned_at ?? null,
       l.due_date ?? null, l.notes ?? null]
    );
    counts.loans++;
  }

  // ── Game customisations ──────────────────────────────────────────────────
  for (const c of (data.customisations ?? [])) {
    if (!gameExists(c.bgg_id)) { counts.noGame++; continue; }
    db.runSync(
      'UPDATE games SET tags = ?, is_favorite = ?, has_insert = ?, is_unplayed = ?, ' +
      '  my_comment = ?, my_rating = ?, best_players = ?, is_cooperative = ?, ' +
      '  manual_fields = ?, image_path = COALESCE(?, image_path), ' +
      '  own = COALESCE(?, own), bgg_status = COALESCE(?, bgg_status) ' +
      'WHERE bgg_id = ?',
      [c.tags ?? null, c.is_favorite ?? 0, c.has_insert ?? 0, c.is_unplayed ?? 0,
       c.my_comment ?? null, c.my_rating ?? null, c.best_players ?? null,
       c.is_cooperative ?? null, c.manual_fields ?? null, imagePaths[c.bgg_id] ?? null,
       c.own ?? null, c.bgg_status ?? null,
       c.bgg_id]
    );
    counts.customisations++;
  }

  // A game that already has plays is, by definition, played — never let a
  // restored "unplayed" mark contradict the play log.
  db.runSync('UPDATE games SET is_unplayed = 0 WHERE is_unplayed = 1 AND bgg_id IN (SELECT game_id FROM plays)');

  return counts;
}

/** The text for the "Import complete" dialog — one place, so every screen that
 * offers Import Backup reports the same thing. */
export function summarizeImport(c: ImportResult): string {
  const lines = [
    `Games: +${c.games}`,
    `Friends: +${c.members}`,
    `Plays: +${c.plays}`,
    `Loans: +${c.loans}`,
    `Game details applied: ${c.customisations}`,
    ...(c.groups > 0 ? [`Friend groups: +${c.groups}`] : []),
    `Already here / skipped: ${c.skipped}`,
  ];
  if (c.noGame > 0) {
    lines.push(
      '',
      `${c.noGame} play, loan or detail record${c.noGame === 1 ? '' : 's'} belong to games that are not ` +
      'in this library, so they were not imported. This backup was made before backups included ' +
      'the game list. Sync with BoardGameGeek, then import it again.',
    );
  }
  return lines.join('\n');
}
