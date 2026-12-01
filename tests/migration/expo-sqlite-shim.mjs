// Stand-in for expo-sqlite that runs on Node's built-in SQLite, so lib/db.ts can be tested
// off-device. Only the calls lib/db.ts uses are implemented.
import { DatabaseSync } from 'node:sqlite';

export function openDatabaseSync() {
  const db = new DatabaseSync(process.env.BGL_TEST_DB ?? ':memory:');
  return {
    execSync: (sql) => db.exec(sql),
    runSync: (sql, params = []) => {
      const r = db.prepare(sql).run(...params);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: r.changes };
    },
    getAllSync: (sql, params = []) => db.prepare(sql).all(...params),
    getFirstSync: (sql, params = []) => db.prepare(sql).get(...params) ?? null,
    withTransactionSync: (fn) => { db.exec('BEGIN'); try { fn(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } },
    closeSync: () => db.close(),
  };
}
