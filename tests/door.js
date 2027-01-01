// "Lock the door", said in a room, keeps the player in the room whatever way out the reader files with it. It should end with "bad 0".
const S = require("../story.js"), G = require("../game.js"); let bad = 0;
const ok = (name, yes, got) => { if (!yes) bad++; console.log(yes ? "ok  " : "BAD ", name, yes ? "" : JSON.stringify(got)?.slice(0, 500)); };
const base = { do: "none", what: "lock the door", object: "door", effect: "block", idea: 1, skill: 1 };
const run1 = (ask, seed = "LCK1") => { const run = S.begin(seed, "hard", "", "women"), ship = S.shipOf(run); let g = run.g; g.groups = []; const a = { ...base, ...ask }, room0 = g.room;
  if (a.go === "HALL") a.go = "h" + ship.tiles[g.x + "," + g.y]?.hall; if (a.go === "SELF") a.go = "r" + g.room;
  const r = G.turn(ship, g, a); return { room0, g: r.g, say: r.events.join(" ") }; };
for (const seed of ["LCK1", "LCK2", "LCK3"]) for (const [name, ask] of Object.entries({ "nothing else": {}, "go out": { go: "out" }, "go to the hall": { go: "HALL" }, "go fore": { go: "fore" }, "go to the door": { go: "door" }, "its own room": { go: "SELF" }, "worded another way": { go: "out", what: "secure it so nothing gets in", object: "" }, "bolt it": { go: "out", what: "bolt the door shut" } })) {
  const r = run1(ask, seed); ok(`${seed}: lock the door, filed with ${name}: still in the room, door fastened`, r.g.room === r.room0 && r.g.walls.length === 1 && !/unfasten|behind you/.test(r.say), [r.g.room, r.room0, r.say]); }
{ const r = run1({ go: "out", what: "lock the door behind me" }); ok("said as leaving, they leave, and are told it can't be fastened from the hall", r.g.room === null && /no fastening it from this side/.test(r.say), r.say); }
console.log("bad", bad);
