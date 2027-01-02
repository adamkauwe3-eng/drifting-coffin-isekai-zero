// An enemy's card is owed the first time one of its kind goes down in a run, and only then.
const Game = require("../game.js"), Story = require("../story.js");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("BAD", m); } };
const run = Story.begin("CARD01", "normal", "", "women"), ship = Story.shipOf(run); let g = run.g;
ok(Game.view(ship, g).cards.length === 0, "none to start");
const put = kind => { g.groups = [{ id: "e1", kind, n: 1, room: g.room, x: g.x, y: g.y, awake: true, hp: 1 }]; };
g.load.pistol = 5;
let shown = [];
for (let i = 0; i < 12 && !shown.includes("licker"); i++) { put("licker"); const r = Game.turn(ship, g, { do: "shoot", target: "e1", level: 5, item: "pistol" }); g = r.g; shown = Game.view(ship, g).cards; g.load.pistol = 5; if (g.over) break; }
ok(shown.includes("licker"), "a Licker going down owes its card: " + JSON.stringify(shown));
const n = shown.length;
for (let i = 0; i < 12; i++) { put("licker"); const r = Game.turn(ship, g, { do: "shoot", target: "e1", level: 5, item: "pistol" }); g = r.g; g.load.pistol = 5; if (g.over) break; }
ok(Game.view(ship, g).cards.filter(k => k === "licker").length === 1, "a second Licker owes nothing more");
const fs = require("fs"); for (const k of ["horde", "licker", "screamer", "tank", "boomer", "grabber", "goliath", "hunter", "worms", "choir", "legion"]) ok(fs.existsSync(__dirname + "/../frontend/media/card-" + k + ".webp"), "card picture for " + k);
console.log("bad", bad);
