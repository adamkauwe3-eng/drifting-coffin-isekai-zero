// The cell lock. Should end with "bad 0".
const S = require("../story.js"), G = require("../game.js"); let bad = 0;
const ok = (name, yes, got) => { if (!yes) bad++; console.log(yes ? "ok  " : "BAD ", name, yes ? "" : JSON.stringify(got)?.slice(0, 300)); };
const io = { read: () => ({ level: 2, do: "none", what: "look at the lock" }), direct: () => null, write: () => "p" };
const at = (name) => { for (const seed of ["LK01", "LK02", "LK03", "LK04"]) { const r = S.begin(seed, "easy", "", "women"), ship = S.shipOf(r), i = ship.rooms.findIndex(o => new RegExp(name, "i").test(o.name)); if (i < 0) continue; const o = ship.rooms[i]; r.g.room = i; r.g.groups = []; return r; } };
(async () => {
  const yes = ["I check whether this is a fail-safe or fail-secure lock", "this lock is fail safe, it should have been fail-secure", "a hold lock unlocks when the power is cut, I look at the cell lock", "I examine the cell door: does the maglock need power to stay locked?", "the backup power failed and the lock would release, check the door"];
  const no = ["I look at the lock", "I examine the cell door closely for damage", "I pick the lock", "I shoot the lock", "why is this cell open?", "I check the lock is safe to touch"];
  for (const t of yes) { const r = at("^containment cells"); if (!r) { ok("found a ship with cells", false); break; } const e = await S.turn(r, t, io); ok("knows: " + t, r.g.papers.includes("lock") && /unlocked itself/.test((e.events || []).join(" ")), e.events); }
  for (const t of no) { const r = at("^containment cells"); const e = await S.turn(r, t, io); ok("doesn't: " + t, !r.g.papers.includes("lock"), e.events); }
  { const r = at("^your quarters"); await S.turn(r, yes[0], io); ok("nothing anywhere else", !r.g.papers.includes("lock"), r.g.papers); }
  { const r = at("^containment cells"); await S.turn(r, yes[0], io); const n = r.g.papers.length; await S.turn(r, yes[1], io); ok("only once", r.g.papers.length === n, r.g.papers); }
  console.log("bad", bad);
})();
