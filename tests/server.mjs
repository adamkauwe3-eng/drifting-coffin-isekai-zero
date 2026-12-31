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
await call(choose, { mode: "max" });            // the checks below are the full game's
ok("open gives a view and the opening", first.view && first.log.length === 2 && /storm/i.test(first.log[0].out), first.log);
ok("the seed stays on the server", !JSON.stringify(first).includes(JSON.parse(rows.get("p1").data).seed), first.view.seed);
ok("nothing hidden in what open sends", !hidden(first));
const hard = (await call(begin, { diff: "hard", into: "men", seed: "abc123" })).result;
ok("begin takes a difficulty and a seed", JSON.parse(rows.get("p1").data).diff === "hard" && JSON.parse(rows.get("p1").data).seed === "ABC123" && hard.view.difficulty === "hard", hard.view.difficulty);
ok("begin ignores rules sent by a page", JSON.parse(rows.get("p1").data).rules === "");

ok("until the player answers the box, the game says nobody has asked", first.share === null && hard.share === null, [first.share, hard.share]);
try { await call(turn, { text: "I look around my quarters", n: hard.moves }); ok("no turn is played before the test terms are accepted", false); } catch (e) { ok("no turn is played before the test terms are accepted", e.reason === "test_terms", e.reason); }
await call(consent, { share: true });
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

// ---- alpha testing: the box that asks to share runs, the full transcript, and reported()
{ mem.delete("models:text"); sqlRun("DELETE FROM shared_turns");
  try { await consent({ data: { share: true }, player: null, db, refuse }); ok("a guest can't answer for anyone", false); } catch (e) { ok("a guest can't answer for anyone", e.reason === "sign_in", e.reason); }
  const no = (await call(consent, { share: false })).result; ok("a no is kept", no.share === false && (await call(open)).result.share === false && sharing.get("p1").share === 0);
  try { await call(turn, { text: "I look around", n: JSON.parse(rows.get("p1").data).moves }); ok("a no stops play", false); } catch (e) { ok("a no stops play, and nothing is shared", e.reason === "test_terms" && shared().length === 0, e.reason); }
  const yes = (await call(consent, { share: true })).result; ok("a yes is kept", yes.share === true && sharing.get("p1").share === 1 && (await call(open)).result.share === true);
  await call(choose, { mode: "lite", models: { write: "thinker", read: "cheap" } });
  const sb = (await call(begin, { diff: "hard", seed: "SHARE1" })).result; ok("the answer goes with the player to the next ship", sb.share === true);
  const s1 = await call(turn, { text: "I look around my quarters", n: sb.moves }), s2 = await call(turn, { text: "I sit on the bunk", n: s1.result.moves }), run = JSON.parse(rows.get("p1").data);
  ok("every turn of a shared run is kept whole", shared().length === 2 && shared().every(r => r.player_id === "p1" && r.run_id === run.id && r.seed === "SHARE1" && r.diff === "hard" && r.mode === "lite"), shared().map(r => [r.run_id, r.n, r.seed, r.mode]));
  const kept1 = JSON.parse(shared()[0].turn), models1 = JSON.parse(shared()[0].models);
  ok("the transcript has the move, the passage and the game's record of the turn", kept1.you === "I look around my quarters" && /storm lights/.test(kept1.out) && kept1.read && Array.isArray(kept1.events) && kept1.wrote?.some(w => /^Scene: /.test(w)), kept1);
  ok("it says which model did each job and what the turn cost", models1.read === "cheap" && models1.write === "thinker" && shared()[0].arcane > 0, [models1, shared()[0].arcane]);
  ok("the turn numbers run in order", shared()[0].n === 1 && shared()[1].n === 2, shared().map(r => r.n));
  ok("the page is sent none of it", !/SHARE1/.test(JSON.stringify(s1) + JSON.stringify(s2)));
  const r1 = (await call(report, { text: "  The door said locked but I had the key.  " })).result;
  ok("a report is kept with its run and turn", r1.sent && r1.shared && reported().length === 1 && reported()[0].note === "The door said locked but I had the key." && reported()[0].run_id === run.id && reported()[0].n === 2, reported());
  try { await call(report, { text: "   " }); ok("an empty report is refused", false); } catch (e) { ok("an empty report is refused", e.reason === "empty", e.reason); }
  for (let i = 0; i < 19; i++) await call(report, { text: "again " + i });
  try { await call(report, { text: "one too many" }); ok("reported() are capped for a day", false); } catch (e) { ok("reported() are capped for a day", e.reason === "too_many" && reported().length === 20, [e.reason, reported().length]); }
  ok("a long report is cut to a thousand characters", (await (async () => { sqlRun("DELETE FROM reports"); await call(report, { text: "x".repeat(5000) }); return reported()[0].note.length; })()) === 1000);
  await call(consent, { share: false });
  ok("taking the yes back removes what was shared", shared().length === 0 && reported().length === 0 && sharing.get("p1").share === 0, [shared().length, reported().length]);
  await call(consent, { share: true }); await call(turn, { text: "I stand up", n: JSON.parse(rows.get("p1").data).moves }); await call(report, { text: "note" });
  await call(choose, { mode: "max", models: { write: "", read: "cheap", direct: "", check: "cheap" } }); }

// ---- the Chief's log: an entry every 30 story turns, on a save and at the end, and the writer works from its facts
{ mem.delete("models:text"); await call(choose, { mode: "max", models: { write: "thinker", read: "cheap", direct: "", check: "cheap" } });
  const R = () => JSON.parse(rows.get("p1").data), isLog = c => c.messages[0].content.startsWith("You keep the log"), writerOf = l => l.filter(c => job(c) === "write" && !isLog(c)).at(-1);
  let st = (await call(begin, { diff: "normal", seed: "LOG001" })).result; logs.n = 0;
  ok("a run has its own id, a seat for the Chief and an empty log", R().id && R().seats.chief === "p1" && Array.isArray(R().entries) && count("seats") === 1 && count("playing") === 1 && count("games") === 1, [R().id, R().seats, count("seats"), count("games")]);
  const play = async text => { const m = calls.length, r = await call(turn, { text, n: R().moves }); return { r, made: calls.slice(m) }; };
  let last = await play("I search the room"); for (let i = 2; i <= 6; i++) last = await play("I check the room, pass " + i);
  ok("before the first entry the writer gets the last five turns and no history", (writerOf(last.made).messages[1].content.match(/^PLAYER: /gm) || []).length === 5 && !/THE RUN SO FAR/.test(writerOf(last.made).messages[1].content), (writerOf(last.made).messages[1].content.match(/^PLAYER: /gm) || []).length);
  await play("OOC what am I carrying?"); await play("OOC where am I?");
  for (let i = 7; i <= 29; i++) last = await play("I check the room, pass " + i);
  ok("no entry before thirty story turns, and questions out of character don't count", R().entries.length === 0 && !last.made.some(isLog) && R().turns === 29, [R().entries.length, R().turns]);
  ok("every turn is still in the run until an entry has it", R().log.filter(t => t.you && !t.ooc).length === 29, R().log.length);
  last = await play("I check the room, pass 30"); let run = R();
  ok("the thirtieth story turn writes entry 1, in one call after the passage, on the writer's model", run.entries.length === 1 && last.made.filter(isLog).length === 1 && last.made.findIndex(isLog) === last.made.length - 1 && last.made.find(isLog).model === "thinker", last.made.map(c => [job(c), c.model, isLog(c)]));
  ok("the entry has the Chief's text, the writer's facts and a gist", /^Log 1\./.test(run.entries[0].text) && run.entries[0].facts.length === 6 && /^Gist 1/.test(run.entries[0].gist) && run.entries[0].n === 1, run.entries[0]);
  ok("the turns it covers are gone, except the last two", run.log.filter(t => t.you && !t.ooc).length === 2 && run.log.filter(t => !t.ooc).every(t => t.in === 1), run.log.map(t => [t.you?.slice(-7), t.in]));
  ok("the player is told the log has a new entry", /Log entry 1 is written/.test(last.r.result.note) && last.r.result.entries === 1, last.r.result.note);
  ok("the log call was sent what was typed, what the code ruled and the passages", (c => /PLAYER TYPED: I search the room/.test(c) && /PLAYER TYPED: I check the room, pass 2\b/.test(c) && /THE CODE RULED: /.test(c) && /PASSAGE.*storm lights/.test(c) && !/what am I carrying/.test(c))(last.made.find(isLog).messages[1].content), last.made.find(isLog).messages[1].content.slice(0, 400));
  ok("the facts never reach the page", !/Fact 1a|Gist 1/.test(JSON.stringify(last.r)) && !/Fact 1a|Gist 1/.test(JSON.stringify((await call(open)).result)));
  const o1 = (await call(open)).result;
  ok("Continue opens on the newest entry and then the last passage", o1.log.length === 2 && o1.log[0].entry === 1 && /^Log 1\./.test(o1.log[0].out) && o1.log[1].you === "I check the room, pass 30" && o1.entries === 1, o1.log.map(t => [t.entry, t.you]));
  last = await play("I check the room, pass 31");
  const w = writerOf(last.made).messages[1].content;
  ok("after an entry the writer gets its facts in full and only the last two turns", /THE RUN SO FAR/.test(w) && /Fact 1a/.test(w) && /Fact 1b/.test(w) && (w.match(/^PLAYER: /gm) || []).length === 2, (w.match(/^PLAYER: /gm) || []).length);
  ok("the Chief's own words never go to the writer or the reader", last.made.filter(c => !isLog(c)).every(c => !/Log 1\. I went through/.test(JSON.stringify(c.messages))));
  // a failed call keeps the turns and is tried again
  logs.fail = true; for (let i = 32; i <= 60; i++) last = await play("I check the room, pass " + i); run = R();
  ok("when the log call fails the turn still plays and nothing is dropped", run.entries.length === 1 && run.log.filter(t => t.you && !t.ooc && !t.in).length === 30 && run.moves === last.r.result.moves, [run.entries.length, run.log.filter(t => !t.in && t.you && !t.ooc).length]);
  last = await play("I check the room, pass 61"); ok("it's tried again on the next turn", last.made.some(isLog) && R().entries.length === 1 && R().log.filter(t => t.you && !t.ooc && !t.in).length === 31);
  logs.fail = false; last = await play("I check the room, pass 62"); run = R();
  ok("once it works, one entry takes in everything that was waiting", run.entries.length === 2 && run.log.filter(t => t.you && !t.ooc).length === 2 && (last.made.find(isLog).messages[1].content.match(/PLAYER TYPED: /g) || []).length === 32, [run.entries.length, (last.made.find(isLog).messages[1].content.match(/PLAYER TYPED: /g) || []).length]);
  last = await play("I check the room, pass 63");
  ok("older facts go to the writer as a line, the newest in full", (x => /Earlier:\n- Gist 1/.test(x) && !/Fact 1a/.test(x) && /Fact 2a/.test(x))(writerOf(last.made).messages[1].content), writerOf(last.made).messages[1].content.slice(0, 500));
  ok("the log page has every entry", (e => e.length === 2 && /^Log 1\./.test(e[0].text) && /^Log 2\./.test(e[1].text) && !("facts" in e[0]))((await call(entries)).result.entries));
  // it gets less honest as the infection rises
  const honest = async eaten => { const r = R(); r.g.eaten = eaten; r.turns += 0; rows.set("p1", { data: JSON.stringify(r) }); const m = calls.length; await call(saveSlot, { slot: 3 }); const c = calls.slice(m).find(isLog); return c ? c.messages[0].content : ""; };
  for (let i = 0; i < 5; i++) await play("I wait a moment " + i);
  ok("an uninfected Chief writes it straight", /writes it straight/.test(await honest([])));
  for (let i = 0; i < 5; i++) await play("I wait again " + i);
  ok("with two worms eaten the entry starts to shade things", /started to shade it/.test(await honest(["goliath", "hunter"])));
  for (let i = 0; i < 5; i++) await play("I wait once more " + i);
  ok("with four it can't be trusted at all", /written for something else's benefit/.test(await honest(["goliath", "hunter", "worms", "choir"])));
  { const r = R(); r.g.eaten = []; rows.set("p1", { data: JSON.stringify(r) }); }

  // ---- save slots
  await call(begin, { diff: "hard", seed: "SLOT01" }); logs.n = 0;
  ok("starting a new game leaves the save slots alone", (await call(slots)).result.slots.filter(x => x.saved_at).length === 1 && (await call(slots)).result.slots.length === 3, (await call(slots)).result.slots);
  let m = calls.length, sv = (await call(saveSlot, { slot: 1 })).result;
  ok("saving with no turns played makes no call", calls.length === m && sv.slots[0].saved_at > 0 && !sv.logged && !sv.later && /^Hard, Your Quarters, /.test(sv.slots[0].label), [calls.length - m, sv.slots[0]]);
  for (let i = 1; i <= 6; i++) await play("I look about, " + i);
  m = calls.length; sv = (await call(saveSlot, { slot: 1 })).result;
  ok("saving with five or more new turns writes an entry for them", calls.length - m === 1 && isLog(calls[m]) && sv.logged?.n === 1 && R().entries.length === 1 && R().log.filter(t => t.you && !t.ooc && !t.in).length === 0, [calls.length - m, sv.logged, R().entries.length]);
  ok("the thirty-turn count starts over from a save", R().entries[0].turn === 6);
  for (let i = 7; i <= 9; i++) await play("I look about, " + i);
  m = calls.length; sv = (await call(saveSlot, { slot: 2 })).result;
  ok("saving with under five new turns folds them into the last entry", calls.length - m === 1 && /THE LAST ENTRY, WHICH YOU ARE REWRITING/.test(calls[m].messages[1].content) && R().entries.length === 1 && /^Log 2\./.test(R().entries[0].text) && R().log.filter(t => t.you && !t.ooc && !t.in).length === 0, [R().entries.length, R().entries[0].text.slice(0, 20)]);
  m = calls.length; sv = (await call(saveSlot, { slot: 2 })).result; ok("saving again straight away makes no call", calls.length === m);
  for (let i = 10; i <= 16; i++) await play("I look about, " + i);
  logs.fail = true; sv = (await call(saveSlot, { slot: 2 })).result; logs.fail = false;
  ok("if the log call fails the save still happens, with the turns kept", sv.later === true && !sv.logged && sv.slots[1].saved_at > 0 && R().log.filter(t => t.you && !t.ooc && !t.in).length === 7, [sv.later, R().log.length]);
  const saved2 = JSON.parse(db && (await db.first("SELECT data FROM slots WHERE player_id = ? AND slot = 2", ["p1"])).data);
  ok("a slot holds the whole run: its entries and the turns since", saved2.entries.length === 1 && saved2.log.filter(t => t.you && !t.ooc && !t.in).length === 7 && saved2.seed === "SLOT01" && saved2.g && saved2.id === R().id, [saved2.entries.length, saved2.log.length]);
  try { await call(saveSlot, { slot: 4 }); ok("there is no fourth slot", false); } catch (e) { ok("there is no fourth slot", e.reason === "no_slot", e.reason); }
  try { await call(loadSlot, { slot: 9 }); ok("an empty slot can't be loaded", false); } catch (e) { ok("an empty slot can't be loaded", e.reason === "empty_slot", e.reason); }
  // play on, die, and load
  for (let i = 17; i <= 19; i++) await play("I look about, " + i);
  { const r = R(), ship = Story.shipOf(r); r.g.health = 1; r.g.vented[r.g.room] = 1e9; rows.set("p1", { data: JSON.stringify(r) }); }
  let died; for (let i = 0; i < 4 && !R().g.over; i++) died = await play("I wait");
  ok("the run ended", !!R().g.over, R().g.over);
  ok("death writes a last entry", R().entries.at(-1).final && died.made.some(isLog) && /The Chief didn't live to write it/.test(died.made.find(isLog).messages[1].content) && /last log entry is written/.test(died.r.result.note), [R().entries.map(e => [e.n, e.final]), died.r.result.note]);
  try { await call(saveSlot, { slot: 1 }); ok("a finished run can't be saved over a slot", false); } catch (e) { ok("a finished run can't be saved over a slot", e.reason === "over", e.reason); }
  await call(choose, { mode: "lite" });
  const ld = (await call(loadSlot, { slot: 2 })).result, after = R();
  ok("a slot loads after dying, and the run is alive again where it was saved", !after.g.over && after.turns === 16 && after.entries.length === 1 && ld.view && !ld.view.over, [after.g.over, after.turns]);
  ok("loading opens on the newest entry and the last passage", ld.log.length === 2 && ld.log[0].entry === 1 && ld.log[1].you === "I look about, 16", ld.log.map(t => [t.entry, t.you]));
  ok("what the player chose in Models stays as it is now", after.set.mode === "lite");
  ok("the slot is still there after loading it", (await call(slots)).result.slots[1].saved_at > 0);
  await play("I look about once more"); ok("the loaded run plays on", R().turns === 17 && !R().g.over);
  await call(begin, { diff: "easy", seed: "SLOT02" }); const other = R().id; await call(loadSlot, { slot: 1 });
  ok("loading over a different run drops that run and leaves one under Continue", R().id !== other && R().seed === "SLOT01" && count("games") === 1 && count("playing") === 1 && count("seats") === 1, [count("games"), count("seats")]);
  ok("nothing hidden in what the slots or the log page send", !hidden((await call(slots)).result) && !hidden((await call(entries)).result) && !/SLOT01/.test(JSON.stringify((await call(slots)).result)));
  try { await slots({ player: null, db, refuse }); ok("a guest has no slots", false); } catch (e) { ok("a guest has no slots", e.reason === "sign_in", e.reason); }
  await call(choose, { mode: "max", models: { write: "", read: "cheap", direct: "", check: "cheap" } }); }
await onPlayerDelete({ player: { id: "p1" }, guest: null, db }); ok("deleting a player's data removes the run, the answer, the transcript and the reported()", !rows.has("p1") && !sharing.has("p1") && shared().length === 0 && reported().length === 0, [rows.has("p1"), sharing.has("p1"), shared().length, reported().length]);
ok("and the save slots, the seats and every run", ["games", "seats", "playing", "slots"].every(t => count(t) === 0), ["games", "seats", "playing", "slots"].map(count));
console.log("bad", bad);
