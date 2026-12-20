/* Taundie Racing Legends — game data: cars, tracks, events, parts, save */
'use strict';

const TRL = window.TRL = {};

// World speed scale: displayed kph = worldSpeed(m/s) * KPH_SCALE
TRL.KPH_SCALE = 6.55;

// Overall picture brightness (multiplies the renderer exposure)
TRL.BRIGHTNESS = 1.12;

TRL.RARITY = {
  Common:    { color: '#a9b0bd', rank: 0 },
  Rare:      { color: '#3fa9ff', rank: 1 },
  Epic:      { color: '#b56bff', rank: 2 },
  Legendary: { color: '#ffb02e', rank: 3 },
  Mythic:    { color: '#ff3d5e', rank: 4 },
  Limited:   { color: '#ff7a1a', rank: 3 },
  Vintage:   { color: '#d9b77a', rank: 2 },
  Owner:     { color: '#000000', rank: 6 }, // shown as a black badge
  Secret:    { color: '#ffe9a8', rank: 5 },
};

/*
 * Cars. top = top speed in kph. electric: silent EV motor sound and no tailpipes. accel/handling are 0-100 ratings. Every car brakes the same.
 * shape describes the 3D body so every car has its own silhouette.
 */
TRL.CARS = [
  {
    id: 'lumion', name: 'Taundie Lumion', cls: 'Sedan', price: 0, level: 1, top: 192,
    accel: 50, handling: 70, rarity: 'Common', color: '#c7d0da',
    blurb: 'The free starter sedan. Honest, forgiving and ready to learn.',
    shape: { len: 4.6, wid: 1.86, clear: 0.2, belt: 0.86, nose: 0.62, tail: 0.84, hood: 1.15, deck: 0.85,
      cab: [0.22, 0.78], roof: 1.42, rakeF: 0.55, rakeR: 0.42, wheelR: 0.34, lights: 'dual', tail_l: 'pods' }
  },
  {
    id: 'pico', name: 'Taundie Pico', cls: 'Microcar', price: 50000, level: 1, top: 105,
    accel: 35, handling: 70, rarity: 'Common', color: '#9a6bbf',
    blurb: 'A tiny, cheap and cheerful two-seat microcar in light purple. Parks anywhere, goes nowhere fast.',
    shape: { len: 2.7, wid: 1.55, clear: 0.16, belt: 0.82, nose: 0.62, tail: 0.85, hood: 0.5, deck: 0.18,
      cab: [0.1, 0.84], roof: 1.55, rakeF: 0.42, rakeR: 0.12, wheelR: 0.28, lights: 'dual', tail_l: 'pods' }
  },
  {
    id: 'straton', name: 'Taundie Straton', cls: 'Sedan', price: 115000, level: 1, top: 146,
    accel: 45, handling: 69, rarity: 'Common', color: '#3d6a9a',
    blurb: 'A sensible, affordable four-door. Comfy seats, good mileage, zero drama.',
    shape: { len: 4.4, wid: 1.8, clear: 0.2, belt: 0.88, nose: 0.66, tail: 0.86, hood: 1.0, deck: 0.75,
      cab: [0.2, 0.8], roof: 1.48, rakeF: 0.5, rakeR: 0.38, wheelR: 0.32, lights: 'bar', tail_l: 'pods', chrome: true }
  },
  {
    id: 'swift', name: 'Taundie Swift', cls: 'Sport Coupe', price: 310000, level: 1, top: 300,
    accel: 61, handling: 81, rarity: 'Rare', color: '#b9bec6',
    blurb: 'Sleek, sporty and affordable. A smooth two-door coupe with a low roofline, sharp headlights and clean curves. Taundie\'s entry-level performance car.',
    shape: { smooth: true, len: 4.8, wid: 1.94, clear: 0.13, belt: 0.86, nose: 0.4, tail: 0.66, hood: 2.2, deck: 0.5,
      cab: [0.13, 0.54], roof: 1.3, rakeF: 0.8, rakeR: 0.5, wheelR: 0.38, lights: 'slim', tail_l: 'bar' }
  },
  {
    id: 'viperon', name: 'Taundie Viperon', cls: 'Sports Coupe', price: 280000, level: 2, top: 276,
    accel: 57, handling: 72, rarity: 'Rare', color: '#d9262e',
    blurb: 'A sharp two-door coupe with a hungry engine and a light tail.',
    shape: { len: 4.45, wid: 1.9, clear: 0.15, belt: 0.74, nose: 0.48, tail: 0.76, hood: 1.35, deck: 0.7,
      cab: [0.26, 0.72], roof: 1.24, rakeF: 0.7, rakeR: 0.6, wheelR: 0.35, lights: 'slim', tail_l: 'bar', ducktail: true, convCap: true, softTop: '#16171a' }
  },
  {
    // Roadster: stock with the top down; C (or the top button) puts the soft top up
    id: 'speedr', name: 'Taundie SpeedR', cls: 'Roadster', price: 295000, level: 1, top: 292,
    accel: 59, handling: 74, rarity: 'Rare', color: '#1f6fd6',
    blurb: 'A compact, sporty two-seater roadster with clean lines, flared wheel arches and an aggressive front grille. Top down by default.',
    shape: { len: 4.05, wid: 1.84, clear: 0.14, belt: 0.74, nose: 0.5, tail: 0.74, hood: 1.45, deck: 0.85,
      cab: [0.3, 0.62], roof: 1.18, rakeF: 0.6, rakeR: 0.45, wheelR: 0.34, lights: 'slim', tail_l: 'pods', flares: true,
      convertible: true, convCap: true, softTop: '#16171a', rollHoops: true, aggroGrille: true }
  },
  {
    // Vintage grand tourer: stock with the vinyl soft-top up; C folds it into the boot cover behind the rear bench
    id: 'classic', name: 'Taundie Classic', cls: 'Vintage Grand Tourer', price: 500000, level: 1, top: 138,
    accel: 46, handling: 90, rarity: 'Vintage', color: '#e8dcc0',
    blurb: 'A sweeping 1950s grand tourer roadster: long sculpted fenders, round chrome headlights, an egg-crate grille and subtle tailfins, with a vinyl soft-top that folds away.',
    shape: { len: 5.2, wid: 1.96, clear: 0.2, belt: 0.86, nose: 0.68, tail: 0.8, hood: 1.9, deck: 1.2,
      cab: [0.3, 0.58], roof: 1.38, rakeF: 0.45, rakeR: 0.35, wheelR: 0.38, lights: 'dual', tail_l: 'pods', chrome: true,
      vintage: true, classic: true, convCap: true, softTop: '#2a2622', smallFins: true }
  },
  {
    id: 'sentinel', name: 'Taundie Sentinel', cls: 'Muscle Car', price: 340000, level: 2, top: 301,
    accel: 58, handling: 77, rarity: 'Rare', color: '#c4461b',
    blurb: 'Old-school muscle with a long hood, a chrome blower and a growl you can feel.',
    shape: { len: 4.9, wid: 1.98, clear: 0.17, belt: 0.9, nose: 0.72, tail: 0.88, hood: 1.95, deck: 0.55,
      cab: [0.2, 0.6], roof: 1.34, rakeF: 0.7, rakeR: 0.8, wheelR: 0.38, lights: 'dual', tail_l: 'bar', blower: true, muscleStripes: true }
  },
  {
    id: 'valmora', name: 'Taundie Valmora', cls: 'Luxury SUV', price: 400000, level: 3, top: 225,
    accel: 47, handling: 90, rarity: 'Rare', color: '#2f4b3c',
    blurb: 'A commanding luxury SUV. Heavy, plush and surprisingly quick.',
    shape: { len: 5.0, wid: 2.04, clear: 0.34, belt: 1.22, nose: 1.0, tail: 1.18, hood: 1.05, deck: 0.35,
      cab: [0.1, 0.8], roof: 1.92, rakeF: 0.5, rakeR: 0.18, wheelR: 0.42, lights: 'bar', tail_l: 'pods', rack: true }
  },
  {
    id: 'gravion', name: 'Taundie Gravion', cls: 'Full-Size Luxury SUV', price: 480000, level: 3, top: 189,
    accel: 39, handling: 88, rarity: 'Rare', color: '#16171a',
    blurb: 'A massive, chrome-faced full-size SUV. Rolls like a palace, parks like a building.',
    shape: { len: 5.7, wid: 2.18, clear: 0.4, belt: 1.32, nose: 1.14, tail: 1.3, hood: 1.15, deck: 0.22,
      cab: [0.08, 0.81], roof: 2.1, rakeF: 0.42, rakeR: 0.08, wheelR: 0.46, lights: 'vert', tail_l: 'vert', chrome: true, bigGrille: true, rack: true, steps: true }
  },
  {
    id: 'hound', name: 'Taundie Hound', cls: 'Pickup Truck', price: 380000, level: 1, top: 281,
    accel: 55, handling: 87, rarity: 'Rare', color: '#3a3d42',
    blurb: 'A dark grey pickup with a sporty stance. The little brother of the Titan, and quicker off the line.',
    shape: { len: 5.2, wid: 2.0, clear: 0.32, belt: 1.12, nose: 0.95, tail: 1.08, hood: 1.35, deck: 2.0,
      cab: [0.44, 0.76], roof: 1.86, rakeF: 0.5, rakeR: 0.12, wheelR: 0.42, lights: 'slim', tail_l: 'vert', flares: true, pickup: true }
  },
  {
    id: 'titan', name: 'Taundie Titan', cls: 'Full-Size Pickup Truck', price: 425000, level: 1, top: 276,
    accel: 43, handling: 89, rarity: 'Rare', color: '#c9ced6',
    blurb: 'A huge, bulky silver pickup with a chrome grille and running boards. It rules the road.',
    shape: { len: 6.0, wid: 2.26, clear: 0.42, belt: 1.36, nose: 1.15, tail: 1.32, hood: 1.6, deck: 2.4,
      cab: [0.42, 0.76], roof: 2.18, rakeF: 0.45, rakeR: 0.1, wheelR: 0.48, lights: 'vert', tail_l: 'vert', chrome: true, bigGrille: true, steps: true, flares: true, pickup: true }
  },
  {
    id: 'celestia', name: 'Taundie Celestia X', cls: 'Luxury Sedan', price: 600000, level: 4, top: 280,
    accel: 54, handling: 92, electric: true, rarity: 'Epic', color: '#1d2b4f',
    blurb: 'Executive class with a twin-turbo heart. Silent until it is not.',
    shape: { len: 5.2, wid: 1.95, clear: 0.18, belt: 0.88, nose: 0.6, tail: 0.86, hood: 1.4, deck: 0.95,
      cab: [0.24, 0.74], roof: 1.46, rakeF: 0.75, rakeR: 0.6, wheelR: 0.37, lights: 'bar', tail_l: 'bar', chrome: true }
  },
  {
    id: 'monarch', name: 'Taundie Monarch', cls: 'Huge Luxury Limo with a Helicopter', price: 745000, level: 5, top: 157,
    accel: 38, handling: 73, rarity: 'Epic', color: '#121212',
    blurb: 'A huge stretch limo with its own helicopter on the roof. Pure flex.',
    shape: { len: 8.2, wid: 2.05, clear: 0.2, belt: 0.95, nose: 0.66, tail: 0.92, hood: 1.4, deck: 0.9,
      cab: [0.13, 0.84], roof: 1.55, rakeF: 0.6, rakeR: 0.45, wheelR: 0.38, lights: 'dual', tail_l: 'pods', chrome: true, heli: true }
  },
  {
    // Not sold in the Dealership: bought as "Helicopter access" on the Monarch's page (TRL.HELI)
    id: 'heli', name: 'Monarch Helicopter', cls: 'Helicopter', price: 9000000, level: 1, top: 240,
    accel: 60, handling: 80, rarity: 'Epic', color: '#f2f2f4', addonFor: 'monarch', noUpgrades: true,
    blurb: 'The helicopter from the Monarch roof. Press F while driving the Monarch to park the limo and take off. Q climbs, E drops.',
    shape: { heliOnly: true, len: 4.2, wid: 1.8, wheelR: 0.3, canFly: true }
  },
  {
    id: 'obsidiangt', name: 'Taundie Obsidian GT', cls: 'Insane Supercar', price: 1000000, level: 6, top: 405,
    accel: 88, handling: 68, rarity: 'Legendary', color: '#141414',
    blurb: 'Matte-black menace with gold trim. The first true supercar.',
    shape: { len: 4.65, wid: 2.02, clear: 0.12, belt: 0.66, nose: 0.36, tail: 0.74, hood: 1.6, deck: 0.9,
      cab: [0.3, 0.66], roof: 1.12, rakeF: 0.85, rakeR: 0.6, wheelR: 0.36, lights: 'slim', tail_l: 'bar', scoops: true, trim: '#e8b64a' }
  },
  {
    id: 'oblivix', name: 'Taundie Oblivix', cls: 'Extreme Hypercar', price: 2000000, level: 8, top: 438,
    accel: 89, handling: 71, rarity: 'Legendary', color: '#5b22c9',
    blurb: 'A violet blade with a roof scoop and a scream to match.',
    shape: { len: 4.7, wid: 2.04, clear: 0.11, belt: 0.64, nose: 0.32, tail: 0.76, hood: 1.65, deck: 1.0,
      cab: [0.32, 0.64], roof: 1.1, rakeF: 0.9, rakeR: 0.5, wheelR: 0.36, lights: 'slim', tail_l: 'bar', scoops: true, roofScoop: true }
  },
  {
    id: 'apex', name: 'Taundie Apex', cls: 'Hypercar', price: 6500000, level: 10, top: 452,
    accel: 92, handling: 65, electric: true, rarity: 'Legendary', color: '#f0a00c',
    blurb: 'Track-bred hypercar. Sharp nose, huge wing, zero patience.',
    shape: { len: 4.75, wid: 2.06, clear: 0.1, belt: 0.62, nose: 0.28, tail: 0.78, hood: 1.75, deck: 1.0,
      cab: [0.33, 0.63], roof: 1.08, rakeF: 0.95, rakeR: 0.45, wheelR: 0.37, lights: 'slim', tail_l: 'x', scoops: true, wing: true }
  },
  {
    id: 'vortex', name: 'Taundie Vortex', cls: 'Aerodynamic Hypercar', price: 7700000, level: 12, top: 465,
    accel: 96, handling: 40, electric: true, rarity: 'Mythic', color: '#13b5c2',
    blurb: 'Shaped by the wind tunnel. A shark fin and long tail keep it planted.',
    shape: { len: 5.0, wid: 2.0, clear: 0.1, belt: 0.6, nose: 0.26, tail: 0.66, hood: 1.75, deck: 1.35,
      cab: [0.36, 0.62], roof: 1.06, rakeF: 0.95, rakeR: 0.8, wheelR: 0.36, lights: 'bar', tail_l: 'bar', fin: true, scoops: true }
  },
  {
    id: 'nyros', name: 'Taundie Nyros GT', cls: 'Insane Hypercar', price: 8000000, level: 14, top: 478,
    accel: 97, handling: 50, electric: true, rarity: 'Mythic', color: '#c3002d',
    blurb: 'A blood-red grand tourer that happens to break the 470 barrier.',
    shape: { len: 4.85, wid: 2.08, clear: 0.1, belt: 0.62, nose: 0.3, tail: 0.74, hood: 1.7, deck: 1.05,
      cab: [0.32, 0.64], roof: 1.1, rakeF: 0.9, rakeR: 0.55, wheelR: 0.37, lights: 'dual', tail_l: 'x', scoops: true, trim: '#1a1a1a', wing: true }
  },
  {
    id: 'nx', name: 'Taundie Obsidian NX Ultimate', cls: 'Insane Ultimate Hypercar', price: 10000000, level: 16, top: 525,
    accel: 99, handling: 64, electric: true, rarity: 'Mythic', color: '#0c0c0e',
    blurb: 'The flagship of the main lineup. Black and gold, 525 kph and pure attitude.',
    shape: { len: 4.9, wid: 2.1, clear: 0.09, belt: 0.6, nose: 0.25, tail: 0.76, hood: 1.8, deck: 1.1,
      cab: [0.34, 0.62], roof: 1.05, rakeF: 1.0, rakeR: 0.55, wheelR: 0.38, lights: 'slim', tail_l: 'x', scoops: true, trim: '#ffcf5a', wing: true, glowTrim: true, fin: true }
  },
  {
    id: 'dominus', name: 'Taundie Dominus', cls: 'Ultra Hypercar', price: 20000000, level: 18, top: 575,
    accel: 99, handling: 69, electric: true, rarity: 'Secret', color: '#0a0a0c',
    blurb: 'The secret Taundie. Matte black, gold-lined, ice-blue eyes and 575 kph. Almost nobody has seen one.',
    shape: { len: 4.85, wid: 2.22, clear: 0.12, belt: 0.84, nose: 0.46, tail: 0.92, hood: 1.55, deck: 0.95,
      cab: [0.27, 0.67], roof: 1.22, rakeF: 0.95, rakeR: 0.7, wheelR: 0.4, lights: 'slim', tail_l: 'x', scoops: true,
      trim: '#e8b64a', glowTrim: true, ducktail: true, flares: true, iceLights: true, dominus: true, matte: true }
  },
  {
    id: 'hyperion', name: 'Taundie Hyperion', cls: 'Flying Supercar', price: 30000000, level: 20, top: 600,
    accel: 99, handling: 70, electric: true, rarity: 'Secret', color: '#08090b',
    blurb: 'A gloss-black supercar that can fly. Hold Q to climb over traffic, E to drop back down.',
    shape: { len: 5.0, wid: 2.18, clear: 0.11, belt: 0.74, nose: 0.32, tail: 0.88, hood: 1.75, deck: 1.0,
      cab: [0.3, 0.68], roof: 1.16, rakeF: 1.05, rakeR: 0.8, wheelR: 0.39, lights: 'slim', tail_l: 'bar', scoops: true,
      trim: '#cfd6e0', fin: true, flares: true, iceLights: true, hyperion: true, canFly: true }
  },
  {
    // Secret: only from the LEGEND10 code. Valued at $50M (sorts after the Hyperion) but never sold or priced on screen
    id: 'wheel', name: 'WHEEL', cls: 'Owner Exclusive', price: 50000000, hidePrice: true, level: 1, top: 750,
    accel: 99, handling: 99, electric: true, rarity: 'Owner', color: '#2effd5', codeOnly: true,
    blurb: 'its a wheel :D',
    shape: { wheelOnly: true, len: 2.2, wid: 1.0, wheelR: 1.05, canFly: true } // it flies, like the Hyperion (Q up, E down)
  },
  {
    id: 'pumpkin', name: 'Taundie Pumpkin Mobile', cls: 'Halloween Pumpkin Car', price: 0, level: 1, top: 296,
    accel: 70, handling: 87, rarity: 'Limited', color: '#ff6a00', limited: 'halloween',
    blurb: 'A tall, round, bright orange pumpkin on wheels, with deep pumpkin ribs, a glowing jack-o-lantern face, a chrome blower and a curly stem on the roof. Limited: free for finishing the Spooky Town Race.',
    shape: { len: 4.4, wid: 2.12, clear: 0.24, belt: 1.12, nose: 0.98, tail: 1.06, hood: 1.25, deck: 0.7,
      cab: [0.22, 0.74], roof: 1.78, rakeF: 0.62, rakeR: 0.58, wheelR: 0.42, lights: 'dual', tail_l: 'pods',
      blower: true, flares: true, trim: '#1c140c', pumpkin: true }
  },
  // Christmas event cars: bought with snowflakes in the Christmas menu (xmasPrice), only while the event runs
  {
    id: 'snowmobile', name: 'Taundie Snowmobile', cls: 'Snowmobile', price: 0, xmasPrice: 1200, level: 1, top: 237,
    accel: 57, handling: 75, rarity: 'Limited', color: '#d61f2c', limited: 'christmas',
    blurb: 'A zippy red and white snowmobile with front skis and a tall windshield. Built for Christmastown.',
    shape: { len: 3.6, wid: 1.6, clear: 0.22, belt: 0.82, nose: 0.5, tail: 0.7, hood: 1.4, deck: 0.5,
      cab: [0.3, 0.6], roof: 1.2, rakeF: 0.7, rakeR: 0.4, wheelR: 0.3, lights: 'bar', tail_l: 'bar', trim: '#f4f4f4', snowmobile: true }
  },
  {
    id: 'gingerbread', name: 'Taundie Gingerbread Coupe', cls: 'Gingerbread Coupe', price: 0, xmasPrice: 2850, level: 1, top: 322,
    accel: 60, handling: 69, rarity: 'Limited', color: '#a5612a', limited: 'christmas',
    blurb: 'A two-door coupe baked from gingerbread, with white icing trim and gumdrop buttons on the roof.',
    shape: { len: 4.4, wid: 1.9, clear: 0.15, belt: 0.78, nose: 0.5, tail: 0.78, hood: 1.3, deck: 0.75,
      cab: [0.26, 0.72], roof: 1.26, rakeF: 0.7, rakeR: 0.6, wheelR: 0.35, lights: 'dual', tail_l: 'pods', trim: '#fff7ee', gingerbread: true }
  },
  {
    id: 'elfkart', name: 'Taundie Elf Go Kart', cls: 'Go Kart', price: 0, xmasPrice: 3700, level: 1, top: 387,
    accel: 60, handling: 65, rarity: 'Limited', color: '#1f9d48', limited: 'christmas',
    blurb: 'A tiny, low elf go kart in green and red with a candy cane spoiler and a jingle bell on the nose.',
    shape: { len: 3.3, wid: 1.6, clear: 0.1, belt: 0.5, nose: 0.3, tail: 0.5, hood: 1.0, deck: 0.6,
      cab: [0.38, 0.62], roof: 0.86, rakeF: 0.4, rakeR: 0.3, wheelR: 0.3, lights: 'slim', tail_l: 'bar', trim: '#d61f2c', elfkart: true }
  },
  {
    id: 'reindeer', name: 'Taundie Reindeer Muscle Car', cls: 'Reindeer Muscle Car', price: 0, xmasPrice: 5000, level: 1, top: 410,
    accel: 59, handling: 86, rarity: 'Limited', color: '#6b3f1f', limited: 'christmas',
    blurb: 'Old-school muscle in reindeer brown, with antlers on the roof and a glowing red nose.',
    shape: { len: 4.9, wid: 1.98, clear: 0.17, belt: 0.9, nose: 0.72, tail: 0.88, hood: 1.95, deck: 0.55,
      cab: [0.2, 0.6], roof: 1.34, rakeF: 0.7, rakeR: 0.8, wheelR: 0.38, lights: 'dual', tail_l: 'bar', blower: true, trim: '#e9d8b4', reindeer: true }
  },
  {
    id: 'sleigh', name: "Santa's Turbo Sleigh", cls: 'Flying Sleigh', price: 0, xmasPrice: 14000, level: 1, top: 500,
    accel: 94, handling: 68, rarity: 'Limited', color: '#c4121c', limited: 'christmas',
    blurb: "Santa's own sleigh, red and gold with curly runners and a sack of presents. It flies: Q climbs, E drops.",
    shape: { len: 4.8, wid: 2.0, clear: 0.3, belt: 0.95, nose: 0.75, tail: 1.1, hood: 1.2, deck: 1.0,
      cab: [0.3, 0.62], roof: 1.2, rakeF: 0.6, rakeR: 0.5, wheelR: 0.34, lights: 'bar', tail_l: 'bar', trim: '#e8b64a', glowTrim: true, sleigh: true, canFly: true, noWheels: true, hover: 0.28 }
  },
  {
    id: 'xmaspickup', name: 'Taundie Christmas Pickup', cls: 'Christmas Pickup', price: 0, xmasPrice: 1625, level: 1, top: 271,
    accel: 48, handling: 88, rarity: 'Limited', color: '#c4121c', limited: 'christmas',
    blurb: 'A red pickup hauling a Christmas tree in the bed, wrapped in twinkling festive lights.',
    shape: { len: 5.3, wid: 2.04, clear: 0.34, belt: 1.15, nose: 0.98, tail: 1.1, hood: 1.4, deck: 2.1,
      cab: [0.44, 0.76], roof: 1.9, rakeF: 0.5, rakeR: 0.12, wheelR: 0.43, lights: 'dual', tail_l: 'vert', chrome: true, steps: true, pickup: true, xmasTree: true, festiveLights: true }
  },
  {
    id: 'xmastrain', name: 'Taundie Goofy Christmas Train', cls: 'Goofy Christmas Train', price: 0, xmasPrice: 690, level: 1, top: 135,
    accel: 90, handling: 60, rarity: 'Limited', color: '#d61f2c', limited: 'christmas',
    blurb: 'A tiny, silly toy train with googly eyes and a big wobbly chimney. Slow, terrible and very funny.',
    shape: { trainOnly: true, len: 4.0, wid: 1.6, wheelR: 0.3 }
  },
  {
    // Wrap colour = Paint, ribbon colour = the Ribbon tab (TRL.PARTS.ribbon). Only this car has a ribbon
    id: 'presentmobile', name: 'Taundie Presentmobile', cls: 'Tiny One-Seater', price: 0, xmasPrice: 900, level: 1, top: 158,
    accel: 44, handling: 89, rarity: 'Limited', color: '#d61f2c', limited: 'christmas',
    blurb: 'A tiny, cute one-seater that is a Christmas present on four little wheels. Pick your wrap and ribbon colours.',
    shape: { presentOnly: true, len: 2.4, wid: 1.4, wheelR: 0.24 }
  },
  {
    id: 'winterexpress', name: 'Taundie Winter Express Train-Car', cls: 'Mini Steam Train', price: 0, xmasPrice: 1000, level: 1, top: 221,
    accel: 30, handling: 90, rarity: 'Limited', color: '#7d838c', limited: 'christmas',
    blurb: 'A cute little dark grey steam locomotive on chunky monster-truck tyres, puffing smoke from its stack. All aboard!',
    shape: { trainOnly: true, express: true, len: 4.2, wid: 1.8, wheelR: 0.55 }
  },
  {
    id: 'candycane', name: 'Taundie Candy Cane Cruiser', cls: 'Sport Sedan', price: 0, xmasPrice: 3300, level: 1, top: 360,
    accel: 61, handling: 73, rarity: 'Limited', color: '#f9fafb', limited: 'christmas',
    blurb: 'A sharp four-door sport sedan in candy cane red and Alpine White, with a kidney grille, angel-eye headlights, peppermint wheel caps and red calipers.',
    shape: { len: 4.85, wid: 1.92, clear: 0.13, belt: 0.76, nose: 0.5, tail: 0.72, hood: 1.5, deck: 0.82,
      cab: [0.24, 0.74], roof: 1.2, rakeF: 0.68, rakeR: 0.55, wheelR: 0.35, lights: 'slim', tail_l: 'bar', candycane: true, gloss: true }
  },
  {
    id: 'clausrocket', name: 'Taundie Claus Red Rocket', cls: 'Vintage Convertible', price: 0, xmasPrice: 4000, level: 1, top: 405,
    accel: 61, handling: 80, rarity: 'Limited', color: '#b3121f', limited: 'christmas',
    blurb: 'A 1950s convertible in holly-berry red: long chrome-trimmed body, round headlights, whitewall tyres and big tail fins.',
    shape: { len: 5.3, wid: 1.98, clear: 0.2, belt: 0.86, nose: 0.7, tail: 0.82, hood: 1.8, deck: 1.5,
      cab: [0.34, 0.6], roof: 1.3, rakeF: 0.5, rakeR: 0.4, wheelR: 0.38, lights: 'dual', tail_l: 'pods', chrome: true, convertible: true, convCap: true, softTop: '#f2eee4', vintage: true }
  },
];
TRL.carById = id => TRL.CARS.find(c => c.id === id);

/* Helicopter access for the Monarch: needs the Monarch first; owning the Hyperion takes 30% off */
TRL.HELI = { price: 9000000, hyperionDiscount: 0.3 };
TRL.heliPrice = () => Math.round(TRL.HELI.price * (TRL.state && TRL.state.owned.includes('hyperion') ? 1 - TRL.HELI.hyperionDiscount : 1));
TRL.hasHeli = () => !!(TRL.state && TRL.state.owned.includes('heli') && TRL.state.owned.includes('monarch'));

/* Limited-time Halloween event: the Spooky Town Race and its free Pumpkin Mobile.
   Ends at a fixed moment for everyone: 22,693 minutes after 2026-10-18 22:51 UTC = 2026-11-03 17:04 UTC. */
TRL.HALLOWEEN = { ends: new Date(Date.UTC(2026, 10, 3, 17, 4, 0)) };
// Shown in each player's own time zone, e.g. "Nov 3, 12:04 PM"
TRL.HALLOWEEN.endsText = TRL.HALLOWEEN.ends.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
TRL.halloweenOn = () => Date.now() < TRL.HALLOWEEN.ends.getTime();
/* Christmas event: the Christmastown Race pays snowflakes, spent on Christmas cars in the Christmas menu.
   Ends January 1st 2027 at 6:00 AM (each player's local time). */
TRL.XMAS = { ends: new Date(2027, 0, 1, 6, 0, 0),
  // Snowflakes for each finishing place (1st..8th)
  flakes: [500, 350, 285, 200, 160, 80, 65, 20],
  // Every other race also pays a few snowflakes while the event runs
  raceFlakes: [100, 80, 65, 50, 40, 25, 10, 5],
  wrapPrice: 300, // Festive Wrap paint, for every car
  tutorialFlakes: 75, tutorialCooldownMin: 25, // finishing the tutorial pays snowflakes, at most once every 25 minutes
  // Daily login rewards, Nov 25 - Dec 31 2026: [month (0-based), day, cash, snowflakes]. Each unlocks on its day (local time)
  // and can be claimed for 2 weeks after. A missed day can still be recovered by paying half its value (half the cash, half the snowflakes)
  login: [[10,25,50000,300],[10,26,10000,100],[10,27,5000,80],[10,28,0,50],[10,29,0,50],[10,30,0,100],
    [11,1,20000,200],[11,2,0,50],[11,3,0,60],[11,4,0,50],[11,5,0,60],[11,6,0,50],[11,7,0,60],[11,8,0,50],[11,9,10000,0],[11,10,0,50],
    [11,11,10000,0],[11,12,0,50],[11,13,10000,0],[11,14,0,50],[11,15,10000,0],[11,16,0,50],[11,17,0,70],[11,18,0,50],[11,19,0,70],
    [11,20,5000,200],[11,21,10000,350],[11,22,15000,500],[11,23,40000,1000],[11,24,250000,2000],[11,25,550000,10000],[11,26,100000,2200],
    [11,27,25000,300],[11,28,0,100],[11,29,0,100],[11,30,0,100],[11,31,40000,600]].map(([m, d, cash, flakes]) => ({ key: `${m}-${d}`, date: new Date(2026, m, d), cash, flakes })),
  loginWindowDays: 14,
  loginBest: ['10-25', '10-26', '10-27', '11-1', '11-20', '11-21', '11-22', '11-23', '11-24', '11-25', '11-26', '11-27', '11-31'], // gold-outlined best days
  presentPrice: 1050,
  // Christmas Present odds (percent, total 100). boost = Christmas Turbo Boost: +5 upgrade levels on one car (max 10), only while the event runs
  present: [
    { kind: 'flakes', amount: 20000, odds: 0.5, label: '20,000 snowflakes' },
    { kind: 'flakes', amount: 10000, odds: 3, label: '10,000 snowflakes' },
    { kind: 'cash', amount: 650000, odds: 6.5, label: '$650,000' },
    { kind: 'tickets', amount: 5, odds: 20, label: '5 level-up tickets' },
    { kind: 'boost', amount: 1, odds: 10, label: 'Christmas Turbo Boost' },
    { kind: 'cash', amount: 50000, odds: 30, label: '$50,000' },
    { kind: 'cash', amount: 10000, flakes: 900, odds: 20, label: '$10,000 and 900 snowflakes' },
    { kind: 'cash', amount: 125000, odds: 10, label: '$125,000' },
  ] };
TRL.XMAS.endsText = TRL.XMAS.ends.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
TRL.xmasOn = () => Date.now() < TRL.XMAS.ends.getTime();
// Daily login reward state for one day: 'claimed', 'ready', 'locked' (not yet) or 'expired' (missed for over 2 weeks)
TRL.loginState = r => {
  const st = TRL.state, now = Date.now();
  if (st.xmasLogin.includes(r.key)) return 'claimed';
  if (!TRL.xmasOn()) return 'expired';
  if (now < r.date.getTime()) return 'locked';
  return now < r.date.getTime() + TRL.XMAS.loginWindowDays * 86400000 ? 'ready' : 'expired';
};
/* Updates panel (the little i next to the book): newest first, only the latest three are shown.
   Add an entry here for new cars, new events and big game or event changes (not small tweaks). */
TRL.UPDATES = [
  { title: 'New Extra Races!', text: 'Check out the new Extras tab in Races: Cross Country (one huge lap of the countryside), Offroad Rumble (rocks and logs, bring a pickup or SUV!) and Ramp Rush (hit the ramps for a boost). More races coming soon!' },
  { title: '3 New Cars!', text: 'The Taundie Classic (a 1950s grand tourer), the Taundie SpeedR (a sporty roadster) and the tiny Taundie Pico microcar are here! The Classic and SpeedR can drop their roof: press C in a race to switch between convertible and roof mode.' },
  { title: 'More Christmas Cars!', text: 'The Claus Red Rocket, the Candy Cane Cruiser and the Winter Express Train-Car are here! Go check them out in the Christmas winter tab!' },
  { title: 'The Taundie Swift Is Here!', text: 'The Taundie Swift is out! Go check it out! This clean, modern sedan sits at $310k.' },
  { title: 'Christmas Event Daily Rewards!', text: 'Go to the Christmas tab to claim your daily rewards! You can claim one per day, and the daily reward calendar ends on December 31st! Go claim them while you still can!' },
];
/* Updates panel, Specific tab: the 10 most recent changes of any size (car bodies, colours, currency...), newest first.
   Never list codes here. */
TRL.CHANGES = [
  'New Extras tab in Races with Cross Country, Offroad Rumble and Ramp Rush, plus two new tracks: Rolling Hills and Rockslide Canyon.',
  'Taundie Pico: default colour is now a darker, pinker purple.',
  'New car: the Taundie Pico, a tiny $50,000 microcar.',
  'Convertible mode: press C in a race (or TOP) to drop or raise the roof on the Viperon, Classic, Claus Red Rocket and SpeedR. The camera is now on V.',
  'New cars: the Taundie Classic ($500k, Vintage rarity) and the Taundie SpeedR ($295k roadster).',
  'Taundie Swift: boxier front and roof.',
  'Legend Livery: no more stripes on top of convertibles.',
  'Candy Cane Cruiser: the candy cane hooks now curl down.',
  'Claus Red Rocket: removed the tail fins and the parts that showed as stripes on top.',
  'Candy Cane Cruiser: lower body and roof, red and white paint, candy canes on the roof and doors.',
  'Claus Red Rocket and Reindeer Muscle Car: stats swapped (the Reindeer is now the faster one).',
];
// What the current event is about (Updates panel, under Current event)
TRL.EVENT_INFO = {
  'Christmas Event': ['Welcome to the Taundie Christmas Event!',
    'Earn snowflakes from doing the Christmas race and claiming your daily rewards! To buy rewards, spend your snowflakes on limited Christmas cars such as the Gingerbread Coupe, the Candy Cane Cruiser and more!',
    'The event ends January 1st, 2027 @ 6:00am.', 'Happy Holidays!'],
};
// The event running right now, for the Updates panel
TRL.currentEvent = () => TRL.xmasOn() ? 'Christmas Event' : TRL.halloweenOn() ? 'Halloween Event' : 'No event';
// Convertible cars: is the top down right now?
TRL.isOpen = def => { const s = def.shape; if (!s.convCap) return !!s.convertible; const m = TRL.state && TRL.state.convTop && TRL.state.convTop[def.id]; return m ? m === 'open' : !!s.convertible; };
TRL.eventOn = key => key === 'christmas' ? TRL.xmasOn() : key === 'halloween' ? TRL.halloweenOn() : true;
// Cars and tracks marked limited only show up while their event is running (owned cars always stay)
const ownsCar = c => !!(TRL.state && TRL.state.owned.includes(c.id));
// Add-ons (the Monarch Helicopter) only show in the Dealership once bought
TRL.carVisible = c => (c.addonFor || c.codeOnly) ? ownsCar(c) : (!c.limited || TRL.eventOn(c.limited) || ownsCar(c));
TRL.trackVisible = t => !t.limited || TRL.eventOn(t.limited);
TRL.maxTop = () => Math.max(...TRL.CARS.map(c => c.top));

// Flying cars: how high they can go and how fast they climb (meters, m/s)
TRL.FLY = { maxAlt: 30, tunnelAlt: 3.5, rate: 9, outMin: 4 };

// Shared braking for every car (0-100 scale), used by the physics only
TRL.BRAKING = 80;

/*
 * Overall rating, always calculated from the current stats:
 * (Acceleration + (Handling + 30) + Top speed kph x 2 / 10) / 3
 * e.g. Obsidian NX Ultimate: (99 + 94 + 105) / 3 = 99.3
 */
/*
 * Car upgrades: 10 levels per car, bought one at a time. kph = extra top speed that level adds;
 * a car's bonus is the sum of every level up to its current one (level 3 = 5 + 1 = +6 kph).
 */
TRL.UPGRADES = [
  { level: 1, kph: 0, cost: 0 }, { level: 2, kph: 5, cost: 1000 }, { level: 3, kph: 1, cost: 3000 },
  { level: 4, kph: 2, cost: 5000 }, { level: 5, kph: 3, cost: 7000 }, { level: 6, kph: 4, cost: 10000 },
  { level: 7, kph: 5, cost: 15000 }, { level: 8, kph: 6, cost: 25000 }, { level: 9, kph: 7, cost: 35000 },
  { level: 10, kph: 9, cost: 50000 },
];
TRL.upLevel = id => Math.max(1, Math.min(10, (TRL.state.upgrades || {})[id] || 1));
TRL.upBonus = lvl => TRL.UPGRADES.filter(u => u.level <= lvl).reduce((a, u) => a + u.kph, 0);
TRL.effTop = def => def.top + TRL.upBonus(TRL.upLevel(def.id)); // top speed including upgrades
TRL.overall = def => (def.accel + (def.handling + 30) + TRL.effTop(def) * 2 / 10) / 3;
TRL.fmtOverall = def => TRL.overall(def).toFixed(1);

/* Tracks. pts are closed-loop control points [x, z, (y)] in meters. */
TRL.TRACKS = [
  {
    id: 'city', name: 'Neon City', env: 'City', level: 1, width: 22, scale: 0.58, blurb: 'Skyscrapers, traffic, tunnels and neon signs.',
    pts: [[0,-300],[0,250],[50,420],[220,470],[420,430],[480,300],[470,120],[560,10],[720,-40],[790,-220],[700,-390],[520,-430],[380,-370],[250,-470],[90,-470]],
    tunnels: [[0.33, 0.41]], night: true, accent: '#ff2bd6',
  },
  {
    id: 'circuit', name: 'Taundie Ring', env: 'Racing Circuit', level: 1, width: 20, scale: 0.62, blurb: 'A professional circuit with kerbs, grandstands and pit lane.',
    pts: [[0,-250],[0,350],[60,470],[200,480],[260,380],[230,250],[300,170],[470,200],[560,120],[540,-80],[430,-170],[420,-300],[320,-400],[120,-420]],
    tunnels: [], accent: '#e8b64a',
  },
  {
    id: 'coastal', name: 'Sapphire Coast', env: 'Coastal', level: 2, width: 24, scale: 0.55, blurb: 'Long ocean highways under a golden sunset.',
    pts: [[0,-500,4],[0,300,6],[60,560,14],[260,700,22],[520,660,26],[640,460,18],[620,140,8],[660,-200,4],[620,-560,10],[420,-720,16],[160,-700,8]],
    tunnels: [], accent: '#ffb35c',
  },
  {
    id: 'mountain', name: 'Eagle Ridge', env: 'Mountain', level: 3, width: 18, scale: 0.8, blurb: 'Winding cliff roads and tunnels through the peaks.',
    pts: [[0,-200,20],[0,200,30],[80,330,42],[230,350,54],[300,250,60],[260,120,52],[340,20,46],[480,60,40],[580,-30,34],[560,-220,28],[430,-300,24],[330,-230,22],[230,-380,18],[90,-380,16]],
    tunnels: [[0.12, 0.2], [0.62, 0.68]], accent: '#7fe0a0',
  },
  {
    id: 'desert', name: 'Mirage Flats', env: 'Desert', level: 4, width: 28, scale: 0.45, blurb: 'Huge open roads, dunes and heat haze.',
    pts: [[0,-600],[0,500],[120,760],[420,800],[640,620],[620,300],[760,60],[980,-60],[1000,-420],[820,-660],[520,-640],[360,-780],[120,-800]],
    tunnels: [], accent: '#ff7a2e',
  },
  {
    id: 'stadium', name: 'Taundie Legends Arena', env: 'Stadium', level: 1, width: 24, scale: 0.85, blurb: 'A packed pro stadium under the floodlights. Home of the Finale.',
    pts: [[0,-300],[0,300],[50,430],[190,480],[330,430],[380,300],[380,140],[290,60],[290,-60],[380,-140],[380,-300],[330,-430],[190,-480],[50,-430]],
    tunnels: [], accent: '#e8b64a',
  },
  {
    id: 'spooky', name: 'Spooky Town', env: 'Spooky', level: 1, width: 22, scale: 0.95, limited: 'halloween',
    blurb: 'A foggy Halloween town under a full moon. Haunted houses, graveyards and glowing jack-o-lanterns.',
    pts: [[0,-260],[0,200],[50,340],[190,390],[300,300],[270,150],[370,60],[520,110],[610,-30],[560,-230],[400,-290],[300,-410],[120,-430]],
    tunnels: [], night: true, accent: '#ff7a1a',
  },
  {
    id: 'country', name: 'Rolling Hills', env: 'Country', level: 1, width: 22, scale: 0.73,
    blurb: 'A very long country road over green hills, past farms, fences and hay bales.',
    pts: [[0,-500],[0,400],[80,700],[300,850],[560,800],[700,600],[650,350],[800,150],[1050,200],[1250,80],[1300,-250],[1150,-500],[900,-560],[700,-800],[400,-900],[150,-800]],
    tunnels: [], accent: '#7fd36a',
  },
  {
    id: 'dirt', name: 'Rockslide Canyon', env: 'Dirt', level: 1, width: 20, scale: 1.12,
    blurb: 'A twisty, rocky dirt trail. Rocks and logs block the way: tall pickups and SUVs drive right over them.',
    pts: [[0,-250],[0,150],[60,260],[180,240],[220,120],[330,80],[400,200],[520,240],[600,130],[560,0],[650,-100],[620,-260],[480,-300],[380,-200],[260,-320],[120,-360]],
    tunnels: [], accent: '#e0a050',
  },
  {
    id: 'christmas', name: 'Christmastown', env: 'Snow', level: 1, width: 22, scale: 1.05, limited: 'christmas',
    blurb: 'A snowy Christmas village: twinkling lights, a giant tree, snowmen, candy canes and falling snow.',
    pts: [[0,-280],[0,220],[70,360],[230,400],[340,320],[330,170],[440,90],[590,150],[650,10],[590,-200],[440,-260],[330,-390],[140,-420]],
    tunnels: [], night: true, accent: '#ff3b3b',
  },
];
TRL.trackById = id => TRL.TRACKS.find(t => t.id === id);

TRL.RACE_TYPES = {
  sprint:  { name: 'Sprint',       desc: 'One flat-out run to the finish line.' },
  circuit: { name: 'Circuit',      desc: 'Multiple laps against the full grid.' },
  highway: { name: 'Highway Race', desc: 'Weave through live traffic. Near misses charge nitro.' },
  time:    { name: 'Time Trial',   desc: 'Just you and the clock. Beat the target times.' },
  gp:      { name: 'Grand Prix',   desc: 'One big headline race against the toughest grid, for the biggest prize.' },
};

// Base rewards by finishing position (1st..8th), multiplied by each event's payout
TRL.BASE_CASH = [10000, 7500, 5000, 3000, 2000, 1500, 1000, 500];
TRL.BASE_XP = [500, 350, 250, 150, 110, 90, 70, 50];
TRL.GP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

// prize = [min, max] cash for 1st place (rolled each race); lower places get a share of it.
// Races are tuned to last about a minute; every race ends by 1:30 at the latest.
TRL.EVENTS = [
  { id: 'e1',  name: 'Neon Rookie Run',      type: 'sprint',  track: 'city',     level: 1,  laps: 1, ai: 172, prize: [40000, 60000] },
  { id: 'e2',  name: 'Ring Debut',           type: 'sprint',  track: 'circuit',  level: 1,  laps: 1, ai: 180, prize: [60000, 80000] },
  { id: 'e3',  name: 'Sunset Coast Highway', type: 'highway', track: 'coastal',  level: 2,  laps: 1, ai: 200, prize: [80000, 100000] },
  { id: 'e4',  name: 'Canyon Clock',         type: 'time',    track: 'mountain', level: 3,  laps: 1, ai: 215, prize: [100000, 120000] },
  { id: 'e5',  name: 'Dune Sprint',          type: 'sprint',  track: 'desert',   level: 4,  laps: 1, ai: 235, prize: [120000, 150000] },
  { id: 'e6',  name: 'Bronze Cup',           type: 'gp',      track: 'coastal',  level: 5,  laps: 1, ai: 255, prize: [400000, 500000] },
  { id: 'e7',  name: 'Midnight Express',     type: 'highway', track: 'city',     level: 5,  laps: 1, ai: 275, prize: [250000, 300000] },
  { id: 'e8',  name: 'Ridge Runner',         type: 'sprint',  track: 'mountain', level: 6,  laps: 1, ai: 310, prize: [320000, 380000] },
  { id: 'e9',  name: 'Mirage Circuit',       type: 'circuit', track: 'desert',   level: 7,  laps: 2, ai: 345, prize: [420000, 500000] },
  { id: 'e10', name: 'Silver Cup',           type: 'gp',      track: 'coastal',  level: 8,  laps: 2, ai: 375, prize: [1200000, 1500000] },
  { id: 'e11', name: 'Skyline Time Attack',  type: 'time',    track: 'city',     level: 9,  laps: 2, ai: 395, prize: [650000, 800000] },
  { id: 'e12', name: 'Coastal Thunder',      type: 'highway', track: 'coastal',  level: 10, laps: 2, ai: 415, prize: [850000, 1000000] },
  { id: 'e13', name: 'Pro Ring 500',         type: 'circuit', track: 'circuit',  level: 12, laps: 2, ai: 435, prize: [1100000, 1300000] },
  { id: 'e14', name: 'Summit Legends',       type: 'sprint',  track: 'mountain', level: 13, laps: 1, ai: 450, prize: [1400000, 1700000] },
  { id: 'e15', name: 'Gold Cup',             type: 'gp',      track: 'circuit',  level: 14, laps: 2, ai: 468, prize: [4000000, 4500000] },
  { id: 'e16', name: 'Taundie Legends Finale', type: 'gp',    track: 'stadium',  level: 16, laps: 2, ai: 500, prize: [7000000, 8000000] },
];
// Limited events (shown at the top of Races while they run). reward = car given for finishing it.
TRL.LIMITED_EVENTS = [
  { id: 'spooky', name: 'Spooky Town Race', type: 'sprint', track: 'spooky', level: 1, laps: 1, ai: 250, prize: [150000, 200000],
    limited: 'halloween', reward: 'pumpkin', xpIdx: 5 },
  // 8 racers, about as hard as Ridge Runner / Midnight Express. Pays snowflakes (TRL.XMAS.flakes); race it as often as you like
  { id: 'xmas', name: 'Christmastown Race', type: 'sprint', track: 'christmas', level: 1, laps: 1, ai: 292, prize: [150000, 200000],
    limited: 'christmas', snowflakes: true, xpIdx: 7 },
];
/* Extra races (Races, Extras tab). timeLimit replaces the usual 1:30 cap and the 12 s after the winner rule,
   so slow cars can still finish. obstacles: rocks and logs that slow low cars. ramps: jump ramps that boost you. */
TRL.EXTRA_EVENTS = [
  { id: 'x1', name: 'Cross Country', type: 'sprint', track: 'country', level: 1, laps: 1, ai: 310, prize: [350000, 450000], xpIdx: 8,
    timeLimit: 300, blurb: 'One huge lap of the countryside. About 4 minutes in a Taundie Pico.' },
  { id: 'x2', name: 'Offroad Rumble', type: 'sprint', track: 'dirt', level: 1, laps: 1, ai: 275, prize: [300000, 380000], xpIdx: 7,
    timeLimit: 240, obstacles: true, speedCap: 190, /* loose dirt: nobody goes faster than 190 kph */ blurb: 'A rocky dirt trail. Low cars get stuck on rocks and logs, so pickups and SUVs are recommended.' },
  { id: 'x3', name: 'Ramp Rush', type: 'sprint', track: 'desert', level: 1, laps: 1, ai: 450, prize: [1400000, 1700000], xpIdx: 14,
    ramps: true, blurb: 'A normal race with jump ramps on the road. Avoid them, or hit them for a speed and nitro boost.' },
];
// Ride height decides who gets stuck offroad: pickups, SUVs and big-wheeled cars clear the rocks
TRL.rideHeight = def => { const s = def.shape; return s.express || s.wheelOnly || s.heliOnly ? 2 : (s.clear || 0) + (s.wheelR || 0); };
TRL.TALL = 0.7;
TRL.limitedEvents = () => TRL.LIMITED_EVENTS.filter(e => TRL.eventOn(e.limited));
// Share of the 1st-place prize for each finishing position
TRL.PRIZE_SHARE = [1, 0.75, 0.5, 0.3, 0.2, 0.15, 0.1, 0.05];
TRL.MAX_RACE_TIME = 90;

// Redeemable codes (each works once per save)
// cash: adds money. multi: codes can be reused. cash2: 2x race cash. discount: 50% off the next car. levels: adds player levels.
TRL.CODES = [
  { code: 'AUSTIN',   kind: 'cash', amount: 500000, desc: '$500,000 cash' },
  { code: '0308',     kind: 'cash', amount: 750000, desc: '$750,000 cash' },
  { code: 'BONUS',    kind: 'cash', amount: 250000, wins: 10, desc: '$250,000 cash and +10 wins' },
  { code: 'MULTIPLE', kind: 'multi', desc: 'Lets every code be redeemed again and again' },
  { code: 'CASH2',    kind: 'cash2', desc: '2x cash from all your races' },
  { code: 'DISCOUNT', kind: 'discount', desc: '50% off your next car purchase' },
  { code: 'LEVELS_PLZ', kind: 'levels', amount: 50, desc: '+50 player levels' },
  { code: 'THOMAS',   kind: 'cash', amount: 400000, desc: '$400,000 cash' },
  // Time-limited: extended once for 7 more minutes (until 2026-10-18 23:47:37 UTC)
  { code: 'LEGEND7', kind: 'legend', amount: 800000000, levels: 100, expires: Date.UTC(2026, 9, 18, 23, 47, 37),
    desc: '$800M, +100 levels and #1 on every leaderboard (expired after 7 minutes)', hidden: true },
  // Christmas: 1.8 million snowflakes. Hidden from the code list and only ever once per save (even with MULTIPLE)
  { code: 'CHRISTMAS', kind: 'snowflakes', amount: 1800000, hidden: true, onceOnly: true, desc: '1,800,000 snowflakes' },
  // Secret, time-limited: works for 10 minutes only (until 2026-10-19 20:48:35 UTC). Never shown in the code list
  { code: 'LEGEND10', kind: 'car', carId: 'wheel', expires: Date.UTC(2026, 9, 19, 20, 48, 35), hidden: true,
    desc: 'The WHEEL, an Owner-rarity hypercar' },
];
TRL.codeByName = c => TRL.CODES.find(x => x.code === c);
TRL.eventById = id => TRL.EVENTS.find(e => e.id === id) || TRL.LIMITED_EVENTS.find(e => e.id === id) || TRL.EXTRA_EVENTS.find(e => e.id === id);

/* Customization parts. price = one-time cost; once bought a part works on every car. */
TRL.PARTS = {
  paint: [
    { id: 'factory', name: 'Factory', price: 0, color: null, finish: 'gloss' },
    { id: 'white', name: 'Pearl White', price: 0, color: '#eef0f2', finish: 'gloss' },
    { id: 'black', name: 'Midnight', price: 0, color: '#0d0e11', finish: 'gloss' },
    { id: 'red', name: 'Rosso Flame', price: 0, color: '#d4161f', finish: 'gloss' },
    { id: 'blue', name: 'Hyper Blue', price: 0, color: '#1747d6', finish: 'gloss' },
    { id: 'yellow', name: 'Volt Yellow', price: 5000, color: '#ffd400', finish: 'gloss' },
    { id: 'orange', name: 'Blaze Orange', price: 5000, color: '#ff6a00', finish: 'gloss' },
    { id: 'green', name: 'Venom Green', price: 10000, color: '#2fd34a', finish: 'metallic' },
    { id: 'purple', name: 'Royal Violet', price: 10000, color: '#6d28d9', finish: 'metallic' },
    { id: 'teal', name: 'Lagoon', price: 20000, color: '#0fb4b4', finish: 'metallic' },
    { id: 'pink', name: 'Neon Rose', price: 30000, color: '#ff3fa4', finish: 'metallic' },
    { id: 'matteblk', name: 'Stealth Matte', price: 50000, color: '#1b1c1f', finish: 'matte' },
    { id: 'mattegry', name: 'Nardo Matte', price: 50000, color: '#7d8186', finish: 'matte' },
    { id: 'silver', name: 'Liquid Silver', price: 100000, color: '#dfe4ec', finish: 'chrome' },
    { id: 'gold', name: 'Taundie Gold', price: 200000, color: '#f0aa1c', finish: 'chrome' },
    // Christmas: bought once with snowflakes, then works on every car. Red body, green roof/spoilers/arches
    { id: 'festive', name: 'Festive Wrap', price: 0, xmasOnly: true, color: '#c8102e', color2: '#138a3c', finish: 'gloss' },
    { id: 'rosegold', name: 'Rose Gold', price: 400000, color: '#f09078', finish: 'chrome' },
  ],
  wheels: [
    { id: 'stock', name: 'Stock 5-Spoke', price: 0, rim: '#b9bec7', spokes: 5 },
    { id: 'black', name: 'Gloss Black', price: 0, rim: '#1a1a1d', spokes: 5 },
    { id: 'turbine', name: 'Turbine', price: 5000, rim: '#d7dbe2', spokes: 10 },
    { id: 'star', name: 'Star Forged', price: 20000, rim: '#3a3d44', spokes: 7 },
    { id: 'mesh', name: 'Mesh Racing', price: 50000, rim: '#e9eaed', spokes: 14 },
    { id: 'redline', name: 'Redline', price: 100000, rim: '#c4121c', spokes: 6 },
    { id: 'goldblade', name: 'Gold Blade', price: 200000, rim: '#e3ac38', spokes: 6 },
  ],
  spoiler: [
    { id: 'none', name: 'None', price: 0 },
    { id: 'lip', name: 'Trunk Lip', price: 0 },
    { id: 'duck', name: 'Ducktail', price: 10000 },
    { id: 'gt', name: 'GT Wing', price: 30000 },
    { id: 'swan', name: 'Swan Neck', price: 75000 },
    { id: 'twin', name: 'Twin Deck', price: 150000 },
  ],
  kit: [
    { id: 'stock', name: 'Stock', price: 0 },
    { id: 'sport', name: 'Sport', price: 5000 },
    { id: 'street', name: 'Street', price: 20000 },
    { id: 'wide', name: 'Widebody', price: 75000 },
    { id: 'legend', name: 'Legend Aero', price: 300000 },
  ],
  tint: [
    { id: 'clear', name: 'Clear', price: 0, op: 0.55, color: '#22303a' },
    { id: 'light', name: 'Light', price: 0, op: 0.7, color: '#141b22' },
    { id: 'dark', name: 'Dark', price: 5000, op: 0.85, color: '#07090c' },
    { id: 'limo', name: 'Limo Black', price: 20000, op: 0.96, color: '#020203' },
    { id: 'gold', name: 'Gold Mirror', price: 150000, op: 0.9, color: '#6b4d12' },
  ],
  neon: [
    { id: 'off', name: 'Off', price: 0, color: null },
    { id: 'blue', name: 'Ice Blue', price: 0, color: '#2fb8ff' },
    { id: 'pink', name: 'Hot Pink', price: 10000, color: '#ff2bd6' },
    { id: 'green', name: 'Toxic Green', price: 20000, color: '#39ff6a' },
    { id: 'red', name: 'Red Alert', price: 30000, color: '#ff2f2f' },
    { id: 'gold', name: 'Gold', price: 100000, color: '#ffc23a' },
    { id: 'rainbow', name: 'Rainbow', price: 300000, color: 'rainbow' },
  ],
  // Ribbon colour for the Presentmobile (free)
  ribbon: [
    { id: 'gold', name: 'Gold', price: 0, color: '#f2c14e' }, { id: 'silver', name: 'Silver', price: 0, color: '#d9dde4' },
    { id: 'white', name: 'Snow White', price: 0, color: '#fbfbff' }, { id: 'red', name: 'Ruby Red', price: 0, color: '#d61f2c' },
    { id: 'green', name: 'Holly Green', price: 0, color: '#1f9d48' }, { id: 'blue', name: 'Ice Blue', price: 0, color: '#3a8dff' },
    { id: 'pink', name: 'Candy Pink', price: 0, color: '#ff6fb5' }, { id: 'purple', name: 'Plum', price: 0, color: '#8b46d6' },
  ],
  decal: [
    { id: 'none', name: 'None', price: 0 },
    { id: 'stripes', name: 'Twin Stripes', price: 0 },
    { id: 'number', name: 'Race Number', price: 5000 },
    { id: 'flames', name: 'Flames', price: 10000 },
    { id: 'logo', name: 'Taundie Crest', price: 50000 },
    { id: 'bolt', name: 'Lightning', price: 150000 },
    { id: 'legend', name: 'Legend Livery', price: 500000 },
  ],
};
TRL.PART_CATS = [
  ['paint', 'Paint'], ['wheels', 'Wheels'], ['spoiler', 'Spoilers'], ['kit', 'Body Kits'],
  ['tint', 'Window Tint'], ['neon', 'Neon'], ['decal', 'Decals'],
];
TRL.defaultCustom = () => ({ paint: 'factory', wheels: 'stock', spoiler: 'none', kit: 'stock', tint: 'light', neon: 'off', decal: 'none', ribbon: 'gold' });
// A part is usable on a car if it is free, bought in the shop (all cars), or pulled from a case for that car
TRL.partOwned = (cat, p, carId) => (!p.price && !p.xmasOnly) || TRL.state.parts.includes(cat + ':' + p.id) ||
  !!(carId && ((TRL.state.carParts || {})[carId] || []).includes(cat + ':' + p.id));

/* Customization cases: one random paid item for one random owned car. odds are percentages (total 100).
   minPrice limits the pool to pricier items. 80% of pulls are items that car does not have yet,
   20% are items it already has (paid back as dupRefund). */
TRL.CASES = [
  { id: 'blue', name: 'Customization Case 1', color: 'blue', price: 25000, minPrice: 1,
    odds: [['paint', 40], ['neon', 15], ['spoiler', 17.5], ['wheels', 17.5], ['kit', 10]] },
  { id: 'red', name: 'Customization Case 2', color: 'red', price: 100000, minPrice: 50000,
    odds: [['paint', 10], ['neon', 20], ['spoiler', 20], ['wheels', 20], ['kit', 30]] },
];
TRL.CASE = { newChance: 0.8, dupRefund: 10000 };
TRL.casePool = (c, cat) => TRL.PARTS[cat].filter(p => p.price >= c.minPrice);
TRL.part = (cat, id) => TRL.PARTS[cat].find(p => p.id === id) || TRL.PARTS[cat][0];

TRL.DRIVERS = ['Kai Rhodes', 'Mira Volt', 'Dex Calloway', 'Nova Reyes', 'Juno Hart', 'Rex Mercer', 'Lena Storm',
  'Taro Vance', 'Zane Quill', 'Ivy Blaze', 'Omar Kestrel', 'Sasha Lind', 'Bo Tanaka', 'Rhea Cruz'];

/* Progression */
/*
 * Daily tasks: one random task from each group. "races" means one or more races added together.
 * kind: wins | top3 | buyCars | xp | topSpeed | raceCash | passes
 */
TRL.DAILY = {
  groups: [
    [{ kind: 'wins', n: 1, text: 'Win 1 race' }, { kind: 'wins', n: 2, text: 'Win 2 races' }, { kind: 'wins', n: 3, text: 'Win 3 races' },
      { kind: 'top3', n: 1, text: 'Finish 3rd or better in a race' }],
    [{ kind: 'buyCars', n: 1, text: 'Buy 1 new car' }, { kind: 'xp', n: 500, text: 'Gain 500 XP' }, { kind: 'buyCars', n: 2, text: 'Buy 2 new cars' },
      { kind: 'topSpeed', n: 300, text: 'Drive 300 kph in a race' }],
    [{ kind: 'raceCash', n: 100000, text: 'Gain $100,000 from races' }, { kind: 'raceCash', n: 50000, text: 'Gain $50,000 from races' },
      { kind: 'raceCash', n: 75000, text: 'Gain $75,000 from races' }, { kind: 'passes', n: 10, text: 'Pass 10 cars in races' },
      { kind: 'passes', n: 5, text: 'Pass 5 cars in races' }, { kind: 'passes', n: 15, text: 'Pass 15 cars in races' }],
  ],
  reward: { cash: 50000, levels: 1, xp: 3000 },
  resetMs: 10 * 60 * 1000, // new tasks 10 minutes after finishing all three
};
TRL.xpForLevel = lvl => Math.min(5000, 400 + lvl * 300); // XP needed to go from lvl to lvl+1 (never more than 5,000)
TRL.MAX_LEVEL = 9999;

/* Save data */
const SAVE_KEY = 'taundie-racing-legends-v1';
TRL.newSave = () => ({
  cash: 25000, xp: 0, level: 1, wins: 0, races: 0,
  owned: ['lumion'], active: 'lumion', custom: { lumion: TRL.defaultCustom() },
  results: {}, // eventId -> best position
  codes: [], // redeemed codes
  daily: null, // current daily tasks (see TRL.DAILY)
  upgrades: {}, // carId -> upgrade level (1-10)
  carParts: {}, // carId -> ['category:id'] items pulled from cases for that car only
  carRaces: {}, // carId -> number of races driven in it
  cases: 0, // unopened Customization Case 1
  cases2: 0, // unopened Customization Case 2
  snowflakes: 0, // Christmas event currency
  xmasBoosts: 0, // unused Christmas Turbo Boosts
  tutFlakeAt: 0, // when the tutorial last paid snowflakes
  convTop: {}, // convertible cars: carId -> 'open' | 'roof' (last mode chosen)
  xmasLogin: [], // claimed daily login days ('month-day')
  tickets: 0, // level-up tickets from daily tasks
  racerName: '', // shown on the leaderboard; empty = anonName
  anonName: '',
  records: { topKph: 0, laps: {} }, // personal bests for the leaderboard
  parts: [], // bought customization parts, as 'category:id'
  multiCodes: false, // set by the MULTIPLE code
  cash2: false, // set by the CASH2 code
  discount: false, // set by the DISCOUNT code; used up by the next car purchase
  tutorialDone: false,
  settings: { sound: 0.8, quality: 'auto', units: 'kph', theme: 'gold', touch: 'auto', camera: 'chase',
    keyMove: 'wasd', keyBoost: 'space', keyFly: 'qe', keyReset: 'R' }, // hotkeys (see TRL.keys)
});
TRL.racerName = () => TRL.state.racerName || TRL.state.anonName;
TRL.load = () => {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { s = null; }
  const base = TRL.newSave();
  if (!s || typeof s !== 'object') { base.anonName = 'Anonymous' + Math.floor(Math.random() * 1001); return base; }
  const out = Object.assign(base, s);
  out.settings = Object.assign(TRL.newSave().settings, s.settings || {});
  // Saves from before the Dominus got its name used the id 'sovereign'
  const ren = id => id === 'sovereign' ? 'dominus' : id;
  if (Array.isArray(out.owned)) out.owned = out.owned.map(ren);
  out.active = ren(out.active);
  if (s.custom && s.custom.sovereign) { s.custom.dominus = s.custom.sovereign; delete s.custom.sovereign; }
  out.custom = s.custom || {};
  out.codes = Array.isArray(s.codes) ? s.codes : [];
  out.parts = Array.isArray(s.parts) ? s.parts : [];
  out.upgrades = (s.upgrades && typeof s.upgrades === 'object') ? s.upgrades : {};
  out.tickets = Math.max(0, Math.floor(s.tickets || 0));
  out.carParts = (s.carParts && typeof s.carParts === 'object') ? s.carParts : {};
  out.carRaces = (s.carRaces && typeof s.carRaces === 'object') ? s.carRaces : {}; // races per car, for "most driven"
  out.cases = Math.max(0, Math.floor(s.cases || 0));
  out.cases2 = Math.max(0, Math.floor(s.cases2 || 0));
  out.snowflakes = Math.max(0, Math.floor(s.snowflakes || 0));
  out.xmasBoosts = Math.max(0, Math.floor(s.xmasBoosts || 0));
  out.tutFlakeAt = +s.tutFlakeAt || 0;
  out.convTop = (s.convTop && typeof s.convTop === 'object') ? s.convTop : {};
  out.xmasLogin = Array.isArray(s.xmasLogin) ? s.xmasLogin : [];
  out.owned.forEach(id => { if (!out.custom[id]) out.custom[id] = TRL.defaultCustom(); });
  if (!out.owned.includes(out.active)) out.active = out.owned[0];
  if (!out.anonName) out.anonName = 'Anonymous' + Math.floor(Math.random() * 1001);
  out.records = Object.assign({ topKph: 0, laps: {} }, s.records || {});
  if (!out.records.laps) out.records.laps = {};
  return out;
};
TRL.save = () => {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(TRL.state)); } catch (e) { /* storage unavailable */ }
};
TRL.state = TRL.load();

// Current hotkeys from Settings. Arrow keys always drive too.
TRL.keys = () => {
  const st = TRL.state.settings, lefty = st.keyMove === 'ijkl';
  return {
    up: lefty ? 'KeyI' : 'KeyW', down: lefty ? 'KeyK' : 'KeyS', left: lefty ? 'KeyJ' : 'KeyA', right: lefty ? 'KeyL' : 'KeyD',
    nitro: st.keyBoost === 'shift' ? ['ShiftLeft', 'ShiftRight'] : ['Space'],
    drift: st.keyBoost === 'shift' ? ['Space'] : ['ShiftLeft', 'ShiftRight'],
    flyUp: st.keyFly === 'eq' ? 'KeyE' : 'KeyQ', flyDown: st.keyFly === 'eq' ? 'KeyQ' : 'KeyE',
    reset: 'Key' + (st.keyReset || 'R'),
  };
};
// Short labels for showing keys on screen
TRL.keyName = code => ({ Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift' })[code] || code.replace('Key', '');

TRL.fmtCash = n => {
  // Short form: $1.5K style up to millions, then billions and trillions ($1000M shows as $1B)
  const short = (v, unit) => '$' + String(+v.toFixed(v >= 10 ? 1 : 2)) + unit;
  if (n >= 1e12 || +(n / 1e9).toFixed(1) >= 1000) return short(n / 1e12, 'T');
  if (n >= 1e9 || +(n / 1e6).toFixed(1) >= 1000) return short(n / 1e9, 'B');
  if (n >= 1e6) return '$' + String(+(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)) + 'M';
  if (n >= 1e4) return '$' + Math.round(n / 1000) + 'K';
  return '$' + Math.round(n).toLocaleString('en-US');
};
TRL.fmtCashFull = n => '$' + Math.round(n).toLocaleString('en-US');
TRL.fmtTime = t => {
  if (!isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
};
// Menu colour themes (Settings, Theme): main colour, light and dark shades
TRL.THEMES = {
  gold: ['Gold', '#e8b64a', '#ffd98a', '#9a6a1c'], red: ['Red', '#ff4b4b', '#ff9e9e', '#8a1c1c'], blue: ['Blue', '#4a9dff', '#a8d2ff', '#1c4a8a'],
  pink: ['Pink', '#ff6fb5', '#ffb6da', '#8a2a5a'], green: ['Green', '#39d07a', '#9ff0be', '#1c6a3a'], silver: ['Silver', '#c4cad4', '#eef1f5', '#6a707a'],
  white: ['White', '#f2f2f2', '#ffffff', '#9a9a9a'],
};
TRL.applyTheme = () => {
  const t = TRL.THEMES[TRL.state.settings.theme] || TRL.THEMES.gold, r = document.documentElement.style;
  const rgb = [1, 3, 5].map(i => parseInt(t[1].slice(i, i + 2), 16)).join(', ');
  r.setProperty('--gold', t[1]); r.setProperty('--gold-hi', t[2]); r.setProperty('--gold-lo', t[3]); r.setProperty('--gold-rgb', rgb);
};
TRL.fmtSpeed = kph => TRL.state.settings.units === 'mph' ? Math.round(kph * 0.621371) : Math.round(kph);
TRL.speedUnit = () => TRL.state.settings.units === 'mph' ? 'MPH' : 'KPH';
