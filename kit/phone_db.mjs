// Turns demo/demo-backup.json into demo/phone-library.db using the phone app's own
// schema and Import Backup code, so it matches whatever version is being captured.
//
//   BGL_TEST_DB=<out file> node --import <repo>/tests/migration/register.mjs phone_db.mjs
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const repo = join(homedir(), 'Documents', 'GitHub', 'BoardGameLibraryMobile');
const load = (rel) => import(pathToFileURL(join(repo, rel)).href);
const { initDb, getDb } = await load('lib/db.ts');
const { restoreTables } = await load('lib/backupCore.ts');

if (!process.env.BGL_TEST_DB) throw new Error('set BGL_TEST_DB to the file to create');
initDb();
const data = JSON.parse(readFileSync(new URL('./demo/demo-backup.json', import.meta.url), 'utf8'));
console.log(JSON.stringify(restoreTables(getDb(), data)));
