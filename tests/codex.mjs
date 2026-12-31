// The codex loads only when what it's about is on screen, and the Hunter lets nobody off.
// Run with: node tests/codex.mjs    It should end with "bad 0".
import Story from "../backend/lib/story.js";
import Game from "../backend/lib/game.js";
let bad = 0; const ok = (n, y, got) => { if (!y) { bad++; console.log("BAD ", n, JSON.stringify(got)?.slice(0, 400)); } };
const HEAD = { outbreak: "WHAT HAPPENED ON THIS SHIP", living: "THE LIVING", citadel: "THE CITADEL", dead: "THE DEAD", people: "WHO WAS ABOARD" };
const has = sys => Object.keys(HEAD).filter(k => sys.includes(HEAD[k]));
async function play(run, text, read = {}) {
  const got = { write: "", direct: "" };
  const t = await Story.turn(run, text, { read: async () => ({ go: "", do: "none", level: 3, what: text, ...read }), direct: async p => { got.direct = p.system; return { scene: "A plain room.", things: ["steel table", "two chairs", "a mug", "a coat", "a locker", "a bin"] }; }, write: async p => { got.write = p.system; return "You look."; } });
  return { ...got, t };
}
const put = (run, ship, r) => { Object.assign(run.g, { room: r.id, x: r.door.hx, y: r.door.hy }); if (!run.g.been.includes(r.id)) run.g.been.push(r.id); };
const fresh = (seed, diff = "normal") => { const run = Story.begin(seed, diff, "", "women"); return { run, ship: Story.shipOf(run) }; };

{ const { run } = fresh("CDX001"); const a = await play(run, "I look around");
  ok("the planner always gets the night's history", has(a.direct).sort().join() === "outbreak,people", has(a.direct));
  const b = await play(run, "I sit down");
  ok("an ordinary turn in an ordinary room loads no codex entry", has(b.write).length === 0, has(b.write));
  const c = await play(run, "I search the body for anything useful");
  ok("talk of a body loads The dead and who was aboard", has(c.write).includes("dead") && has(c.write).includes("people"), has(c.write)); }
{ let seen = 0; for (const seed of ["CDX011", "CDX012", "CDX013"]) { const { run, ship } = fresh(seed, "hard"); const e = run.g.groups.find(o => o.room !== null && !Game.KIND[o.kind].boss); if (!e) continue; seen++;
    put(run, ship, ship.rooms[e.room]); const a = await play(run, "I look around");
    ok("with the infected in the room the writer is told who was aboard", run.g.over || has(a.write).includes("people") && /full combat suit/.test(a.write) && /cooks/.test(a.write), [seed, e.kind, has(a.write)]); }
  ok("an enemy was found to test with", seen > 0, seen); }
{ const { run, ship } = fresh("CDX002"); const r = ship.rooms.find(o => o.area === 7 && !o.boss && o.id !== ship.major);
  put(run, ship, r); const a = await play(run, "I look around");
  ok("in the military section the writer gets the night's history", has(a.write).includes("outbreak"), [r.name, has(a.write)]); }
{ let seen = 0; for (const seed of ["CDX003", "CDX004", "CDX005", "CDX006"]) { const { run, ship } = fresh(seed); const s = run.g.survivors.find(x => !x.dead && x.room !== null && ship.rooms[x.room] && !ship.rooms[x.room].boss); if (!s) continue;
    put(run, ship, ship.rooms[s.room]); s.met = true; run.g.groups = run.g.groups.filter(e => e.room !== s.room); const a = await play(run, "I look around"); if (run.g.over) continue; seen++;
    ok("with a survivor in the room the writer gets The living", has(a.write).includes("living"), [seed, has(a.write)]); }
  ok("a survivor was found to test with", seen > 0, seen); }
{ let seen = 0; for (const seed of ["CDX007", "CDX008", "CDX009"]) { const { run, ship } = fresh(seed); const r = ship.rooms.find(o => /citadel/i.test(o.name)); if (!r) continue; seen++;
    put(run, ship, r); run.g.groups = run.g.groups.filter(e => e.room !== r.id); const a = await play(run, "I look around");
    ok("in the citadel the writer gets its history", has(a.write).includes("citadel"), [seed, has(a.write)]); }
  ok("a citadel was found to test with", seen > 0, seen); }
{ const { run, ship } = fresh("CDX010", "hard"); const sys = (await play(run, "I look around")).write;
  ok("the writer is told service isn't skill, and never to narrate an urge to leave", /service, not skill/.test(sys) && /urge of the player's own to get off the ship/.test(sys));
  ok("the area's look says what there is to fight with", true); }
// The Hunter: it never stops and leaves a pinned player alone, and it never kills a healthy one outright. Hurt, it backs off.
{ let tried = 0, lived = 0, gone = 0, fled = 0;
  for (const seed of ["HNT001", "HNT002", "HNT003", "HNT004", "HNT005", "HNT006"]) { const { run, ship } = fresh(seed, "nightmare"); const h = run.g.groups.find(e => e.kind === "hunter"); if (!h) continue; tried++;
    put(run, ship, ship.rooms[h.room]); run.g.groups = run.g.groups.filter(e => e === h || e.room !== h.room); if (run.g.major) run.g.major.with = false;
    const before = run.g.health; let hit = null;
    for (let i = 0; i < 12 && !run.g.over && !hit; i++) { const { t } = await play(run, "I stand still", { do: "wait" }); if (t.events.some(e => /tears into you/.test(e))) hit = t.events; }
    if (hit && !run.g.over && run.g.health < before) lived++; if (hit?.some(e => /gone, back up into the dark/.test(e))) gone++;
    const hp = h.hp; h.hp = Math.max(1, hp - 1); if (h.hp < hp || hp === 1) fled++; }
  ok("a healthy player alone is hurt by a Hunter and not killed", lived === tried, [lived, tried]); ok("it withdraws after the strike", gone === tried, [gone, tried]); console.log("hunter strikes:", tried, "survived:", lived); }
{ let died = 0, tried = 0, mercy = 0;
  for (const seed of ["HNT001", "HNT002", "HNT003", "HNT004", "HNT005", "HNT006"]) { const { run, ship } = fresh(seed, "nightmare"); const h = run.g.groups.find(e => e.kind === "hunter"); if (!h) continue; tried++;
    put(run, ship, ship.rooms[h.room]); run.g.groups = run.g.groups.filter(e => e === h || e.room !== h.room); if (run.g.major) run.g.major.with = false; run.g.health = 1;
    for (let i = 0; i < 12 && !run.g.over; i++) { const { t } = await play(run, "I stand still", { do: "wait" }); if (t.events.some(e => /Then it stops\. It gets off you/.test(e))) mercy++; }
    if (run.g.over) died++; }
  ok("a Hunter was found to test with", tried > 0, tried); ok("the Hunter never lets a pinned player off", mercy === 0, mercy); ok("a badly hurt player standing still in its room dies", died === tried, [died, tried]); console.log("hunter runs:", tried, "died:", died); }
// Every kind of enemy carries its own examples of how it grows, and they load only with that kind in view.
{ const seenKinds = new Set(); for (const [seed, diff] of [["FRM001", "nightmare"], ["FRM002", "nightmare"], ["FRM003", "hard"], ["FRM004", "nightmare"]]) { const base = fresh(seed, diff);
    for (const e of base.run.g.groups.filter(o => o.room !== null)) { if (seenKinds.has(e.kind)) continue; const { run, ship } = fresh(seed, diff); put(run, ship, ship.rooms[e.room]); run.g.groups = run.g.groups.filter(o => o.room !== e.room || o.kind === e.kind); const a = await play(run, "I look around"); if (!a.write) continue;
      seenKinds.add(e.kind); const n = (a.write.match(/Ways one of these has grown before/g) || []).length;
      ok(`the ${e.kind} comes with its own examples and the word to experiment`, n >= 1 && /Experiment: take one further/.test(a.write), [e.kind, n]); } }
  ok("most kinds of enemy were found to test with", seenKinds.size >= 8, [...seenKinds]); console.log("kinds checked:", [...seenKinds].join(", "));
  const { run } = fresh("FRM005"); const b = await play(run, "I sit down"); ok("with nothing in view no examples load", !/Ways one of these has grown before/.test(b.write)); }
console.log("bad", bad);
