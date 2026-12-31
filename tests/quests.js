// Side quests and story beats. A pretend model. Should end with "bad 0".
const S = require("../story.js"); let bad = 0;
const ok = (name, yes, got) => { if (!yes) bad++; console.log(yes ? "ok  " : "BAD ", name, yes ? "" : JSON.stringify(got)?.slice(0, 500)); };
(async () => {
  const shape = seed => { const r = S.begin(seed, "easy", "", "women"); return r; };
  let beats = 0, none = 0, asked = [], prompts = [];
  const r = shape("VNWCYB"); r.g.groups = [];
  const io = { read: () => ({ level: 2, do: "none", what: "look around" }), direct: x => { asked.push(x.user); const m = /ship: (\d+) lines/.exec(x.user), n = /area: (\d+) line/.exec(x.user); return { scene: "A plain room.", things: ["a chair"], ship: m ? Array.from({ length: +m[1] }, (_, i) => "Ship quest " + (i + 1)) : [], area: n ? Array.from({ length: +n[1] }, (_, i) => "Area quest " + (i + 1)) : [] }; }, write: x => { prompts.push(x.user); if (/STORY BEAT THIS TURN\nYou may/.test(x.user)) beats++; else if (/NO STORY BEAT THIS TURN/.test(x.user)) none++; const m = /This one, and no other:\n- (.*)/.exec(x.user); return m ? "The passage. Somebody wrote " + m[1].split(" Told so far")[0] : "The passage."; } };
  for (let i = 0; i < 40; i++) { r.g.groups = []; await S.turn(r, "x", io); }
  const q = r.quests;
  ok("five ship quests, each through 2 or 3 areas", q.ship.length === 5 && q.ship.every(s => s.areas.length >= 2 && s.areas.length <= 3), q.ship);
  ok("every area has 1 to 4 of its own", Object.values(q.area).every(a => a.length >= 1 && a.length <= 4), q.area);
  ok("the planner was asked for the ship quests once", asked.filter(a => /ship: 5 lines/.test(a)).length === 1, asked.length);
  ok("and for this area's once", asked.filter(a => /area: \d+ line/.test(a)).length === 1, asked.map(a => a.slice(0, 200)));
  ok("every turn said one or the other", beats + none === 40, [beats, none]);
  ok("no more than 8 beats in 40 turns", beats <= 8 && beats >= 1, [beats, none]);
  const told = q.area[1].reduce((n, s) => n + s.told.length, 0) + q.ship.reduce((n, s) => n + Object.keys(s.told).length, 0);
  ok("each beat moved one quest one step", told === beats, [told, beats]);
  ok("no quest runs past its steps", q.area[1].every(s => s.told.length <= s.steps), q.area[1]);
  const again = shape("VNWCYB"); again.g.groups = []; await S.turn(again, "x", io);
  ok("same seed, same quest skeleton", JSON.stringify(again.quests.ship.map(s => s.areas)) === JSON.stringify(q.ship.map(s => s.areas)), 0);
  const lite = shape("VNWCYB"); let lp = ""; await S.turn(lite, "x", { read: io.read, write: x => { lp = x.user; return "p"; } });
  ok("with no planner, the writer isn't rationed", !/STORY BEAT/.test(lp), lp.slice(0, 300));
  const foe = shape("VNWCYB"); let seenBeat = 0; for (let i = 0; i < 12; i++) { const g = foe.g; g.groups = [{ id: "e1", kind: "licker", n: 1, hp: 40, awake: true, touch: 0, twist: 0, stun: 99, sight: null, sure: true, room: g.room, x: g.x, y: g.y }]; await S.turn(foe, "x", { ...io, write: x => { if (/STORY BEAT THIS TURN\nYou may/.test(x.user)) seenBeat++; return "p"; } }); if (foe.g.over) break; }
  ok("no beat with an enemy in view", seenBeat === 0, seenBeat);
  console.log("beats", beats, "of 40. bad", bad);
})();
