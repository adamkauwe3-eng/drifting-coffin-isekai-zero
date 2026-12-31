// Plays the server's turn function with a stand-in database, memory and model, the way the platform would call it.
// Run with: node tests/server.mjs    It should end with "bad 0".
import { open, begin, turn, onPlayerDelete } from "../backend/index.js";
let bad = 0; const ok = (name, yes, got) => { if (!yes) { bad++; console.log("BAD ", name, JSON.stringify(got)?.slice(0, 300)); } };
const rows = new Map(), mem = new Map(), calls = [];
const db = {
  first: async (sql, [id]) => rows.get(id) || null,
  upsert: async (table, row) => { rows.set(row.player_id, row); return row; },
  query: async (sql, [id]) => { rows.delete(id); return { rows: [] }; },
};
const memory = { get: async k => mem.get(k) ?? null, set: async (k, v) => { mem.set(k, v); return true; } };
const refuse = (message, reason) => Object.assign(new Error(message), { code: "refused", reason });
let allowance = Infinity;
const reply = body => {
  const sys = body.messages[0].content;
  if (/^You turn one move/.test(sys)) return JSON.stringify({ go: "", do: /search/.test(body.messages[1].content.split("\n").pop()) ? "search" : "none", level: 3, what: "look around" });
  if (/^You plan places/.test(sys)) return "Here you go: " + JSON.stringify({ scene: "A cabin left in a hurry.", things: ["steel bunk bolted to the wall", "grey blanket on the deck", "tin mug on the shelf", "boots under the bunk", "locker with a dented door", "paper calendar"] });
  if (/^You keep the record/.test(sys)) return JSON.stringify({ new: [], gone: [], changed: [], taken: [], loot: [], voices: [] });
  return "You stand in your quarters. The storm lights hum.";
};
const ai = {
  models: async () => ({ default: "test-model", data: [] }),
  text: async body => {
    calls.push(body); if (allowance-- <= 0) throw Object.assign(new Error("allow more"), { code: "allowance_needed" });
    ok("every call names a model", body.model === "test-model", body.model); ok("every call caps its answer", body.max_tokens > 0 && body.max_tokens <= 1100, body.max_tokens);
    const text = reply(body), usage = { arcane: 0.01 };
    if (!body.stream) return { choices: [{ message: { content: text } }], usage };
    const words = text.split(" ");
    return { async *[Symbol.asyncIterator]() { for (const w of words) yield { choices: [{ delta: { content: w + " " } }] }; }, final: async () => ({ choices: [{ message: { content: text } }], usage }) };
  },
};
const call = (fn, data, player = { id: "p1" }) => { const pieces = []; return fn({ data, player, guest: null, db, ai, memory, refuse, send: async p => { pieces.push(p); } }).then(result => ({ result, pieces: pieces.join("").split("\n").filter(Boolean).map(l => JSON.parse(l)) })); };
const hidden = o => { const s = JSON.stringify(o); return /sample five|destroy the ship|You turn one move|WHAT HAPPENED|"rules"|"notes"|"canon"/.test(s) || /"loot"|"boss"|"rare"/.test(s); };

try { await open({ player: null, db, refuse }); ok("a guest is refused", false); } catch (e) { ok("a guest is told to sign in", e.reason === "sign_in", e.reason); }
const first = (await call(open)).result;
ok("open gives a view and the opening", first.view && first.log.length === 2 && /storm/i.test(first.log[0].out), first.log);
ok("the seed stays on the server", !JSON.stringify(first).includes(JSON.parse(rows.get("p1").data).seed), first.view.seed);
ok("nothing hidden in what open sends", !hidden(first));
const hard = (await call(begin, { diff: "hard", into: "men", seed: "abc123" })).result;
ok("begin takes a difficulty and a seed", JSON.parse(rows.get("p1").data).diff === "hard" && JSON.parse(rows.get("p1").data).seed === "ABC123" && hard.view.difficulty === "hard", hard.view.difficulty);
ok("begin ignores rules sent by a page", JSON.parse(rows.get("p1").data).rules === "");

const t1 = await call(turn, { text: "I look around my quarters", n: hard.moves });
ok("a turn returns a passage", /quarters/.test(t1.result.entry.out), t1.result.entry);
ok("the passage arrives in pieces", t1.pieces.filter(p => p.t).length > 3 && t1.pieces.some(p => p.v) && t1.pieces.some(p => p.s));
ok("pieces rebuild the passage", t1.pieces.filter(p => p.t).map(p => p.t).join("").trim() === t1.result.entry.out);
ok("nothing hidden in a turn's pieces or answer", !hidden(t1));
ok("the turn was saved", JSON.parse(rows.get("p1").data).moves === 1 && t1.result.moves === 1);
ok("what was spent is counted", t1.result.spent.calls >= 3 && t1.result.spent.arcane > 0, t1.result.spent);
ok("reader, planner, writer and checker were all asked", ["You turn one move", "You plan places", "You are the writer", "You keep the record"].every(k => calls.some(c => c.messages[0].content.startsWith(k))), calls.map(c => c.messages[0].content.slice(0, 20)));

const before = calls.length, again = await call(turn, { text: "I look around my quarters", n: 0 });
ok("the same move sent twice isn't played twice", again.result.repeat && calls.length === before && JSON.parse(rows.get("p1").data).moves === 1, again.result);

allowance = 1; const saved = rows.get("p1").data;   // the reader is paid for, then the allowance runs out
try { await call(turn, { text: "I search the room", n: 1 }); ok("running out of allowance stops the turn", false); } catch (e) { ok("the allowance error reaches the platform untouched", e.code === "allowance_needed", e.code); }
ok("a turn that ran out of allowance saved nothing", rows.get("p1").data === saved);
allowance = Infinity; const t2 = await call(turn, { text: "I search the room", n: 1 });
ok("the turn plays when called again", t2.result.moves === 2 && !t2.result.repeat, t2.result.moves);

const ooc = await call(turn, { text: "OOC what am I carrying?", n: 2 });
ok("an OOC question is answered", ooc.result.entry.ooc && ooc.result.entry.out.length > 0, ooc.result.entry);
try { await call(turn, { text: "  ", n: 3 }); ok("an empty move is refused", false); } catch (e) { ok("an empty move is refused", e.reason === "empty", e.reason); }
try { await call(turn, { text: "hello", n: 0 }, { id: "nobody" }); ok("no run, no turn", false); } catch (e) { ok("no run, no turn", e.reason === "no_run", e.reason); }
await onPlayerDelete({ player: { id: "p1" }, guest: null, db }); ok("deleting a player's data removes the run", !rows.has("p1"));
console.log("bad", bad);
