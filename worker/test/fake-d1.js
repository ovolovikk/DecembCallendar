// Minimal D1 stand-in backed by node:sqlite, so tests run the real SQL.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

export function fakeD1() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  sqlite.exec(readFileSync(new URL("../hack-teacher-pin.sql", import.meta.url), "utf8")); // HACK
  const stmt = (sql, params = []) => ({
    bind: (...p) => stmt(sql, p),
    first: async () => sqlite.prepare(sql).get(...params) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...params) }),
    run: async () => { const r = sqlite.prepare(sql).run(...params); return { meta: { changes: r.changes } }; },
  });
  return {
    sqlite,
    prepare: sql => stmt(sql),
    batch: async list => { const out = []; for (const s of list) out.push(await s.run()); return out; },
  };
}
