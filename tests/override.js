// The command override is the Bridge board, never a thing you find. Going to the Bridge lets go of Engineering's doors.
const S = require("../ship.js"), Game = require("../game.js"), Story = require("../story.js");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("BAD", m); } };
const c0 = S.check(S.generate("OVR1", "normal", S.DEFAULT_RULES)); ok(Array.isArray(c0) ? !c0.length : !(c0.bad || c0.errors || []).length, "new ship plays through: " + JSON.stringify(c0).slice(0, 200));
for (const seed of ["OVR1", "OVR2", "OVR3"]) {
  const run = Story.begin(seed, "normal", "", "women"), ship = Story.shipOf(run); let g = run.g; g.groups = [];
  ok(run.build === 10, "new runs are build 10");
  const bridge = ship.rooms.find(r => r.name === "Bridge"), doors = Object.values(ship.tiles).filter(t => t.lock === "Command override");
  ok(bridge && bridge.loot.includes("key:Command override"), "the override is on the Bridge"); ok(doors.length > 0, "Engineering doors take the override");
  ok(!ship.rooms.some(r => r !== bridge && r.loot.some(l => /Command override|Engineering keycard/.test(l))), "nothing to find anywhere else");
  ok(!Game.open || !Game.open(g, doors[0]), "shut before the Bridge");
  Object.assign(g, { room: bridge.id, x: bridge.door.rx, y: bridge.door.ry });
  let r = Game.turn(ship, g, { do: "search" }); g = r.g;
  ok(g.released === true, "being on the Bridge releases it"); ok(r.events.some(e => /override/.test(e) && /Engineering/.test(e)), "and says so: " + r.events.join(" | ").slice(0, 160));
  ok(!g.keys.includes("Command override"), "it isn't carried as a key");
  ok(!r.events.some(e => /find the Command override/i.test(e)), "a search doesn't turn it up");
  r = Game.turn(ship, g, { do: "search" }); ok(!r.events.some(e => /override/.test(e)), "said once");
}
// a run from before keeps the ship it started on, with the keycard lying where it was
{ const run = Story.begin("OVR1", "normal", "", "women"); run.build = 9; const ship = Story.shipOf(run);
  const at = ship.rooms.find(r => r.loot.includes("key:Engineering keycard")); ok(at && !ship.rooms.some(r => r.loot.includes("key:Command override")), "build 9 still has its keycard");
  let g = run.g; g.groups = []; g.keys = ["Command override"]; const r = Game.turn(ship, g, { do: "wait" }); ok(r.g.keys.includes("Engineering keycard"), "an old held key is carried over"); }
console.log("bad", bad);
