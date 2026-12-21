import { loadJSON, saveJSON } from './save.js';
import { audio } from '../engine/audio.js';

export const SHOP_ITEMS = [
  { id: 'trail_default', category: 'trail', name: 'Standard Issue', price: 0, color: '#34e2ff' },
  { id: 'trail_ember', category: 'trail', name: 'Ember Trail', price: 120, color: '#ff8a3d' },
  { id: 'trail_toxic', category: 'trail', name: 'Toxic Trail', price: 120, color: '#7cff3a' },
  { id: 'trail_royal', category: 'trail', name: 'Royal Trail', price: 200, color: '#a24dff' },
  { id: 'trail_gold', category: 'trail', name: 'Gilded Trail', price: 400, color: '#ffd54a' },
  { id: 'trail_rainbow', category: 'trail', name: 'Rainbow Trail', price: 650, color: 'rainbow' },

  { id: 'victory_none', category: 'victory', name: 'No Effect', price: 0, color: '#7a92a3' },
  { id: 'victory_confetti', category: 'victory', name: 'Confetti Blast', price: 150, color: '#ff3860' },
  { id: 'victory_fireworks', category: 'victory', name: 'Fireworks', price: 300, color: '#ffd54a' },
  { id: 'victory_ducks', category: 'victory', name: 'Rubber Duck Storm', price: 350, color: '#ffe66d' },
  { id: 'victory_disco', category: 'victory', name: 'Disco Mode', price: 500, color: '#c34dff' },

  { id: 'boost_none', category: 'boost', name: 'No Boost', price: 0, desc: 'Default move speed.' },
  { id: 'boost_small', category: 'boost', name: 'Light Boots (+8%)', price: 250, desc: 'Optional — never required to escape.', mul: 1.08 },
  { id: 'boost_big', category: 'boost', name: 'Turbo Boots (+16%)', price: 600, desc: 'Optional — never required to escape.', mul: 1.16 },
  { id: 'boost_god', category: 'boost', name: 'God Speed', price: 10000, desc: 'Optional — insanely, absurdly fast. Blink and the level is behind you.', mul: 3, color: '#ffd54a' },
  { id: 'boost_owner', category: 'boost', name: 'Owner Speed', price: 500000, desc: 'Optional — cross the entire lab in about a second.', mul: 60, color: '#ff3860' },

  { id: 'inv_none', category: 'invincibility', name: 'Vulnerable', price: 0, desc: 'Hazards can kill you normally.', color: '#7a92a3' },
  { id: 'inv_god', category: 'invincibility', name: 'Invincibility', price: 50000, desc: 'Optional — hazards can never kill you. You still have to reach the exit!', color: '#fff5cc' },

  { id: 'fly_none', category: 'fly', name: 'No Flight', price: 0, desc: 'Normal jumping only.', color: '#7a92a3' },
  { id: 'fly_on', category: 'fly', name: 'Flight', price: 20000, desc: 'Optional — hold E to fly up, Q to fly down.', color: '#34e2ff' },

  { id: 'emote_wiggle', category: 'emote', name: 'Wiggle Dance', price: 0, desc: 'The classic. Two arms, maximum enthusiasm.', color: '#34e2ff' },
  { id: 'emote_spin', category: 'emote', name: 'Victory Spin', price: 150, desc: 'A dramatic anime-hero spin.', color: '#a24dff' },
  { id: 'emote_wave', category: 'emote', name: 'Friendly Wave', price: 150, desc: 'A cheerful hello to nobody in particular.', color: '#7cff3a' },
];

// Tabs shown in the cosmetics shop, in display order.
export const SHOP_CATEGORIES = [
  { id: 'trail', label: 'Trails', icon: '💫' },
  { id: 'emote', label: 'Emotes', icon: '💃' },
  { id: 'victory', label: 'Victory FX', icon: '🎉' },
  { id: 'boost', label: 'Speed', icon: '⚡' },
  { id: 'invincibility', label: 'Invincibility', icon: '🛡️' },
  { id: 'fly', label: 'Flight', icon: '🕊️' },
];

const DEFAULT_STATE = {
  owned: ['trail_default', 'victory_none', 'boost_none', 'inv_none', 'fly_none', 'emote_wiggle'],
  equipped: {
    trail: 'trail_default', victory: 'victory_none', boost: 'boost_none',
    invincibility: 'inv_none', fly: 'fly_none', emote: 'emote_wiggle',
  },
};

export class CosmeticsStore {
  constructor() {
    const loaded = loadJSON('cosmetics', null);
    this.state = loaded && loaded.owned && loaded.equipped ? loaded : structuredCloneSafe(DEFAULT_STATE);
    for (const id of DEFAULT_STATE.owned) if (!this.state.owned.includes(id)) this.state.owned.push(id);
  }
  _save() { saveJSON('cosmetics', this.state); }
  isOwned(id) { return this.state.owned.includes(id); }
  isEquipped(item) { return this.state.equipped[item.category] === item.id; }
  buy(item, bank) {
    if (this.isOwned(item.id)) return { ok: false, reason: 'owned' };
    if (!bank.spend(item.price)) return { ok: false, reason: 'insufficient' };
    this.state.owned.push(item.id);
    this._save();
    audio.purchase();
    return { ok: true };
  }
  equip(item) {
    if (!this.isOwned(item.id)) return false;
    this.state.equipped[item.category] = item.id;
    this._save();
    audio.button();
    return true;
  }
  // Unlock and immediately equip an item for free — used by redeem codes rather
  // than the normal spend-coins shop flow.
  grantAndEquip(itemId) {
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) return null;
    if (!this.state.owned.includes(itemId)) this.state.owned.push(itemId);
    this.state.equipped[item.category] = itemId;
    this._save();
    return item;
  }
  equippedItem(category) {
    const id = this.state.equipped[category];
    return SHOP_ITEMS.find((i) => i.id === id) || SHOP_ITEMS.find((i) => i.category === category);
  }
  speedMultiplier() {
    const b = this.equippedItem('boost');
    return b && b.mul ? b.mul : 1;
  }
  trailColor() {
    const t = this.equippedItem('trail');
    return t ? t.color : '#34e2ff';
  }
  victoryEffect() {
    const v = this.equippedItem('victory');
    return v ? v.id : 'victory_none';
  }
  isInvincible() {
    const i = this.equippedItem('invincibility');
    return !!i && i.id === 'inv_god';
  }
  canFly() {
    const f = this.equippedItem('fly');
    return !!f && f.id === 'fly_on';
  }
  emoteId() {
    const e = this.equippedItem('emote');
    return e ? e.id : 'emote_wiggle';
  }
}

function structuredCloneSafe(obj) { return JSON.parse(JSON.stringify(obj)); }
