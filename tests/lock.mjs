// Plays the server's turn function with a stand-in database, memory and model, the way the platform would call it.
// Run with: node tests/server.mjs    It should end with "bad 0".
import { open, begin, turn, options, choose, entries, slots, saveSlot, loadSlot, consent, report, onPlayerDelete } from "../backend/index.js";
import Story from "../backend/lib/story.js";
let bad = 0; const ok = (name, yes, got) => { if (!yes) { bad++; console.log("BAD ", name, JSON.stringify(got)?.slice(0, 300)); } };
import { makeDb } from "./db.mjs";
const { db, rows, sharing, shared, reports: reported, run: sqlRun, count } = makeDb(), mem = new Map(), calls = [];
const memory = { get: async k => mem.get(k) ?? null, set: async (k, v) => { mem.set(k, v); return true; } };
const refuse = (message, reason) => Object.assign(new Error(message), { code: "refused", reason });
let allowance = Infinity;
const reply = body => {
  const sys = body.messages[0].content;
  if (/^You turn one move/.test(sys)) return JSON.stringify({ ...(/ONE MORE FIELD/.test(sys) ? { say: "You run a hand along the bunk. A plasma rifle sits on the shelf." } : {}), go: "", do: /search/.test(body.messages[1].content.split("\n").pop()) ? "search" : "none", level: 3, what: "look around" });
  if (/^You plan places/.test(sys)) return "Here you go: " + JSON.stringify({ scene: "A cabin left in a hurry.", things: ["steel bunk bolted to the wall", "grey blanket on the deck", "tin mug on the shelf", "boots under the bunk", "locker with a dented door", "paper calendar"] });
  if (/^You keep the record/.test(sys)) return JSON.stringify({ new: [], gone: [], changed: [], taken: [], loot: [], voices: [] });
  if (/^You keep the log/.test(sys)) { if (logs.fail) throw Object.assign(new Error("model is down"), { code: "upstream" }); logs.n++; return JSON.stringify({ entry: `Log ${logs.n}. I went through my quarters again and kept to the routine, checked the locker and the bunk, and listened at the door before I moved on. Nothing came for me.`, facts: [`Fact ${logs.n}a: the Chief searched their quarters.`, `Fact ${logs.n}b: the locker door is dented.`, "The Chief is unhurt.", "Nobody else has been met.", "The storm lights are still on.", "The door to the hall is shut."], gist: `Gist ${logs.n}: the Chief kept to their quarters.` }); }
  const story = "You stand in your quarters. The storm lights hum.";
  if (!/ONE MORE JOB/.test(sys)) return story;
  const plan = /PLAN THIS PLACE FIRST/.test(body.messages[1].content) ? '@@PLAN\n{"scene":"A cabin left in a hurry.","things":["steel bunk bolted to the wall","grey blanket on the deck","tin mug on the shelf","boots under the bunk","locker with a dented door","paper calendar"]}\n' : "";
  return plan + "@@STORY\n" + story + (fold.mug ? " A chipped enamel mug sits on the storm lights." : "") + '\n@@RECORD\n{"new":' + (fold.mug ? '["a chipped enamel mug"]' : "[]") + ',"gone":[],"changed":[],"taken":[],"loot":[],"voices":[]}';
};
const fold = { mug: false }, logs = { n: 0, fail: false };
const ai = {
  models: async () => ({ default: "test-model", data: [
    { id: "test-model", kind: "text", name: "Test", pricing: { prompt: 10, completion: 40, cached: 1 }, supports: { reasoning: true, reasoning_off: true } },
    { id: "cheap", kind: "text", name: "Cheap", pricing: { prompt: 1, completion: 4, cached: .1 }, supports: { reasoning: false } },
    { id: "thinker", kind: "text", name: "Thinker", pricing: { prompt: 90, completion: 400, cached: 9 }, supports: { reasoning: true, reasoning_off: false } },
    { id: "painter", kind: "image", name: "Painter" }] }),
  text: async body => {
    calls.push(body); if (allowance-- <= 0) throw Object.assign(new Error("allow more"), { code: "allowance_needed" });
    ok("every call names a listed text model", ["test-model", "cheap", "thinker"].includes(body.model), body.model); ok("every call caps its answer", body.max_tokens > 0 && body.max_tokens <= (body.model === "cheap" || body.reasoning_effort === "none" ? 2050 : 4900), body.max_tokens);
    ok("thinking is off where the model allows, and given room where it doesn't", body.model === "test-model" ? body.reasoning_effort === "none" || body.max_tokens > 3000 : body.model === "cheap" ? !("reasoning_effort" in body) : body.max_tokens > 3000, [body.model, body.reasoning_effort, body.max_tokens]);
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
ok("a new player starts in Lite", (await call(options)).result.set.mode === "lite");

// Open testing: everyone plays Lite with the writer thinking, on the game's pick, and nobody can change it.
const o = (await call(options, {})).result.set;
ok("locked to Lite", o.mode === "lite" && o.locked === true, JSON.stringify(o));
ok("the writer thinks", o.think === true);
ok("every job on the game's pick", Object.values(o.models).every(m => m === ""));
for (const d of [{ mode: "max" }, { think: false }, { models: { write: "cheap" } }])
  try { await call(choose, d); ok("a change is refused: " + JSON.stringify(d), false); } catch (e) { ok("a change is refused: " + JSON.stringify(d), e.reason === "locked", e.reason); }
const after = (await call(options, {})).result.set; ok("nothing changed", after.mode === "lite" && after.think === true);

console.log("bad", bad);
