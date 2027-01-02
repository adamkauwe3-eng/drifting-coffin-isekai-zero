// Boss songs: each of the four bosses keeps one of four all run, no two alike; the Hunter has none; the Major gets one.
const Game = require("../game.js"), Story = require("../story.js");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("BAD", m); } };
const seen = new Set();
for (const seed of ["SONG01", "SONG02", "SONG03", "SONG04", "SONG05", "SONG06"]) {
  const run = Story.begin(seed, "normal", "", "women"), ship = Story.shipOf(run), g = run.g;
  g.groups = []; ok(Game.view(ship, g).fight === null, "quiet with nothing here");
  const got = {};
  for (const kind of ["goliath", "worms", "choir", "legion"]) { g.groups = [{ id: "b", kind, n: kind === "legion" ? 10 : 1, room: g.room, x: g.x, y: g.y, awake: true }]; const f = Game.view(ship, g).fight; ok(f && f.who === kind && f.song >= 0 && f.song <= 3, kind + " has a song: " + JSON.stringify(f)); got[kind] = f?.song; ok(Game.view(ship, g).fight.song === f.song, "and keeps it"); }
  ok(new Set(Object.values(got)).size === 4, seed + ": four bosses, four different songs " + JSON.stringify(got)); seen.add(Object.values(got).join(""));
  g.groups = [{ id: "h", kind: "hunter", n: 1, room: g.room, x: g.x, y: g.y, awake: true }]; ok(Game.view(ship, g).fight === null, "the Hunter never gets one");
  g.groups = [{ id: "b", kind: "goliath", n: 0, room: g.room, x: g.x, y: g.y }]; ok(Game.view(ship, g).fight === null, "a dead boss has none");
  g.groups = []; Object.assign(g.major, { met: true, with: true, turned: true, dead: false, room: g.room, foe: 7 }); const m = Game.view(ship, g).fight; ok(m && m.who === "major" && m.song >= 0 && m.song <= 3, "the Major gets one: " + JSON.stringify(m));
  g.major.dead = true; ok(Game.view(ship, g).fight === null, "and it stops when she's dead");
}
ok(seen.size > 1, "the deal differs from run to run: " + [...seen].join(" "));
console.log("bad", bad);
