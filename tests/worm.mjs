// The worm's turns. Three worms eaten: now and then a small thing. More than three: now and then the whole turn.
// While it has the Chief the infected don't hurt or come for them. Run with: node tests/worm.mjs    It should end with "bad 0".
import Story from "../backend/lib/story.js";
import Game from "../backend/lib/game.js";
let bad = 0; const ok = (n, y, got) => { if (!y) { bad++; console.log("BAD ", n, JSON.stringify(got)?.slice(0, 400)); } };
async function play(run, text, read = {}) {
  let sys = "";
  const t = await Story.turn(run, text, { read: async () => ({ go: "", do: "none", level: 3, what: text, ...read }), direct: async () => ({ scene: "A plain room.", things: ["steel table", "two chairs", "a mug", "a coat", "a locker", "a bin"] }), write: async p => { sys = p.system + "\n" + p.user; return "You wait."; } });
  return { sys, t };
}
const fresh = (seed, diff = "nightmare") => { const run = Story.begin(seed, diff, "", "women"); return { run, ship: Story.shipOf(run) }; };
const MINOR = "THE WORM MOVES THEM, A LITTLE", FULL = "THE WORM HAS THIS TURN";

const H0 = Story.begin("H", "normal", "", "women").g.health; for (const [eaten, name] of [[0, "none"], [2, "two"], [3, "three"], [4, "four"]]) {
  let turns = 0, minor = 0, full = 0, hurt = 0, hurtFree = 0, told = 0, mismatch = 0;
  for (const seed of ["WRM001", "WRM002", "WRM003", "WRM004"]) { const { run, ship } = fresh(seed);
    run.g.eaten = ["goliath", "hunter", "worms", "choir"].slice(0, eaten);
    // put something that bites right on top of the Chief, awake, every turn
    const e = run.g.groups.find(o => o.kind === "horde" && o.room !== null) || run.g.groups.find(o => !Game.KIND[o.kind].boss && o.kind !== "grabber" && o.room !== null); if (!e) continue;
    const r = ship.rooms[e.room]; Object.assign(run.g, { room: r.id, x: r.door.hx, y: r.door.hy }); run.g.been.push(r.id); if (run.g.major) run.g.major.with = false;
    for (let i = 0; i < 40 && !run.g.over; i++) {
      e.awake = true; e.gone = false; e.n = Math.max(e.n, 3); run.g.health = H0; run.g.wounds = [];
      if (process.env.DBG) console.log(name, seed, i, run.g.health, e.n, e.room, run.g.room); const before = run.g.health, { sys, t } = await play(run, "I stand still", { do: "wait" }); turns++;
      const d = run.g.driven?.turn === run.g.turn ? run.g.driven : null, lost = run.g.health < before;
      if (d && !d.full) minor++; if (d?.full) full++;
      if (d && lost) hurt++; if (!d && lost) hurtFree++;
      if (d && t.events.some(x => /thing on your spine has you|one small thing you didn't tell it to|You let it have/.test(x))) told++;
      if ((sys.includes(FULL) !== !!d?.full) || (sys.includes(MINOR) !== !!(d && !d.full))) mismatch++;
    } }
  console.log(`${name} eaten: turns ${turns}, small ${minor}, whole ${full}, hurt while it had them ${hurt}, hurt otherwise ${hurtFree}`);
  if (eaten < 3) ok(`${name}: the worm never takes a turn`, minor + full === 0, [minor, full]);
  if (eaten === 3) ok("three: only small things, about 4 turns in 20", full === 0 && minor > turns * .1 && minor < turns * .32, [minor, turns]);
  if (eaten === 4) ok("four: whole turns, about 7 in 20", minor === 0 && full > turns * .22 && full < turns * .48, [full, turns]);
  ok(`${name}: the infected never hurt the Chief on a worm turn`, hurt === 0, hurt);
  ok(`${name}: they still hurt the Chief on the other turns`, hurtFree > 0, hurtFree);
  ok(`${name}: the player is told when it happens, and the writer gets the right instruction and only then`, told === minor + full && mismatch === 0, [told, mismatch]);
}
// The Major is not covered: turned on the Chief, the Major still shoots on a worm turn.
{ let shot = 0, tried = 0;
  for (const seed of ["WRM011", "WRM012", "WRM013"]) { const { run } = fresh(seed, "normal"); const M = run.g.major; if (!M) continue;
    run.g.eaten = ["goliath", "hunter", "worms", "choir"]; Object.assign(M, { met: true, with: true, turned: true, dead: false }); run.g.groups.forEach(e => { e.gone = true; });
    for (let i = 0; i < 30 && !run.g.over; i++) { run.g.health = H0; run.g.wounds = []; const before = run.g.health; await play(run, "I stand still", { do: "wait" }); if (run.g.driven?.turn === run.g.turn) { tried++; if (run.g.health < before) shot++; } } }
  console.log("worm turns with the Major shooting:", tried, "hit:", shot);
  ok("the Major can still hurt the Chief on a worm turn", tried > 0 && shot > 0, [tried, shot]); }
// Handing it over, and being asked once at each level.
{ const { run } = fresh("WRM021", "normal"); run.g.groups.forEach(e => { e.gone = true; });
  const a = await play(run, "I let it take over", { do: "yield" }); ok("with fewer than three eaten, offering does nothing", !run.g.driven && a.t.events.some(x => /Nothing takes you up/.test(x)), a.t.events);
  run.g.eaten = ["goliath", "hunter", "worms"]; const b = await play(run, "I let it take over", { do: "yield" });
  ok("at three, handing it over gives it a small thing", run.g.driven?.turn === run.g.turn && !run.g.driven.full && run.g.driven.gave && b.sys.includes(MINOR), [run.g.driven, b.t.events]);
  ok("it asks once on reaching that level", b.t.events.filter(x => /have a hand now and then/.test(x)).length === 1, b.t.events);
  let again = 0; for (let i = 0; i < 12; i++) { const c = await play(run, "I wait", { do: "wait" }); if (c.t.events.some(x => /asks you/.test(x))) again++; } ok("and never again at that level", again === 0, again);
  run.g.eaten.push("choir"); const d = await play(run, "I let it drive", { do: "yield" });
  ok("at four, handing it over gives it the whole turn, and it asks once for that", run.g.driven?.full && d.sys.includes(FULL) && d.t.events.filter(x => /let it drive when it needs to/.test(x)).length === 1, d.t.events);
  let more = 0; for (let i = 0; i < 12; i++) { const c = await play(run, "I wait", { do: "wait" }); if (c.t.events.some(x => /asks you/.test(x))) more++; } ok("and never again after", more === 0, more); }
console.log("bad", bad);
