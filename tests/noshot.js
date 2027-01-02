// A shot at an enemy that isn't in view hits nothing, and the events say so, so the writer can't turn it into a kill.
const Game = require("../game.js"), Story = require("../story.js");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("BAD", m); } };
const run = Story.begin("2BS93V", "hard", "", "women"), ship = Story.shipOf(run); let g = run.g;
g.load.pistol = 3;
const hall = Object.values(ship.tiles).filter(t => !t.lock && t.room == null).sort((a, b) => Math.abs(a.x - g.x) + Math.abs(a.y - g.y) - Math.abs(b.x - g.x) - Math.abs(b.y - g.y))[0];
g.groups = [{ id: "e7", kind: "boomer", n: 1, room: null, x: hall.x, y: hall.y, awake: true, hp: 2 }];
ok(!Game.visible(ship, g).length, "from inside the room the Boomer in the hall is not in view");
let r = Game.turn(ship, g, { do: "shoot", object: "boomer", what: "back up a few steps", level: 2, item: "pistol" });
ok(r.events.some(t => /Nothing is in your sights/.test(t)) && r.events.some(t => /nothing is hurt/i.test(t)), "the events say the shot hit nothing: " + JSON.stringify(r.events));
ok(r.g.groups[0].n === 1, "the Boomer is still alive");
g = r.g; g.groups = [];
r = Game.turn(ship, g, { do: "shoot", object: "lock", level: 2, item: "pistol" });
ok(!r.events.some(t => /Nothing is in your sights/.test(t)) && /lock/.test(r.yours), "shooting a lock is still the writer's to judge: " + r.yours + JSON.stringify(r.events));
ok(/hurt, knocked down, thrown back/.test(Story.WRITE || require("fs").readFileSync(__dirname + "/../story.js", "utf8")), "the writer is told an enemy is only hurt when the events say so");
console.log("bad", bad);
