/* Knockout Legends — game content data.
   Add new bags/bosses/skins/gloves here; the rest of the game reads from these lists. */

const SUPER_UNLOCK_STRENGTH = 500000;
const SECRET_UNLOCK_STRENGTH = 100000000;

const BAGS = [
  { id: 'red',    name: 'Red Bag',    emoji: '🔴', strength: 25,   cost: 0,     color: '#e5534b' },
  { id: 'blue',   name: 'Blue Bag',   emoji: '🔵', strength: 50,   cost: 300,   color: '#3d8bfd' },
  { id: 'yellow', name: 'Yellow Bag', emoji: '🟡', strength: 75,   cost: 800,   color: '#f4c430' },
  { id: 'green',  name: 'Green Bag',  emoji: '🟢', strength: 100,  cost: 1000,  color: '#3fb950' },
  { id: 'black',  name: 'Black Bag',  emoji: '⚫', strength: 200,  cost: 2000,  color: '#3a3a3a' },
  { id: 'gold',   name: 'Gold Bag',   emoji: '🥇', strength: 1000, cost: 10000, color: '#ffd700', special: true },
  { id: 'super-bag',   name: 'Super Bag',  emoji: '⭐', strength: 5000,  cost: 50000,   color: '#ffd700', superItem: true },
  { id: 'secret-bag',  name: 'Secret Bag', emoji: '🌀', strength: 50000, cost: 500000,  color: '#141414', secretItem: true },
  { id: 'austin-bag',  name: 'AUSTIN Bag', emoji: '⚡', strength: 10000000, cost: 0, color: '#f5f5f5', armour: true, earnedFrom: 'austin' },
];

const MULTIPLIERS = [
  { id: 'x2', name: '2× Multiplier', emoji: '2️⃣', multiplier: 2, cost: 2000 },
  { id: 'x3', name: '3× Multiplier', emoji: '3️⃣', multiplier: 3, cost: 3000 },
  { id: 'x5', name: '5× Multiplier', emoji: '5️⃣', multiplier: 5, cost: 5000 },
];

const BOSSES = [
  { id: 'noob',    name: 'Noob',    recommended: 100,    reward: 100,   emoji: '😐', color: '#9aa0a6', accent: '#c7c9cc', tier: 1 },
  { id: 'amateur', name: 'Amateur', recommended: 500,    reward: 200,   emoji: '🙂', color: '#3d8bfd', accent: '#8ec1ff', tier: 2 },
  { id: 'pro',     name: 'Pro',     recommended: 2000,   reward: 300,   emoji: '😤', color: '#8a4dff', accent: '#c9a6ff', tier: 3 },
  { id: 'master',  name: 'Master',  recommended: 10000,  reward: 500,   emoji: '😈', color: '#1c1c22', accent: '#ffd700', tier: 4 },
  { id: 'legend',  name: 'Legend',  recommended: 50000,  reward: 1000,  emoji: '🔥', color: '#ff5722', accent: '#ffb066', tier: 5 },
  { id: 'god',     name: 'God',     recommended: 250000, reward: 5000,  emoji: '👑', color: '#ffffff', accent: '#ffd700', tier: 6 },
];

const SUPER_BOSSES = [
  { id: 'super-noob',    name: 'Super Noob',    recommended: 500000,    reward: 10000,  emoji: '😐', color: '#ffd700', accent: '#fff3b0', tier: 7,  super: true },
  { id: 'super-amateur', name: 'Super Amateur', recommended: 750000,    reward: 25000,  emoji: '🙂', color: '#ffd700', accent: '#fff3b0', tier: 8,  super: true },
  { id: 'super-pro',     name: 'Super Pro',     recommended: 1000000,   reward: 50000,  emoji: '😤', color: '#ffd700', accent: '#fff3b0', tier: 9,  super: true },
  { id: 'super-master',  name: 'Super Master',  recommended: 5000000,   reward: 75000,  emoji: '😈', color: '#ffd700', accent: '#fff3b0', tier: 10, super: true },
  { id: 'super-legend',  name: 'Super Legend',  recommended: 10000000,  reward: 100000, emoji: '🔥', color: '#ffd700', accent: '#fff3b0', tier: 11, super: true },
  { id: 'super-god',     name: 'Super God',     recommended: 50000000,  reward: 500000, emoji: '👑', color: '#ffd700', accent: '#fff3b0', tier: 12, super: true },
];

const SECRET_BOSSES = [
  { id: 'secret-nemesis', name: 'Secret Nemesis', recommended: 100000000,  reward: 1000000,  emoji: '💀', color: '#141414', accent: '#ffffff', tier: 13, secret: true },
  { id: 'admin',          name: 'Admin',          recommended: 250000000,  reward: 2500000,  emoji: '🛡️', color: '#141414', accent: '#ffffff', tier: 14, secret: true },
  { id: 'austin',         name: 'AUSTIN',         recommended: 1000000000, reward: 10000000, emoji: '⚡', color: '#141414', accent: '#ffffff', tier: 15, secret: true, grantsSkin: 'austin-armour', grantsBag: 'austin-bag', grantsGloves: 'austin-gloves' },
];

const SHORTS = [
  { id: 'red',    name: 'Red Shorts',    emoji: '🔴', price: 0,  color: '#e5534b', default: true },
  { id: 'blue',   name: 'Blue Shorts',   emoji: '🔵', price: 25, color: '#3d8bfd' },
  { id: 'yellow', name: 'Yellow Shorts', emoji: '🟡', price: 25, color: '#f4c430' },
  { id: 'green',  name: 'Green Shorts',  emoji: '🟢', price: 25, color: '#3fb950' },
  { id: 'purple', name: 'Purple Shorts', emoji: '🟣', price: 25, color: '#8a4dff' },
  { id: 'orange', name: 'Orange Shorts', emoji: '🟠', price: 25, color: '#ff8a3d' },
  { id: 'black',  name: 'Black Shorts',  emoji: '⚫', price: 25, color: '#2b2b2b' },
  { id: 'white',  name: 'White Shorts',  emoji: '⚪', price: 25, color: '#f2f2f2' },
  { id: 'pink',   name: 'Pink Shorts',   emoji: '🩷', price: 25, color: '#ff6fb1' },
];

const SKINS = [
  { id: 'default', name: 'Default',     emoji: '⬜', price: 0,    bonus: 0,   color: '#d9a066', default: true },
  { id: 'red',     name: 'Red Skin',    emoji: '🔴', price: 100,  bonus: 50,  color: '#e5534b' },
  { id: 'blue',    name: 'Blue Skin',   emoji: '🔵', price: 100,  bonus: 50,  color: '#3d8bfd' },
  { id: 'yellow',  name: 'Yellow Skin', emoji: '🟡', price: 100,  bonus: 50,  color: '#f4c430' },
  { id: 'green',   name: 'Green Skin',  emoji: '🟢', price: 100,  bonus: 50,  color: '#3fb950' },
  { id: 'orange',  name: 'Orange Skin', emoji: '🟠', price: 100,  bonus: 50,  color: '#ff8a3d' },
  { id: 'pink',    name: 'Pink Skin',   emoji: '🩷', price: 100,  bonus: 50,  color: '#ff6fb1' },
  { id: 'black',   name: 'Black Skin',  emoji: '⚫', price: 100,  bonus: 50,  color: '#2b2b2b' },
  { id: 'white',   name: 'White Skin',  emoji: '⚪', price: 100,  bonus: 50,  color: '#f2f2f2' },
  { id: 'rainbow', name: 'Rainbow Skin', emoji: '🌈', price: 2000, bonus: 200, rainbow: true, special: true },
  { id: 'super-skin',  name: 'Super Skin',  emoji: '⭐', price: 150000,  bonus: 15000,  color: '#ffd700', superItem: true },
  { id: 'secret-skin', name: 'Secret Skin', emoji: '🌀', price: 1500000, bonus: 150000, color: '#141414', secretItem: true },
  { id: 'austin-armour', name: 'AUSTIN Armour', emoji: '⚡', price: 0, bonus: 1000000, color: '#f5f5f5', armour: true, earnedFrom: 'austin' },
];

const CODES = {
  AUSTIN: { strength: 100000 },
  '0308': { coins: 50000 },
};

const GLOVES = [
  { id: 'white',   name: 'Default Gloves', emoji: '⬜', price: 0,    bonus: 0,   color: '#f2f2f2', default: true },
  { id: 'blue',    name: 'Blue Gloves',    emoji: '🔵', price: 50,   bonus: 25,  color: '#3d8bfd' },
  { id: 'red',     name: 'Red Gloves',     emoji: '🔴', price: 50,   bonus: 25,  color: '#e5534b' },
  { id: 'yellow',  name: 'Yellow Gloves',  emoji: '🟡', price: 50,   bonus: 25,  color: '#f4c430' },
  { id: 'green',   name: 'Green Gloves',   emoji: '🟢', price: 50,   bonus: 25,  color: '#3fb950' },
  { id: 'pink',    name: 'Pink Gloves',    emoji: '🩷', price: 50,   bonus: 25,  color: '#ff6fb1' },
  { id: 'rainbow', name: 'Rainbow Gloves', emoji: '🌈', price: 1000, bonus: 100, rainbow: true, special: true },
  { id: 'super-gloves',  name: 'Super Gloves',  emoji: '⭐', price: 100000,  bonus: 10000,  color: '#ffd700', superItem: true },
  { id: 'secret-gloves', name: 'Secret Gloves', emoji: '🌀', price: 1000000, bonus: 100000, color: '#141414', secretItem: true },
  { id: 'austin-gloves', name: 'AUSTIN Gloves', emoji: '⚡', price: 0, bonus: 1000000, color: '#f5f5f5', armour: true, earnedFrom: 'austin' },
];
