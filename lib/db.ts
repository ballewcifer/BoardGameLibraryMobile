import * as SQLite from 'expo-sqlite';
import type { Game, User, Loan, Play, Stats, FriendGroup } from './types';

let _db: SQLite.SQLiteDatabase | null = null;

export function getDb(): SQLite.SQLiteDatabase {
  if (!_db) _db = SQLite.openDatabaseSync('library.db');
  return _db;
}

export function nowIso(): string {
  return new Date().toISOString().slice(0, 19).replace('T', 'T');
}

// ── Schema ────────────────────────────────────────────────────────────────────

export function fixProtocolRelativeUrls(): void {
  const db = getDb();
  db.runSync("UPDATE games SET thumbnail_url = 'https:' || thumbnail_url WHERE thumbnail_url LIKE '//%'");
  db.runSync("UPDATE games SET image_url     = 'https:' || image_url     WHERE image_url     LIKE '//%'");
}

export function initDb(): void {
  const db = getDb();
  db.execSync(`
    CREATE TABLE IF NOT EXISTS games (
      bgg_id        INTEGER PRIMARY KEY,
      name          TEXT NOT NULL,
      year          INTEGER,
      image_url     TEXT,
      thumbnail_url TEXT,
      image_path    TEXT,
      min_players   INTEGER,
      max_players   INTEGER,
      min_playtime  INTEGER,
      max_playtime  INTEGER,
      playing_time  INTEGER,
      min_age       INTEGER,
      weight        REAL,
      avg_rating    REAL,
      my_rating     REAL,
      description   TEXT,
      categories    TEXT,
      mechanics     TEXT,
      designers     TEXT,
      publishers    TEXT,
      best_players  TEXT,
      my_comment    TEXT,
      own           INTEGER DEFAULT 1,
      last_synced   TEXT,
      is_favorite   INTEGER DEFAULT 0,
      has_insert    INTEGER DEFAULT 0,
      is_expansion  INTEGER DEFAULT 0,
      tags          TEXT,
      manual_fields TEXT
    );
    CREATE TABLE IF NOT EXISTS users (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name  TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS loans (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id        INTEGER NOT NULL REFERENCES games(bgg_id) ON DELETE CASCADE,
      user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      checked_out_at TEXT NOT NULL,
      returned_at    TEXT,
      due_date       TEXT,
      notes          TEXT
    );
    CREATE TABLE IF NOT EXISTS plays (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id          INTEGER NOT NULL REFERENCES games(bgg_id) ON DELETE CASCADE,
      played_at        TEXT NOT NULL,
      player_names     TEXT,
      winner           TEXT,
      notes            TEXT,
      duration_minutes INTEGER,
      scores           TEXT
    );
    CREATE TABLE IF NOT EXISTS collections (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      name         TEXT NOT NULL,
      bgg_username TEXT UNIQUE,
      created_at   TEXT,
      last_synced  TEXT
    );
    CREATE TABLE IF NOT EXISTS game_collections (
      game_id       INTEGER NOT NULL REFERENCES games(bgg_id) ON DELETE CASCADE,
      collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      PRIMARY KEY (game_id, collection_id)
    );
    CREATE TABLE IF NOT EXISTS friend_groups (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS friend_group_members (
      group_id INTEGER NOT NULL REFERENCES friend_groups(id) ON DELETE CASCADE,
      user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (group_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_gc_collection ON game_collections(collection_id);
    CREATE INDEX IF NOT EXISTS idx_gc_game       ON game_collections(game_id);
    PRAGMA foreign_keys = ON;
  `);
  // Migration: optional BGG username on a friend (reference only for now).
  try {
    db.execSync('ALTER TABLE users ADD COLUMN bgg_username TEXT');
  } catch (e) {
    // column already exists — ignore
  }
  // Migration: favourite friends, listed first everywhere friends are picked.
  try {
    db.execSync('ALTER TABLE users ADD COLUMN is_favorite INTEGER DEFAULT 0');
  } catch (e) {
    // column already exists — ignore
  }
  // Migration: a collection can be "claimed" by a member (its owner).
  try {
    db.execSync('ALTER TABLE collections ADD COLUMN owner_user_id INTEGER');
  } catch (e) {
    // column already exists — ignore
  }
  // Migration: 1 = cooperative, 0 = competitive, NULL = unset.
  try {
    db.execSync('ALTER TABLE games ADD COLUMN is_cooperative INTEGER');
  } catch (e) {
    // column already exists — ignore
  }
  // Migration: which base game this game is an expansion of (BGG-derived,
  // not manually editable — see lib/bgg.ts's baseGameLink()).
  try {
    db.execSync('ALTER TABLE games ADD COLUMN base_game_id INTEGER');
    db.execSync('ALTER TABLE games ADD COLUMN base_game_name TEXT');
  } catch (e) {
    // columns already exist — ignore
  }
  // Migration: BGG's collection status (own, wishlist, fortrade, etc).
  try {
    db.execSync('ALTER TABLE games ADD COLUMN bgg_status TEXT');
  } catch (e) {
    // column already exists — ignore
  }
  // Migration: 1 = the user marked this game "not played yet". Opt-in and
  // manual (a game with no plays is NOT flagged automatically — the user may
  // have played it before installing the app); cleared automatically the
  // moment a play is logged for it.
  try {
    db.execSync('ALTER TABLE games ADD COLUMN is_unplayed INTEGER DEFAULT 0');
  } catch (e) {
    // column already exists — ignore
  }
}

// ── Games ─────────────────────────────────────────────────────────────────────

export function upsertGame(g: Pick<Game, 'bgg_id' | 'name'> & Partial<Game>): void {
  const db = getDb();
  // my_rating/my_comment/best_players are never sourced from BGG — COALESCE keeps
  // a re-sync from wiping them out when the caller omits those fields.
  // is_cooperative is auto-derived from BGG mechanics on every sync, but is
  // sticky once set — COALESCE(existing, incoming) keeps whatever's already
  // there (whether auto-derived earlier or manually overridden) and only
  // fills it in from the new value if it was previously unset.
  // bgg_status: some callers (e.g. adding a game from BGG while logging a
  // play) don't know/set a collection status at all — COALESCE keeps an
  // existing game's real status from being silently wiped to NULL by those.

  db.runSync(
    `INSERT INTO games (bgg_id,name,year,image_url,thumbnail_url,min_players,max_players,
      min_playtime,max_playtime,playing_time,min_age,weight,avg_rating,my_rating,
      description,categories,mechanics,designers,publishers,best_players,my_comment,
      own,last_synced,is_expansion,is_cooperative,base_game_id,base_game_name,bgg_status)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(bgg_id) DO UPDATE SET
       name=excluded.name, year=excluded.year, image_url=excluded.image_url,
       thumbnail_url=excluded.thumbnail_url, min_players=excluded.min_players,
       max_players=excluded.max_players, min_playtime=excluded.min_playtime,
       max_playtime=excluded.max_playtime, playing_time=excluded.playing_time,
       min_age=excluded.min_age, weight=excluded.weight, avg_rating=excluded.avg_rating,
       my_rating=COALESCE(excluded.my_rating, my_rating), description=excluded.description,
       categories=excluded.categories, mechanics=excluded.mechanics,
       designers=excluded.designers, publishers=excluded.publishers,
       best_players=COALESCE(excluded.best_players, best_players),
       my_comment=COALESCE(excluded.my_comment, my_comment),
       own=excluded.own, last_synced=excluded.last_synced, is_expansion=excluded.is_expansion,
       is_cooperative=COALESCE(is_cooperative, excluded.is_cooperative),
       base_game_id=excluded.base_game_id, base_game_name=excluded.base_game_name,
       bgg_status=COALESCE(excluded.bgg_status, bgg_status)`,
    [g.bgg_id,g.name,g.year??null,g.image_url??null,g.thumbnail_url??null,
     g.min_players??null,g.max_players??null,g.min_playtime??null,g.max_playtime??null,
     g.playing_time??null,g.min_age??null,g.weight??null,g.avg_rating??null,
     g.my_rating??null,g.description??null,g.categories??null,g.mechanics??null,
     g.designers??null,g.publishers??null,g.best_players??null,g.my_comment??null,
     g.own??1,nowIso(),g.is_expansion??0,g.is_cooperative??null,
     g.base_game_id??null,g.base_game_name??null,g.bgg_status??null]
  );
}

export function setCooperative(bggId: number, value: 0 | 1 | null): void {
  getDb().runSync('UPDATE games SET is_cooperative = ? WHERE bgg_id = ?', [value, bggId]);
}

/** Games in the library that are expansions of the given base game. */
export function listExpansionsOf(baseGameId: number): Game[] {
  return getDb().getAllSync<Game>(
    `SELECT * FROM games WHERE base_game_id = ? ORDER BY ${NAME_SORT_KEY}`,
    [baseGameId]
  );
}

// BGG's own collection sort ignores a leading "The", "A", or "An" when
// alphabetizing titles (e.g. "The Castles of Burgundy" sorts under "C") —
// match that instead of a plain alphabetical sort.
const NAME_SORT_KEY = `CASE
    WHEN name LIKE 'The %' THEN SUBSTR(name, 5)
    WHEN name LIKE 'An %'  THEN SUBSTR(name, 4)
    WHEN name LIKE 'A %'   THEN SUBSTR(name, 3)
    ELSE name
  END COLLATE NOCASE`;

/**
 * status overrides ownedOnly when given:
 *   undefined       — respect ownedOnly (default behavior, unchanged).
 *   'all'           — every game regardless of own/bgg_status.
 *   a bgg.BggStatus value (e.g. 'wishlist', 'fortrade') — only games
 *   currently tagged with that BGG collection status.
 */
// `status` accepts a single value (back-compat) or an array for a multi-
// select filter (e.g. ['wishlist', 'fortrade'] — match any of them).
// 'owned' means own = 1 (the authoritative ownership flag — works even for
// legacy rows with no bgg_status set); 'all' means no status filtering at
// all, and overrides every other value if present alongside them.
export function listGames(search = '', ownedOnly = true, status?: string | string[]): Game[] {
  const db = getDb();
  const statuses = status == null ? [] : (Array.isArray(status) ? status : [status]);
  let where = ownedOnly ? 'own = 1' : '1';
  const params: any[] = [];
  if (statuses.length) {
    if (statuses.includes('all')) {
      where = '1';
    } else {
      const conditions: string[] = [];
      if (statuses.includes('owned')) conditions.push('own = 1');
      const flags = statuses.filter(s => s !== 'owned' && s !== 'all');
      if (flags.length) {
        conditions.push(`bgg_status IN (${flags.map(() => '?').join(',')})`);
        params.push(...flags);
      }
      where = conditions.length ? conditions.join(' OR ') : (ownedOnly ? 'own = 1' : '1');
    }
  }
  if (search) {
    return db.getAllSync<Game>(
      `SELECT * FROM games WHERE ${where} AND name LIKE ? ORDER BY ${NAME_SORT_KEY}`,
      [...params, `%${search}%`]
    );
  }
  return db.getAllSync<Game>(`SELECT * FROM games WHERE ${where} ORDER BY ${NAME_SORT_KEY}`, params);
}

/** The `own` flag to save when adding a game with the chosen status. With no status chosen, a
 * game that's already in the library keeps its ownership (re-adding never un-owns it); a new
 * one is simply not marked as owned. */
export function ownFlagFor(bggId: number, status: string | null): number {
  if (status) return status === 'own' ? 1 : 0;
  return getGame(bggId)?.own ?? 0;
}

export function getGame(bggId: number): Game | null {
  return getDb().getFirstSync<Game>('SELECT * FROM games WHERE bgg_id = ?', [bggId]);
}

export function deleteGame(bggId: number): void {
  getDb().runSync('DELETE FROM games WHERE bgg_id = ?', [bggId]);
}

export function setFavorite(bggId: number, value: boolean): void {
  getDb().runSync('UPDATE games SET is_favorite = ? WHERE bgg_id = ?', [value ? 1 : 0, bggId]);
}

export function setTags(bggId: number, tags: string): void {
  getDb().runSync('UPDATE games SET tags = ? WHERE bgg_id = ?', [tags || null, bggId]);
}

export function setMyComment(bggId: number, comment: string): void {
  getDb().runSync('UPDATE games SET my_comment = ? WHERE bgg_id = ?', [comment || null, bggId]);
}

export function setInsert(bggId: number, value: boolean): void {
  getDb().runSync('UPDATE games SET has_insert = ? WHERE bgg_id = ?', [value ? 1 : 0, bggId]);
}

/** Removes several games in one transaction; loans/plays cascade via their foreign keys. */
export function bulkDeleteGames(bggIds: number[]): void {
  const database = getDb();
  database.withTransactionSync(() => {
    for (const id of bggIds) {
      database.runSync('DELETE FROM games WHERE bgg_id = ?', [id]);
    }
  });
}

// ── Collections (multi-collection support) ─────────────────────────────────────

export interface Collection {
  id: number;
  name: string;
  bgg_username: string | null;
  game_count: number;
  owner_user_id: number | null;
}

export function listCollections(): Collection[] {
  return getDb().getAllSync<Collection>(
    `SELECT col.id, col.name, col.bgg_username, col.owner_user_id,
            COUNT(gc.game_id) AS game_count
     FROM collections col
     LEFT JOIN game_collections gc ON gc.collection_id = col.id
     GROUP BY col.id ORDER BY col.name COLLATE NOCASE`
  );
}

// ── Collection ownership ("claiming") ──────────────────────────────────────────

export function claimCollection(collectionId: number, userId: number | null): void {
  const db = getDb();
  // A member may own only one collection — release any other they owned.
  if (userId != null) {
    db.runSync('UPDATE collections SET owner_user_id = NULL WHERE owner_user_id = ?', [userId]);
  }
  db.runSync('UPDATE collections SET owner_user_id = ? WHERE id = ?', [userId, collectionId]);
}

export function ownedCollectionIds(userId: number): number[] {
  return getDb().getAllSync<{ id: number }>(
    'SELECT id FROM collections WHERE owner_user_id = ?', [userId]
  ).map(r => r.id);
}

/** A member who has claimed any collection may only check out games from one of
 * them; a member who owns none may check out anything. */
export function userCanCheckout(userId: number, gameId: number): boolean {
  const owned = ownedCollectionIds(userId);
  if (!owned.length) return true;
  const qs = owned.map(() => '?').join(',');
  const row = getDb().getFirstSync<{ one: number }>(
    `SELECT 1 AS one FROM game_collections
     WHERE game_id = ? AND collection_id IN (${qs}) LIMIT 1`,
    [gameId, ...owned]
  );
  return !!row;
}

/** Member ids permitted to check out a game. */
export function membersAllowedToCheckout(gameId: number, users: User[]): number[] {
  return users.filter(u => userCanCheckout(u.id, gameId)).map(u => u.id);
}

/** True if `gameId` belongs to the collection synced under `bggUsername`.
 * Backs the device-level "claim my synced collection" check — independent
 * of the Friend-based claimCollection()/userCanCheckout() above, which is
 * for claiming a collection on behalf of someone else. */
export function gameInUsernameCollection(bggUsername: string, gameId: number): boolean {
  const row = getDb().getFirstSync<{ id: number }>(
    'SELECT id FROM collections WHERE bgg_username = ? COLLATE NOCASE ORDER BY id LIMIT 1', [bggUsername]);
  if (!row) return true; // collection no longer exists — nothing to restrict against
  const hit = getDb().getFirstSync<{ one: number }>(
    'SELECT 1 AS one FROM game_collections WHERE game_id = ? AND collection_id = ? LIMIT 1',
    [gameId, row.id]
  );
  return !!hit;
}

export function getOrCreateCollection(bggUsername: string | null, name?: string): number {
  const db = getDb();
  if (bggUsername) {
    // BGG usernames are case-insensitive; the column's UNIQUE index is not.
    const row = db.getFirstSync<{ id: number }>(
      'SELECT id FROM collections WHERE bgg_username = ? COLLATE NOCASE ORDER BY id LIMIT 1', [bggUsername]);
    if (row) {
      if (name) db.runSync('UPDATE collections SET name = ? WHERE id = ?', [name, row.id]);
      return row.id;
    }
  }
  const res = db.runSync(
    'INSERT INTO collections (name, bgg_username, created_at) VALUES (?,?,?)',
    [name || bggUsername || 'Collection', bggUsername ?? null, nowIso()]
  );
  return res.lastInsertRowId;
}

/** Games that are in no collection at all while at least one BGG collection exists: after a
 * sync these are games that left your BGG collection (or were added by hand). `plays` is how
 * many logged plays would be deleted with the game. */
export function gamesInNoCollection(): { bgg_id: number; name: string; plays: number }[] {
  const db = getDb();
  const synced = db.getFirstSync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM collections WHERE bgg_username IS NOT NULL AND bgg_username <> ''");
  if (!synced?.n) return [];
  return db.getAllSync<{ bgg_id: number; name: string; plays: number }>(
    `SELECT g.bgg_id, g.name, (SELECT COUNT(*) FROM plays p WHERE p.game_id = g.bgg_id) AS plays
       FROM games g
      WHERE NOT EXISTS (SELECT 1 FROM game_collections gc WHERE gc.game_id = g.bgg_id)
      ORDER BY g.name COLLATE NOCASE`);
}

export function replaceCollectionGames(collectionId: number, gameIds: number[]): void {
  const db = getDb();
  db.runSync('DELETE FROM game_collections WHERE collection_id = ?', [collectionId]);
  for (const gid of gameIds) {
    db.runSync('INSERT OR IGNORE INTO game_collections (game_id, collection_id) VALUES (?,?)',
      [gid, collectionId]);
  }
  db.runSync('UPDATE collections SET last_synced = ? WHERE id = ?', [nowIso(), collectionId]);
}

/**
 * Delete the given collections and any games left orphaned by the removal.
 * A game shared with a kept collection stays; a game in no remaining collection
 * is deleted — UNLESS it has play history, which is preserved (the game stays so
 * its plays are never lost). Returns the deleted bgg_ids.
 */
export function clearCollections(ids: number[]): number[] {
  const db = getDb();
  if (!ids.length) return [];
  const qs = ids.map(() => '?').join(',');
  const affected = db.getAllSync<{ game_id: number }>(
    `SELECT DISTINCT game_id FROM game_collections WHERE collection_id IN (${qs})`, ids
  ).map(r => r.game_id);
  db.runSync(`DELETE FROM game_collections WHERE collection_id IN (${qs})`, ids);
  db.runSync(`DELETE FROM collections WHERE id IN (${qs})`, ids);
  const orphaned: number[] = [];
  for (const gid of affected) {
    const still = db.getFirstSync<{ one: number }>(
      'SELECT 1 AS one FROM game_collections WHERE game_id = ? LIMIT 1', [gid]);
    if (still) continue;   // still in another collection
    const hasPlays = db.getFirstSync<{ one: number }>(
      'SELECT 1 AS one FROM plays WHERE game_id = ? LIMIT 1', [gid]);
    if (hasPlays) continue; // keep games with play history so plays aren't deleted
    orphaned.push(gid);
  }
  for (const gid of orphaned) {
    db.runSync('DELETE FROM loans WHERE game_id = ?', [gid]);
    db.runSync('DELETE FROM games WHERE bgg_id = ?', [gid]);
  }
  return orphaned;
}

export function gameCollectionMap(): Record<number, number[]> {
  const rows = getDb().getAllSync<{ game_id: number; collection_id: number }>(
    'SELECT game_id, collection_id FROM game_collections');
  const out: Record<number, number[]> = {};
  for (const r of rows) {
    if (!out[r.game_id]) out[r.game_id] = [];
    out[r.game_id].push(r.collection_id);
  }
  return out;
}

/** Who has each game: the claimed owner's first name, else the collection's name. Only filled in
 * when there are 2+ collections (with one, "owned by" would say nothing). Names are de-duplicated
 * and sorted. */
export function gameOwnerLabels(
  cols: Collection[], users: { id: number; first_name: string }[], gcMap: Record<number, number[]>,
): Record<number, string[]> {
  const out: Record<number, string[]> = {};
  if (cols.length < 2) return out;
  const label = (c: Collection) =>
    (c.owner_user_id ? users.find(u => u.id === c.owner_user_id)?.first_name : null) || c.name;
  const byId = new Map(cols.map(c => [c.id, label(c)] as const));
  for (const [gid, ids] of Object.entries(gcMap)) {
    const names = [...new Set(ids.map(i => byId.get(i)).filter((n): n is string => !!n))].sort((a, b) => a.localeCompare(b));
    if (names.length) out[Number(gid)] = names;
  }
  return out;
}

export function ensureCollectionMigration(defaultUsername = '', defaultName = 'My Collection'): void {
  const db = getDb();
  const hasColl = db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM collections')?.n ?? 0;
  if (hasColl) return;
  const hasGames = db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM games WHERE own = 1')?.n ?? 0;
  if (!hasGames) return;
  const name = defaultName || defaultUsername || 'My Collection';
  const cid = getOrCreateCollection(defaultUsername || null, name);
  db.runSync(
    'INSERT OR IGNORE INTO game_collections (game_id, collection_id) SELECT bgg_id, ? FROM games WHERE own = 1',
    [cid]);
}

// ── Users ─────────────────────────────────────────────────────────────────────

export function listUsers(): User[] {
  return getDb().getAllSync<User>(
    'SELECT * FROM users ORDER BY COALESCE(is_favorite, 0) DESC, last_name COLLATE NOCASE, first_name COLLATE NOCASE'
  );
}

export function addUser(firstName: string, lastName: string, bggUsername?: string): number {
  const result = getDb().runSync(
    'INSERT INTO users (first_name, last_name, bgg_username, created_at) VALUES (?,?,?,?)',
    [firstName.trim(), lastName.trim(), bggUsername?.trim() || null, nowIso()]
  );
  return result.lastInsertRowId;
}

export function updateUser(userId: number, firstName: string, lastName: string, bggUsername?: string): void {
  getDb().runSync(
    'UPDATE users SET first_name = ?, last_name = ?, bgg_username = ? WHERE id = ?',
    [firstName.trim(), lastName.trim(), bggUsername?.trim() || null, userId]
  );
}

export function setUserFavorite(userId: number, favorite: boolean): void {
  getDb().runSync('UPDATE users SET is_favorite = ? WHERE id = ?', [favorite ? 1 : 0, userId]);
}

export function deleteUser(userId: number): void {
  getDb().runSync('DELETE FROM users WHERE id = ?', [userId]);
}

// ── Friend groups ─────────────────────────────────────────────────────────────

/** Every group with its members, A to Z. A friend who is removed simply drops out of their groups. */
export function listFriendGroups(): FriendGroup[] {
  const db = getDb();
  const groups = db.getAllSync<Omit<FriendGroup, 'user_ids'>>(
    'SELECT * FROM friend_groups ORDER BY name COLLATE NOCASE');
  const links = db.getAllSync<{ group_id: number; user_id: number }>(
    'SELECT group_id, user_id FROM friend_group_members');
  return groups.map(g => ({ ...g, user_ids: links.filter(l => l.group_id === g.id).map(l => l.user_id) }));
}

/** Is another group already using this name (ignoring case)? */
export function friendGroupNameTaken(name: string, exceptId?: number): boolean {
  const row = getDb().getFirstSync<{ id: number }>(
    'SELECT id FROM friend_groups WHERE name = ? COLLATE NOCASE AND id != ?', [name.trim(), exceptId ?? -1]);
  return !!row;
}

function setGroupMembers(groupId: number, userIds: number[]): void {
  const db = getDb();
  db.runSync('DELETE FROM friend_group_members WHERE group_id = ?', [groupId]);
  for (const uid of new Set(userIds)) {
    db.runSync('INSERT OR IGNORE INTO friend_group_members (group_id, user_id) VALUES (?, ?)', [groupId, uid]);
  }
}

export function addFriendGroup(name: string, userIds: number[]): number {
  const clean = name.trim();
  if (!clean) throw new Error('A group needs a name.');
  if (friendGroupNameTaken(clean)) throw new Error('There is already a group with that name.');
  const r = getDb().runSync('INSERT INTO friend_groups (name, created_at) VALUES (?, ?)', [clean, nowIso()]);
  setGroupMembers(r.lastInsertRowId, userIds);
  return r.lastInsertRowId;
}

export function updateFriendGroup(groupId: number, name: string, userIds: number[]): void {
  const clean = name.trim();
  if (!clean) throw new Error('A group needs a name.');
  if (friendGroupNameTaken(clean, groupId)) throw new Error('There is already a group with that name.');
  getDb().runSync('UPDATE friend_groups SET name = ? WHERE id = ?', [clean, groupId]);
  setGroupMembers(groupId, userIds);
}

/** Removes only the group. The friends in it stay on the friends list. */
export function deleteFriendGroup(groupId: number): void {
  const db = getDb();
  db.runSync('DELETE FROM friend_group_members WHERE group_id = ?', [groupId]);
  db.runSync('DELETE FROM friend_groups WHERE id = ?', [groupId]);
}

// ── Loans ─────────────────────────────────────────────────────────────────────

export function openLoanForGame(bggId: number): Loan | null {
  return getDb().getFirstSync<Loan>(
    `SELECT loans.*, users.first_name, users.last_name
     FROM loans JOIN users ON users.id = loans.user_id
     WHERE loans.game_id = ? AND loans.returned_at IS NULL`,
    [bggId]
  );
}

export function checkOut(bggId: number, userId: number, notes = '', dueDate?: string): void {
  if (openLoanForGame(bggId)) throw new Error('Game is already checked out.');
  getDb().runSync(
    'INSERT INTO loans (game_id, user_id, checked_out_at, due_date, notes) VALUES (?,?,?,?,?)',
    [bggId, userId, nowIso(), dueDate ?? null, notes]
  );
}

export function checkIn(bggId: number): void {
  const loan = openLoanForGame(bggId);
  if (!loan) throw new Error('Game is not currently checked out.');
  getDb().runSync('UPDATE loans SET returned_at = ? WHERE id = ?', [nowIso(), loan.id]);
}

export function loanHistory(gameId?: number, userId?: number): Loan[] {
  const where: string[] = [];
  const params: (number | null)[] = [];
  if (gameId != null) { where.push('loans.game_id = ?'); params.push(gameId); }
  if (userId != null) { where.push('loans.user_id = ?'); params.push(userId); }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  return getDb().getAllSync<Loan>(
    `SELECT loans.*, games.name AS game_name, users.first_name, users.last_name
     FROM loans
     JOIN games ON games.bgg_id = loans.game_id
     JOIN users ON users.id = loans.user_id
     ${whereSql}
     ORDER BY loans.checked_out_at DESC`,
    params
  );
}

export function currentlyCheckedOut(): Loan[] {
  return getDb().getAllSync<Loan>(
    `SELECT loans.id, loans.checked_out_at, loans.due_date,
            games.name AS game_name, games.bgg_id,
            users.first_name, users.last_name, users.id AS user_id
     FROM loans
     JOIN games ON games.bgg_id = loans.game_id
     JOIN users ON users.id     = loans.user_id
     WHERE loans.returned_at IS NULL
     ORDER BY loans.checked_out_at ASC`
  );
}

// ── Plays ─────────────────────────────────────────────────────────────────────

/** Auto-create a Member for any comma-separated player-name token that doesn't
 * already match an existing member's "First Last" (case-insensitive). */
function ensurePlayersAsMembers(playerNames: string): void {
  const tokens = (playerNames || '').split(',').map(t => t.trim()).filter(Boolean);
  if (!tokens.length) return;
  const known = new Set(listUsers().map(u => `${u.first_name} ${u.last_name}`.trim().toLowerCase()));
  for (const token of tokens) {
    if (known.has(token.toLowerCase())) continue;
    const lastSpace = token.lastIndexOf(' ');
    const firstName = lastSpace === -1 ? token : token.slice(0, lastSpace);
    const lastName  = lastSpace === -1 ? '' : token.slice(lastSpace + 1);
    addUser(firstName, lastName);
    known.add(token.toLowerCase());
  }
}

export function logPlay(
  gameId: number, playedAt: string, playerNames = '',
  winner = '', notes = '', durationMinutes?: number, scores?: string
): number {
  ensurePlayersAsMembers(playerNames);
  const result = getDb().runSync(
    `INSERT INTO plays (game_id, played_at, player_names, winner, notes, duration_minutes, scores)
     VALUES (?,?,?,?,?,?,?)`,
    [gameId, playedAt, playerNames.trim(), winner.trim(), notes.trim(),
     durationMinutes ?? null, scores ?? null]
  );
  clearUnplayed([gameId]);
  return result.lastInsertRowId;
}

/** Logging a play means the game has now been played: drop its "unplayed" mark. */
function clearUnplayed(bggIds: number[]): void {
  const database = getDb();
  for (const id of bggIds) {
    database.runSync('UPDATE games SET is_unplayed = 0 WHERE bgg_id = ? AND is_unplayed = 1', [id]);
  }
}

/** Marks/unmarks several games as "not played yet" in one transaction. */
export function setUnplayed(bggIds: number[], value: boolean): void {
  const database = getDb();
  database.withTransactionSync(() => {
    for (const id of bggIds) {
      database.runSync('UPDATE games SET is_unplayed = ? WHERE bgg_id = ?', [value ? 1 : 0, id]);
    }
  });
}

export function updatePlay(
  playId: number, gameId: number, playedAt: string,
  playerNames = '', winner = '', notes = '',
  durationMinutes?: number, scores?: string
): void {
  ensurePlayersAsMembers(playerNames);
  getDb().runSync(
    `UPDATE plays SET game_id=?, played_at=?, player_names=?, winner=?,
     notes=?, duration_minutes=?, scores=? WHERE id=?`,
    [gameId, playedAt, playerNames.trim(), winner.trim(), notes.trim(),
     durationMinutes ?? null, scores ?? null, playId]
  );
  clearUnplayed([gameId]);
}

export function deletePlay(playId: number): void {
  getDb().runSync('DELETE FROM plays WHERE id = ?', [playId]);
}

export function listPlays(gameId?: number): Play[] {
  const where = gameId != null ? 'WHERE plays.game_id = ?' : '';
  const params = gameId != null ? [gameId] : [];
  return getDb().getAllSync<Play>(
    `SELECT plays.*, games.name AS game_name
     FROM plays JOIN games ON games.bgg_id = plays.game_id
     ${where} ORDER BY plays.played_at DESC`,
    params
  );
}

export function recentPlays(limit = 8): Play[] {
  return getDb().getAllSync<Play>(
    `SELECT plays.*, games.name AS game_name
     FROM plays JOIN games ON games.bgg_id = plays.game_id
     ORDER BY plays.played_at DESC LIMIT ?`,
    [limit]
  );
}

export function topGamesByPlays(limit = 5): { bgg_id: number; name: string; play_count: number }[] {
  return getDb().getAllSync(
    `SELECT games.bgg_id, games.name, COUNT(plays.id) AS play_count
     FROM plays JOIN games ON games.bgg_id = plays.game_id
     GROUP BY plays.game_id ORDER BY play_count DESC LIMIT ?`,
    [limit]
  );
}

export function topWinners(limit = 5): { winner: string; win_count: number }[] {
  const sql = limit > 0
    ? `SELECT winner, COUNT(*) AS win_count FROM plays
       WHERE winner IS NOT NULL AND winner != '' AND LOWER(TRIM(winner)) != 'all'
       GROUP BY winner ORDER BY win_count DESC LIMIT ${limit}`
    : `SELECT winner, COUNT(*) AS win_count FROM plays
       WHERE winner IS NOT NULL AND winner != '' AND LOWER(TRIM(winner)) != 'all'
       GROUP BY winner ORDER BY win_count DESC`;
  return getDb().getAllSync(sql);
}

// ── Stats ─────────────────────────────────────────────────────────────────────

export function gameCount(): number { return getDb().getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM games')?.n ?? 0; }

export function statsSummary(): Stats {
  const db = getDb();
  return {
    total_games:   (db.getFirstSync<{n:number}>('SELECT COUNT(*) AS n FROM games')?.n ?? 0),
    total_plays:   (db.getFirstSync<{n:number}>('SELECT COUNT(*) AS n FROM plays')?.n ?? 0),
    total_members: (db.getFirstSync<{n:number}>('SELECT COUNT(*) AS n FROM users')?.n ?? 0),
    checked_out:   (db.getFirstSync<{n:number}>('SELECT COUNT(*) AS n FROM loans WHERE returned_at IS NULL')?.n ?? 0),
  };
}

export function playCounts(): Record<number, number> {
  const rows = getDb().getAllSync<{game_id:number;n:number}>(
    'SELECT game_id, COUNT(*) AS n FROM plays GROUP BY game_id'
  );
  return Object.fromEntries(rows.map(r => [r.game_id, r.n]));
}

export function clearAllData(): void {
  const db = getDb();
  // Delete in FK-safe order; CASCADE handles child rows automatically.
  db.runSync('DELETE FROM plays');
  db.runSync('DELETE FROM loans');
  db.runSync('DELETE FROM game_collections');
  db.runSync('DELETE FROM games');
  db.runSync('DELETE FROM users');
  db.runSync('DELETE FROM collections');
}
