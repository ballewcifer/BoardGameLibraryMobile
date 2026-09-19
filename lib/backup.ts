/**
 * Export / import all user data as a JSON file.
 *
 * The backup carries the whole library, so restoring works on a device that
 * has never synced with BoardGameGeek:
 *   - Every game (full rows — including ones added individually or by hand
 *     that no BGG collection could bring back), the collections, and which
 *     games are in them
 *   - Friends, plays, loan history
 *   - Game customisations: tags, favorites, insert flag, my_comment, my_rating,
 *     best_players, cooperative/competitive, collection status, manual_fields,
 *     and any custom cover photo (embedded as base64, so it survives moving to a
 *     new device — the on-device file path itself is never exported)
 *
 * The database side lives in ./backupCore (no Expo imports, so it's testable);
 * this file adds the file picker, sharing and cover-photo file I/O.
 */

import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing     from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { getDb, nowIso } from './db';
import { BACKUP_VERSION, collectTables, restoreTables, summarizeImport, type ImportResult, type SqlDb } from './backupCore';

export { summarizeImport };
export type { ImportResult };

// Custom cover photos restored from a backup are written here (documentDirectory is more
// durable than cacheDirectory, which the OS can clear under storage pressure).
const PHOTOS_DIR = FileSystem.documentDirectory + 'game-photos/';

async function ensurePhotosDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(PHOTOS_DIR);
  if (!info.exists) await FileSystem.makeDirectoryAsync(PHOTOS_DIR, { intermediates: true });
}

// ── Export ────────────────────────────────────────────────────────────────────

export async function exportBackup(): Promise<void> {
  const tables = collectTables(getDb() as unknown as SqlDb);

  // Embed any custom cover photo as base64 — the raw image_path is a
  // device-local file URI that means nothing on another device.
  for (const c of tables.customisations) {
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

  const payload = {
    version:     BACKUP_VERSION,
    exported_at: nowIso(),
    ...tables,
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

  // Write any embedded cover photos to disk first; the database step then just
  // points each restored game at its file.
  const imagePaths: Record<number, string> = {};
  for (const c of (data.customisations ?? [])) {
    if (!c.photo_base64) continue;
    try {
      await ensurePhotosDir();
      const dest = `${PHOTOS_DIR}${c.bgg_id}.${c.photo_ext || 'jpg'}`;
      await FileSystem.writeAsStringAsync(
        dest, c.photo_base64, { encoding: FileSystem.EncodingType.Base64 });
      imagePaths[c.bgg_id] = dest;
    } catch {
      // Couldn't write the photo — keep whatever image_path the game already has.
    }
  }

  return restoreTables(getDb() as unknown as SqlDb, data, imagePaths);
}
