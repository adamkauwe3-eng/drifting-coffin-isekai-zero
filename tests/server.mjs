// Plays the server's turn function with a stand-in database, memory and model, the way the platform would call it.
// Run with: node tests/server.mjs    It should end with "bad 0".
import { open, begin, turn, options, choose, consent, report, onPlayerDelete } from "../backend/index.js";
import Story from "../backend/lib/story.js";
let bad = 0; const ok = (name, yes, got) => { if (!yes) { bad++; console.log("BAD ", name, JSON.stringify(got)?.slice(0, 300)); } };
const rows = new Map(), mem = new Map(), calls = [];
const sharing = new Map(), sharedTurns = [], reports = [];
const db = {
  first: async (sql, vals) => /FROM reports/.test(sql) ? { n: reports.filter(r => r.player_id === vals[0] && r.at > vals[1]).length } : rows.get(vals[0]) || null,
  upsert: async (table, row) => { (table === "sharing" ? sharing : rows).set(row.player_id, row); return row; },
  insert: async (table, row) => { if (table !== "reports") throw new Error("no such table " + table); reports.push(row); return row; },
  query: async (sql, vals) => {
    const del = /^DELETE FROM (\w+) WHERE player_id = \?$/.exec(sql);
    if (del) { const t = del[1], id = vals[0]; if (t === "runs") rows.delete(id); else if (t === "sharing") sharing.delete(id); else { const l = t === "shared_turns" ? sharedTurns : t === "reports" ? reports : null; if (!l) throw new Error("no such table " + t); for (let i = l.length - 1; i >= 0; i--) if (l[i].player_id === id) l.splice(i, 1); } return { rows: [] }; }
    if (/^INSERT INTO shared_turns /.test(sql)) { const [run_id, n, player_id, at, seed, diff, mode, models, arcane, turn] = vals, row = { run_id, n, player_id, at, seed, diff, mode, models, arcane, turn }, i = sharedTurns.findIndex(r => r.run_id === run_id && r.n === n); if (i >= 0) sharedTurns[i] = row; else sharedTurns.push(row); return { rows: [] }; }
    throw new Error("unexpected SQL: " + sql);
  },
};
const memory = { get: async k => mem.get(k) ?? null, set: async (k, v) => { mem.set(k, v); return true; } };
const refuse = (message, reason) => Object.assign(new Error(message), { code: "refused", reason });
let allowance = Infinity;
const reply = body => {
  const sys = body.messages[0].content;
  if (/^You turn one move/.test(sys)) return JSON.stringify({ ...(/ONE MORE FIELD/.test(sys) ? { say: "You run a hand along the bunk. A plasma rifle sits on the shelf." } : {}), go: "", do: /search/.test(body.messages[1].content.split("\n").pop()) ? "search" : "none", level: 3, what: "look around" });
  if (/^You plan places/.test(sys)) return "Here you go: " + JSON.stringify({ scene: "A cabin left in a hurry.", things: ["steel bunk bolted to the wall", "grey blanket on the deck", "tin mug on the shelf", "boots under the bunk", "locker with a dented door", "paper calendar"] });
  if (/^You keep the record/.test(sys)) return JSON.stringify({ new: [], gone: [], changed: [], taken: [], loot: [], voices: [] });
  const story = "You stand in your quarters. The storm lights hum.";
  if (!/ONE MORE JOB/.test(sys)) return story;
  const plan = /PLAN THIS PLACE FIRST/.test(body.messages[1].content) ? '@@PLAN\n{"scene":"A cabin left in a hurry.","things":["steel bunk bolted to the wall","grey blanket on the deck","tin mug on the shelf","boots under the bunk","locker with a dented door","paper calendar"]}\n' : "";
  return plan + "@@STORY\n" + story + (fold.mug ? " A chipped enamel mug sits on the storm lights." : "") + '\n@@RECORD\n{"new":' + (fold.mug ? '["a chipped enamel mug"]' : "[]") + ',"gone":[],"changed":[],"taken":[],"loot":[],"voices":[]}';
};
const fold = { mug: false };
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
await call(choose, { mode: "max" });            // the checks below are the full game's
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
ok("the audit comes with the turn: how it was read, what was ruled, what the writer set, what went on record", /look around/.test(t1.result.entry.read) && Array.isArray(t1.result.entry.events) && t1.result.entry.wrote?.some(w => /^Things: /.test(w)) && "kept" in t1.result.entry, t1.result.entry);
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

// ---- the player's own models, Lite mode and the thinking switch
const job = c => { const k = c.messages[0].content; return k.startsWith("You turn one move") ? "read" : k.startsWith("You plan places") ? "direct" : k.startsWith("You keep the record") ? "check" : "write"; };
const opt = (await call(options)).result;
ok("the list holds text models only, with prices", opt.models.length === 3 && opt.models.every(m => m.id && typeof m.in === "number" && typeof m.out === "number") && opt.default === "test-model", opt.models);
ok("nothing is chosen to begin with", opt.set.mode === "max" && !opt.set.think && Object.values(opt.set.models).every(v => v === ""), opt.set);
try { await call(choose, { models: { write: "made-up" } }); ok("a made-up model is refused", false); } catch (e) { ok("a made-up model is refused", e.reason === "no_model", e.reason); }
try { await call(choose, { models: { write: "painter" } }); ok("a picture model is refused", false); } catch (e) { ok("a picture model is refused", e.reason === "no_model", e.reason); }
try { await choose({ data: { mode: "bare" }, player: null, db, ai, memory, refuse }); ok("a guest can't choose", false); } catch (e) { ok("a guest can't choose", e.reason === "sign_in", e.reason); }
const picked = (await call(choose, { models: { write: "thinker", read: "cheap", check: "cheap" } })).result;
ok("a choice is kept", picked.set.models.write === "thinker" && picked.set.models.read === "cheap" && picked.set.models.direct === "" && (await call(options)).result.set.models.check === "cheap", picked.set);
let mark = calls.length; const nb = (await call(begin, { diff: "easy", seed: "MODELS1" })).result;
ok("the choice goes to the next ship", (await call(options)).result.set.models.write === "thinker");
const t3 = await call(turn, { text: "I look around my quarters", n: nb.moves }), mine = calls.slice(mark);
ok("each job runs on the model picked for it", mine.length >= 3 && mine.every(c => c.model === ({ read: "cheap", check: "cheap", write: "thinker", direct: "test-model" })[job(c)]), mine.map(c => [job(c), c.model]));
ok("a writer that must think gets room for it and the lowest level", mine.filter(c => job(c) === "write").every(c => c.reasoning_effort === "minimal" && c.max_tokens === 4100), mine.filter(c => job(c) === "write").map(c => [c.reasoning_effort, c.max_tokens]));
await call(choose, { models: { write: "" }, think: true }); mark = calls.length;
await call(turn, { text: "I sit on the bunk", n: t3.result.moves });
ok("a writer asked to think isn't told not to", calls.slice(mark).filter(c => job(c) === "write").every(c => !("reasoning_effort" in c) && c.max_tokens === 4100) && calls.slice(mark).filter(c => job(c) === "read").every(c => !("reasoning_effort" in c)), calls.slice(mark).map(c => [job(c), c.model, c.reasoning_effort, c.max_tokens]));

await call(choose, { mode: "bare", think: false }); mark = calls.length;
const before2 = JSON.parse(rows.get("p1").data).moves, l1 = await call(turn, { text: "I look around my quarters", n: before2 });
ok("Bare is one call a turn, on the reader's model", calls.length - mark === 1 && calls[mark].model === "cheap" && /ONE MORE FIELD/.test(calls[mark].messages[0].content), calls.slice(mark).map(c => [job(c), c.model]));
ok("Bare still gives a passage, and it reaches the page", l1.result.entry.out.length > 0 && l1.pieces.filter(p => p.t).map(p => p.t).join("") === l1.result.entry.out, l1.result.entry.out);
ok("the reader's line is kept and the gear it made up is cut", /bunk/.test(l1.result.entry.out) && !/plasma/i.test(l1.result.entry.out), l1.result.entry.out);
ok("nothing hidden in a Bare turn", !hidden(l1));
mark = calls.length; const lo = await call(turn, { text: "OOC what am I carrying?", n: l1.result.moves });
ok("an OOC question in Bare is still answered by a model", lo.result.entry.ooc && lo.result.entry.out.length > 0 && calls.length - mark === 1 && calls[mark].model === "cheap", calls.slice(mark).map(c => [job(c), c.model]));
await call(choose, { mode: "max" }); mark = calls.length;
await call(turn, { text: "I stand up", n: lo.result.moves });
ok("going back to Max brings the writer and checker back", ["read", "write", "check"].every(j => calls.slice(mark).some(c => job(c) === j)), calls.slice(mark).map(job));

// ---- Lite: two calls. The reader, then a writer that plans a new place and keeps the record in the same answer.
try { await call(choose, { mode: "turbo" }); } catch {} ok("a mode that doesn't exist changes nothing", (await call(options)).result.set.mode === "max");
await call(choose, { mode: "lite", models: { write: "thinker", read: "cheap", direct: "test-model", check: "test-model" } });
const lb = (await call(begin, { diff: "normal", seed: "LITE01" })).result; mark = calls.length;
const k1 = await call(turn, { text: "I look around my quarters", n: lb.moves }), two = calls.slice(mark), saved1 = JSON.parse(rows.get("p1").data);
ok("Lite is two calls: the reader's model, then the writer's", two.length === 2 && job(two[0]) === "read" && two[0].model === "cheap" && job(two[1]) === "write" && two[1].model === "thinker", two.map(c => [job(c), c.model]));
ok("the writer is asked to plan the new place and keep the record", /ONE MORE JOB/.test(two[1].messages[0].content) && /PLAN THIS PLACE FIRST/.test(two[1].messages[1].content) && /ON RECORD HERE/.test(two[1].messages[1].content) && /YOU MAY|SIDE QUESTS|PLACES YOU'VE ALREADY DECIDED/.test(two[1].messages[1].content), two[1].messages[1].content.slice(-600));
ok("the reader is not asked for a story line in Lite", !/ONE MORE FIELD/.test(two[0].messages[0].content));
ok("only the passage reaches the page", k1.result.entry.out === "You stand in your quarters. The storm lights hum." && k1.pieces.filter(p => p.t).map(p => p.t).join("") === k1.result.entry.out && !/@@|"new"|"scene"/.test(JSON.stringify(k1.pieces.filter(p => p.t)) + k1.result.entry.out), [k1.result.entry.out, k1.pieces.filter(p => p.t)]);
ok("the passage still arrives in pieces", k1.pieces.filter(p => p.t).length > 2, k1.pieces.filter(p => p.t).length);
const here = Object.values(saved1.things || {}).flat().map(o => o.what || o);
ok("the plan in the same answer furnished the place", Object.values(saved1.canon || {}).some(c => /left in a hurry/.test(c)) && here.some(w => /tin mug/.test(w)), [saved1.canon, here]);
fold.mug = true; mark = calls.length;
const k2 = await call(turn, { text: "I sit on the bunk", n: k1.result.moves }), saved2 = JSON.parse(rows.get("p1").data);
ok("a place already planned isn't planned again", calls.length - mark === 2 && !/PLAN THIS PLACE FIRST/.test(calls[mark + 1].messages[1].content) && /ON RECORD HERE\n1\. /.test(calls[mark + 1].messages[1].content), calls[mark + 1].messages[1].content.slice(-400));
ok("the writer's own record is kept, with no checker call", Object.values(saved2.things || {}).flat().some(o => /chipped enamel mug/.test(o.what || o)) && !calls.slice(mark).some(c => job(c) === "check"), Object.values(saved2.things || {}).flat());
fold.mug = false;
const ko = await call(turn, { text: "OOC what am I carrying?", n: k2.result.moves });
ok("an OOC question in Lite is one plain answer", ko.result.entry.ooc && ko.result.entry.out.length > 0 && !/@@/.test(ko.result.entry.out));
ok("Lite turns carry the audit too, with the writer's own record as the checker's line", /typed as a 3/.test(k2.result.entry.read) && k1.result.entry.wrote?.some(w => /^Scene: /.test(w)) && Array.isArray(k2.result.entry.kept) && k2.result.entry.kept.some(k => /mug/.test(k)), [k1.result.entry.wrote, k2.result.entry.kept, k2.result.entry.read]);
ok("nothing hidden in Lite turns", !hidden(k1) && !hidden(k2));
ok("the parts of an answer are told apart, markers or not", (u => u.plan.scene === "x" && u.story === "Hello there." && u.record.new.length === 0)(Story.unfold('@@PLAN\n{"scene":"x"}\n@@STORY\nHello there.\n@@RECORD\n{"new":[]}')) && Story.unfold("Just a passage.").story === "Just a passage." && (u => u.plan?.scene === "x" && u.story === "Then the passage.")(Story.unfold('@@PLAN {"scene":"x"} Then the passage.')) && Story.unfold("@@STORY\nOnly story.").record === null);
await call(choose, { mode: "max", models: { write: "", read: "cheap", direct: "", check: "cheap" } });

mem.set("models:text", { default: "test-model", list: [{ id: "test-model", name: "Test", in: 10, out: 40, cached: 1, thinks: true, off: true }] }); mark = calls.length;
await call(turn, { text: "I wait", n: JSON.parse(rows.get("p1").data).moves });
ok("a picked model that Isekai Zero dropped falls back to its suggestion", calls.slice(mark).every(c => c.model === "test-model"), calls.slice(mark).map(c => c.model));

// ---- alpha testing: the box that asks to share runs, the full transcript, and reports
{ mem.delete("models:text"); const st = (await call(open)).result; ok("until the player answers the box, the game says nobody has asked", st.share === null, st.share);
  ok("nothing is shared before a yes", sharedTurns.length === 0, sharedTurns.length);
  try { await consent({ data: { share: true }, player: null, db, refuse }); ok("a guest can't answer for anyone", false); } catch (e) { ok("a guest can't answer for anyone", e.reason === "sign_in", e.reason); }
  const no = (await call(consent, { share: false })).result; ok("a no is kept", no.share === false && (await call(open)).result.share === false && sharing.get("p1").share === 0);
  await call(turn, { text: "I look around", n: JSON.parse(rows.get("p1").data).moves }); ok("a turn after a no shares nothing", sharedTurns.length === 0);
  const yes = (await call(consent, { share: true })).result; ok("a yes is kept", yes.share === true && sharing.get("p1").share === 1 && (await call(open)).result.share === true);
  await call(choose, { mode: "lite", models: { write: "thinker", read: "cheap" } });
  const sb = (await call(begin, { diff: "hard", seed: "SHARE1" })).result; ok("the answer goes with the player to the next ship", sb.share === true);
  const s1 = await call(turn, { text: "I look around my quarters", n: sb.moves }), s2 = await call(turn, { text: "I sit on the bunk", n: s1.result.moves }), run = JSON.parse(rows.get("p1").data);
  ok("every turn of a shared run is kept whole", sharedTurns.length === 2 && sharedTurns.every(r => r.player_id === "p1" && r.run_id === run.id && r.seed === "SHARE1" && r.diff === "hard" && r.mode === "lite"), sharedTurns.map(r => [r.run_id, r.n, r.seed, r.mode]));
  const kept1 = JSON.parse(sharedTurns[0].turn), models1 = JSON.parse(sharedTurns[0].models);
  ok("the transcript has the move, the passage and the game's record of the turn", kept1.you === "I look around my quarters" && /storm lights/.test(kept1.out) && kept1.read && Array.isArray(kept1.events) && kept1.wrote?.some(w => /^Scene: /.test(w)), kept1);
  ok("it says which model did each job and what the turn cost", models1.read === "cheap" && models1.write === "thinker" && sharedTurns[0].arcane > 0, [models1, sharedTurns[0].arcane]);
  ok("the turn numbers run in order", sharedTurns[0].n === 1 && sharedTurns[1].n === 2, sharedTurns.map(r => r.n));
  ok("the page is sent none of it", !/SHARE1/.test(JSON.stringify(s1) + JSON.stringify(s2)));
  const r1 = (await call(report, { text: "  The door said locked but I had the key.  " })).result;
  ok("a report is kept with its run and turn", r1.sent && r1.shared && reports.length === 1 && reports[0].note === "The door said locked but I had the key." && reports[0].run_id === run.id && reports[0].n === 2, reports);
  try { await call(report, { text: "   " }); ok("an empty report is refused", false); } catch (e) { ok("an empty report is refused", e.reason === "empty", e.reason); }
  for (let i = 0; i < 19; i++) await call(report, { text: "again " + i });
  try { await call(report, { text: "one too many" }); ok("reports are capped for a day", false); } catch (e) { ok("reports are capped for a day", e.reason === "too_many" && reports.length === 20, [e.reason, reports.length]); }
  ok("a long report is cut to a thousand characters", (await (async () => { reports.length = 0; await call(report, { text: "x".repeat(5000) }); return reports[0].note.length; })()) === 1000);
  await call(consent, { share: false });
  ok("taking the yes back removes what was shared", sharedTurns.length === 0 && reports.length === 0 && sharing.get("p1").share === 0, [sharedTurns.length, reports.length]);
  await call(consent, { share: true }); await call(turn, { text: "I stand up", n: JSON.parse(rows.get("p1").data).moves }); await call(report, { text: "note" });
  await call(choose, { mode: "max", models: { write: "", read: "cheap", direct: "", check: "cheap" } }); }
await onPlayerDelete({ player: { id: "p1" }, guest: null, db }); ok("deleting a player's data removes the run, the answer, the transcript and the reports", !rows.has("p1") && !sharing.has("p1") && sharedTurns.length === 0 && reports.length === 0, [rows.has("p1"), sharing.has("p1"), sharedTurns.length, reports.length]);
console.log("bad", bad);
