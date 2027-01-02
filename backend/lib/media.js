// Built from /media.js by build.py. Change that file, not this one.
// Pictures, video and sound. Put a file next to this one, or in a folder beside it, and write its name here.
// An empty name means it isn't there yet, and the game leaves it out.
const MEDIA = {
  opening: "media/opening.mp4",     // plays full screen when a new game starts, with a Skip button. MP4 or WebM.
  logo: "media/logo.webp",          // the title on the main menu and pause screen, see-through around the letters. Without it, plain text.
  still: "media/start.jpg",         // the picture on the main menu with "Push to start" on it. Pressing it plays the opening.
  menu: "",                         // a picture behind the main menu, in place of the drawn ship. JPG, PNG or WebP.
  // The Links page on the main menu. Each one is { name, to, note }. "to" has to start with https://. With none, there's no Links button.
  links: [],
  // One line shown under the links: who made this and what may be done with it.
  notice: "Drifting Coffin, its rules, text, code and artwork \u00a9 2026 Adam Kauwe. All rights reserved.",
  // The manual's pages as pictures, by page number, 1 to 12. Tall ones, 3 wide by 4 high, PNG or WebP.
  // A page with a picture shows it, with the page's words kept underneath under "Read this page as text". A page without one shows the words.
  manual: { 1: "media/manual-01.png", 2: "media/manual-02.png", 3: "media/manual-03.png", 4: "media/manual-04.png", 5: "media/manual-05.png", 6: "media/manual-06.png", 7: "media/manual-07.png", 8: "media/manual-08.png", 9: "media/manual-09.png", 10: "media/manual-10.png", 11: "media/manual-11.png", 12: "media/manual-12.png" },
  // The songs on the main menu, and under the log as it rolls at the end of a run. The first one opens, and each gives way to
  // the next when it ends, round and round. Write one as { file, level } to play it lower.
  theme: ["media/boss-1.mp3", "media/boss-2.mp3", "media/boss-3.mp3", "media/boss-4.mp3"],
  // Sounds for the main menu's lights. A list is variations of one sound, and one is picked each time, never the same twice running.
  // gun: one shot, played with each flash. alarm: the lamp's sweep. flicker: the lights dipping. An empty list is silent.
  // Write one as { file, level } to play it lower.
  sfx: { gun: ["media/gun-1.mp3", "media/gun-2.mp3", "media/gun-3.mp3", "media/gun-4.mp3", "media/gun-5.mp3", "media/gun-6.mp3"], alarm: [], flicker: ["media/amb-electrical-short.mp3"] },
  // The ship itself: a loop that plays quietly under the game, all the way through. A WAV loops without a gap; an MP3 leaves one.
  ship: { file: "media/ship-loop.wav", level: .5 },
  // The ship settling and things moving in it, out of sight. One plays now and then during the game, at no fixed beat, quietly.
  ambient: ["media/amb-behind-wall.mp3", "media/amb-vent-scrape.mp3", "media/amb-bulkhead-cycle.mp3", "media/amb-deck-steps.mp3", "media/amb-distant-knock.mp3", "media/amb-electrical-short.mp3", "media/amb-hull-strain.mp3"],
  // The buttons: going back, confirming, and picking anything else.
  ui: { back: "media/ui-back.wav", confirm: "media/ui-confirm.wav", select: "media/ui-select.wav" },
  // What each kind of enemy sounds like. One of a kind's sounds plays when that kind comes into view, and more quietly
  // when it's only heard (a hearing mark on the map), never the same twice running.
  voices: {
    horde: ["media/sfx-turned-1.mp3", "media/sfx-turned-2.mp3"],
    worms: ["media/sfx-worms-1.mp3", "media/sfx-worms-2.mp3"],
    licker: ["media/sfx-licker-1.mp3", "media/sfx-licker-2.mp3"],
    screamer: ["media/sfx-screamer-1.mp3", "media/sfx-screamer-2.mp3"],
    tank: ["media/sfx-tank-1.mp3", "media/sfx-tank-2.mp3"],
    boomer: ["media/sfx-boomer-1.mp3", "media/sfx-boomer-2.mp3"],
    grabber: ["media/sfx-grabber-1.mp3", "media/sfx-grabber-2.mp3"],
    goliath: ["media/sfx-goliath-1.mp3", "media/sfx-goliath-2.mp3"],
    hunter: ["media/sfx-hunter-1.mp3", "media/sfx-hunter-2.mp3"],
    choir: ["media/sfx-choir-1.mp3", "media/sfx-choir-2.mp3"],
    legion: ["media/sfx-legion-1.mp3", "media/sfx-legion-2.mp3"],
  },
  // The four boss fight songs. Each of the four bosses (not the Hunter) is dealt one for the whole run, no two the same,
  // and a fight with the Major gets one at random. Write one as { file, level } to play it lower.
  boss: ["media/boss-1.mp3", "media/boss-2.mp3", "media/boss-3.mp3", "media/boss-4.mp3"],
  music: {                          // one track for each section, by its number. MP3 or WAV. A section without one is quiet.
                                    // For a track that was mastered louder than the rest, write it as { file, level } to play it lower.
    1: "media/section-1.mp3",       // Crew Habitation
    2: { file: "media/section-2.mp3", level: .73 },   // Command
  },
  // Sights: a picture of one kind of enemy in one place. It comes up over the whole screen, the way a card does, the first time
  // in a run that kind is there with the player in that place, and never otherwise. "at" is the name on the room's sign,
  // or "long hall" for the halls between areas, or "hall" for an area's own halls. Any press puts it away.
  sights: [
    { kind: "worms", at: "Coolant Gallery", file: "media/sight-worms-coolant-gallery.webp" },
    { kind: "hunter", at: "Treatment Ward", file: "media/sight-hunter-treatment-ward.webp" },
    { kind: "goliath", at: "Loading Bay", file: "media/sight-goliath-loading-bay.webp" },
    { kind: "screamer", at: "Communications", file: "media/sight-screamer-communications.webp" },
    { kind: "worms", at: "Cold Storage", file: "media/sight-worms-cold-storage.webp" },
    { kind: "screamer", at: "Dining Hall", file: "media/sight-screamer-dining-hall.webp" },
    { kind: "boomer", at: "Boarding Lounge", file: "media/sight-boomer-boarding-lounge.webp" },
    { kind: "choir", at: "Citadel", file: "media/sight-choir-citadel.webp" },
    { kind: "licker", at: "long hall", file: "media/sight-licker-long-hall.webp" },
    { kind: "goliath", at: "Hangar Floor", file: "media/sight-goliath-hangar-floor.webp" },
    { kind: "tank", at: "Machine Shop", file: "media/sight-tank-machine-shop.webp" },
    { kind: "hunter", at: "Container Stacks", file: "media/sight-hunter-container-stacks.webp" },
    { kind: "grabber", at: "Maintenance Landing", file: "media/sight-grabber-maintenance-landing.webp" },
    { kind: "tank", at: "Treatment Ward", file: "media/sight-tank-treatment-ward.webp" },
    { kind: "horde", at: "Main Concourse", file: "media/sight-horde-main-concourse.webp" },
    { kind: "boomer", at: "Lifepod Bay", file: "media/sight-boomer-lifepod-bay.webp" },
    { kind: "licker", at: "Bridge", file: "media/sight-licker-bridge.webp" },
    { kind: "screamer", at: "Crew Cabins", file: "media/sight-screamer-crew-cabins.webp" },
    { kind: "tank", at: "Main Hold", file: "media/sight-tank-main-hold.webp" },
    { kind: "boomer", at: "Reactor Control", file: "media/sight-boomer-reactor-control.webp" },
    { kind: "licker", at: "Detachment Barracks", file: "media/sight-licker-detachment-barracks.webp" },
    { kind: "screamer", at: "Scanner Room", file: "media/sight-screamer-scanner-room.webp" },
  ],
  // The back layer: a picture behind the story, for wherever the player is. JPG, PNG or WebP. Tall ones fit a phone best.
  // The closest match wins: the room by its name, then its area by number, then "any".
  //   "The Bridge": one kind of room, by the name on its sign    3: everywhere in area 3
  //   "3 hall": only the halls of area 3                         "long hall": the halls between areas
  // Write a list, ["a.jpg", "b.jpg"], and the rooms share them out. A room always keeps the same one, and halls get a stretch each.
  // Wide pictures get cropped to the middle on a phone. To keep something else in view, write { file, x: 80 } for 80% across.
  // They're only backdrops. What's really in a place is up to the story, and nothing here is told to it.
  scenes: {
    any: { file: "media/scene-any.jpg", x: 30 },   // a stand-in, cut from the opening video
    "Your Quarters": { file: "media/your-quarters.webp", x: 56 },
    "Security Office": { file: "media/security-office-103.webp", x: 41 },
    "Maintenance Landing": { file: "media/maintenance-landing.webp", x: 50 },
    "Locker Room": { file: "media/locker-room.webp", x: 46 },
    "Laundry": { file: "media/laundry.webp", x: 55 },
    "Pantry": { file: "media/pantry.webp", x: 53 },
    "Crew Mess": { file: "media/crew-mess.webp", x: 38 },
    "Crew Cabins": { file: "media/crew-cabins.webp", x: 42 },
    "Bathroom": { file: "media/bathroom.webp", x: 45 },
    // Halls go by shape and by the way the player is facing: straight, bend (drawn going left, and flipped for a right turn),
    // tee (a wall ahead, and a way off to each side), side (a way ahead and another off to the side), cross, end, and door
    // (a big locked one straight ahead). "hall" is for every area, and "3 hall" adds to it or replaces it in area 3.
    hall: {
      straight: { file: "media/hall-straight.webp", x: 37 },
      bend: { file: "media/hall-bend.webp", x: 25 },
      tee: { file: "media/hall-tee.webp", x: 83 },
      side: { file: "media/hall-side.webp", x: 50 },
      cross: { file: "media/hall-cross.webp", x: 50 },
      end: { file: "media/hall-end.webp", x: 55 },
      door: { file: "media/hall-1a.webp", x: 11 },
    },
    // Command
    "Bridge": { file: "media/bridge.webp", x: 50 },
    "Shipmaster's Office": { file: "media/shipmasters-office.webp", x: 50 },
    "Communications": { file: "media/communications.webp", x: 50 },
    "Officers' Cabins": { file: "media/officers-cabins.webp", x: 44 },
    "Briefing Room": { file: "media/briefing-room.webp", x: 50 },
    "Server Closet": { file: "media/server-closet.webp", x: 50 },
    "2 hall": {
      straight: [{ file: "media/hall-2-straight-a.webp", x: 50 }, { file: "media/hall-2-straight-b.webp", x: 50 }, { file: "media/hall-2-straight-c.webp", x: 50 }, { file: "media/hall-2-straight-d.webp", x: 50 }],
      bend: [{ file: "media/hall-2-bend-a.webp", x: 38 }, { file: "media/hall-2-bend-b.webp", x: 46 }],
      tee: [{ file: "media/hall-2-tee-a.webp", x: 50 }, { file: "media/hall-2-tee-b.webp", x: 50 }],
      side: [{ file: "media/hall-2-side-a.webp", x: 42 }, { file: "media/hall-2-side-b.webp", x: 40 }],
      cross: [{ file: "media/hall-2-cross-a.webp", x: 50 }, { file: "media/hall-2-cross-b.webp", x: 50 }],
      end: { file: "media/hall-2-end.webp", x: 50 },
      door: [{ file: "media/hall-2-door-a.webp", x: 50 }, { file: "media/hall-2-door-b.webp", x: 50 }, { file: "media/hall-2-door-c.webp", x: 50 }],
    },
    // Passenger
    "Main Concourse": { file: "media/main-concourse.webp", x: 50 },
    "Dining Hall": { file: "media/dining-hall.webp", x: 50 },
    "Rear Concourse": { file: "media/rear-concourse.webp", x: 50 },
    "Boarding Lounge": { file: "media/boarding-lounge.webp", x: 50 },
    "Chapel": { file: "media/chapel.webp", x: 50 },
    "Linen Store": { file: "media/linen-store.webp", x: 47 },
    "Port Cabins": [{ file: "media/passenger-cabin-a.webp", x: 48 }, { file: "media/passenger-cabin-b.webp", x: 50 }],
    "Starboard Cabins": [{ file: "media/passenger-cabin-b.webp", x: 50 }, { file: "media/passenger-cabin-a.webp", x: 48 }],
    "3 hall": {
      straight: [{ file: "media/hall-3-straight-a.webp", x: 72 }, { file: "media/hall-3-straight-b.webp", x: 50 }, { file: "media/hall-3-straight-c.webp", x: 50 }, { file: "media/hall-3-straight-d.webp", x: 50 }],
      bend: [{ file: "media/hall-3-bend-a.webp", x: 28 }, { file: "media/hall-3-bend-b.webp", x: 30 }],
      tee: [{ file: "media/hall-3-tee-a.webp", x: 50 }, { file: "media/hall-3-tee-b.webp", x: 50 }],
      side: { file: "media/hall-3-side.webp", x: 42 },
      cross: [{ file: "media/hall-3-cross-a.webp", x: 50 }, { file: "media/hall-3-cross-b.webp", x: 50 }],
      end: { file: "media/hall-3-end.webp", x: 50 },
      door: { file: "media/hall-3-door.webp", x: 50 },
    },
    // The halls between areas: the open run, and the picture for when a big locked door is straight ahead.
    "long hall": { straight: { file: "media/long-hall-straight.webp", x: 50 }, door: { file: "media/long-hall-door.webp", x: 52 } },
    "1 hall": {
      straight: [{ file: "media/hall-1c.webp", x: 45 }, { file: "media/hall-straight.webp", x: 37 }, { file: "media/hall-1b.webp", x: 8 }],
    },
  },
  // The middle layer: whoever is here with the player, standing in front of the picture. See-through PNG or WebP, cropped to the feet.
  sprites: {
    // One picture each, or { normal, helmet, hurt, hostile } to change with how the Major is. Any that's missing uses normal.
    // The Major you get for each answer to Romance. The page picks, in this order: hostile (fighting the player), then what the
    // Major did this turn (rifle, pistol, strike), helmet, smile (the bond just rose), sad (the player is Critical and the Major
    // has come to care), hurt, tired (the bond just fell), smirk (on first-name terms), and normal. Any that's missing uses normal.
    // A list is shared out by turn. The armored pictures show no face, so both Majors use the same ones.
    major: {
      women: { normal: "media/major-women-normal.webp", smile: "media/major-women-smile.webp", smirk: "media/major-women-smirk.webp", sad: "media/major-women-sad.webp", hostile: "media/major-women-hostile.webp", helmet: "media/major-women-helmet.webp",
        rifle: "media/major-act-rifle.webp", pistol: "media/major-act-pistol.webp", strike: ["media/major-act-strike.webp", "media/major-act-spear.webp"] },
      men: { normal: "media/major-men-normal.webp", smile: "media/major-men-smile.webp", smirk: "media/major-men-smirk.webp", sad: "media/major-men-sad.webp", hostile: "media/major-men-hostile.webp", helmet: "media/major-men-helmet.webp", hurt: "media/major-men-tired.webp", tired: "media/major-men-tired.webp",
        rifle: "media/major-act-rifle.webp", pistol: "media/major-act-pistol.webp", strike: ["media/major-act-strike.webp", "media/major-act-spear.webp"] },
    },
    survivors: [],                  // as many as you like. Each survivor always gets the same one.
    dog: "", hauler: "",
  },
};
if (typeof module !== "undefined") module.exports = MEDIA;
export default MEDIA;
