/**
 * Export / import all user data as a JSON file.
 *
 * What is exported:
 *   - Members
 *   - Plays (full detail)
 *   - Loan history (full detail)
 *   - Game customisations: tags, favorites, insert flag, my_comment, my_rating, best_players,
 *     cooperative/competitive, collection status (own/wishlist/fortrade/etc), manual_fields,
 *     and any custom cover photo (embedded as base64, so it survives moving to a new device —
 *     the on-device file path itself is never exported, since it wouldn't resolve on another
 *     device anyway)
 *
 *   - Manually added games (negative synthetic bgg_id) in full, since there is no BGG
 *     record to re-sync them from. Their cover photos travel with the customisations.
 *
 * What is NOT exported (can be re-synced from BGG):
 *   - The rest of the game catalogue (name, description, mechanics, etc.)
 */

import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing     from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { getDb, nowIso } from './db';

const BACKUP_VERSION = 4;
// Custom cover photos restored from a backup are written here (documentDirectory is more
// durable than cacheDirectory, which the OS can clear under storage pressure).
const PHOTOS_DIR = FileSystem.documentDirectory + 'game-photos/';

async function ensurePhotosDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(PHOTOS_DIR);
  if (!info.exists) await FileSystem.makeDirectoryAsync(PHOTOS_DIR, { intermediates: true });
}

// ── Export ────────────────────────────────────────────────────────────────────

export async function exportBackup(): Promise<void> {
  const db = getDb();

  const members = db.getAllSync('SELECT * FROM users ORDER BY id');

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
    'SELECT bgg_id, name, tags, is_favorite, has_insert, ' +
    '       my_comment, my_rating, best_players, is_cooperative, manual_fields, image_path, ' +
    '       own, bgg_status ' +
    'FROM games ' +
    'WHERE tags IS NOT NULL OR is_favorite = 1 OR has_insert = 1 ' +
    '   OR my_comment IS NOT NULL OR my_rating IS NOT NULL ' +
    '   OR best_players IS NOT NULL OR is_cooperative IS NOT NULL OR image_path IS NOT NULL ' +
    "   OR own = 0 OR (bgg_status IS NOT NULL AND bgg_status != 'own')"
  );

  // Embed any custom cover photo as base64 — the raw image_path is a
  // device-local file URI that means nothing on another device.
  for (const c of customisations) {
    if (c.image_path) {
      try {
        const info = await FileSystem.getInfoAsync(c.image_path);
        if (info.exists) {
          c.photo_base64 = await FileSystem.readAsStringAsync(
            c.image_path, { encoding: FileSystem.EncodingType.Base64 });
          c.photo_ext = (c.image_path.split('.').pop() || 'jpg').toLowerCase().split('?')[0];
        }
      } catch {
        // Photo file missing/unreadable — skip it, don't fail the whole export.
      }
    }
    delete c.image_path;
  }

  // Manually added games have no BGG record to re-sync from, so export the whole
  // row. image_path is device-local and dropped; the photo itself is carried by
  // the matching customisations entry above.
  const manual_games = db.getAllSync<any>('SELECT * FROM games WHERE bgg_id < 0');
  for (const g of manual_games) delete g.image_path;

  const payload = {
    version:     BACKUP_VERSION,
    exported_at: nowIso(),
    members,
    manual_games,
    plays,
    loans,
    customisations,
  };

  const json     = JSON.stringify(payload, null, 2);
  const filename = `bgl-backup-${nowIso().slice(0, 10)}.json`;
  const path     = FileSystem.cacheDirectory + filename;

  await FileSystem.writeAsStringAsync(path, json, { encoding: FileSystem.EncodingType.UTF8 });

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(path, { mimeType: 'application/json', dialogTitle: 'Save BGL Backup' });
}

// ── Import ────────────────────────────────────────────────────────────────────

export interface ImportResult {
  manualGames:   number;
  members:       number;
  plays:         number;
  loans:         number;
  customisations:number;
  skipped:       number;
}

export async function importBackup(): Promise<ImportResult> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/json',
    copyToCacheDirectory: true,
  });

  if (result.canceled) throw new Error('Cancelled');

  const uri  = result.assets[0].uri;
  const json = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.UTF8 });
  const data = JSON.parse(json);

  if (!data.version || !data.members) {
    throw new Error('Invalid backup file — does not look like a BGL backup.');
  }

  const db = getDb();
  const counts: ImportResult = { manualGames: 0, members: 0, plays: 0, loans: 0, customisations: 0, skipped: 0 };

  // ── Manually added games ─────────────────────────────────────────────────
  // Restored first so the plays, loans and customisations below can find them.
  // Columns are taken from the live schema, so a backup from a different app
  // version still imports the fields both sides know about.
  const gameCols = new Set(
    db.getAllSync<{ name: string }>('PRAGMA table_info(games)').map(c => c.name));
  for (const g of (data.manual_games ?? [])) {
    if (typeof g.bgg_id !== 'number' || g.bgg_id >= 0) { counts.skipped++; continue; }
    const exists = db.getFirstSync('SELECT bgg_id FROM games WHERE bgg_id = ?', [g.bgg_id]);
    if (exists) { counts.skipped++; continue; }
    const cols = Object.keys(g).filter(k => gameCols.has(k) && k !== 'image_path');
    db.runSync(
      `INSERT INTO games (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      cols.map(k => g[k] ?? null)
    );
    counts.manualGames++;
  }

  // ── Members ──────────────────────────────────────────────────────────────
  // Map old IDs → new IDs so loans/plays can reference correct users
  const userIdMap: Record<number, number> = {};

  for (const m of (data.members ?? [])) {
    // Skip if exact name already exists
    const existing = db.getFirstSync<{id:number}>(
      'SELECT id FROM users WHERE first_name = ? AND last_name = ?',
      [m.first_name, m.last_name]
    );
    if (existing) {
      userIdMap[m.id] = existing.id;
      counts.skipped++;
    } else {
      const r = db.runSync(
        'INSERT INTO users (first_name, last_name, bgg_username, created_at) VALUES (?, ?, ?, ?)',
        [m.first_name, m.last_name, m.bgg_username ?? null, m.created_at ?? nowIso()]
      );
      userIdMap[m.id] = r.lastInsertRowId;
      counts.members++;
    }
  }

  // ── Plays ────────────────────────────────────────────────────────────────
  for (const p of (data.plays ?? [])) {
    const exists = db.getFirstSync(
      'SELECT id FROM plays WHERE game_id = ? AND played_at = ?',
      [p.game_id, p.played_at]
    );
    if (exists) { counts.skipped++; continue; }
    // Only import if the game exists in local DB
    const gameExists = db.getFirstSync('SELECT bgg_id FROM games WHERE bgg_id = ?', [p.game_id]);
    if (!gameExists) { counts.skipped++; continue; }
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
    const gameExists = db.getFirstSync('SELECT bgg_id FROM games WHERE bgg_id = ?', [l.game_id]);
    if (!gameExists) { counts.skipped++; continue; }
    db.runSync(
      'INSERT INTO loans (game_id, user_id, checked_out_at, returned_at, due_date, notes) ' +
      'VALUES (?, ?, ?, ?, ?, ?)',
      [l.game_id, mappedUserId, l.checked_out_at, l.returned_at ?? null,
       l.due_date ?? null, l.notes ?? null]
    );
    counts.loans++;
  }

  // ── Game customisations ───────────────────────────────────────────────────
  for (const c of (data.customisations ?? [])) {
    const gameExists = db.getFirstSync('SELECT bgg_id FROM games WHERE bgg_id = ?', [c.bgg_id]);
    if (!gameExists) { counts.skipped++; continue; }

    let imagePath: string | null = null;
    if (c.photo_base64) {
      try {
        await ensurePhotosDir();
        const ext = c.photo_ext || 'jpg';
        const dest = `${PHOTOS_DIR}${c.bgg_id}.${ext}`;
        await FileSystem.writeAsStringAsync(
          dest, c.photo_base64, { encoding: FileSystem.EncodingType.Base64 });
        imagePath = dest;
      } catch {
        // Couldn't write the photo — keep whatever image_path the game already has.
      }
    }

    db.runSync(
      'UPDATE games SET tags = ?, is_favorite = ?, has_insert = ?, ' +
      '  my_comment = ?, my_rating = ?, best_players = ?, is_cooperative = ?, ' +
      '  manual_fields = ?, image_path = COALESCE(?, image_path), ' +
      '  own = COALESCE(?, own), bgg_status = COALESCE(?, bgg_status) ' +
      'WHERE bgg_id = ?',
      [c.tags ?? null, c.is_favorite ?? 0, c.has_insert ?? 0,
       c.my_comment ?? null, c.my_rating ?? null, c.best_players ?? null,
       c.is_cooperative ?? null, c.manual_fields ?? null, imagePath,
       c.own ?? null, c.bgg_status ?? null,
       c.bgg_id]
    );
    counts.customisations++;
  }

  return counts;
}
