// Static game data: products, decorations, themes, exteriors and progression formulas.
window.BGS = window.BGS || {};

(function () {
  'use strict';

  // Exact product list from the design spec. eps = earnings per second.
  BGS.PRODUCTS = [
    { id: 'gv_ctrl',  name: 'GameVerse Controller', year: 1999, price: 50,      eps: 2,      cat: 'accessory' },
    { id: 'gv_1',     name: 'GameVerse 1',          year: 2001, price: 150,     eps: 5, cat: 'console' },
    { id: 'gv_2',     name: 'GameVerse 2',          year: 2005, price: 350,     eps: 10, cat: 'console' },
    { id: 'gv_3',     name: 'GameVerse 3',          year: 2011, price: 750,     eps: 20, cat: 'console' },
    { id: 'gv_lite',  name: 'GameVerse Lite',       year: 2012, price: 1000,    eps: 30, cat: 'console' },
    { id: 'gv_go',    name: 'GameVerse Go',         year: 2014, price: 1500,    eps: 45, cat: 'console' },
    { id: 'gv_4',     name: 'GameVerse 4',          year: 2019, price: 3000,    eps: 80, cat: 'console' },
    { id: 'gv_5',     name: 'GameVerse 5',          year: 2022, price: 6000,    eps: 150, cat: 'console' },
    { id: 'gv_6',     name: 'GameVerse 6',          year: 2027, price: 12000,   eps: 300, cat: 'console' },
    { id: 'gv_7',     name: 'GameVerse 7',          year: 2031, price: 25000,   eps: 650, cat: 'console' },
    { id: 'gv_8',     name: 'GameVerse 8',          year: 2038, price: 50000,   eps: 1400, cat: 'console' },
    { id: 'gv_9',     name: 'GameVerse 9',          year: 2048, price: 100000,  eps: 3000, cat: 'console' },
    { id: 'gv_10',    name: 'GameVerse 10',         year: 2052, price: 200000,  eps: 6500, cat: 'console' },
    { id: 'gv_x',     name: 'GameVerse X',          year: 2057, price: 400000,  eps: 14000, cat: 'console' },
    { id: 'gv_z',     name: 'GameVerse Z',          year: 2066, price: 850000,  eps: 30000, cat: 'console' },
    { id: 'gv_y',     name: 'GameVerse Y',          year: 2069, price: 1800000, eps: 65000, cat: 'console' },
    { id: 'gv_final', name: 'GameVerse Final',      year: 2074, price: 5000000, eps: 200000, cat: 'console' },

    { id: 'gv_pulse', name: 'GameVerse Pulse',      year: 2016, price: 30,      eps: 1,      cat: 'accessory' },

    { id: 'gv_p1',    name: 'GameVerse Project 1',  year: 2008, price: 90,      eps: 3,      cat: 'phone' },
    { id: 'gv_p2',    name: 'GameVerse Project 2',  year: 2013, price: 250,     eps: 8,      cat: 'phone' },
    { id: 'gv_p3',    name: 'GameVerse Project 3',  year: 2018, price: 600,     eps: 18,     cat: 'phone' },
    { id: 'gv_p4',    name: 'GameVerse Project 4',  year: 2024, price: 1500,    eps: 45,     cat: 'phone' },
    { id: 'gv_p5',    name: 'GameVerse Project 5',  year: 2030, price: 4000,    eps: 120,    cat: 'phone' },

    { id: 'gv_ta',    name: 'GameVerse TechPlayte A', year: 2010, price: 150,   eps: 5,      cat: 'tablet' },
    { id: 'gv_tb',    name: 'GameVerse TechPlayte B', year: 2015, price: 400,   eps: 12,     cat: 'tablet' },
    { id: 'gv_tc',    name: 'GameVerse TechPlayte C', year: 2020, price: 900,   eps: 27,     cat: 'tablet' },
    { id: 'gv_tq',    name: 'GameVerse TechPlayte Q', year: 2025, price: 2000,  eps: 60,     cat: 'tablet' },
    { id: 'gv_te',    name: 'GameVerse TechPlayte E', year: 2033, price: 5000,  eps: 150,    cat: 'tablet' },
    { id: 'gv_tt',    name: 'GameVerse TechPlayte T', year: 2041, price: 12000, eps: 360,    cat: 'tablet' },
    { id: 'gv_tr',    name: 'GameVerse TechPlayte R', year: 2050, price: 30000, eps: 900,    cat: 'tablet' }
  ];

  // Shop tabs for products.
  BGS.CATEGORIES = [
    { id: 'console',   name: 'Consoles' },
    { id: 'accessory', name: 'Accessories' },
    { id: 'tablet',    name: 'iPads' },
    { id: 'phone',     name: 'Phones' }
  ];

  // Permanent income multipliers. Only the strongest one owned applies.
  BGS.BOOSTS = [
    { id: 'b_x3',  name: '×3 Cash',  mult: 3,  price: 5000000 },
    { id: 'b_x5',  name: '×5 Cash',  mult: 5,  price: 50000000 },
    { id: 'b_x10', name: '×10 Cash', mult: 10, price: 500000000 }
  ];

  BGS.UPGRADE_COST_MULT = 3;   // upgrade price = 3x product price
  BGS.UPGRADE_EARN_MULT = 3;   // upgraded product earns 3x

  // Cosmetic decorations. They never affect earnings.
  BGS.DECOR = [
    { id: 'd_plant',    name: 'Potted Plant',            price: 100,      level: 1 },
    { id: 'd_bench',    name: 'Waiting Bench',           price: 400,      level: 3 },
    { id: 'd_lamp',     name: 'Floor Lamp',              price: 800,      level: 5 },
    { id: 'd_beanbag',  name: 'Bean Bag Chair',          price: 1500,     level: 8 },
    { id: 'd_rug',      name: 'Gamer Rug',               price: 2500,     level: 10 },
    { id: 'd_arcade',   name: 'Arcade Cabinet',          price: 6000,     level: 14 },
    { id: 'd_statue',   name: 'Giant Controller Statue', price: 50000,    level: 25 },
    { id: 'd_fountain', name: 'Neon Fountain',           price: 250000,   level: 40 },
    { id: 'd_trophy',   name: 'Golden Trophy',           price: 2000000,  level: 60 },
    { id: 'd_holo',     name: 'Hologram Globe',          price: 20000000, level: 80 },
    { id: 'd_couch',    name: 'Couch',                   price: 500,      level: 1,  size: [2, 1] },
    // Carpets lie on the floor: other items can stand on top of them.
    { id: 'd_carpet1',  name: 'Carpet (4×5)',            price: 1000,     level: 1,  size: [4, 5],   floor: true, color: '#c8323c' },
    { id: 'd_carpet2',  name: 'Big Carpet (6×7)',        price: 3000,     level: 5,  size: [6, 7],   floor: true, color: '#2f6fe0' },
    { id: 'd_carpet3',  name: 'Large Carpet (10×10)',    price: 10000,    level: 13, size: [10, 10], floor: true, color: '#2e9e55' },
    { id: 'd_carpet4',  name: 'Gigantic Carpet (17×17)', price: 50000,    level: 27, size: [17, 17], floor: true, color: '#7b3fd1' },
    // Each placed sign shows its own text, typed by the player.
    { id: 'd_sign',     name: 'Custom Sign',             price: 250,      level: 1,  sign: true },
    { id: 'd_popcorn',  name: 'Popcorn Stall',           price: 2000,     level: 1,  size: [2, 1] },
    { id: 'd_icecream', name: 'Ice Cream Stall',         price: 2500,     level: 1,  size: [2, 1] },
    { id: 'd_pizza',    name: 'Pizza Stall',             price: 3000,     level: 1,  size: [2, 1] },
    { id: 'd_washroom', name: 'Washrooms',               price: 5000,     level: 1,  size: [2, 2] },
    { id: 'd_playhouse', name: 'Kids Playground',        price: 8000,     level: 9,  size: [8, 8], play: true },
    { id: 'd_gokart',   name: 'Go-Kart Race Track',      price: 25000,    level: 28, size: [19, 12] }
  ];

  // Store themes (unlock by store level). Each styles the inside and, via ext,
  // the outside of the building.
  BGS.THEMES = [
    { id: 'classic', name: 'Classic Retail', level: 1,  floorA: '#dcd6c8', floorB: '#cfc7b5', line: '#b9b09c', wall: '#f3f0e9', accent: '#2f6fe0', posterBg: '#2f6fe0',
      ext: { wall: '#a4513c', trim: '#f2ede4', roof: '#3a3f47', brick: true } },
    { id: 'arcade',  name: 'Neon Arcade',    level: 5,  floorA: '#1b1633', floorB: '#251d47', line: '#ff3fd0', wall: '#2a2150', accent: '#00e5ff', posterBg: '#ff3fd0', glowLine: true,
      ext: { wall: '#2a2150', trim: '#ff3fd0', roof: '#140f2e', neon: true } },
    { id: 'retro',   name: 'Retro 80s',      level: 10, floorA: '#f4f1ea', floorB: '#d8333f', line: '#a8222c', wall: '#ffd9a0', accent: '#d8333f', posterBg: '#ff8c1a',
      ext: { wall: '#ffd9a0', trim: '#d8333f', roof: '#a8222c' } },
    { id: 'wood',    name: 'Cozy Wood',      level: 18, floorA: '#a8784e', floorB: '#946640', line: '#7a5233', wall: '#efe2cc', accent: '#3c7a4a', posterBg: '#3c7a4a', wood: true,
      ext: { wall: '#8a5a36', trim: '#efe2cc', roof: '#3c5a3a', wood: true } },
    { id: 'cyber',   name: 'Cyber Grid',     level: 30, floorA: '#0b1418', floorB: '#0e1b20', line: '#22f5a0', wall: '#13242b', accent: '#22f5a0', posterBg: '#0d6b52', glowLine: true,
      ext: { wall: '#13242b', trim: '#22f5a0', roof: '#0b1418', neon: true } },
    { id: 'luxury',  name: 'Gold Luxury',    level: 50, floorA: '#f6f3ee', floorB: '#e9e3d8', line: '#c9a227', wall: '#1d1b22', accent: '#d4af37', posterBg: '#8a6d1a', marble: true,
      ext: { wall: '#1d1b22', trim: '#d4af37', roof: '#0f0e12', metal: true } },
    { id: 'galaxy',  name: 'Galaxy',         level: 75, floorA: '#0d0a24', floorB: '#140f36', line: '#7b5cff', wall: '#100c2c', accent: '#b18cff', posterBg: '#4b2fd1', stars: true, glowLine: true,
      ext: { wall: '#100c2c', trim: '#b18cff', roof: '#07051a', neon: true } },
    { id: 'pixel',   name: 'Pixel Paradise', level: 95, floorA: '#5fd35f', floorB: '#4cbc4c', line: '#2f8f2f', wall: '#7fd3ff', accent: '#ffd23f', posterBg: '#ff5e5e',
      ext: { wall: '#7fd3ff', trim: '#ffd23f', roof: '#4cbc4c' } }
  ];

  // Shop codes: each can be redeemed once per save.
  BGS.CODES = {
    AUSTIN: { money: 2000000000 }
  };

  BGS.SIGN_MAX_CHARS = 70;    // longest text a custom sign can show
  BGS.POSTER_COST = 20;       // price to hang a painting in one poster frame

  BGS.SIGN_COLORS = ['#ffcc33', '#35e7ff', '#ff3fd0', '#5dff7a', '#ff5a36', '#ffffff'];

  // ---- Progression -------------------------------------------------------
  BGS.MAX_LEVEL = 100;
  BGS.TILE = 1.6;             // world units per placement tile
  BGS.FLOOR_H = 4.2;          // height of one storey
  BGS.START_MONEY = 500;

  function niceRound(n) {
    if (n < 100) return Math.round(n);
    const p = Math.pow(10, Math.floor(Math.log10(n)) - 1);
    return Math.round(n / p) * p;
  }

  // Cost to upgrade from `level` to `level + 1`.
  BGS.levelCost = function (level) {
    return niceRound(300 * Math.pow(1.15, level - 1));
  };

  // Every store level enlarges the building by one tile row, alternating width/depth.
  BGS.storeDims = function (level) {
    const e = level - 1;
    return { w: 5 + Math.ceil(e / 2), d: 4 + Math.floor(e / 2) };
  };


  BGS.productById = {};
  BGS.PRODUCTS.forEach(function (p, i) { p.index = i; BGS.productById[p.id] = p; });
  BGS.decorById = {};
  BGS.DECOR.forEach(function (d, i) { d.index = i; BGS.decorById[d.id] = d; });
  BGS.boostById = {};
  BGS.BOOSTS.forEach(function (b) { BGS.boostById[b.id] = b; });
  BGS.itemDef = function (kind, id) {
    return kind === 'p' ? BGS.productById[id] : BGS.decorById[id];
  };

  // Tiles an item covers, after rotation (r = quarter turns).
  BGS.footprint = function (def, r) {
    const sz = def.size || [1, 1];
    return r % 2 ? { w: sz[1], d: sz[0] } : { w: sz[0], d: sz[1] };
  };

  // ---- Formatting --------------------------------------------------------
  const SUFFIX = [[1e15, 'Q'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M']];
  BGS.fmt = function (n) {
    n = Math.floor(n);
    for (let i = 0; i < SUFFIX.length; i++) {
      if (n >= SUFFIX[i][0]) {
        const v = n / SUFFIX[i][0];
        return '$' + (v >= 100 ? v.toFixed(1) : v.toFixed(2)) + SUFFIX[i][1];
      }
    }
    return '$' + n.toLocaleString('en-US');
  };
})();
