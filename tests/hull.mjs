// From the hull, in the suit, a charge opens any room with an outer wall, the bridge, and the window side of any long hall.
// Run with: node tests/hull.mjs    It should end with "bad 0".
import Story from "../backend/lib/story.js";
import Game from "../backend/lib/game.js";
let bad = 0; const ok = (n, y, got) => { if (!y) { bad++; console.log("BAD ", n, JSON.stringify(got)?.slice(0, 400)); } };
const SUIT = Object.keys(Game.ITEM).find(k => /space ?walk suit/i.test(Game.ITEM[k].name));
const stats = { rooms: 0, areas: new Set(), bridge: 0, halls: 0, refused: 0 };
for (const seed of ["HULL01", "HULL02", "HULL03", "HULL04", "HULL05", "HULL06"]) {
  const base = Story.begin(seed, "normal", "", "women"), ship = Story.shipOf(base);
  const out = Object.values(ship.tiles).find(t => t.area === 9), edge = r => { const a = ship.areas[r.area]; return r.x === a.x || r.y === a.y || r.x + r.w === a.x + a.w || r.y + r.h === a.y + a.h; };
  if (!out) { ok("the ship has a hull to stand on", false, seed); continue; }
  const setup = () => { const run = JSON.parse(JSON.stringify(base)), g = run.g; Object.assign(g, { room: null, x: out.x, y: out.y, hold: false }); g.body = SUIT; g.small = ["breach"]; g.load.breach = 2; g.plans = true; if (g.major) g.major.with = false; return run; };
  const use = async (run, target) => (await Story.turn(run, "I set a breaching charge on the wall", { read: async () => ({ go: "", do: "use", item: "breach", target, level: 3, what: "set a breaching charge" }) }));
  // every area's edge rooms, and the bridge wherever it sits
  const plain = ship.rooms.filter(r => r.host === undefined && !ship.rules.areas[r.area].empty && !/^(main concourse|coolant gallery)$/i.test(r.name));
  for (const a of [1, 2, 3, 4, 5, 6, 7, 8]) { const r = plain.find(o => o.area === a && edge(o) && !o.boss); if (!r) continue;
    const run = setup(), t = await use(run, "r" + r.id); const inside = run.g.room === r.id;
    ok(`a charge opens an outer-wall room in area ${a}`, inside && t.events.some(e => /pull yourself in through the hole/.test(e)), [seed, r.name, t.events]); if (inside) { stats.rooms++; stats.areas.add(a); } }
  { const b = plain.find(o => /^bridge$/i.test(o.name)); if (b) { const run = setup(), t = await use(run, "r" + b.id); ok("the bridge can be opened from the hull", run.g.room === b.id, [seed, edge(b), t.events]); if (run.g.room === b.id) stats.bridge++; } }
  { const inner = plain.find(o => !edge(o) && !/^bridge$/i.test(o.name)); if (inner) { const run = setup(), t = await use(run, "r" + inner.id); ok("a room shut in by halls can't be opened from the hull", run.g.room === null && t.events.some(e => /no wall within reach/.test(e)), [seed, inner.name, t.events]); if (run.g.room === null) stats.refused++; } }
  for (const id of Object.keys(ship.halls).filter(h => !h.split("-").some(a => ship.rules.areas[a].empty))) { const run = setup(), t = await use(run, "w" + id), at = ship.tiles[`${run.g.x},${run.g.y}`] || Object.values(ship.tiles).find(o => o.x === run.g.x && o.y === run.g.y);
    ok(`a charge opens the long hall ${id}`, at?.hall === id && run.g.room === null && t.events.some(e => /long hall between/.test(e)) && run.g.vented[id] > 0, [seed, id, at, t.events]); if (at?.hall === id) stats.halls++; }
  { const run = setup(); run.g.small = []; const t = await use(run, "r" + plain.find(o => edge(o)).id); ok("without a charge nothing opens", run.g.room === null, t.events); }
  { const run = setup(); const b = Game.brief(ship, run.g); ok("out on the hull the reader is told which rooms and halls it can open", /Outer walls a charge could open/.test(b) && /Long halls whose window side/.test(b) && /\bw\d+-\d+ between /.test(b), b.split("\n").filter(l => /charge could open/.test(l))); }
}
// The full military suit, armor and sealed helmet together, holds air like the space walk suit. Either piece alone doesn't.
for (const [name, wear, safe] of [["armor and helmet", { body: "milarmor", head: "helmet" }, true], ["armor alone", { body: "milarmor", head: null }, false], ["helmet alone", { body: null, head: "helmet" }, false], ["the space walk suit", { body: null, head: null, key: true }, true], ["nothing", { body: null, head: null }, false]]) {
  const run = Story.begin("SUIT01", "normal", "", "women"), ship = Story.shipOf(run), g = run.g, r = ship.rooms.find(o => o.host === undefined && !o.boss && o.id !== ship.start && o.id !== ship.major && !run.g.groups.some(e => e.room === o.id) && !ship.rules.areas[o.area].empty);
  Object.assign(g, { room: r.id, x: r.door.hx, y: r.door.hy, body: wear.body, head: wear.head }); g.been.push(r.id); g.vented[r.id] = 1e9; if (wear.key) g.keys.push("Space walk suit"); if (g.major) g.major.with = false;
  const before = g.health, t = await Story.turn(run, "I wait", { read: async () => ({ go: "", do: "wait", level: 3, what: "wait" }) }), hurt = run.g.health < before || !!run.g.over;
  ok(`in an airless room, ${name} ${safe ? "keeps the air in" : "doesn't hold air"}`, hurt === !safe, [name, before, run.g.health, run.g.over, t.events]);
}
// It's a light suit: five turns of air in a row, then none. Back in air, it's full again.
{ const run = Story.begin("SUIT02", "normal", "", "women"), ship = Story.shipOf(run), g = run.g, rooms = ship.rooms.filter(o => o.host === undefined && !o.boss && o.id !== ship.start && o.id !== ship.major && !run.g.groups.some(e => e.room === o.id) && !ship.rules.areas[o.area].empty), r = rooms[0];
  Object.assign(g, { room: r.id, x: r.door.hx, y: r.door.hy, body: "milarmor", head: "helmet" }); g.been.push(r.id); g.vented[r.id] = 1e9; if (g.major) g.major.with = false;
  const wait = async () => { const before = run.g.health; const t = await Story.turn(run, "I wait", { read: async () => ({ go: "", do: "wait", level: 3, what: "wait" }) }); return { hurt: run.g.health < before || !!run.g.over, said: t.events.join(" ") }; };
  const turns = []; for (let i = 0; i < 6; i++) turns.push(await wait());
  ok("the military suit holds five turns of air and no more", turns.slice(0, 5).every(t => !t.hurt) && turns[5].hurt, turns.map(t => t.hurt));
  ok("the player is warned before it runs out", /nearly gone/.test(turns[3].said) && /no air left in it/.test(turns[4].said), turns.map(t => t.said.slice(-70)));
  const run2 = Story.begin("SUIT02", "normal", "", "women"), g2 = run2.g; Object.assign(g2, { room: r.id, x: r.door.hx, y: r.door.hy, body: "milarmor", head: "helmet" }); g2.been.push(r.id); if (g2.major) g2.major.with = false;
  const step = async () => { const before = run2.g.health; await Story.turn(run2, "I wait", { read: async () => ({ go: "", do: "wait", level: 3, what: "wait" }) }); return run2.g.health < before || !!run2.g.over; };
  g2.vented[r.id] = 1e9; const a = [await step(), await step(), await step(), await step()]; delete run2.g.vented[r.id]; await step(); run2.g.vented[r.id] = 1e9; const b = [await step(), await step(), await step(), await step(), await step()];
  ok("a breath of real air fills it again", [...a, ...b].every(h => !h) && run2.g.thin === 5, [a, b, run2.g.thin]);
  const run3 = Story.begin("SUIT02", "normal", "", "women"), g3 = run3.g; Object.assign(g3, { room: r.id, x: r.door.hx, y: r.door.hy }); g3.been.push(r.id); g3.keys.push("Space walk suit"); g3.vented[r.id] = 1e9; if (g3.major) g3.major.with = false;
  let hurt3 = false; for (let i = 0; i < 9; i++) { const before = run3.g.health; await Story.turn(run3, "I wait", { read: async () => ({ go: "", do: "wait", level: 3, what: "wait" }) }); if (run3.g.health < before || run3.g.over) hurt3 = true; }
  ok("the space walk suit never runs out", !hurt3); }
console.log(`rooms opened ${stats.rooms} across areas ${[...stats.areas].sort().join(",")} | bridge ${stats.bridge} | halls ${stats.halls} | inner rooms refused ${stats.refused} | bad ${bad}`);
