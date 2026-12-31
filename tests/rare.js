// Rare finds: where the seed puts them, that each can be found and used, and that none can be had by naming it. Should end with "bad 0".
const S = require("../story.js"), G = require("../game.js"); let bad = 0;
const ok = (name, yes, got) => { if (!yes) { bad++; console.log("BAD ", name, JSON.stringify(got)?.slice(0, 300)); } };
const T = async (run, mv, text = "x") => { const t = await S.turn(run, text, { read: () => ({ level: 4, do: "none", ...mv }), direct: () => null, write: () => "w" }); return (t.events || []).join(" "); };
const ALLOWED = /^(dining hall|scanner room|machine shop|container stacks|cold storage)/i, WANT = { easy: 0, normal: 2, hard: 4, nightmare: 4 };
const find = kind => { for (let i = 0; i < 400; i++) { const run = S.begin("RP" + i, "hard", "", "women"), ship = S.shipOf(run), r = ship.rooms.findIndex(o => o.rare === kind && o.host === undefined && !o.survivor && !o.shut && !o.boss); if (r >= 0) return { run, ship, r }; } };
const gear = (run, ship) => S.view(run, ship).gear.map(x => x.name).join(",");
(async () => {
  // 1. Seeding
  for (const diff in WANT) for (let i = 0; i < 40; i++) {
    const rr = S.shipOf(S.begin("RARE" + i, diff, "", "women")).rooms.filter(r => r.rare), ids = rr.map(r => r.rare);
    ok(`${diff} RARE${i} has ${WANT[diff]}`, rr.length === WANT[diff], ids); ok(`${diff} RARE${i} no repeats`, new Set(ids).size === ids.length, ids); ok(`${diff} RARE${i} right rooms`, rr.every(r => ALLOWED.test(r.name)), rr.map(r => r.name));
    ok(`${diff} RARE${i} same on rebuild`, S.shipOf(S.begin("RARE" + i, diff, "", "women")).rooms.filter(r => r.rare).map(r => r.id + r.rare).join() === rr.map(r => r.id + r.rare).join());
  }
  // 2. Finding and using each one
  for (const kind of ["plasmapistol", "arc", "flame", "plans", "chip", "frame", "hauler", "dog"]) {
    const f = find(kind); if (!f) { ok("a ship with " + kind, false); continue; } const { run, ship, r } = f, rid = ship.rooms[r].id, d = ship.rooms[r].door, g = run.g;
    g.groups = []; g.room = null; g.x = d.hx; g.y = d.hy; g.known.push(rid); for (const k in ship.tiles) g.seen[k] = 1;
    const enter = await T(run, { go: "r" + rid }); run.g.groups = []; ok(kind + ": got in", run.g.room === rid, enter);
    if (kind === "frame") { ok("frame seen from the door", /work frame/.test(enter), enter); ok("frame worn", /closes around you/.test(await T(run, { do: "take", item: "frame" }))); continue; }
    if (kind === "hauler") { ok("robot seen from the door", /cargo robot/.test(enter), enter); await T(run, { do: "follow", target: "h1" }); ok("robot follows", run.g.hauler && run.g.hauler.with, run.g.hauler); continue; }
    if (kind === "dog") { ok("dog seen from the door", /dog/.test(enter), enter); await T(run, { do: "follow", target: "d1" }); ok("dog follows", run.g.dog && run.g.dog.with, run.g.dog); continue; }
    let s = ""; for (let i = 0; i < 3 && !/find|no room to carry/.test(s); i++) { s = await T(run, { do: "search" }); run.g.groups = []; }
    const name = G.ITEM[kind].name;
    if (kind === "plasmapistol") { ok("plasma pistol stays lying while the pistol is carried", /no room to carry/.test(s), s); await T(run, { do: "drop", item: "pistol" }); await T(run, { do: "take", item: kind }); }
    ok(kind + ": carried after the search", gear(run, ship).includes(name), [s, gear(run, ship)]);
    const again = await T(run, { do: "search" }); ok(kind + ": no second copy", gear(run, ship).split(name).length === 2 && !/find (a|an|ship)/.test(again), [again, gear(run, ship)]);
    if (kind === "plans") { await T(run, { do: "use", item: "plans" }); ok("schematics show the whole ship", run.g.plans === true && Object.keys(run.g.seen).length === Object.keys(ship.tiles).length); }
    if (kind === "chip") { await T(run, { do: "use", item: "chip" }); ok("chip goes in and is used up", run.g.chip && !gear(run, ship).includes(name), [run.g.chip, gear(run, ship)]); }
    if (kind === "plasmapistol") { await T(run, { do: "shoot", item: kind }); ok("plasma pistol has to cool", /too hot/.test(await T(run, { do: "shoot", item: kind }))); }
  }
  // 3. Naming one doesn't make one
  const names = ["plasma pistol", "arc gun", "flame projector", "ship schematics", "schematics", "blueprints", "implant chip", "combat chip", "powered work frame", "work frame", "exo frame", "cargo robot", "flamethrower", "plasma rifle", "breaching charges", "scout drone", "adaptive cloak", "riot shield", "military armor", "stun baton", "compound bow", "sledgehammer", "carbine"];
  for (const o of names) for (const seen of [true, false]) for (const [d, tail] of [["grab", ""], ["grab", " on the shelf"], ["take", ""], ["use", ""], ["shoot", ""]]) {
    const run = S.begin("CJ1", "normal", "", "women"), ship = S.shipOf(run); run.g.groups = []; const before = JSON.stringify([run.g.stuff, G.carried(run.g), run.g.chip || 0, run.g.plans]);
    const say = await T(run, { do: d, object: o + tail, seen }, `I ${d} the ${o}${tail}`);
    ok(`"${o}${tail}" ${d} seen:${seen} gives nothing`, before === JSON.stringify([run.g.stuff, G.carried(run.g), run.g.chip || 0, run.g.plans]) && !/You take|You pick up/.test(say), [say, run.g.stuff]);
  }
  // 4. Ordinary things still work, and so does your own gear by its name
  for (const o of ["mug on the desk", "pen", "chess piece", "picture frame", "poker chip", "dog tag", "bowl"]) { const run = S.begin("CJ1", "normal", "", "women"); run.g.groups = []; await T(run, { do: "grab", object: o, seen: true }); ok(`ordinary "${o}" can be picked up`, run.g.stuff.length === 1, run.g.stuff); }
  { const run = S.begin("CJ1", "normal", "", "women"); run.g.groups = []; const say = await T(run, { do: "drop", object: "pistol" }, "I put my pistol down"); ok("your own pistol by name", /put the pistol down/.test(say), say); }
  console.log("bad", bad);
})();
