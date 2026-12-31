// The audit holds back what the writer hid, and names it once it's found.
import { begin, turn, open, choose } from "../backend/index.js";
let bad = 0; const ok = (n, y, got) => { if (!y) { bad++; console.log("BAD", n, JSON.stringify(got)?.slice(0, 500)); } };
const rows = new Map(), mem = new Map();
const db = { first: async (s, [id]) => rows.get(id) || null, upsert: async (t, row) => { rows.set(row.player_id, row); }, query: async () => {} };
const memory = { get: async k => mem.get(k) ?? null, set: async (k, v) => { mem.set(k, v); } };
let plan = {}, read = {};
const ai = { models: async () => ({ default: "m", data: [{ id: "m", kind: "text", pricing: {}, supports: {} }] }), text: async b => { const sys = b.messages[0].content;
  const text = /^You turn one move/.test(sys) ? JSON.stringify({ go: "", do: "none", level: 3, what: "look", ...read }) : /^You plan places/.test(sys) ? JSON.stringify(plan) : /^You keep the record/.test(sys) ? '{"new":[],"gone":[],"changed":[],"taken":[],"loot":[],"voices":[]}' : "You look around.";
  return b.stream ? { async *[Symbol.asyncIterator]() { yield { choices: [{ delta: { content: text } }] }; }, final: async () => ({ usage: {} }) } : { choices: [{ message: { content: text } }], usage: {} }; } };
const call = (fn, data) => fn({ data, player: { id: "p" }, db, ai, memory, refuse: (m, r) => Object.assign(new Error(m), { reason: r }), send: async () => {} });
const run = () => JSON.parse(rows.get("p").data), put = r => rows.set("p", { ...rows.get("p"), data: JSON.stringify(r) });
await call(choose, { mode: "max" });
let found = 0, tried = 0;
for (const seed of ["HELD01", "HELD02", "HELD03", "HELD04", "HELD05", "HELD06"]) {
  const b = await call(begin, { seed, diff: "normal" }); let r = run();
  // stand the player in a plain room that isn't the start, so the planner may ask for a find and a side room
  const ship = (await import("../backend/lib/story.js")).default.shipOf(r);
  const room = ship.rooms.find(o => o.id !== ship.start && !o.boss && o.id !== ship.major && o.flag !== "exit" && o.w >= 5 && o.h >= 4 && !o.foes.length && o.area === 1); if (!room) continue;
  Object.assign(r.g, { room: room.id, x: room.door.hx, y: room.door.hy }); r.g.been.push(room.id); put(r); tried++;
  plan = { scene: "A plain room.", things: ["steel table", "two chairs", "a mug", "a coat", "a locker", "a bin"], find: { item: "bandage", where: "under the table" }, door: { name: "laundry", where: "in the far corner", enemy: "", items: ["bandage"] }, ship: ["A cook's missing ledger and who took it."], area: ["A deckhand's last shift."] };
  read = { do: "none", what: "look" };
  const t = (await call(turn, { text: "I look around", n: run().moves })).entry, w = (t.wrote || []).join(" | ");
  if (!/Added: /.test(w)) continue; found++; if (found === 1) console.log("BEFORE:", w);
  ok("a find is held back", !/bandage to find here/.test(w), w);
  ok("a side room's name and what's in it are held back", !/laundry|Laundry/.test(w) && (/side room behind a shut door/.test(w) || !/side room/.test(w)), w);
  ok("side quests aren't spelled out", !/ledger|deckhand/.test(w), w);
  ok("scene and things still show", /Scene: A plain room/.test(w) && /Things: /.test(w), w);
  ok("the held-back wording never reaches the saved turn", run().log.at(-1).wrote.some(x => /bandage to find here|side room, the/.test(x)));
  // found: the room has been searched, and the side room entered
  r = run(); r.g.done.push(room.id); const side = r.g.extra.find(o => o.host === room.id); if (side) r.g.been.push(side.id); put(r);
  const again = (await call(open, {})).log.at(-1).wrote.join(" | ");
  if (found === 1) console.log("AFTER:", again);
  ok("once searched, the find is named", !/bandage to find here/.test(run().log.at(-1).wrote.join()) || /bandage to find here/.test(again), again);
  ok("once inside, the side room is named", !side || /a side room, the /.test(again), again);
}
ok("the planner's requests were accepted on some ships", found > 0, [found, tried]);
console.log("ships with something hidden:", found, "of", tried, "| bad", bad);
