// Directions that disagree, walking then listening, named things, thrown magazines and doors shut on the way out. Should end with "bad 0".
const S = require("../story.js"), G = require("../game.js"); let bad = 0;
const ok = (name, yes, got) => { if (!yes) bad++; console.log(yes ? "ok  " : "BAD ", name, yes ? "" : JSON.stringify(got)?.slice(0, 500)); };
const T = async (run, mv, text = "x") => { const t = await S.turn(run, text, { read: () => ({ level: 2, do: "none", ...mv }), direct: () => null, write: () => "p" }); return (t.events || []).join(" "); };
const fresh = (seed = "MV01") => { const r = S.begin(seed, "easy", "", "women"); r.g.groups = []; return r; };
const OPP = { port: "starboard", starboard: "port", fore: "aft", aft: "fore" };
(async () => {
  let tried = 0;
  for (const seed of ["MV01", "MV02", "MV03", "W3M557"]) {
    const a = fresh(seed); await T(a, { go: "out" }); a.g.groups = [];
    const ship = S.shipOf(a), P = G.places(ship, a.g).filter(p => /^[rh]/.test(p.id)).slice(0, 8);
    for (const p of P) {
      const b = JSON.parse(JSON.stringify(a)); const say = await T(b, { go: p.id }); const leg = /You (?:creep|go) about \d+ m(?:: \d+ m)? (?:to )?(port|starboard|fore|aft)\b/.exec(say)?.[1]; if (!leg) continue; tried++;
      const c = JSON.parse(JSON.stringify(a)), at = [c.g.x, c.g.y, c.g.room].join(); const no = await T(c, { go: p.id, what: `walk ${OPP[leg]} to it` }, `I go ${OPP[leg]} to that door`);
      ok(`${seed} ${p.id}: typed ${OPP[leg]}, really ${leg}: nobody moves`, /You stay where you are/.test(no) && [c.g.x, c.g.y, c.g.room].join() === at, no);
      const d = JSON.parse(JSON.stringify(a)); const yes = await T(d, { go: p.id, what: `walk ${leg} to it` }, `I go ${leg} to that door`);
      ok(`${seed} ${p.id}: typed ${leg}, really ${leg}: they go`, !/You stay where you are/.test(yes) && /about \d+ m/.test(yes), yes);
      const e = JSON.parse(JSON.stringify(a)); const plain = await T(e, { go: p.id }, "I go to that door and look to " + OPP[leg]);
      ok(`${seed} ${p.id}: only looking ${OPP[leg]}: they go`, !/You stay where you are/.test(plain), plain);
      if (tried >= 6) break;
    }
    if (tried >= 6) break;
  }
  ok("some routes were tried", tried >= 3, tried);
  { const r = fresh(); await T(r, { go: "out" }); r.g.groups = []; let moved = ""; for (const f of ["fore", "aft", "port", "starboard"]) { const c = JSON.parse(JSON.stringify(r)); const say = await T(c, { do: "wait", face: f, meters: 6 }); if (/about \d+ m/.test(say)) { moved = say; break; } } ok("go 6 m and listen: walks, then listens", /about \d+ m/.test(moved) && /keep still and listen/.test(moved), moved); }
  { const r = fresh(); r.g.stuff.push({ name: "electrical tape", big: false }); const say = await T(r, { do: "drop", item: "electrical tape" }); ok("a name where the id goes still puts it down", !r.g.stuff.length && /put the electrical tape down/.test(say), say); }
  { const r = fresh(); r.g.magazines = 1; const say = await T(r, { do: "use", what: "lob the spare magazine far down the hall", object: "spare magazine", gone: true, effect: "distract", idea: 2 }); ok("a thrown magazine comes off the count", r.g.magazines === 0, [say, r.g.magazines]); }
  { const r = fresh(); r.g.magazines = 1; await T(r, { do: "drop", object: "spare magazine" }); ok("and so does one put down", r.g.magazines === 0, r.g.magazines); }
  { const r = fresh(); const say = await T(r, { go: "out", what: "back out and shut the door behind me", effect: "block", idea: 2 }); ok("out, then the door pulled to: not shut and opened again", /pull the door to behind you/.test(say) && !/shut and fastened/.test(say) && r.g.room === null, say); }
  { const r = fresh(); const say = await T(r, { what: "shut the door and wedge it", effect: "block", idea: 2 }); ok("shutting it from inside still fastens it", /shut/.test(say) && r.g.room !== null, say); }
  console.log("bad", bad);
})();
