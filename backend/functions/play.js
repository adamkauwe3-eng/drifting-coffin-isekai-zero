// The game, played on the server. The page sends what the player typed and gets back the passage and what the player
// can see. The ship, the rules, the prompts and the run itself never leave here.
import Ship from "../lib/ship.js";
import Game from "../lib/game.js";
import Story from "../lib/story.js";
import { MODELS, MAX_TOKENS, MODEL_SECONDS, THINK_ROOM, FOLD_ROOM, MODE } from "../config.js";

const DIFFS = ["easy", "normal", "hard", "nightmare"];
const newSeed = () => Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");

// What the page shows of a turn: the passage, and the audit under it ("What the code decided"): how the move was read, what
// the code ruled, every roll, what the writer set and what went on record. A player turns that on in Settings.
// The audit never tells a player what they haven't found. What the writer added out of sight is listed as held back, and
// it's named once the player has been into the side room or searched the place. Side quests are never spelled out here.
const HELD = "something out of sight (named here once you've found it)";
function audit(run, t) {
  const g = run.g, room = t.room, lines = (t.wrote || []).map(w => {
    if (w.startsWith("Side quests written: ")) return `Side quests written: ${w.split(" / ").length}. What they are stays out of sight.`;
    if (!w.startsWith("Added: ")) return w;
    return "Added: " + w.slice(7).split("; ").map(x => {
      const side = /^a side room, the (.+?), with /.exec(x);
      if (side) return (g.extra || []).some(o => o.name === side[1] && (room == null || o.host === room) && g.been.includes(o.id)) ? x : "a side room behind a shut door (what's in it is named here once you've been inside)";
      if (/ to find here$/.test(x)) return room != null && g.done.includes(room) ? x : HELD;
      return / in the hall$/.test(x) ? x : HELD;          // a change to the hall is in plain view. Anything moved isn't.
    }).join("; ");
  });
  return lines.length ? lines : undefined;
}
const shown = (run, t) => ({ you: t.you, out: t.out, ooc: t.ooc || undefined, events: t.events, at: t.at, read: t.read || undefined, rolls: t.rolls?.length ? t.rolls : undefined, wrote: audit(run, t), ...("kept" in t ? { kept: t.kept } : {}) });
// The seed never goes to the page: with it and the game's code a ship can be rebuilt and read. The page gets a tag that only tells one ship from another.
const tag = seed => { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return "S" + (h >>> 0).toString(36).toUpperCase(); };
const seen = run => { const v = Story.view(run); return { ...v, seed: tag(run.seed) }; };
// share: true or false once the player has answered the alpha box, and null until then.
const state = run => ({ view: seen(run), log: run.log.map(t => shown(run, t)), moves: run.moves || 0, spent: run.spent || null, share: typeof run.share === "boolean" ? run.share : null });
const newId = () => Array.from({ length: 16 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("");

// What a player has chosen: how the game is played, a model for each job ("" is the one the game would pick), and whether the writer thinks first.
//   max:  four jobs, each in a call of its own and on its own model.
//   lite: two calls. One model reads the move. One plans the place if it's new, writes, and keeps the record.
//   bare: one call on one model. The reader's line and the code's plain wording are the story.
const JOBS = ["write", "read", "direct", "check"], MODES = ["max", "lite", "bare"];
const chosen = run => { const s = run.set || {}, m = s.models || {}; return { mode: MODES.includes(s.mode) ? s.mode : MODE, models: Object.fromEntries(JOBS.map(j => [j, typeof m[j] === "string" ? m[j] : ""])), think: !!s.think }; };

// The text models Isekai Zero has just now, with what each costs. Asked for once an hour.
async function catalog(ai, memory) {
  let c = null; try { c = await memory.get("models:text"); } catch {}
  if (c && c.default && Array.isArray(c.list)) return c;
  const all = await ai.models();
  c = { default: all.default, list: (all.data || []).filter(m => !m.kind || m.kind === "text").map(m => ({ id: m.id, name: m.name || m.id, in: m.pricing?.prompt ?? null, cached: m.pricing?.cached ?? null, out: m.pricing?.completion ?? null, thinks: !!m.supports?.reasoning, off: !!m.supports?.reasoning_off })) };
  try { await memory.set("models:text", c, { seconds: MODEL_SECONDS }); } catch {}
  return c;
}

const need = (player, refuse) => { if (!player) throw refuse("Sign in to play.", "sign_in"); return player.id; };
async function load(db, id) {
  const row = await db.first("SELECT data FROM runs WHERE player_id = ?", [id]);
  if (!row) return null;
  try { const run = JSON.parse(row.data); return run && run.v === 8 && run.g ? run : null; } catch { return null; }
}
const save = (db, id, run) => db.upsert("runs", { player_id: id, data: JSON.stringify(run), turns: run.turns || 0, updated_at: Date.now() }, { on: "player_id" });

function fresh({ seed, diff, into }) {
  const s = typeof seed === "string" && /^[A-Za-z0-9]{1,12}$/.test(seed) ? seed.toUpperCase() : newSeed();
  const run = Story.begin(s, DIFFS.includes(diff) ? diff : "normal", "", into === "men" ? "men" : "women");
  if (!run.errors) run.id = newId();              // tells one run from another in what a player shares
  return run;
}

// The player's run, or a new one on Normal when they have none.
export async function open({ player, db, refuse }) {
  const id = need(player, refuse);
  let run = await load(db, id);
  if (!run) { run = fresh({}); await save(db, id, run); }
  return state(run);
}

// A new ship. It replaces the run the player had.
export async function begin({ data, player, db, refuse }) {
  const id = need(player, refuse);
  const old = await load(db, id), run = fresh(data || {});
  if (run.errors) throw refuse("That ship couldn't be built. Try another seed.", "bad_ship");
  if (old?.set) run.set = chosen(old);            // what the player chose goes with them to the next ship
  if (typeof old?.share === "boolean") run.share = old.share;
  await save(db, id, run);
  return state(run);
}

// The first { to the last }, read as JSON. Models wrap an answer in words or a code block often enough.
function object(text) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { const o = JSON.parse(text.slice(a, b + 1)); return o && typeof o === "object" ? o : null; } catch { return null; }
}

// What the Models page shows: the list with prices, the game's own picks, and what this player chose.
export async function options({ player, db, ai, memory, refuse }) {
  const id = need(player, refuse), c = await catalog(ai, memory), run = await load(db, id);
  return { models: c.list.map(m => ({ id: m.id, name: m.name, in: m.in, cached: m.cached, out: m.out })), default: c.default, picks: MODELS, set: chosen(run || {}) };
}

// The player changes what they chose. Only models on Isekai Zero's list are taken.
export async function choose({ data, player, db, ai, memory, refuse }) {
  const id = need(player, refuse), c = await catalog(ai, memory);
  let run = await load(db, id); if (!run) run = fresh({});
  const set = chosen(run), m = data?.models;
  if (m && typeof m === "object") for (const j of JOBS) if (j in m) {
    if (m[j] !== "" && !c.list.some(x => x.id === m[j])) throw refuse("Isekai Zero doesn't list that model any more. Pick another.", "no_model");
    set.models[j] = m[j];
  }
  if (MODES.includes(data?.mode)) set.mode = data.mode;
  if (typeof data?.think === "boolean") set.think = data.think;
  run.set = set; await save(db, id, run);
  return { set };
}

// Bare: one small call a turn, on one model. The reader still grades the move and the code still decides it. The same
// answer carries a line or two of story, and the code's plain wording tells the rest. Nothing is planned, written or checked.
const BARE = `

ONE MORE FIELD
Nobody writes the story after you this time, so add "say" at the very end of the object. Fill in everything else first, exactly as described above, and don't let this change how you grade.
say: one or two short sentences, under 40 words in all, second person and present tense, that show the player doing it. If the move has later parts under then, show only the first part. The game prints what came of it right after yours, so stop before the result: never say that anything was hit, missed, hurt, killed, opened, found or taken, and never say where they end up. Never bring in an enemy, a person, a sound or a thing that isn't in STATE or LAST TURNS. There are two exceptions.
  When "what" is filled in, and "effect" and "made" are both "", the game has no rule for it, so say what comes of it too. Keep it small and ordinary.
  When they talk to somebody STATE lists as here, give that person's answer in quotation marks, a line or two, in character. They don't agree to anything, hand anything over or give anything away.`;
// The line the reader gave, with anything cut that hands out what the game counts or uses something the code says isn't there.
function plain(raw, known, events) {
  const real = known + " " + events.join(" ").toLowerCase(), said = typeof raw?.say === "string" ? raw.say.replace(/\s+/g, " ").trim().slice(0, 420) : "";
  const have = w => real.includes(w.replace(/s$/, "")) || (/^(gun|ammo|ammunition|bullet)s?$/.test(w) && /pistol|rifle|shotgun|\bgun/.test(real));
  const fits = s => !(s.toLowerCase().match(/[a-z]+/g) || []).some((w, i, l) => Game.counted(l.slice(Math.max(0, i - 2), i + 1).join(" ")) && !have(w));
  const line = events.some(e => e.startsWith("There's no ")) ? "" : (said.match(/[^.!?]+[.!?]+["\u201d]?/g) || []).map(s => s.trim()).filter(fits).slice(0, 4).join(" ");
  return [line, ...events].filter(Boolean).join(" ");
}

// One turn. The pieces it sends, each a line of JSON: {"s": status}, {"v": view}, {"t": more of the passage}, {"again": true}
// when the passage starts over. What it returns: { entry, view, note, spent }.
export async function turn({ data, player, db, ai, memory, send, refuse }) {
  const id = need(player, refuse);
  const text = String(data?.text ?? "").trim().slice(0, 1500);
  if (!text) throw refuse("Type what you do.", "empty");
  const run = await load(db, id);
  if (!run) throw refuse("There's no run to play. Start a new game.", "no_run");
  if (run.g.over) throw refuse("This run is over. Start a new game.", "over");

  // The same move sent twice (a second press, or the platform calling again after the player allowed more Arcane)
  // is answered with the turn that was already played. It is never played twice.
  const stamp = Number(data?.n), last = run.log[run.log.length - 1];
  if (Number.isInteger(stamp) && stamp < (run.moves || 0) && last && last.you === text) return { entry: shown(run, last), view: seen(run), note: "", spent: run.spent || null, moves: run.moves || 0, repeat: true };

  const tell = piece => send(JSON.stringify(piece) + "\n");
  const spent = run.spent ||= { calls: 0, arcane: 0 };
  const paid = usage => { spent.calls++; spent.arcane = Math.round((spent.arcane + (usage?.arcane || 0)) * 10000) / 10000; };
  const used = {}, before = spent.arcane;          // which model really did each job this turn, and what the turn cost
  if (!run.id) run.id = newId();
  const set = chosen(run), list = await catalog(ai, memory), bare = set.mode === "bare", lite = set.mode === "lite";
  // Whose model does a call: in Bare the reader's does everything, and in Lite the writer's also plans and keeps the record.
  const seat = job => bare ? "read" : lite && job !== "read" ? "write" : job;
  // The player's model for the job when Isekai Zero still lists it, then the game's own pick, then the one Isekai Zero suggests.
  // Thinking is paid for as writing, so it's switched off where the model allows, unless the player asked the writer to think.
  const body = (job, p, more = 0) => {
    const want = set.models[seat(job)], m = list.list.find(x => x.id === want) || list.list.find(x => x.id === MODELS[seat(job)]);
    used[job] = m ? m.id : MODELS[seat(job)] || list.default;
    const b = { model: used[job], max_tokens: MAX_TOKENS[job] + more, messages: [{ role: "system", content: p.system }, { role: "user", content: p.user }] };
    const info = m || list.list.find(x => x.id === b.model), think = job === "write" && set.think;
    if (info?.thinks) { if (!think && info.off) b.reasoning_effort = "none"; else { if (!think) b.reasoning_effort = "minimal"; b.max_tokens += THINK_ROOM; } }
    return b;
  };
  const ask = async (job, p, more) => {
    const answer = await ai.text(body(job, p, more));
    paid(answer.usage);
    return answer.choices[0]?.message?.content || "";
  };
  // The writer's answer goes to the page as it's written. In Lite it comes in marked parts, and only the passage is sent on:
  // the plan ahead of it and the record after it stay here.
  const write = async p => {
    const stream = await ai.text({ ...body("write", p, lite ? FOLD_ROOM : 0), stream: true });
    let out = "", sent = 0, from = lite ? -1 : 0;
    const pass = async last => {
      if (from < 0) {                                  // still finding out where the passage starts
        const head = out.trimStart(), mark = out.indexOf("@@STORY");
        if (mark >= 0) from = mark + 7; else if (head.length > 1 && !head.startsWith("@@")) from = 0; else if (last) return;
        if (from < 0) return; sent = from;
      }
      const stop = out.indexOf("@@RECORD", from), to = stop >= 0 ? stop : last ? out.length : Math.max(sent, out.length - 9);
      let piece = out.slice(sent, to); if (sent === from) piece = piece.trimStart(); if (stop >= 0 || last) piece = piece.trimEnd();
      if (piece) { sent = to; await tell({ t: piece }); }
    };
    for await (const chunk of stream) { const piece = chunk.choices[0]?.delta?.content; if (piece) { out += piece; await pass(false); } }
    const whole = await stream.final(); paid(whole?.usage);
    if (!out) out = whole?.choices?.[0]?.message?.content || "";
    await pass(true);
    if (lite && from < 0) { const story = Story.unfold(out).story; if (story) await tell({ t: story }); }   // a plan with no passage marker after it
    return out;
  };

  await tell({ again: true }); await tell({ s: "Reading your move…" });
  let unread = false, raw = null, known = "", decided = null, writing = false;
  const t = await Story.turn(run, text, {
    fold: lite,
    read: async p => {
      if (bare) known = p.user.split(text).join(" ").toLowerCase() || " ";
      const o = raw = object(await ask("read", bare ? { system: p.system + BARE, user: p.user } : p, bare ? 150 : 0)); if (!o) unread = true; return o;
    },
    direct: bare || lite ? null : async p => { await tell({ s: "Finding out what's here…" }); try { return object(await ask("direct", p)); } catch (e) { if (e?.code) throw e; return null; } },
    onView: async (v, x) => { decided = x; await tell({ v: { ...v, seed: tag(run.seed) } }); if (!bare && !writing) await tell({ s: "Writing…" }); },
    // In Bare nobody writes: the reader's line and the code's own wording are the passage. An out-of-character question is still answered by the model.
    write: async p => { writing = true; if (!bare || !known) return write(p); const out = plain(raw, known, decided?.events || []); if (out) await tell({ t: out }); return out; },
  });
  if (!t.ooc && run.g.room !== null) t.room = run.g.room;      // where the turn ended, so the audit knows what's been found there since
  run.moves = (run.moves || 0) + 1;
  await save(db, id, run);                       // the turn is played from here on, whatever happens to the check below

  // The checker reads the passage behind the player and keeps the record of ordinary things straight.
  // In Lite the writer's own record came with the passage and is settled here without another call. Bare keeps no record.
  if (!t.ooc && !bare) { try { await Story.check(run, t, lite ? async () => null : async p => object(await ask("check", p))); await save(db, id, run); } catch (e) { if (e?.code === "allowance_needed" || e?.code === "no_balance") throw e; } }
  if (run.share === true) await keep(db, id, run, t, { mode: set.mode, models: used, note: unread ? "unread" : "" }, Math.round((spent.arcane - before) * 10000) / 10000);
  return { entry: shown(run, t), view: seen(run), moves: run.moves, note: unread ? "The game couldn't read that move as written, so it took the plainest reading." : "", spent };
}

// ---------- alpha testing: sharing runs with the creator, and reporting a problem ----------
const SHARED = ["shared_turns", "reports"];
// The player's answer to the box that opens with the game, or a change of mind in Settings. A no removes what was shared.
export async function consent({ data, player, db, refuse }) {
  const id = need(player, refuse), share = data?.share === true;
  let run = await load(db, id); if (!run) run = fresh({});
  run.share = share; await save(db, id, run);
  await db.upsert("sharing", { player_id: id, share: share ? 1 : 0, asked_at: Date.now() }, { on: "player_id" });
  if (!share) for (const t of SHARED) await db.query(`DELETE FROM ${t} WHERE player_id = ?`, [id]);
  return { share };
}
// What a player types under Report a problem. It's kept with the run and turn it came from.
export async function report({ data, player, db, refuse }) {
  const id = need(player, refuse), note = String(data?.text ?? "").trim().slice(0, 1000);
  if (!note) throw refuse("Write what went wrong first.", "empty");
  const had = await db.first("SELECT COUNT(*) AS n FROM reports WHERE player_id = ? AND at > ?", [id, Date.now() - 86400000]);
  if ((had?.n || 0) >= 20) throw refuse("That's a lot of reports for one day. Thank you. Try again tomorrow.", "too_many");
  const run = await load(db, id);
  await db.insert("reports", { id: newId(), player_id: id, run_id: run?.id || null, n: run?.moves ?? null, at: Date.now(), note });
  return { sent: true, shared: run?.share === true };
}
// One turn of a shared run, whole: nothing held back, since this goes to the creator and not to the page.
async function keep(db, id, run, t, used, arcane) {
  try {
    const turn = JSON.stringify({ you: t.you, out: t.out, ooc: t.ooc || undefined, read: t.read, events: t.events, rolls: t.rolls, wrote: t.wrote, kept: t.kept, at: t.at, health: run.g.health, over: run.g.over || undefined, note: used.note || undefined });
    await db.query("INSERT INTO shared_turns (run_id, n, player_id, at, seed, diff, mode, models, arcane, turn) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (run_id, n) DO UPDATE SET at = excluded.at, mode = excluded.mode, models = excluded.models, arcane = excluded.arcane, turn = excluded.turn",
      [run.id, run.moves, id, Date.now(), run.seed, run.diff, used.mode, JSON.stringify(used.models), arcane, turn]);
  } catch {}                                      // a transcript that fails to save never costs the player their turn
}

// "Delete all my data" in the player's Isekai Zero menu.
export async function onPlayerDelete({ player, guest, db }) {
  const id = player ? player.id : guest?.id;
  if (id) for (const t of ["runs", "sharing", ...SHARED]) await db.query(`DELETE FROM ${t} WHERE player_id = ?`, [id]);
}
