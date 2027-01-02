// Built from /game.js by build.py. Change that file, not this one.
import Ship from "./ship.js";
// One turn of the game. No page code and no model calls in here.
//
//   let g = Game.create(ship);
//   const t = Game.turn(ship, g, { go: "r12", do: "search", skill: 1 });
//   g = t.g;  t.events  ->  what happened, in order;  t.rolls  ->  every enemy roll
//   Game.view(ship, g)  ->  only what the player has seen, safe to send to a page
//
// The model never decides a result. It turns what the player typed into the
// second argument above, and afterwards writes up t.events. That's all it gets to do.
//
// The player never rolls. What they know and where they stand decide how it goes. Each
// enemy rolls a d3 when it attacks, and that changes how it comes, never whether.
//
// A turn, as the model may ask for it:
//   go     an id from Game.places(): "r12" a room, "h6,8" a hall, "d6,13" a shut door
//   item   what they use from what they carry, by its name in ITEM
//   do     none search loot take grab stow attack shoot reload use dodge hold hide wait heal eat scream test
//          talk ask rob give follow stay repair send leave
//   first  "go" or "do", whichever the player did first
//   target "e4" an enemy, "s1" a survivor or "m1" the Major
//   aim    legs back spine joint throat knot, or "" for no spot in particular
//   skill  -1 wrong technique, 0 nothing special, 1 sound technique, 2 real know-how
//   push   forcing a way past enemies;  quiet  sneaking;  face  fore aft port starboard, to turn that way
//   treat  what is done about an injury: press tourniquet pack seal airway splint burn rest, or major to have the Major do it
//   object, big  something loose from the room, swung or picked up, and whether it takes both hands
//   safe   they keep clear of what their own weapon does;  proof  the paper an argument is built on
//   order  what the Major is told: "cover" or "hold"
//   bond, lead  -2 to 2, how the player treated the Major this turn;  plead  0 to 2, a case made for the survivors
//   course setting a new destination on the pod

// ====================== Numbers and names. Change these freely. ======================
// hp is how many good hits it takes. pace is how often it covers ground when it can.
// hp is how much harm one of them takes. In a crowd it's 2 or 3 for each body, worked out as they come to it.
const FOE = /\b(boomers?|lickers?|screamers?|tanks?|grabbers?|goliath|hunter|worms?|choir|legion|hordes?|infected|turned|zombies?|creatures?|monsters?|things?|enemy|enemies|it|them|her|him)\b/i;   // words a player uses for something alive they mean to hit
const KIND = {
  horde: { hp: 2, pace: .75, ear: .7, weak: "spine" },
  licker: { name: "Licker", mark: "L", hp: 4, pace: .9, ear: 1, weak: "spine" },
  screamer: { name: "Screamer", mark: "S", hp: 2, pace: .3, ear: .8, weak: "throat" },
  tank: { name: "Tank", mark: "T", hp: 6, pace: .5, ear: .4, weak: "legs" },
  boomer: { name: "Boomer", mark: "B", hp: 2, pace: .6, ear: .6, weak: "body" },
  grabber: { name: "Grabber", mark: "Gr", hp: 4, pace: 0, ear: 1, weak: "joint" },   // never leaves its room to come after you
  goliath: { name: "Goliath", mark: "G", hp: 10, pace: .6, weak: "joint", boss: "Strength" },
  hunter: { name: "Hunter", mark: "H", hp: 8, pace: .9, weak: "spine", boss: "Senses" },
  worms: { name: "Worm Horde", mark: "W", hp: 2, pace: .7, weak: "knot", boss: "Stamina" },
  choir: { name: "Choir", mark: "C", hp: 12, pace: 0, weak: "throat", boss: "Scream" },
  legion: { name: "Legion", mark: "10", hp: 2, pace: .7, weak: "spine", boss: "Kinship" },
};
// How each one comes at the player: 1 faster, 2 guarded, 3 slower but tracking.
const TWIST = {
  horde: ["They come faster, all at once.", "They come with the front ones taking whatever you give them.", "They spread wide and come from both sides."],
  licker: ["The Licker comes faster.", "The Licker keeps tight to the wall as it comes.", "The Licker holds back half a beat and leaps for where you're going to be."],
  screamer: ["The Screamer screams sooner than you'd think it could.", "The Screamer screams with its arms wrapped over its throat.", "The Screamer screams while it drags itself behind cover."],
  tank: ["The Tank comes faster.", "The Tank comes with its arms tucked down over its legs.", "The Tank slows and turns with you as you move."],
  boomer: ["The Boomer comes faster.", "The Boomer comes with its arms wrapped around the swelling.", "The Boomer puts itself between you and the way out."],
  grabber: ["The arms come fast and flat along the wall.", "The arms come in low, under anything you could swing at them.", "The arms wait half a beat, and then go where you're going."],
  legion: ["Legion comes all at once, every one of them in step.", "Legion comes with the front rank taking whatever you give it.", "Legion opens out to both sides of you without a sound."],
  goliath: ["The Goliath charges, faster than something that size should.", "The Goliath charges with one plated limb across its middle.", "The Goliath slows as it charges, so it can follow you."],
  hunter: ["The Hunter drops faster than you can follow.", "The Hunter comes from behind the pipes and beams.", "The Hunter drops right where you're heading."],
  worms: ["The mass of worms pours at you faster.", "The mass of worms packs itself tight around something at its center.", "The mass of worms spreads over the floor and up the walls."],
  choir: ["The Choir screams.", "The Choir screams with its hands over its throats.", "The Choir screams, and its dead fill the ways out."],
};
// Things in a room that are too big to carry. Heavy ones work once, the others twice.
const FEATURE = {
  "main concourse": ["door", "the security shutters"], "dining hall": ["heavy", "the long tables"], "coolant gallery": ["heat", "the hot coolant"],
  "power distribution": ["heat", "a live panel"], "machine shop": ["heavy", "the moving machinery"], "container stacks": ["heavy", "a stack of containers"],
  "loading bay": ["heavy", "a cargo loader"], "main hold": ["heavy", "the cargo slung on the overhead chains"], "cold storage": ["cold", "the cold plant"],
  "containment cells": ["door", "the cell doors"], "hangar concourse": ["heavy", "the loose baggage carts"], "lifepod bay": ["door", "a pod hatch"], "hangar floor": ["heavy", "the tow bars and tie-downs"],
};
// What each of those does to each kind. For a horde it's how many go down.
const FORCE = {
  heavy: { horde: 8, licker: 18, screamer: 18, boomer: 18, tank: 6, goliath: 6, hunter: 4, worms: 0, choir: 4, legion: 10, grabber: 18 },
  door: { horde: 4, licker: 2, screamer: 2, boomer: 2, tank: 2, goliath: 4, hunter: 2, worms: 0, choir: 2, legion: 6, grabber: 4 },
  heat: { horde: 6, licker: 4, screamer: 2, boomer: 2, tank: 2, goliath: 2, hunter: 2, worms: 0, choir: 2, legion: 6, grabber: 4 },
  cold: { horde: 2, licker: 2, screamer: 2, boomer: 2, tank: 2, goliath: 0, hunter: 2, worms: 0, choir: 2, legion: 4, grabber: 2 },
};
// Everything the player can carry. slot: long, pistol, shield, body, head or small. One of each, and five small.
//   mag     takes magazines and has the six states    rounds  a fixed number, and no reloading
//   mod     what it adds to the grade: at arm's length, up to 12 m, past 12 m. Never more than 2 either way in the end
//   more    extra harm against a crowd    note  what the models are told about it
//   mil     a military gun that fires bullets. Its rounds can have their safety tags switched off, and then they go through plating
const ITEM = {
  pistol: { name: "pistol", slot: "pistol", mod: [0, 0, -1], gun: 1, mag: 1, note: "their own, works one-handed. A black-market make, a souvenir of a pirate attack that they kept off the books. It has no lockout, so nobody can switch it off. It still fires only safe rounds: even pirates leave the tag on, because one badly placed round through a hull kills everybody aboard. Mention where it came from in passing at most, and never explain it" },
  heavy: { name: "heavy pistol", slot: "pistol", mod: [1, 1, -1], gun: 1, mag: 1, kick: 1, note: "hits hard, and the second shot is slow unless they control the kick" },
  rivet: { name: "rivet gun", slot: "pistol", mod: [1, 1, 1], gun: 1, rounds: 6, pin: 6, reach: 1, note: "drives a steel rivet through whatever it's pressed against, useless past arm's length" },
  patrol: { name: "patrol rifle", slot: "long", mod: [-1, 1, 1], gun: 1, mag: 1, note: "accurate a long way out, awkward up close" },
  shotgun: { name: "shotgun", slot: "long", mod: [1, 1, -1], more: 1, gun: 1, mag: 1, short: 1, note: "hits wide at short range, strong against a horde, useless against plating" },
  carbine: { name: "carbine", slot: "long", mod: [0, 1, 0], gun: 1, mag: 1, note: "short and quick to turn, loses accuracy at a distance" },
  longrifle: { name: "long rifle", slot: "long", mod: [-1, 1, 2], gun: 1, mag: 1, sharp: 1, bolt: 1, note: "one shot at a time, worked by hand, and the most accurate gun aboard. Best for a joint or a throat" },
  blunt: { name: "blunt launcher", slot: "long", gun: 1, rounds: 4, knock: 2, note: "knocks a target down or off a wall, kills nothing" },
  restraint: { name: "restraint launcher", slot: "long", gun: 1, rounds: 3, knock: 8, note: "tangles one ordinary enemy where it stands" },
  bow: { name: "compound bow", slot: "long", mod: [-1, 0, 0], gun: 1, rounds: 6, arrow: 1, note: "silent, and arrows that hit something soft can be pulled out again" },
  sword: { name: "sword", slot: "long", mod: [1], more: 1, blade: 1, note: "quiet, cuts flesh and tendon but not plating. The spine is the better target" },
  sledge: { name: "sledgehammer", slot: "long", mod: [1], blade: 1, crack: 1, loud: 1, note: "knocks things down, and enough solid hits crack plating. Slow after a miss, and loud" },
  halligan: { name: "halligan", slot: "long", mod: [0], blade: 1, pry: 1, note: "a fork, an adze and a pick. The pick goes into joints and soft tissue, and the fork pries plating off something that's down" },
  knife: { name: "combat knife", slot: "small", mod: [0], blade: 1, note: "quiet and quick, and it means being close enough to be grabbed" },
  baton: { name: "stun baton", slot: "small", blade: 1, shock: 1, note: "quiet, staggers one ordinary enemy at arm's length, does nothing through plating" },
  gas: { name: "CS gas", slot: "small", rounds: 2, throw: 1, note: "seizes eyes and throats and breaks a scream. Works on anyone without a mask, the player included" },
  flash: { name: "flash charges", slot: "small", rounds: 2, throw: 1, note: "blind anything with eyes for a moment. Lickers feel the bang" },
  milrifle: { name: "military rifle", slot: "long", mod: [1, 2, 1], gun: 1, mag: 1, mil: 1, note: "automatic, and accurate at every range" },
  support: { name: "support gun", slot: "long", mod: [-1, 2, 1], more: 2, gun: 1, rounds: 10, brace: 1, pins: 1, mil: 1, note: "automatic fire that pins a horde. It has to be braced, and it can't be reloaded" },
  antiarmor: { name: "anti-armor launcher", slot: "long", gun: 1, rounds: 1, pierce: 18, locked: 1, note: "one shot, goes through plating and whatever is behind it" },
  plasma: { name: "plasma rifle", slot: "long", mod: [0, 1, 1], gun: 1, rounds: 3, cool: 2, burn: 1, locked: 1, note: "burns through plating. Three shots, then it has to cool. Every miss damages the ship" },
  decomp: { name: "decompression launcher", slot: "long", gun: 1, rounds: 2, vent: 1, locked: 1, note: "blows a hole in an outer wall. Everything loose goes out through it, and the air with it" },
  breach: { name: "breaching charges", slot: "small", rounds: 2, throw: 1, note: "open a locked civilian door, an outer wall, or plating" },
  frag: { name: "fragmentation grenades", slot: "small", rounds: 2, throw: 1, note: "strong against a horde, dangerous to anyone near in a small steel room" },
  claymore: { name: "directional charge", slot: "small", rounds: 1, throw: 1, note: "covers one doorway and goes off when they trigger it. Which way it faces matters" },
  concussion: { name: "concussion grenades", slot: "small", rounds: 2, throw: 1, note: "throw and stun everything in the room, and break a scream. Worse in a small room" },
  cryo: { name: "cryo charge", slot: "small", rounds: 1, throw: 1, note: "freezes everything in a small area, and makes plating brittle" },
  sentry: { name: "sentry gun", slot: "long", rounds: 1, throw: 1, note: "holds one doorway for five turns. Fires at anything that moves, friends included" },
  drone: { name: "scout drone", slot: "small", note: "looks into one nearby room through the door. Lickers feel it" },
  cloak: { name: "adaptive cloak", slot: "small", rounds: 1, throw: 1, note: "hard to see for five turns if they move slowly. Does nothing about sound" },
  vest: { name: "security vest", slot: "body", stops: 1, note: "takes one hit" },
  milarmor: { name: "military armor", slot: "body", stops: 3, loud: 1, note: "takes three hits. Not fitted to them, so Lickers hear it" },
  helmet: { name: "sealed helmet", slot: "head", stops: 1, sealed: 1, note: "keeps out gas and larvae, and stops one blow to the head. Worn with military armor it makes a light suit that holds five turns of air, for an airless room or the hull, and it's full again once they're back in air" },
  mask: { name: "gas mask", slot: "head", sealed: 1, note: "keeps out gas" },
  riot: { name: "riot shield", slot: "shield", note: "covers the front. Only a pistol or something small works with it up. Won't survive a Tank or a Goliath" },
  ballistic: { name: "ballistic shield", slot: "shield", tough: 1, note: "covers the whole body from the front and doesn't break. Heavy, and only a pistol works with it" },
  sensor: { name: "motion sensor", slot: "small", note: "shows movement nearby, and can't tell a survivor from an enemy. It always shows one contact too close" },
  foam: { name: "sealant foam", slot: "small", rounds: 2, throw: 1, note: "closes a hole or a gap for good" },
  brace: { name: "powered brace", slot: "small", rounds: 3, throw: 1, note: "holds a door shut or moves heavy cargo. Loud" },
  radio: { name: "radio", slot: "small", note: "reaches the Major when they're apart" },
  sticks: { name: "light sticks", slot: "small", rounds: 4, throw: 1, note: "light a dark hall or room without showing who's holding the light" },
  tool: { name: "pocket tool", slot: "small", rounds: 1, throw: 1, note: "tape and a screwdriver. Good for one small job, like wedging a door, taping down armor that rattles or splinting a bone" },
  toolkit: { name: "contractor's toolkit", slot: "small", note: "a full set of tools, enough to repair a lifepod" },
  // whatever the player grabs out of a room. One good hit, and it's finished. The real name is in g.named.
  heft: { name: "heavy thing", slot: "long", blade: 1, once: 1, note: "grabbed out of a room. Good for one hit, and nothing with plating" },
  shard: { name: "loose thing", slot: "small", blade: 1, once: 1, note: "grabbed out of a room. Good for one hit, and nothing with plating" },
  // the rare finds
  chip: { name: "implant chip", slot: "small", rounds: 1, throw: 1, note: "goes in at the base of the skull. It's blank, and it works at once for whoever puts it in. It doesn't come out again" },
  plasmapistol: { name: "plasma pistol", slot: "pistol", mod: [1, 1, 0], gun: 1, rounds: 1, cool: 1, burn: 1, note: "burns through plating. One shot, then it has to cool. Every miss damages the ship" },
  arc: { name: "arc gun", slot: "long", gun: 1, rounds: 4, arc: 1, note: "electrifies the deck. It gets everything standing on it in the room, the player and anyone with them included, unless they're up off it or insulated" },
  flame: { name: "flame projector", slot: "long", mod: [2, 2, 0], more: 2, gun: 1, rounds: 5, burn: 1, fire: 1, note: "fires in bursts. Nothing aboard is better against a crowd or a mass of worms. Fire spreads, and in a closed room it uses up the air" },
  plans: { name: "ship schematics", slot: "small", note: "every room, hall and outer wall aboard, once the player has studied it" },
  frame: { name: "powered work frame", slot: "body", rounds: 10, frame: 1, loud: 1, note: "worn. Lifts cargo, holds any door and can fight something plated hand to hand. Very loud, and there's no using a long gun or a shield in it" },
};
// Injuries. The player gets the sign and never the name. needs is what works on it, and at is where it can be.
const LIMB = { arm: ["left forearm", "right forearm", "left upper arm", "right upper arm"], leg: ["left thigh", "right thigh", "left calf", "right calf"] };
const INJURY = {
  cut: { needs: ["press", "pack", "tourniquet"], short: p => `bleeding, ${p}`, at: LIMB, sign: p => `a long open cut across the ${p}, bleeding steadily` },
  bone: { needs: ["splint"], short: p => `swollen and bent, ${p}`, at: { arm: ["left forearm", "right forearm"], leg: ["left shin", "right shin"] }, sign: p => `the ${p} swelling and bent where it shouldn't bend` },
  burn: { needs: ["burn"], short: p => `blistered, ${p}`, at: { arm: LIMB.arm, torso: ["left shoulder", "right shoulder"] }, sign: p => `the skin of the ${p} red, wet and blistering` },
  lungs: { needs: ["rest"], short: () => "short of breath", at: { torso: ["chest"] }, sign: () => "breath that won't go all the way in, a tight chest and burst veins in the eyes" },
  limb: { needs: ["tourniquet", "pack"], short: p => `bleeding hard, ${p}`, at: LIMB, sign: p => `blood pumping out of the ${p} in time with the heartbeat` },
  torso: { needs: ["pack", "press"], short: p => `bleeding hard, ${p.split(",")[0]}`, at: { torso: ["left side, just above the hip", "right side, under the ribs", "belly"] }, sign: p => `a deep hole in the ${p}, welling dark and not stopping` },
  chest: { needs: ["seal"], short: p => `can't get air, ${p} ribs`, at: { torso: ["left", "right"] }, sign: p => `a hole between the ribs on the ${p} that hisses and bubbles with every breath` },
  airway: { needs: ["airway"], short: () => "choking", at: { torso: ["throat"] }, sign: () => "wet, choking breaths that aren't moving any air, and lips going gray" },
};
// What each kind of harm does: first to somebody healthy, then to somebody already injured.
const CAUSE = {
  slash: [["cut"], ["limb", "torso"]], crush: [["bone"], ["chest", "torso"]], blast: [["burn", "cut"], ["torso", "limb"]],
  fire: [["burn"], ["lungs"]], air: [["lungs"], ["lungs"]], shot: [["cut"], ["limb", "torso"]],
};
// Medical supplies. A bandage works on any injury, one step. A kit only works if what's done with it is right.
const NOAID = "there's no treating anything with";   // how that line is known again when the story leaves it out
const LENT = 40;   // turns a dressing that holds buys on a Critical wound. Untreated, it's 12
const KIT = {
  bandage: { name: "bandage", a: "a bandage", note: "works on any injury, one step, if it's put on well enough" },
  aid: { name: "first aid kit", a: "a first aid kit", does: ["press", "splint", "burn"], note: "bandages, a splint and burn dressings. It makes any treatment easier to get right" },
  trauma: { name: "trauma kit", a: "a trauma kit", does: ["tourniquet", "pack", "press", "seal", "airway"], note: "a tourniquet, packing gauze, a pressure bandage, a chest seal and an airway tube, enough for three uses. It makes any treatment much easier to get right" },
  stim: { name: "stimulant", a: "a stimulant", note: "ten turns of acting as if unhurt, and of doing everything a little better. It heals nothing" },
};
// The small ordinary thing every body and every survivor has, and how likely each one is.
const POCKET = { magazine: ["an almost-empty magazine", 3], bandage: ["a bandage", 3], stick: ["a light stick", 2], tool: ["a pocket tool", 2] };
// Papers. They open nothing, and each one can carry an argument with the Major once.
const PAPER = {
  storm: { name: "storm log", gist: "the player's own log of the storm, with the dispute over the contractor's clearance in it", room: /^your quarters/i, say: "Your own storm log is on the desk, with the dispute over the contractor's clearance in it. The last you knew, you were writing it at the checkpoint. You don't remember bringing it back here." },
  signout: { name: "armory sign-out log", room: /^security office/i, say: "" },
  calls: { name: "call log", gist: "every call made tonight, and the military never warned the ship about anything", room: /^communications/i, say: "You find the call log. The military never warned the ship about anything." },
  intake: { name: "medical intake log", gist: "the last two hours of patients, and every infected one asked about the lifepods", room: /^reception/i, say: "You find the intake log for the last two hours. Every infected patient asked about the lifepods." },
  refusal: { name: "clearance refusal", room: null, say: "" },
  orders: { name: "Major's orders", gist: "destroy the ship and everyone aboard, and bring back sample five", room: null, say: "" },
  lock: { name: "the lock on the open cell", room: null, say: "" },
};
// What each area has plenty of. Anything loose in it can be swung once.
// The rot. It isn't after anyone. The ship decides which of these grows where, by its place in this list.
const ROT = [
  { name: "gill combs", what: "Rows of pale gill plates have grown out of the walls, packed like the inside of a mussel, all opening and closing together." },
  { name: "red gills", what: "Red, feathered branches stand out of the walls, the kind a salamander breathes through, and they flush darker with every pulse." },
  { name: "feathered fans", fans: 1, what: "Fans of long feathered arms stand open all along the walls, combing the air." },
  { name: "chitin", what: "Ridges of brown chitin have come up through the deck plates, layered like roof tiles." },
  { name: "raw growth", what: "Wet red tissue has climbed the walls in cords, and it tightens and lets go, slowly, all of it at once." },
];
const LEGION = 10;          // how many of them there are, unless the ship's rules say
const BUILD = { easy: 4, normal: 3, hard: 2, nightmare: 2 };   // barricades there's enough lying around for, to an area
const LOOSE = {
  1: "furniture, locker doors, gym equipment, kitchen tools", 2: "chairs, consoles, a fire extinguisher, and not much else", 3: "trays, cutlery, luggage, seat frames", 4: "poles, trolleys, trays, gas cylinders",
  5: "pipes, wrenches, chains, hot and live machinery", 6: "straps, chains, pallets, loaders", 7: "prefab panels, lab glass, equipment racks", 8: "tow bars, tie-downs, ground equipment",
};
// Any ordinary thing can be picked up and used. These are the only ones that can't be there just because the player says so:
// the ones the game keeps count of. It only looks at what the thing is, so a playing card and a suit jacket are fine.
const COUNTED = /\b(guns?|rifles?|pistols?|shotguns?|launchers?|grenades?|explosives?|bombs?|molotovs?|flamethrowers?|claymores?|key ?cards?|access cards?|ammo|ammunition|bullets?|med ?kits?|trauma kits?|first aid kits?|stimulants?|syringes?|body armou?r|gas masks?|space ?suits?|(space )?walk suits?|swords?|halligans?|flame ?projectors?|schematics|blueprints?|(deck|ship) plans|(work|exo|loader|lifting|power(ed)?) ?frames?|exo ?(skeleton|suit)s?|power(ed)? (armou?r|suits?)|(implant|combat|neural|skill|data|brain) chips?|implants?|charges?|drones?|cloaks?|(riot|ballistic) shields?|(military|security|riot) (armou?r|vests?)|sealed helmets?|motion sensors?|sealant( foam)?|powered braces?|(light|glow) ?sticks?|(stun )?batons?|tasers?|(compound )?bows?|crossbows?|sledge ?hammers?|carbines?|(cs|tear) gas|gas (canisters?|grenades?)|(cargo |loader |hauler )?robots?|haulers?)$/i;
// Every round aboard carries a safety tag: it expands before it can go through a wall, a door, plating or the hull. That's the
// civilian setting, and it's why no bullet holes the ship or gets through armor. The military can switch a round's tag off, and
// then it goes through, at a grade lower. The Major decides who gets that: she unlocks the military guns for someone she has
// seen work, and locks them again if she turns on them. Turned, she also switches off the crew's own firearms, the ones that
// take magazines. The Chief's own pistol is off the books and has no lockout, so it keeps working. None of it comes back if she dies.
const hostile = g => !!g.major && !!g.major.turned;   // once she has turned, it stays done. Her dying switches nothing back on.
const lockedOut = (g, id) => !!(ITEM[id].locked && !g.cleared) || (!!(ITEM[id].locked || ITEM[id].mil) && hostile(g));
const shutOff = (g, id) => hostile(g) && !!ITEM[id].gun && !!ITEM[id].mag && !ITEM[id].mil && id !== "pistol";
const tagOff = (g, id) => !!ITEM[id].mil && !!g.cleared && !hostile(g);
const TRUST = 5;            // turns of sound technique the Major has to see before clearing the player on military weapons
const HELD = ["long", "pistol", "shield", "body", "head"];
const START_AMMO = { easy: 5, normal: 3, hard: 2, nightmare: 0 };
// The Major. Two meters from 0 to 100, both starting at 50: lead runs from independent to
// reliant, bond from detached to attached. Past ATTACHED the player matters more than the orders.
// Neither end of either meter is the good one. Each gives something and costs something:
//   independence  acts, defends and comes back without being told    ignores your plan, and wakes things you'd have left alone
//   reliance      does exactly what you say, and does it better      freezes without orders, gets hurt when surprised or left alone
//   detachment    emotionally stable, picks the right target,        never steps in front of you, and delivers you at the end
//                 saves ammunition, steady when it gets bad
//   attachment    steps in front of you, and may let you go          gets hurt or killed doing it, and burns ammunition when you're down
// Whether the Major lets the other survivors off, and whether she leaves the ship in one piece, is an argument the player
// has to win from her. With a writer in the run it's hers to judge: the record of where she stands after each passage is
// the only thing that counts (Story.settle). With no writer there's nobody to judge it, so the old count stands in.
const lets = M => M.judged ? M.stand?.survivors === "yes" : M.bond >= ATTACHED && M.spare >= SPARE;
const keeps = M => !!M && !!M.judged && M.stand?.ship === "yes";
const FIRST_NAME = 60, ATTACHED = 80, SPARE = 4, RELIANT = 60, INDEPENDENT = 40, DETACHED = 40, CLOSE = 60;
// =====================================================================================

// What the player sees when a treatment doesn't take. It says what's still wrong and never what would work.
const NOGOOD = {
  cut: "The cut's still open and still running.", bone: "The bone still moves under your hands.", burn: "The skin goes on weeping, and it hurts more than it did.",
  lungs: "There's nothing on the outside to treat. It's the breathing that's wrong.", limb: "It slows while your hands are on it, and the moment they come off it's pumping again.",
  torso: "It wells straight back up from somewhere deeper.", chest: "Air's still going in and out of the hole with every breath.", airway: "The breathing doesn't change. Whatever's in the way is still in the way.",
};
const Game = (() => {
  const S = typeof Ship === "undefined" ? require("./ship.js") : Ship, K = S.key;
  const METRES = S.METRES, CLEAR = 5;     // in a long hall you can't make anything out past 5 tiles
  const NAMES = ["Okafor", "Lindqvist", "Reyes", "Tanaka", "Moreau", "Haddad", "Novak", "Sorensen", "Achebe", "Kowalski", "Ibarra", "Petrov"];
  const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // Health is four states and nothing in between. A magazine is six, and nobody counts rounds.
  const HEALTH = ["Dead", "Critical", "Injured", "Healthy"], AMMO = ["Empty", "Very Low", "Low", "Half", "Used", "Full"];
  const MIL = "Major's authorization";
  const OVR = "Command override";   // not a thing you find: the Bridge board, which lets go of the doors into Engineering once you get there
  // "an officer's cabin, bunk made with hospital corners" is the officer's cabin
  const roomName = s => { let n = words(s, 80).split(/[,;:.(\u2013\u2014]| - /)[0].replace(/[^\p{L}\p{N}' -]/gu, "").replace(/^(an?|the|some) /i, "").trim(); if (n.length > 28) n = n.slice(0, 29).replace(/\s+\S*$/, ""); return n; };
  // Something the player made and carries goes under "junk (what it is)". This is the part in the brackets, for sentences.
  const plain = (g, name) => g.junk?.[name]?.desc || name;
  const lead = s => String(s).toLowerCase().split(/,|\b(?:with|of|from|for|on|in|at|by|under|behind|inside|off|near|beside|over|above|below|hanging|lying|sitting|mounted|hung|that|which)\b/)[0].trim(), counts = s => COUNTED.test(s) || COUNTED.test(lead(s));   // "the shotgun on the wall rack" is a shotgun
  const flat = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}' -]/gu, " ").replace(/\s+/g, " ").trim(), stemOf = w => w.replace(/(?<=..)(ies|s)$/, "");
  const headOf = s => stemOf(flat(String(s).toLowerCase().split(/,|\b(?:with|of|from|made|for|on|in|and|using|out|that|which)\b/)[0]).split(" ").at(-1) || "");
  // What it would treat, going by what it is.
  const TREATS = [["tourniquet", /tourniquet|windlass/], ["splint", /splint/], ["seal", /chest seal|airtight|occlusive/], ["airway", /airway/], ["burn", /burn/], ["pack", /packing|wadding|gauze|\bplug\b/], ["press", /bandage|dressing|compress|pressure|\bwrap/]];
  const treats = desc => TREATS.find(t => t[1].test(String(desc).toLowerCase()))?.[0] || "";
  // Names one, keeps two of the same apart when one's better, and writes down what it is.
  function label(g, desc, std) {
    desc = words(desc, 48).replace(/[()\[\]]/g, "").replace(/^(an?|the|some|my) /i, "").trim(); let name = `junk (${desc})`;
    if (g.junk[name] && g.junk[name].std !== std) { desc += std ? ", the better one" : ", the rougher one"; name = `junk (${desc})`; }
    g.junk[name] = { desc, std, for: treats(desc) }; return name;
  }
  const words = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  // A long action gets shortened where a clause ends, so nobody reads "then drag the".
  const phrase = (t, n) => { const all = words(t, 600); if (all.length <= n) return all; const cut = all.slice(0, n), at = Math.max(cut.lastIndexOf(", "), cut.lastIndexOf("; "), cut.lastIndexOf(". "), cut.lastIndexOf(" and "), cut.lastIndexOf(" then ")); return (at > 40 ? cut.slice(0, at) : cut.replace(/\s+\S*$/, "")).replace(/[\s,;.]+$/, "").replace(/\s(and|then|or|but)$/i, ""); };
  const called = (g, id) => g.named?.[id] || ITEM[id].name;
  const sign = w => INJURY[w.is].sign(w.at);
  const ache = (d, cause, worse, other) => { const is = other && worse && cause === "crush" && d.roll() < .4 ? "airway" : d.pick(CAUSE[cause][worse ? 1 : 0]), part = d.pick(Object.keys(INJURY[is].at)); return { is, part, at: d.pick(INJURY[is].at[part]) }; };
  const they = m => m.he ? { they: "he", them: "him", their: "his" } : { they: "she", them: "her", their: "her" };
  const call = m => m.bond >= ATTACHED ? "Alex" : m.bond >= FIRST_NAME ? m.first : "Major Smith";
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const count = (n, one, many) => n + " " + (n === 1 ? one : many);
  const list = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1);
  const mob = e => e.kind === "horde" || e.kind === "legion";   // made of bodies, and thinned rather than hurt
  const crowd = e => e.kind === "legion" ? "Legion, " + e.n + " of them" : e.kind === "horde" ? e.n + " infected" : (KIND[e.kind].boss ? "the " : "a ") + KIND[e.kind].name;
  const the = e => e.kind === "legion" ? "Legion" : e.kind === "horde" ? (e.n === 1 ? "the infected" : "the horde") : "the " + KIND[e.kind].name;
  const areaName = (ship, a) => ship.areas[a].name;
  const airless = (ship, t) => t.area ? ship.rules.areas[t.area].empty : t.hall.split("-").some(a => ship.rules.areas[a].empty);
  const vented = (g, id) => id !== null && id !== undefined && g.vented[id] > g.turn;    // a room or long hall somebody blew open
  const carried = g => [...HELD.map(s => g[s]).filter(Boolean), ...g.small];
  const loaded = (g, id) => ITEM[id].frame ? count(g.load[id], "turn of power", "turns of power") + " left" : ITEM[id].mag ? AMMO[g.load[id]] : ITEM[id].rounds ? count(g.load[id], "left", "left") : ITEM[id].stops ? (g.load[id] ? "good for " + count(g.load[id], "more hit", "more hits") : "ruined") : "";
  // a room has an outer wall if it sits on the edge of its area, so it isn't shut in by halls on every side. The bridge always
  // has one. The codex rules out these two.
  const outer = (ship, r) => { if (r.host !== undefined) return false; const a = ship.areas[r.area]; return !/^(main concourse|coolant gallery)$/i.test(r.name) && !ship.rules.areas[r.area].empty && (/^bridge$/i.test(r.name) || r.x === a.x || r.y === a.y || r.x + r.w === a.x + a.w || r.y + r.h === a.y + a.h); };
  // What a charge can open from the hull, which runs along the whole ship: any room with an outer wall, in any area, and the
  // window side of any long hall. Only the ones the player knows of.
  const walls = (ship, g) => ship.rooms.filter(r => (g.plans || g.known.includes(r.id)) && outer(ship, r) && !vented(g, r.id));
  const windows = (ship, g) => Object.keys(ship.halls).filter(id => !vented(g, id) && !id.split("-").some(a => ship.rules.areas[a].empty) && (g.plans || Object.values(ship.tiles).some(t => t.hall === id && g.seen[K(t.x, t.y)])));
  const feature = r => r && r.host === undefined && FEATURE[r.name.toLowerCase()];
  const worn = (g, r) => (g.used[r.id] || 0) >= (feature(r)[0] === "heavy" ? 1 : 2);
  const has = (g, power) => g.eaten.some(k => KIND[k].boss === power);

  function create(ship, into) {
    const d = S.dice(ship.seed + "/" + ship.difficulty + "/cast"), names = d.shuffle(NAMES), groups = [];
    const add = (kind, n, place) => groups.push({ id: "e" + (groups.length + 1), kind, n, hp: KIND[kind].hp, awake: false, touch: null, twist: 0, stun: 0, sight: null, sure: false, ...place });
    for (const r of ship.rooms) {
      const at = { room: r.id, x: r.door.hx, y: r.door.hy };
      r.foes.forEach(f => add(f.kind, f.n, at));
      if (r.boss) add(r.boss, r.boss === "legion" ? ship.rules.ship["legion size"]?.lo || LEGION : 1, at);
      if (r.boss === "choir") add("horde", 6, { ...at, choir: 6 });
    }
    ship.hordes.forEach(h => add("horde", h.n, { room: null, x: h.x, y: h.y }));
    const s = ship.rooms[ship.start].door, alive = ship.rooms.filter(r => r.survivor).flatMap(r => (r.people || [null]).map(p => ({ id: r.id, p }))), sick = d.shuffle(alive.map((r, i) => i)).slice(0, alive.length >> 1);
    const g = {
      v: 8, fight: 2, turn: 0, room: ship.start, x: s.hx, y: s.hy, hold: false, health: 3, keys: [], opened: {}, magazines: 0, tests: 0,
      long: null, pistol: "pistol", shield: null, body: null, head: null, small: [], load: { pistol: START_AMMO[ship.difficulty] ?? 3 }, ready: {}, left: {},
      pool: { ...ship.pool }, extra: [], finds: {}, shift: {}, moved: {}, halls: {}, set: { ["r" + ship.start]: 1 },
      cleared: false, trust: 0, choke: 0, cloak: 0, trap: null, sentry: null, vented: {}, lit: {}, peek: [], arrows: [],
      seen: {}, known: [ship.start], been: [ship.start], done: [], used: {}, groups, bodies: [], worm: null, eaten: [], yelled: -99, down: 0, sounds: [], trail: [], over: null, knows: {}, evac: null, into: into === "men" ? "men" : "women",
      major: ship.major === null ? null : { first: into === "men" ? "Alexander" : "Alexandra", he: into === "men", room: ship.major, met: false, with: false, dead: false, turned: false, health: 3, armor: 3, rifle: 5, pistol: 5, magazines: 2, helmet: false, lead: 50, bond: 50, rose: -9, spare: 0, stand: { survivors: "no", ship: "no" }, heard: [], body: null },
      // The ship says which of them carry it. Under the first rules it's half, rounded down. Nothing the player sees or hears gives it away.
      survivors: alive.map((r, i) => ({ id: "s" + (i + 1), name: names[i % names.length], room: r.id, with: false, met: false, hurt: false, dead: false, sick: r.p === null ? sick.includes(i) : !!r.p, tested: false })),
    };
    settle(ship, g);
    look(ship, g);
    return g;
  }

  // Belongings, injuries, papers and rare finds. Runs saved before those existed get them here too, and
  // the injuries always match the four health states: one for every step down.
  function settle(ship, g) {
    const d = S.dice([ship.seed, ship.difficulty, "belongings", g.turn].join("/")), match = (o, other) => { o.wounds ||= []; while (o.wounds.length > 3 - o.health) o.wounds.pop(); while (o.health > 0 && o.wounds.length < 3 - o.health) o.wounds.push(ache(d, "slash", o.wounds.length, other)); };
    if (!g.meds) {
      Object.assign(g, { meds: { bandage: g.supplies || 0, aid: 0, trauma: 0, stim: 0 }, stim: 0, drawn: [], papers: g.knows.orders ? ["orders"] : [], cited: [], named: {}, rare: {}, dog: null, hauler: null, fire: null, plans: false, fix: 0, pods: 0 });
      delete g.supplies;
      for (const s of g.survivors) { s.has = d.pick(Object.keys(POCKET)); s.mind = d.pick(["gives", "trades", "keeps"]); }
    }
    for (const o of g.extra) if (/^(an?|the|some) /i.test(o.name) || (o.name.length > 26 && o.name.length === 28)) {   // names from before that was trimmed properly
      const kind = /^.*?\b(cabin|room|office|closet|store|locker|chapel|laundry|bathroom|washroom|freezer|pantry|berth|bay|shop|lab|galley|nook|quarters|bunk|booth|storage)\b/i.exec(o.name); o.name = roomName(o.name.length > 26 && kind ? kind[0] : o.name) || o.name;
    }
    g.junk ??= {};                       // what the player has made and kept, by the name it goes under: what it is, what it treats and whether it's standard
    g.stuff ??= []; g.about ??= {};      // ordinary things the player carries, and the ones they've put down, by place
    for (const id of ["heft", "shard"]) if (g.long === id || g.small.includes(id)) {   // from when a loose thing took up a slot
      g.stuff.push({ name: g.named[id] || "loose thing", big: id === "heft" }); if (g.long === id) g.long = null; g.small = g.small.filter(o => o !== id); delete g.load[id]; delete g.named[id];
    }
    if (!g.med2) { g.med2 = 1; g.meds.trauma = (g.meds.trauma || 0) * 3; }   // from before a trauma kit had three uses. The number is uses now
    if (!g.fight) { g.fight = 2; for (const e of g.groups) if (!mob(e) && e.hp) e.hp *= 2; }   // from before health was doubled
    g.laid ??= {};                       // kits and magazines the player has put down, by place
    g.walls ??= []; g.built ??= {};      // barricades the player has built, and how many each area has given up the makings of
    g.burnt ??= []; g.rotten ??= {}; g.rotseen ??= [];   // rot that's been burned off, rooms where the player has seen what it's holding, and patches they've met
    g.forced ??= {};                     // barricaded doors the player has come up against, and how far each one has given
    if (ship.rules.ship["power restart"]) g.power ??= { board: 0, reactor: 0, on: false };
    match(g); if (g.major) match(g.major, true);
    for (const s of [...g.survivors, g.dog].filter(Boolean)) if (!s.hurt) delete s.wound; else s.wound ||= ache(d, "slash", 0);
  }
  function fit(ship, g) {
    settle(ship, g);
    ship.base ??= ship.rooms.length;
    if (ship.rooms.length !== ship.base + g.extra.length || g.extra.some((r, i) => ship.rooms[ship.base + i] !== r)) { ship.rooms.length = ship.base; ship.rooms.push(...g.extra); }
    align(ship, g);
    return ship;
  }
  // ---------- rooms with two doors ----------
  // One of the two is always the one in use, and that's what r.door is: the door the player is at, or, from anywhere else, the
  // nearest one to them. Whatever is inside the room counts as being at that door, so none of the other rules has to ask.
  const exits = r => r.doors || [r.door], letter = (r, o = r.door) => r.doors ? "AB"[r.doors.findIndex(p => p.hx === o.hx && p.hy === o.hy)] || "" : "";
  function use(g, r, o) {
    r.door = o; if (g.room === r.id) { g.x = o.hx; g.y = o.hy; }
    for (const e of [...g.groups, ...g.bodies, ...(g.arrows || []), g.worm, g.major?.body]) if (e && e.room === r.id) { e.x = o.hx; e.y = o.hy; }
  }
  function align(ship, g) {
    ship.two ??= ship.rooms.filter(r => r.doors); if (!ship.two.length) return;
    const far = spread(ship, g, g.x, g.y), off = o => far[K(o.hx, o.hy)] ?? 999;
    for (const r of ship.two) use(g, r, g.room === r.id ? r.doors.find(o => o.hx === g.x && o.hy === g.y) || r.door : off(r.doors[1]) < off(r.doors[0]) ? r.doors[1] : r.doors[0]);
  }
  // a door the player could point at: they've stood in the hall by it, or been in the room
  const spied = (g, r, o) => !!g.seen[K(o.hx, o.hy)] || g.been.includes(r.id);
  const across = r => { const o = r.doors.find(p => p !== r.door), w = heading(o.hx - o.rx, o.hy - o.ry); return { o, way: w, m: Math.max(3, (Math.abs(o.rx - r.door.rx) + Math.abs(o.ry - r.door.ry)) * METRES) }; };
  // the patch of rot a place is in, if it's in one
  const rotAt = (ship, g, room = g.room, x = g.x, y = g.y) => (ship.rot || []).find(p => !g.burnt?.includes(p.id) && (room !== null ? p.room === room : !!p.tiles?.includes(K(x, y))));
  // ---------- seeing ----------
  const cleared = g => g.keys.includes(MIL) || !!(g.major?.with && !g.major.turned);   // the Major's there, or you have the card
  const SEAL = "storm seal";            // the demo's doors out of Crew Habitation and Command. Nothing aboard opens one.
  // Out on the hull, or in a room with no air, takes a suit that holds air. The space walk suit does for as long as it's worn.
  // The full military suit, which is the military armor and the sealed helmet worn together, is a light one: it holds AIR turns
  // of air, counted while they're somewhere without any, and it's full again as soon as they're back in air.
  const SUIT = "Space walk suit", AIR = 5, military = g => !g.keys.includes(SUIT) && g.body === "milarmor" && g.head === "helmet";
  const sealedUp = g => g.keys.includes(SUIT) || (military(g) && (g.thin || 0) < AIR);
  const open = (g, t) => t && t.lock !== SEAL && (!t.lock || g.opened[K(t.x, t.y)] || (t.lock === MIL ? cleared(g) : t.lock === SUIT ? sealedUp(g) : t.lock === OVR ? !!g.released : g.keys.includes(t.lock)));
  const present = g => g.major?.met && !g.major.dead && (g.major.with || (g.room !== null && g.major.room === g.room)) ? g.major : null;
  function sightline(ship, g, x, y) {
    const out = [[x, y]];
    for (const [dx, dy] of NEXT) for (let a = x + dx, b = y + dy; ship.tiles[K(a, b)]; a += dx, b += dy) { out.push([a, b]); if (!open(g, ship.tiles[K(a, b)])) break; }
    return out;
  }
  // can the player see that spot well enough to know what's lying there?
  const sees = (ship, g, x, y) => Math.abs(x - g.x) + Math.abs(y - g.y) <= CLEAR && sightline(ship, g, g.x, g.y).some(([a, b]) => a === x && b === y);
  function look(ship, g) {               // adds to the map
    const see = (x, y) => {
      g.seen[K(x, y)] = 1;
      for (const r of doorsAt(ship, x, y)) if (!g.known.includes(r)) g.known.push(r);
    };
    for (const [x, y] of sightline(ship, g, g.x, g.y)) {
      see(x, y);
      if (open(g, ship.tiles[K(x, y)])) for (const [dx, dy] of NEXT) if (ship.tiles[K(x + dx, y + dy)]) see(x + dx, y + dy);
    }
  }
  function doorsAt(ship, x, y) {
    if (!ship.byDoor) { ship.byDoor = {}; ship.rooms.forEach(r => r.host === undefined && exits(r).forEach(o => (ship.byDoor[K(o.hx, o.hy)] ||= []).push(r.id))); }
    return ship.byDoor[K(x, y)] || [];
  }
  function visible(ship, g) {            // which groups are in view right now
    const eyes = g.room === null || (g.hold && ship.rooms[g.room].host === undefined) ? new Set(sightline(ship, g, g.x, g.y).map(t => K(...t))) : new Set();
    // From inside a room, whatever stands in the hall right at its doorway is in view too, unless the door is held shut or built over.
    const doorway = g.room !== null && !(g.barred >= g.turn) && !(g.walls || []).some(w => w.door && w.room === g.room);
    return g.groups.filter(e => !e.gone && e.n && (e.room !== null ? e.room === g.room || (!!e.spotted && away(g, e) <= CLEAR && eyes.has(K(e.x, e.y))) : eyes.has(K(e.x, e.y)) || (doorway && e.x === g.x && e.y === g.y)));   // a Grabber you've made out can be seen in its doorway
  }
  const away = (g, e) => Math.abs(e.x - g.x) + Math.abs(e.y - g.y);
  const sight = (g, hall) => g.lit[hall] || g.halls[hall] === "burning" || (g.power?.on && g.halls[hall] !== "dark") ? 99 : g.halls[hall] === "dark" ? 2 : CLEAR;
  const clear = (ship, g, e) => e.sure || e.room !== null || !ship.tiles[K(e.x, e.y)].hall || away(g, e) <= sight(g, ship.tiles[K(e.x, e.y)].hall);

  const blockedUp = (g, r) => !!r.shut && (g.forced[r.id] || 0) < 2;   // still barricaded
  const plant = r => r && r.host === undefined ? { "power distribution": "board", "reactor control": "reactor" }[r.name.toLowerCase()] : undefined;
  const stretches = ship => { const p = ship.rules.ship["power restart"]; return p ? (p.by[ship.difficulty] || [p.lo])[0] : 0; };

  // ---------- distances ----------
  function spread(ship, g, x, y, only, also = []) { // steps from x,y to every open hall tile
    const far = { [K(x, y)]: 0 }, q = [[x, y]];
    for (const t of also) if (!(K(...t) in far)) { far[K(...t)] = 0; q.push(t); }
    for (let i = 0; i < q.length; i++) for (const [dx, dy] of NEXT) {
      const a = q[i][0] + dx, b = q[i][1] + dy, k = K(a, b);
      if (!(k in far) && (!only || only[k]) && open(g, ship.tiles[k])) { far[k] = far[K(...q[i])] + 1; q.push([a, b]); }
    }
    return far;
  }
  function route(ship, g, x, y) {
    const far = spread(ship, g, x, y, g.seen), path = [];
    let a = g.x, b = g.y;
    if (!(K(a, b) in far)) return null;
    while (far[K(a, b)] > 0) { const n = NEXT.map(([dx, dy]) => [a + dx, b + dy]).find(t => far[K(...t)] === far[K(a, b)] - 1); path.push(n); [a, b] = n; }
    return path;
  }
  const bearing = (g, x, y) => {
    const dx = x - g.x, dy = y - g.y;
    if (!dx && !dy) return "right here";
    return Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? "fore" : "aft") : dx < 0 ? "to port" : "to starboard";
  };
  // Fore is up on the map, always. The player also faces one way, so left, right and behind mean something.
  const SIDES = { fore: ["port", "starboard", "aft"], aft: ["starboard", "port", "fore"], port: ["aft", "fore", "starboard"], starboard: ["fore", "aft", "port"] };
  const heading = (dx, dy) => Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? "fore" : "aft") : dx < 0 ? "port" : "starboard";
  const facing = g => { const ahead = SIDES[g.face] ? g.face : "fore", [left, right, behind] = SIDES[ahead]; return { ahead, left, right, behind }; };
  const touching = (g, e) => e.gone || !e.n ? false : g.room !== null
    ? e.room === g.room || (g.hold && e.room === null && e.x === g.x && e.y === g.y)
    : e.room === null && away(g, e) <= 1;
  // a bolted door opens for someone standing on its own side
  const boltSide = (ship, t) => t.lock?.startsWith("bolt:") ? NEXT.map(([dx, dy]) => ship.tiles[K(t.x + dx, t.y + dy)]).find(n => n?.area === +t.lock.slice(5)) : null;
  // A door joins an area to one end of a long hall. Which name it goes by depends on the side you're on.
  const inside = (ship, t) => NEXT.map(([dx, dy]) => ship.tiles[K(t.x + dx, t.y + dy)]).find(n => n?.area)?.area;
  function beyond(ship, t, from) {
    const near = inside(ship, t), h = ship.halls[t.hall];
    return areaName(ship, from.area === near ? (h.a === near ? h.b : h.a) : near);
  }

  // ---------- the turn ----------
  function turn(ship, before, ask) {
    if (ask && typeof ask.item === "string" && ask.item && !Object.hasOwn(ITEM, ask.item) && !Object.hasOwn(KIT, ask.item) && ask.item !== "magazine" && !ask.object) ask = { ...ask, object: ask.item.toLowerCase(), item: "" };   // a reader that put the thing's name where its id goes
    const g = JSON.parse(JSON.stringify(before)), events = [], rolls = []; fit(ship, g);
    if (g.keys.includes("Command override")) g.keys = g.keys.map(k => k === "Command override" ? "Engineering keycard" : k);   // a save from before that key was renamed
    // who was in view when the turn started, and where, so the end of it can say what has changed. named: whoever the turn has already placed.
    const sawAt = new Map(visible(ship, g).map(e => [e.id, { x: e.x, y: e.y, room: e.room, near: touching(g, e) }])), named = new Set(); let placed = 0;
    const d = S.dice([ship.seed, ship.difficulty, "turn", ++g.turn].join("/"));
    const say = s => events.push(s);
    // The worm takes the Chief for a turn. Three worms eaten: a small thing, on 4 in 20. More, or the last area: the whole turn, on
    // 7 in 20. The roll is secret and has its own dice, so nothing else that's rolled moves. The player can also hand it the turn
    // ("yield"). While it has them the infected take no notice of the Chief. Survivors and the Major still do.
    // The first turn at each of those levels it asks for it, once, and never again.
    const wormLvl = stage(ship, g), gave = String(ask.do) === "yield" && wormLvl >= 2;
    const driven = wormLvl >= 2 && (gave || S.dice([ship.seed, ship.difficulty, "worm", g.turn].join("/")).int(1, 20) <= (wormLvl >= 3 ? 7 : 4)) ? wormLvl : 0;
    let ignored = false; const ignore = () => { if (!ignored) { ignored = true; say("The infected take no notice of you."); } };
    if (wormLvl >= 2 && !(g.asked >= wormLvl)) { g.asked = wormLvl;
      say(wormLvl >= 3 ? "Something asks you, from just behind your own thoughts, to let it drive when it needs to. Give it the word and it will. It won't ask again." : "Something asks you, from just behind your own thoughts, to let it have a hand now and then. Give it the word and it will. It won't ask again."); }
    if (driven) { g.driven = { turn: g.turn, full: driven >= 3, gave };
      say(gave ? (driven >= 3 ? "You let it have you. Your body does what it wants, and you watch." : "You let it have a hand. It does one small thing with it.") : driven >= 3 ? "The thing on your spine has you for this one. Your body does what it wants, and you watch." : "Your body does one small thing you didn't tell it to."); }
    const small = n => Math.max(-2, Math.min(2, Math.round(+n) || 0));
    const want = {
      go: String(ask.go || ""), do: String(ask.do || "none"), target: String(ask.target || ""), aim: String(ask.aim || ""), aims: ask.aims && typeof ask.aims === "object" ? ask.aims : {},
      skill: Math.max(ship.difficulty === "easy" ? 1 : -1, Math.min(3, Math.round(+ask.skill) || 0)), push: !!ask.push, quiet: !!ask.quiet, face: Object.hasOwn(SIDES, String(ask.face)) ? String(ask.face) : "",   // on Easy the character fills in what the player leaves out
      item: Object.hasOwn(ITEM, String(ask.item)) ? String(ask.item) : "", order: String(ask.order || ""), course: !!ask.course, bond: small(ask.bond), lead: small(ask.lead), plead: Math.max(0, small(ask.plead)), judged: !!ask.judged,
      kit: Object.hasOwn(KIT, String(ask.item)) ? String(ask.item) : "", mag: ask.item === "magazine", treat: String(ask.treat || ""), what: phrase(typeof ask.what === "string" ? ask.what : "", 240).replace(/^(you|i) /i, "").replace(/[.!]+$/, ""), effect: String(ask.effect || ""), idea: Math.max(0, Math.min(3, Math.round(+ask.idea) || 0)), gone: !!ask.gone, noise: Math.max(0, Math.min(2, Math.round(+ask.noise) || 0)), made: words(ask.made, 48).replace(/[()\[\]]/g, "").trim(), proper: !!ask.proper, parts: (Array.isArray(ask.parts) ? ask.parts : []).slice(0, 5).map(o => words(o, 60).toLowerCase()).filter(Boolean), object: words(ask.object, 64).toLowerCase().replace(/[^\p{L}\p{N}' -]/gu, "").replace(/^(an?|the|some) /, "").trim(), big: !!ask.big, ghost: !!ask.ghost, fast: !!ask.fast, meters: Math.max(0, Math.min(300, +ask.meters || 0)), safe: !!ask.safe, cond: !!ask.cond || /\b(only if|unless|identify (it |them )?first|if (it|they|that)( is|'s| are|'re)?( not|n't)? )/i.test(String(ask.what || "")), outside: !!ask.outside, listen: !!ask.listen, peek: !!ask.peek, proof: Object.hasOwn(PAPER, String(ask.proof)) ? String(ask.proof) : "",
    };
    if (g.choke >= g.turn) want.skill = Math.max(-1, want.skill - 1);   // CS gas, and no mask
    if (g.stim >= g.turn) want.skill = Math.min(3, want.skill + 1);   // a stimulant: everything, one better
    let ticks = 0, cut = false, won = null, walked = 0, swung = false, dodged = false, watching = false, gasped = false, toward = "";
    g.trail = [[g.x, g.y]]; g.sounds = [];
    const known = new Map(visible(ship, g).map(e => [e.id, clear(ship, g, e) ? 2 : 1]));
    const here = r => ship.rooms[r], strong = has(g, "Strength") ? 1 : 0, tireless = has(g, "Stamina") ? 1 : 0;
    const still = () => !walked && ["none", "wait", "hide"].includes(want.do);

    const has2 = id => carried(g).includes(id), suited = () => sealedUp(g), masked = () => suited() || !!ITEM[g.head]?.sealed;
    // ---------- barricades the player builds ----------
    // One stands on a tile of hall, or across the door of a room. up is how much more it takes. Everything that comes to one
    // has its own way of dealing with it, and that's all in meets().
    const wallAt = (x, y) => g.walls.find(o => o.room === null && o.x === x && o.y === y), wallOn = (id, D) => { const r = here(id), at = D || r.door; return g.walls.find(o => o.room !== null && o.room === id && (!r.doors || (o.x === at.hx && o.y === at.hy))); };
    const besideWall = () => g.room !== null ? wallOn(g.room) : NEXT.map(([dx, dy]) => wallAt(g.x + dx, g.y + dy)).find(Boolean);
    function wreck(o) {
      g.walls = g.walls.filter(p => p !== o);
      if (g.hold && g.room === null && g.halls[ship.tiles[K(g.x, g.y)].hall] !== "wreckage") g.hold = false;
    }
    const DOORISH = /\b(door|hatch|bulkhead|lock|locks|bolt|latch)\b/i;
    // Shutting a door and fastening it. p is how well, 1 to 3. It always gives in the end: a crowd is through in two to four turns, a couple of them in twice that.
    function latch(p, how = "") {
      const room = here(g.room), old = wallOn(room.id, room.doors ? { hx: g.x, hy: g.y } : undefined), other = room.doors && !wallOn(room.id, across(room).o) ? ` The other door, ${numOf(ship, room.id)}${letter(room, across(room).o)}, is still open.` : "";
      if (old) { if (old.braced) return say("That door's shut and fastened already."); old.braced = 1; old.up += p > 1 ? 1 : .5; g.hold = false; return say(how || "That goes on top of what's already holding the door."); }
      g.walls.push({ room: room.id, x: g.x, y: g.y, up: p + .5, door: 1 }); g.hold = false; g.barred = 0;
      say((how || (p > 1 ? "The door's shut and fastened, and it'll take them some work to get it open." : "The door's shut. It won't stay that way long.")) + other);
    }
    function meets(e, o) {               // true if it gets past
      if (o.door) return pounds(e, o);
      const far = Math.abs(g.x - o.x) + Math.abs(g.y - o.y), near = far <= 5, tell = (k, msg) => { if (near && !(o.told ||= []).includes(k)) { o.told.push(k); say(msg); } };
      switch (e.kind) {
        case "licker": tell("licker", "The Licker goes up the wall and over the top of your barricade without slowing down."); return true;
        case "hunter": return true;
        case "worms": tell("worms", "The worms come through your barricade by every gap there is."); return true;
        case "tank": case "goliath":
          wreck(o); e.stun = Math.max(e.stun, g.turn); if (near) say(`${cap(the(e))} goes straight through your barricade, and there isn't one any more.`); return false;
        case "boomer": {
          if (!e.awake) return false;
          wreck(o); const took = burst(e); if (near) say(`The Boomer pushes up against your barricade and goes up${took}. The barricade goes with it, in pieces, down the hall.`);
          if (far <= 3 && !(want.skill > 0 && (dodged || want.safe || g.hold)) && d.roll() < (g.hold ? .25 : .5)) hurt("One of the pieces finds you.", false, "blast");
          return false;
        }
        case "horde": case "legion": {
          e.jam = g.turn; if (!e.awake || o.hit === g.turn) return false;
          o.hit = g.turn; o.up -= e.kind === "legion" ? (e.n > 5 ? 2 : 1) : e.n > 2 ? 1 : .5;
          if (o.up > 0) { if (near) say(`${cap(the(e))} piles up against your barricade${e.kind === "legion" ? ", all pushing on the same breath" : ""}. ${o.up > 2 ? "It holds." : "It holds, and it's starting to give."}`); return false; }
          wreck(o); if (near) say(`Your barricade goes over. ${cap(the(e))} comes across it.`); return false;
        }
        default: tell(e.kind, `${cap(the(e))} stops at your barricade.`); return false;
      }
    }
    // What each of them does to a door that's only shut. The player always hears it, and always hears it give.
    function pounds(e, o) {
      if (!e.awake && e.kind !== "hunter") return false;
      const who = cap(the(e)), many = e.n > 1;
      switch (e.kind) {
        case "hunter": return true;      // it never needed the door
        case "worms": if (!o.told) { o.told = 1; say("The worms come in under the door and around the edges of it."); } return true;
        case "tank": case "goliath": wreck(o); e.stun = Math.max(e.stun, g.turn); say(`${who} comes through the door, and takes the frame with it.`); return false;
        case "boomer": { wreck(o); const took = burst(e); say(`Something swollen leans on the other side of the door and goes up${took}. The door goes with it.`); return false; }
        case "licker": case "horde": case "legion":
          if (o.hit === g.turn) return false;
          o.hit = g.turn; o.up -= e.kind === "horde" && e.n < 3 ? .5 : e.kind === "legion" && e.n > 5 ? 2 : 1;
          if (o.up > 0) { say(e.kind === "licker" ? `Claws rake down the other side of the door. It holds${o.up <= 1 ? ", and the metal's starting to bend" : ""}.` : `${many ? "They're" : "It's"} at the door, pushing${many ? " together" : ""}. It holds${o.up <= 1 ? ", and it's starting to give" : ""}.`); return false; }
          wreck(o); e.stun = Math.max(e.stun, g.turn); say(`The door gives. It comes open, and ${many ? "they're" : "it's"} right there.`); return false;
        default: if (!(o.told2 ||= []).includes(e.kind)) { o.told2.push(e.kind); say(`${who} stops on the other side of the door.`); } return false;
      }
    }
    // Which way it has to face: where they say, or toward whatever is coming, or back the way they came.
    function side2() {
      const free = NEXT.map(([dx, dy]) => ({ x: g.x + dx, y: g.y + dy, way: heading(dx, dy) })).filter(t => ship.tiles[K(t.x, t.y)] && open(g, ship.tiles[K(t.x, t.y)]) && !wallAt(t.x, t.y)), far = spread(ship, g, g.x, g.y);
      const e = g.groups.filter(o => o.n && !o.gone && o.awake && o.room === null && far[K(o.x, o.y)] <= 14 && (inView(o) || far[K(o.x, o.y)] <= 10)).sort((a, b) => far[K(a.x, a.y)] - far[K(b.x, b.y)])[0], from = e && spread(ship, g, e.x, e.y), last = g.trail.filter(Boolean).at(-2);
      return { e, dist: e ? far[K(e.x, e.y)] : 99, at: (want.face && free.find(t => t.way === want.face)) || (e && free.slice().sort((a, b) => from[K(a.x, a.y)] - from[K(b.x, b.y)])[0]) || (last && free.find(t => t.x === last[0] && t.y === last[1])) || free.find(t => t.way === g.face) || free[0] };
    }
    const across2 = r => across(r);
    function build() {
      const room = g.room === null ? null : here(g.room), t = ship.tiles[K(g.x, g.y)];
      if (g.groups.some(o => touching(g, o) && o.awake)) return say("Not with them on you.");
      if (room && room.host !== undefined) return say("There's no way to block that door from in here.");
      const shut = room && wallOn(room.id)?.door ? wallOn(room.id) : null;   // a door that's only shut can still be stacked up against
      if (room && !shut && wallOn(room.id)) return say(room.doors && !wallOn(room.id, across2(room).o) ? `This door's blocked already. The other one, ${numOf(ship, room.id)}${letter(room, across2(room).o)}, isn't.` : "The door's blocked already.");
      const S2 = side2(), ends = t.hall ? NEXT.map(([dx, dy]) => [1, 2].map(k => ship.tiles[K(g.x + dx * k, g.y + dy * k)]?.area).find(Boolean)).find(Boolean) : t.area, area = room ? room.area : ends;
      if (!area || ship.rules.areas[area].empty) return say("There's nothing out here to build with. The areas at either end of the hall have plenty.");
      if (!room && !S2.at) return say("There's nowhere here to put it that isn't blocked already.");
      if (!room && g.groups.some(o => o.n && !o.gone && o.room === null && o.x === S2.at.x && o.y === S2.at.y)) return say("They're standing where it would have to go.");
      const most = (p => p ? (p.by[ship.difficulty] || [p.lo])[0] : BUILD[ship.difficulty] ?? 3)(ship.rules.ship["build with"]);
      if ((g.built[area] || 0) >= most) return say("Everything around here that's heavy enough has already gone into the last one.");
      const help = (M?.with && !M.turned) || g.survivors.some(p => p.with && !p.dead), late = !room && S2.dist <= 2;
      let up = [1, 3, 4, 6, 6][want.skill + 1] + (help ? 1 : 0) + (framed() || strong ? 1 : 0); if (late) up = Math.max(1, Math.floor(up / 2));
      g.built[area] = (g.built[area] || 0) + 1; ticks += help || framed() ? 1 : 2; clatter(want.skill > 0 ? 1 : 2);
      if (shut) { up += shut.up; g.walls = g.walls.filter(p => p !== shut); }
      g.walls.push(room ? { room: room.id, x: g.x, y: g.y, up } : { room: null, x: S2.at.x, y: S2.at.y, up });
      say(`You drag together what's heavy enough and stack it ${room ? "against " + (room.doors ? "door " + numOf(ship, room.id) + letter(room) : "the door") : "across the hall, " + bearing(g, S2.at.x, S2.at.y)}.${help ? " It goes faster with somebody on the other end." : ""}${late ? " They're on it before you've finished." : want.skill < 0 ? " It leans, and it won't take much." : want.skill > 0 ? " It's braced against the walls, and it'll take some shifting." : ""}`);
    }

    // ---------- noise ----------
    // One noise a turn, the loudest. Soft reaches 12 m and only brings them over to look. Loud pulls whatever is inside
    // 12 m, and from there out to 21 it brings them over to look. Meters go by the halls, and a locked door stops it.
    const reach = (name, usual) => { const p = ship.rules.ship[name]; return (p ? (p.by[ship.difficulty] || [p.lo])[0] : usual) / METRES; };
    let din = null;
    const clatter = (loud, at) => { if (loud > (din?.loud || 0)) din = { loud, x: at ? at.x : g.x, y: at ? at.y : g.y, room: at ? at.room ?? null : g.hold ? null : g.room }; };
    const inView = e => visible(ship, g).includes(e), mateOf = e => g.groups.find(o => o.id === e.mate && o.n && !o.gone);
    function hear() {
      if (!din || g.over) return;
      const f = spread(ship, g, din.x, din.y), near = reach("soft noise", 12), out = din.loud > 1 ? reach("loud noise", 21) : near;
      rolls.push(`Noise: ${din.loud > 1 ? "loud" : "soft"}`);
      for (const e of g.groups) {
        const far = f[K(e.x, e.y)];
        if (e.kind === "licker" && !e.gone && e.n && far <= out && !touching(g, e)) e.last = { x: din.x, y: din.y, room: din.room };   // it goes by what it feels, so a noise is where it comes, even if you freeze
        if (e.kind === "grabber") { if (din.loud > 1 && far <= out && !e.gone && e.n && e.room !== g.room && !inView(e)) shift(e, din, f); continue; }
        if (e.awake || e.gone || !e.n || e.choir || KIND[e.kind].boss || e.deaf >= g.turn || touching(g, e) || !(far <= out) || (!(din.loud > 1 && far <= near) && d.roll() >= KIND[e.kind].ear)) continue;
        if (din.loud > 1 && far <= near) pull(e, far); else look2(e, din, far);
      }
    }
    // A Grabber doesn't come to a noise. It changes rooms, to one closer to where the noise was, and waits there.
    function shift(e, at, f) {
      const far = o => f[K(o.x, o.y)] ?? 99, own = spread(ship, g, e.x, e.y), R = ship.rooms.filter(r => r.host === undefined && !r.boss && !r.shut && !r.doors && !["start", "exit"].includes(r.flag) && ![ship.major, g.room, e.room].includes(r.id) && !vented(g, r.id) && !ship.rules.areas[r.area].empty && own[K(r.door.hx, r.door.hy)] <= 5
        && !g.groups.some(o => o.n && !o.gone && o.room === r.id) && !g.survivors.some(o => !o.dead && o.room === r.id) && far({ x: r.door.hx, y: r.door.hy }) < far(e)).sort((a, b) => far({ x: a.door.hx, y: a.door.hy }) - far({ x: b.door.hx, y: b.door.hy }))[0];
      if (!R) return;
      const way = bearing(g, R.door.hx, R.door.hy); rolls.push("A Grabber: changes rooms");
      Object.assign(e, { room: R.id, x: R.door.hx, y: R.door.hy, hint: 0, spotted: false, sure: false, awake: false, sight: null }); known.delete(e.id);
      if (spread(ship, g, g.x, g.y)[K(e.x, e.y)] <= 10) say(`You hear one door open and another one close, ${way === "right here" ? "very close" : way}.`);
    }
    function look2(e, at, far) {         // it wanders over to see, and stays wherever that leaves it
      e.seek = { x: at.x, y: at.y, room: at.room ?? null, until: g.turn + 9 };
      if (far !== undefined) rolls.push(`${cap(crowd(e))}, ${far * METRES} m off: goes to look`);
    }
    // Being pulled isn't always a rush. A d3 says which: 1 attack, 2 regroup, 3 ambush. If there's nobody to regroup with
    // it waits somewhere instead, and the other way round. If it can do neither, it attacks.
    function pull(e, far) {
      if (driven || e.awake || e.kind === "grabber") return;
      e.awake = true; e.seek = e.plan = e.lair = null; e.set = false;
      if (KIND[e.kind].boss || e.choir || touching(g, e)) return;
      const r = d.int(1, 3), it = cap(crowd(e)), many = e.n > 1, seen = inView(e);
      const join = () => {
        const f = spread(ship, g, e.x, e.y), to = g.groups.filter(o => o !== e && o.n && !o.gone && !o.choir && !KIND[o.kind].boss && !["screamer", "grabber"].includes(o.kind) && !touching(g, o) && f[K(o.x, o.y)] <= 7).sort((a, b) => f[K(a.x, a.y)] - f[K(b.x, b.y)])[0];
        if (!to) return false;
        e.plan = "regroup"; e.mate = to.id; e.until = g.turn + 6; if (seen) say(`${it} ${many ? "see you and fall" : "sees you and falls"} back.`); return true;
      };
      const lurk = () => {
        const at = !["tank", "screamer"].includes(e.kind) && lairFor(e); if (!at) return false;
        e.plan = "ambush"; e.lair = at; e.until = g.turn + 8; if (seen) say(`${it} ${many ? "see you, and then they're" : "sees you, and then it's"} gone from sight.`); return true;
      };
      if (r === 2) join() || lurk(); if (r === 3) lurk() || join();   // the other one, if the first can't be done
      rolls.push(`${it}${far === undefined ? "" : ", " + far * METRES + " m off"}: ${r} of 3, ${e.plan || "attack"}`);
    }
    function lairFor(e) {                // somewhere between it and the player, close, and out of sight
      const f = spread(ship, g, g.x, g.y), eyes = new Set(g.room === null || g.hold ? sightline(ship, g, g.x, g.y).map(t => K(...t)) : []);
      let x = e.x, y = e.y, best = null; if (f[K(x, y)] === undefined) return null;
      for (;;) {
        const k = K(x, y); if (f[k] >= 1 && !eyes.has(k) && !airless(ship, ship.tiles[k]) && f[k] <= 5) best = { x, y };
        if (!f[k]) break;
        const n = NEXT.find(([dx, dy]) => f[K(x + dx, y + dy)] === f[k] - 1); x += n[0]; y += n[1];
      }
      if (best) return best;
      const own = spread(ship, g, e.x, e.y);   // or the nearest corner that's out of sight
      return Object.keys(own).filter(k => own[k] <= 3 && f[k] > 1 && f[k] <= 8 && !eyes.has(k) && !airless(ship, ship.tiles[k])).sort((a, b) => own[a] - own[b] || f[a] - f[b]).map(k => ({ x: ship.tiles[k].x, y: ship.tiles[k].y }))[0] || null;
    }
    function pounce(e) {                 // walking into it. Somebody careful sees it first.
      const ready = watching || (want.quiet && want.skill > 0) || has(g, "Senses"), it = crowd(e);
      e.plan = e.lair = null; e.set = false; e.sure = true; known.set(e.id, 2); e.touch = ready ? g.turn : g.turn - 1;
      say(ready ? `You make out ${it} before ${e.n > 1 ? "they move" : "it moves"}, waiting for you.` : `${cap(it)} ${e.n > 1 ? "were" : "was"} waiting for you.`);
    }

    const lob = id => { if (--g.load[id] <= 0) { delete g.load[id]; if (g[ITEM[id].slot] === id) g[ITEM[id].slot] = null; g.small = g.small.filter(o => o !== id); } };   // one used
    // ---------- what an injury takes away until it's treated, or a stimulant covers it ----------
    const limp = part => !(g.stim >= g.turn) && g.wounds.some(w => w.part === part), oneArm = () => !(g.stim >= g.turn) && g.wounds.some(w => w.is === "bone" && w.part === "arm");
    const framed = () => g.body === "frame" && g.load.frame > 0;
    function harm(s, cause) {            // a survivor, or the dog. The second one kills
      if (!s.hurt) { s.hurt = true; s.wound = ache(d, cause, 0); return; }
      s.dead = true; s.with = false; delete s.wound;
      if (s.has) g.bodies.push({ room: g.room, x: g.x, y: g.y, item: s.has, who: s.name });
    }
    function hurt(why, soft, cause = "slash") {   // every hit is one step down. soft gets under armor
      if (g.over) return;
      const plate = !soft && ["body", "head"].map(s => g[s]).find(id => id && ITEM[id].stops && g.load[id] > 0);
      if (plate) { g.load[plate]--; return say(`${why} Your ${ITEM[plate].name} takes it${g.load[plate] ? "" : ", and it won't take another"}.`); }
      g.health--;
      if (g.health) { const w = ache(d, cause, g.wounds.length); g.wounds.push(w); return say(`${why} You're ${HEALTH[g.health]} now: ${sign(w)}.`); }
      say(`${why} It kills you.`); g.over = "dead";
    }
    const how2 = e => ({ tank: "crush", goliath: "crush", boomer: "blast" }[e.kind] || "slash");
    function land(e, why) {              // a hit lands on you, or on somebody with you
      if (dogHere() && g.dog.with && e.kind !== "hunter" && e.touch !== null && e.touch < g.turn - 1 && d.roll() < .12) {   // only ever something the player has already had in front of them
        harm(g.dog, how2(e)); return say(g.dog.dead ? `${cap(the(e))} gets the dog. The dog is dead.` : `${cap(the(e))} gets hold of the dog. It's hurt, and still on its feet.`);
      }
      const pals = g.survivors.filter(s => s.with && !s.dead).concat(M?.with && !M.turned ? [M] : []), one = pals.length && d.roll() < (e.kind === "hunter" ? 1 : .3) ? d.pick(pals) : null;
      // the Major looks after the Major, better when used to acting alone
      const pal = one === M && M && e.kind !== "hunter" && d.roll() > (M.lead > RELIANT ? .8 : M.lead < INDEPENDENT ? .2 : .4) ? null : one;
      if (!pal) {
        if (driven) return ignore();
        if (M?.with && !M.turned && e.kind !== "worms" && M.bond >= CLOSE && d.roll() < (M.bond >= ATTACHED ? .55 : .4)) return hitMajor("The Major gets between you and it.", 0, how2(e));
        return hurt(why, e.kind === "worms", how2(e));
      }
      if (pal === M) return hitMajor(`${cap(the(e))} gets to the Major.`, 0, how2(e));
      harm(pal, how2(e)); say(pal.dead ? `${cap(the(e))} gets ${pal.name}. ${pal.name} is dead.` : `${cap(the(e))} gets hold of ${pal.name}. ${pal.name} is hurt but still up: ${sign(pal.wound)}.`);
    }

    const dogHere = () => g.dog && !g.dog.dead && (g.dog.with || (g.room !== null && g.dog.room === g.room));
    const hauled = () => g.hauler && (g.hauler.with || (g.room !== null && g.hauler.room === g.room));
    const bulk = id => ["long", "body", "shield"].includes(ITEM[id].slot) ? 3 : 1;     // ten small things, or three long ones
    function find2(R) {                  // what can be seen from the door of a room that has one of these in it
      if (!R.rare || g.rare[R.id] || !["dog", "hauler", "frame"].includes(R.rare)) return;
      g.rare[R.id] = 1;
      if (R.rare === "dog") { if (vented(g, R.id)) return; g.dog = { room: R.id, with: false, hurt: false, dead: false, hush: false, growled: [] }; return say("There's a dog in here, alive. It watches you come in."); }
      if (R.rare === "hauler") { g.hauler = { room: R.id, with: false, block: false, cargo: [] }; return say("A cargo robot is parked in here, waist-high, on treads, with one green light on."); }
      (g.left["r" + R.id] ||= []).push(["frame", ITEM.frame.rounds]); say("A powered work frame is standing in here, open at the front, the kind a loader climbs into.");
    }
    function lead(id) {                  // telling the dog or the hauler what to do
      const o = id === "d1" ? g.dog : g.hauler, name = id === "d1" ? "dog" : "hauler";
      if (id === "d1" ? !dogHere() : !hauled()) return say("There's nothing here to tell.");
      ticks = Math.max(ticks, 1);
      if (want.do === "follow") { if (o.with) return say(`The ${name} is with you already.`); Object.assign(o, { with: true, room: null, block: false }); if (id === "d1" && !o.growled.includes("you")) { o.growled.push("you"); return say("The dog growls at you, low, and then comes along anyway."); } return say(id === "d1" ? "The dog comes with you." : "The hauler unlocks its treads and rolls after you, slow and loud."); }
      if (want.do === "stay") {
        if (g.room === null) return say(`There's nowhere out here to leave the ${name}.`);
        Object.assign(o, { with: false, room: g.room, block: id === "h1", at: K(g.x, g.y) }); return say(id === "d1" ? "The dog lies down where you tell it to." : "The hauler rolls into the doorway and stops there, filling most of it.");
      }
      if (id === "d1") { o.hush = true; return say("The dog goes quiet, and stays that way."); }
      say("The hauler blinks its light at you.");
    }
    function hound() {                   // it growls at carriers, and at the player. Nothing ever says why.
      const o = g.dog; if (g.over || !dogHere() || !o.with) return;
      if (want.target === "d1" && want.do === "follow") return;
      const s = g.survivors.find(p => p.sick && !p.dead && (p.with || (g.room !== null && p.room === g.room)) && !o.growled.includes(p.id));
      if (s) { o.growled.push(s.id); return say(`The dog growls at ${s.name}.`); }
      if (o.hush) return;
      const near = visible(ship, g).filter(e => !e.awake && !(e.kind === "licker" && e.room !== null && e.room !== g.room));
      if (near.length && d.roll() < .35) { near.forEach(e => { e.awake = true; }); say("The dog barks at what's in front of you."); }
    }

    // ---------- when an enemy goes down ----------
    // Everything carries one small thing, and a whole horde carries one between them. What it is comes out when
    // it's searched. Crushed or burned, it's gone.
    function fall(e, gone) {
      e.n = 0;
      if (e.choir) return;
      if (KIND[e.kind] && !(g.cards ||= []).includes(e.kind)) g.cards.push(e.kind);   // the first of its kind to go down this run: the page shows its card
      const boss = KIND[e.kind].boss, at = { room: e.room ?? g.room, x: e.x, y: e.y };
      if (!mob(e)) g.down++;
      if (!boss) return gone ? undefined : void g.bodies.push({ ...at, ...(e.kind === "boomer" && { wet: 1 }) });
      if (gone && e.kind === "worms") return say("The knot at the center of it goes with the rest.");
      g.worm = { ...at, kind: e.kind };
      say(`${cap(the(e))} is dead. ${e.kind === "worms" ? "The knot at the center of it" : e.kind === "legion" ? "The one long worm that ran through all of them" : "The worm inside it"} is still alive.`);
      if (e.kind === "choir") { g.groups.forEach(o => { if (o.choir) o.n = o.choir = 0; }); say("The scream stops. Everything it was holding up drops, and stays down."); }
    }
    // Every five of Legion that go down, it stops and closes up, and there's a body worth searching.
    const thin = (e, k, gone) => { k = Math.min(e.n, k); const was = Math.ceil(e.n / 5); e.n -= k; g.down += k; if (e.kind === "legion" && e.n) for (let i = was - Math.ceil(e.n / 5); i > 0; i--) { e.reform = g.turn; if (!gone) g.bodies.push({ room: e.room ?? g.room, x: e.x, y: e.y }); } if (!e.n) { if (e.kind === "legion") ends.push([e, gone]); else fall(e, gone); } return k; };
    // Harm to a crowd. It goes into the nearest one, and whatever is left over goes into the next.
    const hew = (e, k, gone) => { let dead = 0, front = e.front; while (k > 0 && dead < e.n) { const h = front ?? (d.roll() < .5 ? 2 : 3); front = undefined; if (k >= h) { k -= h; dead++; } else { front = h - k; k = 0; } } const got = dead ? thin(e, dead, gone) : 0; if (e.n && front !== undefined) e.front = front; else delete e.front; return got; };
    // Legion goes down after whatever finished it has been told
    const ends = [], finish = () => { for (const [e, gone] of ends.splice(0)) { const i = events.findLastIndex(t => t.includes("the last of that group")); if (i >= 0) events[i] = events[i].replace("That was the last of that group", "That was the last of them").replace("there's nobody left of that group", "there's nobody left of them"); fall(e, gone); } };
    // How hard a hit has to be to stop one of them. It goes by how it's coming: fast takes a real hit, and one that's covering
    // itself soaks it up and can't be stopped by a hit at all. The Tank and the bosses take one more.
    const stops = (e, k, ease = 0) => e.twist !== 2 && k >= (e.twist === 1 ? 3 : 2) + (e.kind === "tank" || KIND[e.kind].boss ? 1 : 0) - ease;
    const STAGE = [" It's barely holding together, and still up.", " It's badly hurt, and still up.", " It's hurt, and still up."];
    function wound(e, k, how, gone, hit) {   // hit is there when it was a weapon in somebody's hands. A blast stops anything.
      const was = e.stun >= g.turn, held = !hit || stops(e, k, hit.ease || 0); e.hp -= k; if (held) e.stun = Math.max(e.stun, g.turn);
      if (e.hp > 0) say(`${how}${STAGE[stage3(e)]}${was || !e.awake || e.kind === "hunter" ? "" : held ? " It stops where it is." : e.twist === 2 ? " It takes it on its guard and doesn't stop." : " It doesn't stop."}`); else { say(KIND[e.kind].boss ? how : `${how} It goes down and doesn't get up.`); fall(e, gone); }
      if (e.kind === "hunter" && e.n) vanish(e, "It's back up in the dark before you can hit it again, and it's bleeding.");
    }
    const stage3 = e => e.hp * 4 <= KIND[e.kind].hp ? 0 : e.hp * 2 <= KIND[e.kind].hp ? 1 : 2;
    function vanish(e, why) { e.gone = d.int(6, 10); e.room = null; e.touch = null; e.sight = null; say(why); }
    function burst(e) {                  clatter(2, { x: e.x, y: e.y, room: e.room });   // a Boomer going up takes two of whatever is packed in with it
      let k = 0;
      for (const o of g.groups) if (o !== e && mob(o) && !o.choir && o.n && o.room === e.room && Math.abs(o.x - e.x) + Math.abs(o.y - e.y) <= 1 && k < (o.jam >= g.turn - 1 ? 3 : 2)) k += thin(o, (o.jam >= g.turn - 1 ? 3 : 2) - k);
      fall(e);
      return k ? `, taking ${k} of the infected with it` : "";
    }

    // ---------- the player's side of a fight ----------
    const plated = e => ["tank", "goliath"].includes(e.kind), beast = e => !!KIND[e.kind].boss;
    function strike(e, id, loose) {
      if (e.room === null && (e.x !== g.x || e.y !== g.y)) toward = heading(e.x - g.x, e.y - g.y);
      const W = loose || (framed() && !ITEM[id]?.gun ? { name: "work frame", mod: [2], blade: 1, press: 1 } : ITEM[id]) || {}, gun = !!W.gun, near = touching(g, e), dist = away(g, e);
      // The grade of the move is the harm it does: 1 misses, 2 grazes for 1, and 3, 4 and 5 do 3, 4 and 5. A hurt arm, or arms
      // being held, can take the grade down. Then the weapon adds or takes away for the distance, at most 2 in all.
      let s = W.press ? Math.max(0, want.skill) : want.skill;
      if (W.slot === "long" && want.skill < 2 && limp("arm")) s--;
      if (W.brace && !g.hold && (walked || want.skill < 1)) { say("It isn't braced on anything, and it climbs away from you."); s = -1; }
      if (g.grip && W.slot === "long" && want.skill < 2) s--;   // nothing long comes round with your arms held
      e.awake = true; e.plan = e.seek = null;
      if (!want.aim && Object.hasOwn(want.aims, e.kind)) want.aim = want.aims[e.kind];   // a short line goes for the same place as last time
      if (!gun && !(want.quiet && want.skill > 0)) clatter(1);
      const band = near ? 0 : dist <= 4 ? 1 : 2, worth = W.short && dist === 4 ? 0 : W.once ? -1 : W.mod ? W.mod[Math.min(band, W.mod.length - 1)] : id ? 0 : -2;
      const mod = Math.max(-2, Math.min(2, worth + (gun ? 0 : strong))), harm2 = s < 0 ? 0 : Math.max(0, (s === 0 ? 1 : s + 2) + mod), hit = { ease: W.loud && !gun && !W.press ? 1 : 0 };
      if (!gun) swung = true;             // close enough to swing is close enough to be hit back
      const arm = gun ? "Your shot" : "Your swing";
      // A military gun with its rounds' tags off goes through plating, at a grade lower. Nothing else that fires bullets does.
      const through = gun && id && tagOff(g, id) && s - 1 >= 0 ? Math.max(0, (s - 1 === 0 ? 1 : s + 1) + mod) : 0;
      if (W.reach && !near) return say(`The ${W.name} has to be pressed right against something.`);
      if (W.once && want.skill < 2 && !["horde", "legion", "licker", "screamer", "boomer", "grabber"].includes(e.kind)) return say(`The ${W.name} does nothing to ${the(e)}.`);
      if (W.fire) return torch(e, s, harm2);
      if (W.press && e.kind === "goliath") return wound(e, harm2, "You get two of its plates in the frame's hands and fold them the wrong way.", false, hit);
      if (W.press && e.kind === "tank") return wound(e, harm2, "You take the Tank by the front of it and put it into the deck.", false, hit);
      // things that hold or stagger and don't do any harm
      if (W.shock || W.knock) {
        if (s < 0) return say(`${arm} doesn't connect.`);
        if (plated(e) || (W.shock && beast(e)) || (W.knock > 2 && beast(e)) || e.kind === "worms" || e.kind === "choir") return say(`The ${W.name} does nothing to ${the(e)}.`);
        if (e.kind === "boomer" && W.knock === 2 && !near) return say(`The Boomer goes up${burst(e)}, well short of you.`);
        won = e.id;
        const spiked = W.knock && rotAt(ship, g, e.room, e.x, e.y)?.spikes;   // the player's side of the spikes
        if (spiked && W.knock === 2) { if (mob(e)) { thin(e, 1); return say(`The round takes one of them off its feet and onto the spikes, and it stays there.${e.n ? " Still up: " + crowd(e) + "." : ""}`); } return wound(e, 2, `The round puts ${the(e)} down on the spikes.`); }
        if (mob(e) && e.n > 1) {   // one of them, not the crowd
          if (W.knock > 2) { thin(e, 1); return say(`The restraint wraps one of them up where it stands. Still up: ${crowd(e)}.`); }
          return say(`You put one of them on the deck${W.shock ? ", twitching" : ""}. It'll be up again.`);
        }
        e.stun = Math.max(e.stun, g.turn + (W.knock || 1)); e.twist = 0;   // whatever it was covering, it isn't now
        return say(W.shock ? `The baton puts ${the(e)} on the deck, twitching.` : W.knock > 2 ? `The restraint wraps ${the(e)} up where it stands. It's not going anywhere for a while.` : `The round takes ${the(e)} off its feet.`);
      }
      if (W.pierce) {
        if (s < 0) return say("The rocket goes wide and takes a piece out of the ship.");
        if (mob(e)) { const k = thin(e, 5); return say(`It goes through ${k} of them${e.n ? ". Still up: " + crowd(e) : " and there's nobody left of that group"}.`); }
        if (e.kind === "worms") return say("It goes straight through the worms and out the other side. They close up.");
        if (e.kind === "boomer") { say(`The Boomer goes up${burst(e)}.`); return near ? hurt("You're far too close to it.", false, "blast") : undefined; }
        return wound(e, W.pierce, `It goes in one side of ${the(e)} and out the other.`);
      }
      if (mob(e)) {
        if (s < 0) { if (W.burn) say("The miss burns into the wall, and something behind it starts to hiss."); return say(gun ? "Your shot goes wide." : "You don't connect."); }
        const k = harm2 ? harm2 + (W.more || 0) : 0;
        if (W.arrow) g.arrows.push({ room: e.room, x: e.x, y: e.y });
        if (k < 1) return say(gun ? "You hit one of them, and it doesn't slow down." : "You catch one and knock it back, but it's still up.");
        won = e.id; const was = e.n, got = hew(e, k);
        if (e.n && (W.pins || (e.n === 1 && was === 1 && stops(e, k, hit.ease)))) e.stun = Math.max(e.stun, g.turn);   // a hit stops one of them. It doesn't stop a crowd
        const other = got && e.n && e.front ? e.n > 1 ? " Another one's hurt." : " That one's hurt." : "";
        if (!got) return say(`You hurt ${e.n > 1 ? "one of them" : "it"}, and it's still up.${W.pins ? " The rest go flat and stay there." : e.n === 1 && e.stun >= g.turn ? " It stops where it is." : ""}`);
        return say(`You put ${count(got, "of them", "of them")} down${e.n ? ". Still up: " + crowd(e) : ". That was the last of that group"}.${other}${W.pins && e.n ? " The rest go flat and stay there." : ""}`);
      }
      const miss = () => { say(gun ? `Your shot does nothing to ${the(e)}.` : `You go for ${the(e)} and it doesn't slow it down.`); if (W.burn) say("The miss burns into the wall, and something behind it starts to hiss."); }, clip = s === 0;
      const cut2 = how => { if (!harm2) return miss(); if (W.arrow) g.arrows.push({ room: e.room, x: e.x, y: e.y }); wound(e, harm2, how, false, hit); if (e.n && W.pin && !e.gone && !plated(e)) { e.stun = Math.max(e.stun, g.turn + W.pin); say("The rivet pins it to the wall."); } };
      switch (e.kind) {
        case "boomer":
          if (gun && s < 0) return say("Your shot goes wide.");
          if (!near) return say(`The Boomer goes up${burst(e)}, well short of you.`);
          say(`The Boomer goes up right on top of you${burst(e)}.`); return hurt("You're far too close to it.", false, "blast");
        case "grabber": {                // connecting at all makes it let go
          if (s < 0) return miss();
          const held = g.grip?.id === e.id; if (held) { e.stun = Math.max(e.stun, g.turn); e.twist = 0; }
          if (!harm2) return say(`You catch one of its arms${held ? ", and the fingers come open" : ", and it pulls it back in"}.`);
          return cut2(near ? clip ? `You catch one of its arms${held ? ", and the fingers come open" : ""}.` : "You go for where the arm bends, and it gives." : clip ? "You clip one of the arms." : "You hit the Grabber where the arms join.");
        }
        case "screamer": return s >= 0 ? cut2(clip ? "You clip the Screamer." : "You get the Screamer.") : miss();
        case "licker": return s >= 0 ? cut2(clip ? "You clip the Licker." : "You hit the Licker.") : miss();
        case "hunter": return s >= 0 ? cut2(clip ? "You clip the Hunter." : "You hit the Hunter.") : miss();
        case "tank": {                   // plating is its own rule: the right spot, or nothing
          if (W.burn && s >= 0) return wound(e, harm2, "It burns straight into the growth on the front of the Tank and keeps burning.", true, hit);
          const ok = (want.aim === "legs" && e.twist !== 2) || (["back", "spine"].includes(want.aim) && e.twist !== 3) || (want.skill >= 2 || W.sharp) && ["legs", "back", "spine"].includes(want.aim);
          if ((want.skill < 1 || !ok) && through) return wound(e, through, "The round goes into the growth on the front of the Tank and keeps going. With the tag off it doesn't stop at the surface.", false, hit);
          if (want.skill < 1 || !ok) return say(want.aim && want.aim !== "throat" && want.skill > 0 ? "The Tank has that covered this time." : "You hit the front of the Tank. It's solid growth, and it doesn't feel it.");
          return cut2(`You get the Tank ${want.aim === "legs" ? "in the legs" : "from behind"}.`);
        }
        case "goliath": {
          const open = g.turn - (e.open || -9) <= 1;
          if (W.burn && s >= 0) return wound(e, harm2, "It burns through the Goliath's plating and keeps burning.", false, hit);
          if (e.brittle && want.skill > 0) return wound(e, harm2, "The plating breaks where you hit it.", false, hit);
          if (want.skill > 0 && want.aim === "joint" && open) return cut2("You get into the open joint before the plating closes.");
          if (W.pry && want.skill > 0 && (open || e.stun >= g.turn)) { e.brittle = true; return say("You get the fork of the halligan under a plate and lever it off. There's nothing over what's underneath."); }
          if (W.crack && want.skill > 0) { e.dents = (e.dents || 0) + 1; if (e.dents >= 3) e.brittle = true; return say(e.brittle ? "Same spot, third time. The plating cracks right across." : "You hit the plating square. It rings, and there's a mark."); }
          if (through) return wound(e, through, "The round punches through the Goliath's plating. With the tag off it doesn't stop at the surface.", false, hit);
          return say(want.aim === "joint" ? "The joint is shut behind its plating. You can't get anything in there." : `You ${gun ? "shoot" : "hit"} the Goliath and the plating takes it.`);
        }
        case "worms":
          if (W.burn && s >= 0) { e.bare = g.turn + 2; e.stun = g.turn + 1; return say("It burns into the worms and they shrivel back from it. The knot at the center is showing."); }
          if (e.bare >= g.turn && !gun && want.skill > 0) { e.hp = 0; say("You get into the middle of it and tear the knot loose."); return fall(e); }
          return say(gun ? "Your shot goes into the worms and they close over it." : e.bare >= g.turn ? "You go for the knot and lose it." : "You can't get to anything that matters. It closes up again around you.");
        case "choir":
          return want.aim === "throat" && s >= 1 ? cut2(`You silence ${harm2 > 3 ? "more than one of its throats" : "one of its throats"}. The scream has a gap in it, and its dead falter.`) : say("You hit one of the bodies. The rest go on screaming.");
      }
    }

    // Fire, five bursts of it. What it finishes is burned, and so is anything that was carrying.
    function torch(e, s, harm2) {
      if (away(g, e) > CLEAR) return say("They're too far off. It falls short, and lights up everything between.");
      if (s < 0) return say("It goes wide and sets fire to the wall.");
      if (mob(e)) { const k = hew(e, harm2 + 2, true); e.stun = Math.max(e.stun, g.turn); won = e.id; if (!k) return say(`One of them is burning${e.n > 1 ? ", and the rest hang back from it" : " and still on its feet"}.`); return say(`${k} of them ${k === 1 ? "burns" : "burn"}${e.n ? ". Still up, and hanging back from it: " + crowd(e) : ". That was the last of that group"}.`); }
      if (e.kind === "worms") {
        if (e.bare >= g.turn) { e.hp = 0; say("It has nowhere left to pull back to, and it all burns at once."); return fall(e, true); }
        e.bare = g.turn + 3; e.stun = g.turn + 1; return say("The worms go up like hair and pour back from it. What's left is packed around the knot, and the knot is showing.");
      }
      if (e.kind === "boomer") { const near = touching(g, e); say(`The Boomer goes up${burst(e)}${near ? "" : ", well short of you"}.`); return near ? hurt("You're far too close to it.", false, "blast") : undefined; }
      if (e.kind === "choir") return wound(e, harm2, "It burns, and some of the voices stop.");
      wound(e, harm2, `You set fire to ${the(e)}.`, true, { ease: 0 });
    }
    // It goes through the deck, so it gets everything standing on it.
    function arc() {
      const all = visible(ship, g).filter(o => g.room !== null && !g.hold ? o.room === g.room : away(g, o) <= CLEAR);
      say("The deck goes live under everything that's standing on it.");
      for (const o of all) {
        if (!o.n || o.gone) continue;
        const it = the(o), up = () => { o.awake = true; o.stun = Math.max(o.stun, g.turn + 1); };
        if (o.kind === "hunter" || (o.kind === "licker" && !touching(g, o))) { o.awake = true; say(`${cap(it)} isn't touching the deck.`); continue; }
        if (mob(o)) { const k = hew(o, 8); up(); won = o.id; say(`${k} of them ${k === 1 ? "drops" : "drop"}${o.n ? ". Still up, and locked where they stand: " + crowd(o) : ". That was the last of that group"}.`); continue; }
        if (o.kind === "worms") { up(); o.bare = g.turn + 2; say("The worms seize up into one hard knot of themselves, with the real one showing through."); continue; }
        if (o.kind === "goliath") { up(); o.open = g.turn + 1; say("The Goliath locks up, and the plating at its joints gapes open."); continue; }
        if (o.kind === "boomer") { const near = touching(g, o); say(`The Boomer goes up${burst(o)}.`); if (near) hurt("You're far too close to it.", false, "blast"); continue; }
        up(); wound(o, o.kind === "tank" || o.kind === "choir" ? 2 : 4, `${cap(it)} takes all of it.`);
      }
      if (want.safe || g.over) return;
      hurt("It comes up through your boots as well.", true, "blast");
      if (g.chip && !g.over) { g.chipDown = g.turn + 5; say("Something at the base of your skull goes quiet, and everything you do feels like your own work again."); }
      if (M?.with && !M.turned && !g.over) hitMajor("The Major was standing on the same deck.", 0, "blast");
      for (const p of g.survivors) if (p.with && !p.dead) { harm(p, "blast"); say(p.dead ? `${p.name} was standing on it too, and is dead.` : `${p.name} was standing on it too, and is hurt.`); }
    }

    // ---------- what the player carries ----------
    const usable = id => !(ITEM[id].slot === "long" && (g.shield || oneArm() || framed()));
    const ready = id => ITEM[id].gun && g.load[id] > 0 && !(g.ready[id] > g.turn) && usable(id) && !lockedOut(g, id) && !shutOff(g, id);
    function pick(kind, e) {             // what they mean when they don't say
      if (want.item && carried(g).includes(want.item) && ITEM[want.item][kind]) return want.item;
      if (kind === "blade") return [g.long, "knife", "shard"].find(id => id && ITEM[id].blade && has2(id) && usable(id)) || "";
      const d2 = e ? away(g, e) : 0, long = g.long && ready(g.long) && !ITEM[g.long].vent && !ITEM[g.long].pierce && !(ITEM[g.long].short && d2 > 3) && !(ITEM[g.long].brace && !g.hold) ? g.long : "", side = g.pistol && ready(g.pistol) && !(ITEM[g.pistol].reach && !touching(g, e || {})) ? g.pistol : "";
      return long || side || (g.pistol && ITEM[g.pistol].gun ? g.pistol : g.long && ITEM[g.long].gun ? g.long : "");
    }
    const cant = id => `You can't work the ${called(g, id)} ${framed() ? "in the frame" : oneArm() ? "with that arm" : "with a shield up"}.`;
    function spend(id) {                 // false means it didn't fire
      const W = ITEM[id];
      if (!usable(id)) return say(cant(id)), false;
      if (shutOff(g, id)) return say(`The ${W.name} is dead in your hands. The Major has switched it off.`), false;
      if (lockedOut(g, id)) return say(`The ${W.name} won't fire. ${hostile(g) ? "The Major has locked it." : M?.with && !M.turned ? "The Major hasn't cleared you on it." : "It wants a military clearance, and you don't have one."}`), false;
      if (g.ready[id] > g.turn) return say(W.bolt ? "You're still working the bolt." : W.cool ? `The ${W.name} is still too hot to fire.` : `The ${W.name} is still coming back down from the last shot.`), false;
      if (!g.load[id]) return say(W.cool ? `The ${W.name} is still too hot to fire.` : `The ${W.name} is empty.`), false;
      if (!W.arrow) clatter(2);
      g.load[id] = Math.max(0, g.load[id] - (W.steps || 1));
      if (W.bolt || (W.kick && want.skill < 1)) g.ready[id] = g.turn + 2;
      if (W.cool && !g.load[id]) { g.load[id] = W.rounds; g.ready[id] = g.turn + W.cool + 1; say(`You fire. That's as many as the ${W.name} will take before it cools.`); }
      else say(`You fire. The ${W.name} ${W.mag ? "is at " + AMMO[g.load[id]] : "has " + (g.load[id] ? count(g.load[id], "shot", "shots") : "nothing") + " left"}${W.mag ? " now" : ""}.`);
      return true;
    }
    const spot = () => g.room !== null ? "r" + g.room : K(g.x, g.y), an = n => (/^[aeiou]/.test(n) ? "an " : "a ") + n, some = id => { const n = called(g, id); return ITEM[id].slot === "small" && /s$|foam|gas$/.test(n) ? n : an(n); };
    function give(id, load) {            // false means there's no room for it, and it stays where it is
      const W = ITEM[id], full = load ?? (W.stops || W.rounds || (W.mag ? d.int(2, 4) : 1));
      if (id === "decomp" && load === undefined) load = d.int(1, 3);
      if (W.slot === "small") {
        if (g.small.includes(id)) { g.load[id] += full; return true; }
        if (g.small.length >= 5) return leave(id, load ?? full);
        g.small.push(id);
      } else { if (g[W.slot]) return leave(id, load ?? full); g[W.slot] = id; }
      g.load[id] = load ?? full; return true;
    }
    function leave(id, load) { (g.left[spot()] ||= []).push(g.named[id] ? [id, load, g.named[id]] : [id, load]); return false; }
    function drop(id) { const load = g.load[id]; if (ITEM[id].slot === "small") g.small = g.small.filter(o => o !== id); else g[ITEM[id].slot] = null; delete g.load[id]; leave(id, load); }
    function take() {
      if (want.kit && laidHere().includes(want.kit)) return pickUp(want.kit);
      if (want.mag && laidHere().includes("magazine")) return pickUp("magazine");
      const cargo = hauled() && !(g.left[spot()] || []).some(l => l[0] === want.item) && g.hauler.cargo.some(l => l[0] === want.item) ? g.hauler.cargo : null;
      const here2 = cargo || g.left[spot()] || [], i = here2.findIndex(l => l[0] === want.item), at = i < 0 && here2.length === 1 ? 0 : i;
      const like = l => { const n = (l[2] || ITEM[l[0]].name).toLowerCase(); return n.includes(want.object) || want.object.includes(n); };
      if (i < 0 && want.object && !here2.some(like)) return grab();   // "the pen" isn't the vest that happens to be lying here
      if (at < 0) return want.object ? grab() : say(here2.length ? "Which one? There's more than one thing here." : "There's nothing here to pick up.");
      ticks = Math.max(ticks, 1);
      const [[id, load, own]] = here2.splice(at, 1), W = ITEM[id], old = W.slot === "small" ? (g.small.length >= 5 && !g.small.includes(id) ? (carried(g).includes(want.target) ? want.target : g.small[0]) : null) : g[W.slot];
      const was = old && called(g, old);
      if (old) drop(old);
      if (own) g.named[id] = own;
      give(id, load);
      say(W.frame ? `You climb into the work frame and it closes around you${was ? ". The " + was + " stays behind" : ""}. It has ${count(load, "turn", "turns")} of power.` : `You ${cargo ? "take the " + called(g, id) + " off the hauler" : "pick up the " + called(g, id)}${was ? " and leave the " + was : ""}.`);
    }
    // Opening a room or a long hall to space. Everything loose goes out, and it doesn't come back.
    function blow() {
      const R = g.room === null ? null : here(g.room), t = ship.tiles[K(g.x, g.y)], id = R ? R.id : t.hall;
      if (R ? !outer(ship, R) : !t.hall) return say("It opens the wall and there's another compartment behind it. There's no way out to space from here.");
      if (vented(g, id)) return say("This is open to space already.");
      if (want.skill < 0) { say("The wall goes out and you go with it."); g.over = "dead"; return; }
      say(`The ${R ? "outer wall" : "window side"} goes. The air goes after it, and everything that isn't holding on.`);
      sweep(R, id);
      if (M?.with && !M.helmet) { M.helmet = true; say(`The Major had ${w.their} helmet sealed before you fired.`); }
      g.vented[id] = 1e9;
      if (R) { g.room = null; g.hold = false; walked = walked || .1; }
      else { const far = spread(ship, g, g.x, g.y), near = Object.values(ship.tiles).filter(o => !o.hall && !o.lock && far[K(o.x, o.y)] !== undefined).sort((a, b) => far[K(a.x, a.y)] - far[K(b.x, b.y)])[0]; if (near) { g.x = near.x; g.y = near.y; g.trail.push([g.x, g.y]); walked = far[K(near.x, near.y)] || walked; } }
      say(`You get out and the door seals behind you.${want.skill < 1 && !suited() ? "" : " You had something to hold on to the whole way."}`);
      if (want.skill < 1 && !suited()) hurt("You left it late. Your lungs feel like they've been turned inside out.", true, "air");
    }
    function sweep(R, id) {              // what goes out through the hole
      const out = [];
      for (const e of g.groups) {
        if (e.gone || !e.n || (R ? e.room !== R.id && !touching(g, e) : e.room !== null || ship.tiles[K(e.x, e.y)].hall !== id)) continue;
        if (e.kind === "choir") { e.stun = 1e9; say("The Choir's mouths are still open. There's no sound."); }
        else if (plated(e)) { e.stun = g.turn + 1; e.open = g.turn + 1; e.awake = true; say(`${cap(the(e))} digs in and hangs on. It loses its footing, and its joints are open.`); }
        else if (e.kind === "legion") { const k = Math.ceil(e.n / 2); thin(e, k, true); if (e.n) { e.awake = true; e.stun = g.turn + 1; } say(e.n ? `They catch hold of each other. ${k} of them go out through the hole, and ${count(e.n, "is", "are")} still holding on.` : "The last of them go out through the hole, still holding on to each other."); }
        else if (e.kind === "hunter") vanish(e, "The Hunter is gone into a vent before the wall has finished opening.");
        else { out.push(e.kind === "horde" ? e.n + " infected" : crowd(e)); g.down += e.n; e.n = 0; e.choir = 0; }
      }
      if (out.length) say(`${cap(list(out))} ${out.length > 1 || /^\d\d|^[2-9]/.test(out[0]) ? "go" : "goes"} out into the dark, and nothing that goes out comes back.`);
      g.bodies = g.bodies.filter(b => !(R ? b.room === R.id : b.room === null && ship.tiles[K(b.x, b.y)].hall === id));
      for (const s of g.survivors) if (!s.dead && (s.with || (R && s.room === R.id))) {
        if (want.skill >= 2 && s.with) continue;
        if (want.skill < 1 || !s.with || s.hurt) { s.dead = true; s.with = false; say(`${s.met ? s.name : "Somebody who was hiding in here"} goes out with the rest.`); } else { s.hurt = true; say(`${s.name} gets a hand on something just in time, and is hurt.`); }
      }
      if (R) for (const id2 of ["r" + R.id]) { delete g.left[id2]; delete g.laid[id2]; }
    }
    // From the hull, in a suit, a charge opens any room with an outer wall, whatever is locked in between.
    const hullRoom = () => { const m = /^r(\d+)$/.exec(want.target) || /^r(\d+)$/.exec(want.go), R = m && here(+m[1]); return R && walls(ship, g).includes(R) ? R : null; };
    const hullHall = () => { const m = /^w(\d+-\d+)$/.exec(want.target) || /^w(\d+-\d+)$/.exec(want.go); return m && windows(ship, g).includes(m[1]) ? m[1] : null; };
    function enterHall(id) {             // the same, through the window side of a long hall. They come in at the middle of it
      ticks = Math.max(ticks, 1);
      if (want.skill < 0) return hurt("You set it wrong. It goes off with you in front of it, and the tether is all that brings you back.", false, "blast");
      say("The window side opens without a sound, and the hall empties out past you.");
      sweep(null, id); g.vented[id] = 1e9; cut = false;
      const run = Object.values(ship.tiles).filter(t => t.hall === id).sort((a, b) => a.i - b.i), at = run[Math.floor(run.length / 2)], H = ship.halls[id];
      Object.assign(g, { room: null, x: at.x, y: at.y, hold: false }); g.trail.push(null); g.trail.push([g.x, g.y]); g.seen[K(at.x, at.y)] = 1; walked = 1;
      say(`You pull yourself in through the hole. It's the long hall between ${areaName(ship, H.a)} and ${areaName(ship, H.b)}, and the doors at both ends have sealed${M?.with && !M.turned ? ". The Major comes in after you" : ""}.`);
    }
    function enterHull(R) {
      ticks = Math.max(ticks, 1);
      if (want.skill < 0) return hurt("You set it wrong. It goes off with you in front of it, and the tether is all that brings you back.", false, "blast");
      say("The wall opens without a sound, and the room empties out past you.");
      sweep(R, R.id); g.vented[R.id] = 1e9; cut = false;
      Object.assign(g, { room: R.id, x: R.door.hx, y: R.door.hy, hold: false }); g.trail.push(null); walked = 1;
      for (const l of [g.known, g.been]) if (!l.includes(R.id)) l.push(R.id);
      say(`You pull yourself in through the hole. It's the ${R.name}${M?.with && !M.turned ? ", and the Major comes in after you" : ""}.`);
      if (R.boss === "choir") g.groups.forEach(e => { if (e.kind === "choir" || e.choir) e.awake = true; });
      find2(R);
    }
    const HARM = { frag: { horde: 10, licker: 4, screamer: 18, boomer: 18, tank: 2, goliath: 0, hunter: 4, worms: 0, choir: 4, legion: 10, grabber: 4 }, claymore: { horde: 12, licker: 6, screamer: 18, boomer: 18, tank: 4, goliath: 2, hunter: 6, worms: 0, choir: 4, legion: 12, grabber: 6 }, breach: { horde: 6, licker: 4, screamer: 18, boomer: 18, tank: 6, goliath: 4, hunter: 4, worms: 0, choir: 2, legion: 6, grabber: 4 } };
    function blast(e, k, how) {
      if (!e.n || e.gone) return;
      e.awake = true;
      if (mob(e) && k > 1 && e.jam >= g.turn - 1) { k = Math.ceil(k * 1.5); how += " They were packed in against the barricade."; }
      if (mob(e)) { const got = hew(e, k); if (!e.choir) e.stun = Math.max(e.stun, g.turn); if (!got) return say(`${how} ${e.n > 1 ? "One of them is hurt, and they're all" : "It's hurt, and"} still up.`); return say(`${how} ${got} of them ${got === 1 ? "goes" : "go"} down${e.n ? ". Still up: " + crowd(e) : ". That was the last of that group"}.`); }
      if (e.kind === "boomer") { const near = touching(g, e); say(`${how} The Boomer goes up with it${burst(e)}.`); return near ? hurt("You're far too close to it.", false, "blast") : undefined; }
      if (!k) return say(`${how} ${cap(the(e))} comes through it.`);
      wound(e, k, how);
    }
    function useItem(id) {
      const spent = msg => { if ((want.object || want.what) && ITEM[id].throw) { lob(id); if (id === "frag") { say("The grenade goes off."); if (tight && !want.safe) hurt("You're in the same small room with it.", false, "blast"); } } return moot(msg); };   // used on something else, it's still used
      if (id === "plans") return study();
      const W = ITEM[id], room = g.room === null ? null : here(g.room), seen = visible(ship, g), e = seen.find(o => o.id === want.target) || seen.filter(o => touching(g, o))[0] || seen.sort((a, b) => away(g, a) - away(g, b))[0];
      const everyone = () => seen.filter(o => away(g, o) <= CLEAR), tight = room && room.flag !== "big" && !g.hold, bad = want.skill < 0;
      if (W.gun || W.blade) return say(`You have the ${W.name} in your hands.`);
      if (id === "toolkit") return repair();
      if (["body", "head", "shield"].includes(W.slot)) return say(`You already have the ${W.name} on you.`);
      if (id === "sensor" || id === "radio") return say(id === "sensor" ? "The sensor is on. It does the rest by itself." : M?.with ? "The Major is right here." : "You call the Major on the radio.");
      ticks = Math.max(ticks, 1);
      switch (id) {
        case "gas": {
          if (!e) return spent("There's nothing here to use it on.");
          lob(id); say("The canister goes over and the gas comes up.");
          for (const o of everyone()) if (!["worms", "goliath"].includes(o.kind)) { o.stun = Math.max(o.stun, g.turn + (beast(o) ? 1 : 2)); o.awake = true; }
          say(everyone().some(o => ["screamer", "choir"].includes(o.kind)) ? "The scream breaks up into choking." : "Whatever still breathes in there stops to choke on it.");
          if (room && !g.hold && !masked()) { g.choke = g.turn + 2; say("So do you. Your eyes and throat close up."); }
          break;
        }
        case "flash":
          if (!e) return spent("There's nothing here to use it on.");
          lob(id); say("The charge goes off, white, and then everything has an edge around it.");
          for (const o of everyone()) if (!["licker", "worms", "choir"].includes(o.kind)) { o.stun = Math.max(o.stun, g.turn + 1); o.twist = 0; }
          g.groups.forEach(o => { if (o.kind === "licker" && !o.gone) { const f = spread(ship, g, g.x, g.y); if (f[K(o.x, o.y)] <= 14) pull(o); } });
          break;
        case "frag":
          if (!e) return spent("There's nothing here to use it on.");
          lob(id); if (bad) return hurt("You hold on to it wrong and it goes off too close.", false, "blast");
          blast(e, HARM.frag[e.kind], "The grenade goes off.");
          if (!g.over && (touching(g, e) || e.n === 0) && tight && want.skill < 1) hurt("Some of it comes back at you off the walls.", false, "blast");
          break;
        case "concussion":
          if (!e) return spent("There's nothing here to use it on.");
          lob(id); say("The blast has no metal in it. It just hits everything at once.");
          for (const o of everyone()) { o.stun = Math.max(o.stun, g.turn + 1); o.twist = 0; o.awake = true; }
          if (everyone().some(o => ["screamer", "choir"].includes(o.kind))) say("The scream cuts out.");
          if (tight && want.skill < 1) hurt("You were in there with it.", false, "blast");
          break;
        case "claymore":
          if (g.trap) return say("You already have one set.");
          lob(id); g.trap = { room: room ? room.id : null, x: g.x, y: g.y, wrong: want.skill < 0 }; say(room ? "You set the charge facing the doorway and back off with the trigger." : "You set the charge against the wall, facing down the hall, and the trigger wire runs out behind you."); break;
        case "tool":
          if (want.treat === "splint") return tend();
          if (g.body === "milarmor" && !g.named.milarmor && (want.aim !== "wall") && !(room && busy2())) { lob(id); g.named.milarmor = "taped military armor"; return say("You tape down every plate on the armor that knocks against another one. It doesn't rattle any more."); }
          if (!room) return say("There's nothing here that tape and a screwdriver would fix.");
          if (busyIn()) return say("They're already inside.");
          lob(id); g.hold = true; g.barred = g.turn; say("You wedge the door with it. It'll hold for a moment, and that's the end of the tool."); break;
        case "breach": {
          if (areaHere(ship, g) === 9) { const R = hullRoom(), H = !R && hullHall(); if (R || H) lob(id); return R ? enterHull(R) : H ? enterHall(H) : say("There's no wall within reach that opens into a room or a hall you know of."); }
          const m = /^d(-?\d+),(-?\d+)$/.exec(want.go), t = m && ship.tiles[K(+m[1], +m[2])];
          if (t && Math.abs(t.x - g.x) + Math.abs(t.y - g.y) <= 1 && t.lock && !open(g, t)) {
            if (t.lock === SEAL) return say("It isn't enough for this one. The storm seal is a slab of the hull itself.");
            if (t.lock === MIL || airless(ship, t)) return say(`It isn't enough for this one. ${t.lock === MIL ? "The door is military." : "The door is built to hold back space."}`);
            lob(id); g.opened[K(t.x, t.y)] = 1; look(ship, g); say(`The charge takes the lock out of the door to ${beyond(ship, t, ship.tiles[K(g.x, g.y)])}. It's open, and it won't shut again.`); if (bad) hurt("You set it wrong and most of it comes back at you.", false, "blast"); cut = false; return;
          }
          const wall = /^r(\d+)$/.exec(want.go), Rm = wall && here(+wall[1]);
          if (Rm && blockedUp(g, Rm) && !room && g.x === Rm.door.hx && g.y === Rm.door.hy) { lob(id); g.forced[Rm.id] = 2; stir(14); say("The charge takes the door and everything that was stacked behind it. The way in is open."); if (bad) hurt("You set it wrong and most of it comes back at you.", false, "blast"); cut = false; return; }
          if (want.aim === "wall") { lob(id); return blow(); }
          if (!e || !touching(g, e)) return say("There's no lock, wall or plating here to put it on.");
          lob(id); if (bad) return hurt("You set it wrong and most of it comes back at you.", false, "blast");
          if (plated(e)) e.brittle = true;
          blast(e, HARM.breach[e.kind], `The charge goes off against ${the(e)}.`);
          break;
        }
        case "cryo":
          if (!e) return spent("There's nothing here to use it on.");
          lob(id); say("The air goes white and everything in front of you stops.");
          for (const o of everyone()) { o.awake = true; o.twist = 0; if (o.kind === "goliath" || o.kind === "tank") { o.brittle = true; o.stun = g.turn + 1; say(`Frost runs over ${the(o)} and what covers it starts to crack.`); } else if (o.kind === "worms") { o.bare = g.turn + 3; o.stun = g.turn + 2; say("The worms lock together, solid, with the knot showing in the middle."); } else o.stun = Math.max(o.stun, g.turn + 3); }
          break;
        case "sentry":
          lob(id); g.sentry = { x: g.x, y: g.y, until: g.turn + 5 }; say(`You set the sentry gun down facing ${room ? "the doorway" : "down the hall"}. It wakes up and starts looking.`); break;
        case "drone": {
          const m = /^r(\d+)[ab]?$/.exec(want.target) || /^r(\d+)[ab]?$/.exec(want.go), far = spread(ship, g, g.x, g.y), can = g.known.filter(i => !g.been.includes(i) && !g.peek.includes(i) && far[K(here(i).door.hx, here(i).door.hy)] <= 12), i = m && can.includes(+m[1]) ? +m[1] : can.sort((a, b) => far[K(here(a).door.hx, here(a).door.hy)] - far[K(here(b).door.hx, here(b).door.hy)])[0];
          if (i === undefined) return say("There's no room close enough to send it into that you haven't seen.");
          const R = here(i), who = g.groups.filter(o => o.room === i && !o.gone && o.n), some2 = g.survivors.some(s => s.room === i && !s.dead) || (M && !M.met && M.room === i);
          g.peek.push(i); say(`You send the drone in ${bearing(g, R.door.hx, R.door.hy)}. It's the ${R.name}. On the screen: ${list([...who.map(crowd), ...(some2 ? ["somebody moving like a person"] : []), ...(feature(R) ? [feature(R)[1]] : [])]) || "nothing moving"}.`);
          g.groups.forEach(o => { if (o.kind === "licker" && !o.gone && far[K(o.x, o.y)] <= 12) o.awake = true; });
          break;
        }
        case "cloak": lob(id); g.cloak = g.turn + 5; say("You pull the cloak on and your own hands go hard to look at. Five turns, if you go slowly."); break;
        case "chip": lob(id); g.chip = 1; say("You set it against the base of your skull and press until it bites. It's cold, and then it isn't there at all. Your hands go very steady."); break;
        case "foam": {
          const near = room || ship.rooms.find(o => vented(g, o.id) && o.door.hx === g.x && o.door.hy === g.y), hall = !room && ship.tiles[K(g.x, g.y)].hall, hole = near && vented(g, near.id) ? near.id : NEXT.concat([[0, 0]]).map(([dx, dy]) => ship.tiles[K(g.x + dx, g.y + dy)]?.hall).find(h => h && vented(g, h)) || (hall && vented(g, hall) ? hall : null);
          if (hole !== null && hole !== undefined) { lob(id); g.vented[hole] = g.turn + 3; return say("The foam goes in, swells and sets. The hole is closed. The air will be back in three turns."); }
          if (e && e.kind === "worms") { lob(id); e.bare = g.turn + 2; e.stun = g.turn + 1; return say("You foam the gap it's coming through. It's caught half in and half out, and the knot is on your side."); }
          return spent("There's no hole here to close.");
        }
        case "brace": {
          const f = room && feature(room);
          if (f && f[0] === "heavy" && e && !g.hold) { lob(id); g.used[room.id] = 0; want.skill = Math.max(1, want.skill); say("The brace takes the weight."); stir(14); return useRoom(room); }
          if (!room) { const o = besideWall(); if (!o) return say("There's no door here to hold, and nothing to brace."); lob(id); o.up += 3; clatter(1); return say("You set the brace against the barricade and lock it. It isn't going to shift so easily now."); }
          if (busyIn()) return say("They're already inside.");
          lob(id); g.hold = true; g.barred = g.turn + 1; stir(14); return say("You put the brace against the door and lock it. Nothing is coming through that for a moment.");
        }
        case "sticks": {
          const hall = room ? null : ship.tiles[K(g.x, g.y)].hall;
          if (!room && !hall) return say("There's light enough here already.");
          lob(id); if (hall) { g.lit[hall] = 1; say("You crack a light stick and throw it down the hall. It lands a long way off, and you can see the whole length of it."); fresh(); } else say("You crack a light stick and drop it. The room comes up green, corner to corner.");
          break;
        }
      }
    }
    const busy2 = () => g.groups.some(o => touching(g, o) && o.awake);
    const busyIn = () => g.groups.some(o => touching(g, o) && o.awake && o.room === g.room);
    function stir(reach) { clatter(reach < 10 ? 1 : 2); const f = spread(ship, g, g.x, g.y); g.groups.forEach(o => { if (o.kind === "licker" && !o.gone && f[K(o.x, o.y)] <= reach) pull(o); }); }   // loud enough for a Licker to feel
    function spring() {                  // the charge on the doorway
      const T = g.trap; g.trap = null; ticks = Math.max(ticks, 1);
      const hit = g.groups.filter(o => o.n && !o.gone && ((T.room !== null && o.room === T.room) || (o.room === null && Math.abs(o.x - T.x) + Math.abs(o.y - T.y) <= (T.room === null ? 2 : 1))));
      if (T.wrong) { say("It was facing the wrong way."); return away(g, T) <= 3 ? hurt("Most of it hits you.", false, "blast") : undefined; }
      if (!hit.length) return say(`The charge goes off across an empty ${T.room === null ? "hall" : "doorway"}.`);
      if (g.room === T.room && !g.hold && hit.every(o => o.room === T.room) && want.skill < 1) hurt("You were standing on the wrong side of it too.", false, "blast");
      if (T.room === null && g.room === null && away(g, T) < 1 && want.skill < 1) hurt("You were standing right on top of it.", false, "blast");
      for (const o of hit) blast(o, HARM.claymore[o.kind], `The charge goes off across the ${T.room === null ? "hall" : "doorway"}.`);
    }
    function guns() {                    // the sentry fires at anything that moves
      const T = g.sentry; if (!T || g.over) return;
      if (g.turn > T.until) { g.sentry = null; return say("The sentry gun runs dry and stops."); }
      const o = g.groups.filter(o => o.n && !o.gone && o.awake && Math.abs(o.x - T.x) + Math.abs(o.y - T.y) <= 3).sort((a, b) => Math.abs(a.x - T.x) + Math.abs(a.y - T.y) - Math.abs(b.x - T.x) - Math.abs(b.y - T.y))[0];
      if (o) return blast(o, { horde: 4, legion: 4, licker: 2, screamer: 2, tank: 0, goliath: 0, hunter: 2, worms: 0, choir: 0 }[o.kind] ?? 2, "The sentry gun opens up.");
      if (walked >= 1 && Math.abs(g.x - T.x) + Math.abs(g.y - T.y) <= 3 && g.turn > T.until - 5) {
        const s = g.survivors.find(s => s.with && !s.dead);
        if (M?.with && !M.turned) hitMajor("The sentry gun swings round and fires at the Major.", 0, "shot"); else if (s) { harm(s, "shot"); say(`The sentry gun swings round and fires at ${s.name}, who's ${s.dead ? "dead before you can shout" : "hit"}.`); } else hurt("The sentry gun swings round and fires at you.", false, "shot");
      }
    }
    function useRoom(room) {             // the best weapon is often the room, and it only works so many times
      const f = feature(room), seen = visible(ship, g), e = seen.find(o => o.id === want.target) || seen.filter(o => KIND[o.kind].boss)[0] || seen.sort((a, b) => away(g, a) - away(g, b))[0];
      if (!f) return moot("There's nothing in here big enough to make a difference.");
      if (worn(g, room)) return say(`You've already used ${f[1]}. It won't work again.`);
      if (!e) return say("There's nothing here to use it on.");
      const lift = f[0] === "heavy" && framed();
      if (lift) want.skill = Math.max(1, want.skill);
      ticks = Math.max(ticks, 1); if (!lift) g.used[room.id] = (g.used[room.id] || 0) + 1; e.awake = true; if (f[0] === "heavy") stir(10);
      if (want.skill < 1) return say(`You try to use ${f[1]} on ${the(e)} and get it wrong. It comes to nothing.`);
      const k = FORCE[f[0]][e.kind], how = `You use ${f[1]} on ${the(e)}.`;
      const lost = f[0] !== "cold";       // crushed or burned
      e.stun = g.turn;
      if (e.kind === "worms") { if (f[0] === "heavy") return say(`${how} It flattens, and flows out from under.`); e.bare = g.turn + 2; e.stun = g.turn + 1; return say(`${how} The worms pull back and seize up, and the knot at the center is showing.`); }
      if (e.kind === "goliath" && f[0] === "cold") { e.brittle = true; return say(`${how} Its plating goes white and starts to crack.`); }
      if (mob(e)) { say(how); const got = hew(e, k, lost); if (!got) return say(e.n > 1 ? "One of them is hurt, and they're all still up." : "It's hurt, and still up."); return say(`${got} of them ${got === 1 ? "goes" : "go"} down${e.n ? ". Still up: " + crowd(e) : ". That was the last of that group"}.`); }
      if (e.kind === "boomer") return say(`${how} It goes up${burst(e)}.`);
      wound(e, k, how, lost);
    }

    // ---------- the Major ----------
    const M = g.major, w = M && they(M);
    if (M && want.judged) M.judged = true;   // a writer is judging her this run, so nothing is counted for her
    function mood() {                    // slow to warm, quick to cool
      if (!present(g) || M.turned) return;
      let b = want.bond > 0 ? (g.turn - M.rose >= 2 ? want.bond * 2 : 0) : want.bond * 3;
      if (b > 0) M.rose = g.turn; else if (b < 0) M.fell = g.turn;
      if (want.skill > 0 && M.with) g.trust++;
      if (!g.cleared && g.trust >= TRUST && carried(g).some(id => ITEM[id].locked || ITEM[id].mil)) { g.cleared = true; say("The Major has seen enough of how you work. The military weapons are cleared for you: the lockouts go off, and so do the safety tags on their rounds."); }
      if (want.skill >= 2 && M.bond < FIRST_NAME) b++;   // competence earns respect, and no more than that
      M.bond = Math.max(0, Math.min(100, M.bond + b)); M.lead = Math.max(0, Math.min(100, M.lead + want.lead * 2)); { const cite = want.plead && want.proof && g.papers.includes(want.proof) && !g.cited.includes(want.proof); if (cite) g.cited.push(want.proof); if (!M.judged) M.spare += want.plead + (cite ? 1 : 0); }
    }
    function hitMajor(why, past = 0, cause = "slash") {   // armor takes three hits, then it's the same four states as anyone
      if (!past && M.armor) { M.armor--; return say(`${why} ${cap(w.their)} armor takes it${M.armor ? "" : ", and it won't take another"}.`); }
      M.health = Math.max(0, M.health - (past || 1));
      while (M.health && M.wounds.length < 3 - M.health) M.wounds.push(ache(d, cause, M.wounds.length, true));
      if (M.health) return say(`${why} The Major is ${HEALTH[M.health]} now: ${sign(M.wounds.at(-1))}.`);
      M.dead = true; M.with = false; M.body = { room: g.room, x: g.x, y: g.y };
      say(`${why} The Major is dead. The small blue light in the middle of ${w.their} chest plate goes out.`);
      // Nothing says the two are connected. That's for the player to work out.
      say("Seconds later something goes off deep in the ship and the whole deck jumps. The speakers report an explosion in the reactor and order everyone to evacuate. Every pressure door on the ship unlocks.");
      g.evac = { from: g.turn, until: g.turn + ship.evac };
      for (const o of ship.doors) if (o.lock !== MIL && !airless(ship, ship.tiles[K(o.x, o.y)])) g.opened[K(o.x, o.y)] = 1;
    }
    function cover() {                   // the Major helps, and doesn't win your fights for you
      if (g.over || !M?.with) return;
      if (M.turned) {                    // shoots to disable, because you're wanted alive
        ticks = Math.max(ticks, 1);
        const r = d.int(1, 3); rolls.push(`Major: ${r} of 3`);
        say(["The Major fires fast and low.", "The Major fires from behind cover.", "The Major cuts you off from the way out and fires."][r - 1]);
        if (dodged && want.skill + tireless >= (r === 3 ? 2 : 1)) return say("You're out of the way of it.");
        if (g.health > 1) return hurt("The Major shoots you to put you down, not to kill you.", false, "shot");
        g.over = "custody"; return say(`The Major puts you on the deck, ties your hands and carries you to the pod. ${cap(w.they)} takes you off the ship alive, and it blows apart behind you. You're handed over at the other end, and nobody will ever say what happened to you.`);
      }
      const seen = visible(ship, g).filter(e => clear(ship, g, e)), blast = seen.some(e => e.kind === "boomer");
      if (want.order === "helmet") { M.keep = g.turn + 10; if (!M.helmet) { M.helmet = true; say(`The Major puts ${w.their} helmet on and seals it.`); } }
      if (blast && !M.helmet) { M.helmet = true; say(`The Major puts ${w.their} helmet on, seals it${g.survivors.some(s => s.with) ? " and shouts at the others to get back" : ""}.`); }
      else if (!blast && M.helmet && !(M.keep >= g.turn) && !rotAt(ship, g)?.worms && !airless(ship, ship.tiles[K(g.x, g.y)])) { M.helmet = false; say(`The Major unseals ${w.their} helmet and takes it off.`); }
      const bad = g.health === 1 || M.health < 3 || seen.filter(e => e.awake && touching(g, e)).length > 1, steady = bad && M.bond <= DETACHED, frantic = g.health === 1 && M.bond >= CLOSE;
      const willful = want.order === "hold" && M.lead < INDEPENDENT && seen.some(e => e.awake && touching(g, e));
      if (want.order === "hold" && !willful) return;
      const told = want.order === "cover", can = seen.filter(e => (e.awake || told || M.lead < INDEPENDENT) && away(g, e) <= CLEAR && e.n && !(e.kind === "boomer" && touching(g, e)) && (told || !["goliath", "worms"].includes(e.kind)));
      // Detached, the Major thinks: whatever does the most damage if it's left alone goes first. Attached, it's whatever is nearest you.
      const cool = M.bond <= DETACHED, worst = o => ({ grabber: g.grip ? 9 : 2, legion: 5, screamer: 6, choir: 5, boomer: 5, hunter: 4, licker: 4, tank: 3 }[o.kind] || (o.n > 2 ? 3.5 : 1));
      const e = can.find(o => o.id === want.target) || can.sort((a, b) => (cool ? worst(b) - worst(a) : M.bond >= CLOSE ? 0 : (b.kind === "screamer") - (a.kind === "screamer")) || away(g, a) - away(g, b))[0];
      if (!e) return told ? say("There's nothing the Major can get a clear shot at.") : undefined;
      if (!told && M.lead > RELIANT) return touching(g, e) ? say("The Major has a shot and waits for your word.") : undefined;
      if (!told && !willful && !g.grip && d.roll() < (M.lead < INDEPENDENT ? .4 : .65) - (steady ? .15 : 0)) return;
      if (willful) say("The Major hears you, and fires anyway.");
      if (!M.rifle && !M.pistol) {
        if (!M.magazines) {              // dry, and still dangerous: knife, rifle butt, and a soldier's hands
          if (!touching(g, e)) return say("The Major is out of ammunition, and has the knife out.");
          e.awake = true; M.act = [g.turn, "strike"];   // what the page shows the Major doing this turn
          if (mob(e)) { const k = hew(e, 3 + (told ? 1 : 0)); return say(k ? `The Major goes in with the rifle butt and the knife, and puts ${k} of them down.` : `The Major goes in with the rifle butt and the knife, and ${e.n > 1 ? "one of them is" : "it's"} hurt.`); }
          if (e.kind === "boomer" || plated(e)) return say(`The Major keeps ${the(e)} off with the rifle butt, and can't do more than that with empty hands.`);
          return wound(e, 3, `The Major gets inside its reach and puts the knife in ${the(e)}.`, false, { ease: 0 });
        }
        M.magazines--; M.rifle = 5; return say(`The Major reloads. ${M.magazines ? "One magazine left after that one." : "That was " + w.their + " last magazine."}`);
      }
      const rifle = M.rifle > 0 && !(cool && M.pistol && (e.n === 1 && ["horde", "legion", "screamer", "boomer"].includes(e.kind))), sharp = (told && M.lead > RELIANT) || steady ? 1 : 0; if (rifle) M.rifle = frantic ? 0 : Math.max(0, M.rifle - 2); else M.pistol--; M.act = [g.turn, rifle ? "rifle" : "pistol"];
      if (frantic && rifle) say("The Major sees the state you're in and holds the trigger down until the rifle is empty.");
      e.awake = true;
      const left = rifle ? M.rifle : M.pistol; if (left < 3 && !(frantic && rifle)) say(`The Major fires. The ${rifle ? "rifle" : "pistol"} is at ${AMMO[left]}.`);
      if (mob(e)) { const k = hew(e, 2 * ((rifle ? 2 : 1) + (sharp || (frantic && rifle) ? 1 : 0))); return say(k ? `The Major drops ${k} of them.` : `The Major hits ${e.n > 1 ? "one of them" : the(e)}, and it's still up.`); }
      if (e.kind === "boomer") return say(`The Major shoots the Boomer and it goes up${burst(e)}.`);
      if (e.kind === "worms") return say(`The Major fires into ${the(e)} and it doesn't slow down.`);
      if (e.kind === "goliath") return wound(e, Math.max(1, 2 * (1 + sharp) - 1), "The Major puts a round through the Goliath's plating.", false, { ease: 0 });   // tags off: through armor, at a grade lower
      // A Tank close enough to touch: up its back, muzzle into the neck. Somebody detached shoots its legs from where they stand.
      if (e.kind === "tank" && touching(g, e) && (told || M.bond > DETACHED) && !(M.health < 2)) {
        wound(e, 5, `The Major goes up the Tank's back, gets the muzzle in under the growth at its neck and fires down into it.`, false, { ease: 1 });
        if (e.n && !e.gone && d.roll() < .3) hitMajor("It gets a hand back and throws the Major off.", 0, "crush");
        return;
      }
      wound(e, 2 * (1 + sharp), e.kind === "tank" ? "The Major takes the Tank in the legs." : e.kind === "choir" ? "The Major silences one of its throats, first shot." : `The Major hits ${the(e)}.`, false, { ease: 0 });
    }
    function turnOnMajor(gun) {          // allowed, and it's a bad idea
      ticks = Math.max(ticks, 1);
      if (gun) { const id = pick("gun"); if (!id) return say("You don't have a gun."); if (!spend(id)) return; }
      const sudden = !M.turned;
      Object.assign(M, { turned: true, with: true, bond: 0, lead: 0, foe: g.turn });
      if (sudden) {                       // she doesn't leave working guns in the hands of somebody who just went for her
        const dead = carried(g).filter(x => shutOff(g, x)), shut = carried(g).filter(x => ITEM[x].gun && lockedOut(g, x)); g.cleared = false;
        if (dead.length || shut.length) say(`The Major's hand goes to ${w.their} wrist. ${[dead.length && `The ${list(dead.map(x => called(g, x)))} ${dead.length > 1 ? "go" : "goes"} dead`, shut.length && `the ${list(shut.map(x => called(g, x)))} ${shut.length > 1 ? "lock" : "locks"}`].filter(Boolean).join(", and ")}.`.replace(". the ", ". The "));
      }
      if (want.skill < (sudden ? 0 : 1)) return say(`You ${gun ? "shoot at" : "go for"} the Major and miss.`);
      hitMajor(`You ${gun ? "shoot" : "hit"} the Major.`, sudden ? (want.skill >= 2 ? 2 : 1) : 0, gun ? "shot" : "slash");   // the first one gets past the armor
    }

    // ---------- enemies ----------
    // They stay where they were placed until one notices you, or a Screamer screams. From then on
    // it's pulled, and it stays pulled and comes through open doors after you. Gunfire draws nothing.
    function notice(chance) {
      if (g.cloak > g.turn && want.quiet) return;
      for (const e of visible(ship, g)) if (!e.awake && !["licker", "grabber"].includes(e.kind) && !(e.deaf >= g.turn) && d.roll() < chance * (e.kind === "horde" && has(g, "Kinship") ? .35 : 1)) pull(e);
    }
    function tremble() {                 // a Licker can't see you. It feels you walk.
      const lickers = g.groups.filter(e => e.kind === "licker" && !e.awake && !(e.deaf >= g.turn)); if (!lickers.length || (want.quiet && want.skill > 0 && !(ITEM[g.body]?.loud && !g.named.milarmor) && !g.hauler?.with)) return;
      const far = spread(ship, g, g.x, g.y);
      for (const e of lickers) if (far[K(e.x, e.y)] <= (e.room === g.room ? 0 : 7) && d.roll() < (want.quiet ? .2 : .5)) pull(e);
    }
    function scream(e) {                 // brings in whatever is already placed nearby, and nothing else
      const far = spread(ship, g, e.x, e.y); let k = 0;
      for (const o of g.groups) if (o !== e && !o.awake && !o.gone && !KIND[o.kind].boss && !o.choir && o.kind !== "grabber" && far[K(o.x, o.y)] <= 14) { o.awake = true; o.plan = o.seek = null; k++; }
      if (k) say("All around you, things that were standing still start to move.");
    }
    function heading2(e) {               // where it's making for, or null when that's the player
      if (!e.awake) { if (e.seek && g.turn > e.seek.until) e.seek = null; return e.seek || null; }
      if (e.plan === "regroup") { const m = mateOf(e); if (m && g.turn <= e.until) return { x: m.x, y: m.y, room: m.room }; e.plan = null; }
      if (e.plan === "ambush") { if (g.turn <= e.until && !(e.set && inView(e))) return e.lair; e.plan = null; e.set = false; }
      if (e.last && still()) return e.last;
      e.last = null; return null;
    }
    function arrive(e, to, far) {
      const near = far[K(e.x, e.y)] <= 10, way = () => bearing(g, e.x, e.y);
      // A door the player has fastened keeps out anything that's only come to look. It has to break it down like everything else.
      const shutTo = R => g.walls.some(o => o.door && o.room === R.id && (!R.doors || (o.x === e.x && o.y === e.y)));
      if (!e.awake) {                    // it looks around where the noise was, and that's where it stays
        const R = to.room !== null && to.room !== undefined ? here(to.room) : null;
        if (R && e.room !== R.id && shutTo(R)) { if (g.room === R.id && !e.atDoor) { e.atDoor = 1; say("Something stops on the other side of the door. It stays there a while. It doesn't try the handle."); } }
        else if (R && e.room !== R.id && !blockedUp(g, R) && !vented(g, R.id)) e.room = R.id;
        e.seek.until = Math.min(e.seek.until, g.turn + 1); return;
      }
      if (e.plan === "regroup") {        // now there are two of them
        const m = mateOf(e); e.plan = null; if (m) { m.awake = true; m.seek = m.plan = null; m.set = false; if (e.room === null && m.room !== null) m.room = null; }
        if (near && !inView(e)) say(`What you hear ${way()} isn't alone any more.`); return;
      }
      if (e.plan !== "ambush") {         // a Licker at the place the noise came from, and nobody moving
        const R = to.room !== null && to.room !== undefined ? here(to.room) : null; e.last = null;
        if (R && e.room !== R.id && !shutTo(R) && !blockedUp(g, R) && !vented(g, R.id)) e.room = R.id;
        return;
      }
      if (!e.set) { e.set = true; if (near && !inView(e)) say(`Something was moving ${way()}, close by. Now it isn't.`); }
    }
    function step(times) {               // enemies move
      for (let t = 0; t < times && !g.over; t++) {
        align(ship, g);
        const far = spread(ship, g, g.x, g.y);
        // In a room with two doors they can come at either one. If somebody is already at yours, or it won't give, some of them go round.
        const R0 = g.room !== null && here(g.room).doors ? here(g.room) : null, back = R0 && across(R0).o, all = R0 ? spread(ship, g, g.x, g.y, null, [[back.hx, back.hy]]) : far, round = R0 && spread(ship, g, back.hx, back.hy);
        const lookout = new Set(g.room === null || g.hold ? sightline(ship, g, g.x, g.y).map(t => K(...t)) : []);
        const crowded = e => R0 && (g.hold || wallOn(g.room)) && g.groups.some(o => o !== e && o.n && !o.gone && o.awake && o.room === null && o.x === g.x && o.y === g.y);
        const detour = e => R0 && ["horde", "legion", "licker", "hunter", "boomer"].includes(e.kind) && !wallOn(g.room, back) && round[K(e.x, e.y)] <= 12;
        const going = e => !!R0 && e.room === null && e.round?.until >= g.turn && e.round.to === K(back.hx, back.hy), send = e => { e.round = { until: g.turn + 20, to: K(back.hx, back.hy) }; };   // on its way to that door
        const goRound = e => {           // what's stuck at a barricade gives up on it
          if (going(e) || !e.awake || !detour(e) || d.roll() >= .35) return; send(e); e.touch = null; rolls.push(`${cap(crowd(e))}: goes round to the other door`);
          say(`${cap(the(e))} ${e.n > 1 ? "leave" : "leaves"} the door. You can hear ${e.n > 1 ? "them" : "it"} moving off along the hall.`);
        };
        for (const e of g.groups) {
          if (e.gone || !e.n || e.kind === "grabber") continue;
          if (driven) continue;          // the worm has the Chief: none of them come for one of their own
          const across = g.room !== null && g.hold && e.room === null && touching(g, e) && !going(e) && wallOn(g.room);   // you at the door, it on the other side of what you built
          if (across) { e.touch = null; if (e.awake && !(e.stun >= g.turn)) { if (meets(e, across) && e.n) { e.room = g.room; e.touch = g.turn; } else if (e.n && g.walls.includes(across)) goRound(e); } continue; }
          const off = !e.awake && !!e.seek?.off;   // a Licker on its way off, as long as nothing gives the player away
          if (touching(g, e) && !going(e) && !(off && still())) {
            if (e.plan === "ambush") pounce(e); e.plan = null; e.set = false;
            if ((e.kind !== "licker" || !still()) && !(e.deaf >= g.turn)) { e.awake = true; e.seek = null; }
            if (e.touch === null) e.touch = g.turn; continue;
          }
          e.touch = null;
          if (e.seek && !e.awake && !off && inView(e) && !(watching && want.do === "hide") && d.roll() < .5) pull(e);   // it came to look, and there you are
          const to = heading2(e);
          if (e.stun >= g.turn || (!e.awake && !to) || (e.awake && e.kind === "licker" && still() && !to)) continue;
          if (R0 && !to && e.awake && e.room === null && !going(e) && crowded(e) && detour(e)) send(e);
          const map = to ? spread(ship, g, to.x, to.y) : going(e) ? round : all, pace = KIND[e.kind].pace * (e.awake || off ? 1 : .6);
          for (let i = 0; i < (e.kind === "licker" && (e.awake || off) ? 2 : 1) && (!touching(g, e) || going(e) || off); i++) {
            const k = K(e.x, e.y);
            if (!(k in map) || d.roll() > pace * (!off && (watching && want.do === "hide") || (g.cloak > g.turn && want.quiet && e.kind !== "licker") ? .4 : 1)) break;   // a shut door in the way, or it just stands there
            if (e.room !== null && !(to && !map[k] && to.room === e.room)) { e.room = null; continue; }
            if (map[k] === 0) { if (to) { arrive(e, to, far); break; } const D = R0 && (e.x === back.hx && e.y === back.hy) ? back : null;   // it's at the door you're not at
              if (g.room !== null && (D || !g.hold || wallOn(g.room)) && !vented(g, g.room)) {
                const o = wallOn(g.room, D); if (o ? meets(e, o) : !blocked(e)) { if (!e.n) break; if (D) byBack(e, D); e.room = g.room; e.x = g.x; e.y = g.y; delete e.round; }
                else if (o && !D && g.walls.includes(o)) goRound(e);
              } }
            else {
              const n = NEXT.find(([dx, dy]) => map[K(e.x + dx, e.y + dy)] === map[k] - 1);
              const next = ship.tiles[K(e.x + n[0], e.y + n[1])]; if (airless(ship, next) || vented(g, next.hall)) break;   // nothing follows you outside
              const o = wallAt(next.x, next.y); if (o && !meets(e, o)) break;
              e.x += n[0]; e.y += n[1];
              if (sawAt.has(e.id) && lookout.has(K(e.x, e.y))) e.sight = { room: null, x: e.x, y: e.y, turn: g.turn };   // the player's eyes stay on it
            }
          }
          if (!e.n || g.over) continue;
          if (touching(g, e)) { e.touch = g.turn; if (e.awake) e.plan = null; }
        }
        for (const e of g.groups) if (e.n && e.kind === "horde" && !e.choir) for (const o of g.groups)   // crowds join up
          if (o !== e && o.n && o.kind === "horde" && !o.choir && o.room === e.room && o.x === e.x && o.y === e.y && o.awake === e.awake) {
            e.n += o.n; e.touch = e.touch === null ? o.touch : o.touch === null ? e.touch : Math.min(e.touch, o.touch);
            e.sight = e.sight || o.sight; e.sure = e.sure && o.sure; if (known.has(o.id)) known.set(e.id, Math.max(known.get(o.id), known.get(e.id) || 0)); o.n = 0;
          }
        g.groups = g.groups.filter(e => e.n || e.choir);
      }
    }
    function byBack(e, D) {              // in by the door you weren't watching
      const n = numOf(ship, g.room) + letter(here(g.room), D); e.sure = true; known.set(e.id, 2);
      say(`${cap(crowd(e))} ${e.n > 1 ? "come" : "comes"} in by the other door, ${n}${g.hold ? ", behind you" : ""}.`); if (g.hold) g.hold = false;
    }
    function blocked(e) {                // the hauler, standing in the doorway
      const h = g.hauler; if (!h?.block || h.room !== g.room || (h.at && here(g.room).doors && h.at !== K(e.x, e.y)) || ["licker", "hunter", "worms"].includes(e.kind)) return false;
      if (["tank", "goliath", "legion"].includes(e.kind) || (e.kind === "horde" && e.n > 3 && d.roll() < .3)) { h.block = false; say(`${cap(the(e))} ${e.kind === "horde" ? "shove" : "shoves"} the hauler out of the doorway.`); return false; }
      return true;
    }
    function stalk() {                   // a Hunter that has gone off doesn't mean it's gone
      for (const e of g.groups) if (e.gone && !g.over) {
        if (airless(ship, ship.tiles[K(g.x, g.y)])) continue;
        e.gone--; e.x = g.x; e.y = g.y;
        if (e.gone === 1) say("Something shifts its weight in the ceiling above you.");
        if (e.gone) continue;
        delete e.gone; e.room = g.hold ? null : g.room; e.sure = true; known.set(e.id, 2);
        if (watching) { e.touch = g.turn; say("You're watching for it, and you see the Hunter drop before it's on you."); } else e.touch = g.turn - 1;
      }
    }
    function assault() {                 // everything able to act comes at you, one roll each
      const choir = g.groups.find(e => e.kind === "choir"), faltering = choir && choir.stun >= g.turn;
      let room = g.hold ? 1 : 2;
      if (g.barred && g.barred < g.turn) { g.barred = 0; if (g.hold && g.room !== null && g.groups.some(e => e.n && !e.gone && e.awake && e.room !== g.room && touching(g, e))) say("What was holding the door lets go, and it swings open."); }
      for (const e of g.groups.slice()) {
        if (g.over) return;
        if (!e.n || e.gone || !e.awake || e.stun >= g.turn || e.kind === "grabber") continue;
        if (e.reform === g.turn) { if (visible(ship, g).includes(e)) say(`What's left of Legion stops, closes up, and turns every head at once. ${count(e.n, "is", "are")} still standing.`); continue; }
        const near = touching(g, e), sees = near || (["screamer", "choir"].includes(e.kind) && visible(ship, g).includes(e));
        if (!sees || (near && !["screamer", "choir"].includes(e.kind) && (e.touch === null || e.touch >= g.turn) && e.kind !== "boomer")) continue;
        if (e.kind === "licker" && still()) {   // patience: hold still long enough and it moves off
          e.lull = (e.lull || 0) + 1; named.add(e.id);
          if (e.lull < 3) { say("The Licker stops close enough to touch, and listens. It doesn't know where you are."); continue; }
          const far = spread(ship, g, g.x, g.y), out = Object.values(ship.tiles).filter(t => !t.lock && !t.hall && far[K(t.x, t.y)] >= 4 && far[K(t.x, t.y)] <= 8);
          // It goes on foot, in plain view, and never through the player. Once something has been seen it has to leave the way it came.
          const own = spread(ship, g, e.x, e.y), clean = out.filter(t => own[K(t.x, t.y)] < far[K(t.x, t.y)]), t = out.length && d.pick(clean.length ? clean : out);
          if (t) { Object.assign(e, { awake: false, touch: null, lull: 0, plan: null, lair: null, set: false, seek: { x: t.x, y: t.y, room: null, until: g.turn + 8, off: true } }); say("The Licker gives up on you. It turns away and starts off along the wall."); }
          continue;
        }
        e.lull = 0;
        if (e.choir && faltering) continue;
        if (mob(e) && room-- <= 0) continue;
        if (near) named.add(e.id);
        if (g.barred >= g.turn && e.room !== g.room) { say(`${cap(the(e))} ${e.kind === "horde" ? "hit" : "hits"} the other side of the door, and it holds.`); continue; }
        if (near && e.room !== g.room && g.room !== null && wallOn(g.room) && !["screamer", "choir"].includes(e.kind)) continue;   // still on the other side of it
        const r = d.int(1, 3), before2 = g.health, safe = dodged && want.skill + tireless - (limp("leg") ? 1 : 0) - (rotAt(ship, g) ? 1 : 0) >= (r === 3 ? 2 : 1);
        const shield = () => {             // it covers the front, so not from something that's tracking you
          if (!g.shield || r === 3 || !["tank", "licker", "goliath"].includes(e.kind)) return false;
          if (ITEM[g.shield].tough || e.kind === "licker") { say("It hits the shield and the shield holds."); return true; }
          say(`The ${ITEM[g.shield].name} folds and tears out of your hands, and takes most of it.`); delete g.load[g.shield]; g.shield = null; return true;
        };
        rolls.push(`${cap(the(e))}: ${r} of 3, ${["faster", "guarded", "tracking"][r - 1]}`); e.twist = r; say(TWIST[e.kind][r - 1]);
        if (r === 2 && near && !["screamer", "choir", "boomer"].includes(e.kind) && !swung && !(walked && want.push)) {
          if (e.kind === "hunter") { vanish(e, "It doesn't come any closer. Then it's gone, back up into the dark."); continue; }
          say(e.n > 1 ? "They hold there, just out of reach, and don't come in." : "It holds there, covered, and doesn't come in."); continue;
        }
        switch (e.kind) {
          case "horde": {                // position is what saves you: a doorway, a good hit, fewer of them
            const guard = Math.max(0, want.skill) + (g.hold ? 1 : 0) + (won === e.id ? 1 : 0) + (dodged ? 1 : 0) + (g.shield ? 1 : 0) - (r === 1 || (r === 3 && !g.hold) ? 1 : 0);
            if (e.n > Math.max(won === e.id ? 1 : 0, guard)) land(e, "One of them gets you."); else say("You keep them off you.");
            break;
          }
          case "legion": {               // a horde with no end to it. In the open, on Hard and Nightmare, two of them get to you at once
            const guard = Math.max(0, want.skill) + (g.hold ? 1 : 0) + (won === e.id ? 1 : 0) + (dodged ? 1 : 0) + (g.shield ? 1 : 0) - (r === 1 || (r === 3 && !g.hold) ? 1 : 0);
            if (guard >= Math.min(3, Math.ceil(e.n / 2))) { say("You keep them off you."); break; }
            land(e, "One of them gets you."); if (!g.over && !g.hold && e.n > 5 && guard < 2 && ["hard", "nightmare"].includes(ship.difficulty)) land(e, "Another one gets you from the other side.");
            break;
          }
          case "screamer": scream(e); break;
          case "choir": break;
          case "boomer":                 // no roll saves you from this one
            if (e.touch === null || e.touch >= g.turn) { say("It's right on you and starting to swell."); break; }
            say(`It goes off${burst(e)}.`); if (safe) say("You're clear of it."); else hurt("You're right next to it.", false, "blast");
            break;
          case "goliath":
            e.open = g.turn;
            if (safe) say("It goes past you, too heavy to stop, and the plating at its joints gapes open."); else if (!shield()) land(e, "It goes through you.");
            if (!safe) say("The swing carries it past, and the plating at its joints gapes open.");
            break;
          case "hunter": {
            const alone = !g.survivors.some(s => s.with && !s.dead) && !(M?.with && !M.turned);
            if (safe) { say("You're not where it lands."); vanish(e, "It's gone again before you can turn around."); break; }
            land(e, alone ? "It lands on you and tears into you before you can throw it off." : "It gets you.");   // alone, it hurts you like any other hit: no mercy and no sure kill
            if (g.over) break;
            vanish(e, "Then it's gone, back up into the dark.");
            break;
          }
          case "tank": if (safe) say("You're out of the way of it."); else if (!shield()) land(e, "It hits you like a door coming off."); break;
          case "licker": if (safe) say("It goes past you."); else if (!shield()) land(e, "It opens you up on the way past."); break;
          case "worms": land(e, "They get under your clothes and into your skin before you can get clear."); break;
        }
        if (!g.over && g.health < before2 && ["tank", "goliath", "hunter"].includes(e.kind) && rotAt(ship, g)?.spikes && d.roll() < .5) hurt("It puts you down on the spikes.");
      }
    }
    function fresh() {                   // anything newly in view, or newly made out
      let any = false;
      for (const e of visible(ship, g)) {
        const now = clear(ship, g, e) ? 2 : 1, was = known.get(e.id) || 0;
        if (now === 2) e.sure = true;
        if (now <= was) continue;
        any = true; known.set(e.id, now); named.add(e.id);
        const far = away(g, e) * METRES, where = far ? "about " + far + " m " + bearing(g, e.x, e.y) : "right at the door", it = cap(crowd(e));
        say(e.room !== null && e.room !== g.room ? `${it}, just inside the open door, ${where}.` : e.room !== null ? `${it} in here with you.` : now === 1 ? `Something is ${e.awake ? "moving" : "standing"} in the dark of the hall, ${where}. You can't tell what it is or how many.` : was ? `Now you can make it out: ${crowd(e)}, ${where}.` : `${it} in the hall, ${where}.`);
      }
      return any;
    }
    // Where everything in view has got to by the end of the turn. Anything that moved, came in beside the player or went out of
    // sight is said here, unless the turn already said it, so the story and the map can't put it in two places.
    const spoken = {}, which = e => {    // two of a kind in view: one Licker, and another Licker
      const lot = g.groups.filter(o => o.kind === e.kind && !o.choir && (sawAt.has(o.id) || (o.n && !o.gone && inView(o)))); if (lot.length < 2) return the(e);
      return (spoken[e.kind] = (spoken[e.kind] || 0) + 1) > 1 ? "another " + (e.kind === "horde" ? "group of infected" : KIND[e.kind].name) : "one " + (e.kind === "horde" ? "group of infected" : KIND[e.kind].name);
    };
    function whereNow(now) {
      const say2 = t => { placed++; say(t); }, way = e => away(g, e) ? ", " + to(bearing(g, e.x, e.y)) : "", off = e => `about ${away(g, e) * METRES} m ${to(bearing(g, e.x, e.y))}`;
      for (const e of now) {
        if (named.has(e.id) || e.kind === "grabber" || e.choir) continue;
        const was = sawAt.get(e.id), near = touching(g, e), moved = was && !shoved.has(e.id) && (was.x !== e.x || was.y !== e.y || was.room !== e.room), plain = clear(ship, g, e); if (!(was && was.room !== e.room && e.room !== null && e.room === g.room) && (e.room !== null || !(near ? !was?.near || moved || before.x !== g.x || before.y !== g.y : moved))) continue;   // nothing about it has changed
        const who = plain ? which(e) : "whatever is in the dark", it = plain ? cap(who) : "Whatever is in the dark of the hall", blind = e.awake ? "" : " It hasn't noticed you.";
        if (was && was.room !== e.room && e.room !== null && e.room === g.room) say2(`${it} is in here with you now.${blind}`);
        else if (e.room !== null) continue;
        else if (near && !was?.near) say2(moved || (!was && !shoved.has(e.id)) ? `${it} has come in close. It's right beside you now${way(e)}.${blind}` : `You're right beside ${who} now${way(e).replace(/^, /, ", and it's ")}.${blind}`);
        else if (near && (before.x !== g.x || before.y !== g.y)) say2(`${it} has kept up with you. It's still right beside you${way(e)}.${blind}`);
        else if (near && moved) say2(`${it} has come round you. It's still right beside you${way(e)}.${blind}`);
        else if (!near && moved) say2(`${it} has moved. It's ${off(e)} now.${blind}`);
      }
    }
    function lostNow(e, s) {             // it was in view, or the player is looking at the spot it was last seen, and it isn't there
      if (named.has(e.id) || (g.room !== null && !g.hold) || e.kind === "grabber" || e.choir) return; named.add(e.id);
      const was = sawAt.get(e.id), stood = before.x === g.x && before.y === g.y && before.room === g.room, n = Math.abs(s.x - g.x) + Math.abs(s.y - g.y), at = n ? `about ${n * METRES} m ${to(bearing(g, s.x, s.y))}` : "right here";
      if (was && was.room !== null) return;
      const who = which(e), it = cap(who); placed++;
      say(was && (stood || s.turn === g.turn) ? (e.room !== null ? `${it} goes in through door ${numOf(ship, e.room)}${letter(here(e.room))}, ${at}.` : `${it} goes out of sight, ${at}.`)   // they watched it go
        : was ? `You've lost sight of ${who}. You last saw it ${at}.` : `${it} isn't where you last saw it any more.`);
    }
    function rush() {                    // the evacuation order: whatever is still alive heads for the hangar
      if (!g.evac || g.over) return;
      const gone = g.turn - g.evac.from, left = g.evac.until - g.turn, way = ship.rooms.find(r => r.flag === "exit"), far = spread(ship, g, way.door.hx, way.door.hy), mine = spread(ship, g, g.x, g.y);
      if (left <= 0) { g.over = "lost"; return say("The reactor goes. The deck comes up under you, everything turns white, and the ship tears itself apart with you on it."); }
      if (gone === ship.evac >> 1) say("The shaking is getting worse, and it doesn't stop between jolts any more.");
      if (left === 5) say("The speakers say the reactor is about to go.");
      if (gone === 8) for (const s of g.survivors) if (!s.with && !s.dead && s.room !== g.room) s.room = way.id;
      for (const e of g.groups) {        // all but the Choir, which stays where it is
        e.plan = e.seek = null; e.set = false;
        if (e.gone || e.choir || ["choir", "grabber"].includes(e.kind) || touching(g, e) || (e.awake && mine[K(e.x, e.y)] <= 6)) continue;
        if (e.room !== null) { e.room = null; continue; }
        for (let i = 0; i < 5 && far[K(e.x, e.y)] > 2 && !touching(g, e); i++) {
          const n = NEXT.find(([dx, dy]) => far[K(e.x + dx, e.y + dy)] === far[K(e.x, e.y)] - 1), o = wallAt(e.x + n[0], e.y + n[1]); if (o) { wreck(o); break; }
          if (airless(ship, ship.tiles[K(e.x + n[0], e.y + n[1])])) break;
          e.x += n[0]; e.y += n[1];
        }
        if (touching(g, e)) { e.awake = true; e.touch = g.turn; }
      }
    }
    // ---------- the Grabber ----------
    // It waits just inside a door with its arms folded. There's always a sign before it reaches for you the first time: the
    // door is open a hand's width. Once it has you, you get one turn to answer before it starts to pull.
    const NEED = [0, 1, 0, 2];           // how much it takes against each of the three. Low is the one anybody can manage.
    const slick = () => want.skill + tireless - (limp("leg") ? 1 : 0) - (rotAt(ship, g) ? 1 : 0);
    const reaches = e => !(e.stun >= g.turn) && !(e.deaf >= g.turn) && !(e.shy >= g.turn);
    function dodges(e) {
      const r = d.int(1, 3), ok = slick() >= NEED[r]; e.twist = r; e.awake = e.set = e.spotted = true;
      rolls.push(`The Grabber: ${r} of 3, ${["faster", "low", "tracking"][r - 1]}`); return ok;
    }
    function seize(e) {
      Object.assign(e, { awake: true, set: true, spotted: true, sure: true, touch: g.turn }); known.set(e.id, 2);
      g.grip = { id: e.id, from: g.turn }; g.hold = false;
    }
    function arms() {                    // going past one of its doors. True means you've stopped.
      if (g.room !== null) return false;
      const eyes = new Set(sightline(ship, g, g.x, g.y).map(t => K(...t))), running = want.push || want.fast;
      for (const e of g.groups) {
        if (e.kind !== "grabber" || !e.n || e.gone || e.room === null || away(g, e) > 4 || !eyes.has(K(e.x, e.y))) continue;
        const R = here(e.room), far = away(g, e), at = far ? `about ${far * METRES} m ${bearing(g, e.x, e.y)}` : "right beside you";
        if (!e.hint) {
          e.hint = g.turn; if (!g.known.includes(R.id)) g.known.push(R.id);
          const keen = watching || (want.quiet && want.skill > 0) || has(g, "Senses");
          if (keen) { e.spotted = e.sure = true; known.set(e.id, 2); }
          say(`One of the doors here is standing open a hand's width, ${at}, and it's dark inside. It's door ${numOf(ship, R.id)}.${keen ? " Long fingers are folded around the edge of it." : ""}`);
          if (!running) return true;
        }
        if (far > 1 || (e.hint === g.turn && !running) || !reaches(e) || (g.cloak > g.turn && want.quiet)) continue;
        if (framed()) { e.shy = g.turn; e.awake = e.set = e.spotted = true; say("An arm comes out of the open door, far too long, closes on the frame, and can't shift it."); continue; }
        if (dodges(e)) { e.shy = g.turn; e.sure = true; known.set(e.id, 2); say("An arm comes out of the open door, far too long, and closes on the air where you were."); continue; }
        const was = g.been.includes(R.id);
        say(`An arm comes out of the open door, far too long, and gets you by the ${d.pick(["wrist", "collar", "ankle", "back of the belt"])}. It drags you off your feet and in through the door, into ${was ? "the " + R.name : "a room you haven't been in: the " + R.name}.`);
        Object.assign(g, { room: R.id, x: R.door.hx, y: R.door.hy }); g.trail.push(null); if (!was) g.been.push(R.id);
        seize(e); inside2(R, was); return true;
      }
      return false;
    }
    function hands() {                   // the end of a turn with one of them in reach
      if (g.over) return;
      for (const e of g.groups) if (e.kind === "grabber" && e.n && !e.gone && e.room !== null && e.id !== g.grip?.id && e.room !== g.room && reaches(e)) {   // anything built within reach of its door goes in through it
        const o = g.walls.find(p => p.room === null && Math.abs(p.x - e.x) + Math.abs(p.y - e.y) <= 1); if (!o) continue;
        wreck(o); e.shy = g.turn; e.awake = e.set = true;
        if (Math.abs(g.x - e.x) + Math.abs(g.y - e.y) <= 5) { e.hint ||= g.turn; e.spotted = e.sure = true; known.set(e.id, 2); if (!g.known.includes(e.room)) g.known.push(e.room); say("A long arm comes out of the door beside your barricade, gets hold of it, and pulls it in through the door a piece at a time."); }
      }
      if (g.grip) {
        const e = g.groups.find(o => o.id === g.grip.id), free = how => { g.grip = null; if (e) { e.shy = g.turn + 1; e.twist = 0; } say(how); };
        if (!e || !e.n) return free("The fingers stay shut for a moment after it's dead. Then they open.");
        if (e.room !== g.room) { g.grip = null; return; }
        if (e.stun >= g.turn) return free("It lets go of you.");
        if (g.grip.from === g.turn) return;
        const r = d.int(1, 3); e.twist = r; rolls.push(`The Grabber: ${r} of 3, holding on`);
        if (dodged && want.skill + strong + tireless >= NEED[r]) return free("You get one arm loose, and then the rest of you.");
        if (driven) return free("It lets go of you.");
        return hurt(d.pick(["It has you by both arms, and it pulls.", "It takes a better hold, high and low, and pulls both ways at once.", "It braces against the door frame and pulls, slowly, the way you'd take a bird apart."]), false, "crush");
      }
      if (g.room === null) return void arms();
      const e = g.groups.find(o => o.kind === "grabber" && o.n && !o.gone && o.room === g.room && reaches(o));
      if (!e) return;
      if (dodges(e)) return say("The arms come off the wall for you, and you aren't where they close.");
      if (framed()) return say("The arms close on the work frame and can't shift it.");
      say(TWIST.grabber[e.twist - 1] + " They have you before you're done turning."); seize(e);
    }

    // ---------- the rot ----------
    // It isn't after you. It's in the way: it slows you down, holds on to what's in the room, and some of it has spikes.
    const them2 = () => g.survivors.filter(s => s.with && !s.dead);
    function meet(p) {                   // the first time you come to a patch of it
      if (g.rotseen.includes(p.id)) return false;
      g.rotseen.push(p.id); const G2 = ROT[p.growth], far = spread(ship, g, g.x, g.y);
      say(`${g.room === null ? "This stretch of the hall" : "This room"} has the rot in it. ${G2.what}`);
      if (G2.fans) say(g.groups.some(e => e.n && !e.gone && e.room === null && (e.awake || e.seek) && !inView(e) && far[K(e.x, e.y)] <= 6) ? "Every one of them is shut already. Something went by just before you." : "They snap shut as you come level with them.");
      if (p.spikes) say("Spikes stand up out of it, some as long as a forearm.");
      if (p.worms) say("There are worms in it, pale and slow.");
      return true;
    }
    function tumble(p) {                 // running in it
      const r = d.int(1, 3); rolls.push(`Running in the rot: ${r} of 3`);
      if (!(want.skill < 0 ? r > 1 : want.skill < 1 && r === 3)) return false;
      if (p.spikes) hurt("Your feet go out from under you, and you come down on the spikes."); else { ticks += 1; say("Your feet go out from under you, and it takes you a moment to get up out of it."); }
      return true;
    }
    function crawl() {                   // the worms have no interest in the player. Nothing ever says why.
      const p = rotAt(ship, g); if (g.over || !p?.worms) { g.crept = null; return; }
      const major = present(g) && M.with && !M.turned && !M.helmet ? M : null, who = them2(); if (!who.length && !major) return;
      if (g.crept !== p.id) {
        g.crept = p.id; say(`The worms turn toward ${list([...who.map(s => s.name), ...(major ? ["the Major"] : [])])}, all of them, slowly. They don't turn toward you.`);
        if (major && M.lead < INDEPENDENT) { M.helmet = true; say(`The Major looks at them, puts ${w.their} helmet on and seals it.`); }
        return;
      }
      if (d.roll() >= .3) return;
      const one = d.pick([...who, ...(major ? [M] : [])]); rolls.push("The worms: one of them gets there");
      if (one === M) return hitMajor(`A worm goes up the side of the Major's neck before ${w.they} can get a hand to it.`, 1);
      harm(one, "slash"); say(one.dead ? `The worms get to ${one.name}. By the time you've pulled them off, ${one.name} is dead.` : `A worm gets in under ${one.name}'s skin, and it has to be cut out. ${one.name} is hurt: ${sign(one.wound)}.`);
    }
    function scorch() {                  // fire is what clears it
      const p = rotAt(ship, g); if (!p) return false;
      g.burnt.push(p.id); say("The rot goes up, shrinks back from the walls and comes down in strips. Whatever it was holding on to, it isn't any more."); return true;
    }
    // What a room has in it, by name, before any of it is picked up.
    const holds = room => [...[...room.loot.filter(l => !(l in g.shift)), ...Object.keys(g.shift).filter(l => g.shift[l] === room.id), ...(g.finds[room.id] || []).map(f => f.what)].filter(l => l !== "key:" + OVR && (!M || l !== "key:" + MIL))
      .map(l => l === "scrap" ? "a loose magazine" : l === "supplies" ? "a bandage" : l === "magazine" ? "a magazine for the pistol" : l.startsWith("med:") ? KIT[l.slice(4)].a : l.startsWith("item:") ? some(l.slice(5)) : "the " + l.slice(4)), ...(room.rare && !g.rare[room.id] && ITEM[room.rare] && room.rare !== "frame" ? [some(room.rare)] : [])];
    function stuck(room) {               // true if the rot still has hold of what's in here
      if (!rotAt(ship, g) || g.rotten[room.id] > 1) return false;
      const what = holds(room); if (!what.length) { ticks += 1; return false; }
      const tool = framed() || [g.long, ...g.small].some(i => i && usable(i) && (ITEM[i].blade || i === "tool" || i === "toolkit"));
      if (!g.rotten[room.id] && !(tool && want.skill > 0)) {
        g.rotten[room.id] = 1; ticks += 2; say(`You can see ${list(what)} in here, and the rot has grown over ${what.length > 1 ? "all of it" : "it"}. ${what.length > 1 ? "They'll" : "It'll"} have to be worked loose.`); return true;
      }
      g.rotten[room.id] = 2; if (!tool) { ticks += 2; clatter(1); }
      say(tool ? "You cut the growth back until it lets go." : "You work it loose with your hands. It's warm, and it doesn't want to let go."); return false;
    }

    function through(t, from) {          // stepping into a doorway between areas
      if (!g.opened[K(t.x, t.y)]) { g.opened[K(t.x, t.y)] = 1; say(t.lock === MIL && !g.keys.includes(MIL) ? `The Major opens the door to ${beyond(ship, t, from)} with ${w.their} own authorization.` : t.lock === OVR ? `The door to ${beyond(ship, t, from)} stands released. You go through.` : `You open the door to ${beyond(ship, t, from)} with the ${t.lock === MIL ? "Major's access card" : t.lock === SUIT && !g.keys.includes(SUIT) ? "military suit sealed up, armor and helmet" : t.lock}.`); }
      if (M?.with && !M.helmet && airless(ship, t) && from.area) { M.helmet = true; say(`The Major seals ${w.their} helmet and goes out with you.`); }
      const pals = g.survivors.filter(s => s.with), beasts = [g.dog?.with && !g.dog.dead && g.dog, g.hauler?.with && g.hauler].filter(Boolean);
      if (beasts.length && airless(ship, t) && from.area) {
        const wait = ship.rooms.filter(r => r.area === from.area).sort((a, b) => away(g, { x: a.door.hx, y: a.door.hy }) - away(g, { x: b.door.hx, y: b.door.hy }))[0];
        beasts.forEach(o => { o.with = false; o.room = wait.id; }); say(`${cap(list(beasts.map(o => o === g.dog ? "the dog" : "the hauler")))} can't follow you out, and will wait in the ${wait.name}.`);
      }
      if (pals.length && airless(ship, t) && from.area) {
        const wait = ship.rooms.filter(r => r.area === from.area).sort((a, b) => away(g, { x: a.door.hx, y: a.door.hy }) - away(g, { x: b.door.hx, y: b.door.hy }))[0];
        pals.forEach(s => { s.with = false; s.room = wait.id; });
        say(`There's only one suit. ${list(pals.map(s => s.name))} can't follow you out, and will wait in the ${wait.name}.`);
      }
    }

    function heard() {                   // Legion, before anybody opens that door
      const e = g.room === null && !g.heard && g.groups.find(o => o.kind === "legion" && o.n && !o.awake && o.room !== null && away(g, o) <= 3 && spread(ship, g, g.x, g.y)[K(o.x, o.y)] <= 3); if (!e) return false;
      g.heard = 1; if (!g.known.includes(e.room)) g.known.push(e.room);
      say(`There's breathing behind the door ${away(g, e) ? "about " + away(g, e) * METRES + " m " + bearing(g, e.x, e.y) : "right beside you"}. It sounds like a lot of people, and they're all doing it at the same time.`); return true;
    }

    // ---------- moving ----------
    // Getting away from what's on you, or through what's in the way. False means it stopped you.
    // Putting some of a crowd down covers the step back from it, and Legion closing ranks lets go of you altogether.
    function slip(on, block) {
      const able = on.filter(e => !(e.stun >= g.turn) && !(e.reform >= g.turn - 1) && !["screamer", "choir"].includes(e.kind) && !(e.choir && !e.awake) && !(e.kind === "licker" && !e.awake)); if (!able.length) return true;
      const bodies = able.reduce((s, e) => s + (mob(e) ? e.n : 0), 0), big = able.some(e => !["horde", "boomer"].includes(e.kind));
      const lvl = want.skill + tireless - (limp("leg") ? 1 : 0) - (rotAt(ship, g) ? 1 : 0) + (want.push ? strong : 0) - (able.some(e => e.twist === 3) ? 1 : 0) + (won && able.every(mob) ? 1 : 0), what = able.length === 1 ? the(able[0]) : "them";
      if (driven) { say(`You walk through ${what}, and ${what === "it" ? "it lets" : "they let"} you.`); return true; }
      if (lvl >= 1 || (lvl >= 0 && !big && bodies <= 1)) { if (want.push || block) say(`You get past ${what} without being touched.`); return true; }
      if (want.push && lvl < 1 && (bodies >= 3 || big) && (block || lvl < 0)) { hurt(`You try to force your way past ${what} and get dragged back.`); return false; }
      hurt(want.push || block ? `You shove past ${what} and pay for it.` : `${cap(what === "them" ? "one of them" : what)} gets you as you go.`);
      return !g.over;
    }
    let moveFrom = 0;                    // where this move's lines start, so what was done before it stays before it
    function move() {
      moveFrom = events.length;
      const pace2 = want.meters ? Math.max(1, Math.round(want.meters / METRES)) : 0; let only = "";
      if (!want.go && pace2 && want.face && !want.gone && !["use", "shoot", "attack", "build"].includes(want.do)) {   // "12 m aft", and no place named. "Go 12 m fore and listen" walks first.
        const [dx, dy] = DIR[want.face]; let n = 0; while (n < pace2 && open(g, ship.tiles[K(g.x + dx * (n + 1), g.y + dy * (n + 1))])) n++;
        const stop = ship.tiles[K(g.x + dx * (n + 1), g.y + dy * (n + 1))];
        if (n < pace2) only = stop?.lock ? `The door marked ${doorTo(ship, stop.x, stop.y)} is in the way, shut.` : `The hall only goes ${n * METRES} m that way.`;
        if (!n) { cut = true; ticks = Math.max(ticks, 1); return say(stop?.lock ? only : g.room !== null ? "There's no going that way from this door." : "There's nothing that way but wall."); }
        want.go = "h" + K(g.x + dx * n, g.y + dy * n);
      }
      if (want.go === "out") want.go = g.room === null || g.hold ? "" : "h" + K(g.x, g.y);   // just through the door, and no farther
      if (!want.go) return;
      const m = /^([rhdx])(-?\d+)([ab])?(?:,(-?\d+))?$/.exec(want.go), own = g.room === null ? null : here(g.room); let room = m?.[1] === "r" ? here(+m[2]) : null, entry = null, exit = null;
      if (!m || (m[1] === "r" && (!room || !g.known.includes(room.id)))) { cut = true; return say("There's no way to get there that you know of."); }
      if (room && room.id === g.room) return;
      if (g.grip) { cut = dodged = true; ticks = Math.max(ticks, 1); return say("It has hold of you, and you aren't going anywhere until it doesn't."); }
      if (m[1] === "x" && !(exit = own?.doors?.[+m[2]])) { cut = true; return say("There's no other door in here."); }
      const x0 = g.x, y0 = g.y, tag = (r, o) => numOf(ship, r.id) + letter(r, o);
      if (exit && (want.outside || ["hold", "build", "wait", "shoot", "use"].includes(want.do))) {   // over to the other door, and still in the room
        if (exit === own.door) return;
        const lot = g.groups.filter(e => e.kind !== "grabber" && e.n && !e.gone && e.room === g.room); if (lot.length && !slip(lot)) { cut = true; return; }
        g.hold = false; g.barred = 0; use(g, own, exit); g.trail.push(null, [g.x, g.y]); walked = .1; toward = heading(exit.hx - exit.rx, exit.hy - exit.ry); return say(`You cross the ${own.name} to the other door, ${tag(own, exit)}.`);
      }
      // the way there from wherever they're standing, or from another door of the room they're in
      let path, shut = false, tx, ty, goal;
      const plan = (gx, gy) => {
        const to = ship.tiles[K(gx, gy)]; if (!to || !g.seen[K(gx, gy)]) return null;
        if (open(g, to)) return { path: route(ship, g, gx, gy), shut: false };
        const bolt = boltSide(ship, to), round = bolt && g.seen[K(bolt.x, bolt.y)] && route(ship, g, bolt.x, bolt.y);   // go round to the bolt if you can
        return { shut: true, path: round || NEXT.map(([dx, dy]) => [gx + dx, gy + dy]).filter(t => g.seen[K(...t)] && open(g, ship.tiles[K(...t)])).map(t => route(ship, g, ...t)).filter(Boolean).sort((a, b) => a.length - b.length)[0] };
      };
      if (exit) { [tx, ty] = [exit.hx, exit.hy]; path = []; }
      else {
        const mine = o => wallOn(room.id, o), into = !room ? null : !room.doors ? [room.door] : m[3] ? [room.doors["ab".indexOf(m[3])]] : room.doors.filter(o => !mine(o)).length ? room.doors.filter(o => !mine(o)) : room.doors;
        const awful = o => (wallOn(own.id, o) ? 4 : 0) + (g.groups.some(e => e.n && !e.gone && e.awake && e.room === null && Math.abs(e.x - o.hx) + Math.abs(e.y - o.hy) <= 1) ? 12 : 0); let best = null;
        for (const o of own?.doors || [null]) {
          if (o) { g.x = o.hx; g.y = o.hy; }
          for (const w2 of into || [null]) { const [gx, gy] = w2 ? [w2.hx, w2.hy] : [+m[2], +m[4]], p = plan(gx, gy); if (!p?.path) continue; const cost = p.path.length + (o ? awful(o) + (o === own.door ? 0 : 1) : 0); if (!best || cost < best.cost) best = { ...p, cost, tx: gx, ty: gy, entry: w2, exit: o }; }
        }
        g.x = x0; g.y = y0;
        if (best) ({ path, shut, tx, ty, entry, exit } = best);
      }
      goal = ship.tiles[K(tx, ty)];
      if (!path) { cut = true; return say("There's no way to get there that you know of."); }
      if (room?.doors && entry && wallOn(room.id, entry)) { cut = true; return say(`Door ${tag(room, entry)} is still ${wallOn(room.id, entry).door ? "fastened from the inside, the way you left it" : "blocked from the inside, by what you stacked there"}.`); }
      if (pace2 && path.length > pace2) { path = path.slice(0, pace2); room = null; shut = false; goal = ship.tiles[K(...path.at(-1))]; }   // only that far toward it
      const over = own?.doors && exit && exit !== own.door;   // out by the other door

      const lurker = g.room === null ? null : g.groups.find(e => e.kind === "grabber" && e.n && e.room === g.room && reaches(e));   // getting out from under one
      if (lurker && !framed()) { if (dodges(lurker)) lurker.shy = g.turn; else { cut = true; ticks = Math.max(ticks, 1); say("You get as far as the door, and the arms get you."); return seize(lurker); } }
      const host = g.room === null ? undefined : here(g.room).host, on = g.groups.filter(e => e.kind !== "grabber").filter(e => (touching(g, e) && !(over && e.room === null)) || (host !== undefined && !e.gone && e.n && e.room === host && room?.id !== host));
      if (on.length && !slip(on)) { cut = true; return; }
      if (over) { use(g, own, exit); g.trail.push(null, [g.x, g.y]); say(`You cross the ${own.name} and go out by the other door, ${tag(own, exit)}.`); } else if (exit && m[1] === "x") say(`You go out by door ${tag(own, exit)}.`);
      const left = g.room, total = path.length, xa = g.x, ya = g.y;
      if (left !== null && wallOn(left)) { const o = wallOn(left); wreck(o); if (o.door) say("You unfasten the door and open it."); else { ticks += 1; say("You pull enough of the barricade away from the door to get out."); } }
      g.hold = false; if (left !== null) { g.room = null; walked = .1; }
      let steps = 0, thin2 = false, mired = false;
      const halted = left !== null && total > 0 && arms(); if (halted) cut = true;
      for (const [x, y] of halted ? [] : path) {
        const block = g.groups.find(e => !e.gone && e.n && e.room === null && e.x === x && e.y === y);
        if (block && block.deaf >= g.turn && want.quiet && !want.push && !block.awake) {   // it's looking the other way
          say(`You go past ${block.n > 1 ? "them" : the(block)} close enough to touch. ${block.n > 1 ? "None of them turn" : "It doesn't turn"} around.`);
        } else if (block) {
          if (block.plan === "ambush") { pounce(block); if (!want.push) { cut = true; break; } }
          known.set(block.id, 2); block.sure = true; block.awake = true; block.plan = block.seek = null;
          if (!want.push) { cut = true; say(`${cap(crowd(block))} in the way. You stop short.`); break; }
          if (!slip([block], true)) { cut = true; if (g.over) return; break; }
        }
        const from = ship.tiles[K(g.x, g.y)], t = ship.tiles[K(x, y)];
        if (wallAt(x, y)) { ticks += 1; clatter(1); say("You climb over your own barricade."); }
        if (vented(g, t.hall) && !thin2) { thin2 = true; if (!suited()) { hurt("There's no air in this hall. You get across on what's in your lungs.", true, "air"); if (g.over) return; } }
        if (g.body === "frame" && [1, 2, 4].includes(t.area)) { drop("frame"); say("The work frame won't fit through here. You climb out of it and leave it standing."); }
        g.x = x; g.y = y; g.trail.push([x, y]); walked = ++steps;
        if (t.lock) through(t, from);
        look(ship, g); notice(want.quiet ? .3 - Math.max(0, want.skill) * .08 : .8); tremble();
        const rot = rotAt(ship, g), rush2 = want.push || want.fast;
        if (rot) {
          const first = meet(rot);
          if (rush2 && first) { say("You pull up before you're in it."); cut = steps < total; if (cut) break; }   // nobody runs onto spikes they haven't seen
          if (rush2 && !mired) { mired = true; if (tumble(rot)) { if (g.over) return; cut = true; break; } }
          mired = true;
        }
        if (steps % 3 === 0) step(1);
        if (arms()) { cut = true; break; }
        if (heard() && steps < total && !want.push) { cut = true; break; }
        if (fresh() && steps < total) { cut = true; break; }
        const lurk = g.groups.find(e => e.plan === "ambush" && touching(g, e)); if (lurk) { pounce(lurk); if (!want.push) { cut = steps < total; break; } }
        if (g.groups.some(e => touching(g, e) && e.awake && !(steps < 2 && on.includes(e))) && !want.push) { cut = steps < total;   // what you've just got clear of hasn't moved yet
          if (cut) { const lot = g.groups.filter(e => touching(g, e) && e.awake); lot.forEach(e => named.add(e.id)); say(`${cap(list(lot.map(the)))} ${lot.length > 1 ? "reach" : "reaches"} you before you get there, ${lot.length > 1 ? "and they're" : "and it's"} right beside you now${lot.length > 1 || !away(g, lot[0]) ? "" : ", " + to(bearing(g, lot[0].x, lot[0].y))}.`); } break; }
      }
      if (over && !steps && !cut) {      // standing outside a door they've maybe never seen from this side
        ticks = Math.max(ticks, 1); look(ship, g); toward = heading(exit.hx - exit.rx, exit.hy - exit.ry); notice(want.quiet ? .3 - Math.max(0, want.skill) * .08 : .8); tremble();
        const rot = rotAt(ship, g); if (rot) meet(rot); if (!arms()) { heard(); fresh(); }
      }
      if (over) look(ship, g);
      if (steps) ticks = Math.max(ticks, g.hauler?.with && steps > 4 ? 2 : 1);
      if (steps && mired) ticks += 1;    // slow going
      if (steps && framed()) stir(8);
      const T = trip(xa, ya, path.slice(0, steps)), put = s => { const i = over ? events.findIndex(t => t.startsWith("You cross the ")) + 1 : Math.max(moveFrom, events.findLastIndex(t => /^You (unfasten the door|pull enough of the barricade)/.test(t)) + 1); events.splice(i, 0, s); }, did = steps ? `You ${want.quiet ? "creep" : "go"} about ${steps * METRES} m${T.straight ? " " + to(T.first) : ": " + T.text}` : "", ends = () => ` You're in ${whereAt(ship, g)}.`;
      if (g.grip) { if (did) put(did + "."); return; }
      if (cut) { if (did) put(did + " and stop." + ends()); else if (left !== null) say("You're standing just outside the door."); return; }
      if (shut) {
        if (did) say(did + ".");
        const at = ship.tiles[K(g.x, g.y)], to = beyond(ship, goal, at);
        if (goal.lock.startsWith("bolt:") && at === boltSide(ship, goal)) { g.opened[K(tx, ty)] = 1; look(ship, g); return say(`You draw the bolt. The door to ${to} is open now, and it stays open.`); }
        cut = true;
        if (goal.lock === SEAL) return say(`The door to ${to} is sealed for the storm. Nothing aboard opens it.`);
        return say(goal.lock.startsWith("bolt:") ? `The door to ${to} is bolted from the other side.` : goal.lock === OVR ? `The door to ${to} is held shut from the Bridge. Nothing down here opens it.` : `The door to ${to} is locked. It takes the ${goal.lock}, and you don't have it.`);
      }
      if (room && want.outside) { if (did) put(did + "."); return listen(room, entry || room.door, want.listen); }
      if (room) {
        const was = g.been.includes(room.id), mine = /^your /i.test(room.name);
        if (want.listen && left !== room.id) { if (did && steps > 1) put(did + "."); listen(room, entry || room.door, true); if (g.over) return; }   // ear to the door first, then in
        if (blockedUp(g, room) && !force(room)) { cut = true; return; }
        g.room = room.id; if (room.doors) use(g, room, entry || room.door); g.trail.push(null); if (!was) g.been.push(room.id);
        if (steps > 1) say(did + ".");
        say(`You ${want.quiet ? "slip" : "go"} ${mine ? "back into your " + room.name.slice(5).toLowerCase() : was ? "back into the " + room.name + ", number " + numOf(ship, room.id) : "into a room you haven't been in: the " + room.name + ", number " + numOf(ship, room.id)}${room.host !== undefined && !was ? ". There's one door, the one you came in by" : ""}.`);
        if (room.doors) { const A = across(room); say(was ? `You're at door ${tag(room)}.` : `It has two doors. You're at ${tag(room)}, and the other one, ${tag(room, A.o)}, is on the ${A.way} side, about ${A.m} m across the room.`); }
        if (vented(g, room.id)) { say("This room is open to space, and there's no air in it."); if (!suited()) { gasped = true; hurt("You can stand it for a few seconds and no more.", true, "air"); } if (g.over) return; }
        inside2(room, was);
      } else if (did) say(`${did} and stop ${goal.lock ? "in the doorway at the edge of " + areaName(ship, inside(ship, goal)) : goal.hall ? "in the long hall" : "in the hall"}.${ends()}${only ? " " + only : ""}`);
    }

    // At a door, and staying out. What's awake in there can be heard. What isn't takes a good ear, or luck.
    const SOUND = { horde: n => n > 1 ? "slow breathing, more than one of them" : "slow breathing", legion: () => "a lot of people, all breathing at the same time", licker: () => "a light clicking, high up", screamer: () => "somebody's breath catching, over and over", boomer: () => "a wet gurgle, close to the floor", tank: () => "something very heavy shifting its weight", goliath: () => "something very heavy shifting its weight", worms: () => "something soft and wet that never stops moving", choir: () => "one long note, held by a lot of voices" };
    function listen(room, D, then) {
      ticks = Math.max(ticks, 1); toward = heading(D.rx - D.hx, D.ry - D.hy);
      const own = /^your /i.test(room.name), n = "door " + numOf(ship, room.id) + (room.doors ? letter(room, D) : "");
      say(then ? `You stop at ${n} and listen before you open it.` : `You stop outside ${n} and leave it shut.`);
      if (blockedUp(g, room)) say("It doesn't sit right in its frame. Something's stacked against it on the other side.");
      const heard2 = [], ear = want.skill > 0 || want.quiet || /listen|ear\b|hear/i.test(want.what);
      for (const e of g.groups) if (e.n && !e.gone && e.room === room.id && SOUND[e.kind] && (e.awake || ["legion", "choir", "worms"].includes(e.kind) || (ear ? want.skill > 0 || d.roll() < .6 : d.roll() < .3))) heard2.push(SOUND[e.kind](e.n));
      if (g.survivors.some(p => p.room === room.id && !p.dead && !p.with)) heard2.push("somebody trying hard to be quiet");
      if (M && !M.dead && !M.with && M.room === room.id) heard2.push(M.turned ? "boots, and a weapon being checked" : "one person moving about, in boots, with gear on");
      say(heard2.length ? `Through the ${/hatch/i.test(want.what) ? "hatch" : "door"} you can hear ${list([...new Set(heard2)])}.` : own ? "You can't hear anything in there." : "You can't hear anything on the other side of it.");
      if (want.peek && !then && !blockedUp(g, room)) {   // the door open a hand's width, and a look in. Not a step over the sill
        const inside = g.groups.filter(e => e.n && !e.gone && e.room === room.id), people = g.survivors.filter(p => p.room === room.id && !p.dead && !p.with), sly = want.quiet && want.skill > 0;
        say(`You ease ${n} open a hand's width and look in. It isn't locked.`); if (!g.peek.includes(room.id)) g.peek.push(room.id);
        if (inside.length) say(`In there: ${list(inside.map(e => e.kind === "grabber" ? "something with long arms, folded up against the wall" : crowd(e) + (e.awake ? "" : ", not looking this way")))}.`);
        if (M && !M.dead && !M.with && M.room === room.id) say(M.turned ? "The Major is in there, and the rifle comes round to the gap." : "Somebody in olive armor is in there, on their feet, with a rifle pointed at the gap in the door.");
        if (people.length) say(people.length > 1 ? "There are people in there, keeping very still." : "There's somebody in there, keeping very still.");
        if (!inside.length && !people.length && !(M && !M.dead && !M.with && M.room === room.id)) say("Nothing moves in there.");
        for (const e of inside) if (!e.awake && e.kind !== "grabber" && d.roll() < (sly ? .15 : .4)) { pull(e); say(`${cap(the(e))} ${e.n > 1 ? "turn" : "turns"} toward the door.`); }
      }
      if (!then) fresh();
    }

    function inside2(room, was) {        // everything there is to see on coming into a room
      const f = feature(room), rot = rotAt(ship, g, room.id); if (rot) meet(rot);
      if (f && !was) say(`What stands out in here is ${f[1]}.`);
      if (!was && g.power && !g.power.on && plant(room)) say(plant(room) === "board" ? "The breaker board for the whole ship is on the wall, still locked in storm mode." : "The reactor console is lit, and still set to storm mode.");
      find2(room);
      if (!was && /^closed bay/i.test(room.name) && !g.papers.includes("refusal")) say("There's a dead man in a contractor's coverall by the far door. Nobody has moved him.");
      notice(want.quiet ? .5 - Math.max(0, want.skill) * .15 : .9); tremble();
      if (room.boss === "choir") g.groups.forEach(e => { if (e.kind === "choir" || e.choir) e.awake = true; });
      if (fresh()) cut = true;
      let first = true;
      for (const s of g.survivors) if (s.room === room.id && !s.with && !s.dead) {
        say(s.met ? `${s.name} is still here.` : first ? `There's a survivor in here, alive and talking. The name on the uniform is ${s.name}.` : `There's a second one with them. The name on that uniform is ${s.name}.`); s.met = true; first = false;
      }
      if (M && room.id === M.room && !M.met) {
        M.met = M.with = true;
        say(`The Bridge has been barricaded from the inside. A soldier lets you in: a ${M.he ? "man" : "woman"} in scuffed olive-green armor, alone, helmet under one arm, with a small blue light in the middle of the chest plate. The name on it is Smith and the rank is major.`);
        say(`Major Smith is going with you. ${cap(w.their)} authorization opens the military locks.`);
      } else if (M && !M.with && !M.dead && M.met && M.room === room.id) say("The Major is still here.");
      if (!was && /^lifepod/i.test(room.name) && M) say("The civilian lifepods are all here, and every one of them has been disabled.");
      if (room.flag === "exit") say(M ? "One pod in here still works. It's powered up, and it already has a destination set." : "This is a way off the ship.");
    }

    // A barricaded door. The halligan opens it quietly. Anything else is slow and loud, and always gets there in the end.
    function force(room) {
      const id = room.id, first = g.forced[id] === undefined, pry = [g.long, ...g.small].some(i => i && ITEM[i].pry && usable(i)), who = g.survivors.find(s => s.room === id && !s.dead && !s.with);
      if (want.do === "use" && want.item === "breach" && has2("breach")) { g.forced[id] ??= 0; return false; }   // the charge does it
      if (first) { g.forced[id] = 0; say(`The door gives a few centimeters and stops. Somebody has barricaded it from the inside.${who ? " Something moves on the other side, and then goes still." : ""}`); }
      if (pry) { ticks += 1; g.forced[id] = 2; say("You work the halligan into the gap and lean on it until the whole stack slides back. It hardly makes a sound."); return true; }
      if (who && ["talk", "ask"].includes(want.do)) { ticks += 1; g.forced[id] = 2; say("You talk through the gap. After a moment, somebody starts dragging things out of the way."); return true; }
      if (["talk", "ask"].includes(want.do)) { ticks = Math.max(ticks, 1); want.do = "none"; say("You call through the gap. Nobody answers."); return false; }
      if (first && !want.push) return false;
      ticks += 2; stir(14); g.forced[id] = Math.min(2, g.forced[id] + (want.skill > 0 || strong || framed() ? 2 : 1));
      say(g.forced[id] < 2 ? "You put your weight into the door. Something heavy shifts behind it, and the noise carries. It hasn't given yet." : "The stack goes over behind the door and you're through. Everything near here felt that.");
      return g.forced[id] > 1;
    }

    // ---------- doing ----------
    const nearby = o => o.room === g.room && Math.abs(o.x - g.x) + Math.abs(o.y - g.y) <= 1;
    function scrap() {                   // an almost-empty magazine, good for one step
      const id = [g.long, g.pistol].filter(i => i && ITEM[i].mag).sort((a, b) => g.load[a] - g.load[b])[0];
      if (!id) return "an almost-empty magazine that fits nothing you have";
      g.load[id] = Math.min(5, g.load[id] + 1); return `an almost-empty magazine, enough to bring the ${ITEM[id].name} up to ${AMMO[g.load[id]]}`;
    }
    function loot() {                    // one body, one message
      if (M?.dead && !g.keys.includes(MIL) && nearby(M.body)) {
        ticks += 1; g.keys.push(MIL); g.magazines += M.magazines; const kept = give("milrifle", M.rifle);
        say(`You search the Major's body and take ${w.their} access card${M.magazines ? " and " + count(M.magazines, "magazine", "magazines") : ""}. The card works on every military lock.`); say(kept ? `You take ${w.their} rifle too.` : `${cap(w.their)} rifle is here as well, and your hands are full.`); return true;
      }
      if (contractor()) return true;
      const i = g.bodies.findIndex(nearby); if (i < 0) return false;
      const [b] = g.bodies.splice(i, 1); ticks += 1;
      say(`You search ${b.who ? b.who : b.wet ? "what's left of the Boomer, in among the larvae," : "a body"} and find ${pocket(b.item || draw())} There's something personal on the body too.`);
      return true;
    }
    // Never the same thing twice in a row, and never more than two searches in a row without a magazine.
    function draw() {
      const two = g.drawn.slice(-2);
      return two.length === 2 && !two.includes("magazine") ? "magazine" : d.pick(Object.keys(POCKET).filter(k => k !== two.at(-1)).flatMap(k => Array(POCKET[k][1]).fill(k)));
    }
    function pocket(id, quiet) {         // it goes where it's kept, and this is how that reads
      if (!quiet) g.drawn = [...g.drawn, id].slice(-2);
      if (id === "bandage") { g.meds.bandage++; return "a bandage."; }
      if (id === "stick") return give("sticks", 1) ? "a light stick." : "a light stick. You have no room for it, so it stays there.";
      if (id === "tool") return give("tool", 1) ? "a pocket tool: tape and a screwdriver." : "a pocket tool. You have no room for it, so it stays there.";
      const to = [g.long, g.pistol].filter(i => i && ITEM[i].mag).sort((a, b) => g.load[a] - g.load[b])[0]; if (to) g.load[to] = Math.min(5, g.load[to] + 1);
      return `an almost-empty magazine. ${to ? `What's left in it brings the ${ITEM[to].name} up to ${AMMO[g.load[to]]}.` : "Nothing you're carrying takes it."}`;
    }
    function contractor() {              // the man who was turned away
      if (g.room === null || !/^closed bay/i.test(here(g.room).name) || g.papers.includes("refusal")) return false;
      ticks += 1; g.papers.push("refusal"); const got = give("toolkit");
      say(`You go through the contractor's coverall. The clearance refusal is in the chest pocket, signed, the same one that's in your storm log.`);
      say(got ? "His toolkit is under him, a full one, and you take it." : "His toolkit is under him, a full one, and you have no room to carry it. It stays there.");
      return true;
    }

    // ---------- injuries ----------
    // It's the injury that has to be treated, the newest one first. A bandage is worth one step on any of them. A kit
    // only works if what's done with it is right, and it's used up either way.
    const someone = () => g.survivors.find(o => o.id === want.target && !o.dead && (o.with || (g.room !== null && o.room === g.room))) || null;
    const anyone = () => someone() || g.survivors.find(o => !o.dead && (o.with || (g.room !== null && o.room === g.room))) || null;
    function tend() {
      const who0 = want.target === "m1" && present(g) && !M.turned ? M : want.target === "d1" && dogHere() ? g.dog : someone() || g;
      // Asking somebody who isn't hurt to patch you up is treating yourself, with their hands if it's the Major.
      const whole = who0 !== g && !(who0 === M ? M.wounds.length : who0 === g.dog ? g.dog.hurt : who0.hurt), who = whole && g.wounds.length ? g : who0; if (who !== who0 && who0 === M) want.treat = "major";
      const me = who === g, name = me ? "yourself" : who === M ? "the Major" : who === g.dog ? "the dog" : who.name, Name = cap(name);
      if (want.kit === "stim" || want.treat === "stimulant") {
        if (!g.meds.stim) return say("You don't have a stimulant.");
        ticks = Math.max(ticks, 1); g.meds.stim--; g.stim = g.turn + 10; return say(g.wounds.length ? "The stimulant goes in and the hurt moves a long way off. For ten turns you can use everything you have, and all of it a little better. Nothing has healed." : "The stimulant goes in. For ten turns everything you do comes a little quicker and surer.");
      }
      const w = me ? g.wounds.at(-1) : who === M ? M.wounds.at(-1) : who.hurt && who.wound;
      if (!w) return say(me ? "You're not hurt." : `${Name} isn't hurt.`);
      const helper = want.treat === "major", N = INJURY[w.is].needs, bad = (me || who === M ? who.health : 2) === 1;
      if (helper && (!me || !present(g) || M.turned)) return say(me ? "The Major isn't here to do it." : "The Major leaves that one to you.");
      const holds = (k, n) => g.meds[k] > 0 && KIT[k].does?.includes(n), right = n => (bad ? ["trauma", "aid"] : ["aid", "trauma"]).find(k => holds(k, n));
      const best = N.find(n => n === "rest" || right(n)) || N[0], how0 = helper || (ship.difficulty === "easy" && !want.treat) ? best : want.treat;
      // Something they made for this is what they mean, unless they name something else or have the right kit.
      if (!helper && !want.object && !want.kit && !want.item && want.treat && !right(want.treat)) { const o = g.stuff.find(o => g.junk[o.name]?.for === want.treat); if (o) want.object = o.name; }
      const made = !helper && !want.kit && mine() >= 0 ? g.junk[g.stuff[mine()].name] : null, how = how0 || made?.for || "";
      const mend = why => {
        if (me) { g.wounds.pop(); g.health++; } else if (who === M) { M.wounds.pop(); M.health++; M.bond = Math.min(100, M.bond + 3); } else { who.hurt = false; delete who.wound; if (who !== g.dog) who.owes = true; }
        const left = me ? g.wounds.at(-1) : who === M ? M.wounds.at(-1) : null;
        say(`${why} ${me ? "You're" : `${Name} is`} ${me || who === M ? HEALTH[who.health] : "steady again"}${me || who === M ? " now" : ""}${left ? `, and there's still ${sign(left)}` : ""}.`);
      };
      if (N[0] === "rest" && !want.kit && !busy2() && ["", "rest"].includes(how)) { ticks = Math.max(ticks, 3); return mend("You sit upright against the wall and breathe slowly until it comes easier."); }
      if (want.kit && !g.meds[want.kit]) return say(`You don't have ${KIT[want.kit].a}.`);
      const hold = who2 => { who2.held = true; };
      // One check for all of it: how well it was done, 1 to 5, and what it was done with. Whatever's to hand -1, a bandage 0, a first aid kit +1, a trauma kit +2.
      // An Injured wound mends at 3 and a Critical one at 4. One short, it holds and doesn't mend. The wrong treatment never works.
      const MOD = { bandage: 0, aid: 1, trauma: 2 }, mine2 = me || who === M, result = mod => { const d = want.skill + 2 + mod - (bad ? 4 : 3); return d >= 0 ? 2 : d === -1 || (bad && d === -2) ? 1 : 0; };   // a hold on a Critical wound is only borrowed time, so trained work earns it
      const short = did => { ticks = Math.max(ticks, 1);
        if (bad && mine2) { if (who.held) return say(`${did} There's a dressing on it already, and this buys no more time than that one did.`); hold(who); return say(`${did} It holds for now. It isn't mended. It buys ${me ? "you" : "the Major"} time to find something better, and no more than that.`); }
        return say(`${did} It's on, and it isn't done well enough to mend anything. It's still ${sign(w)}.`); };
      // The Major with no kit to hand still knows how. It holds a bad wound and mends nothing.
      if (helper && bad && !["aid", "trauma", "bandage"].some(k => g.meds[k])) { ticks = Math.max(ticks, 1); if (g.held) return say(g.bleed >= 5 ? "The Major checks the dressing. It's losing, and there's nothing more to be done with bare hands." : "The Major checks the dressing. It's holding, for now."); hold(g); return say("The Major packs it with what's to hand and bears down on it, quick and sure. It holds for now. It isn't mended, and it buys you time to find something better, no more than that."); }
      if (want.object && !want.kit && !helper && loose()) {   // a belt, a shirt, a pen. It works if they know what they're doing.
        const i = mine(), what = i < 0 ? want.object : plain(g, g.stuff[i].name), do2 = made?.std ? "use" : "make do with"; ticks = Math.max(ticks, 1);
        if (!how) return say(`You have the ${what} ready, and nothing's been done with it yet.`);
        if (i >= 0) g.stuff.splice(i, 1);
        if (!N.includes(how)) return say(`You try it with the ${what} on ${name}, and it doesn't take. ${NOGOOD[w.is]} It's still ${sign(w)}.`);
        const r = result(made?.std ? 0 : -1);   // improvised -1, standard the same as a bandage
        if (r === 2) return mend(`You ${do2} the ${what}, and it's done well enough to do a kit's work.`);
        if (r === 1) return short(`You ${do2} the ${what} on ${name}.`);
        return say(`You try it with the ${what} on ${name}, and it doesn't take. It's the right idea, and it's too loosely done to hold. It's still ${sign(w)}.`);
      }
      const kit = want.kit || (want.item === "tool" && has2("tool") ? "tool" : "") || (how && right(how)) || (how && ["aid", "trauma"].find(k => holds(k, how))) || (g.meds.bandage ? "bandage" : "") || (how === "splint" && has2("tool") ? "tool" : "") || (how ? "" : (bad ? ["trauma", "aid"] : ["aid", "trauma"]).find(k => g.meds[k]) || "");
      if (!kit) return say(how ? "You have nothing to do that with." : "You have nothing to patch anybody up with.");
      ticks = Math.max(ticks, 1);
      if (kit === "bandage") { g.meds.bandage--; if (helper) return mend("The Major puts your bandage on you, quick and sure."); const r = result(0);
        return r === 2 ? mend(`You use a bandage on ${name}.`) : r === 1 ? short(`You get a bandage onto ${name}.`) : say(`You use up a bandage on ${name}, and it doesn't take. It's on too loosely to do anything. It's still ${sign(w)}.`); }
      if (!how) return say(kit === "tool" ? "You have the tape out, and nothing's been done with it yet." : `You get the ${KIT[kit].name} open. In it: ${KIT[kit].note.split(". ")[0]}. Nothing's been done with any of it yet.`);
      if (me && !helper && want.skill < 1 && ((how === "pack" && w.is === "torso") || (limp("arm") && ["tourniquet", "splint", "pack"].includes(how)))) return say("You can't get enough force on it, working on yourself. Nothing's used up.");
      const idea = N.includes(how) && (kit !== "tool" || how === "splint"), worth2 = kit === "tool" ? -1 : KIT[kit].does.includes(how) ? MOD[kit] : 0, r = helper ? 2 : result(worth2), a = kit === "tool" ? "the tape" : kit === "trauma" ? "the trauma kit" : KIT[kit].a;   // a kit with nothing made for the job is only its bandages
      if (kit === "tool") lob("tool"); else g.meds[kit]--;
      const left = kit === "trauma" ? g.meds.trauma ? ` There's enough left in the kit for ${g.meds.trauma} more.` : " That was the last of the kit." : "";
      if (!idea) return say(`You use ${kit === "trauma" ? "some of " : "up "}${a} on ${name}, and it doesn't take. ${NOGOOD[w.is]} It's still ${sign(w)}.${left}`);
      if (r === 1) return short(`You use ${a} on ${name}.${left}`);
      if (!r) return say(`You use ${kit === "trauma" ? "some of " : "up "}${a} on ${name}, and it doesn't take. It's the right idea, done wrong. It's still ${sign(w)}.${left}`);
      mend(helper ? `The Major uses your ${KIT[kit].name} on you, quick and sure.${left}` : `You use ${a} on ${name}, and it holds.${left}`);
    }

    // Slapping a bandage on can be done in a fight. Working on somebody can't.
    const patch = () => {
      if (!busy2() || want.kit === "stim" || want.treat === "stimulant" || (g.meds.bandage && ["", "bandage"].includes(want.kit) && !want.treat && !(want.object && mine() >= 0)) || (!g.wounds.length && !want.target)) return tend();
      const on = g.groups.filter(o => touching(g, o) && o.awake).map(the), i = mine(), what = i >= 0 ? plain(g, g.stuff[i].name) : want.kit ? KIT[want.kit].name : want.object || ({ press: "wound", pack: "wound", seal: "wound", burn: "burn", major: "Major" }[want.treat] || want.treat) || "wound";
      return say(`You go for the ${what}, and ${NOAID} ${list(on)} on you. Nothing's used up, and nothing's any better.`);
    };

    // ---------- people and what's theirs ----------
    // Everybody has one small thing and knows it. They give it, trade it, use it or keep it, and they remember which way it went.
    function barter(force) {
      if (want.target === "m1" && present(g) && !M.turned) { ticks = Math.max(ticks, 1); return say("The Major keeps what the Major is carrying."); }
      const s = anyone(); if (!s) return say("There's nobody here to ask.");
      ticks = Math.max(ticks, 1); s.told = true;
      if (!s.has) return say(`${s.name} has nothing left to give you.`);
      const what = POCKET[s.has][0], hand2 = () => { const id = s.has; s.has = null; return pocket(id, true); };
      if (force) {
        s.sour = true;
        if (want.skill < 0) say(`You try to take it off ${s.name}, who gets loose of you and keeps it.`); else say(`You take it off ${s.name} by force: ${hand2()}`);
        if (s.with && g.room !== null) { s.with = false; s.room = g.room; say(`${s.name} isn't going anywhere with you now.`); }
        return;
      }
      if (s.sour) return say(`${s.name} remembers what you did, and gives you nothing.`);
      if (s.hurt && s.has === "bandage" && !s.owes) { s.has = null; s.hurt = false; delete s.wound; return say(`${s.name} had a bandage, and has used it.`); }
      const swap = want.item && carried(g).includes(want.item) && ITEM[want.item].slot === "small" ? want.item : want.kit && g.meds[want.kit] ? want.kit : mine() >= 0 ? "stuff" : "", soft = s.owes || s.mind === "gives";
      const yes = soft || (s.mind === "trades" ? swap || want.skill > 0 : (swap && want.skill > 0) || want.skill > 1);
      if (!yes && want.skill > 0) return say(`${s.name} hears the case out, and still wants something in hand for ${what}.`);   // a good argument alone doesn't move the ones who hold on to things
      if (!yes) return say(`${s.name} has ${what} and ${s.mind === "trades" ? "wants something for it" : "isn't giving it up"}.`);
      if (swap === "stuff" && !soft) say(`${s.name} takes your ${plain(g, g.stuff.splice(mine(), 1)[0].name)} for it.`);
      else if (swap && !soft) { say(`${s.name} takes your ${KIT[swap]?.name || called(g, swap)} for it.`); if (KIT[swap]) g.meds[swap]--; else lose(swap); }
      say(`${s.name} gives you ${hand2()}`);
    }
    const lose = id => { delete g.load[id]; delete g.named[id]; if (ITEM[id].slot === "small") g.small = g.small.filter(o => o !== id); else g[ITEM[id].slot] = null; };
    function hand() {                    // giving something away
      const to = want.target === "m1" && present(g) && !M.turned ? M : anyone();
      if (!to) return say("There's nobody here to give it to.");
      const name = to === M ? "the Major" : to.name, id = want.item && carried(g).includes(want.item) ? want.item : "", kit = want.kit && g.meds[want.kit] ? want.kit : "";
      const odd = !id && !kit && !want.mag && loose();
      if (!id && !kit && !odd && !(want.mag && g.magazines)) return say("You don't have that to give.");
      ticks = Math.max(ticks, 1);
      if (odd) { const i = mine(), what = i < 0 ? want.object : plain(g, g.stuff.splice(i, 1)[0].name); return say(`You give ${name} the ${what}.`); }
      if (want.mag) { if (to !== M) return say(`${name} has nothing to put it in.`); g.magazines--; M.magazines++; return say("You hand the Major a magazine."); }
      if (to === M) {
        if (id !== "plasmapistol") return say("The Major tells you to hang on to it.");
        lose(id); M.bond = Math.min(100, M.bond + 2); return say(`You hand the plasma pistol to the Major. ${cap(w.they)} makes it safe and puts it away.`);
      }
      to.owes = true; to.sour = false;
      if (kit) { g.meds[kit]--; if (to.hurt && kit === "bandage") { to.hurt = false; delete to.wound; return say(`You give ${name} a bandage, and it goes on at once.`); } return say(`You give ${name} ${KIT[kit].a}.`); }
      const what = called(g, id); lose(id); say(`You give ${name} the ${what}.`);
    }

    // ---------- loose things, cargo and lifepods ----------
    // Which carried thing they mean. Something they made is known by its head word, so "my tourniquet" is the belt tourniquet
    // with the spoon in it, and "my belt" still isn't.
    const mine = () => {
      if (!want.object) return -1;
      const q = flat(want.object), qw = q.split(" ").map(stemOf), at = g.stuff.findIndex(o => flat(o.name) === q || flat(plain(g, o.name)) === q); if (at >= 0) return at;
      let best = -1, score = 0;
      g.stuff.forEach((o, i) => { const J = g.junk[o.name]; if (!J) return; const dw = flat(J.desc).split(" ").map(stemOf), n = qw.filter(w => w.length > 2 && dw.includes(w)).length; if ((qw.includes(headOf(J.desc)) || (n > 1 && n * 2 >= qw.length) || (n && want.do === "heal" && J.for && J.for === want.treat) || q === "junk") && n + 1 > score) { best = i; score = n + 1; } });
      return best >= 0 ? best : g.stuff.findIndex(o => !g.junk[o.name] && ((" " + o.name + " ").includes(" " + want.object + " ") || (" " + want.object + " ").includes(" " + o.name + " ")));
    };
    const loose = () => !!want.object && !want.full && (mine() >= 0 || want.real || (!want.ghost && !counts(want.object)));   // a ghost is something nobody has ever described here
    function keep(name, big) {           // pockets don't fill up. Only one thing at a time takes both arms.
      const old = big ? g.stuff.findIndex(o => o.big) : -1, was = old >= 0 ? g.stuff.splice(old, 1)[0].name : "";
      if (was) (g.about[spot()] ||= []).push(was);
      g.stuff.push({ name, big: !!big }); return was;
    }
    // Gear the player means by its ordinary name: what they're carrying, or what's lying here.
    const names = n => { const o = want.object; n = n.toLowerCase(); return !!o && (n === o || (" " + n).endsWith(" " + o) || (" " + o).endsWith(" " + n)); };
    const lying = () => (g.left[spot()] || []).find(l => names(l[2] || ITEM[l[0]].name)), laidHere = () => g.laid[spot()] || [];
    function gear() {
      if (want.item || want.kit || want.mag || !want.object) return;
      { const i = mine(); if (i >= 0 && g.junk[g.stuff[i].name] && !Object.keys(KIT).some(k => g.meds[k] > 0 && KIT[k].name === want.object)) { want.ghost = false; want.real = true; return; } }   // what they made comes before anything it's named after
      if (/\b(spare )?mag(azine)?s?\b/.test(want.object) && g.magazines > 0 && ["drop", "give", "use", "none"].includes(want.do)) { want.mag = true; want.ghost = false; want.real = true; if (want.do !== "use" && want.do !== "none") want.object = ""; return; }   // the spare magazine is counted, so it has to come off the count
      { // "the plasma pistol" isn't the pistol. A name that is some other real thing's whole name is that thing, and it has to be carried or lying here.
        const o = want.object, own = carried(g).some(id => called(g, id).toLowerCase() === o), full = Object.keys(ITEM).filter(id => { const n = ITEM[id].name.toLowerCase(); return o === n || (" " + o).endsWith(" " + n); }).sort((p, q) => ITEM[q].name.length - ITEM[p].name.length)[0];
        if (!own && full && !carried(g).includes(full) && !(g.left[spot()] || []).some(l => l[0] === full)) { want.ghost = true; return; }
      }
      const mine2 = carried(g).find(id => names(called(g, id))), kit = Object.keys(KIT).find(k => names(KIT[k].name));
      if (mine2) { want.item = mine2; want.ghost = false; want.real = true; if (["attack", "shoot", "use", "drop", "give", "stow"].includes(want.do)) want.object = ""; return; }
      if (kit && g.meds[kit] > 0) { want.ghost = false; want.real = true; if (["drop", "give", "heal", "use"].includes(want.do)) { want.kit = kit; want.object = ""; } return; }
      if (kit && laidHere().includes(kit)) { want.ghost = false; want.real = true; if (["take", "grab"].includes(want.do)) want.kit = kit; return; }
      const l = lying(); if (!l) return;
      want.ghost = false; want.real = true;
      if (["take", "grab"].includes(want.do)) { want.item = l[0]; want.do = "take"; want.object = ""; return; }
      const W = ITEM[l[0]], room2 = W.slot === "small" ? g.small.length < 5 : !g[W.slot];   // in reach, and they've got a hand for it
      if (!room2) { want.full = l[2] || W.name; return; }
      g.left[spot()].splice(g.left[spot()].indexOf(l), 1); if (l[2]) g.named[l[0]] = l[2]; give(l[0], l[1]); say(`You pick up the ${called(g, l[0])}.`);
      want.item = l[0]; if (["attack", "shoot", "use"].includes(want.do)) want.object = "";
    }
    const none = () => want.full ? `The ${want.full} is lying right here, and you haven't got a free hand for it. Something would have to be put down first.` : `There's no ${want.object.replace(/^(an?|the|some|my) /i, "")} here.`;
    function grab() {                    // anything at all
      if (want.kit && laidHere().includes(want.kit)) return pickUp(want.kit);
      if (want.mag && laidHere().includes("magazine")) return pickUp("magazine");
      if (want.item && (g.left[spot()] || []).some(l => l[0] === want.item)) { want.object = ""; return take(); }
      if (!want.object) return say("There's nothing here to pick up.");
      if (!loose()) return say(none());
      ticks = Math.max(ticks, 1);
      const here2 = g.about[spot()] || [], i = here2.findIndex(n => n.includes(want.object) || want.object.includes(n)), name = i < 0 ? want.object : here2.splice(i, 1)[0], was = keep(name, want.big);
      say(`You ${was ? `put the ${plain(g, was)} down and ` : ""}take the ${plain(g, name)}.`);
    }
    function pickUp(k) { const L = laidHere(); L.splice(L.indexOf(k), 1); ticks = Math.max(ticks, 1); if (k === "magazine") g.magazines++; else g.meds[k]++; say(`You pick the ${k === "magazine" ? k : KIT[k].name} back up.`); }
    function putDown() {
      const i = mine(), id = want.item && carried(g).includes(want.item) ? want.item : "", kit = want.kit && g.meds[want.kit] > 0 ? want.kit : want.mag && g.magazines > 0 ? "magazine" : "";
      if (kit) { ticks = Math.max(ticks, 1); if (kit === "magazine") g.magazines--; else g.meds[kit]--; (g.laid[spot()] ||= []).push(kit); return say(`You put the ${kit === "magazine" ? kit : KIT[kit].name} down.`); }
      if (i < 0 && !id) return say("You don't have that on you.");
      ticks = Math.max(ticks, 1);
      if (id) { const what = called(g, id); drop(id); return say(`You put the ${what} down.`); }
      const [o] = g.stuff.splice(i, 1); (g.about[spot()] ||= []).push(o.name); say(`You put the ${plain(g, o.name)} down.`);
    }
    // Whatever else the player comes up with. The reader has said whether it would really work. The few things that touch a
    // fight are worked out here, and all the rest belongs to the writer.
    let yours = "", idle = "Nothing changes.";
    // Nothing here for the rules to work on. If the player had some ordinary thing in mind, that's a story and not a no.
    const moot = msg => { if (!want.object && !want.what) return say(msg); idle = msg; yours ||= want.what || "none"; };
    // Anything the player puts together and holds on to is junk (what it is). The reader says whether it's improvised or as good
    // as the proper thing. Calling it standard isn't enough by itself: the move has to be a 3 or better, like everything else.
    function make() {
      const on = g.groups.filter(o => touching(g, o) && o.awake); if (on.length) return say(`There's no putting anything together with ${list(on.map(the))} on you.`);
      ticks = Math.max(ticks, 2); say(`You ${want.what}.`);
      if (want.skill < 0) return say("It comes apart in your hands, and there's nothing worth keeping.");
      const kits = Object.keys(KIT).filter(k => k !== "stim"), lying2 = g.about[spot()] || [];
      for (const q of new Set(want.parts.map(flat))) {     // what they were carrying and used up in it
        const hit = n => flat(n) === q || (" " + q + " ").includes(" " + flat(plain(g, n)) + " ") || (" " + flat(plain(g, n)) + " ").includes(" " + q + " "), i = g.stuff.findIndex(o => hit(o.name)); if (i >= 0) { g.stuff.splice(i, 1); continue; }
        const j = lying2.findIndex(hit); if (j >= 0) { lying2.splice(j, 1); continue; }
        const k = kits.find(k => g.meds[k] > 0 && (" " + q + " ").includes(" " + KIT[k].name + " ")) || (/\bgauze\b/.test(q) && g.meds.trauma > 0 ? "trauma" : ""); if (k) g.meds[k]--;
      }
      const std = want.proper && want.skill > 0, name = label(g, want.made, std), was = keep(name, want.big);
      say(`${was ? `You put the ${plain(g, was)} down to carry it` : "You keep what you've made"}: ${name}, ${std ? "standard. It'll do the job as well as the proper thing" : "improvised. It's a stand-in, and it'll do in a pinch"}.`);
    }
    function attempt() {
      if (!want.what) return;
      const at = mine(), id = want.item && carried(g).includes(want.item) ? want.item : "";
      if (want.object && !loose()) return say(none());
      if (want.made) return make();
      const p = want.idea ? Math.max(0, Math.min(3, want.idea + (want.skill > 0 ? 1 : want.skill < 0 ? -2 : 0))) : 0, seen = visible(ship, g).filter(o => !o.gone && o.n), room = g.room === null ? null : here(g.room), hall = !room && ship.tiles[K(g.x, g.y)].hall;
      const e = seen.find(o => o.id === want.target) || seen.filter(o => touching(g, o))[0] || seen.sort((a, b) => away(g, a) - away(g, b))[0], can = o => p > 2 || !beast(o), again = o => p - Math.max(0, (o.fooled || 0) - 1);   // the same thing gets two good tricks out of you, and then they wear thin
     
      const line2 = !room || g.hold || (room.host === undefined && !vented(g, room.id)) ? sightline(ship, g, g.x, g.y).filter(([x, y]) => open(g, ship.tiles[K(x, y)]) && (x !== g.x || y !== g.y)) : [], mark = e && e.room === null ? heading(e.x - g.x, e.y - g.y) : want.face || g.face;
      const throwTo = want.gone && line2.map(([x, y]) => ({ x, y, d: Math.abs(x - g.x) + Math.abs(y - g.y), way: heading(x - g.x, y - g.y) })).filter(t => t.d <= 7).sort((a, b) => (b.way === mark) - (a.way === mark) || (want.meters ? Math.abs(a.d * METRES - want.meters) - Math.abs(b.d * METRES - want.meters) : b.d - a.d))[0];
      const fits = { distract: seen.length > 0 || (!!throwTo && want.idea > 0), slow: seen.some(o => o.awake), block: !!room, hurt: !!e && away(g, e) <= CLEAR, light: !!hall && !g.lit[hall], hide: seen.some(o => o.awake) }, does = Object.hasOwn(fits, want.effect) && fits[want.effect];   // with nothing around for it to work on, it's only story
      ticks = Math.max(ticks, 1);
      if (want.effect === "block" && !room && want.idea > 0 && want.do !== "build") { build(); return; }
      if (want.gone && want.do !== "drop") { if (want.mag && g.magazines > 0 && at < 0 && !id) { g.magazines--; (g.laid[spot()] ||= []).push("magazine"); } else if (at >= 0) (g.about[spot()] ||= []).push(g.stuff.splice(at, 1)[0].name); else if (id && (want.do !== "use" || ITEM[id].gun || ITEM[id].blade)) drop(id); }
      if (!does) { yours = want.what; return; }
      say(`You ${want.what}.`);
      if (!p) return say("It doesn't do what you wanted.");
      if (want.effect === "distract") {
        if (throwTo) clatter(Math.max(1, want.noise), throwTo);
        if (!seen.length) return say(`It lands about ${throwTo.d * METRES} m ${bearing(g, throwTo.x, throwTo.y)}, and anything near there will have heard it.`);
        const them = seen.filter(o => can(o) && !(touching(g, o) && o.awake && p < 2) && again(o) > 0); if (!them.length) return say("Nothing here falls for it.");
        them.forEach(o => { const k = again(o); if (o.awake) o.stun = Math.max(o.stun, g.turn + k - 1); o.deaf = g.turn + k; if (!o.awake && throwTo) look2(o, throwTo); o.fooled = (o.fooled || 0) + 1; });
        return say(`${cap(list(them.map(crowd)))} ${them.length > 1 || them[0].n > 1 ? "turn" : "turns"} toward it. That buys you ${p < 2 ? "a moment" : p < 3 ? "a little time" : "some real time"}.`);
      }
      if (want.effect === "slow") {
        const them = seen.filter(o => o.awake && can(o) && again(o) > 0); if (!them.length) return say("It comes straight through that.");
        them.forEach(o => { o.stun = Math.max(o.stun, g.turn + (again(o) > 1 ? 1 : 0)); o.fooled = (o.fooled || 0) + 1; }); return say(`It holds up ${list(them.map(o => o.n > 1 ? crowd(o) : the(o)))}${p > 1 ? "" : ", barely"}.`);
      }
      if (want.effect === "block") {
        if (busyIn()) return say("They're already inside.");
        if (room.host === undefined) return latch(p);
        g.hold = true; g.barred = g.turn + (p > 2 ? 1 : 0); return say(p > 1 ? "The door's shut, and it'll take them some work to get it open." : "The door's shut. It won't stay that way long.");
      }
      if (want.effect === "hurt") return blast(e, mob(e) ? p * 2 : plated(e) || beast(e) ? (p > 2 ? 2 : 0) : p > 2 ? 4 : 2, "It works.");
      if (want.effect === "light") { g.lit[hall] = 1; say("You can see the whole length of the hall."); fresh(); return; }
      if (busy2()) return say("There's no hiding from them now.");
      watching = true; if (want.do === "none") want.do = "hide"; say("You're out of sight, for now.");
    }
    function stow() {
      if (!hauled()) return say("There's nothing here to load it on.");
      const id = want.item; if (!carried(g).includes(id)) return say("You don't have that to load.");
      if (g.hauler.cargo.reduce((n, l) => n + bulk(l[0]), 0) + bulk(id) > 10) return say("The hauler is full.");
      ticks = Math.max(ticks, 1); const what = called(g, id); g.hauler.cargo.push(g.named[id] ? [id, g.load[id], g.named[id]] : [id, g.load[id]]); lose(id); say(`You strap the ${what} down on the hauler.`);
    }
    const podBay = () => g.room !== null && /^lifepod/i.test(here(g.room).name);
    // The restart: the board in Power Distribution and the console in Reactor Control, in either order. Until both are done it's emergency lighting.
    function restart(which) {
      if (g.power.on) return say("The power's back already.");
      if (busy2()) return say("Not with them on you.");
      const need = stretches(ship), where = which === "board" ? "the breaker board" : "the reactor console", done = () => g.power.board >= need && g.power.reactor >= need;
      ticks = Math.max(ticks, 1);
      if (g.power[which] >= need) return say(`${cap(where)} is out of storm mode. The rest of it is in ${which === "board" ? "Reactor Control" : "Power Distribution"}.`);
      if (want.skill < 0) { g.power[which] = 0; return say(`You do it in the wrong order. ${cap(where)} trips and drops all the way back into storm mode.`); }
      if (want.skill < 1) return say(`You throw a few switches on ${where}. Nothing holds, and it stays in storm mode.`);
      if (++g.power[which] < need) return say(`Part of ${where} comes out of storm mode and holds. There's more of it to do.`);
      if (!done()) return say(`${cap(where)} comes out of storm mode and stays there. It's waiting on ${which === "board" ? "Reactor Control" : "Power Distribution"}.`);
      g.power.on = true; look(ship, g); say("The deck hums, and the lights come up one hall after another, all the way through the ship. The emergency lamps go out. Somewhere aft, the lifepod bay wakes up.");
    }
    function repair() {
      if (g.power && g.room !== null && plant(here(g.room))) return restart(plant(here(g.room)));
      if (!podBay()) return say("There's nothing here you can repair.");
      if (busy2()) return say("Not with them on you.");
      ticks = Math.max(ticks, 1);
      if (g.power && !g.power.on) return say("You get a panel off one of the lifepods, and everything behind it is dead. There's no power to the bay.");
      if (!has2("toolkit")) return say("You get a panel off one of the lifepods, and you don't have the tools to do anything about what's behind it.");
      if (g.pods > 2) return say("There isn't another lifepod in here worth the work.");
      if (want.skill < 0) { g.fix = 0; return say("You get it wrong, and everything you'd done has to come back out."); }
      if (want.skill < 1) return say("You work at the lifepod and don't find what was done to it.");
      if (++g.fix < 3) return say(`You get part of the lifepod working again. ${g.fix === 1 ? "Two more stretches" : "One more stretch"} of work like that and it would launch.`);
      g.fix = 0; g.pods++; say("The lifepod comes back up. It holds four people, and no destination has been set on it.");
    }
    function study() {                   // the ship, all of it, except what isn't on any plan
      if (g.plans) return say("You know the ship by heart now.");
      ticks = Math.max(ticks, 2); g.plans = true;
      for (const k in ship.tiles) g.seen[k] = 1;
      ship.rooms.forEach(o => { if (o.host === undefined && !g.known.includes(o.id)) g.known.push(o.id); });
      say("You spread the schematics out and go over them deck by deck. Every room aboard is on them, and every hall, door and outer wall.");
    }
    function act() {
      if (want.target === "m1" && ["attack", "shoot"].includes(want.do) && present(g)) return turnOnMajor(want.do === "shoot");
      const near = g.groups.filter(e => touching(g, e)), busy = near.filter(e => e.awake), room = g.room === null ? null : here(g.room);
      if (cut && !(want.do === "use" && want.item === "breach") && !["attack", "shoot", "use", "dodge", "hold", "none", "talk", "scream", "drop"].includes(want.do)) return say("You don't get as far as the rest of it.");
      switch (want.do) {
        case "attack": {
          let e = near.find(o => o.id === want.target) || near.sort((a, b) => b.awake - a.awake)[0];
          if (!e) {
            const seen = visible(ship, g), aim = seen.find(o => o.id === want.target) || seen[0], path = aim && aim.room === null && route(ship, g, aim.x, aim.y);
            if (!path || path.length > 6) return moot("There's nothing close enough to hit.");
            for (const [x, y] of path.slice(0, -1)) { g.x = x; g.y = y; g.trail.push([x, y]); }
            walked = path.length; g.room = null; g.hold = false; look(ship, g); e = aim; e.awake = e.sure = true; e.touch = g.turn; say("You close the distance.");
          }
          ticks = Math.max(ticks, 1);
          if (loose()) {                 // anything at all. One good hit, unless whoever's holding it really knows how
            const at = mine(), J = at < 0 ? null : g.junk[g.stuff[at].name], what = at < 0 ? want.object : plain(g, g.stuff[at].name); strike(e, "", { name: what, blade: 1, ...(J?.std ? { mod: [0] } : { once: 1 }), slot: want.big ? "long" : "small" });
            if (g.over || J?.std) break;
            if (want.skill >= 2) { if (at < 0) keep(what, want.big); say(`You still have the ${what}.`); break; }
            if (at >= 0) g.stuff.splice(at, 1);
            say(`The ${what} ${d.pick(["bends", "breaks", "sticks where it went in", "goes out of your hands"])}, and that's all it was good for.`); break;
          }
          { const id = pick("blade", e); if (id && !usable(id)) return say(cant(id)); if (ITEM[id]?.loud || framed()) stir(14); strike(e, id); if (ITEM[id]?.once) { const what = called(g, id); lose(id); say(`The ${what} is finished.`); } }
          break;
        }
        case "shoot": {
          const ajar = g.groups.find(o => o.kind === "grabber" && o.n && o.hint && !o.spotted && o.room !== g.room && g.room === null && away(g, o) <= 4 && sightline(ship, g, g.x, g.y).some(([x, y]) => x === o.x && y === o.y));
          if (ajar && (want.target === ajar.id || /door|gap|dark/i.test(want.object + want.what + want.target))) { ajar.spotted = true; want.target = ajar.id; want.object = ""; }   // into the open door
          const seen = visible(ship, g), e = seen.find(o => o.id === want.target) || seen.sort((a, b) => away(g, a) - away(g, b))[0], id = pick("gun", e);
          if (!id) return say("You don't have a gun.");
          if (ITEM[id].vent) {
            const R = areaHere(ship, g) === 9 && hullRoom(), H = areaHere(ship, g) === 9 && !R && hullHall(); ticks = Math.max(ticks, 1);
            if (areaHere(ship, g) === 9 && !R && !H) return say("There's no wall within reach that opens into a room or a hall you know of.");
            if (spend(id)) { stir(14); if (R) enterHull(R); else if (H) enterHall(H); else blow(); } break;
          }
          if (!e && ITEM[id].fire && rotAt(ship, g)) { ticks = Math.max(ticks, 1); if (spend(id)) scorch(); break; }
          if (!e && want.cond) { ticks = Math.max(ticks, 1); return say("Nothing shows itself to be sure of, and you hold your fire."); }   // "only if it isn't one of ours": no target, no shot
          if (!e && !cut && (want.object || want.what || !want.target)) {   // the pen, the lock, the ceiling, or nothing at all. It costs what a shot costs.
            ticks = Math.max(ticks, 1);
            if (spend(id)) {
              if (!events.some(t => t.startsWith("You fire"))) say("You fire.");
              // Shooting at an enemy that isn't in view hits nothing, and the story is told so in as many words: a shot with no result is never a kill.
              const meant = FOE.test([want.object, want.what, want.target].join(" ")) || g.groups.some(o => o.id === want.target), close = g.groups.some(o => !o.gone && o.n > 0 && !seen.includes(o) && away(g, o) <= 3);
              if (meant || close) { say(g.room !== null && close ? "Nothing is in your sights. Whatever is out there is on the other side of the door, and the shot doesn't reach it. Nothing is hit and nothing is hurt." : "Nothing is in your sights. The shot hits nothing alive, and nothing is hurt."); yours ||= "none"; }
              else yours ||= want.what || (want.object ? "shoot the " + want.object : "fire at nothing alive");
            } break;
          }
          if (!e) return cut ? undefined : say("There's nothing in view to shoot at.");
          ticks = Math.max(ticks, 1);
          if (spend(id)) { if (ITEM[id].arc) arc(); else strike(e, id); if (ITEM[id].fire) { if (room && !g.hold) g.fire = { room: room.id, from: g.turn }; const hall = !room && ship.tiles[K(g.x, g.y)].hall; if (hall) g.halls[hall] = "burning"; scorch(); } }
          break;
        }
        case "take": return take();
        case "grab": return grab();
        case "drop": return putDown();
        case "stow": return stow();
        case "repair": return repair();
        case "build": return build();
        case "ask": case "rob": return barter(want.do === "rob");
        case "give": return hand();
        case "use":
          if (g.trap && want.item === "claymore" || g.trap && !want.item && !(room && feature(room) && !worn(g, room))) return spring();
          if (want.kit || want.treat) return patch();
          if (want.item) {
            if (!carried(g).includes(want.item)) return want.gone && want.what ? undefined : say(`You don't have ${some(want.item)}.`);   // already thrown, this turn
            if (want.gone && want.what && (ITEM[want.item].gun || ITEM[want.item].blade)) { drop(want.item); return moot(`You ${want.what}.`); }
            const had = g.load[want.item]; useItem(want.item); if (["frag", "concussion", "flash", "breach"].includes(want.item) && g.load[want.item] !== had) clatter(2); return;
          }
          return useRoom(room);
        case "dodge": ticks = Math.max(ticks, 1); if (g.grip) { dodged = true; say("You fight to get loose."); break; } if (!busy.length) say("There's nothing on you to get clear of."); dodged = true; break;
        case "eat": {
          if (!g.worm || !nearby(g.worm)) return say("There's nothing here like that.");
          if (busy.length) return say("Not with them on you.");
          ticks = Math.max(ticks, 1); const k = g.worm.kind; g.eaten.push(k); g.worm = null;
          say({ goliath: "You eat the Goliath's worm. It goes down easier than it should. Heat runs through your arms and back, and everything you're carrying weighs nothing.", legion: "You eat the long one, all of it, hand over hand. It goes down easier than it should. For a moment there are a lot of you. Then there's only you, and somehow there's more room around you than there was.", hunter: "You eat the Hunter's worm. It goes down easier than it should. You can feel things moving, through walls and doors, as clearly as your own hands.", worms: "You eat the knot. It goes down easier than it should. The ache goes out of your legs and your breathing slows, and you can't remember being tired.", choir: "You eat the Choir's worm. It goes down easier than it should. It settles in your throat, and you know that if you scream now, everything will hear it." }[k]);
          break;
        }
        case "yield": ticks = Math.max(ticks, 1); if (!driven) say("You offer. Nothing takes you up on it."); break;
        case "scream":
          if (!has(g, "Scream")) { say("You scream. It changes nothing."); return; }
          if (g.turn - g.yelled < 15) return say("You try, and there's nothing left in your throat yet.");
          ticks = Math.max(ticks, 1); g.yelled = g.turn; visible(ship, g).forEach(e => { e.stun = g.turn + 1; });
          say(`You scream, and it isn't a human sound. Everything in reach of it staggers${M?.with && !M.turned ? ", the Major included" : ""}.`);
          break;
        case "loot":
          if (busy.length) return say("You can't search with them on you.");
          if (!loot()) say("There's no body here you haven't been through.");
          break;
        case "search": {
          if (busy.length) return say("You can't search with them on you.");
          if (!room || g.done.includes(room.id)) { if (!loot()) say(room ? "You've already been through this room. There's nothing else." : "There's nothing to search out here in the hall."); return; }
          contractor();
          if (stuck(room)) return;
          ticks += 3; g.done.push(room.id);
          const full = [], got = [...room.loot.filter(l => !(l in g.shift)), ...Object.keys(g.shift).filter(l => g.shift[l] === room.id), ...(g.finds[room.id] || []).map(f => f.what)].filter(l => l !== "key:" + OVR && (!M || l !== "key:" + MIL)).map(l => {
            if (l === "scrap") return scrap();
            if (l === "supplies") { g.meds.bandage++; return "a bandage"; }
            if (l.startsWith("med:")) { const k = l.slice(4); g.meds[k] += k === "trauma" ? 3 : 1; return KIT[k].a; }
            if (l === "magazine") { g.magazines++; return "a magazine for the pistol"; }
            if (l.startsWith("item:")) { const id = l.slice(5); if (give(id)) return some(id); full.push(id); return ""; }
            g.keys.push(l.slice(4)); return "the " + l.slice(4);
          }).filter(Boolean);
          if (room.rare && !g.rare[room.id] && ITEM[room.rare] && room.rare !== "frame") { g.rare[room.id] = 1; if (give(room.rare)) got.push(some(room.rare)); else full.push(room.rare); }
          if (/^field lab/i.test(room.name)) { g.tests = 4; got.push("an infection test, good for four uses"); }
          const uniq = [...new Set(got)], tally = uniq.map(t => { const n = got.filter(x => x === t).length; return n < 2 ? t : ["two", "three", "four"][Math.min(n, 4) - 2] + " " + t.replace(/^an? /, "").replace(/^(\S+ kit|\S+ \S+ kit|bandage|stimulant|magazine)/, "$1s"); });
          say(got.length ? `You search the room and find ${list(tally)}.` : full.length ? "You search the room." : "You search the room and find nothing you can use.");
          if (full.length) say(`There's also ${list(full.map(some))} here, and you have no room to carry ${full.length === 1 ? "it" : "them"}. ${full.length === 1 ? "It stays" : "They stay"} where ${full.length === 1 ? "it is" : "they are"}.`);
          for (const k in PAPER) if (PAPER[k].room?.test(room.name) && !g.papers.includes(k)) {
            g.papers.push(k);
            say(PAPER[k].say || `You find the armory sign-out log. ${(l => l.length ? `According to it, ${list(l)} ${l.length === 1 ? "is" : "are"} somewhere aboard and not in the racks.` : "Everything on it was handed back in.")(ship.rooms.flatMap(o => o.loot).filter(l => S.POOL.weapon.includes(l.slice(5))).map(l => some(l.slice(5))))}`);
          }
          if (M && !g.knows.scan && /^scanner/i.test(room.name)) { g.knows.scan = g.turn; g.knows.scanSeen = !!present(g); say("The medical scanner still works. It shows something long and alive, threaded along your spine."); }
          if (M && !g.knows.orders && /^operations/i.test(room.name)) { g.knows.orders = g.turn; g.knows.ordersSeen = !!present(g); g.papers.push("orders"); say(`You find the Major's orders: destroy the ship and everyone aboard, and bring back sample five.${g.knows.scan ? " You've seen what's on your spine." : ""}`); }
          break;
        }
        case "test": {                   // always right
          if (!g.tests) return say("You don't have an infection test.");
          if (busy.length) return say("Not with them on you.");
          const s = g.survivors.find(o => o.id === want.target && !o.dead && (o.with || o.room === g.room));
          ticks = Math.max(ticks, 1); g.tests--; if (s) s.tested = true;
          say(`${s ? `The test says ${s.name} is ${s.sick ? "infected" : "clean"}.` : want.target === "m1" && present(g) ? "The test says the Major is clean." : "You test yourself. It says you're infected."} ${g.tests ? count(g.tests, "use", "uses") + " left." : "That was the last one."}`);
          break;
        }
        case "hold":
          if (!room && besideWall()) { ticks = Math.max(ticks, 1); watching = true; g.hold = true; look(ship, g); say("You get down behind the barricade."); fresh(); break; }
          if (!room && g.halls[ship.tiles[K(g.x, g.y)].hall] !== "wreckage") return cut ? undefined : say("There's no doorway to hold out here.");
          ticks = Math.max(ticks, 1); watching = true;
          if (busy.some(e => e.room === g.room)) return say("They're already inside. You can't hold the door.");
          if (framed()) { g.barred = g.turn; if (!g.hold) say("You put the frame's hands on the door, and it isn't going to open."); g.hold = true; look(ship, g); fresh(); break; }
          if (!g.hold) say(room ? "You take the doorway. Only one group can get at you at a time." : "You get in behind the wreckage, where it's narrowest. Only one group can get at you at a time.");
          g.hold = true; look(ship, g); fresh();
          break;
        case "hide":
          ticks += 2;
          if (busy.length) return say("There's no hiding from them now.");
          if (!room) return say("There's nowhere to hide in the hall.");
          g.hold = false; watching = true;
          say(g.groups.some(e => e.awake) ? "You get out of sight and keep still. They're still looking for you." : "You get out of sight and keep still.");
          break;
        case "wait": ticks += busy.length ? 1 : 3; watching = true; say("You keep still and listen."); break;
        case "heal": patch(); break;
        case "reload":
          { const mags = [g.long, g.pistol].filter(i => i && ITEM[i].mag), id = mags.includes(want.item) ? want.item : mags.sort((a, b) => g.load[a] - g.load[b])[0];
          if (!id) return say("Nothing you're carrying takes a magazine.");
          if (g.load[id] === 5) return say(`The ${ITEM[id].name} is already Full.`);
          if (!g.magazines) return say("You don't have a magazine.");
          ticks = Math.max(ticks, 1); g.magazines--; g.load[id] = 5; say(`You reload. The ${ITEM[id].name} is Full.`); }
          break;
        case "talk": case "follow": case "stay": {
          if (want.target === "d1" || want.target === "h1") return lead(want.target);
          if (M?.met && !M.dead && !M.turned && !present(g) && want.target === "m1" && has2("radio")) {
            ticks = Math.max(ticks, 1);
            if (want.do !== "follow") return say("You talk to the Major over the radio.");
            M.due = g.turn + 2; return say(`You call the Major on the radio. ${cap(w.they)}'s on ${w.their} way to you.`);
          }
          if (present(g) && !M.turned && (want.target === "m1" || !g.survivors.some(o => !o.dead && (o.with || (g.room !== null && o.room === g.room))))) {
            ticks = Math.max(ticks, 1);
            if (want.do === "follow" && !M.with) { M.with = true; say("The Major comes with you."); }
            else if (want.do === "stay" && M.with) {
              if (g.room === null) return say("The Major won't wait out in the open hall.");
              if (M.lead < INDEPENDENT) return say(`The Major won't stay behind. ${cap(w.they)}'s coming with you.`);
              M.with = false; M.room = g.room; M.bond = Math.max(0, M.bond - 2); if (M.bond >= ATTACHED) M.due = g.turn + 4; say(`The Major stays here in the ${room.name}.`);
            } else say("You talk to the Major.");
            break;
          }
          const s = g.survivors.find(o => o.id === want.target && !o.dead && (o.with || o.room === g.room)) || g.survivors.find(o => !o.dead && (o.with || (g.room !== null && o.room === g.room)));
          if (!s) { idle = "There's nobody here to talk to."; yours ||= want.what || "none"; return; }
          ticks = Math.max(ticks, 1);
          if (want.do === "follow" && !s.with) { s.with = true; s.room = null; say(`${s.name} comes with you.`); }
          else if (want.do === "stay" && s.with) {
            if (g.room === null) return say(`${s.name} won't stay out in the open hall.`);
            if (rotAt(ship, g)?.worms) return say(`${s.name} won't stay in here, not with those in the walls.`);
            s.with = false; s.room = g.room; say(`${s.name} stays here in the ${room.name}.`);
          } else { say(`You talk to ${s.name}.`); if (s.has && !s.told) { s.told = true; say(`At some point it comes out that ${s.name} has ${POCKET[s.has][0]}.`); } }
          break;
        }
        case "leave": case "send": {
          const pod = podBay();
          if (room?.flag !== "exit" && !pod) return say("There's no way off the ship from here.");
          if (pod && !g.pods) return say("None of the lifepods in here will launch.");
          if (want.do === "send" && !pod) return say("There's only the one pod in here.");
          if (busy.length) return say("You can't get out with them on you.");
          const gone = g.survivors.filter(s => s.with), out = gone.map(s => s.name), sick = g.survivors.filter(s => s.sick && (s.with || s.saved)).map(s => s.name), dog = g.dog?.with && !g.dog.dead ? ["the dog"] : [];
          const won2 = M && M.bond >= ATTACHED && M.lead <= RELIANT;
          if (pod && want.do === "send") {   // putting other people off the ship, and staying
            const go = someone()?.with ? [someone()] : gone.slice(0, 4); if (!go.length) return say("There's nobody with you to send.");
            if (M?.with && !M.turned && !(M.judged ? lets(M) : won2 && lets(M))) return say("The Major won't clear the hatch, and the lifepod can't launch like that.");
            ticks = Math.max(ticks, 1); g.pods--; go.forEach(s => Object.assign(s, { with: false, room: null, dead: true, saved: true }));   // dead only means out of play
            say(`You strap ${list(go.map(s => s.name))} into the lifepod and launch it. It clears the ship.`); break;
          }
          const after = () => { if (sick.length) say(`${list(sick)} ${sick.length === 1 ? "is" : "are"} infected, and off the ship.`); };
          if (pod) {
            if (out.length + (M?.with ? 2 : 1) > 4) return say("The lifepod holds four, and there are more of you than that.");
            if (M?.with && !M.turned && !(won2 && (!out.length || lets(M)))) return say("The Major won't clear the hatch, and the lifepod can't launch like that.");
            const us = [...(M?.with ? ["the Major"] : []), ...out, ...dog];
            const kept = M?.with && keeps(M); if (kept) g.spared = true;
            g.over = "out"; say(`You launch the lifepod${us.length ? " with " + list(us) : ", alone"}. ${kept ? "The Major never touches the unit on " + w.their + " wrist. A long way behind you the ship is still there, dark, with everyone who was still aboard." : "A long way behind you the ship blows apart, with everyone who was still aboard."} Nobody set a destination on the pod, and nobody will be waiting where you come down.`); after(); break;
          }
          if (!M) { g.over = "out"; say(`You get off the ship${out.length ? " with " + list(out) : " alone"}.`); after(); break; }
          if (!cleared(g)) return say("The launch takes the Major's authorization, and you don't have it.");
          // Who gets off, and where to, comes from how things stand by now. A speech at the hatch can't
          // stand in for it. The game never warns the player where they're heading.
          const us = [...(M.with ? ["the Major"] : []), ...out, ...dog], own = M.with ? M.bond >= ATTACHED && M.lead <= RELIANT : want.course;
          if (M.with && out.length && !lets(M)) return say(`The Major won't launch with ${list(out)} aboard. The pod needs ${w.their} authorization, and ${w.they} isn't giving it for that.`);
          if (M.with && want.course && !own) return say(`The pod won't take a new destination without the Major's authorization, and ${w.they} isn't giving it for that.`);
          g.over = own ? "out" : "custody";
          say(`You get off the ship${us.length ? " with " + list(us) : " alone"}. ${M.with && keeps(M) ? `The Major's hand stays off ${w.their} wrist as the pod clears. Behind you the ship is still there, dark, with everyone who was still aboard.` : `${M.with ? `The Major keys something on ${w.their} wrist as the pod clears. ` : ""}Behind you the ship blows apart, with everyone who was still aboard.`}`); if (M.with && keeps(M)) g.spared = true;
          say(!own ? `The pod keeps to the destination it already had. A military ship is waiting there. You're taken into custody, and nobody ${out.length ? "but " + list(out) + " " : ""}will ever say what happened to you.`
            : M.with ? `The pod isn't going where it was set to go. The Major has changed it, and nobody will be waiting for you.` : "You've cleared the destination that was set and put in your own. Nobody will be waiting for you.");
          after();
          break;
        }
      }
    }

    // ---------- in order ----------
    for (const e of g.groups) if (e.choir && e.n < e.choir) { e.n = e.choir; if (touching(g, e) || e.room === g.room) say("What you put down gets back up while the Choir screams."); }
    // The command override. It's on the Bridge board and nowhere else, and being there is what it takes.
    if (!g.released && !g.over && g.room !== null && ship.rooms[g.room].loot.includes("key:" + OVR)) {
      g.released = true;
      say(M && !M.dead && !M.turned && present(g) ? `The Major reaches across the command board and keys the override. Somewhere aft, the doors into Engineering let go.` : `The command board is still lit, and the Major's override is open on it. You key it. Somewhere aft, the doors into Engineering let go.`);
    }
    // Who's been met where: each kind of enemy that's here with the player, by the name of the place. The page has pictures for some pairs.
    if (!g.over) {
      const t = ship.tiles[K(g.x, g.y)], at = g.room !== null ? ship.rooms[g.room].name : t && t.hall ? "long hall" : "hall";
      for (const e of g.room !== null ? g.groups.filter(e => !e.gone && e.n > 0 && e.room === g.room) : visible(ship, g).filter(e => e.room === null))
        if (KIND[e.kind] && !(g.met ||= []).includes(e.kind + "@" + at)) g.met.push(e.kind + "@" + at);
    }
    mood(); gear();
    // The chip helps with fighting and with getting out of the way, and with nothing else. Wrong is still wrong.
    if (g.chip && !(g.chipDown >= g.turn) && want.skill >= 0 && (["attack", "shoot", "dodge", "hold"].includes(want.do) || want.push || ((want.do === "use" || want.go) && !["talk", "ask", "heal"].includes(want.do) && visible(ship, g).some(e => e.awake)))) { want.skill = Math.min(3, want.skill + 1); rolls.push("Combat chip: +1"); }
    const shutting = DOORISH.test(want.object + " " + want.what) && /\b(shut|shuts|close|closes|lock|locks|bolt|bolts|bar|bars|slam|slams|seal|seals|latch|fasten|pull)\b/i.test(want.what);
    if (shutting && want.effect === "hide") { want.effect = "block"; if (want.do === "hide") want.do = "none"; }   // a shut door is what's doing the work
    if (shutting && want.effect === "block" && !want.idea) want.idea = 1;
    // "Back into my room and lock the door" is going in first. Only then is there a door to shut.
    const into = /^r(\d+)$/.exec(want.go), after2 = !!into && +into[1] !== g.room && !want.outside && !!want.what && want.effect === "block";
    // "I back out and shut the door behind me": shut from inside and then opened again to leave was the old order.
    const leaving = !after2 && g.room !== null && !!want.go && !(into && +into[1] === g.room) && !!want.what && want.effect === "block" && /\bbehind (me|us|you|them)\b|\bon (my|the|our) way out\b|\bafter (me|us)\b/i.test(want.what) && !want.outside;
    // "Lock the door", said in a room, is staying in it. A reader that also files a way out of the room doesn't get to walk the
    // player into the hall and fasten the door behind them. Leaving has to be said: "behind me", "on my way out".
    if ((shutting || !/\b(hall|hallway|corridor|passage|junction)\b/i.test(want.what)) && want.effect === "block" && g.room !== null && !after2 && !leaving && !want.outside && want.go && !(into && +into[1] === g.room)) want.go = "";
    if (!after2 && !leaving) attempt();
    if (g.over) return { g, events, rolls, yours };
    finish();
    const shut2 = () => { if (!after2 || g.over) return; if (g.room === +into[1] && !cut) attempt(); else if (g.room !== +into[1]) say("You don't get as far as shutting it."); else { cut = false; attempt(); } };
    if (ask.first === "do") { act(); if (!g.over) { cut = false; move(); shut2(); } }
    else {
      const from = g.room; move();
      shut2();
      if (leaving && !g.over && g.room !== from) say("You pull the door to behind you. There's no fastening it from this side.");
      if (!g.over) act();
    }
    finish();
    if (M?.due && g.turn >= M.due && !M.dead) { if (M.with) delete M.due; else if (!airless(ship, ship.tiles[K(g.x, g.y)])) { delete M.due; M.with = true; say("The Major catches up with you."); } }
    if (M?.met && !M.with && !M.dead && !M.turned && M.lead > RELIANT && g.room !== M.room) {   // reliant and alone
      const R = here(M.room).door;
      if (g.groups.some(e => e.n && !e.gone && e.awake && Math.abs(e.x - R.hx) + Math.abs(e.y - R.hy) <= 6) && d.roll() < .25) { if (M.armor) M.armor--; else if (M.health > 1) M.health--; M.caught = 1; }
    }
    if (M?.caught && present(g)) { delete M.caught; say(`Something got to the Major while you were apart. ${cap(w.they)} fought it off without you, and ${w.they}'s ${HEALTH[M.health]}, armor ${M.armor ? "good for " + count(M.armor, "more hit", "more hits") : "ruined"}.`); }
    if (want.push && walked) clatter(1);
    if (g.hauler?.with && walked) clatter(1);
    if (want.do === "scream") clatter(2);
    if (want.noise && !din) clatter(want.noise);
    cover();
    finish();
    hear();
    if (!g.over) {
      g.groups = g.groups.filter(e => e.n || e.choir);
      step(Math.max(1, ticks));
      guns();
      stalk();
      assault();
      hands();
      crawl();
      finish();
      g.groups = g.groups.filter(e => e.n || e.choir);
      rush();
      if (!g.over) fresh();
    }

    // A wound that bad runs out. Twelve turns, unless something is holding it. Nothing else gets worse by itself.
    for (const [o, mine2] of [[g, true], [M, false]]) {
      if (!o || (mine2 ? g.over : o.dead || !o.met)) continue;
      if (o.health !== 1) { delete o.bleed; delete o.held; delete o.lent; continue; }
      if (o.held && !o.lent) { o.lent = true; o.bleed = 11 - LENT; }   // a dressing that holds starts the count again, longer, and once. It never stops it
      o.bleed = (o.bleed || 0) + 1;
      if (o.bleed === 5) say(o.held ? mine2 ? "You're cold, and your hands have gone slow. The dressing is soaked through and losing." : "The Major has gone grey, and slow. The dressing is soaked through." : mine2 ? "You're cold, and your hands have gone slow. It hasn't stopped." : "The Major has gone grey, and slow. It hasn't stopped.");
      else if (o.bleed === 9) say(o.held ? mine2 ? "The edges of everything are going dark. The dressing has done all it can, and you don't have long." : "The Major's eyes keep closing. The dressing has done all it can." : mine2 ? "The edges of everything are going dark. If nothing holds that wound, you don't have long." : "The Major's eyes keep closing. Without something on that wound, there isn't long.");
      else if (o.bleed >= 12) { if (mine2) { say("It never stopped. You've lost too much, and you're gone before you know it."); g.over = "dead"; } else hitMajor("It never stopped.", 1); }
    }
    hound();
    if (g.body === "frame" && !g.over && --g.load.frame <= 0) { lose("frame"); say("The work frame runs out of power and locks. You get out of it, and it isn't going anywhere again."); }
    if (g.fire && !g.over) {             // it burns for four turns, and in a closed room that's all the air
      const old = g.turn - g.fire.from;
      if (old > 4) g.fire = null; else if (old > 0 && g.room === g.fire.room && !g.hold && !suited()) { if (old === 1) say("The fire has the air in here, and there's less of it every breath."); else hurt("There's nothing left in here to breathe.", true, "fire"); }
    }
    if (g.stim && g.stim === g.turn && !g.over) say(g.wounds.length ? "The stimulant lets go, and all of it comes back at once." : "The stimulant lets go, and you're only yourself again.");
    if (!g.over && vented(g, g.room) && !gasped && !suited()) hurt("There's no air left in you.", true, "air");
    if (!g.over) {                       // the military suit's air, and what happens out on the hull when it's gone
      const t9 = ship.tiles[K(g.x, g.y)], out = g.room === null && !!t9 && airless(ship, t9), thin = g.room !== null ? vented(g, g.room) : out || (!!t9?.hall && vented(g, t9.hall));
      if (out && !suited()) hurt("There's no air left in you.", true, "air");
      if (!g.over && thin && military(g)) { g.thin = (g.thin || 0) + 1; if (g.thin === AIR - 1) say("The suit's air is nearly gone. There's one more turn of it."); else if (g.thin === AIR) say("The military suit has no air left in it."); }
      else if (!thin) g.thin = 0;
    }
    if (g.arrows.length && !g.groups.some(e => touching(g, e) && e.awake) && has2("bow")) {   // arrows come back
      const got = g.arrows.filter(nearby).length; if (got) { g.arrows = g.arrows.filter(a => !nearby(a)); g.load.bow += got; say(`You pull ${got === 1 ? "an arrow" : got + " arrows"} back out.`); }
    }

    // ---------- which way the player ends up facing ----------
    {
      const way = g.trail.filter(Boolean), [p, q] = way.slice(-2), r = g.room === null ? null : here(g.room), t = r && (r.tab || r.door);
      if (r && before.room !== r.id) g.face = heading(t.rx - t.hx, t.ry - t.hy);        // through a door, looking in
      else if (q && (p[0] !== q[0] || p[1] !== q[1])) g.face = heading(q[0] - p[0], q[1] - p[1]);
      else if (r === null && before.room !== null) { const o = exits(here(before.room)).find(p => p.hx === g.x && p.hy === g.y) || here(before.room).door; g.face = heading(o.hx - o.rx, o.hy - o.ry); }   // out of one
      if (toward) g.face = toward;
      if (want.face) g.face = want.face;
      g.face ??= "fore";
    }

    // ---------- what ends up on the map ----------
    look(ship, g);
    // Nobody shares the player's spot in a hall. Whatever ended up on it, usually by standing right outside a door they came
    // out of, is one step along instead: still within arm's reach, and on a side the words and the map can both point to.
    const shoved = new Set();
    if (g.room === null) for (const e of g.groups) {
      if (e.gone || !e.n || e.room !== null || e.x !== g.x || e.y !== g.y) continue;
      const free = NEXT.map(([dx, dy]) => [g.x + dx, g.y + dy]).filter(([x, y]) => ship.tiles[K(x, y)] && open(g, ship.tiles[K(x, y)]) && !wallAt(x, y)), at = free.find(([x, y]) => !g.groups.some(o => o !== e && o.n && !o.gone && o.room === null && o.x === x && o.y === y)) || free[0];
      if (at) { [e.x, e.y] = at; shoved.add(e.id); }
    }
    const now = visible(ship, g), ids = new Set(now.map(e => e.id)), eyes = new Set(g.room === null || g.hold ? sightline(ship, g, g.x, g.y).map(t => K(...t)) : []);
    const far = spread(ship, g, g.x, g.y), floor = Object.values(ship.tiles).filter(t => !t.lock);
    if (!g.over) whereNow(now);
    for (const e of g.groups) {
      if (e.gone || !e.n) { e.sight = null; continue; }
      if (ids.has(e.id)) { e.sight = { room: e.room, x: e.x, y: e.y, turn: g.turn }; continue; }
      if (e.sight && (e.sight.room !== null ? e.sight.room === g.room : eyes.has(K(e.sight.x, e.sight.y)))) { const s = e.sight; e.sight = null; if (s.room === null && !g.over) lostNow(e, s); }
      else if (e.sight && sawAt.has(e.id) && !g.over) lostNow(e, e.sight);
      if (((e.awake && !e.set) || e.seek) && far[K(e.x, e.y)] <= 10) { const t = d.pick(floor.filter(t => Math.abs(t.x - e.x) + Math.abs(t.y - e.y) <= 2)); if (t) g.sounds.push({ x: t.x, y: t.y, kind: e.kind }); }
    }
    if (!g.over && g.sounds.length) {
      const n = g.sounds.reduce((a, b) => far[K(b.x, b.y)] < far[K(a.x, a.y)] ? b : a), at = bearing(g, n.x, n.y);
      say(`You can hear something moving, somewhere ${at === "right here" ? "very close" : at}.`);
    }
    if (events.length === placed) { if (!want.go) yours ||= "none"; if (!placed) say(idle); }
    settle(ship, g);
    return { g, events, rolls, yours, idle, cut };
  }

  // Eat enough of them and it stops being a gift: 0 benign, 1 leaning, 2 turning, 3 turned.
  // Nobody tells the player. Two is as many as a Normal ship has.
  const stage = (ship, g) => g.eaten.length < 2 ? 0 : g.eaten.length === 2 ? 1 : g.eaten.length > 3 || areaHere(ship, g) === 8 ? 3 : 2;
  const felt = (ship, g) => { if (!has(g, "Senses")) return []; const far = spread(ship, g, g.x, g.y), see = new Set(visible(ship, g)); return g.groups.filter(e => !e.gone && e.n && !see.has(e) && far[K(e.x, e.y)] <= 14); };

  // ---------- what the model is told ----------
  // ---------- where things are ----------
  // Every room has a number on its door: the area, then two digits, fore to aft and port to starboard. A door the writer adds
  // takes the next one. The map, the reader, the writer and the player all go by the same number.
  function numOf(ship, id) {
    const base = ship.base ?? ship.rooms.length;
    if (!ship.nums) {
      const by = {}; ship.nums = {};
      ship.rooms.slice(0, base).map(r => r).sort((a, b) => exits(a)[0].hy - exits(b)[0].hy || exits(a)[0].hx - exits(b)[0].hx || a.id - b.id).forEach(r => (by[r.area] ||= []).push(r.id));   // by the first door, so a number never changes
      for (const a in by) by[a].forEach((r, i) => { ship.nums[r] = a * 100 + i + 1; });
      // the opening calls the player's post Security Checkpoint 103
      const post = ship.rooms.slice(0, base).find(r => r.area === 1 && r.name === "Security Office"), was = post && Object.keys(ship.nums).find(k => ship.nums[k] === 103);
      if (was) { ship.nums[was] = ship.nums[post.id]; ship.nums[post.id] = 103; }
    }
    if (id < base) return ship.nums[id];
    const r = ship.rooms[id], like = o => o.area === r.area;
    return r.area * 100 + ship.rooms.slice(0, base).filter(like).length + ship.rooms.slice(base, id + 1).filter(like).length;
  }
  const to = w => w === "port" || w === "starboard" ? "to " + w : w, DIR = { fore: [0, -1], aft: [0, 1], port: [-1, 0], starboard: [1, 0] };
  const doorTo = (ship, x, y) => ship.doors.find(o => o.x === x && o.y === y)?.to, doorName = (ship, g, r, o) => `door ${numOf(ship, r.id)}${letter(r, o)}${g.been.includes(r.id) || g.peek.includes(r.id) ? ", the " + (/^Your /.test(r.name) ? "player's own " + r.name.slice(5).toLowerCase() : r.name) : ""}`;
  // A walk in words: 9 m to port, then 15 m fore. It goes by the halls, the way you'd have to.
  function trip(x, y, path) {
    const legs = [];
    for (const [a, b] of path) { const w = heading(a - x, b - y); if (legs.at(-1)?.way === w) legs.at(-1).n++; else legs.push({ way: w, n: 1 }); [x, y] = [a, b]; }
    return { first: legs[0]?.way || "", straight: legs.length < 2, text: legs.slice(0, 3).map(l => `${l.n * METRES} m ${to(l.way)}`).join(", then ") + (legs.length > 3 ? ", and on from there" : "") };
  }
  // One of the things from places(), the way the models hear about it: its number, how far, and which way you'd set off.
  function spell(ship, g, p) {
    if (p.id[0] === "x") { const R = ship.rooms[g.room], A = across(R), n = numOf(ship, R.id) + letter(R, A.o); return { what: `door ${n}, ${p.text}`, way: `about ${A.m} m across the room, on the ${A.way} side`, first: A.way }; }
    const r = p.id[0] === "r" ? ship.rooms[parseInt(p.id.slice(1))] : null, D = r && (p.o || r.door), n = r && numOf(ship, r.id) + letter(r, D), side = r && r.host === undefined ? `, on the ${heading(D.rx - D.hx, D.ry - D.hy)} side of the hall` : "";
    const near = p.id[0] === "h" && g.known.map(id => ship.rooms[id]).filter(o => o.host === undefined).flatMap(o => exits(o).filter(q => q.hx === p.x && q.hy === p.y && spied(g, o, q)).map(q => ({ id: o.id, tag: numOf(ship, o.id) + letter(o, q) })))[0];
    const what = r ? (/^door to/.test(p.text) ? p.text.replace("door to", `door ${n}, to`) : /^side door/.test(p.text) ? `door ${n}, a ${p.text}` : p.text.replace(r.name, `${r.name} (door ${n})`)) + (r.host === undefined && g.room === null ? side : "")
      : p.id[0] === "d" ? `door marked ${doorTo(ship, p.x, p.y)}: ${p.text}` : p.text + (near ? `, by door ${near.tag}` : "");
    const x = r ? D.hx : p.x, y = r ? D.hy : p.y, path = p.shut ? null : route(ship, g, x, y);
    if (r && r.host !== undefined && r.host === g.room) return { what, way: "in here", first: "" };
    if (!p.steps) return { what, way: g.room === null ? "right here" : "straight across from this door", first: "" };
    const T = path ? trip(g.x, g.y, path) : null;
    return { what, way: (g.room === null || g.hold ? "" : "out of the door, then ") + (T ? T.text + (T.straight && g.room === null ? ", in a straight line from here" : "") : `${p.steps * METRES} m, and it starts ${bearing(g, p.x, p.y)}`), first: T?.first || "" };
  }
  // Exactly where the player is and what lies along every way they could look. This is what keeps the story and the map
  // in the same place, so the reader and the writer both get it, word for word.
  function stand(ship, g) {
    const F = facing(g), R = g.room === null ? null : ship.rooms[g.room], word = w => ({ [F.ahead]: "ahead", [F.behind]: "behind them", [F.left]: "on their left", [F.right]: "on their right" })[w], out = [];
    const tile = (x, y) => ship.tiles[K(x, y)], at = (x, y) => g.known.map(id => ship.rooms[id]).filter(r => r.host === undefined).flatMap(r => exits(r).filter(o => o.hx === x && o.hy === y).map(o => ({ r, o }))), side = ({ o }) => heading(o.rx - o.hx, o.ry - o.hy), called2 = p => doorName(ship, g, p.r, p.o);
    if (R) {
      const n = numOf(ship, R.id), host = R.host !== undefined ? ship.rooms[R.host] : null, way = heading(R.door.hx - R.door.rx, R.door.hy - R.door.ry), more = g.known.map(id => ship.rooms[id]).filter(o => o.host === R.id), over = at(R.door.hx, R.door.hy).filter(p => p.r.id !== R.id), A = R.doors && across(R), tag = o => n + letter(R, o);
      // How big the place really is. The plan is drawn 3 m to the square, so nothing aboard is as small as its name can sound.
      const fa = Math.round(R.h * METRES), ps = Math.round(R.w * METRES), sq = fa * ps;
      const size = `The room is about ${fa} m fore to aft and ${ps} m port to starboard${host ? "" : `, ${sq >= 250 ? "a hall more than a room" : sq >= 130 ? "a big room" : "a good-sized room, with space to move and to fight in"}`}. Write it at that size, whatever its name suggests.`;
      out.push(host ? `Standing: in ${n}, the ${R.name}, a small room inside ${numOf(ship, host.id)}, the ${host.name}. Its one door goes back in there. ${size}`
        : `Standing: in ${n}, ${/^your /i.test(R.name) ? "the player's own " + R.name.slice(5).toLowerCase() : "the " + R.name}${g.hold ? ", in the doorway" + (A ? " of " + tag(R.door) : "") : ""}. ${A ? `It has two doors. They're at ${tag(R.door)}, which is ${word(way)}, on the ${way} side. The other one is ${tag(A.o)}, ${A.way === way ? "on the same side" : `${word(A.way)}, on the ${A.way} side`}, about ${A.m} m across the room.` : `The door to the hall is ${word(way)}, on the ${way} side.`}${over.length ? ` Straight across the hall from ${A ? tag(R.door) : "it"} is ${list(over.map(called2))}.` : ""} ${size}`);
      if (more.length) out.push(`Also in here: ${more.map(o => `door ${numOf(ship, o.id)}, ${g.been.includes(o.id) ? "into the " + o.name : "shut, and they haven't been through it"}`).join(" | ")}.`);
      if (!g.hold) return out;
    }
    const ways = Object.keys(DIR).filter(w => tile(g.x + DIR[w][0], g.y + DIR[w][1])), t = tile(g.x, g.y), here = at(g.x, g.y).filter(p => p.r.id !== g.room);
    if (!R) out.push(`Standing: ${t.lock ? `in the open door marked ${doorTo(ship, g.x, g.y)}` : ways.length > 2 ? `at a junction, with ways on ${list(ways.map(to))}` : ways.length < 2 ? "at a dead end" : { fore: "aft", aft: "fore", port: "starboard", starboard: "port" }[ways[0]] === ways[1] ? `partway along a hall that runs ${ways[0]} to ${ways[1]}` : `at a corner, where the hall goes ${to(ways[0])} and ${to(ways[1])}`}${t.hall ? inHall(ship, g, t) : ""}.${here.length ? ` Right beside them: ${list(here.map(p => `${called2(p)}, ${word(side(p))} (${side(p)})`))}.` : ""}`);
    for (const w of [F.ahead, F.left, F.right, F.behind]) {
      const [dx, dy] = DIR[w], see = []; let x = g.x, y = g.y, n = 0, end = "";
      for (;;) {
        const nx = x + dx, ny = y + dy, next = tile(nx, ny), turns = Object.keys(DIR).filter(k => k !== w && k !== { fore: "aft", aft: "fore", port: "starboard", starboard: "port" }[w] && tile(x + DIR[k][0], y + DIR[k][1]));
        if (n && turns.length) see.push(next ? `a way off ${list(turns.map(to))} at ${n * METRES} m` : turns.length > 1 ? `it meets another hall, running ${turns.join(" and ")}, at ${n * METRES} m` : `the hall turns ${to(turns[0])} at ${n * METRES} m`);
        if (!next) { if (n && !turns.length) end = `it ends at ${n * METRES} m`; break; }
        if (!g.seen[K(nx, ny)] || n > 13) { end = `it goes on past ${n * METRES} m`; break; }
        [x, y] = [nx, ny]; n++;
        if (next.lock) { see.push(`the door marked ${doorTo(ship, x, y)}, ${open(g, next) ? "open" : "shut"}, at ${n * METRES} m`); if (!open(g, next)) break; }
        at(x, y).forEach(p => see.push(`${called2(p)}, on the ${side(p)} side at ${n * METRES} m`));
      }
      const door = here.find(p => side(p) === w);
      if (n || !door) out.push(`${{ [F.ahead]: "Looking ahead", [F.left]: "To their left", [F.right]: "To their right", [F.behind]: "Behind them" }[w]} (${w}): ${n ? [...see, end].filter(Boolean).join("; ") : R && w === heading(R.door.rx - R.door.hx, R.door.ry - R.door.hy) ? "back into the room" : "wall"}.`);
    }
    return out;
  }
  // how far into one of the long halls you are, from whichever end you know
  function inHall(ship, g, t) {
    const far = spread(ship, g, g.x, g.y), H = ship.halls[t.hall], ends = [H.a, H.b].map(a => [a, Math.min(...Object.values(ship.tiles).filter(o => o.hall === t.hall && far[K(o.x, o.y)] !== undefined && NEXT.some(([dx, dy]) => ship.tiles[K(o.x + dx, o.y + dy)]?.area === a)).map(o => far[K(o.x, o.y)]))]).filter(e => isFinite(e[1])).sort((a, b) => a[1] - b[1]);
    return ends.length ? `, ${ends[0][1] ? ends[0][1] * METRES + " m in from" : "right at"} the ${areaName(ship, ends[0][0])} end` : "";
  }
  // the same thing in a few words, for the sign on the screen and the end of a walk
  function whereAt(ship, g) {
    if (g.room !== null) { const R = ship.rooms[g.room]; return `room ${numOf(ship, g.room)}${R.doors ? ", at door " + numOf(ship, g.room) + letter(R) : ""}`; }
    const t = ship.tiles[K(g.x, g.y)]; if (t.hall) return "the long hall" + inHall(ship, g, t);
    const eyes = new Set(sightline(ship, g, g.x, g.y).map(o => K(...o))), r = g.known.map(id => ship.rooms[id]).filter(o => o.host === undefined).flatMap(o => exits(o).filter(q => eyes.has(K(q.hx, q.hy))).map(q => [o, Math.abs(q.hx - g.x) + Math.abs(q.hy - g.y), q])).filter(o => o[1] <= 6).sort((a, b) => a[1] - b[1])[0];
    if (!r) {                            // nothing in sight, so the nearest one round a corner
      const far = spread(ship, g, g.x, g.y, g.seen), o = g.known.map(id => ship.rooms[id]).filter(o => o.host === undefined && far[K(o.door.hx, o.door.hy)] <= 12).sort((a, b) => far[K(a.door.hx, a.door.hy)] - far[K(b.door.hx, b.door.hy)])[0];
      return o ? `the hall, around the corner from door ${numOf(ship, o.id)}${letter(o)}` : "the hall";
    }
    return r[1] ? `the hall, ${r[1] * METRES} m ${to(heading(g.x - r[2].hx, g.y - r[2].hy))} of door ${numOf(ship, r[0].id)}${letter(r[0], r[2])}` : `the hall, at door ${numOf(ship, r[0].id)}${letter(r[0], r[2])}`;
  }
  // meters along every way you can see, for the map
  function ruler(ship, g) {
    if (g.room !== null && !g.hold) return [];
    return Object.values(DIR).flatMap(([dx, dy]) => { const out = []; for (let n = 1; n <= 12; n++) { const x = g.x + dx * n, y = g.y + dy * n, t = ship.tiles[K(x, y)]; if (!t || !g.seen[K(x, y)] || !open(g, t)) break; out.push([x, y, n * METRES]); } return out; });
  }
  function places(ship, g) {
    fit(ship, g);
    const far = spread(ship, g, g.x, g.y, g.seen), list = [], me = ship.tiles[K(g.x, g.y)];
    for (const id of g.known) {
      if (id === g.room || (ship.rooms[id].host !== undefined && ship.rooms[id].host !== g.room && !g.been.includes(id))) continue;
      const r = ship.rooms[id], ways = r.doors ? r.doors.map(o => ({ o, s: far[K(o.hx, o.hy)] })).filter(w => w.s !== undefined).sort((a, b) => a.s - b.s) : [{ o: r.door, s: far[K(r.door.hx, r.door.hy)] }], s = ways[0]?.s;
      if (ways[1]) list.push({ id: "r" + id + letter(r, ways[1].o).toLowerCase(), steps: ways[1].s, o: ways[1].o, text: `${g.been.includes(id) || g.peek.includes(id) ? r.name : "door to a room you haven't been in"}, by its other door`, x: r.x + r.w / 2, y: r.y + r.h / 2 });
      if (s !== undefined) list.push({ id: "r" + id, steps: s, o: ways[0].o, text: g.been.includes(id) ? r.name + (g.done.includes(id) ? ", already searched" : ", not searched") + (vented(g, id) ? ", open to space" : "") + (rotAt(ship, g, id) ? ", rot in it" : "") : g.peek.includes(id) ? r.name + ", seen through the drone, not been in" : g.plans && r.host === undefined ? r.name + ", on the schematics, and you haven't been in" : (r.host !== undefined ? "side door in here, to a room you haven't been in" : "door to a room you haven't been in") + (g.groups.some(e => e.kind === "grabber" && e.n && e.hint && e.room === id) ? ", standing open a hand's width" : "") + (g.heard && r.boss === "legion" && g.groups.some(e => e.kind === "legion" && e.n && e.room === id) ? ", a lot of people breathing behind it" : "") + (g.forced[id] !== undefined && blockedUp(g, r) ? ", barricaded from the inside" : "") + (r.name === "Citadel" && (g.groups.some(e => e.kind === "choir") || g.survivors.some(p => p.room === id && !p.dead)) && s <= 3 ? ", with people's voices behind it" : ""), x: r.x + r.w / 2, y: r.y + r.h / 2 });
    }
    if (g.room !== null && !g.hold) list.push({ id: "out", steps: 0, text: "the hall right outside this door, and no farther", x: g.x, y: g.y });
    if (g.room !== null && ship.rooms[g.room].doors) { const R = ship.rooms[g.room], A = across(R); list.push({ id: "x" + R.doors.indexOf(A.o), steps: 1, text: `the other way out of this room${g.seen[K(A.o.hx, A.o.hy)] ? "" : ", onto a hall you haven't seen from here"}`, x: A.o.hx, y: A.o.hy }); }
    for (const k in g.seen) {
      const t = ship.tiles[k], near = NEXT.map(([dx, dy]) => K(t.x + dx, t.y + dy)).filter(n => ship.tiles[n]);
      if (!open(g, t)) {
        const by = near.filter(n => far[n] !== undefined).sort((a, b) => far[a] - far[b])[0], side = boltSide(ship, t), at = side && far[K(side.x, side.y)], to = by && beyond(ship, t, ship.tiles[by]), here = at !== undefined && at !== null && by === K(side.x, side.y);
        const deep = by && ship.tiles[by].hall ? ", at the end of the long hall" : "";
        if (by) list.push({ id: "d" + k, steps: (at ?? far[by]) + 1, shut: true, text: (t.lock.startsWith("bolt:") ? (here ? `bolted door to ${to}, the bolt is on this side` : at != null ? `door to ${to}, bolted from the other side, but there's a way round to it` : `door to ${to}, bolted from the other side`) : t.lock === SEAL ? `door to ${to}, sealed for the storm, and nothing aboard opens it` : t.lock === OVR ? `locked door to ${to}, held shut from the Bridge` : `locked door to ${to}, takes the ${t.lock}`) + deep, x: t.x, y: t.y });
        continue;
      }
      if (!far[k]) continue;
      const dark = near.some(n => !g.seen[n]), ends = t.hall ? ship.halls[t.hall] : null, other = ends && near.map(n => ship.tiles[n].area).find(Boolean);
      const on = ends && near.filter(n => !g.seen[n]).map(n => ship.tiles[n]), ahead = on && on.find(n => n.hall === t.hall), last = on && !ahead && on.find(n => n.area);   // which way the part they can't see goes
      const sign = ends ? last ? `the end of the long hall, at ${areaName(ship, last.area)}` : `long hall signed for ${areaName(ship, ahead ? (ahead.i > t.i ? ends.b : ends.a) : me.area === ends.a ? ends.b : me.area === ends.b ? ends.a : other === ends.a ? ends.b : ends.a)}` : "";
      if (dark) list.push({ id: "h" + k, steps: far[k], text: sign ? sign + ", not walked yet" : "hall you haven't been down", x: t.x, y: t.y });
      else if (sign && other) list.push({ id: "h" + k, steps: far[k], text: `the end of the long hall, at ${areaName(ship, other)}`, x: t.x, y: t.y });
      else if (!sign && near.length !== 2) list.push({ id: "h" + k, steps: far[k], text: near.length > 2 ? "hall junction" : "end of a hall", x: t.x, y: t.y });
    }
    return list.sort((a, b) => a.steps - b.steps).map(p => ({ ...p, where: bearing(g, p.x, p.y) }));
  }
  function brief(ship, g) {
    fit(ship, g);
    const r = g.room === null ? null : ship.rooms[g.room], see = visible(ship, g), t = ship.tiles[K(g.x, g.y)];
    const pals = g.survivors.filter(s => !s.dead && (s.with || (r && s.met && s.room === r.id)));
    const bodies = g.bodies.filter(b => b.room === g.room && away(g, b) <= 1).length;
    const place = r ? `${r.name}, number ${numOf(ship, r.id)}, in ${areaName(ship, r.area)}${g.hold ? ", holding the doorway" + (r.doors ? " of " + numOf(ship, r.id) + letter(r) : "") : ""}. ${g.done.includes(r.id) ? "Already searched." : "Not searched."}`
      : t.hall ? `the long connecting hall between ${areaName(ship, ship.halls[t.hall].a)} and ${areaName(ship, ship.halls[t.hall].b)}, ${ship.halls[t.hall].length} m end to end${{ dark: ", its lights dead", burning: ", lit by something burning", wreckage: ", with wreckage across the middle that could be held like a doorway" }[g.halls[t.hall]] || ""}` : `a hall in ${areaName(ship, t.area)}`;
    return [
      `Facing: ${(f => `${f.ahead}. Behind them is ${f.behind}, left is ${f.left}, right is ${f.right}`)(facing(g))}.`,
      `Place: ${place.replace(/\.$/, "")}.`,
      ...stand(ship, g),
      `Player: ${HEALTH[g.health]}${g.wounds.length ? ", with " + list(g.wounds.map(sign).reverse()) : ""}${g.health === 1 ? g.held ? `. The worst of it is held by a dressing, not mended, and that only buys time${g.bleed >= 9 ? ". The dressing is failing and they're fading" : g.bleed >= 5 ? ". The dressing is soaked through and they're cold and slow" : ""}` : `. Nothing is holding the worst of it, and they're ${g.bleed >= 9 ? "fading" : g.bleed >= 5 ? "cold and slow" : "losing blood"}` : ""}${g.stim >= g.turn && g.wounds.length ? ". A stimulant is covering it for now" : ""}. Carrying: ${["flashlight", ...carried(g).map(id => `${called(g, id)} [${id}]${loaded(g, id) ? ", " + loaded(g, id) : ""} (${ITEM[id].note}${shutOff(g, id) ? ". Switched off by the Major, and it won't fire" : lockedOut(g, id) ? hostile(g) ? ". Locked by the Major, and it won't fire" : ". Locked until the Major clears them" : tagOff(g, id) ? ". Cleared by the Major: its rounds have their tags off and go through plating, at a grade lower" : ITEM[id].mil ? ". Fires safe rounds, like any gun, until the Major clears them on it" : ""})`), g.magazines && count(g.magazines, "magazine", "magazines"), g.tests && "infection test, " + count(g.tests, "use", "uses") + " left", ...Object.keys(KIT).filter(k => g.meds[k]).map(k => `${count(g.meds[k], KIT[k].name, KIT[k].name + "s")} [${k}] (${KIT[k].note})`), ...g.keys].filter(Boolean).join("; ")}.`,
      ...(g.papers.length ? [`Papers the player has read: ${g.papers.map(k => `${PAPER[k].name} [${k}]${PAPER[k].gist ? " (" + PAPER[k].gist + ")" : ""}`).join("; ")}. The player has read and holds no others. What a paper proves, and what to make of a claim about one they don't have, is yours to judge.`] : [`The player has read and holds no papers.`]),
      ...(LOOSE[areaHere(ship, g)] ? [`Loose things around here, such as: ${LOOSE[areaHere(ship, g)]}.`] : []),
      ...(g.stuff.length ? [`Odds and ends the player is carrying: ${list(g.stuff.map(o => o.name + (g.junk[o.name] ? ` [${g.junk[o.name].std ? "standard" : "improvised"}, made by the player]` : "") + (o.big ? " (in both arms)" : "")))}.`] : []),
      ...((g.about[r ? "r" + r.id : K(g.x, g.y)] || []).length ? [`Put down here by the player: ${list(g.about[r ? "r" + r.id : K(g.x, g.y)])}.`] : []),
      ...(areaHere(ship, g) === 9 && carried(g).some(id => id === "breach" || id === "decomp") ? [`Outer walls a charge could open from out here: ${walls(ship, g).slice(0, 24).map(o => `r${o.id} the ${o.name}`).join(", ") || "none the player knows of"}.`, `Long halls whose window side a charge could open from out here: ${windows(ship, g).map(id => `w${id} between ${areaName(ship, ship.halls[id].a)} and ${areaName(ship, ship.halls[id].b)}`).join(", ") || "none the player knows of"}.`] : []),
      ...(r && /^lifepod/i.test(r.name) ? [`Lifepods in here: ${g.pods ? count(g.pods, "one that launches, and holds four", "that launch, four people to each").replace(/^1 /, "") : "none that launch"}${g.power && !g.power.on ? ", and the bay has no power" : ""}${g.fix ? `. One is partly repaired, ${g.fix} of 3` : ""}.`] : []),
      ...(g.power ? [g.power.on ? "Power: back on, and the main lights are up through the whole ship." : "Power: emergency lighting only. Enough to see who's close, and not the far end of anything big."] : []),
      ...(g.power && !g.power.on && plant(r) ? [`The ${plant(r) === "board" ? "breaker board" : "reactor console"} in here can bring the power back (do is repair): ${g.power[plant(r)]} of ${stretches(ship)} done here, and it takes both this and ${plant(r) === "board" ? "Reactor Control" : "Power Distribution"}.`] : []),
      ...(g.chip ? [`There's a chip in the player's skull that sharpens how they fight${g.chipDown >= g.turn ? ", and a shock has knocked it out for the moment" : ""}.`] : []),
      ...(g.fire && r && g.fire.room === r.id ? ["This room is on fire, and the air is going."] : []),
      ...(petHere(g) ? [`The dog [d1]: ${g.dog.with ? "with the player" : "here"}${g.dog.hurt ? ", hurt: " + sign(g.dog.wound) : ""}${g.dog.hush ? ", keeping quiet" : ""}. It has no name. Everybody just calls it "dog".`] : []),
      ...(cartHere(g) ? [`The cargo hauler [h1]: ${g.hauler.with ? "rolling along with the player, slow and noisy" : g.hauler.block ? "standing in the doorway" : "parked here"}, carrying ${g.hauler.cargo.map(([id, , n]) => `${n || ITEM[id].name} [${id}]`).join(", ") || "nothing"}.`] : []),
      ...(g.eaten.length ? [`Worms out of the big ones that the player has eaten tonight: ${g.eaten.length}. What that lets the player do now: ${g.eaten.map(k => KIND[k].boss).join(", ")}.`] : ["Worms out of the big ones that the player has eaten tonight: none."]),
      ...((p => p ? [`The rot is in here: ${ROT[p.growth].name}${p.spikes ? ", with spikes" : ""}${p.worms ? ", and worms that want nothing with the player" : ""}. Running, dodging and shoving are harder in it.${r && g.rotten[r.id] === 1 && !g.done.includes(r.id) ? " It has grown over something the player has seen in here. Working that loose is search." : ""}`] : [])(rotAt(ship, g))),
      ...((l => l.length ? [`${l.every(o => o.door) ? "Doors the player has shut and fastened" : "Barricades the player has built"}: ${l.map(o => `${o.door ? "this door, only shut and fastened" : o.room !== null ? "across this door" : away(g, o) ? away(g, o) * METRES + " m " + bearing(g, o.x, o.y) : "right here"}, ${o.up > 2 ? "solid" : "about to give"}`).join(" | ")}.`] : [])(g.walls.filter(o => o.room !== null ? o.room === g.room : g.room === null && away(g, o) <= 6))),
      ...(g.grip ? ["The Grabber has hold of the player, by the arms. They can't go anywhere until it lets go. Struggling loose is dodge. Hitting or shooting it works too."] : []),
      `Enemies in view: ${see.map(e => `${e.id}: ${clear(ship, g, e) ? crowd(e) + state(g, e) : "something, too dark to make out"}, ${touching(g, e) ? "within arm's reach" : away(g, e) * METRES + " m " + bearing(g, e.x, e.y)}${e.room !== null && e.room !== g.room ? `, just inside door ${numOf(ship, e.room)}` : ""}, ${e.awake ? { regroup: "seen the player, and falling back toward others", ambush: "seen the player, and slipping off to wait somewhere" }[e.plan] || "coming for the player" : e.seek ? "wandering over to a noise, and hasn't noticed the player" : "hasn't noticed the player"}`).join(" | ") || "none"}.`,
      ...(felt(ship, g).length ? [`Felt through the deck, not seen: ${felt(ship, g).map(e => `something ${bearing(g, e.x, e.y)}, about ${away(g, e) * METRES} m`).join(" | ")}.`] : []),
      ...(r && feature(r) ? [`Big enough to use in here: ${feature(r)[1]}${worn(g, r) ? ", already used up" : ""}.`] : []),
      ...((l => l.length ? [`Lying here: ${l.join(", ")}.`] : [])([...(g.left[r ? "r" + r.id : K(g.x, g.y)] || []).map(([id, , n]) => `${n || ITEM[id].name} [${id}]`), ...((g.laid || {})[r ? "r" + r.id : K(g.x, g.y)] || []).map(k => k === "magazine" ? "magazine [magazine]" : `${KIT[k].name} [${k}]`)])),
      ...(r && outer(ship, r) ? ["This room has an outer wall."] : []),
      ...(g.trap ? [`A directional charge is set ${g.trap.room === null ? `in the hall, ${away(g, g.trap) ? away(g, g.trap) * METRES + " m " + bearing(g, g.trap.x, g.trap.y) : "right here"}` : "on a doorway"}, and the player has the trigger.`] : []),
      ...(carried(g).includes("sensor") ? [`Motion sensor: ${count(contacts(ship, g).length, "contact", "contacts")} moving nearby, and one right on top of the player.`] : []),
      ...(bodies ? [`Bodies here that haven't been searched: ${bodies}.`] : []),
      ...(g.worm && g.worm.room === g.room && away(g, g.worm) <= 1 ? [`The ${KIND[g.worm.kind].name}'s worm is here, still alive. Eaten, it would give the player ${KIND[g.worm.kind].boss}.`] : []),
      ...(g.major?.met ? [`The Major: ${majorLine(ship, g)}.`] : []),
      ...(g.evac ? ["The ship is being evacuated. The reactor is going."] : []),
      `Survivors here: ${pals.map(s => `${s.id}: ${s.name}, ${s.hurt ? "hurt, with " + sign(s.wound) + ", " : ""}${s.told ? (s.has ? "has " + POCKET[s.has][0] + ", " : "has nothing left to give, ") : ""}${s.tested ? (s.sick ? "tested infected, " : "tested clean, ") : ""}${s.with ? "with the player" : "staying in this room"}`).join(" | ") || "none"}.`,
    ].join("\n");
  }
  const survivorsHere = g => g.survivors.filter(s => !s.dead && (s.with || (g.room !== null && s.met && s.room === g.room)));
  const petHere = g => g.dog && !g.dog.dead && (g.dog.with || (g.room !== null && g.dog.room === g.room));
  const cartHere = g => g.hauler && (g.hauler.with || (g.room !== null && g.hauler.room === g.room));
  const contacts = (ship, g) => { if (!carried(g).includes("sensor")) return []; const far = spread(ship, g, g.x, g.y), see = new Set(visible(ship, g)); return g.groups.filter(e => !e.gone && e.n && ((e.awake && !e.set) || e.seek) && !see.has(e) && far[K(e.x, e.y)] <= 12); };
  const state = (g, e) => [mob(e) ? e.front && (e.n > 1 ? "the nearest one hurt" : "hurt") : e.hp < KIND[e.kind].hp && (e.hp * 4 <= KIND[e.kind].hp ? "dying" : e.hp * 2 <= KIND[e.kind].hp ? "crippled" : "hurt"), e.stun >= g.turn && "stopped for the moment", e.twist && g.turn - (e.touch ?? -9) < 9 && ["coming fast", "covering its weak spot", "tracking the player's movement"][e.twist - 1], e.open === g.turn && "joints open", e.brittle && "its plating cracked open", e.bare > g.turn && "the knot showing", e.jam >= g.turn - 1 && "jammed up against the player's barricade"].filter(Boolean).map(s => ", " + s).join("");
  function majorLine(ship, g) {
    const m = g.major, w = they(m);
    if (m.dead) return m.body.room === g.room && (g.room !== null || Math.abs(m.body.x - g.x) + Math.abs(m.body.y - g.y) <= 1) ? `dead, ${w.their} body is here` : "dead";
    if (!present(g)) return `not here, waiting in the ${ship.rooms[m.room].name}`;
    return `m1: ${m.first} Smith, ${w.they}/${w.them}, ${m.turned ? "fighting the player" : m.with ? "with the player" : "staying in this room"}, ${HEALTH[m.health]}${m.wounds?.length ? ", with " + list(m.wounds.map(sign)) : ""}${m.health === 1 ? m.held ? `, the worst of it held by a dressing that only buys time${m.bleed >= 9 ? ", and failing" : m.bleed >= 5 ? ", and soaked through" : ""}` : `, nothing holding the worst of it, ${m.bleed >= 9 ? "fading" : m.bleed >= 5 ? "cold and slow" : "losing blood"}` : ""}, armor ${m.armor ? "good for " + count(m.armor, "more hit", "more hits") : "ruined"}, helmet ${m.helmet ? "on and sealed" : "off"}, rifle ${AMMO[m.rifle]}, pistol ${AMMO[m.pistol]}, ${count(m.magazines, "magazine", "magazines")}, goes by "${call(m)}" with the player`;
  }
  const areaHere = (ship, g) => g.room !== null ? ship.rooms[g.room].area : ship.tiles[K(g.x, g.y)].area;

  // ---------- what the page is told: nothing the player hasn't seen ----------
  function view(ship, g) {
    fit(ship, g);
    const walk = spread(ship, g, g.x, g.y, g.seen), tiles = Object.keys(g.seen).map(k => ship.tiles[k]), ids = new Set(visible(ship, g).map(e => e.id)), found = new Set(tiles.map(t => t.area).filter(Boolean));
    return {
      seed: ship.seed, difficulty: ship.difficulty, turn: g.turn, over: g.over, face: facing(g).ahead, into: g.into, evac: !!g.evac, health: HEALTH[g.health], gear: carried(g).map(id => ({ name: called(g, id), state: loaded(g, id), locked: lockedOut(g, id) || shutOff(g, id) })), stuff: g.stuff.map(o => o.name + (g.junk[o.name] ? (g.junk[o.name].std ? ": standard" : ": improvised") : "")), magazines: g.magazines,
      keys: g.keys.map(k => k === "Command override" ? "Engineering keycard" : k), meds: Object.keys(KIT).filter(k => g.meds[k]).map(k => ({ name: k === "trauma" ? "trauma kit, uses left" : KIT[k].name, n: g.meds[k] })), wounds: g.wounds.map(w => INJURY[w.is].short(w.at)).reverse(), papers: g.papers.filter(k => k !== "orders").map(k => PAPER[k].name), searched: g.done.length, power: g.power ? (g.power.on ? "Main" : "Emergency") : "", chip: !g.chip ? "" : g.chipDown >= g.turn ? "out" : "in",
      you: { room: g.room, x: g.x, y: g.y }, trail: g.trail, cards: g.cards || [], met: g.met || [],
      // The fight that's on, for the music. Each of the four bosses keeps one song of the four all run, no two the same. The Hunter
      // never gets one: it's an ambush that keeps coming back, not a fight. Against the Major, one of the four at random.
      fight: (() => {
        const seen = new Set(visible(ship, g).map(e => e.id)), M = g.major, four = ["goliath", "worms", "choir", "legion"];
        const b = g.groups.find(e => four.includes(e.kind) && e.n > 0 && !e.choir && (seen.has(e.id) && (e.awake || e.kind === "choir") || e.room != null && e.room === g.room));
        if (b) return { who: b.kind, song: S.dice(ship.seed + "/" + ship.difficulty + "/songs").shuffle([0, 1, 2, 3])[four.indexOf(b.kind)] };
        if (M && M.turned && !M.dead && present(g)) return { who: "major", song: S.dice([ship.seed, ship.difficulty, "major song", M.foe || 0].join("/")).int(0, 3) };
        return null;
      })(),
      // what the sign on the wall says, and who's along
      place: (r => { const t = ship.tiles[K(g.x, g.y)], h = !r && t.hall ? ship.halls[t.hall] : null; return h ? { name: "Connecting hall", decks: [h.a, h.b], area: `${areaName(ship, h.a)} to ${areaName(ship, h.b)}` } : { name: r ? r.name : "Main hall", decks: [r ? r.area : t.area], area: areaName(ship, r ? r.area : t.area) }; })(g.room === null ? null : ship.rooms[g.room]),
      spot: whereAt(ship, g).replace(/^the (long )?hall(, )?/, ""), ruler: ruler(ship, g),
      along: { major: !g.major?.met ? "" : g.major.dead ? "lost" : g.major.turned ? "against" : present(g) ? "here" : "apart", health: g.major?.met && !g.major.dead && present(g) ? HEALTH[g.major.health] : "", others: g.survivors.filter(s => s.with && !s.dead).length }, sounds: g.sounds,
      areas: [...found].map(a => ({ ...ship.areas[a], outside: ship.rules.areas[a].empty })),
      floor: tiles.filter(t => !t.hall).map(t => [t.x, t.y]), long: tiles.filter(t => t.hall).map(t => [t.x, t.y]),
      rooms: g.known.map(id => { const r = ship.rooms[id], been = g.been.includes(id), s = r.doors ? r.doors.map(o => walk[K(o.hx, o.hy)]).filter(n => n !== undefined).sort((a, b) => a - b)[0] : walk[K(r.door.hx, r.door.hy)]; return { id, num: numOf(ship, id), m: id === g.room || s === undefined || (r.host !== undefined && r.host === g.room) ? null : s * METRES, x: r.x, y: r.y, w: r.w, h: r.h, door: r.tab || r.door, ...(r.doors && { doors: r.doors.filter(o => spied(g, r, o)).map(o => ({ ...o, tag: letter(r, o), now: id === g.room && o === r.door })) }), side: !!r.side, name: been || g.peek.includes(id) ? r.name : null, done: g.done.includes(id), shut: g.forced[id] !== undefined && blockedUp(g, r), ajar: g.groups.some(e => e.kind === "grabber" && e.n && e.hint && e.room === id) }; }),
      rot: { rooms: (ship.rot || []).filter(p => p.room !== null && !g.burnt.includes(p.id) && (g.been.includes(p.room) || g.peek.includes(p.room))).map(p => p.room), tiles: (ship.rot || []).filter(p => p.room === null && !g.burnt.includes(p.id) && g.rotseen.includes(p.id)).flatMap(p => p.tiles.filter(k => g.seen[k]).map(k => k.split(",").map(Number))) }, held: !!g.grip, walls: g.walls.filter(o => o.room !== null || g.seen[K(o.x, o.y)]).map(o => ({ x: o.x, y: o.y, room: o.room, up: Math.ceil(o.up) })),
      doors: ship.doors.filter(o => g.seen[K(o.x, o.y)]).map(o => ({ x: o.x, y: o.y, to: o.to, open: !!open(g, ship.tiles[K(o.x, o.y)]) })),
      enemies: g.groups.filter(e => ids.has(e.id)).map(e => clear(ship, g, e) ? { kind: e.kind, room: e.room, x: e.x, y: e.y, m: touching(g, e) ? 0 : away(g, e) * METRES, n: e.n, mark: e.kind === "legion" ? String(e.n) : KIND[e.kind].mark || "", boss: !!KIND[e.kind].boss } : { room: null, x: e.x, y: e.y, m: away(g, e) * METRES, unclear: true })
        .concat([...new Set([...felt(ship, g), ...contacts(ship, g)])].map(e => ({ room: null, x: e.x, y: e.y, unclear: true }))),
      powers: g.eaten.map(k => KIND[k].boss), tests: g.tests,
      last: g.groups.filter(e => e.sight && !ids.has(e.id)).map(e => ({ room: e.sight.room, x: e.sight.x, y: e.sight.y, age: g.turn - e.sight.turn })),
      people: g.survivors.filter(s => s.met && !s.dead).map(s => ({ name: s.name, hurt: s.hurt, with: s.with, room: s.room }))
        .concat(g.major?.met && !g.major.dead ? [{ name: call(g.major), major: true, helmet: !!g.major.helmet, hurt: g.major.health < 3, act: g.major.act?.[0] === g.turn ? g.major.act[1] : "", mood: g.major.rose === g.turn ? "smile" : g.health === 1 && g.major.bond >= CLOSE ? "sad" : g.major.fell === g.turn ? "tired" : g.major.bond >= FIRST_NAME ? "smirk" : "", with: g.major.with, room: g.major.with ? null : g.major.room }] : [])
        .concat(g.dog && !g.dog.dead ? [{ name: "the dog", mark: "D", hurt: g.dog.hurt, with: g.dog.with, room: g.dog.with ? null : g.dog.room }] : [], g.hauler ? [{ name: "cargo hauler", mark: "H", hurt: false, with: g.hauler.with, room: g.hauler.with ? null : g.hauler.room }] : []),
      major: g.major?.met && !g.major.dead ? { lead: g.major.lead, bond: g.major.bond } : null,
    };
  }

  // ====================== What the writer may do ======================
  // The writer leads: it decides what a new place is and what happened there. Anything that changes
  // play has to be asked for, comes out of the pool, and is checked here. It never gets keys, bosses,
  // locks, health, the Major or a way out.
  const placeKey = (ship, g) => { fit(ship, g); if (g.room !== null) return "r" + g.room; const t = ship.tiles[K(g.x, g.y)]; return t.hall ? "h" + t.hall : "a" + t.area; };
  const HALLS = ["dark", "burning", "wreckage", "body"], SIDE = ["horde", "licker", "screamer", "boomer"];
  const lootAt = (ship, g, id) => [...ship.rooms[id].loot.filter(l => !(l in g.shift) && l !== "key:" + OVR), ...Object.keys(g.shift).filter(l => g.shift[l] === id)];
  function offers(ship, g) {
    const key = placeKey(ship, g), r = g.room === null ? null : ship.rooms[g.room], t = ship.tiles[K(g.x, g.y)], a = r ? r.area : t.area, quiet = !visible(ship, g).length && !g.over;
    const inRun = new Set([...carried(g), ...ship.rooms.flatMap(o => o.loot), ...Object.values(g.finds).flat().map(f => f.what), ...Object.values(g.left).flat().map(l => l[0])].map(l => String(l).replace("item:", "")));
    const goods = ["bandage", "magazine", ...["weapon", "armor", "utility"].flatMap(p => S.POOL[p]).filter(id => !inRun.has(id))];
    const wild = a && ship.rules.areas[a].empty, unseen = o => o.id !== ship.start && o.id !== g.room && !g.been.includes(o.id) && !g.peek.includes(o.id) && !o.boss && o.id !== ship.major && o.flag !== "exit" && o.host === undefined && !o.shut;
    const to = a && !wild ? ship.rooms.filter(o => o.area === a && unseen(o) && !(o.door.hx === g.x && o.door.hy === g.y)) : [];
    const free = e => !e.gone && e.n && !e.awake && !e.seek && !e.hint && !e.sure && !e.sight && !e.choir && !KIND[e.kind].boss;
    return {
      key, quiet,
      door: !!(quiet && r && !wild && r.host === undefined && r.id !== ship.start && r.id !== ship.major && !r.boss && r.flag !== "exit" && r.name !== "Citadel" && !r.doors && r.w >= 5 && r.h >= 4 && g.pool.rooms > 0 && g.extra.filter(o => o.area === r.area).length < (ship.pool.rooms > 8 ? 2 : 1)),
      side: g.pool.enemies > 0 ? SIDE : [], goods: g.pool.items > 0 ? goods : [],
      find: !!(quiet && r && !wild && r.host === undefined && r.id !== ship.start && !g.done.includes(r.id) && g.pool.items > 0),
      hall: quiet && t.hall && !r && !g.halls[t.hall] && !t.hall.split("-").some(n => ship.rules.areas[n].empty) ? HALLS.filter(h => h !== "body" || g.pool.items > 0) : [],
      movers: to.length && !g.moved[a] ? g.groups.filter(e => free(e) && e.room !== null && ship.rooms[e.room].area === a && unseen(ship.rooms[e.room])).map(e => ({ id: e.id, what: crowd(e), at: ship.rooms[e.room].name })) : [],
      wares: to.length > 1 && !g.moved[a] ? to.flatMap(o => lootAt(ship, g, o.id).filter(l => l.startsWith("item:")).map(l => ({ id: l.slice(5), what: ITEM[l.slice(5)].name, at: o.name }))) : [],
      to: to.map(o => ({ id: "r" + o.id, name: o.name })),
    };
  }
  // ---------- who can be heard ----------
  // Living people behind a door the player knows of, close enough to catch a sound from. The writer gets this list, so a voice
  // always has somebody behind it.
  const EARSHOT = 4;                    // tiles on foot, so 12 m
  function voices(ship, g) {
    fit(ship, g); const far = spread(ship, g, g.x, g.y);
    const M = g.major, major = M && !M.dead && !M.with && M.room !== g.room && g.known.includes(M.room) ? [{ room: M.room, met: M.met, name: "Major Smith" }] : [];   // she's somebody behind a door too
    return [...major, ...g.survivors.filter(s => !s.dead && !s.with && s.room !== null && s.room !== g.room && g.known.includes(s.room))].map(s => {
      const r = ship.rooms[s.room], o = exits(r).map(o => ({ o, n: far[K(o.hx, o.hy)] })).filter(w => w.n !== undefined).sort((a, b) => a.n - b.n)[0];
      return o && o.n <= EARSHOT ? { num: numOf(ship, s.room), name: s.met ? s.name : "", say: `door ${numOf(ship, s.room)}${letter(r, o.o)}, ${o.n ? `${o.n * METRES} m ${bearing(g, o.o.hx, o.o.hy)}` : "right beside the player"}` } : null;
    }).filter(Boolean);
  }
  // The writer had somebody alive behind a door where there was nobody. If there's a survivor in this area the player knows
  // nothing about yet, that's where they were all along. Once for each area.
  function answer(ship, g, num) {
    fit(ship, g); const a = areaHere(ship, g), unseen = o => o.id !== ship.start && o.id !== g.room && !g.been.includes(o.id) && !g.peek.includes(o.id) && !o.boss && o.id !== ship.major && o.flag !== "exit" && o.host === undefined;
    const r = a && ship.rooms.find(o => o.area === a && unseen(o) && numOf(ship, o.id) === num), heard = voices(ship, g).map(v => v.num);
    if (!r || (g.answered ||= {})[a] || g.groups.some(e => e.room === r.id && e.n && !e.gone)) return false;
    const s = g.survivors.find(s => !s.dead && !s.with && !s.met && s.room !== null && ship.rooms[s.room]?.area === a && unseen(ship.rooms[s.room]) && !ship.rooms[s.room].shut && !heard.includes(numOf(ship, s.room)));
    if (!s) return false;
    s.room = r.id; g.answered[a] = 1; return true;
  }
  // Takes what the writer asked for. Hands back the new state, what the writer now has to work with, and what was refused.
  function place(ship, before, plan) {
    const g = JSON.parse(JSON.stringify(before)); fit(ship, g);
    const o = offers(ship, g), d = S.dice([ship.seed, ship.difficulty, "writer", g.turn].join("/")), facts = [], got = [], no = [], r = g.room === null ? null : ship.rooms[g.room], t = ship.tiles[K(g.x, g.y)];
    plan = plan && typeof plan === "object" && !Array.isArray(plan) ? plan : {};
    const ask = k => plan[k] && typeof plan[k] === "object" && !Array.isArray(plan[k]) ? plan[k] : null, item = i => i === "bandage" ? "supplies" : i === "magazine" ? "scrap" : "item:" + i, nameOf = i => ITEM[i]?.name || i;
    g.set[o.key] = 1;
    const door = ask("door"), find = ask("find"), hall = ask("hall"), move = ask("move");
    if (door) {
      const name = roomName(door.name);
      if (!o.door || !name) no.push("a side door here");
      else {
        // drawn in the corner of its room that's farthest from the way in
        const w = Math.min(2.6, r.w / 2), h = Math.min(2, r.h / 2), x = r.door.rx - r.x > r.w / 2 ? r.x : r.x + r.w - w, y = r.y + r.h - h, id = ship.rooms.length, foes = [], loot = [];
        const kind = SIDE.includes(door.enemy) ? door.enemy : "", want = (Array.isArray(door.items) ? door.items : []).map(String).filter((i, n, l) => o.goods.includes(i) && l.indexOf(i) === n).slice(0, 2);
        if (kind && g.pool.enemies > 0) { g.pool.enemies--; foes.push({ kind, n: kind === "horde" && r.area > 2 ? d.int(2, 4) : 1 }); } else if (door.enemy) no.push("that enemy");
        for (const i of want) if (g.pool.items > 0) { g.pool.items--; loot.push(item(i)); } else no.push(nameOf(i));
        g.pool.rooms--;
        g.extra.push({ id, side: true, area: r.area, name, flag: "", x, y, w, h, host: r.id, door: { ...r.door }, tab: { rx: x + w / 2 - .5, ry: y, hx: x + w / 2 - .5, hy: y - 1 }, foes, boss: null, survivor: false, loot: [] });
        if (loot.length) g.finds[id] = loot.map(what => ({ what, where: "" }));
        fit(ship, g); g.known.push(id);
        foes.forEach(f => g.groups.push({ id: "x" + id, kind: f.kind, n: f.n, hp: KIND[f.kind].hp, awake: false, touch: null, twist: 0, stun: 0, sight: null, sure: false, room: id, x: r.door.hx, y: r.door.hy }));
        facts.push(`There's a second door in this room, shut${words(door.where, 90) ? ": " + words(door.where, 90) : ""}. Nobody knows what's behind it yet, so don't say.`);
        got.push(`a side room, the ${name}, with ${list([...foes.map(f => crowd({ ...f })), ...loot.map(l => l === "supplies" ? "a bandage" : l === "scrap" ? "a loose magazine" : ITEM[l.slice(5)].name)]) || "nothing in it"}`);
      }
    }
    if (find) {
      const i = String(find.item);
      if (!o.find || !["bandage", "magazine"].includes(i) || g.pool.items < 1) no.push("something to find here");
      else { g.pool.items--; (g.finds[r.id] ||= []).push({ what: item(i), where: words(find.where, 90) }); facts.push(`Searching this room will turn up ${i === "bandage" ? "a bandage" : "an almost-empty magazine"}${words(find.where, 90) ? ", " + words(find.where, 90) : ""}. Don't hand it over or name it. Let one detail draw the eye there.`); got.push(`${i === "bandage" ? "a bandage" : "a loose magazine"} to find here`); }
    }
    if (hall) {
      const k = String(hall.is);
      if (!o.hall.includes(k)) no.push("that change to the hall");
      else {
        if (k === "body") { g.pool.items--; g.bodies.push({ room: null, x: g.x, y: g.y }); } else g.halls[t.hall] = k;
        facts.push({ dark: "The lights in this hall are dead. You can see about six meters.", burning: "Something is burning down this hall, and it lights the whole length of it.", wreckage: "Wreckage lies across the middle of this hall. There's a way through, narrow enough to hold like a doorway.", body: "There's a body on the floor right here, an ordinary dead one, and it hasn't been searched." }[k]);
        got.push(`${{ dark: "dead lights", burning: "a fire", wreckage: "wreckage", body: "a body" }[k]} in the hall`);
      }
    }
    if (move) {
      const dest = o.to.find(p => p.id === String(move.to)), e = o.movers.find(m => m.id === String(move.what)), i = o.wares.find(m => m.id === String(move.what)), a = r ? r.area : t.area;
      const at = dest && ship.rooms[+dest.id.slice(1)], who = e && g.groups.find(x => x.id === e.id);
      if (at && who && who.room !== at.id && !(who.kind === "grabber" && at.doors) && !g.groups.some(x => x.room === at.id && x.kind === who.kind)) { Object.assign(who, { room: at.id, x: at.door.hx, y: at.door.hy }); g.moved[a] = 1; got.push(`moved ${e.what} to the ${at.name}`); }
      else if (at && i && i.at !== at.name) { g.shift["item:" + i.id] = at.id; g.moved[a] = 1; got.push(`moved the ${i.what} to the ${at.name}`); }
      else no.push("that move");
    }
    return { g, facts, got, no };
  }

  return { counted: counts, lead, SEAL, label, NOAID, areaTitle: areaName, sees, numOf, spell, stand, whereAt, bearing, ROT, rotAt, facing, create, turn, fit, offers, place, voices, answer, placeKey, places, brief, view, visible, touching, areaHere, present, they, call, stage, feature, worn, METRES, KIND, ITEM, KIT, PAPER, POCKET, INJURY, called, sign, walls, survivorsHere, petHere, cartHere, carried, outer, vented, FIRST_NAME, ATTACHED, RELIANT, INDEPENDENT, DETACHED, CLOSE };
})();
if (typeof module !== "undefined") module.exports = Game;
export default Game;
