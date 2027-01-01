// The Major's argument: the writer judges it, the record says where she stands, and only that record opens the hatch.
const Ship = require("../ship.js"), Game = require("../game.js"), Story = require("../story.js");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("BAD", m); } };
(async () => {
  const run = Story.begin("ARGUE1", "normal", "", "women"); run.g.groups = [];
  const g = run.g, M = g.major; ok(M && M.stand && M.stand.survivors === "no", "stand starts at no");
  Object.assign(M, { met: true, with: true, dead: false, turned: false, room: g.room });
  const seen = { sys: [], user: [], check: [] };
  let typed = "";
  const io = verdict => ({ read: async () => /"/.test(typed) ? { do: "talk", target: "m1", level: 4, plead: true, go: "", what: "argue that the test kits prove the cooks are clean" } : { do: "wait", go: "", level: 2, what: "" }, direct: async () => null,
    write: async p => { seen.sys.push(p.system); seen.user.push(p.user); return 'She hears it out. [M]"Show me the strips."'; }, check: verdict });
  const go = async (text, verdict, speak = true) => { typed = text; const t = await Story.turn(run, text, io()); if (!speak) t.out = t.out.replace(/\[M\]/g, ""); await Story.check(run, t, async p => { seen.check.push(p); return { new: [], gone: [], changed: [], taken: [], loot: [], voices: [], major: verdict }; }); return t; };
  await go('"Major, the kits say they are clean. Let them off."', { on: "survivors", stand: "yes", case: "test kits show the cooks are clean", answer: "show me the strips" });
  const m = () => run.g.major;
  ok(m().judged === true, "judged flag set"); ok(m().spare === 0, "nothing counted when a writer judges: " + m().spare);
  ok(seen.sys.at(-1).includes("ARGUING WITH THE MAJOR"), "codex entry loaded on the argue turn");
  ok(seen.user.at(-1).includes("WHERE THE MAJOR STANDS"), "stand shown to the writer");
  ok(seen.check.at(-1).system.includes("ONE MORE KEY") && seen.check.at(-1).user.includes("THE MAJOR BEFORE THIS PASSAGE"), "record-keeper asked");
  ok(m().stand.survivors === "moved", "a yes from no is only one step: " + m().stand.survivors);
  ok(m().heard.length === 1, "argument remembered");
  await go('"Here are the strips. Look at them."', { on: "survivors", stand: "yes", case: "hands over the strips", answer: "all right, they come" });
  ok(m().stand.survivors === "yes", "second step is yes: " + m().stand.survivors); ok(m().stand.ship === "no", "ship untouched");
  ok(seen.user.at(-1).includes("A plain yes is possible"), "writer told a yes was possible");
  await go('"And the ship. Leave it."', { on: "ship", stand: "moved", case: "leave the ship", answer: "maybe" }, false);
  ok(m().stand.ship === "no", "no spoken line from her, no movement");
  await go('"I lied about the strips."', { on: "survivors", stand: "back", case: "admits the lie", answer: "then no" });
  ok(m().stand.survivors === "no", "back is all the way back");
  await go("I wait.", { on: "survivors", stand: "yes", case: "x", answer: "y" });
  ok(seen.sys.at(-1).includes("ARGUING WITH THE MAJOR"), "still loaded the turn after an argument");
  ok(m().stand.survivors === "no", "no argument this turn, so nothing moves: " + m().stand.survivors);
  await go("I wait.", null); ok(!seen.sys.at(-1).includes("ARGUING WITH THE MAJOR"), "not loaded once it's over");
  // no writer: the old count still works
  const r2 = Story.begin("ARGUE2", "normal", "", "women"); r2.g.groups = []; Object.assign(r2.g.major, { met: true, with: true, room: r2.g.room });
  await Story.turn(r2, "x", { read: async () => ({ do: "talk", target: "m1", level: 4, plead: true, go: "", what: "argue" }) });
  ok(!r2.g.major.judged && r2.g.major.spare === 2, "plain run counts as before: " + r2.g.major.spare);
  console.log("bad", bad);
})();
// the hatch goes by her word
{ const S = Story, c = S.begin("ARGUE3", "normal", "", "women"), ship = S.shipOf(c); let g = c.g; g.groups = [];
  const pod = ship.rooms.findIndex(r => /^lifepod/i.test(r.name)); const r = ship.rooms[pod];
  Object.assign(g, { room: pod, x: r.door.rx, y: r.door.ry, pods: 1 }); Object.assign(g.major, { met: true, with: true, room: pod, judged: true });
  const s = g.survivors[0]; if (s) Object.assign(s, { with: true, room: pod, dead: false, found: true });
  const a = Game.turn(ship, g, { do: "send", judged: true }); const said = a.events.join(" ");
  if (s && !/won't clear the hatch/.test(said)) { console.log("BAD hatch stays shut while she says no:", said.slice(0, 200)); process.exitCode = 1; }
  g.major.stand.survivors = "yes"; const b = Game.turn(ship, g, { do: "send", judged: true }); const said2 = b.events.join(" ");
  if (s && !/launch it/.test(said2)) { console.log("BAD hatch opens on her yes:", said2.slice(0, 300)); process.exitCode = 1; }
  console.log("hatch:", s ? "checked" : "no survivor in this seed", "|", said.slice(0, 80), "|", said2.slice(0, 90)); }
