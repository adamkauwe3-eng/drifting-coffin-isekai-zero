// Built from /ship.js by build.py. Change that file, not this one.
// Builds the ship. No page code and no model calls in here.
//
//   const ship = Ship.generate("KX47Q2", "normal", Ship.DEFAULT_RULES);
//   Ship.check(ship)  ->  [] when the ship can be finished, else a list of problems
//
// The rules text says what each area holds, which halls join the areas, and what
// is loose on the ship. Everything else is rolled from the seed.

const Ship = (() => {
  // Rooms, long halls, enemies, people, loot and rare finds are exactly twice the original's, on every
  // difficulty. (There are five bosses and three kinds of armor, so Hard and Nightmare get every boss,
  // and on Easy the fourth armor is a fifth piece of gear.) The four difficulties aren't steps on one ladder.
  // Each is its own experience with its own mix, so never change one by evening it out with another.
  const DEFAULT_RULES = `AREA 1 Crew Habitation | 13 rooms
Your Quarters | 1 | start
Security Office | 1
Crew Mess | 1-2 | big
Maintenance Landing | 1-2
Crew Cabins | 3-6
Locker Room | 0-2
Laundry | 0-1
Pantry | 0-1
Bathroom | 1 | small

AREA 2 Command | 9 rooms
Bridge | 1 | big
Shipmaster's Office | 1
Communications | 1
Officers' Cabins | 2-4
Briefing Room | 0-2
Server Closet | 0-1
Bathroom | 1 | small

AREA 3 Passenger | 13 rooms
Main Concourse | 1-2 | big
Dining Hall | 1-2 | big
Port Cabins | 2-3
Starboard Cabins | 2-3
Rear Concourse | 1-2
Boarding Lounge | 1-2
Linen Store | 0-1
Chapel | 0-1
Bathroom | 1 | small

AREA 4 Medical | 7 rooms
Treatment Ward | 1-2 | big
Reception | 1
Scanner Room | 1
Supply Closet | 1-2
Doctor's Office | 0-2
Bathroom | 1 | small

AREA 5 Engineering | 13 rooms
Coolant Gallery | 1-2 | big
Engineering Access | 1-2
Power Distribution | 1-2
Machine Shop | 1-2
Citadel | 1
Reactor Control | 1
Parts Store | 1-3
Tool Store | 0-2
Bathroom | 1 | small

AREA 6 Commercial Cargo | 13 rooms
Main Hold | 1-2 | big
Loading Bay | 1-2 | big
Container Stacks | 1-3 | big
Cargo Access | 1-2
Closed Bay | 1
Cold Storage | 1-2
Tool Crib | 0-2
Bathroom | 1 | small

AREA 7 Restricted Military | 11 rooms
Containment Cells | 1-3 | big
Military Checkpoint | 1-2
Detachment Barracks | 1
Field Laboratory | 1
Operations Room | 1
Specimen Store | 1-2
Equipment Cage | 1-2
Bathroom | 1 | small

AREA 8 Hangar | 9 rooms
Hangar Floor | 1-2 | big
Hangar Concourse | 1-2 | big
Lifepod Bay | 1
Control Booth | 1-2
Fuel Store | 0-2
Baggage Room | 0-1
Military Launch Bay | 1 | exit
Bathroom | 1 | small

AREA 9 Outer Hull | no infected
Open Plating | 2-3 | big
Antenna Mast | 1
Radiator Fins | 1
Drifting Debris | 1-2

HALLS 36-48 m | 14 in all
1 - 2 | open
1 or 2 - 3 | key Passenger keycard
3 - 4 | key Medical keycard
3 - 5 | key Command override
5 - 6 | key Cargo keycard
6 - 7 | key Major's authorization
7 - 8 | key Evacuation release
6 - 9 | key Space walk suit
8 - 9 | key Space walk suit
3 - 6 | bolted from 6
3 - 8 | bolted from 8
1 - 5 | key Command override | maybe
4 - 6 | key Cargo keycard | maybe
6 - 8 | bolted from 8 | maybe
7 - 9 | key Space walk suit | maybe

BOSSES 2 | easy 1 | hard 3 | nightmare 4
Goliath | in Loading Bay, Main Hold or Hangar Floor
Hunter | in Main Concourse, Treatment Ward or Container Stacks
Worm Horde | in Coolant Gallery, Cold Storage or Containment Cells
Choir | in Citadel
Legion | in Dining Hall, Hangar Concourse or Lifepod Bay

SHIP
Horde | 10 | easy 8 | hard 12 | nightmare 14
Licker | 8 | easy 6 | hard 10 | nightmare 12
Screamer | 6 | easy 2 | hard 8 | nightmare 10
Tank | 2 | hard 4 | nightmare 6
Boomer | 4 | easy 2 | hard 6 | nightmare 8
Survivor | 10 | easy 12 | hard 6 | nightmare 4
Carrier | 4 | easy 6 | hard 2 | nightmare 2
Magazine | 6 | easy 8 | hard 4 | nightmare 2
Supplies | 4 | easy 6 | hard 4 | nightmare 2
Weapon | 4 | easy 6 | hard 2 | nightmare 2
Armor | 2 | easy 3 | nightmare 0
Utility | 4 | easy 5 | hard 2 | nightmare 0
Combat knife | 1 | in Your Quarters
Halligan | 1 | in Engineering Access
Military armory | 1 | in Detachment Barracks
Military spread | 1
Major's authorization | 1 | in Bridge
Command override | 1 | in Bridge
Rare find | 2 | in Dining Hall, Scanner Room, Machine Shop, Container Stacks or Cold Storage | easy 0 | hard 4 | nightmare 4
Evacuation turns | 60
Extra rooms | 8 | hard 10 | nightmare 10
Extra enemies | 6 | easy 4 | hard 10 | nightmare 12
Extra items | 8
Barricades | 8 | easy 4 | hard 12 | nightmare 16
Power restart | 1 | hard 2 | nightmare 2
Combat chip | 1
Soft noise | 12
Loud noise | 21
Early hordes | 1 | easy 0 | hard 2 | nightmare 2
Grabber | 4 | easy 2 | hard 6 | nightmare 8
Rot | 8 | easy 6 | hard 10 | nightmare 12
Legion size | 10
Build with | 3 | easy 4 | hard 2 | nightmare 2
Second doors | 24`;

  // The same ship when it carried twice the bosses: 2, 4, 5 and 5. A Normal run could eat four worms, which was never meant to be possible. Runs started on it stay on it.
  // The eighth rules kept all the military gear in the armory.
  // The ninth rules had the way into Engineering as a keycard lying somewhere aboard. Now it's the command override on the Bridge board.
  const NINTH_RULES = DEFAULT_RULES.split("\n").filter(l => !/^Command override \|/.test(l)).join("\n").replace(/Command override/g, "Engineering keycard");
  const EIGHTH_RULES = NINTH_RULES.split("\n").filter(l => !/^Military spread \|/.test(l)).join("\n");
  const SEVENTH_RULES = EIGHTH_RULES.replace(/^BOSSES .*$/m, "BOSSES 4 | easy 2 | hard 5 | nightmare 5");
  // The same ship before any room had two doors. Runs started on it stay on it.
  const SIXTH_RULES = SEVENTH_RULES.split("\n").filter(l => !/^Second doors \|/.test(l)).join("\n");
  // The same ship before every level had a bathroom. Runs started on it stay on it.
  const FIFTH_RULES = SIXTH_RULES.split("\n").filter(l => !/^Bathroom \|/.test(l)).map(l => l.replace(/^(AREA [1-8] .*\| )(\d+)( rooms)$/, (m, a, n, b) => a + (n - 1) + b)).join("\n");
  // The same ship before Legion, the Grabbers and the rot. Runs started on it stay on it.
  const FOURTH_RULES = FIFTH_RULES.split("\n").filter(l => !/^(Legion|Grabber|Rot|Legion size|Build with) \|/.test(l)).map(l => /^BOSSES /.test(l) ? "BOSSES 4 | easy 2" : l).join("\n");
  // The same ship before hordes could turn up in areas 1 and 2. Runs started on it stay on it.
  const THIRD_RULES = FOURTH_RULES.split("\n").filter(l => !/^Early hordes \|/.test(l)).join("\n");
  // The same ship before barricades, the power restart and the combat chip. Runs started on it stay on it.
  const SECOND_RULES = THIRD_RULES.split("\n").filter(l => !/^(Barricades|Power restart|Combat chip|Soft noise|Loud noise) \|/.test(l)).join("\n");

  // The ship before it was doubled. Runs started on it still load on it, room for room.
  const FIRST_RULES = `AREA 1 Crew Habitation
Your Quarters | 1 | start
Security Office | 1
Crew Mess | 1 | big
Maintenance Landing | 1
Crew Cabins | 1-3
Locker Room | 0-1

AREA 2 Command
Bridge | 1 | big
Shipmaster's Office | 1
Communications | 1
Officers' Cabins | 1-2
Briefing Room | 0-1

AREA 3 Passenger
Main Concourse | 1 | big
Dining Hall | 1 | big
Port Cabins | 1-2
Starboard Cabins | 1-2
Rear Concourse | 1
Boarding Lounge | 1
Linen Store | 0-1

AREA 4 Medical
Treatment Ward | 1 | big
Reception | 1
Scanner Room | 1
Supply Closet | 1-2
Doctor's Office | 0-1

AREA 5 Engineering
Coolant Gallery | 1 | big
Engineering Access | 1
Power Distribution | 1
Machine Shop | 1
Citadel | 1
Reactor Control | 1
Parts Store | 0-2

AREA 6 Commercial Cargo
Main Hold | 1 | big
Loading Bay | 1 | big
Container Stacks | 1-2 | big
Cargo Access | 1
Closed Bay | 1
Cold Storage | 1
Tool Crib | 0-1

AREA 7 Restricted Military
Containment Cells | 1-2 | big
Military Checkpoint | 1
Detachment Barracks | 1
Field Laboratory | 1
Operations Room | 1

AREA 8 Hangar
Hangar Floor | 1 | big
Hangar Concourse | 1
Lifepod Bay | 1
Control Booth | 0-1
Fuel Store | 0-1
Military Launch Bay | 1 | exit

AREA 9 Outer Hull | no infected
Open Plating | 2-3 | big
Antenna Mast | 1
Radiator Fins | 1
Drifting Debris | 1-2

HALLS 36-48 m
1 - 2 | open
1 or 2 - 3 | key Passenger keycard
3 - 4 | key Medical keycard
3 - 5 | key Engineering keycard
5 - 6 | key Cargo keycard
6 - 7 | key Major's authorization
7 - 8 | key Evacuation release
6 - 9 | key Space walk suit
8 - 9 | key Space walk suit
3 - 6 | bolted from 6
3 - 8 | bolted from 8

BOSSES 2 | easy 1 | hard 3
Goliath | in Loading Bay, Main Hold or Hangar Floor
Hunter | in Main Concourse, Treatment Ward or Container Stacks
Worm Horde | in Coolant Gallery, Cold Storage or Containment Cells
Choir | in Citadel

SHIP
Infected | 26-34 | easy 20-26 | hard 32-40
Licker | 4 | easy 3 | hard 5
Screamer | 3 | easy 1 | hard 4
Tank | 1 | hard 2
Boomer | 2 | easy 1 | hard 3
Survivor | 2
Supplies | 7-9 | easy 11-14 | hard 4-6
Magazine | 4-6 | easy 6-8 | hard 3-4
Combat knife | 1 | in Your Quarters
Weapon | 3 | easy 4 | hard 2
Armor | 1 | easy 2
Utility | 2 | easy 3
Halligan | 1 | in Engineering Access
Military armory | 1 | in Detachment Barracks
Major's authorization | 1 | in Bridge
Rare find | 1 | in Dining Hall, Scanner Room, Machine Shop, Container Stacks or Cold Storage | easy 0 | hard 2
Evacuation turns | 40
Extra rooms | 4 | hard 5
Extra enemies | 3 | easy 2 | hard 5
Extra items | 4`;

  // What a Weapon, Armor or Utility line can turn out to be. The armory gets one from each of the
  // last four, and always the decompression launcher. The names match ITEM in game.js.
  const POOL = {
    weapon: ["patrol", "shotgun", "gas", "baton", "carbine", "heavy", "longrifle", "blunt", "restraint", "flash", "sword", "sledge", "rivet", "bow"],
    armor: ["vest", "riot", "mask"], utility: ["sensor", "foam", "brace", "radio", "sticks"],
    arms: ["milrifle", "support", "antiarmor", "plasma"], blast: ["breach", "frag", "claymore", "concussion"], gear: ["cryo", "sentry", "drone", "cloak"], plate: ["milarmor", "ballistic", "helmet"],
    // never two the same in one run, and nothing in the game ever says that one is missing
    rare: ["plasmapistol", "arc", "flame", "plans", "frame", "hauler", "dog"],
  };
  // What each line of Supplies turns out to be. The first one aboard is always a trauma kit.
  const MEDS = { aid: 9, trauma: 5, bandage: 4, stim: 2 };
  const METRES = 3;                   // one tile
  const NARROW = 13;                  // width of the paired areas, in tiles
  const MIN = 3, MAX_BAND = 6;        // smallest room side, tallest row of rooms
  const AREAS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const ROUTES = ["1-2", "1-3", "1-5", "2-3", "3-4", "3-5", "3-6", "3-8", "4-6", "5-6", "6-7", "6-8", "6-9", "7-8", "7-9", "8-9"];
  const key = (x, y) => x + "," + y;
  const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // ---------- seeded dice ----------
  function dice(seed) {
    let h = 1779033703 ^ seed.length;
    for (let i = 0; i < seed.length; i++) {
      h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    let a = h >>> 0;
    const roll = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const int = (lo, hi) => lo + Math.floor(roll() * (hi - lo + 1));
    const pick = list => list[int(0, list.length - 1)];
    const shuffle = list => {
      const l = list.slice();
      for (let i = l.length - 1; i > 0; i--) { const j = int(0, i); [l[i], l[j]] = [l[j], l[i]]; }
      return l;
    };
    return { roll, int, pick, shuffle };
  }

  // ---------- reading the rules ----------
  function parse(text) {
    text = String(text ?? "");
    if (!/^Command override\s*\|/m.test(text)) text = text.replace(/Command override/g, "Engineering keycard");   // rules from before the override was the Bridge's: there it was a card you found
    const areas = {}, halls = [], ship = {}, bosses = { lo: 0, hi: 0, by: {}, list: [] }, errors = [];
    // "| easy 3 | hard 5 | nightmare 7" on the end of a line gives those their own number
    const own = (parts, at) => Object.fromEntries(parts.map(p => { const m = /^(easy|hard|nightmare)\s+(\d+)(?:\s*-\s*(\d+))?$/i.exec(p); if (!m) errors.push(at + `"${p}" isn't something I can read. Try easy 3 or hard 5.`); return m && [m[1].toLowerCase(), [+m[2], +(m[3] ?? m[2])]]; }).filter(Boolean));
    const rooms = s => s.split(/\s*,\s*|\s+or\s+/i).map(n => n.trim().toLowerCase()).filter(Boolean);
    let cur = null, metres = [36, 48], inAll = 0;
    text.split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim(), at = "Line " + (i + 1) + ": ";
      let m;
      if (!line) return;
      if ((m = /^area\s+(\d+)\s*([^|]*)(?:\|\s*(.*))?$/i.exec(line))) {
        if (m[1] < 1 || m[1] > 9) { errors.push(at + "areas go from 1 to 9."); cur = null; return; }
        cur = areas[m[1]] = { id: +m[1], name: m[2].trim() || "Area " + m[1], parts: [], total: +(/(\d+)\s+rooms?/i.exec(m[3] || "") || [])[1] || 0, empty: /no infected/i.test(m[3] || "") };
        return;
      }
      if ((m = /^halls(?:\s+(\d+)\s*-\s*(\d+)\s*m?)?(?:\s*\|\s*(\d+)\s+in all)?$/i.exec(line))) {
        cur = "halls"; inAll = +(m[3] || 0);
        if (m[1]) { metres = [+m[1], +m[2]]; if (metres[0] < 12 || metres[1] > 90 || metres[1] < metres[0]) errors.push(at + "hall lengths go from 12 to 90 m, smallest first."); }
        return;
      }
      if (/^ship$/i.test(line)) { cur = "ship"; return; }
      if ((m = /^bosses\s+(\d+)\s*(?:\|(.*))?$/i.exec(line))) { cur = "bosses"; bosses.lo = bosses.hi = +m[1]; bosses.by = own((m[2] || "").split("|").map(s => s.trim()).filter(Boolean), at); return; }
      if (!cur) return errors.push(at + "put this under an AREA, HALLS, BOSSES or SHIP heading.");
      if (cur === "halls") {
        m = /^(\d)(?:\s+or\s+(\d))?\s*-\s*(\d)\s*(?:\|\s*(.*))?$/i.exec(line);
        if (!m) return errors.push(at + "write a hall as: 3 - 4 | key Medical keycard");
        const maybe = /(^|\|)\s*maybe\s*$/i.test(m[4] || ""), rule = (m[4] || "").replace(/(^|\|)\s*maybe\s*$/i, "").trim() || "open", k = /^key\s+(.+)$/i.exec(rule), b = /^bolted from (\d)$/i.exec(rule);
        if (!k && !b && !/^open$/i.test(rule)) return errors.push(at + "after the bar, write open, key and its name, or bolted from and an area.");
        const ids = [m[1], m[2]].filter(Boolean).map(a => [Math.min(a, m[3]), Math.max(a, m[3])].join("-"));
        const no = ids.find(id => !ROUTES.includes(id));
        if (no) return errors.push(at + `there's no room for a hall between ${no.replace("-", " and ")}. It can be any of ${ROUTES.join(", ")}.`);
        if (b && !ids.every(id => id.split("-").includes(b[1]))) return errors.push(at + "it can only be bolted from an area it touches.");
        halls.push({ ids, lock: k ? k[1].trim() : b ? "bolt:" + b[1] : "", maybe });
        return;
      }
      if (cur === "bosses") {
        m = /^([^|]+)\|\s*in\s+(.+)$/i.exec(line);
        const kind = m && { goliath: "goliath", hunter: "hunter", "worm horde": "worms", choir: "choir", legion: "legion" }[m[1].trim().toLowerCase()];
        if (!kind) return errors.push(at + "write a boss as: Goliath | in Loading Bay or Main Hold");
        bosses.list.push({ kind, rooms: rooms(m[2]) });
        return;
      }
      const [name, range = "", flag = "", ...more] = line.split("|").map(s => s.trim()), n = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(range);
      if (!name || !n) return errors.push(at + "write it as: Name | 1-3");
      const lo = +n[1], hi = n[2] === undefined ? lo : +n[2];
      if (hi < lo) return errors.push(at + "the second number is smaller than the first.");
      if (cur === "ship") {
        const where = (/^in\s+(.+)$/i.exec(flag) || [])[1] || "";
        ship[name.toLowerCase()] = { lo, hi, where, by: own((where ? more : [flag, ...more]).filter(Boolean), at) };
      }
      else cur.parts.push({ name, lo, hi, flag: flag.toLowerCase() });
    });
    for (const a of AREAS) if (!areas[a]?.parts.length) errors.push("Area " + a + " has no parts.");
    const all = Object.values(areas).flatMap(a => a.parts.map(p => ({ ...p, area: a.id })));
    const starts = all.filter(p => p.flag === "start");
    if (starts.length !== 1 || starts[0].area > 2 || starts[0].lo !== 1 || starts[0].hi !== 1)
      errors.push("Exactly one part in area 1 or 2 needs to be marked: | 1 | start");
    if (!all.some(p => p.flag === "exit" && p.lo > 0)) errors.push("At least one part needs to be marked: | 1 | exit");
    if (!errors.length) {
      const keys = new Set(halls.map(h => h.lock).filter(l => l && !l.startsWith("bolt:")));
      // whichever way an "or" is rolled, every area has to be reachable
      for (const pick of [0, 1]) {
        const on = halls.filter(h => !h.maybe).flatMap(h => [{ id: h.ids[Math.min(pick, h.ids.length - 1)], lock: h.lock }]), got = reach(on, starts[0].area, keys);
        const lost = AREAS.filter(a => !got.has(a));
        if (lost.length) { errors.push(`No hall leads to area ${lost.join(", ")}.`); break; }
      }
    }
    for (const A of Object.values(areas)) if (A.total) {
      const [lo, hi] = [0, 1].map(i => A.parts.reduce((n, p) => n + limits(p, 1)[i], 0));
      if (A.total < lo || A.total > hi) errors.push(`Area ${A.id} is meant to have ${A.total} rooms, and its parts make ${lo === hi ? lo : lo + " to " + hi}.`);
    }
    if (inAll && !errors.length) {
      const sure = halls.filter(h => !h.maybe), lo = sure.reduce((n, h) => n + h.ids.length, 0), hi = halls.length;
      if (inAll < lo || inAll > hi) errors.push(`There can be ${lo === hi ? lo : lo + " to " + hi} long halls with this list, not ${inAll}.`);
    }
    // Rules from before the ship was doubled count infected one by one, and give Nightmare double of everything.
    return { areas, halls, metres, inAll, ship, bosses, errors, first: !ship.horde };
  }
  // which areas can be walked to with these keys
  function reach(halls, from, keys) {
    const got = new Set([from]);
    for (let grew = true; grew;) {
      grew = false;
      for (const h of halls) {
        const [a, b] = h.id.split("-").map(Number);
        for (const [p, q] of [[a, b], [b, a]])
          if (got.has(p) && !got.has(q) && (!h.lock || (h.lock.startsWith("bolt:") ? +h.lock.slice(5) === p : keys.has(h.lock)))) { got.add(q); grew = true; }
      }
    }
    return got;
  }

  // Under the first rules Nightmare doubles every count, except the parts there is only ever one of.
  function limits(part, mult) {
    const m = /^(start|exit|once)$/.test(part.flag) ? 1 : mult;
    return [part.lo * m, part.hi * m];
  }

  // ---------- one area: halls, with rooms hung off them ----------
  const rowsOfRooms = (count, w) => Math.max(2, Math.ceil(count / (w / 4.6)));

  function splitHeight(d, total, bands) {
    let left = total - (bands - 1) - bands * MIN;
    if (left < 0 || left > bands * (MAX_BAND - MIN)) return null;
    const hs = Array(bands).fill(MIN);
    while (left > 0) { const i = d.int(0, bands - 1); if (hs[i] < MAX_BAND) { hs[i]++; left--; } }
    return hs;
  }
  const fits = (xs, x0, w) => {
    const s = [...xs].sort((a, b) => a - b), ends = [x0 - 1, ...s, x0 + w];
    return ends.every((x, i) => {
      const gap = x - ends[i - 1];
      return !i || gap > MIN || (gap === 1 && (i === 1 || i === ends.length - 1));   // a hall may hug the edge
    });
  };

  function layout(d, box, count, heights, top, bottom) {
    const { x0, y0, w } = box, halls = [], rooms = [], rows = [], bands = heights.length;
    let y = y0;
    for (let b = 0; b < bands; b++) {
      const h = heights[b];
      let cross = b === 0 ? top : b === bands - 1 ? bottom : null;
      if (!cross) {
        const want = 1 + (d.roll() < (w > NARROW ? 0.7 : 0.45) ? 1 : 0);
        cross = [];
        for (let t = 0; t < 60 && cross.length < want; t++) { const x = d.int(x0, x0 + w - 1); if (fits([...cross, x], x0, w)) cross.push(x); }
      }
      if (!fits(cross, x0, w)) return null;
      for (const x of cross) for (let i = 0; i < h; i++) halls.push([x, y + i]);
      const cuts = [x0 - 1, ...[...cross].sort((a, b) => a - b), x0 + w];
      for (let i = 1; i < cuts.length; i++) {
        const rw = cuts[i] - cuts[i - 1] - 1;
        if (rw >= MIN) rooms.push({ x: cuts[i - 1] + 1, y, w: rw, h, mid: b > 0 && b < bands - 1 });
      }
      y += h;
      if (b < bands - 1) { rows.push(y); for (let x = x0; x < x0 + w; x++) halls.push([x, y]); y++; }
    }
    while (rooms.length > count) rooms.splice(d.int(0, rooms.length - 1), 1);   // left as sealed hull
    while (rooms.length < count) {
      const can = rooms.filter(r => r.w >= MIN * 2 || (r.mid && r.h >= MIN * 2));
      if (!can.length) return null;
      const r = d.roll() < 0.65 ? can.reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a)) : d.pick(can);
      rooms.splice(rooms.indexOf(r), 1);
      if (r.w >= MIN * 2 && !(r.mid && r.h >= MIN * 2 && d.roll() < 0.5)) {
        const c = d.int(MIN, r.w - MIN);
        rooms.push({ ...r, w: c }, { ...r, x: r.x + c, w: r.w - c });
      } else {
        const c = d.int(MIN, r.h - MIN);
        rooms.push({ ...r, h: c, mid: false }, { ...r, y: r.y + c, h: r.h - c, mid: false });
      }
    }
    return { halls, rooms, rows };
  }

  function pair(d, a, b, link) {       // two areas side by side, same height
    const big = Math.max(rowsOfRooms(a, NARROW), rowsOfRooms(b, NARROW)), total = big * MIN + (big - 1) + d.int(Math.ceil(big / 3), big);
    const own = n => { for (let r = rowsOfRooms(n, NARROW); r <= big; r++) { const h = splitHeight(d, total, r); if (h) return h; } return null; };
    const rows = hs => { let y = -1; return hs.slice(0, -1).map(h => (y += h + 1)); };
    for (let t = 0; t < 80; t++) {
      const l = own(a), r = own(b);
      if (!l || !r) return null;
      const shared = rows(l).filter(y => rows(r).includes(y));
      if (!link || shared.length) return { total, l, r, y: link ? d.pick(shared) : null };
    }
    return null;
  }
  function single(d, n, w) {           // one wide area
    const r = rowsOfRooms(n, w), hs = splitHeight(d, r * MIN + (r - 1) + d.int(1, r * 2), r);
    return hs && { hs, total: hs.reduce((s, h) => s + h, 0) + r - 1 };
  }

  // ---------- the whole ship ----------
  function generate(seed, difficulty, rulesText) {
    const rules = parse(rulesText || DEFAULT_RULES);
    if (rules.errors.length) return { errors: rules.errors };
    const mult = rules.first && difficulty === "nightmare" ? 2 : 1, d = dice(seed + "/" + difficulty), need = {};
    for (const a of AREAS) {
      need[a] = [];
      for (const p of rules.areas[a].parts) { const [lo, hi] = limits(p, mult); for (let n = d.int(lo, hi); n > 0; n--) need[a].push(p); }
      for (const all = rules.areas[a].total; all && need[a].length !== all;) {   // exactly that many rooms, and the seed settles which
        const more = need[a].length < all, p = d.pick(rules.areas[a].parts.filter(p => { const n = need[a].filter(q => q === p).length, [lo, hi] = limits(p, mult); return more ? n < hi : n > lo; }));
        if (more) need[a].push(p); else need[a].splice(need[a].indexOf(p), 1);
      }
      if (!need[a].length) need[a].push({ name: "Empty Hold", lo: 0, hi: 0, flag: "" });
    }
    // "1 or 2 - 3": the seed picks the first, the second or both
    const links = rules.halls.filter(h => !h.maybe).flatMap(h => {
      const on = h.ids.length > 1 ? d.pick([[h.ids[0]], [h.ids[1]], h.ids]) : h.ids;
      return on.map(id => ({ id, lock: h.lock }));
    });
    // then the halls marked maybe, until there are as many as there should be
    const spare = rules.halls.filter(h => h.maybe);
    if (spare.length) for (const h of d.shuffle(spare)) if (!rules.inAll ? d.roll() < .5 : links.length < rules.inAll) links.push({ id: d.pick(h.ids), lock: h.lock });
    for (let tries = 0; tries < 500; tries++) {
      const ship = build(d, rules, need, links, mult, difficulty);
      if (ship) return stock(Object.assign(ship, { seed, difficulty, rules, mult, links, errors: [] }));
    }
    return { errors: ["These parts lists ask for more rooms than the areas can hold. Lower some of the numbers."] };
  }

  // The medical kits and the rare finds. They have dice of their own, so changing them never changes the map.
  function stock(ship) { barricade(ship); spoil(ship); return fill(ship); }
  // The rot: rooms, and stretches of hall, that the parasites have started to change. A third of it is in the halls.
  // growth says what's growing there, by its place in Game's ROT list. spikes and worms are there or they aren't. Worms never
  // start out in a room with somebody alive in it, because there wouldn't be anybody alive in it.
  const GROWTHS = 5;
  function spoil(ship) {
    const n = ship.rules.ship.rot, d = dice([ship.seed, ship.difficulty, "rot"].join("/")); if (!n) return;
    const total = d.int(...(n.by[ship.difficulty] || [n.lo, n.hi])), dead = a => ship.rules.areas[a].empty, start = ship.rooms[ship.start].door, used = new Set();
    const grow = (at, safe) => ship.rot.push({ id: ship.rot.length, ...at, growth: d.int(0, GROWTHS - 1), spikes: d.roll() < .6, worms: d.roll() < .45 && !safe });
    ship.rot = [];
    const floor = d.shuffle(Object.values(ship.tiles).filter(t => !t.lock && !(t.hall ? t.hall.split("-").some(dead) : dead(t.area)) && Math.abs(t.x - start.hx) + Math.abs(t.y - start.hy) > 3));
    for (let i = Math.round(total / 3); i > 0 && floor.length;) {
      const t = floor.pop(), run = [t], want = d.int(4, 7), near = o => NEXT.map(([dx, dy]) => ship.tiles[key(o.x + dx, o.y + dy)]).filter(o => o && !o.lock);
      if (used.has(key(t.x, t.y))) continue;
      for (let k = 0; k < run.length && run.length < want; k++) for (const o of near(run[k])) if (run.length < want && o.area === t.area && o.hall === t.hall && !run.includes(o) && !used.has(key(o.x, o.y)) && Math.abs(o.x - start.hx) + Math.abs(o.y - start.hy) > 3) run.push(o);
      if (run.length < 3) continue;
      run.forEach(o => { used.add(key(o.x, o.y)); near(o).forEach(p => used.add(key(p.x, p.y))); });   // two stretches never run together
      grow({ room: null, tiles: run.map(o => key(o.x, o.y)) }); i--;
    }
    const rooms = d.shuffle(ship.rooms.filter(r => !["start", "exit"].includes(r.flag) && !r.boss && r.id !== ship.major && r.name !== "Citadel" && !dead(r.area)));
    while (ship.rot.length < total && rooms.length) { const r = rooms.pop(); grow({ room: r.id }, r.survivor); }
  }
  // Doors somebody blocked from the inside. Any room can have one, as long as nothing's loose in it that would have come out.
  function barricade(ship) {
    const b = ship.rules.ship.barricades, d = dice([ship.seed, ship.difficulty, "barricades"].join("/"));
    if (b) d.shuffle(ship.rooms.filter(r => !["start", "exit"].includes(r.flag) && !r.boss && !r.foes.length && r.id !== ship.major && r.name !== "Citadel" && !ship.rules.areas[r.area].empty))
      .sort((p, q) => !!p.doors - !!q.doors)   // a room with two doors only when the others run out, and then both are blocked
      .slice(0, d.int(...(b.by[ship.difficulty] || [b.lo, b.hi]))).forEach(r => { r.shut = true; });
  }
  function fill(ship) {
    const d = dice([ship.seed, ship.difficulty, "stock"].join("/")), bag = Object.entries(MEDS).flatMap(([k, n]) => Array(n).fill(k)), w = ship.rules.ship["rare find"];
    let first = true;
    for (const r of d.shuffle(ship.rooms)) r.loot = r.loot.map(l => { if (l !== "supplies") return l; const k = first ? "trauma" : d.pick(bag); first = false; return "med:" + k; });
    if (!w) return ship;
    const names = w.where.toLowerCase().split(/\s*,\s*|\s+or\s+/), n = d.int(...(w.by[ship.difficulty] || [w.lo, w.hi]).map(x => x * ship.mult)), left = d.shuffle(ship.rules.ship["combat chip"] ? [...POOL.rare, "chip"] : POOL.rare);
    for (const r of d.shuffle(ship.rooms.filter(r => names.includes(r.name.toLowerCase()))).slice(0, n)) {
      const i = left.findIndex(id => id !== "frame" || ![1, 2, 4].includes(r.area));   // the work frame is too big for those
      if (i >= 0) r.rare = left.splice(i, 1)[0];
    }
    return ship;
  }

  // Where everything sits, fore to aft. The numbers are the areas:
  //      1 --- 2
  //      |     |
  //      +- 3 -+----+     3 to 8 runs down the starboard side
  //      5  |  4    |     1 to 5 runs down the port side
  //      |  |  |    |
  //  +-- 6 -+--+    |     6 to 9 runs down the port side, farther aft
  //  |   7 --- 8 ---+     6 to 8 drops to starboard
  //  |   |     |
  //  +---- 9 --+          7 to 9 drops to port
  function build(d, rules, need, links, mult, difficulty) {
    const on = id => links.some(l => l.id === id);
    const len = () => Math.round(d.int(...rules.metres) / METRES);
    const gap = len() | 1, W = NARROW * 2 + gap, wide = W - 6, right = NARROW + gap;
    const left = () => d.pick([3, 6, 7, 8, 9]), starboard = () => W - 1 - left();
    const x = { "1-3": left(), "2-3": starboard(), "3-5": left(), "3-4": starboard(), "3-6": d.int(15, W - 16), "5-6": left(), "6-7": left(), "8-9": starboard() };
    if (on("4-6")) x["4-6"] = starboard();
    if (on("6-8")) x["6-8"] = starboard();
    if (on("7-9")) x["7-9"] = left();
    const stubs = (...ids) => ids.filter(on).map(id => x[id]);
    const A = pair(d, need[1].length, need[2].length, on("1-2")), C = pair(d, need[5].length, need[4].length, false), E = pair(d, need[7].length, need[8].length, on("7-8"));
    const B = single(d, need[3].length, wide), D = single(d, need[6].length, wide), F = single(d, need[9].length, wide);
    if (!A || !B || !C || !D || !E || !F) return null;
    const y = {}; let at = 0;
    for (const [n, part] of [["A", A], ["B", B], ["C", C], ["D", D], ["E", E], ["F", F]]) { y[n] = at; at += part.total + len(); }
    const box = {
      1: { x0: 0, y0: y.A, w: NARROW, h: A.total }, 2: { x0: right, y0: y.A, w: NARROW, h: A.total }, 3: { x0: 3, y0: y.B, w: wide, h: B.total },
      5: { x0: 0, y0: y.C, w: NARROW, h: C.total }, 4: { x0: right, y0: y.C, w: NARROW, h: C.total }, 6: { x0: 3, y0: y.D, w: wide, h: D.total },
      7: { x0: 0, y0: y.E, w: NARROW, h: E.total }, 8: { x0: right, y0: y.E, w: NARROW, h: E.total }, 9: { x0: 3, y0: y.F, w: wide, h: F.total },
    };
    const make = (a, hs, top, bottom) => layout(d, box[a], need[a].length, hs, top, bottom);
    const plan = {
      1: make(1, A.l, [], stubs("1-3")), 2: make(2, A.r, [], stubs("2-3")),
      3: make(3, B.hs, stubs("1-3", "2-3"), stubs("3-5", "3-6", "3-4")),
      5: make(5, C.l, stubs("3-5"), stubs("5-6")), 4: make(4, C.r, stubs("3-4"), stubs("4-6")),
      6: make(6, D.hs, stubs("5-6", "3-6", "4-6"), stubs("6-7", "6-8")),
      7: make(7, E.l, stubs("6-7"), stubs("7-9")), 8: make(8, E.r, stubs("6-8"), stubs("8-9")),
      9: make(9, F.hs, stubs("8-9", "7-9"), []),
    };
    if (Object.values(plan).some(p => !p)) return null;

    // floor
    const tiles = {}, doors = [], halls = {};
    for (const a of AREAS) plan[a].halls.forEach(([px, py]) => { tiles[key(px, py)] = { x: px, y: py, area: a }; });
    const line = (x0, y0, x1, y1) => { const out = [], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) out.push([x0 + Math.sign(x1 - x0) * i, y0 + Math.sign(y1 - y0) * i]); return out; };
    const foot = a => box[a].y0 + box[a].h, row = a => d.pick(plan[a].rows);
    const drop = (id, a, b) => line(x[id], foot(a), x[id], box[b].y0 - 1);
    const way = {
      "1-2": () => line(NARROW, y.A + A.y, right - 1, y.A + A.y), "7-8": () => line(NARROW, y.E + E.y, right - 1, y.E + E.y),
      "1-3": () => drop("1-3", 1, 3), "2-3": () => drop("2-3", 2, 3), "3-5": () => drop("3-5", 3, 5), "3-4": () => drop("3-4", 3, 4), "3-6": () => drop("3-6", 3, 6),
      "5-6": () => drop("5-6", 5, 6), "6-7": () => drop("6-7", 6, 7), "8-9": () => drop("8-9", 8, 9),
      "4-6": () => drop("4-6", 4, 6), "6-8": () => drop("6-8", 6, 8), "7-9": () => drop("7-9", 7, 9),
      "1-5": () => { const p = row(1), q = row(5); return [...line(-1, p, -3, p), ...line(-3, p + 1, -3, q), ...line(-2, q, -1, q)]; },
      "3-8": () => { const p = row(3), q = row(8), lane = W + 2; return [...line(W - 3, p, lane, p), ...line(lane, p + 1, lane, q), ...line(lane - 1, q, W, q)]; },
      "6-9": () => { const p = row(6), q = row(9); return [...line(2, p, -3, p), ...line(-3, p + 1, -3, q), ...line(-2, q, 2, q)]; },
    };
    for (const l of links) {
      const run = way[l.id](), [a, b] = l.id.split("-").map(Number);
      halls[l.id] = { a, b, length: run.length * METRES };
      run.forEach(([px, py], i) => { tiles[key(px, py)] = { x: px, y: py, area: 0, hall: l.id, i }; });
      if (!l.lock) continue;
      // The lock is on the far door, so you can walk the hall and see what you can't open.
      // A bolt sits at the area it opens from, and an airlock at the ship's end.
      const far = l.lock.startsWith("bolt:") ? +l.lock.slice(5) === b : b !== 9, [px, py] = run[far ? run.length - 1 : 0];
      tiles[key(px, py)].lock = l.lock;
      doors.push({ x: px, y: py, hall: l.id, lock: l.lock, to: far ? b : l.lock.startsWith("bolt:") ? a : b });
    }

    // rooms
    const rooms = [];
    for (const a of AREAS) {
      const rank = p => p.flag === "big" ? 0 : p.flag === "small" ? 2 : 1, parts = d.shuffle(need[a]).sort((p, q) => rank(p) - rank(q));
      const spots = d.shuffle(plan[a].rooms).sort((p, q) => (parts[0].flag === "big" ? q.w * q.h - p.w * p.h : 0));
      const few = parts.filter(p => p.flag === "small").length;   // the least space there is goes to these
      if (few) spots.push(...[...spots].sort((p, q) => p.w * p.h - q.w * q.h).slice(0, few).map(r => spots.splice(spots.indexOf(r), 1)[0]));
      spots.forEach((s, i) => {
        const ways = [];
        for (let px = s.x; px < s.x + s.w; px++) ways.push([px, s.y, px, s.y - 1], [px, s.y + s.h - 1, px, s.y + s.h]);
        for (let py = s.y; py < s.y + s.h; py++) ways.push([s.x, py, s.x - 1, py], [s.x + s.w - 1, py, s.x + s.w, py]);
        const v = d.pick(ways.filter(w => tiles[key(w[2], w[3])]?.area === a));
        rooms.push({ id: rooms.length, area: a, name: parts[i].name, flag: parts[i].flag, x: s.x, y: s.y, w: s.w, h: s.h,
          door: v && { rx: v[0], ry: v[1], hx: v[2], hy: v[3] }, foes: [], boss: null, survivor: false, loot: [] });
      });
    }
    if (rooms.some(r => !r.door)) return null;
    // Rooms with a second way in, the big ones first. Both doors open onto halls of the same area, so no lock is ever
    // walked around, and they're on different sides or well apart. door is the first one, and doors is both.
    const two = rules.ship["second doors"];
    if (two) {
      const alone = rooms.filter(r => ["start", "exit"].includes(r.flag) || r.name === "Citadel" || r.name.toLowerCase() === rules.ship["major's authorization"]?.where.toLowerCase() || rules.areas[r.area].empty);
      let n = d.int(...(two.by[difficulty] || [two.lo, two.hi]));
      for (const r of d.shuffle(rooms.filter(r => !alone.includes(r))).sort((p, q) => (q.flag === "big") - (p.flag === "big"))) {
        if (!n) break;
        const o = r.door, ways = [], add = (rx, ry, hx, hy) => { const far = Math.abs(hx - o.hx) + Math.abs(hy - o.hy), same = hx - rx === o.hx - o.rx && hy - ry === o.hy - o.ry; if (tiles[key(hx, hy)]?.area === r.area && far >= (same ? 5 : 4)) ways.push({ rx, ry, hx, hy, far, same }); };
        for (let px = r.x; px < r.x + r.w; px++) { add(px, r.y, px, r.y - 1); add(px, r.y + r.h - 1, px, r.y + r.h); }
        for (let py = r.y; py < r.y + r.h; py++) { add(r.x, py, r.x - 1, py); add(r.x + r.w - 1, py, r.x + r.w, py); }
        const other = ways.filter(w => !w.same), list = (other.length ? other : ways).sort((p, q) => q.far - p.far); if (!list.length) continue;
        const { rx, ry, hx, hy } = d.pick(list.slice(0, Math.ceil(list.length / 2))); r.doors = [o, { rx, ry, hx, hy }]; n--;
      }
      if (n) return null;
    }

    // Bosses first, one to a room. A key never ends up behind one.
    const many = o => o ? d.int(...(o.by?.[difficulty] || [o.lo, o.hi]).map(n => n * mult)) : 0;
    let due = many(rules.bosses);
    for (const b of d.shuffle(rules.bosses.list)) {
      const can = rooms.filter(r => !r.boss && !["start", "exit"].includes(r.flag) && b.rooms.includes(r.name.toLowerCase()));
      if (due > 0 && can.length) { d.pick(can).boss = b.kind; due--; }
    }

    // Keys. Each one goes in an earlier area than the one it opens, somewhere you can get to
    // without it, so no key can end up behind its own door. One key to a room. The nearer areas are likelier.
    const start = rooms.find(r => r.flag === "start"), free = rooms.filter(r => r !== start && r.flag !== "exit" && r.boss !== "choir"), placed = {};
    // A key the SHIP list puts "in" a room goes there, as long as you can get to it. That's how the Major gets the Bridge.
    const pinned = name => { const w = rules.ship[name.toLowerCase()]?.where.toLowerCase(); return w ? rooms.find(r => r !== start && r.name.toLowerCase() === w) : null; };
    const names = d.shuffle([...new Set(links.map(l => l.lock).filter(l => l && !l.startsWith("bolt:")))]).sort((a, b) => !!pinned(b) - !!pinned(a));
    names.forEach((name, i) => {
      const have = new Set(names.slice(i + 1));
      let got;
      for (let grew = true; grew;) {
        grew = false; got = reach(links, start.area, have);
        for (const k in placed) if (!have.has(k) && got.has(placed[k].area)) { have.add(k); grew = true; }
      }
      const own = pinned(name);
      if (own && got.has(own.area)) return void (placed[name] = own).loot.push("key:" + name);
      const opens = Math.min(...links.filter(l => l.lock === name).map(l => +l.id.split("-")[1]));   // the area it lets you into
      const open = free.filter(r => got.has(r.area) && !r.boss), spare = open.filter(r => !r.loot.length), can = spare.length ? spare : open, early = can.filter(r => r.area < opens);
      const pool = (early.length ? early : can).flatMap(r => Array(r.area * r.area).fill(r));
      if (pool.length) (placed[name] = d.pick(pool)).loot.push("key:" + name);
    });
    if (Object.keys(placed).length < names.length) return null;

    // Everything else aboard.
    const roll = name => many(rules.ship[name]), hordes = [], whole = Object.values(tiles);
    const spotFor = (name, list) => { const w = rules.ship[name]?.where.toLowerCase(), own = w ? rooms.filter(r => r.name.toLowerCase() === w) : []; return d.pick(own.length ? own : list); };
    const major = pinned("Major's authorization")?.loot.includes("key:Major's authorization") ? pinned("Major's authorization").id : null;
    const alive = free.filter(r => !rules.areas[r.area].empty && r.id !== major && !r.boss);   // the Major has the Bridge barricaded
    const calm = a => a < 3;             // areas 1 and 2 never get a Tank
    // Hordes there go by the "Early hordes" line: 0 none, 1 behind doors and out of earshot of where you wake up, 2 anywhere
    // a horde can wait, except Crew's own halls. They come out of the same count, so the ship never holds more of them.
    const soon = rules.ship["early hordes"], early = soon ? (soon.by[difficulty] || [soon.lo])[0] : 0;
    const tooSoon = r => calm(r.area) && (!early || (early < 2 && Math.abs(r.door.hx - start.door.hx) + Math.abs(r.door.hy - start.door.hy) <= 7));
    if (rules.first) scatter(); else if (!stow()) return null;
    // what the writer may add during the run, and nothing beyond it
    const pool = { rooms: roll("extra rooms"), enemies: roll("extra enemies"), items: roll("extra items") };
    return { tiles, rooms, doors, halls, hordes, pool, start: start.id, major, evac: (rules.ship["evacuation turns"]?.lo ?? 40) * mult, keys: names,
      areas: Object.fromEntries(AREAS.map(a => [a, { id: a, name: rules.areas[a].name, x: box[a].x0, y: box[a].y0, w: box[a].w, h: box[a].h }])),
      box: { x0: -3, y0: 0, x1: W + 3, y1: y.F + F.total } };

    // The first rules: infected counted one by one, and loot wherever it lands.
    function scatter() {
      d.shuffle(alive).slice(0, roll("survivor")).forEach(r => { r.survivor = true; });
      for (let n = roll("supplies"); n > 0; n--) spotFor("supplies", free).loot.push("supplies");
      for (let n = roll("magazine"); n > 0; n--) spotFor("magazine", free).loot.push("magazine");
      const issue = (pool, n, put) => d.shuffle(POOL[pool]).slice(0, n).forEach(id => put().loot.push("item:" + id));   // never the same one twice
      for (const pool of ["weapon", "armor", "utility"]) issue(pool, roll(pool), () => spotFor(pool, free));
      if (rules.ship.halligan) spotFor("halligan", free).loot.push("item:halligan");
      if (rules.ship["military armory"]) { const at = spotFor("military armory", free); at.loot.push("item:decomp"); for (const pool of ["arms", "blast", "gear", "plate"]) issue(pool, mult, () => at); }
      if (rules.ship["combat knife"]) spotFor("combat knife", free).loot.push("item:knife");
      // Areas 1 and 2 never get a Tank or a horde, only strays. One of a kind to a room.
      const inside = whole.filter(t => t.area && !rules.areas[t.area].empty), used = new Set(["1-2"]);
      const put = (t, n) => { const h = hordes.find(o => o.x === t.x && o.y === t.y); if (h) h.n += n; else hordes.push({ x: t.x, y: t.y, n }); };
      const lodge = (kind, n = 1) => {
        const can = alive.filter(r => !r.foes.some(f => f.kind === kind) && !(calm(r.area) && (kind === "tank" || n > 1)));
        if (can.length) d.pick(can).foes.push({ kind, n });
      };
      const long = () => {               // at most one group waiting in each long hall, somewhere in its dark middle
        const id = d.shuffle(Object.keys(halls).filter(h => !used.has(h) && !h.split("-").some(a => rules.areas[a].empty)))[0];
        if (!id) return null;
        used.add(id);
        const run = whole.filter(t => t.hall === id && !t.lock);
        return run[Math.floor(run.length * (.35 + d.roll() * .3))];
      };
      for (let n = roll("infected"); n > 0;) {
        let g = Math.min(n, d.int(1, 4)); const r = d.roll(), dark = r < .16 && long();
        if (dark) put(dark, g);
        else if (r < .5) { const t = d.pick(inside); if (calm(t.area)) { if (hordes.some(o => o.x === t.x && o.y === t.y)) continue; g = 1; } put(t, g); }
        else lodge("horde", g);
        n -= g;
      }
      for (const kind of ["licker", "screamer", "tank", "boomer"]) for (let n = roll(kind); n > 0; n--) lodge(kind);
    }

    // Exact counts, placed the way the original's table does it: one person or one item to a room, one enemy
    // to a room or two in a big one, never two of a kind together, and nothing in a boss's room.
    function stow() {
      const inside = alive.filter(r => r.name !== "Citadel"), shut = rooms.find(r => r.name === "Citadel" && !r.boss), n = roll("survivor"), ill = roll("carrier"), people = [];
      for (let i = 0; i < n; i++) people.push(i < ill ? 1 : 0);
      const house = (r, who) => { r.survivor = true; r.people = d.shuffle(who); };
      if (shut && n > 1 && ill && ill < n) house(shut, [people.shift(), people.pop()]);   // without the Choir, two of them got into the Citadel, and one is a carrier
      const homes = d.shuffle(inside.filter(r => !r.loot.length));
      if (homes.length < people.length) return false;
      for (const p of d.shuffle(people)) house(homes.pop(), [p]);
      // the fixed things first, then one to a room until the rooms run out
      if (rules.ship.halligan) spotFor("halligan", free).loot.push("item:halligan");
      const spread = !!rules.ship["military spread"], military = [];   // with the ninth rules the armory keeps its launcher, and the rest of the military gear is anywhere aboard
      if (rules.ship["military armory"]) { const at = spotFor("military armory", free); for (const id of ["decomp", ...["arms", "blast", "gear", "plate"].map(p => d.pick(POOL[p]))]) if (spread && id !== "decomp") military.push(id); else at.loot.push("item:" + id); }
      if (rules.ship["combat knife"]) spotFor("combat knife", free).loot.push("item:knife");
      const bare = d.shuffle(free.filter(r => !r.loot.length && !r.survivor && r !== shut && r.id !== major)), next = name => rules.ship[name]?.where ? spotFor(name, free) : bare.length ? bare.pop() : d.pick(free);
      for (const what of ["supplies", "magazine"]) for (let i = roll(what); i > 0; i--) next(what).loot.push(what);
      for (const pool of ["weapon", "armor", "utility"]) d.shuffle(POOL[pool]).slice(0, roll(pool)).forEach(id => next(pool).loot.push("item:" + id));
      for (const id of military) (bare.length ? bare.pop() : d.pick(free)).loot.push("item:" + id);
      const lodge = (kind, n = 1) => {
        // a Grabber keeps a room to itself, with nobody alive in it, and never right by where you wake up
        const lair = r => !r.foes.length && !r.people && !r.doors && Math.abs(r.door.hx - start.door.hx) + Math.abs(r.door.hy - start.door.hy) > 4;
        const can = kind === "grabber" ? inside.filter(lair) : inside.filter(r => !r.foes.some(f => f.kind === "grabber") && r.foes.length < (r.flag === "big" ? 2 : 1) && !r.foes.some(f => f.kind === kind) && !(kind === "tank" ? calm(r.area) : kind === "horde" && tooSoon(r)));
        if (can.length) d.pick(can).foes.push({ kind, n });
        return can.length > 0;
      };
      // a horde waits in a long hall, in one of an area's own halls, or in a room
      const long = d.shuffle(Object.keys(halls).filter(id => !id.split("-").some(a => (early < 2 && calm(+a)) || rules.areas[a].empty))), floor = d.shuffle(whole.filter(t => t.area && (early < 2 ? !calm(t.area) : t.area > 1) && !rules.areas[t.area].empty));
      const wait = (t, n) => hordes.push({ x: t.x, y: t.y, n });
      for (let i = roll("horde"); i > 0; i--) {
        const n = d.int(2, 4), r = d.roll();
        if (r < .16 && long.length) { const id = long.pop(), run = whole.filter(t => t.hall === id && !t.lock); wait(run[Math.floor(run.length * (.35 + d.roll() * .3))], n); }
        else if (r < .5 || !lodge("horde", n)) wait(floor.pop(), n);
      }
      for (const kind of ["tank", "licker", "boomer", "screamer", "grabber"]) for (let i = roll(kind); i > 0; i--) if (!lodge(kind)) return false;
      return true;
    }
  }

  // ---------- what's aboard, counted ----------
  function tally(ship) {
    const loot = ship.rooms.flatMap(r => r.loot), foes = ship.rooms.flatMap(r => r.foes), of = p => loot.filter(l => POOL[p].includes(l.slice(5))).length, people = ship.rooms.flatMap(r => r.people || []);
    const n = { horde: ship.hordes.length + foes.filter(f => f.kind === "horde").length, survivor: people.length, carrier: people.filter(Boolean).length, magazine: loot.filter(l => l === "magazine").length, supplies: loot.filter(l => l.startsWith("med:")).length, "rare find": ship.rooms.filter(r => r.rare).length, barricades: ship.rooms.filter(r => r.shut).length, rot: (ship.rot || []).length };
    for (const k of ["licker", "screamer", "tank", "boomer", "grabber"]) n[k] = foes.filter(f => f.kind === k).length;
    for (const p of ["weapon", "armor", "utility"]) n[p] = of(p);
    n["second doors"] = ship.rooms.filter(r => r.doors).length;
    return { ...n, bosses: ship.rooms.filter(r => r.boss).length, halls: Object.keys(ship.halls).length, rooms: ship.rooms.filter(r => !ship.rules.areas[r.area].empty).length };
  }

  // ---------- plays the ship from the start and reports anything wrong ----------
  function check(ship) {
    const bad = [], keys = new Set(), bolts = new Set(), got = new Set([ship.start]), seen = new Set(), atDoor = {};
    ship.rooms.forEach(r => { (atDoor[key(r.door.hx, r.door.hy)] ||= []).push(r); });
    const take = r => r.loot.forEach(l => l.startsWith("key:") && keys.add(l.slice(4)));
    take(ship.rooms[ship.start]);
    for (let grew = true; grew;) {
      grew = false;
      const s = ship.rooms[ship.start].door, q = [[s.hx, s.hy]];
      seen.clear(); seen.add(key(s.hx, s.hy));
      while (q.length) {
        const [x, y] = q.pop(), here = ship.tiles[key(x, y)];
        for (const r of atDoor[key(x, y)] || []) if (!got.has(r.id)) { got.add(r.id); grew = true; take(r); }
        for (const [dx, dy] of NEXT) {
          const k = key(x + dx, y + dy), t = ship.tiles[k];
          if (!t || seen.has(k)) continue;
          if (t.lock?.startsWith("bolt:") && here.area === +t.lock.slice(5) && !bolts.has(k)) { bolts.add(k); grew = true; }
          if (!t.lock || keys.has(t.lock) || bolts.has(k)) { seen.add(k); q.push([x + dx, y + dy]); }
        }
      }
    }
    ship.rooms.forEach(r => { if (!got.has(r.id)) bad.push(r.name + " in area " + r.area + " can't be reached"); });
    const used = new Set(Object.keys(ship.tiles));
    ship.rooms.forEach(r => { for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) { if (used.has(key(x, y))) bad.push(r.name + " overlaps something"); used.add(key(x, y)); } });
    for (const a of AREAS) for (const p of ship.rules.areas[a].parts) {
      const same = ship.rules.areas[a].parts.filter(q => q.name === p.name), sum = i => same.reduce((s, q) => s + limits(q, ship.mult)[i], 0);
      const n = ship.rooms.filter(r => r.area === a && r.name === p.name).length;
      if (n < sum(0) || n > sum(1)) bad.push("Area " + a + " rolled " + n + " of " + p.name);
    }
    if (!ship.rules.first) {             // every count is exact, so say so when one isn't
      const n = tally(ship), R = ship.rules, own = o => o.by[ship.difficulty] || [o.lo, o.hi], off = (name, [lo, hi]) => { if (n[name] < lo || n[name] > hi) bad.push(`${n[name]} of ${name} aboard, and the rules say ${lo === hi ? lo : lo + " to " + hi}`); };
      for (const name in R.ship) if (name in n) off(name, own(R.ship[name]));
      off("bosses", own(R.bosses).map(x => Math.min(x, R.bosses.list.length)));
      if (R.inAll) off("halls", [R.inAll, R.inAll]);
      for (const a of AREAS) { const t = R.areas[a].total, r = ship.rooms.filter(r => r.area === a).length; if (t && r !== t) bad.push(`Area ${a} has ${r} rooms, not ${t}`); }
    }
    for (const r of ship.rooms) for (const o of r.doors || []) if (ship.tiles[key(o.hx, o.hy)]?.area !== r.area || !got.has(r.id) || !seen.has(key(o.hx, o.hy)) || o.rx < r.x || o.rx >= r.x + r.w || o.ry < r.y || o.ry >= r.y + r.h) bad.push(r.name + " has a door that goes nowhere");
    for (const id in ship.halls) if (ship.halls[id].length < ship.rules.metres[0] - METRES) bad.push("The hall " + id + " is only " + ship.halls[id].length + " m");
    // two halls that only pass each other must not touch
    for (const t of Object.values(ship.tiles)) for (const [dx, dy] of NEXT) {
      const o = ship.tiles[key(t.x + dx, t.y + dy)];
      if (o && t.hall && o.hall && t.hall !== o.hall) bad.push("Halls " + t.hall + " and " + o.hall + " run into each other");
      if (o && t.hall && o.area && !t.hall.split("-").includes(String(o.area))) bad.push("Hall " + t.hall + " opens into area " + o.area);
      if (o && t.area && o.area && t.area !== o.area) bad.push("Areas " + t.area + " and " + o.area + " touch");
    }
    return bad;
  }

  return { DEFAULT_RULES, FIRST_RULES, SECOND_RULES, THIRD_RULES, FOURTH_RULES, FIFTH_RULES, SIXTH_RULES, SEVENTH_RULES, EIGHTH_RULES, NINTH_RULES, POOL, METRES, AREAS, generate, check, tally, parse, limits, dice, key };
})();
if (typeof module !== "undefined") module.exports = Ship;
export default Ship;
