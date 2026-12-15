// Proves an app update cannot lose or change data already on the phone: take a library laid out
// the way an older version left it, fill it with plays, loans, friends and collections, run the
// current initDb() (twice), and check every old value is still there.
//
// Run:  npm run test:migration
import assert from 'node:assert/strict';
import { initDb, getDb, getOrCreateCollection } from '../../lib/db.ts';

// Columns added by later versions' migrations in initDb(). Dropping them rebuilds an older layout.
const ADDED: [string, string][] = [
  ['users', 'bgg_username'], ['users', 'is_favorite'], ['collections', 'owner_user_id'], ['games', 'is_cooperative'],
  ['games', 'base_game_id'], ['games', 'base_game_name'], ['games', 'bgg_status'], ['games', 'is_unplayed'],
];
const TABLES = ['games', 'users', 'loans', 'plays', 'collections', 'game_collections'];

initDb();
const db = getDb();
for (const [t, c] of ADDED) db.execSync(`ALTER TABLE ${t} DROP COLUMN ${c}`);
const cols = (t: string) => db.getAllSync<{ name: string }>(`PRAGMA table_info(${t})`).map(r => r.name);
for (const [t, c] of ADDED) assert.ok(!cols(t).includes(c), `old layout should lack ${t}.${c}`);

db.execSync(`
  INSERT INTO games (bgg_id, name, own, categories) VALUES (1, 'Catan', 1, 'Economic'), (2, 'Azul', 1, 'Abstract');
  INSERT INTO users (first_name, last_name, created_at) VALUES ('Tim', 'B', '2026-09-01T00:00:00'), ('Sam', 'N', '2026-09-01T00:00:00');
  INSERT INTO plays (game_id, played_at, player_names, winner, notes, duration_minutes, scores) VALUES
    (1, '2026-10-01', 'Tim, Sam', 'Tim', 'close one', 90, 'Tim: 10, Sam: 8'),
    (1, '2026-10-05', 'Tim', '', '', NULL, NULL),
    (2, '2026-10-06', 'Sam, Tim', 'Sam', 'x', 45, NULL);
  INSERT INTO loans (game_id, user_id, checked_out_at) VALUES (1, 2, '2026-10-02T10:00:00');
  INSERT INTO collections (name, bgg_username, created_at) VALUES ('ballewcifer', 'ballewcifer', '2026-09-02T00:00:00');
  INSERT INTO game_collections (game_id, collection_id) VALUES (1, 1), (2, 1);
`);

const dump = () => Object.fromEntries(TABLES.map(t => [t, db.getAllSync<Record<string, unknown>>(`SELECT * FROM ${t} ORDER BY 1, 2`)]));
const before = dump();

initDb();
initDb();   // migrations must be repeatable
const after = dump();

for (const t of TABLES) {
  assert.equal(after[t].length, before[t].length, `${t}: row count changed`);
  before[t].forEach((oldRow, i) => {
    for (const [k, v] of Object.entries(oldRow)) assert.equal(after[t][i][k], v, `${t}[${i}].${k} changed`);
  });
}
for (const [t, c] of ADDED) assert.ok(cols(t).includes(c), `${t}.${c} should be added by the migration`);
assert.equal(after.plays.length, 3);

// The case-insensitive username lookup reuses the existing collection instead of creating a second.
assert.equal(getOrCreateCollection('Ballewcifer', 'Ballewcifer'), 1);
assert.equal(db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM collections')!.n, 1);

console.log(`migration OK: ${TABLES.map(t => `${t}=${after[t].length}`).join(', ')}`);
