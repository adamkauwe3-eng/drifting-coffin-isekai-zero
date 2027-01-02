// From inside a room: an enemy right at the open doorway is in view and can be shot. One further off, or behind a door held shut,
// is not, and a shot at it hits nothing and says so, so the writer can't turn it into a kill.
const Game = require("../game.js"), Story = require("../story.js");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("BAD", m); } };
const fresh = () => { const run = Story.begin("2BS93V", "hard", "", "women"); run.g.load.pistol = 3; return [Story.shipOf(run), run.g]; };
let [ship, g] = fresh();
ok(ship.tiles[g.x + "," + g.y] && g.room !== null, "in a room, standing on its door's hall square");
g.groups = [{ id: "e7", kind: "boomer", n: 1, room: null, x: g.x, y: g.y, awake: true, hp: 2 }];
ok(Game.visible(ship, g).length === 1, "a Boomer right at the doorway is in view from inside the room");
ok(Game.view(ship, g).enemies.some(e => e.kind === "boomer"), "and the page is shown it");
let hit = false; for (let i = 0; i < 8 && !hit; i++) { const [s2, g2] = fresh(); g2.groups = [{ id: "e7", kind: "boomer", n: 1, room: null, x: g2.x, y: g2.y, awake: true, hp: 2 }]; const r = Game.turn(s2, g2, { do: "shoot", target: "e7", level: 5, item: "pistol" }); hit = !r.events.some(t => /Nothing is in your sights/.test(t)); }
ok(hit, "shooting it from the room is a real shot at it");
g.barred = g.turn + 5;
ok(!Game.visible(ship, g).length, "with the door held shut it isn't in view");
g.barred = 0;
const far = Object.values(ship.tiles).filter(t => !t.lock && t.room == null && (t.x !== g.x || t.y !== g.y)).sort((a, b) => Math.abs(a.x - g.x) + Math.abs(a.y - g.y) - Math.abs(b.x - g.x) - Math.abs(b.y - g.y))[0];
g.groups = [{ id: "e7", kind: "boomer", n: 1, room: null, x: far.x, y: far.y, awake: false, hp: 2 }];
ok(!Game.visible(ship, g).length, "one square along the hall, it isn't in view from the room");
const r = Game.turn(ship, g, { do: "shoot", object: "boomer", what: "back up a few steps", level: 2, item: "pistol" });
ok(r.events.some(t => /Nothing is in your sights/.test(t)) && r.events.some(t => /nothing is hurt/i.test(t)), "a shot at it says it hit nothing: " + JSON.stringify(r.events));
ok(r.g.groups[0].n === 1, "and it is still alive");
[ship, g] = fresh(); g.groups = [];
const l = Game.turn(ship, g, { do: "shoot", object: "lock", level: 2, item: "pistol" });
ok(!l.events.some(t => /Nothing is in your sights/.test(t)) && /lock/.test(l.yours), "shooting a lock is still the writer's to judge");
ok(/hurt, knocked down, thrown back/.test(require("fs").readFileSync(__dirname + "/../story.js", "utf8")), "the writer is told an enemy is only hurt when the events say so");
console.log("bad", bad);
