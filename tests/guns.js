// Safety-tag rounds, the Major's lock and the Major's shut-off. It checks the rules only. It should end with "bad 0".
const S = require("../story.js"), G = require("../game.js"); let bad = 0;
const ok = (name, yes, got) => { if (!yes) bad++; console.log(yes ? "ok  " : "BAD ", name, yes ? "" : JSON.stringify(got)?.slice(0, 600)); };
const scene = (seed = "GUN1", diff = "hard") => { const run = S.begin(seed, diff, "", "women"), c = { ship: S.shipOf(run), g: run.g }; c.g.groups = []; return c; };
const foe = (c, kind, hp = 60) => { c.g.groups = [{ id: "e1", kind, n: 1, hp, awake: true, touch: 0, twist: 0, stun: 0, sight: null, sure: true, room: c.g.room, x: c.g.x, y: c.g.y }]; };
const arm = (c, id, n = 5) => { c.g.long = id; c.g.load[id] = n; c.g.ready = {}; };
const go = (c, ask) => { const r = G.turn(c.ship, c.g, ask); c.g = r.g; return (r.events || []).join(" "); };
const shoot = (c, skill = 2, item) => { c.g.ready = {}; return go(c, { do: "shoot", target: "e1", item: item || c.g.long, skill }); };
const major = c => Object.assign(c.g.major, { met: true, with: true, dead: false, turned: false, room: c.g.room });
const hp = c => c.g.groups.find(e => e.id === "e1")?.hp ?? 0;

for (const kind of ["tank", "goliath"]) {
  { const c = scene(); foe(c, kind); arm(c, "carbine"); const say = shoot(c); ok(`a civilian round does nothing to the front of a ${kind}`, hp(c) === 60 && !/tag off/.test(say), [say, hp(c)]); }
  { const c = scene(); foe(c, kind); arm(c, "milrifle"); const say = shoot(c); ok(`a military rifle that isn't cleared fires safe rounds at a ${kind}`, hp(c) === 60 && !/tag off/.test(say), [say, hp(c)]); }
  { const c = scene(); foe(c, kind); arm(c, "milrifle"); c.g.cleared = true; const say = shoot(c, 2), lost = 60 - hp(c);
    const b = scene(); foe(b, "licker"); arm(b, "milrifle"); b.g.cleared = true; shoot(b, 2); const soft = 60 - hp(b);
    ok(`cleared, it goes through a ${kind}'s plating, for less than the same shot on something soft`, lost > 0 && lost < soft && /tag off/.test(say), [say, lost, soft]); }
  { const c = scene(); foe(c, kind); arm(c, "milrifle"); c.g.cleared = true; const say = shoot(c, 0); ok(`and a graze doesn't get through a ${kind}`, hp(c) === 60, [say, hp(c)]); }
}
// clearing
{ const c = scene(); major(c); arm(c, "milrifle"); c.g.trust = 4; const say = go(c, { do: "search", skill: 2 });
  ok("the Major clears a military rifle once she has seen enough, and the tags go off", c.g.cleared === true && /safety tags/.test(say), say);
  ok("the models are told what that does", /tags off and go through plating/.test(G.brief(c.ship, c.g)), G.brief(c.ship, c.g).slice(0, 900)); }
{ const c = scene(); arm(c, "milrifle"); ok("before that they're told it fires safe rounds", /Fires safe rounds, like any gun/.test(G.brief(c.ship, c.g))); }
// turning on the Major
{ const c = scene(); major(c); arm(c, "carbine"); c.g.cleared = true; c.g.pistol = "pistol"; c.g.load.pistol = 5;
  const say = go(c, { do: "attack", target: "m1", skill: 2 });
  ok("going for the Major turns her, and she switches the crew's gun off", c.g.major.turned && /carbine goes dead/.test(say) && c.g.cleared === false, say);
  c.g.health = 3; foe(c, "licker"); const a = shoot(c); ok("the carbine won't fire", /dead in your hands/.test(a) && hp(c) === 60 && c.g.load.carbine === 5, a);
  const b = shoot(c, 2, "pistol"); ok("the Chief's own pistol still does", /You fire/.test(b) && c.g.load.pistol === 4, b);
  const v = G.view(c.ship, c.g).gear; ok("the page marks the dead gun as locked, and not the pistol", v.find(o => /carbine/.test(o.name))?.locked === true && v.find(o => o.name === "pistol")?.locked === false, v);
  ok("the models are told it's switched off", /carbine \[carbine\][^;]*Switched off by the Major/.test(G.brief(c.ship, c.g)));
  c.g.major.dead = true; c.g.health = 3; const d = shoot(c); ok("with the Major dead, the carbine stays dead", /dead in your hands/.test(d) && c.g.load.carbine === 5, d);
  const e = shoot(c, 2, "pistol"); ok("and the pistol still works", /You fire/.test(e), e); }
{ const c = scene(); major(c); arm(c, "milrifle"); c.g.cleared = true;
  const say = go(c, { do: "attack", target: "m1", skill: 2 }); ok("a cleared military rifle locks when she turns", /military rifle locks/.test(say), say);
  c.g.health = 3; foe(c, "licker"); const a = shoot(c); ok("and it won't fire", /The Major has locked it/.test(a) && hp(c) === 60, a);
  c.g.major.dead = true; c.g.health = 3; const b = shoot(c); ok("or after she's dead", /won't fire/.test(b) && hp(c) === 60, b); }
{ const c = scene(); major(c); arm(c, "plasma", 3); c.g.cleared = true; go(c, { do: "attack", target: "m1", skill: 2 }); c.g.health = 3; foe(c, "licker"); const a = shoot(c); ok("the heavy locked weapons lock again too", /The Major has locked it/.test(a) && hp(c) === 60, a); }
// bows, rivet guns and launchers aren't firearms
{ const c = scene(); major(c); arm(c, "bow", 6); go(c, { do: "attack", target: "m1", skill: 2 }); c.g.health = 3; foe(c, "licker"); const a = shoot(c); ok("a bow is not a firearm, and keeps working", !/dead in your hands/.test(a) && c.g.load.bow === 5, a); }
// the Major's own rounds
{ const c = scene("GUN2"); major(c); foe(c, "goliath"); let hit = 0; for (let i = 0; i < 8 && !hit; i++) { c.g.health = 3; const say = go(c, { do: "none", order: "cover", target: "e1", skill: 1 }); if (/through the Goliath's plating/.test(say)) hit = 60 - hp(c); }
  ok("told to, the Major puts a round through a Goliath's plating", hit > 0, hit); }
console.log("bad", bad);
