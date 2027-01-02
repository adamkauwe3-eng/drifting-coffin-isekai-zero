// A sight is owed when one kind of enemy is with the player in one named place, once a run, and never for any other pairing.
const Ship = require("../ship.js"), Game = require("../game.js"), Story = require("../story.js"), MEDIA = require("../media.js"), fs = require("fs");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("BAD", m); } };
const names = new Set(); for (const d of ["easy", "normal", "hard", "nightmare"]) for (let i = 0; i < 40; i++) Ship.generate("s" + i, d, Ship.DEFAULT_RULES).rooms.forEach(r => names.add(r.name));
for (const s of MEDIA.sights) { ok(s.at === "long hall" || s.at === "hall" || names.has(s.at), "no room is called " + s.at); ok(fs.existsSync(__dirname + "/../frontend/" + s.file), s.file); ok(fs.existsSync(__dirname + "/../frontend/media/card-" + s.kind + ".webp"), "kind " + s.kind); }
ok(new Set(MEDIA.sights.map(s => s.kind + "@" + s.at)).size === MEDIA.sights.length, "no pair twice");
const run = Story.begin("SIGHT1", "normal", "", "women"), ship = Story.shipOf(run); let g = run.g;
const here = ship.rooms[g.room].name;
ok(Game.view(ship, g).met.length === 0, "none to start");
g = Game.turn(ship, g, { do: "wait" }).g; ok(Game.view(ship, g).met.length === 0, "an empty room owes nothing");
g.groups = [{ id: "e1", kind: "screamer", n: 1, room: g.room, x: g.x, y: g.y, awake: false, hp: 2 }];
g = Game.turn(ship, g, { do: "wait" }).g; let met = Game.view(ship, g).met;
ok(met.includes("screamer@" + here), "a Screamer in the room is met there: " + JSON.stringify(met));
if (!g.over) { g = Game.turn(ship, g, { do: "wait" }).g; ok(Game.view(ship, g).met.filter(k => k === "screamer@" + here).length === 1, "and only once"); }
const other = ship.rooms.findIndex((r, i) => i !== g.room);
g.groups = [{ id: "e2", kind: "tank", n: 1, room: other, x: 0, y: 0, awake: false, hp: 6 }];
if (!g.over) { g = Game.turn(ship, g, { do: "wait" }).g; ok(!Game.view(ship, g).met.some(k => k.startsWith("tank@")), "a Tank in another room is not met"); }
console.log("sights", MEDIA.sights.length, "bad", bad);
