// The game, played on the server. The page sends what the player typed and gets back the passage and what the player
// can see. The ship, the rules, the prompts and the run itself never leave here.
import Ship from "../lib/ship.js";
import Game from "../lib/game.js";
import Story from "../lib/story.js";
import { MODELS, MAX_TOKENS, MODEL_SECONDS } from "../config.js";

const DIFFS = ["easy", "normal", "hard", "nightmare"];
const newSeed = () => Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");

// Only what the page shows goes back. A turn's record also holds what the reader and the code worked out, and that stays here.
const shown = t => ({ you: t.you, out: t.out, ooc: t.ooc || undefined, events: t.events, at: t.at });
// The seed never goes to the page: with it and the game's code a ship can be rebuilt and read. The page gets a tag that only tells one ship from another.
const tag = seed => { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return "S" + (h >>> 0).toString(36).toUpperCase(); };
const seen = run => { const v = Story.view(run); return { ...v, seed: tag(run.seed) }; };
const state = run => ({ view: seen(run), log: run.log.map(shown), moves: run.moves || 0, spent: run.spent || null });

const need = (player, refuse) => { if (!player) throw refuse("Sign in to play.", "sign_in"); return player.id; };
async function load(db, id) {
  const row = await db.first("SELECT data FROM runs WHERE player_id = ?", [id]);
  if (!row) return null;
  try { const run = JSON.parse(row.data); return run && run.v === 8 && run.g ? run : null; } catch { return null; }
}
const save = (db, id, run) => db.upsert("runs", { player_id: id, data: JSON.stringify(run), turns: run.turns || 0, updated_at: Date.now() }, { on: "player_id" });

function fresh({ seed, diff, into }) {
  const s = typeof seed === "string" && /^[A-Za-z0-9]{1,12}$/.test(seed) ? seed.toUpperCase() : newSeed();
  return Story.begin(s, DIFFS.includes(diff) ? diff : "normal", "", into === "men" ? "men" : "women");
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
  const run = fresh(data || {});
  if (run.errors) throw refuse("That ship couldn't be built. Try another seed.", "bad_ship");
  await save(db, id, run);
  return state(run);
}

// The first { to the last }, read as JSON. Models wrap an answer in words or a code block often enough.
function object(text) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { const o = JSON.parse(text.slice(a, b + 1)); return o && typeof o === "object" ? o : null; } catch { return null; }
}

async function modelFor(job, ai, memory) {
  if (MODELS[job]) return MODELS[job];
  let id = await memory.get("model:default");
  if (!id) { id = (await ai.models()).default; await memory.set("model:default", id, { seconds: MODEL_SECONDS }); }
  return id;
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
  if (Number.isInteger(stamp) && stamp < (run.moves || 0) && last && last.you === text) return { entry: shown(last), view: seen(run), note: "", spent: run.spent || null, moves: run.moves || 0, repeat: true };

  const tell = piece => send(JSON.stringify(piece) + "\n");
  const spent = run.spent ||= { calls: 0, arcane: 0 };
  const paid = usage => { spent.calls++; spent.arcane = Math.round((spent.arcane + (usage?.arcane || 0)) * 10000) / 10000; };
  const ask = async (job, p) => {
    const answer = await ai.text({ model: await modelFor(job, ai, memory), max_tokens: MAX_TOKENS[job], messages: [{ role: "system", content: p.system }, { role: "user", content: p.user }] });
    paid(answer.usage);
    return answer.choices[0]?.message?.content || "";
  };
  const write = async p => {
    const stream = await ai.text({ model: await modelFor("write", ai, memory), max_tokens: MAX_TOKENS.write, stream: true, messages: [{ role: "system", content: p.system }, { role: "user", content: p.user }] });
    let out = "";
    for await (const chunk of stream) { const piece = chunk.choices[0]?.delta?.content; if (piece) { out += piece; await tell({ t: piece }); } }
    const whole = await stream.final(); paid(whole?.usage);
    return out || whole?.choices?.[0]?.message?.content || "";
  };

  await tell({ again: true }); await tell({ s: "Reading your move…" });
  let unread = false;
  const t = await Story.turn(run, text, {
    read: async p => { const o = object(await ask("read", p)); if (!o) unread = true; return o; },
    direct: async p => { await tell({ s: "Finding out what's here…" }); try { return object(await ask("direct", p)); } catch (e) { if (e?.code) throw e; return null; } },
    onView: async v => { await tell({ v: { ...v, seed: tag(run.seed) } }); await tell({ s: "Writing…" }); },
    write,
  });
  run.moves = (run.moves || 0) + 1;
  await save(db, id, run);                       // the turn is played from here on, whatever happens to the check below

  // The checker reads the passage behind the player and keeps the record of ordinary things straight.
  if (!t.ooc) { try { await Story.check(run, t, async p => object(await ask("check", p))); await save(db, id, run); } catch (e) { if (e?.code === "allowance_needed" || e?.code === "no_balance") throw e; } }
  return { entry: shown(t), view: seen(run), moves: run.moves, note: unread ? "The game couldn't read that move as written, so it took the plainest reading." : "", spent };
}

// "Delete all my data" in the player's Isekai Zero menu.
export async function onPlayerDelete({ player, guest, db }) {
  const id = player ? player.id : guest?.id;
  if (id) await db.query("DELETE FROM runs WHERE player_id = ?", [id]);
}
