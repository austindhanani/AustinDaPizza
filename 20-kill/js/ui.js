// Menus and screens: main menu, pre-match, shop, health, gun upgrades, settings, stats,
// how to play, pause and results. Every purchase goes through Save.
import { WEAPONS, AVATARS, SKINS, EARNED_SKINS, KILL_EFFECTS, VICTORY_ANIMS, HEALTH_TIERS, DIFFICULTIES, GRAPHICS_LEVELS, CROSSHAIR_SHAPES, CROSSHAIR_COLORS, CROSSHAIR_SIZES, UPGRADE_PRICES, UPGRADE_LEVELS, upgradeCategories, applyUpgrades, MATCH_TIME, KILL_TARGET, COINS_PER_KILL, RANKS, RANKED_BONUS, rankBadge, LEADERBOARDS, LEADERBOARD_OWNER, AUTO_SHOOT_DELAYS } from './data.js';
import { Save, ALL_DISCOUNT, KILLS_PER_LEVEL } from './save.js';
import { play } from './audio.js';
import { crosshairSVG } from './hud.js';
import { badgeImg, rankName, showPromotion } from './rankfx.js';
import { isTouch, detectedTouch, autoShootAllowed, BASIC_DEVICES, ADVANCED_DEVICES } from './controls.js';
import { CLANS, clanLogo } from './clans.js';
import { isXmas, xmasLeft } from './event.js';
import { ACCESSORIES } from './data.js';

// Shop thumbnails for Christmas merch
const hatSvg = c => `<svg viewBox="0 0 64 64"><path d="M14 46 C18 26 30 12 44 14 C52 15 56 22 52 30 C48 24 42 24 40 30 L48 46 Z" fill="${c}"/><circle cx="52" cy="32" r="6" fill="#fff"/><rect x="9" y="44" width="44" height="11" rx="5.5" fill="#fff"/></svg>`;
const ACC_ICONS = {
  hat_red: hatSvg('#d4141f'), hat_green: hatSvg('#169c45'), hat_pink: hatSvg('#ff6fb5'),
  reindeer: `<svg viewBox="0 0 64 64"><path d="M12 44 C12 26 52 26 52 44" fill="none" stroke="#7a1a1f" stroke-width="5" stroke-linecap="round"/><g fill="none" stroke="#7a4b26" stroke-width="4.5" stroke-linecap="round"><path d="M20 32 L12 8"/><path d="M16 20 L6 16"/><path d="M14 14 L20 6"/><path d="M44 32 L52 8"/><path d="M48 20 L58 16"/><path d="M50 14 L44 6"/></g><circle cx="10" cy="46" r="4" fill="#ffc83d"/><circle cx="54" cy="46" r="4" fill="#ffc83d"/><circle cx="34" cy="29" r="3" fill="#e3172f"/><circle cx="39" cy="30" r="3" fill="#e3172f"/></svg>`,
  canepack: `<svg viewBox="0 0 64 64"><defs><pattern id="cnp" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#fff"/><rect width="4" height="8" fill="#e3172f"/></pattern></defs><g fill="none" stroke="url(#cnp)" stroke-width="7" stroke-linecap="round"><path d="M14 58 L42 14 C46 6 58 10 54 20"/><path d="M50 58 L22 14 C18 6 6 10 10 20"/></g></svg>`,
  caneshades: `<svg viewBox="0 0 64 64"><defs><pattern id="cns" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#fff"/><rect width="3" height="6" fill="#e3172f"/></pattern></defs><rect x="4" y="22" width="25" height="19" rx="6" fill="url(#cns)"/><rect x="35" y="22" width="25" height="19" rx="6" fill="url(#cns)"/><rect x="8" y="26" width="17" height="11" rx="4" fill="#0b0d14"/><rect x="39" y="26" width="17" height="11" rx="4" fill="#0b0d14"/><rect x="27" y="27" width="10" height="4" fill="#e3172f"/></svg>`,
  santasuit: `<svg viewBox="0 0 64 64"><path d="M20 22 L44 22 L50 50 L14 50 Z" fill="#d4141f"/><rect x="28" y="22" width="8" height="28" fill="#fff"/><rect x="15" y="34" width="34" height="6" fill="#111"/><rect x="28" y="33" width="8" height="8" fill="#ffc83d"/><rect x="12" y="48" width="40" height="6" rx="3" fill="#fff"/><path d="M22 18 C24 6 38 4 44 10 L40 18 Z" fill="#d4141f"/><rect x="20" y="16" width="24" height="6" rx="3" fill="#fff"/><circle cx="45" cy="10" r="4" fill="#fff"/><rect x="16" y="54" width="12" height="7" rx="2" fill="#111"/><rect x="36" y="54" width="12" height="7" rx="2" fill="#111"/></svg>`,
  cookie: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="#c98a45" stroke="#a8692e" stroke-width="4"/><g fill="#3b2212"><ellipse cx="22" cy="22" rx="4" ry="3"/><ellipse cx="38" cy="18" rx="3.5" ry="3"/><ellipse cx="44" cy="34" rx="4" ry="3"/><ellipse cx="28" cy="36" rx="3.5" ry="3"/><ellipse cx="20" cy="44" rx="3" ry="2.5"/><ellipse cx="36" cy="47" rx="4" ry="3"/></g></svg>`,
};

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => Math.floor(n).toLocaleString('en-US');
const COIN = '<span class="coin-ico"></span>';

const EFFECT_PALETTES = {
  sparks: [0xffaa33, 0xffd84d, 0xff5a1f], confetti: [0xff3d4f, 0x3d8bff, 0xffcc1f, 0x34d46a, 0xff3ec9], fire: [0xffd84d, 0xff8a1f, 0xff3d1f],
  pixels: [0x35e7ff, 0x2f6cf0, 0xffffff, 0xff3ec9], lightning: [0x9fe6ff, 0xffffff], coins: [0xffc83d, 0xffe066, 0xd4a017],
};

export class UI {
  constructor({ preview, portraits, weaponIcons, actions }) {
    this.preview = preview;
    this.portraits = portraits;
    this.weaponIcons = weaponIcons;
    this.actions = actions; // { startMatch, resume, abandon, applySettings }
    this.screen = null;
    this.shopTab = 'avatar';
    this.shopSel = null;
    this.target = 0; // weapon index or 'all' for skins and kill effects
    this.upgSel = 0;
    this.cart = []; // [{ cat, id }] items picked in cart mode
    this.cartMode = false;
    this.settingsReturn = 'menu';
    this.root = $('screens');
    document.addEventListener('click', e => {
      const b = e.target.closest('button, .card, .chip');
      if (b && !b.disabled) play('click');
    });
  }

  show(name, opts = {}) {
    const same = name && name === this.screen; // re-render of the current screen: skip the fade-in
    this.screen = name;
    this.lastOpts = opts;
    this.root.classList.toggle('hidden', !name);
    if (!name) { this.root.innerHTML = ''; return; }
    const html = this['render_' + name](opts);
    this.root.innerHTML = `<div class="screen screen-${name}${same ? ' no-anim' : ''}">${html}</div>`;
    this.root.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => this.show(b.dataset.go)));
    this['bind_' + name]?.(opts);
  }

  refresh() { if (this.screen) this.show(this.screen, this.lastOpts); }

  header(title, back = 'menu', extra = '') {
    return `<div class="sub-header">
      <button class="btn back" data-go="${back}">‹ BACK</button>
      <h2>${title}</h2>
      ${extra}
      <div class="coins-pill">${COIN}<span>${fmt(Save.data.coins)}</span></div>
    </div>`;
  }

  // ------------------------------------------------------------ main menu
  render_menu() {
    this.clanPaid = Save.payClans();
    const d = Save.data, st = d.stats;
    const lv = Save.level;
    const lvProg = (KILLS_PER_LEVEL - Save.killsToNextLevel) / KILLS_PER_LEVEL * 100;
    const av = AVATARS.find(a => a.id === d.avatar);
    const diff = DIFFICULTIES.find(x => x.id === d.settings.difficulty);
    return `
    <div class="menu-wrap">
      <div class="menu-left">
        <h1 class="logo"><span class="l20">20</span><span class="lkill">KILL</span></h1>
        <div class="tagline">Race to 20 eliminations. Every kill, a new weapon.</div>
        ${isXmas() ? `<button class="xmas-pill" id="bXmas" type="button">🎄 <b>CHRISTMAS EVENT</b> · festive arena + Christmas Merch in the shop · ends Jan 1, 6:00 AM</button>` : ''}
        ${this.playerCard()}
        <div class="profile">
          <div class="pstat"><div class="pv">${COIN}${fmt(d.coins)}</div><div class="pl">COINS</div></div>
          <div class="pstat"><div class="pv">LV ${lv}</div><div class="pl">LEVEL</div><div class="xpbar" title="${Save.killsToNextLevel} more eliminations to level up"><i style="width:${lvProg}%"></i></div></div>
          <div class="pstat"><div class="pv">${fmt(Save.totalWins)}</div><div class="pl">WINS</div></div>
          <div class="pstat"><div class="pv">${fmt(st.kills)}</div><div class="pl">ELIMINATIONS</div></div>
        </div>
        <div class="menu-buttons">
          <button class="btn play" id="bPlay">▶ PLAY</button>
          <div class="menu-grid">
            <button class="btn" data-go="shop"><span class="ico">🛒</span>SHOP</button>
            <button class="btn" data-go="upgrades"><span class="ico">🔧</span>GUN UPGRADES</button>
            <button class="btn" data-go="stats"><span class="ico">📊</span>STATS</button>
            <button class="btn" data-go="clans"><span class="ico">🛡</span>CLANS</button>
            <button class="btn" data-go="leaderboard"><span class="ico">🏆</span>LEADERBOARD</button>
            <button class="btn" data-go="wraps"><span class="ico">✨</span>WRAPS</button>
            <button class="btn" data-go="settings"><span class="ico">⚙</span>SETTINGS</button>
            <button class="btn" data-go="howto"><span class="ico">❓</span>HOW TO PLAY</button>
            <button class="btn" data-go="codes"><span class="ico">🎟</span>CODES</button>
          </div>
        </div>
      </div>
      <div class="menu-right">
        <div class="preview-box" id="pv"></div>
        <div class="pv-caption"><b>${esc(av.name)}</b> · ${esc(WEAPONS[0].name)} · <span style="color:${diff.color}">${diff.name}</span></div>
      </div>
    </div>`;
  }
  // Username with rank badge and progress toward the next rank; opens the Ranks screen
  playerCard(link = true) {
    const d = Save.data, r = Save.rank, next = Save.nextRank;
    const tag = link ? 'button' : 'div';
    return `<${tag} class="player-card ${link ? '' : 'static'}" ${link ? 'id="bPlayerCard" type="button" title="View all ranks"' : ''}>
      ${badgeImg(r, 'pc-badge')}
      <div class="pc-body">
        <div class="pc-top"><b class="pc-user">${esc(d.username)}</b>${clanLogo(Save.clanBadge, 'pc-clan')}${rankName(r, 'pc-rank')}</div>
        <div class="pc-kills">Ranked Kills: ${fmt(d.rankedKills)} · ${next ? `${fmt(Save.killsToNextRank)} more for <span style="color:${next.color}">${next.name}</span>` : 'MAX RANK'}</div>
        <div class="rk-bar"><i style="width:${Save.rankProgress * 100}%"></i></div>
      </div>
      ${link ? '<span class="pc-go">RANKS ›</span>' : ''}
    </${tag}>`;
  }
  bind_menu() {
    if (this.clanPaid?.length) {
      play('buy');
      toast(`Clan pay: ${this.clanPaid.map(p => `+${fmt(p.coins)} coins from ${p.clan.name}`).join(' · ')}`);
      this.clanPaid = null;
    }
    $('bPlay').addEventListener('click', () => this.show('prematch'));
    $('bXmas')?.addEventListener('click', () => { this.shopTab = 'acc'; this.shopSel = null; this.cartMode = false; this.show('shop'); });
    $('bPlayerCard').addEventListener('click', () => this.show('ranks'));
    this.preview.mount($('pv'));
    this.preview.showAvatar(AVATARS.find(a => a.id === Save.data.avatar), 'idle', 0, Save.skinFor(0));
  }

  // ------------------------------------------------------------ pre-match
  render_prematch() {
    const d = Save.data;
    const av = AVATARS.find(a => a.id === d.avatar);
    const diff = DIFFICULTIES.find(x => x.id === d.settings.difficulty);
    const ranked = d.settings.mode === 'ranked';
    const r = Save.rank, next = Save.nextRank;
    return `${this.header('READY UP')}
    <div class="mode-tabs" role="tablist">
      <button class="mode-tab ${ranked ? '' : 'sel'}" data-mode="normal" role="tab" aria-selected="${!ranked}">NORMAL</button>
      <button class="mode-tab ranked ${ranked ? 'sel' : ''}" data-mode="ranked" role="tab" aria-selected="${ranked}">${badgeImg(r, 'tab-badge')}RANKED</button>
    </div>
    ${ranked ? `<div class="panel ranked-panel">
      ${badgeImg(r, 'rp-badge')}
      <div class="rp-body">
        <div class="pc-top"><b class="pc-user">${esc(d.username)}</b>${clanLogo(Save.clanBadge, 'pc-clan')}${rankName(r, 'pc-rank')}</div>
        <div class="rp-kills">Ranked Kills: <b>${fmt(d.rankedKills)}</b> · ${next ? `${fmt(Save.killsToNextRank)} more for <span style="color:${next.color}">${next.name}</span>` : 'you are at the highest rank'}</div>
        <div class="rk-bar big"><i style="width:${Save.rankProgress * 100}%"></i></div>
        <div class="rp-note">Same matches and time limit as Normal. Every elimination counts toward your rank, and every completed ranked match pays <b>${COIN}+${RANKED_BONUS}</b> extra. Ranks only go up.</div>
      </div>
      <button class="btn" id="bViewRanks">ALL RANKS</button>
    </div>` : ''}
    <div class="prematch">
      <div class="pm-left panel">
        <div class="preview-box tall" id="pv"></div>
        <div class="pm-name">${esc(av.name)}</div>
      </div>
      <div class="pm-right">
        <div class="panel pm-info">
          <div class="pm-row"><span>Difficulty</span><b style="color:${diff.color}">${diff.name}</b></div>
          <div class="pm-row"><span>Win bonus</span><b>${COIN}+${diff.bonus}</b></div>
          <div class="pm-row"><span>Bot health</span><b>${diff.botHp} HP</b></div>
          <div class="pm-row"><span>Your starting health</span><b class="hp">${Save.maxHp} HP</b></div>
          <div class="diff-chips">${DIFFICULTIES.map(x => `<button class="chip ${x.id === diff.id ? 'sel' : ''}" data-diff="${x.id}" style="--c:${x.color}">${x.name}</button>`).join('')}</div>
        </div>
        <div class="panel rules">
          <h3>MATCH RULES · CHAOS ARENA</h3>
          <ul>
            <li>You vs <b>19 bots</b> — 20 combatants, free-for-all.</li>
            <li>First to <b>${KILL_TARGET} eliminations</b> wins instantly.</li>
            <li>Match lasts <b>${MATCH_TIME / 60} minutes</b>; most kills wins at the buzzer (damage breaks ties).</li>
            <li>Every elimination advances you to the <b>next of 20 weapons</b>.</li>
            <li>Respawn in ~2s with 1s spawn protection. You keep your kills and weapon.</li>
            <li>Each of your eliminations earns <b>${COIN}${COINS_PER_KILL}</b>.</li>
            ${ranked ? `<li><b>Ranked:</b> eliminations add to your ranked kills, plus <b>${COIN}${RANKED_BONUS}</b> when the match finishes.</li>` : ''}
          </ul>
        </div>
        <button class="btn play big" id="bStart">${ranked ? 'START RANKED MATCH' : 'START MATCH'}</button>
      </div>
    </div>`;
  }
  bind_prematch() {
    this.preview.mount($('pv'));
    this.preview.showAvatar(AVATARS.find(a => a.id === Save.data.avatar), 'idle', 0, Save.skinFor(0));
    this.root.querySelectorAll('[data-diff]').forEach(b => b.addEventListener('click', () => {
      Save.data.settings.difficulty = b.dataset.diff; Save.save(); this.show('prematch');
    }));
    $('bStart').addEventListener('click', () => this.actions.startMatch());
    this.root.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
      Save.data.settings.mode = b.dataset.mode; Save.save(); this.show('prematch');
    }));
    $('bViewRanks')?.addEventListener('click', () => this.show('ranks', { back: 'prematch' }));
  }

  // ------------------------------------------------------------ shop
  shopItems(tab) {
    // earned wraps live on the Wraps screen, not in the shop
    // Christmas merch: the whole range during the event, then only what you own (Backpack)
    if (tab === 'acc') return isXmas() ? ACCESSORIES : ACCESSORIES.filter(a => Save.owns('acc', a.id));
    return { avatar: AVATARS, skin: SKINS.filter(s => !s.earn), effect: KILL_EFFECTS, victory: VICTORY_ANIMS }[tab];
  }
  // Skins and kill effects are bought per weapon; `target` is a weapon index or 'all'
  perWeapon(tab) { return tab === 'skin' || tab === 'effect'; }
  tgt(tab) { return this.perWeapon(tab) ? this.target : 0; }
  targetName(wi) { return wi === 'all' ? 'all 20 weapons' : `the ${WEAPONS[wi].name}`; }
  // The Christmas Merch tab is shown during the event; afterwards it becomes the Backpack if you own any merch
  get accTab() { return isXmas() ? 'xmas' : Save.data.ownedAccessories.length ? 'backpack' : null; }
  render_shop() {
    if (this.shopTab === 'acc' && !this.accTab) { this.shopTab = 'avatar'; this.shopSel = null; }
    const tab = this.shopTab;
    if (tab === 'health') return `${this.header('SHOP')}${this.shopTabs()}${this.healthPanel()}`;
    const items = this.shopItems(tab);
    const wi = this.tgt(tab);
    if (!this.shopSel || !items.some(i => i.id === this.shopSel)) this.shopSel = (items.find(it => Save.isEquipped(tab, it.id, wi)) || items[0]).id;
    const card = it => {
      const owned = Save.owns(tab, it.id, wi);
      const locked = !owned && !!it.earn; // earned wrap not unlocked yet
      const thumb = tab === 'avatar' ? `<img src="${this.portraits[it.id]}" alt="">`
        : tab === 'skin' ? `<div class="swatch" style="${swatchStyle(it)}"></div>`
          : tab === 'effect' ? `<div class="swatch fx" style="background:${paletteCss(EFFECT_PALETTES[it.id])}"></div>`
            : tab === 'acc' ? `<div class="swatch acc">${ACC_ICONS[it.id]}</div>`
            : `<div class="swatch va">${{ spin: '🌀', jump: '⤴', flex: '💪', dance: '🕺', fireworks: '🎆' }[it.id]}</div>`;
      const inCart = this.inCart(tab, it.id, wi);
      const selCls = this.cartMode ? (inCart ? 'in-cart' : '') : (this.shopSel === it.id ? 'sel' : '');
      const price = Save.priceOf(tab, it.id, wi);
      const lockLabel = wi === 'all' ? `🔒 ${(Save.ownedWeapons('skin', it.id) || []).length}/20 guns` : `🔒 ${fmt(Math.min(Save.weaponKills(wi), it.earn))}/${fmt(it.earn)} kills`;
      return `<div class="card ${selCls} ${owned ? 'owned' : ''} ${locked ? 'locked' : ''} ${this.cartMode && (owned || locked) ? 'cart-off' : ''}" data-item="${it.id}">
        ${it.earn ? '<span class="earn-tag">EARNED</span>' : ''}
        ${this.cartMode && !owned && !locked ? `<span class="cart-check">${inCart ? '✔' : '+'}</span>` : ''}
        ${thumb}<div class="c-name">${esc(it.name)}</div>
        <div class="c-price">${Save.isEquipped(tab, it.id, wi) ? '<span class="eq">EQUIPPED</span>' : owned ? '<span class="own">OWNED</span>' : locked ? `<span class="lock">${lockLabel}</span>` : `${COIN}${fmt(price)}`}</div>
      </div>`;
    };
    const sel = items.find(i => i.id === this.shopSel);
    const cartBtn = `<button class="btn cart-btn ${this.cartMode ? 'on' : ''}" id="bCart" aria-label="Cart" title="Cart">🛒${this.cart.length ? `<span class="cart-badge">${this.cart.length}</span>` : ''}</button>`;
    const picker = this.perWeapon(tab) ? `<label class="wsel ${wi === 'all' ? 'all' : ''}">${this.cartMode ? 'Add to cart for' : 'Weapon'}: <select id="targetWeapon">
        <option value="all" ${wi === 'all' ? 'selected' : ''}>★ ALL 20 WEAPONS (${ALL_DISCOUNT} coins off)</option>
        ${WEAPONS.map((w, i) => `<option value="${i}" ${i === wi ? 'selected' : ''}>${i + 1}. ${esc(w.name)}</option>`).join('')}</select></label>` : '';
    let desc = '';
    if (tab === 'avatar') desc = 'Cosmetic only — no combat advantage.';
    else if (tab === 'skin' && sel.earn) desc = `Earned wrap: unlocked on a gun when you get ${fmt(sel.earn)} eliminations with it. It can't be bought.`;
    else if (tab === 'skin') desc = `Cosmetic finish for ${esc(this.targetName(wi))}. Never changes stats.`;
    else if (tab === 'effect') desc = `${esc(sel.desc || '')} Plays when you get an elimination with ${esc(this.targetName(wi))}.`;
    else if (tab === 'acc') desc = `${esc(sel.desc || '')} ${isXmas() ? 'Wear one piece at a time, over any avatar.' : 'From the Christmas event. No longer sold, but you can still wear it.'}`;
    else desc = esc(sel.desc || '');
    return `${this.header('SHOP', 'menu', cartBtn)}
    ${this.shopTabs()}
    ${tab === 'acc' ? (isXmas()
      ? `<div class="xmas-banner"><span class="xb-title">🎄 CHRISTMAS MERCH</span><span>Festive gear to wear over any avatar · one piece at a time</span><span class="xb-time">Leaves the shop in ${xmasLeft()}</span></div>`
      : `<div class="xmas-banner backpack"><span class="xb-title">🎒 BACKPACK</span><span>Event items you've collected. Tap one to wear it.</span></div>`) : ''}
    ${this.cartMode && picker ? `<div class="cart-picker">${picker}</div>` : ''}
    <div class="shop">
      <div class="shop-grid">${items.map(card).join('')}</div>
      ${this.cartMode ? this.cartPanel() : `<div class="shop-side panel">
        ${picker}
        <div class="preview-box" id="pv"></div>
        <div class="side-name">${esc(sel.name)}</div>
        <div class="side-desc">${desc}</div>
        <div id="shopAction"></div>
      </div>`}
    </div>`;
  }
  shopTabs() {
    const acc = this.accTab;
    const tabs = [...(acc === 'xmas' ? [['acc', '🎄 CHRISTMAS MERCH', 'tab-xmas']] : []), ['avatar', 'AVATARS'], ['skin', 'WEAPON SKINS'], ['effect', 'ELIMINATION EFFECTS'], ['victory', 'VICTORY ANIMATIONS'],
      ...(acc === 'backpack' ? [['acc', '🎒 BACKPACK', 'tab-backpack']] : []), ['health', '❤ HEALTH', 'tab-health']];
    return `<div class="tabs">${tabs.map(([k, l, cls = '']) => `<button class="tab ${k === this.shopTab ? 'sel' : ''} ${cls}" data-tab="${k}">${l}</button>`).join('')}</div>`;
  }
  inCart(cat, id, wi = 0) { return this.cart.some(c => c.cat === cat && c.id === id && c.wi === wi); }
  cartItems() {
    return this.cart.map(c => ({ ...c, item: this.shopItems(c.cat).find(i => i.id === c.id), price: Save.priceOf(c.cat, c.id, c.wi) }))
      .filter(c => c.item && c.price !== null && !Save.owns(c.cat, c.id, c.wi));
  }
  cartPanel() {
    const items = this.cartItems();
    const total = items.reduce((s, c) => s + c.price, 0);
    const can = items.length && Save.data.coins >= total;
    const catName = { avatar: 'Avatar', skin: 'Weapon skin', effect: 'Elimination effect', victory: 'Victory animation', acc: 'Christmas merch' };
    const forLabel = c => this.perWeapon(c.cat) ? (c.wi === 'all' ? ` · <em>ALL 20 weapons</em>` : ` · ${esc(WEAPONS[c.wi].name)}`) : '';
    return `<div class="shop-side panel cart-panel">
      <div class="side-name">CART</div>
      <div class="side-desc">${items.length ? 'Tap items to add or remove them. Your cart stays filled as you switch tabs.' : 'Your cart is empty. Tap any item you don\'t own to add it.'}</div>
      <div class="cart-list">${items.map(c => `<div class="cart-row"><div><b>${esc(c.item.name)}</b><span>${catName[c.cat]}${forLabel(c)}</span></div><div class="cart-price">${COIN}${fmt(c.price)}</div><button class="cart-x" data-rm="${c.cat}:${c.id}:${c.wi}" aria-label="Remove ${esc(c.item.name)}">✕</button></div>`).join('')}</div>
      <div class="cart-total"><span>Total</span><b>${COIN}${fmt(total)}</b></div>
      <button class="btn wide buy" id="bCheckout" ${can ? '' : 'disabled'}>CHECKOUT${items.length ? ` (${items.length})` : ''}</button>
      ${items.length && !can ? `<div class="need">Need ${COIN}${fmt(total - Save.data.coins)} more</div>` : ''}
      <button class="btn wide" id="bCartDone">${items.length ? 'KEEP BROWSING' : 'CLOSE CART'}</button>
    </div>`;
  }
  bind_shop() {
    const tab = this.shopTab;
    this.root.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { this.shopTab = b.dataset.tab; this.shopSel = null; this.show('shop'); }));
    if (tab === 'health') return this.bindHealth();
    const wi = this.tgt(tab);
    const keepScroll = fn => { const sc = this.root.querySelector('.screen').scrollTop; fn(); this.root.querySelector('.screen').scrollTop = sc; };
    $('targetWeapon')?.addEventListener('change', e => {
      this.target = e.target.value === 'all' ? 'all' : +e.target.value;
      if (!this.cartMode) this.shopSel = null;
      keepScroll(() => this.show('shop'));
    });
    this.root.querySelectorAll('[data-item]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.item;
      if (this.cartMode) {
        if (Save.owns(tab, id, wi) || Save.itemOf(tab, id)?.earn) return;
        if (this.inCart(tab, id, wi)) this.cart = this.cart.filter(c => !(c.cat === tab && c.id === id && c.wi === wi));
        else {
          // ALL replaces single-weapon picks of the same item, and vice versa
          this.cart = this.cart.filter(c => !(c.cat === tab && c.id === id && (wi === 'all' || c.wi === 'all')));
          this.cart.push({ cat: tab, id, wi });
        }
      } else this.shopSel = id;
      keepScroll(() => this.show('shop'));
    }));
    $('bCart').addEventListener('click', () => { this.cartMode = !this.cartMode; this.show('shop'); });
    if (this.cartMode) {
      this.root.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => {
        const [cat, id, w] = b.dataset.rm.split(':');
        const rw = w === 'all' ? 'all' : +w;
        this.cart = this.cart.filter(c => !(c.cat === cat && c.id === id && c.wi === rw));
        keepScroll(() => this.show('shop'));
      }));
      $('bCartDone').addEventListener('click', () => { this.cartMode = false; this.show('shop'); });
      $('bCheckout').addEventListener('click', e => {
        e.currentTarget.disabled = true; // prevent double purchase
        const items = this.cartItems();
        const total = items.reduce((s, c) => s + c.price, 0);
        if (Save.buyMany(items)) {
          play('buy');
          toast(`Bought ${items.length} item${items.length > 1 ? 's' : ''} for ${fmt(total)} coins! +${items.length} level${items.length > 1 ? 's' : ''} (LV ${Save.level})`);
          this.cart = []; this.cartMode = false;
        } else { play('deny'); toast('Checkout failed. Nothing was charged.'); }
        this.show('shop');
      });
      return;
    }
    this.preview.mount($('pv'));
    const id = this.shopSel;
    const av = AVATARS.find(a => a.id === Save.data.avatar);
    if (tab === 'avatar') this.preview.showAvatar(AVATARS.find(a => a.id === id), 'idle');
    else if (tab === 'acc') this.preview.showAvatar(av, 'idle', null, 'default', id);
    else if (tab === 'skin') this.preview.showWeapon(wi === 'all' ? 0 : wi, id);
    else if (tab === 'effect') this.preview.showEffect(av, EFFECT_PALETTES[id]);
    else this.preview.showAvatar(av, id);
    const item = this.shopItems(tab).find(i => i.id === id);
    const owned = Save.owns(tab, id, wi);
    const where = this.perWeapon(tab) ? (wi === 'all' ? ' ON ALL 20 WEAPONS' : ' ON ' + esc(WEAPONS[wi].name.toUpperCase())) : '';
    const act = $('shopAction');
    if (tab === 'acc' && Save.isEquipped(tab, id)) act.innerHTML = `<button class="btn wide" disabled>✔ WEARING</button><button class="btn wide" id="bTakeOff">TAKE OFF</button>`;
    else if (tab === 'acc' && owned) act.innerHTML = `<button class="btn wide primary" id="bEquip">WEAR</button>`;
    else if (Save.isEquipped(tab, id, wi)) act.innerHTML = `<button class="btn wide" disabled>✔ EQUIPPED${where}</button>`;
    else if (owned) act.innerHTML = `<button class="btn wide primary" id="bEquip">EQUIP${where}</button>`;
    else if (item.earn) {
      if (wi === 'all') {
        const n = Save.ownedWeapons('skin', id).length;
        act.innerHTML = `<button class="btn wide" disabled>🔒 UNLOCKED ON ${n} OF 20 GUNS</button><div class="bulk-note">Get ${fmt(item.earn)} eliminations with a gun to unlock ${esc(item.name)} on it. Pick a gun above to see its progress.</div>`;
      } else {
        const k = Save.weaponKills(wi);
        act.innerHTML = `<button class="btn wide" disabled>🔒 ${fmt(item.earn)} KILLS TO UNLOCK</button>
          <div class="earn-bar"><i style="width:${Math.min(100, k / item.earn * 100)}%"></i></div>
          <div class="bulk-note">${fmt(k)} / ${fmt(item.earn)} eliminations with the ${esc(WEAPONS[wi].name)}</div>`;
      }
    } else {
      const price = Save.priceOf(tab, id, wi);
      const can = Save.data.coins >= price;
      let note = '';
      if (wi === 'all') {
        const n = Save.missingWeapons(tab, id, 'all').length;
        const full = item.price * n;
        note = `<div class="bulk-note">${n === 20 ? '20×' : `${n} weapons ×`} ${fmt(item.price)} = <s>${fmt(full)}</s> · <b>${ALL_DISCOUNT} coins off</b> for buying in bulk</div>`;
      }
      act.innerHTML = `<button class="btn wide buy" id="bBuy" ${can ? '' : 'disabled'}>BUY${wi === 'all' ? ' FOR ALL' : ''} ${COIN}${fmt(price)}</button>${note}${can ? '' : `<div class="need">Need ${COIN}${fmt(price - Save.data.coins)} more</div>`}`;
    }
    $('bEquip')?.addEventListener('click', () => { Save.equip(tab, id, wi); this.show('shop'); });
    $('bTakeOff')?.addEventListener('click', () => { Save.takeOffAccessory(); this.show('shop'); });
    $('bBuy')?.addEventListener('click', e => {
      e.currentTarget.disabled = true; // prevent double purchase
      if (Save.buyCosmetic(tab, id, wi)) { play('buy'); Save.equip(tab, id, wi); toast(`Purchased ${item.name}${this.perWeapon(tab) ? ` for ${this.targetName(wi)}` : ''}! Level up: LV ${Save.level}`); }
      else { play('deny'); toast('Purchase failed'); }
      this.show('shop');
    });
  }

  // ------------------------------------------------------------ health (a tab in the shop)
  healthPanel() {
    const cur = Save.data.healthTier;
    const rows = HEALTH_TIERS.map((t, i) => {
      let action;
      if (i <= cur) action = `<span class="owned-tag">OWNED</span>`;
      else if (i === cur + 1) {
        const can = Save.data.coins >= t.price;
        action = `<button class="btn buy" data-tier="${i}" ${can ? '' : 'disabled'}>PURCHASE ${COIN}${fmt(t.price)}</button>${can ? '' : `<div class="need">Need ${COIN}${fmt(t.price - Save.data.coins)} more</div>`}`;
      } else action = `<span class="locked-tag">🔒 LOCKED</span>`;
      return `<div class="hp-row ${i <= cur ? 'owned' : ''} ${i === cur + 1 ? 'next' : ''}">
        <div class="hp-heart">❤</div>
        <div class="hp-val">${t.hp} HP</div>
        <div class="hp-bar"><i style="width:${t.hp / 5}%"></i></div>
        <div class="hp-price">${t.price ? `${COIN}${fmt(t.price)}` : 'FREE'}</div>
        <div class="hp-act">${action}</div>
      </div>`;
    }).join('');
    return `<div class="panel health">
      <div class="health-cur">Current maximum health: <b>${Save.maxHp} HP</b></div>
      <div class="health-note">Upgrades are permanent and must be bought in order. Applies at the start of every match and respawn.</div>
      ${rows}
    </div>`;
  }
  bindHealth() {
    this.root.querySelectorAll('[data-tier]').forEach(b => b.addEventListener('click', () => {
      b.disabled = true;
      const tier = +b.dataset.tier;
      if (Save.buyHealthTier(tier)) { play('buy'); toast(`Max health is now ${HEALTH_TIERS[tier].hp} HP!`); }
      else { play('deny'); toast('Purchase failed'); }
      this.show('shop');
    }));
  }

  // ------------------------------------------------------------ clans
  render_clans() {
    const mine = Save.myClans, badge = Save.clanBadge;
    const days = ms => { const h = Math.ceil(ms / 3600000); return h > 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h`; };
    const cards = CLANS.map(c => {
      const reqs = Save.clanReqs(c), member = Save.inClan(c.id), ok = reqs.every(r => r.ok);
      const action = member
        ? `<div class="clan-member">✔ MEMBER · next ${COIN}${c.pay} in ${days(Save.nextClanPayIn(c.id))}</div>
           <div class="clan-btns">${badge?.id === c.id ? '<button class="btn" disabled>✔ BADGE SHOWN</button>' : `<button class="btn" data-badge="${c.id}">SHOW BADGE</button>`}<button class="btn danger" data-leave="${c.id}">LEAVE</button></div>`
        : `<button class="btn wide ${ok ? 'buy' : ''}" data-join="${c.id}" ${ok ? '' : 'disabled'}>${ok ? 'JOIN CLAN' : '🔒 REQUIREMENTS NOT MET'}</button>`;
      return `<div class="clan-card ${member ? 'member' : ''} ${ok ? 'can' : ''}" style="--clan:${c.color}">
        <div class="clan-head">
          ${clanLogo(c, 'clan-logo')}
          <div class="clan-title">
            <div class="clan-name">${esc(c.name)}</div>
            <div class="clan-tags"><span class="clan-type ${c.type === 'Normal' ? '' : 'ranked'}">${esc(c.type.toUpperCase())}</span><span class="clan-pay">${COIN}${c.pay} / week</span></div>
            <div class="clan-leader">👑 Leader: <b>${esc(c.leader)}</b></div>
          </div>
        </div>
        <ul class="clan-reqs">${reqs.map(r => `<li class="${r.ok ? 'ok' : 'no'}"><span>${r.ok ? '✔' : '✖'}</span>${esc(r.label)}<em>${esc(r.have)}</em></li>`).join('')}</ul>
        ${action}
      </div>`;
    }).join('');
    return `${this.header('CLANS')}
    <div class="panel clan-summary">
      <div class="cs-badge">${badge ? clanLogo(badge, 'clan-logo') : '<div class="cs-none">🛡</div>'}</div>
      <div class="cs-body">
        <b>${mine.length ? `You're in ${mine.length} clan${mine.length > 1 ? 's' : ''}` : 'You haven\'t joined a clan yet'}</b>
        <span>${mine.length ? `Clan pay: ${COIN}${fmt(Save.weeklyClanPay)} every week · ${fmt(Save.data.stats.clanCoins)} coins paid so far` : 'Meet a clan\'s requirements to join it. Members get paid coins every week and wear the clan badge beside their name.'}</span>
        ${mine.length ? '<span class="cs-note">Each clan pays every 7 days after you join. Pay is added when you open the game. Leaving a clan stops its pay.</span>' : ''}
      </div>
    </div>
    <div class="clan-grid">${cards}</div>`;
  }
  bind_clans() {
    const keep = fn => { const sc = this.root.querySelector('.screen').scrollTop; fn(); this.root.querySelector('.screen').scrollTop = sc; };
    this.root.querySelectorAll('[data-join]').forEach(b => b.addEventListener('click', () => {
      b.disabled = true;
      const c = CLANS.find(x => x.id === b.dataset.join);
      if (Save.joinClan(c.id)) { play('promote'); toast(`You joined ${c.name}! ${c.pay} coins every week.`); }
      else { play('deny'); toast('You don\'t meet the requirements yet.'); }
      keep(() => this.show('clans'));
    }));
    this.root.querySelectorAll('[data-badge]').forEach(b => b.addEventListener('click', () => { Save.setClanBadge(b.dataset.badge); keep(() => this.show('clans')); }));
    this.root.querySelectorAll('[data-leave]').forEach(b => b.addEventListener('click', async () => {
      const c = CLANS.find(x => x.id === b.dataset.leave);
      if (!(await confirmBox(`Leave ${c.name}? You'll stop getting ${c.pay} coins a week. You can join again later, but the weekly timer starts over.`, 'LEAVE CLAN', 'STAY'))) return;
      Save.leaveClan(c.id); toast(`You left ${c.name}.`);
      keep(() => this.show('clans'));
    }));
  }

  // ------------------------------------------------------------ gun upgrades
  render_upgrades() {
    const i = this.upgSel;
    const w = WEAPONS[i];
    const lv = Save.upgradeLevels(i);
    const cur = applyUpgrades(w, lv);
    const cats = upgradeCategories(w);
    const maxCost = Save.maxOutCost(i);
    const maxRow = maxCost > 0
      ? `<div class="max-row"><div><b>MAX OUT</b><span>Buy every remaining level now. Same total as upgrading one level at a time.</span></div><button class="btn buy" id="bMaxOut" ${Save.data.coins >= maxCost ? '' : 'disabled'}>MAX OUT ${COIN}${fmt(maxCost)}</button>${Save.data.coins >= maxCost ? '' : `<div class="need">Need ${COIN}${fmt(maxCost - Save.data.coins)} more</div>`}</div>`
      : `<div class="max-row done"><b>✔ FULLY UPGRADED</b></div>`;
    const list = WEAPONS.map((x, k) => {
      const l = Save.upgradeLevels(k);
      const total = upgradeCategories(x).reduce((s, c) => s + (l[c.key] || 0), 0);
      const max = upgradeCategories(x).length * UPGRADE_LEVELS;
      return `<div class="card wcard ${k === i ? 'sel' : ''}" data-w="${k}"><span class="wn">${k + 1}</span><img src="${this.weaponIcons[k]}" alt=""><div class="c-name">${esc(x.name)}</div><div class="wlv">${total}/${max}</div></div>`;
    }).join('');
    const statRows = [
      ['Damage', w.dmg, cur.dmg, v => Math.round(v)],
      [w.type === 'melee' ? 'Swing cooldown' : 'Time between shots', w.interval, cur.interval, v => v.toFixed(2) + 's'],
    ];
    if (w.mag) statRows.push(['Reload time', w.reload, cur.reload, v => v.toFixed(2) + 's'], ['Magazine', w.mag, cur.mag, v => v]);
    if (w.charge) statRows.push(['Draw time', w.charge, cur.charge, v => v.toFixed(2) + 's']);
    if (w.type === 'melee') statRows.push(['Reach', w.range, cur.range, v => v.toFixed(2) + 'm']);
    else if (w.god) statRows.push(['Beam range', w.range, cur.range, v => Math.round(v) + 'm']);
    else statRows.push(['Spread', w.spread, cur.spread, v => (v * 1000).toFixed(1) + ' mrad']);
    const catRows = cats.map(c => {
      const l = lv[c.key] || 0;
      const max = l >= UPGRADE_LEVELS;
      const price = UPGRADE_PRICES[l];
      const nextStats = applyUpgrades(w, { ...lv, [c.key]: l + 1 });
      const statOf = s => c.stat === 'spread' ? s.spread : s[c.stat];
      const f = v => c.stat === 'dmg' ? Math.round(v) : c.stat === 'spread' ? (v * 1000).toFixed(1) + ' mrad' : c.stat === 'range' ? v.toFixed(c.stat === 'range' && w.god ? 0 : 2) + 'm' : v.toFixed(2) + 's';
      const can = !max && Save.data.coins >= price;
      return `<div class="upg-row">
        <div class="upg-info"><b>${c.label}</b><span>${c.desc} · ${c.per > 0 ? '+' : ''}${Math.round(c.per * 100)}% per level</span></div>
        <div class="pips">${Array.from({ length: UPGRADE_LEVELS }, (_, k) => `<i class="${k < l ? 'on' : ''}"></i>`).join('')}</div>
        <div class="upg-change">${max ? 'MAXED' : `${f(statOf(cur))} → <b>${f(statOf(nextStats))}</b>`}</div>
        <div class="upg-act">${max ? '<span class="owned-tag">MAX</span>' : `<button class="btn buy sm" data-upg="${c.key}" ${can ? '' : 'disabled'}>${COIN}${fmt(price)}</button>`}</div>
      </div>`;
    }).join('');
    return `${this.header('GUN UPGRADES')}
    <div class="upgrades">
      <div class="upg-list">${list}</div>
      <div class="upg-detail panel">
        <div class="upg-top">
          <div class="preview-box short" id="pv"></div>
          <div class="upg-stats">
            <div class="upg-title">${i + 1}. ${esc(w.name)} ${w.god ? '<span class="godtag">FINAL WEAPON</span>' : ''}</div>
            <table><tr><th></th><th>BASE</th><th>CURRENT</th></tr>
            ${statRows.map(([n, b, c, f]) => `<tr><td>${n}</td><td>${f(b)}</td><td class="${b !== c ? 'up' : ''}">${f(c)}</td></tr>`).join('')}</table>
          </div>
        </div>
        ${w.god ? '<div class="note">The God Staff is fixed at 500 damage and cannot be upgraded beyond that. Only its fire rate and beam range can be improved.</div>' : ''}
        ${w.type === 'melee' ? '<div class="note">Melee weapons upgrade damage, swing speed and reach.</div>' : ''}
        ${maxRow}
        <div class="upg-rows">${catRows}</div>
        <div class="note small">Damage upgrades are capped at +20%. Upgrades apply only to this weapon, only for you.</div>
      </div>
    </div>`;
  }
  bind_upgrades() {
    $('bMaxOut')?.addEventListener('click', e => {
      e.currentTarget.disabled = true; // prevent double purchase
      const sc = this.root.querySelector('.upg-list').scrollTop;
      const cost = Save.maxOutCost(this.upgSel);
      if (Save.maxOut(this.upgSel)) { play('buy'); toast(`${WEAPONS[this.upgSel].name} maxed out for ${fmt(cost)} coins!`); } else { play('deny'); toast('Purchase failed'); }
      this.show('upgrades');
      this.root.querySelector('.upg-list').scrollTop = sc;
    });
    this.root.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', () => { this.upgSel = +b.dataset.w; const sc = this.root.querySelector('.upg-list').scrollTop; this.show('upgrades'); this.root.querySelector('.upg-list').scrollTop = sc; }));
    this.root.querySelectorAll('[data-upg]').forEach(b => b.addEventListener('click', () => {
      b.disabled = true;
      const sc = this.root.querySelector('.upg-list').scrollTop;
      if (Save.buyUpgrade(this.upgSel, b.dataset.upg)) { play('buy'); toast('Upgrade purchased!'); } else { play('deny'); toast('Purchase failed'); }
      this.show('upgrades');
      this.root.querySelector('.upg-list').scrollTop = sc;
    }));
    this.preview.mount($('pv'));
    this.preview.showWeapon(this.upgSel, Save.skinFor(this.upgSel));
  }

  // ------------------------------------------------------------ settings
  render_settings(opts) {
    if (opts && opts.from) this.settingsReturn = opts.from;
    const st = Save.data.settings;
    const back = this.settingsReturn === 'pause' ? 'pause' : 'menu';
    return `${this.header('SETTINGS', back)}
    <div class="settings">
      <div class="panel set-sec">
        <h3>PROFILE</h3>
        <label class="name-field" for="sName">Player name <input id="sName" type="text" maxlength="16" autocomplete="off" spellcheck="false" value="${esc(Save.data.username)}"></label>
        <div class="note small">Shown beside your rank badge in the lobby and during matches.</div>
      </div>
      <div class="panel set-sec">
        <h3>CROSSHAIR</h3>
        <div class="xh-wrap">
          <div class="xh-preview"><div class="xh-bg"></div><div class="xh-bg b2"></div><div class="xh-bg b3"></div><div id="xhPrev">${crosshairSVG(st.crosshairShape, st.crosshairColor, st.crosshairSize)}</div></div>
          <div class="xh-opts">
            <div class="opt-label">Shape</div><div class="chips">${CROSSHAIR_SHAPES.map(s => `<button class="chip ${s === st.crosshairShape ? 'sel' : ''}" data-xs="${s}">${s}</button>`).join('')}</div>
            <div class="opt-label">Colour</div><div class="chips">${Object.entries(CROSSHAIR_COLORS).map(([n, c]) => `<button class="chip color ${n === st.crosshairColor ? 'sel' : ''}" data-xc="${n}" title="${n}"><i style="background:${c}"></i>${n}</button>`).join('')}</div>
            <div class="opt-label">Size</div><div class="chips">${Object.keys(CROSSHAIR_SIZES).map(s => `<button class="chip ${s === st.crosshairSize ? 'sel' : ''}" data-xz="${s}">${s}</button>`).join('')}</div>
          </div>
        </div>
      </div>
      <div class="panel set-sec">
        <h3>GRAPHICS QUALITY</h3>
        <div class="levels">${GRAPHICS_LEVELS.map((g, i) => `<button class="lvl ${st.graphics === i + 1 ? 'sel' : ''}" data-gfx="${i + 1}"><b>${i + 1}</b><span>${g.name}</span><small>${g.desc}</small></button>`).join('')}</div>
      </div>
      <div class="panel set-sec">
        <h3>DIFFICULTY</h3>
        <div class="levels diff">${DIFFICULTIES.map(d => `<button class="lvl ${st.difficulty === d.id ? 'sel' : ''}" data-dif="${d.id}" style="--c:${d.color}"><b style="color:${d.color}">${d.name}</b><span>${COIN}+${d.bonus} win bonus · Bots ${d.botHp} HP</span><small>${d.desc}</small></button>`).join('')}</div>
        ${back === 'pause' ? '<div class="note small">Difficulty changes apply from your next match.</div>' : ''}
      </div>
      <div class="panel set-sec two">
        <div>
          <h3>AUDIO</h3>
          <label class="slider">Sound effects <input type="range" min="0" max="1" step="0.05" id="sSfx" value="${st.sfxVolume}"></label>
          <label class="slider">Music <input type="range" min="0" max="1" step="0.05" id="sMus" value="${st.musicVolume}"></label>
        </div>
        <div>
          <h3>CONTROLS</h3>
          <label class="slider">${isTouch ? 'Look' : 'Mouse'} sensitivity <input type="range" min="0.2" max="3" step="0.05" id="sSens" value="${st.sensitivity}"><span id="sensVal">${st.sensitivity.toFixed(2)}</span></label>
          <label class="check"><input type="checkbox" id="sInv" ${st.invertY ? 'checked' : ''}> Invert Y axis</label>
        </div>
      </div>
      <div class="panel set-sec device-sec">
        <h3>DEVICE</h3>
        <div class="dev-row"><span class="opt-label">Basic <em>(required)</em></span>
          <div class="chips">${BASIC_DEVICES.map(([k, l]) => `<button class="chip ${st.device === k ? 'sel' : ''} ${st.deviceAdvanced ? 'muted' : ''}" data-dev="${k}">${l}${k === 'auto' ? ` <small>· ${detectedTouch ? 'mobile' : 'computer'} found</small>` : ''}</button>`).join('')}</div></div>
        <div class="dev-row"><span class="opt-label">Advanced <em>(optional)</em></span>
          <div class="chips"><button class="chip ${st.deviceAdvanced ? '' : 'sel'}" data-adv="">OFF</button>${ADVANCED_DEVICES.map(([k, l]) => `<button class="chip ${st.deviceAdvanced === k ? 'sel' : ''}" data-adv="${k}">${l}</button>`).join('')}</div></div>
        <div class="note small">${st.deviceAdvanced
          ? `Using the advanced setting: <b>${ADVANCED_DEVICES.find(([k]) => k === st.deviceAdvanced)[1]}</b>. Pick a basic setting or OFF to go back to basic.`
          : st.device === 'auto' ? `AUTO picks for you. This device was detected as <b>${detectedTouch ? 'mobile (touch controls)' : 'a computer (keyboard and mouse)'}</b>.`
            : `Set to <b>${st.device === 'mobile' ? 'mobile: touch controls' : 'computer: keyboard and mouse'}</b>.`}
          Phone, Tablet and Big Tablet use touch controls sized for that screen. Small Computer uses keyboard and mouse with a more compact layout.</div>
      </div>
      <div class="panel set-sec">
        <h3>AUTO SHOOT</h3>
        <div class="auto-row">
          <button class="chip toggle ${st.autoShoot ? 'sel' : ''}" id="sAuto" aria-pressed="${!!st.autoShoot}">${st.autoShoot ? 'ON' : 'OFF'}</button>
          <span class="opt-label">Reaction time</span>
          <div class="chips">${AUTO_SHOOT_DELAYS.map(v => `<button class="chip ${st.autoShootDelay === v ? 'sel' : ''}" data-auto="${v}">${v} s</button>`).join('')}</div>
        </div>
        <div class="note small">Shoots for you once your crosshair has been on an enemy for the reaction time. You can still press FIRE yourself. It only works when DEVICE is set to <b>AUTO</b> and this device is detected as mobile.${autoShootAllowed() ? ' <b class="ok">Active on this device.</b>' : ' <b class="off">Not active with your current device setting.</b>'}</div>
      </div>
      <div class="panel set-sec">
        <h3>ALL CONTROLS</h3>
        <div class="note small">${isTouch ? 'You\'re playing on a touch device, so the mobile controls apply.' : 'You\'re playing on a computer, so the keyboard and mouse controls apply.'}</div>
        <div class="ctl-grid">${controlsHTML(true)}</div>
      </div>
      ${back === 'menu' ? `<div class="panel set-sec danger"><h3>DATA</h3><button class="btn" id="bReset">RESET ALL PROGRESS</button></div>` : ''}
    </div>`;
  }
  bind_settings() {
    const st = Save.data.settings;
    this.root.querySelectorAll('[data-dev]').forEach(b => b.addEventListener('click', () => { st.deviceAdvanced = ''; upd('device', b.dataset.dev); }));
    this.root.querySelectorAll('[data-adv]').forEach(b => b.addEventListener('click', () => upd('deviceAdvanced', b.dataset.adv)));
    const upd = (k, v) => { st[k] = v; Save.save(); this.actions.applySettings(); const sc = this.root.querySelector('.screen').scrollTop; this.show('settings'); this.root.querySelector('.screen').scrollTop = sc; };
    this.root.querySelectorAll('[data-xs]').forEach(b => b.addEventListener('click', () => upd('crosshairShape', b.dataset.xs)));
    this.root.querySelectorAll('[data-xc]').forEach(b => b.addEventListener('click', () => upd('crosshairColor', b.dataset.xc)));
    this.root.querySelectorAll('[data-xz]').forEach(b => b.addEventListener('click', () => upd('crosshairSize', b.dataset.xz)));
    this.root.querySelectorAll('[data-gfx]').forEach(b => b.addEventListener('click', () => upd('graphics', +b.dataset.gfx)));
    this.root.querySelectorAll('[data-dif]').forEach(b => b.addEventListener('click', () => upd('difficulty', b.dataset.dif)));
    $('sSfx').addEventListener('input', e => { st.sfxVolume = +e.target.value; Save.save(); this.actions.applySettings(); });
    $('sMus').addEventListener('input', e => { st.musicVolume = +e.target.value; Save.save(); this.actions.applySettings(); });
    $('sSens').addEventListener('input', e => { st.sensitivity = +e.target.value; $('sensVal').textContent = st.sensitivity.toFixed(2); Save.save(); this.actions.applySettings(); });
    $('sName').addEventListener('change', async e => {
      if (this.namePrompting) return; // one code prompt at a time
      const wanted = e.target.value;
      let res = Save.setUsername(wanted);
      if (res.needsCode) {
        // reserved name: only the CLAUDE code unlocks it
        this.namePrompting = true;
        const code = await promptBox(`The name ${LEADERBOARD_OWNER} is locked. Enter the code to use it.`, 'UNLOCK');
        this.namePrompting = false;
        const r = code === null ? null : (code.trim().toUpperCase() === 'CLAUDE' ? Save.redeem('CLAUDE') : { ok: false });
        if (r && r.ok) res = Save.setUsername(wanted);
        else { play('deny'); toast(code === null ? 'Name not changed.' : 'That code isn\'t right. Name not changed.'); e.target.value = Save.data.username; return; }
      }
      e.target.value = Save.data.username;
      toast(`Name set to ${Save.data.username}`);
    });
    $('sAuto').addEventListener('click', () => upd('autoShoot', !st.autoShoot));
    this.root.querySelectorAll('[data-auto]').forEach(b => b.addEventListener('click', () => upd('autoShootDelay', +b.dataset.auto)));
    $('sInv').addEventListener('change', e => { st.invertY = e.target.checked; Save.save(); });
    $('bReset')?.addEventListener('click', () => {
      // Four confirmations, then reset. Any "no" (or clicking outside) cancels.
      const steps = [
        ['Do you want to reset data?', 'YES', 'NO'],
        ['Are you sure?', 'YES', 'NO'],
        ['Are you absolutely confident?', 'YES, I AM', 'NO'],
        ['Why are you doing this, bro?', 'BECAUSE I WANT TO RESET', 'NEVERMIND'],
      ];
      (async () => {
        for (const [msg, yes, no] of steps) if (!(await confirmBox(msg, yes, no, true))) return;
        await messageBox('Fine.', 1200);
        Save.reset();
        this.actions.applySettings();
        toast('All progress has been reset');
        this.show('settings');
      })();
    });
  }

  // ------------------------------------------------------------ stats
  render_stats() {
    const s = Save.data.stats;
    const lv = Save.level;
    const toNext = Save.killsToNextLevel;
    const tab = this.statsTab === 'ranked' ? 'ranked' : 'normal';
    const hms = t => `${Math.floor(t / 3600)}h ${Math.floor(t % 3600 / 60)}m ${t % 60}s`;
    const kd = (k, d) => d ? (k / d).toFixed(2) : fmt(k);
    const rate = (w, m) => m ? Math.floor(w / m * 100) + '%' : '—'; // rounds down so any loss keeps it under 100%
    let tiles;
    if (tab === 'normal') {
      // Normal stats include what codes gave: code wins are won matches, code kills are eliminations, code coins are coins earned
      const n = Save.modeStats(false), r = Save.modeStats(true);
      const bonusWins = Save.data.bonusWins || 0;
      const matches = n.matches + bonusWins, wins = n.wins + bonusWins;
      const elims = Save.normalKills;
      tiles = [
        ['Matches played', fmt(matches)], ['Wins', fmt(wins)], ['Losses', fmt(n.losses)], ['Win rate', rate(wins, matches)],
        ['Matches left early', fmt(n.abandoned)], ['Eliminations', fmt(elims)], ['Deaths', fmt(n.deaths)], ['K/D ratio', kd(elims, n.deaths)],
        ['Coins earned', fmt(n.coinsEarned + (s.codeCoins || 0))], ['Current kill streak', fmt(n.streak)], ['Best kill streak', fmt(n.bestStreak)],
        ['Total damage dealt', fmt(n.damage)], ['Time played', hms(n.timePlayed + bonusWins * 120)], ['Level', fmt(lv)], // ~2 min per code win
      ];
    } else {
      // Ranked eliminations follow the ranked kill counter, so codes like FREE are included
      const r = Save.modeStats(true), elims = Save.data.rankedKills;
      tiles = [
        ['Ranked matches played', fmt(r.matches)], ['Ranked wins', fmt(r.wins)], ['Ranked losses', fmt(r.losses)], ['Ranked win rate', rate(r.wins, r.matches)],
        ['Ranked matches left early', fmt(r.abandoned)], ['Ranked eliminations', fmt(elims)], ['Ranked deaths', fmt(r.deaths)], ['Ranked K/D ratio', kd(elims, r.deaths)],
        ['Ranked coins earned', fmt(r.coinsEarned)], ['Current ranked kill streak', fmt(r.streak)], ['Best ranked kill streak', fmt(r.bestStreak)],
        ['Total damage dealt in ranked', fmt(r.damage)], ['Ranked time played', hms(r.timePlayed)], ['Rank', esc(Save.rank.name)],
      ];
    }
    return `${this.header('STATS')}
    <div class="panel stats">
      <div class="lvl-banner"><div class="lvl-num">LV ${lv}</div><div class="lvl-bar"><div class="xpbar big"><i style="width:${(KILLS_PER_LEVEL - toNext) / KILLS_PER_LEVEL * 100}%"></i></div><span>${toNext} more elimination${toNext === 1 ? '' : 's'} to level ${lv + 1}, or finish a match or buy a shop item</span></div></div>
      <button class="ranked-stats" id="bStatsRanks" type="button" title="View all ranks">
        ${badgeImg(Save.rank, 'rs-badge')}
        <div class="rp-body">
          <div class="sk">CURRENT RANK</div>
          ${rankName(Save.rank, 'pc-rank big')}
          <div class="rp-kills">Ranked Kills: <b>${fmt(Save.data.rankedKills)}</b> · ${Save.nextRank ? `${fmt(Save.killsToNextRank)} more for <span style="color:${Save.nextRank.color}">${Save.nextRank.name}</span>` : 'highest rank reached'}</div>
          <div class="rk-bar big"><i style="width:${Save.rankProgress * 100}%"></i></div>
        </div>
        <span class="pc-go">ALL RANKS ›</span>
      </button>
      <div class="tabs stats-tabs">${[['normal', 'NORMAL'], ['ranked', 'RANKED']].map(([k, l]) => `<button class="tab ${k === tab ? 'sel' : ''}" data-stab="${k}">${l}</button>`).join('')}</div>
      <div class="stat-grid">${tiles.map(([k, v]) => `<div class="stat-tile"><div class="sv">${v}</div><div class="sk">${k}</div></div>`).join('')}</div>
      <div class="note small">Level up: +1 for every match you finish, +1 for every ${KILLS_PER_LEVEL} eliminations, +1 for every shop item you buy.</div>
    </div>`;
  }

  bind_stats() {
    $('bStatsRanks').addEventListener('click', () => this.show('ranks', { back: 'stats' }));
    this.root.querySelectorAll('[data-stab]').forEach(b => b.addEventListener('click', () => { this.statsTab = b.dataset.stab; this.show('stats'); }));
  }

  // ------------------------------------------------------------ codes
  render_codes() {
    const used = Save.data.redeemed;
    return `${this.header('CODES')}
    <div class="panel codes">
      <h3>REDEEM A CODE</h3>
      <form class="redeem" id="redeemForm">
        <label for="redeemCode">Code</label>
        <input id="redeemCode" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Enter code" maxlength="24">
        <button class="btn primary" type="submit">REDEEM</button>
      </form>
      ${Save.data.multiRedeem ? '<div class="redeem-note">Codes can be redeemed multiple times.</div>' : ''}
      <h3>REDEEMED</h3>
      <div class="code-chips">${used.length ? used.map(c => `<span class="chip sel">${esc(c)}</span>`).join('') : '<span class="note small">No codes redeemed yet.</span>'}</div>
    </div>`;
  }
  bind_codes() {
    $('redeemForm').addEventListener('submit', e => {
      e.preventDefault();
      const r = Save.redeem($('redeemCode').value);
      play(r.ok ? 'buy' : 'deny');
      toast(r.msg);
      if (r.ok) this.show('codes');
      if (r.promotedTo) showPromotion(r.promotedTo, { rankedKills: Save.data.rankedKills });
    });
  }

  // ------------------------------------------------------------ wraps
  // Earned wraps per gun: progress from kills with that gun, and equipping unlocked ones
  render_wraps() {
    const i = this.wrapSel || 0, w = WEAPONS[i], kills = Save.weaponKills(i), cur = Save.skinFor(i);
    const list = WEAPONS.map((x, k) => {
      const n = EARNED_SKINS.filter(s => Save.owns('skin', s.id, k)).length;
      return `<div class="card wcard ${k === i ? 'sel' : ''}" data-ww="${k}"><span class="wn">${k + 1}</span><img src="${this.weaponIcons[k]}" alt=""><div class="c-name">${esc(x.name)}</div><div class="wlv">${n}/4</div></div>`;
    }).join('');
    const cards = EARNED_SKINS.map(s => {
      const has = Save.owns('skin', s.id, i), on = cur === s.id;
      const act = on ? '<button class="btn wide" disabled>✔ EQUIPPED</button>'
        : has ? `<button class="btn wide primary" data-weq="${s.id}">EQUIP</button>`
          : `<button class="btn wide" disabled>🔒 ${fmt(s.earn - kills)} MORE KILLS</button>`;
      return `<div class="wrap-card ${has ? 'has' : ''} ${on ? 'on' : ''}">
        <div class="swatch" style="${swatchStyle(s)}"></div>
        <b>${esc(s.name)}</b>
        <span>${has ? 'UNLOCKED' : `${fmt(Math.min(kills, s.earn))} / ${fmt(s.earn)} kills`}</span>
        <div class="earn-bar"><i style="width:${Math.min(100, kills / s.earn * 100)}%"></i></div>
        ${act}
      </div>`;
    }).join('');
    return `${this.header('WRAPS')}
    <div class="upgrades">
      <div class="upg-list">${list}</div>
      <div class="upg-detail panel">
        <div class="upg-top">
          <div class="preview-box short" id="pv"></div>
          <div class="upg-stats">
            <div class="upg-title">${i + 1}. ${esc(w.name)}</div>
            <div class="wraps-kills"><b>${fmt(kills)}</b> eliminations with this gun</div>
            <div class="note small">Wraps unlock on a gun at 100 (Gold), 250 (Diamond), 500 (Onyx) and 1,000 (Void) eliminations with it. They can't be bought.</div>
            ${EARNED_SKINS.some(s => s.id === cur) ? '<button class="btn" id="bUnwrap">REMOVE WRAP</button>' : ''}
          </div>
        </div>
        <div class="wrap-cards">${cards}</div>
      </div>
    </div>`;
  }
  bind_wraps() {
    const i = this.wrapSel || 0;
    const keep = () => { const sc = this.root.querySelector('.upg-list').scrollTop; this.show('wraps'); this.root.querySelector('.upg-list').scrollTop = sc; };
    this.root.querySelectorAll('[data-ww]').forEach(b => b.addEventListener('click', () => { this.wrapSel = +b.dataset.ww; keep(); }));
    this.root.querySelectorAll('[data-weq]').forEach(b => b.addEventListener('click', () => {
      if (Save.equip('skin', b.dataset.weq, i)) { play('buy'); toast(`${EARNED_SKINS.find(s => s.id === b.dataset.weq).name} wrap equipped on the ${WEAPONS[i].name}`); }
      keep();
    }));
    $('bUnwrap')?.addEventListener('click', () => { Save.equip('skin', 'default', i); toast('Wrap removed'); keep(); });
    this.preview.mount($('pv'));
    this.preview.showWeapon(i, Save.skinFor(i));
  }

  // ------------------------------------------------------------ leaderboard
  // Builds a board with the player placed where their stats beat an entry (shown on this device)
  leaderboardRows(cat) {
    const d = Save.data, owner = d.username === LEADERBOARD_OWNER;
    const rows = LEADERBOARDS[cat].map(e => ({ ...e, you: owner && e.name === LEADERBOARD_OWNER }));
    if (owner) return rows;
    const me = cat === 'ranked' ? { name: d.username, rank: Save.rank.id, value: d.rankedKills, you: true }
      : { name: d.username, value: cat === 'level' ? Save.level : Save.normalKills, you: true };
    const rankIdx = id => RANKS.findIndex(r => r.id === id);
    // strictly higher than an entry: ranked compares rank first, then ranked eliminations
    const beats = e => e.value !== null && (cat === 'ranked'
      ? rankIdx(me.rank) > rankIdx(e.rank) || (rankIdx(me.rank) === rankIdx(e.rank) && me.value > e.value)
      : me.value > e.value);
    const at = rows.findIndex(beats);
    if (at === -1) return rows;
    rows.splice(at, 0, me);
    return rows.slice(0, 10);
  }
  render_leaderboard() {
    const tab = this.lbTab || 'ranked';
    const rankById = id => RANKS.find(r => r.id === id);
    const unit = { ranked: 'ranked eliminations', level: '', kills: 'kills' }[tab];
    const val = e => e.value === null ? '<span class="lb-classified">CLASSIFIED</span>'
      : tab === 'level' ? `Level ${fmt(e.value)}` : `${fmt(e.value)} <small>${unit}</small>`;
    const rows = this.leaderboardRows(tab).map((e, i) => `<div class="lbd-row ${e.you ? 'you' : ''} ${i < 3 ? 'top' + (i + 1) : ''}">
      <div class="lbd-pos">${i + 1}</div>
      ${tab === 'ranked' ? badgeImg(rankById(e.rank), 'lbd-badge') : ''}
      <div class="lbd-name">${esc(e.name)}${e.you && Save.clanBadge ? clanLogo(Save.clanBadge, 'lbd-clan') : ''}${e.you ? ' <span class="lbd-you">YOU</span>' : ''}${tab === 'ranked' ? `<small style="color:${rankById(e.rank).color}">${rankById(e.rank).name}</small>` : ''}</div>
      <div class="lbd-val">${val(e)}</div>
    </div>`).join('');
    return `${this.header('LEADERBOARD')}
    <div class="panel lbd">
      <div class="lbd-top"><h3>🏆 TOP 10 PLAYERS</h3><span class="live-pill"><i></i>LIVE</span></div>
      <div class="tabs">${[['ranked', 'RANKED'], ['level', 'LEVEL'], ['kills', 'KILLS']].map(([k, l]) => `<button class="tab ${k === tab ? 'sel' : ''}" data-lbt="${k}">${l}</button>`).join('')}</div>
      <div class="lbd-list">${rows}</div>
    </div>`;
  }
  bind_leaderboard() {
    this.root.querySelectorAll('[data-lbt]').forEach(b => b.addEventListener('click', () => { this.lbTab = b.dataset.lbt; this.show('leaderboard'); }));
  }

  // ------------------------------------------------------------ ranks
  render_ranks(opts) {
    const back = opts?.back || 'menu';
    const d = Save.data, cur = d.rankIndex;
    const rows = RANKS.map((r, i) => {
      const state = i < cur ? 'done' : i === cur ? 'current' : i === cur + 1 ? 'next' : 'locked';
      const label = { done: '✔ UNLOCKED', current: 'YOUR RANK', next: `${fmt(Save.killsToNextRank)} TO GO`, locked: '🔒 LOCKED' }[state];
      return `<div class="rank-row ${state}" style="--rk:${r.color}">
        ${badgeImg(r, 'rr-badge')}
        <div class="rr-name">${rankName(r, 'rr-label')}</div>
        <div class="rr-req">${r.kills ? `${fmt(r.kills)} ranked kills` : 'Default rank'}</div>
        <div class="rr-state">${label}</div>
      </div>`;
    }).join('');
    return `${this.header('RANKS', back)}
    <div class="ranks">
      <img class="ranks-chart" src="images/ranks-chart.webp" alt="Ranks chart: Bronze, Silver, Gold, Diamond, Amethyst, Ruby, Emerald, Ice, Lava, Champion, Legend">
      <div class="panel ranks-side">
        ${this.playerCard(false)}
        <div class="rank-list">${rows}</div>
        <div class="note small">Ranked kills come only from ranked matches. You promote one rank at a time and never lose a rank. Every completed ranked match pays ${COIN}+${RANKED_BONUS} extra.</div>
      </div>
    </div>`;
  }

  // ------------------------------------------------------------ how to play
  render_howto() {
    return `${this.header('HOW TO PLAY')}
    <div class="howto">
      <div class="panel">
        <h3>THE RULES</h3>
        <ol class="rules-list">
          <li>You compete against <b>19 bots</b> in CHAOS ARENA.</li>
          <li>Each match lasts <b>3 minutes</b>.</li>
          <li>The first player to <b>20 eliminations</b> wins instantly.</li>
          <li>Every elimination gives the killer the <b>next weapon</b> in the 20-weapon rotation.</li>
          <li>Eliminated players <b>respawn after ~2 seconds</b> and keep their kills and weapon.</li>
          <li>Your eliminations earn <b>${COINS_PER_KILL} coins</b> each.</li>
          <li>The winner earns an extra <b>bonus based on difficulty</b> (Easy +50 up to Legend +500).</li>
          <li>Spend coins on <b>health upgrades, gun upgrades and cosmetics</b>.</li>
          <li>Join <b>clans</b> once you meet their level and rank requirements. Each clan pays coins every week and gives you its badge.</li>
          <li>Health and weapon upgrades <b>persist between matches</b>.</li>
          <li>Settings let you customise your <b>crosshair, graphics and difficulty</b>.</li>
          <li>Choose <b>Ranked</b> on the Play screen to climb from Unranked to Legend with ranked eliminations, and earn <b>${COIN}${RANKED_BONUS}</b> extra per completed match.</li>
        </ol>
        <h3>THE WEAPON ROTATION</h3>
        <div class="rotation">${WEAPONS.map((w, i) => `<div class="rot-item ${w.god ? 'god' : ''}"><span>${i + 1}</span><img src="${this.weaponIcons[i]}" alt=""><b>${esc(w.name)}</b><small>${w.dmg} dmg</small></div>`).join('')}</div>
      </div>
      <div class="panel">
        ${controlsHTML()}
        <h3>TIPS</h3>
        <ul class="tips">
          <li>Melee weapons hit hard — close the gap using cover and corners.</li>
          <li>Rockets and grenades deal area damage; aim at feet and walls.</li>
          <li>Use ramps and towers for height advantage with long-range weapons.</li>
          <li>Attacking ends your spawn protection immediately.</li>
        </ul>
      </div>
    </div>`;
  }

  // ------------------------------------------------------------ pause
  render_pause(opts) {
    if (opts.controls) return `<div class="pause panel">${controlsHTML()}<button class="btn wide" id="bBackPause">BACK</button></div>`;
    return `<div class="pause panel">
      <h2>PAUSED</h2>
      <div class="note small">The match is frozen until you resume.</div>
      <button class="btn wide primary" id="bResume">RESUME</button>
      <button class="btn wide" id="bPSettings">SETTINGS</button>
      <button class="btn wide" id="bPControls">CONTROLS</button>
      <button class="btn wide danger" id="bQuit">RETURN TO MAIN MENU</button>
    </div>`;
  }
  bind_pause(opts) {
    if (opts.controls) { $('bBackPause').addEventListener('click', () => this.show('pause')); return; }
    $('bResume').addEventListener('click', () => this.actions.resume());
    $('bPSettings').addEventListener('click', () => this.show('settings', { from: 'pause' }));
    $('bPControls').addEventListener('click', () => this.show('pause', { controls: true }));
    $('bQuit').addEventListener('click', () => {
      confirmBox('Leave the match? There is no victory or win bonus, but it won\'t count as a loss or change your win rate. Coins and kills from this match are kept.', 'LEAVE MATCH').then(ok => { if (ok) this.actions.abandon(); });
    });
  }

  // ------------------------------------------------------------ results
  render_results(r) {
    this.lastResult = r;
    const dur = `${Math.floor(r.duration / 60)}:${String(Math.floor(r.duration % 60)).padStart(2, '0')}`;
    const winnerNames = r.winners.map(w => w.name).join(' & ');
    const title = r.victory ? (r.shared ? 'SHARED VICTORY!' : 'VICTORY!') : 'MATCH OVER';
    const rows = r.ranking.map((c, i) => `<tr class="${c.isPlayer ? 'me' : ''}"><td>#${i + 1}</td><td><img src="${this.portraits[c.avatar.id]}" alt="">${r.ranked ? standingBadge(c.isPlayer ? r.rankNow : c.rank) : ''}${esc(c.name)}</td><td>${c.kills}</td><td>${c.deaths}</td><td>${Math.round(c.damage)}</td></tr>`).join('');
    return `<div class="results ${r.victory ? 'win' : 'lose'}">
      <div class="res-left">
        ${r.ranked ? '<div class="res-mode">RANKED MATCH</div>' : ''}
        <div class="res-title">${r.victory ? '🏆 ' : ''}${title}</div>
        <div class="res-sub">${r.victory ? (r.shared ? `Tied with ${esc(r.winners.filter(w => !w.isPlayer).map(w => w.name).join(' & '))}` : 'You were the first to the top!') : `Winner: <b>${esc(winnerNames)}</b> · Your rank <b>#${r.rank}</b> of 20`}</div>
        <div class="preview-box tall" id="pv"></div>
        <div class="res-winner">${r.victory ? esc(Save.data.username) : esc(r.winner.name)} · ${r.winner.kills} eliminations${r.byKills ? '' : ' (time limit)'}</div>
      </div>
      <div class="res-right">
        <div class="panel res-stats">
          <div class="rs"><span>Your eliminations</span><b>${r.kills}</b></div>
          <div class="rs"><span>Times eliminated</span><b>${r.deaths}</b></div>
          <div class="rs"><span>Damage dealt</span><b>${fmt(r.damage)}</b></div>
          <div class="rs"><span>Match duration</span><b>${dur}</b></div>
          <div class="rs"><span>Final rank</span><b>#${r.rank}</b></div>
          <div class="rs"><span>Difficulty</span><b style="color:${r.difficulty.color}">${r.difficulty.name}</b></div>
          <div class="rs coins"><span>Coins from eliminations</span><b>${COIN}${r.coinsFromKills}</b></div>
          ${r.victory ? `<div class="rs coins"><span>Difficulty win bonus</span><b>${COIN}${r.bonus}</b></div>` : ''}
          ${r.ranked ? `<div class="rs coins"><span>Ranked match bonus</span><b>${COIN}${r.rankedBonus}</b></div>` : ''}
          <div class="rs total"><span>Total coins awarded</span><b>${COIN}${r.total}</b></div>
          ${r.ranked ? `<div class="rs res-rank">${badgeImg(r.rankNow, 'rr-badge')}<span>${esc(r.rankNow.name)} · Ranked Kills ${fmt(r.rankedKills)} (+${r.kills} this match)${Save.nextRank ? ` · ${fmt(Save.killsToNextRank)} more for ${Save.nextRank.name}` : ''}</span><div class="rk-bar"><i style="width:${Save.rankProgress * 100}%"></i></div></div>` : ''}
          <div class="rs"><span>Levels gained</span><b>+${r.levels} (now LV ${r.level})</b></div>
        </div>
        <div class="panel standings"><div class="st-head">ALL ${r.ranking.length} PLAYERS · scroll for more</div><div class="st-scroll" id="standingsScroll" tabindex="0"><table><thead><tr><th>RANK</th><th>PLAYER</th><th>KILLS</th><th>DEATHS</th><th>DMG</th></tr></thead><tbody>${rows}</tbody></table></div></div>
        <div class="res-btns"><button class="btn play" id="bAgain">PLAY AGAIN</button><button class="btn" id="bMenu">MAIN MENU</button></div>
      </div>
    </div>`;
  }
  bind_results(r) {
    // bring your own row into view if it's below the visible part of the list
    const box = $('standingsScroll'), mine = box?.querySelector('tr.me');
    if (box && mine && mine.offsetTop + mine.offsetHeight > box.clientHeight) box.scrollTop = mine.offsetTop - box.clientHeight / 2;
    this.preview.mount($('pv'));
    const winAv = r.victory ? r.ranking.find(c => c.isPlayer).avatar : r.winner.avatar;
    this.preview.showAvatar(winAv, r.victory ? Save.data.victory : 'spin', null, 'default', r.victory ? Save.data.accessory : null);
    this.preview.onFirework = () => play('firework', 0.5);
    $('bAgain').addEventListener('click', () => this.show('prematch'));
    $('bMenu').addEventListener('click', () => this.show('menu'));
  }
}

// Every control in the game, shared by Settings, How to Play and the pause menu
const KEYS = [
  [['W', 'A', 'S', 'D'], 'Move (arrow keys work too)'],
  [['Mouse'], 'Aim and look around'],
  [['Left click'], 'Fire or attack. Hold to keep firing, the Bow included'],
  [['Right click'], 'Aim down sights, zoom the Sniper scope, or draw the Bow for a stronger shot'],
  [['R'], 'Reload'],
  [['Space'], 'Jump'],
  [['Shift'], 'Sprint'],
  [['C'], 'Crouch (hold); Ctrl also works'],
  [['Esc'], 'Pause menu'],
];
const TOUCH = [
  [['Left side'], 'Drag to move with the joystick'],
  [['Right side'], 'Drag to aim and look around'],
  [['FIRE'], 'Hold to shoot. Drag on it to aim while firing'],
  [['JUMP'], 'Jump'],
  [['R'], 'Reload'],
  [['C'], 'Crouch on or off'],
  [['RUN'], 'Sprint on or off'],
  [['AIM'], 'Aim down sights, Sniper scope or draw the Bow, on or off'],
  [['❚❚'], 'Pause menu'],
];
function controlsHTML(split) {
  const table = rows => `<table class="ctl">${rows.map(([keys, what]) => `<tr><td>${keys.map(k => `<kbd>${esc(k)}</kbd>`).join(' ')}</td><td>${esc(what)}</td></tr>`).join('')}</table>`;
  const a = `<h3>COMPUTER CONTROLS</h3>${table(KEYS)}`, b = `<h3>MOBILE CONTROLS</h3>${table(TOUCH)}`;
  return split ? `<div class="${isTouch ? 'dim' : ''}">${a}</div><div class="${isTouch ? '' : 'dim'}">${b}</div>` : a + b;
}

// Small rank badge in the results standings (ranked matches only)
function standingBadge(rank) {
  return rank ? `<img class="st-badge" src="${rankBadge(rank.id)}" alt="${esc(rank.name)}" title="${esc(rank.name)}">` : '';
}

function swatchStyle(s) {
  if (s.pattern) {
    const c = s.colors;
    if (s.pattern === 'stripes') return `background:repeating-linear-gradient(60deg, ${c[0]} 0 10px, ${c[1]} 10px 16px)`;
    if (s.pattern === 'checker') return `background:conic-gradient(${c[0]} 25%, ${c[1]} 0 50%, ${c[0]} 0 75%, ${c[1]} 0) 0 0/20px 20px`;
    if (s.pattern === 'lava') return `background:radial-gradient(ellipse at 30% 40%, ${c[2]} 0 6%, ${c[1]} 10%, transparent 26%), radial-gradient(ellipse at 72% 70%, ${c[1]} 0 8%, transparent 24%), linear-gradient(120deg, transparent 45%, ${c[1]} 48%, transparent 52%), ${c[0]};box-shadow:0 0 16px ${c[1]}88`;
    if (s.pattern === 'void') return `background:radial-gradient(circle at 35% 35%, ${c[2]} 0, ${c[1]} 30%, transparent 60%), radial-gradient(circle at 75% 75%, ${c[1]}, transparent 50%), ${c[0]};box-shadow:0 0 16px ${c[2]}88`;
    if (s.pattern === 'camo') return `background:radial-gradient(circle at 30% 30%, ${c[1]} 20%, transparent 21%), radial-gradient(circle at 70% 60%, ${c[2]} 22%, transparent 23%), radial-gradient(circle at 40% 80%, ${c[3]} 15%, transparent 16%), ${c[0]}`;
    return `background:linear-gradient(135deg, ${c[0]}, ${c[1]}, ${c[2]})`;
  }
  if (!s.color) return 'background:linear-gradient(135deg,#4b5a3c,#2c2f36)';
  const hex = '#' + s.color.toString(16).padStart(6, '0');
  return `background:${hex};${s.emissive ? `box-shadow:0 0 18px ${hex}` : ''}${s.metal ? ';background-image:linear-gradient(135deg,rgba(255,255,255,.5),transparent 50%)' : ''}`;
}
function paletteCss(p) { return `linear-gradient(135deg, ${p.map(c => '#' + c.toString(16).padStart(6, '0')).join(', ')})`; }

// In-page confirmation (native confirm() dialogs are blocked in some hosts)
// In-page text prompt; resolves with the text, or null if cancelled
export function promptBox(msg, okLabel = 'OK') {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'modal';
    wrap.innerHTML = `<form class="panel modal-box"><p>${esc(msg)}</p><input class="modal-input" id="promptInput" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" placeholder="Enter code"><div class="modal-btns"><button class="btn" type="button" data-a="no">CANCEL</button><button class="btn primary" type="submit">${esc(okLabel)}</button></div></form>`;
    document.body.appendChild(wrap);
    const input = wrap.querySelector('input');
    setTimeout(() => input.focus(), 30);
    const done = v => { wrap.remove(); resolve(v); };
    wrap.querySelector('form').addEventListener('submit', e => { e.preventDefault(); done(input.value); });
    wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-a="no"]')) done(null); });
  });
}

export function confirmBox(msg, okLabel = 'OK', cancelLabel = 'CANCEL', yesFirst = false) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'modal';
    const yes = `<button class="btn danger" data-a="yes">${esc(okLabel)}</button>`, no = `<button class="btn" data-a="no">${esc(cancelLabel)}</button>`;
    wrap.innerHTML = `<div class="panel modal-box"><p>${esc(msg)}</p><div class="modal-btns">${yesFirst ? yes + no : no + yes}</div></div>`;
    document.body.appendChild(wrap);
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-a]');
      if (!b && e.target !== wrap) return;
      wrap.remove();
      resolve(!!b && b.dataset.a === 'yes');
    });
  });
}

// A message with no buttons that closes itself
export function messageBox(msg, ms) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'modal';
    wrap.innerHTML = `<div class="panel modal-box"><p class="modal-big">${esc(msg)}</p></div>`;
    document.body.appendChild(wrap);
    setTimeout(() => { wrap.remove(); resolve(); }, ms);
  });
}

export function toast(msg) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('out'), 1600);
  setTimeout(() => el.remove(), 2100);
}
