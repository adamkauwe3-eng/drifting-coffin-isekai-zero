// A real SQLite database built from backend/tables.sql, behind the same few calls the platform hands server code.
// The tests run the game's own SQL against it, so a wrong statement or a missing column fails here and not on the platform.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
export function makeDb() {
  const sql = new DatabaseSync(":memory:");
  sql.exec(fs.readFileSync(new URL("../backend/tables.sql", import.meta.url), "utf8"));
  const all = (s, v = []) => sql.prepare(s).all(...v).map(r => ({ ...r })), run = (s, v = []) => sql.prepare(s).run(...v);
  const db = {
    first: async (s, v = []) => all(s, v)[0] ?? null,
    query: async (s, v = []) => /^\s*(select|with)\b/i.test(s) ? { rows: all(s, v) } : { rows: [], rowsWritten: Number(run(s, v).changes) },
    insert: async (t, row) => { const k = Object.keys(row); run(`INSERT INTO ${t} (${k.join(", ")}) VALUES (${k.map(() => "?").join(", ")})`, k.map(c => row[c])); return row; },
    upsert: async (t, row, { on }) => { const k = Object.keys(row), key = [].concat(on), rest = k.filter(c => !key.includes(c)); run(`INSERT INTO ${t} (${k.join(", ")}) VALUES (${k.map(() => "?").join(", ")}) ON CONFLICT (${key.join(", ")}) DO ${rest.length ? "UPDATE SET " + rest.map(c => `${c} = excluded.${c}`).join(", ") : "NOTHING"}`, k.map(c => row[c])); return row; },
  };
  // What the tests look at: the run under Continue for a player, and the alpha-testing tables.
  const current = id => all("SELECT g.id AS id, g.data AS data, g.turns AS turns FROM playing p JOIN games g ON g.id = p.run_id WHERE p.player_id = ?", [id])[0];
  const rows = { get: current, has: id => !!current(id), set: (id, row) => run("UPDATE games SET data = ? WHERE id = (SELECT run_id FROM playing WHERE player_id = ?)", [row.data, id]) };
  const sharing = { get: id => all("SELECT * FROM sharing WHERE player_id = ?", [id])[0], has: id => all("SELECT 1 FROM sharing WHERE player_id = ?", [id]).length > 0 };
  return { db, all, run, rows, sharing, shared: () => all("SELECT * FROM shared_turns ORDER BY at, n"), reports: () => all("SELECT * FROM reports ORDER BY at"), count: t => all(`SELECT COUNT(*) AS n FROM ${t}`)[0].n };
}
