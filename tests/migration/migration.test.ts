// Proves an app update cannot lose or change data already on the phone: take a library laid out
// the way an older version left it, fill it with plays, loans, friends and collections, run the
// current initDb() (twice), and check every old value is still there.
//
// Run:  npm run test:migration
import assert from 'node:assert/strict';
import {
  initDb, getDb, getOrCreateCollection,
  listFriendGroups, addFriendGroup, updateFriendGroup, deleteFriendGroup, deleteUser, friendGroupNameTaken,
} from '../../lib/db.ts';
import { collectTables, restoreTables } from '../../lib/backupCore.ts';
import { toggleGroupNames } from '../../lib/groupPick.ts';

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
// Tables added by later versions (friend groups, 3.2.0) are missing from an older library too.
db.execSync('DROP TABLE friend_group_members; DROP TABLE friend_groups;');
const tableNames = () => db.getAllSync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'").map(r => r.name);
assert.ok(!tableNames().includes('friend_groups'), 'old layout should lack friend_groups');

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

// ── Friend groups (new tables, added by the migration; nothing existing may change) ──
assert.ok(tableNames().includes('friend_groups') && tableNames().includes('friend_group_members'), 'groups tables should be created');
assert.deepEqual(listFriendGroups(), []);
const tim = db.getFirstSync<{ id: number }>("SELECT id FROM users WHERE first_name = 'Tim'")!.id;
const sam = db.getFirstSync<{ id: number }>("SELECT id FROM users WHERE first_name = 'Sam'")!.id;
const crew = addFriendGroup('  Tuesday crew ', [tim, sam, sam]);
assert.deepEqual(listFriendGroups().map(g => [g.name, g.user_ids.length]), [['Tuesday crew', 2]], 'trimmed name, duplicate member ignored');
assert.ok(friendGroupNameTaken('tuesday CREW'), 'names are unique ignoring case');
assert.throws(() => addFriendGroup('TUESDAY crew', []), /already a group/);
assert.throws(() => addFriendGroup('   ', []), /needs a name/);
updateFriendGroup(crew, 'Game night', [sam]);
assert.deepEqual(listFriendGroups().map(g => [g.name, g.user_ids]), [['Game night', [sam]]]);

// A backup carries the groups, by friend name, and restoring it onto a library that still has them changes nothing.
const backup = JSON.parse(JSON.stringify(collectTables(db)));
assert.deepEqual(backup.friend_groups.map((g: any) => [g.name, g.members.map((m: any) => m.first_name)]), [['Game night', ['Sam']]]);
assert.equal(restoreTables(db, backup).groups, 0);
assert.equal(listFriendGroups().length, 1);

// Restore after the group was deleted: it comes back with its member.
deleteFriendGroup(crew);
assert.equal(listFriendGroups().length, 0);
assert.equal(restoreTables(db, backup).groups, 1);
assert.deepEqual(listFriendGroups().map(g => [g.name, g.user_ids.length]), [['Game night', 1]]);

// Removing a friend only takes them out of the group; removing a group leaves the friends.
const loansBefore = db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM loans')!.n;
updateFriendGroup(listFriendGroups()[0].id, 'Game night', [tim, sam]);
assert.equal(listFriendGroups()[0].user_ids.length, 2);
deleteUser(tim);
assert.deepEqual(listFriendGroups()[0].user_ids, [sam], 'removed friend leaves the group, the other stays');
db.runSync('INSERT INTO users (first_name, last_name, created_at) VALUES (?, ?, ?)', ['Tim', 'B', '2026-09-01T00:00:00']);
assert.equal(db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM loans')!.n, loansBefore, 'loans unaffected');
deleteFriendGroup(listFriendGroups()[0].id);
assert.equal(db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM users')!.n, 2, 'deleting a group keeps the friends');

// Overlapping groups in the player picker: taking one off must keep friends the other still needs.
{
  const crew = { id: 1, names: ['Ann', 'Bo', 'Cy'] }, family = { id: 2, names: ['Cy', 'Di'] }, all = [crew, family];
  let sel = toggleGroupNames(new Set(), all, crew);
  sel = toggleGroupNames(sel, all, family);
  assert.deepEqual([...sel].sort(), ['Ann', 'Bo', 'Cy', 'Di'], 'both groups added');
  sel = toggleGroupNames(sel, all, crew);
  assert.deepEqual([...sel].sort(), ['Cy', 'Di'], 'removing Crew keeps Cy, who is also in Family');
  sel = toggleGroupNames(sel, all, family);
  assert.deepEqual([...sel], [], 'removing the last group empties the list');
  // A group that is only partly chosen is added in full, not removed.
  assert.deepEqual([...toggleGroupNames(new Set(['Ann']), all, crew)].sort(), ['Ann', 'Bo', 'Cy']);
}

console.log(`migration OK: ${TABLES.map(t => `${t}=${after[t].length}`).join(', ')}`);
