// Things the player names that were never there. Should end with "bad 0".
const S = require("../story.js"), G = require("../game.js"); let bad = 0;
const ok = (name, yes, got) => { if (!yes) bad++; console.log(yes ? "ok  " : "BAD ", name, yes ? "" : JSON.stringify(got)?.slice(0, 400)); };
const T = async (run, mv, text = "x") => { const t = await S.turn(run, text, { read: () => ({ level: 2, do: "none", ...mv }), direct: () => null, write: () => "Something happens." }); return (t.events || []).join(" "); };
const names = ["shotgun on the wall rack", "shotgun from the rack on the wall", "rifle in the locker", "keycard lying on the desk", "key card on the floor", "grenade launcher", "trauma kit under the bed", "sword hanging by the door", "pistol on the wall", "ammo in the drawer", "space suit in the corner"];
(async () => {
  for (const seed of ["GH01", "W3M557", "VNWCYB"]) for (const o of names) for (const seen of [false, true]) for (const d of ["grab", "take"]) {
    const r = S.begin(seed, "normal", "", "women"); r.g.groups = []; const before = JSON.stringify([r.g.stuff, G.carried(r.g), r.g.meds, r.g.keys]);
    const say = await T(r, { do: d, object: o, seen, what: "take the " + o }); const after = JSON.stringify([r.g.stuff, G.carried(r.g), r.g.meds, r.g.keys]);
    ok(`${seed} ${d} "${o}" seen:${seen}`, before === after, [say, r.g.stuff]);
  }
  for (const o of ["pen", "mug on the desk", "towel from the rail", "pistol holster", "shotgun shell casing"]) { const r = S.begin("GH01", "normal", "", "women"); r.g.groups = []; const say = await T(r, { do: "grab", object: o, seen: true, what: "take the " + o }); ok(`ordinary "${o}" can still be picked up`, r.g.stuff.length === 1, [say, r.g.stuff]); }
  console.log("bad", bad);
})();
