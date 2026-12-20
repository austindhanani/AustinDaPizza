// ============================================================================
// User interface: main menu, HUD, the six tabs, modals, toasts and minimap.
// ============================================================================
import {
  REINDEER, REINDEER_BY_ID, RARITIES, SLEIGHS, SLEIGH_BY_ID, AVATARS, AVATAR_BY_ID, TRAILS, TRAIL_BY_ID,
  MAX_TEAM, CONFIRM_THRESHOLD, DAILY_REWARDS, MINIGAMES, MAX_REINDEER_SPEED, MAX_SLEIGH_SPEED, computeSleighSpeed,
} from './data.js';
import {
  state, bus, save, addSnowflakes, canPurchase, purchase, equipItem, equipReindeer, unequipReindeer, unequipSlot, autoFillTeam, clearTeam,
  teamIds, teamCount, sleighSpeed, dailyStatus, claimDaily as claimDailyReward, resetProgress, storageAvailable, redeemCode, christmasStatus, claimChristmas, CHRISTMAS_PRIZE,
} from './state.js';
import { sfx, applyVolumes } from './audio.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.floor(n).toLocaleString();
const SF = '<span class="sf"></span>';
const price = p => p === 0 ? 'Free' : `${SF}${fmt(p)}`;
const TABS = ['home', 'reindeer', 'sleigh', 'shop', 'settings'];
const hourNow = () => Math.floor(Date.now() / 3600000);
const minsToHour = () => { const ms = 3600000 - Date.now() % 3600000; return `${Math.floor(ms / 60000)}:${String(Math.floor(ms % 60000 / 1000)).padStart(2, '0')}`; };

export class UI {
  constructor(game) {
    this.g = game;
    this.tab = null;
    this.panelOpen = false;
    this.modalOpen = false;
    this.filters = { own: 'all', rarity: 'all' };
    this.shopTab = 'avatars';
    this.selSlot = -1;
    this.dispBal = state.snowflakes;
    this.bind();
  }

  // ---------------------------------------------------------------- binding
  bind() {
    document.querySelectorAll('#dock [data-tab], #tabs [data-tab]').forEach(b => b.addEventListener('click', () => { sfx('tab'); this.openTab(b.dataset.tab); }));
    document.querySelectorAll('#title [data-open]').forEach(b => b.addEventListener('click', () => { this.g.unlockAudio(); sfx('tab'); if (b.dataset.open === 'arcade') this.g.play(); else this.openTab(b.dataset.open); }));
    $('#playBtn').addEventListener('click', () => this.g.play());
    $('#panelClose').addEventListener('click', () => this.closePanel());
    $('#panelWrap').addEventListener('pointerdown', e => { if (e.target.id === 'panelWrap') this.closePanel(); });
    $('#modalWrap').addEventListener('pointerdown', e => { if (e.target.id === 'modalWrap' && !this.modalLocked) this.closeModal(); });
    $('#balancePill').addEventListener('click', () => this.openTab('home'));
    $('#arcadeXmas').addEventListener('click', e => { if (e.target.closest('[data-act=christmas]')) this.doChristmas(); });
    $('#arcadeGrid').addEventListener('click', e => { const c = e.target.closest('[data-game]'); if (c) { sfx('open'); this.g.arcade.open(c.dataset.game); } });
    $('#panelBody').addEventListener('click', e => this.onPanelClick(e));
    $('#panelBody').addEventListener('input', e => this.onSetting(e));
    $('#panelBody').addEventListener('keydown', e => { if (e.target.id === 'codeInput' && e.key === 'Enter') { e.preventDefault(); this.redeem(); } });
    $('#panelBody').addEventListener('change', e => this.onSetting(e));
    $('#modal').addEventListener('click', e => this.onModalClick(e));
    window.addEventListener('keydown', e => {
      if (e.code !== 'Escape' || this.g.arcade?.isOpen()) return;
      if (this.modalOpen) { if (!this.modalLocked) this.closeModal(); } else if (this.panelOpen) this.closePanel();
    });

    bus.on('snowflakes', d => this.onBalance(d));
    bus.on('purchased', () => this.refresh());
    bus.on('teamChanged', () => this.refresh());
    bus.on('equipped', () => this.refresh());
    bus.on('toast', ({ text, kind }) => this.toast(text, kind));
    bus.on('purchaseFailed', ({ reason }) => this.toast(reason, 'bad'));
    bus.on('saved', () => { const el = $('#saveStatus'); if (el) el.textContent = 'Saved ' + new Date().toLocaleTimeString(); });
    const tick = () => { this.animateBalance(0.05); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }

  // ---------------------------------------------------------------- balance
  onBalance({ delta }) {
    const el = $('#balanceDelta');
    el.textContent = (delta > 0 ? '+' : '−') + fmt(Math.abs(delta)) + ' ❄';
    el.classList.toggle('neg', delta < 0);
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    const p = $('#balancePill'); p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash');
    if (delta > 0) setTimeout(() => sfx('snowflake'), 120);
    if (this.panelOpen) this.renderTab(true);
  }
  animateBalance(dt) {
    const target = state.snowflakes;
    if (this.dispBal !== target) {
      const d = target - this.dispBal;
      this.dispBal += Math.sign(d) * Math.max(1, Math.ceil(Math.abs(d) * Math.min(1, dt * 6)));
      if (Math.sign(target - this.dispBal) !== Math.sign(d)) this.dispBal = target;
    }
    const s = fmt(this.dispBal);
    if (this._balText !== s) {
      this._balText = s;
      $('#bal').textContent = s; $('#titleBal').textContent = s;
      document.querySelectorAll('.balv').forEach(e => e.textContent = s);
    }
  }

  // ---------------------------------------------------------------- toasts / floaters
  toast(html, kind = 'info', ms = 3200) {
    const box = $('#toasts');
    while (box.children.length > 3) box.firstChild.remove();
    const t = document.createElement('div');
    t.className = 'toast ' + kind; t.innerHTML = html;
    box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, ms);
  }
  confetti() {
    const cols = ['#d4141f', '#18a04a', '#f2c94c', '#ffffff', '#3fa9ff', '#ff7ad5'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('i');
      c.className = 'confetti';
      c.style.left = (Math.random() * 100) + 'vw';
      c.style.background = cols[i % cols.length];
      c.style.animationDuration = (1.4 + Math.random() * 1.4) + 's';
      c.style.animationDelay = (Math.random() * 0.3) + 's';
      c.style.transform = `rotate(${Math.random() * 360}deg)`;
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 3200);
    }
  }

  // ---------------------------------------------------------------- panel
  openTab(tab) {
    if (!TABS.includes(tab)) tab = 'home';
    this.tab = tab;
    this.panelOpen = true;
    $('#panelWrap').classList.remove('hidden');
    document.querySelectorAll('#tabs [data-tab], #dock [data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    if (tab !== 'sleigh') this.selSlot = -1;
    this.renderTab();
    $('#panelBody').scrollTop = 0;
    this.updateBadges();
  }
  closePanel() {
    if (!this.panelOpen) return;
    this.panelOpen = false;
    this.g.preview.unmountLive();
    $('#panelWrap').classList.add('hidden');
    document.querySelectorAll('#dock [data-tab]').forEach(b => b.classList.remove('active'));
    this.tab = null;
  }
  refresh() { if (this.panelOpen) this.renderTab(true); if (this.modalOpen && this.modalRefresh) this.modalRefresh(); }

  renderTab(keepScroll = false) {
    const body = $('#panelBody');
    const sc = body.scrollTop;
    const fn = { home: this.tabHome, reindeer: this.tabReindeer, sleigh: this.tabSleigh, shop: this.tabShop, settings: this.tabSettings }[this.tab];
    if (!fn) return;
    // don't steal the live canvas from an open modal
    if (!this.modalOpen) this.g.preview.unmountLive();
    body.innerHTML = fn.call(this);
    if (keepScroll) body.scrollTop = sc;
    if (this.tab === 'sleigh' && !this.modalOpen) {
      const box = $('#rigLive');
      if (box) this.g.preview.mountLive(box, 'rig', null, { sleigh: state.sleigh, team: state.team, avatar: state.avatar });
    }
    document.querySelectorAll('.balv').forEach(e => e.textContent = fmt(this.dispBal));
  }

  thumb(kind, id) { return this.g.preview.thumb(kind, id); }

  // ---- Home --------------------------------------------------------------------
  tabHome() {
    const d = dailyStatus();
    const days = DAILY_REWARDS.map((r, i) => {
      const cls = i < d.collected ? 'claimed' : (d.claimable && i === d.dayIndex ? 'today' : '');
      return `<div class="day ${cls}"><div class="d">Day ${i + 1}</div><div class="gift">${i === 6 ? '🎄' : '🎁'}</div><div class="r">${SF}${r}</div></div>`;
    }).join('');
    const plays = Object.values(state.minigames).reduce((a, m) => a + (m.plays || 0), 0);
    return `
      ${this.christmasBanner()}
      <div class="hero">
        <div class="card welcome">
          <div class="deco">🦌</div>
          <h1>Welcome to the<br>AUG Reindeer Event!</h1>
          <p>Play Christmas minigames to earn Snowflakes, then spend them on reindeer, sleighs and Santa avatars. Build an 8-reindeer team to race faster!</p>
          <p style="margin-top:10px"><b>🎄 A limited-time Christmas event on AUG — play while it lasts!</b> Your progress saves automatically on this device.</p>
        </div>
        <div class="card bigbal">
          <div class="muted">Your Snowflakes</div>
          <div class="v">${SF}<span class="balv">${fmt(state.snowflakes)}</span></div>
          <div class="muted">Earn more from minigames and daily rewards.</div>
          <div class="row" style="margin-top:8px"><button class="btn small green" data-act="arcade">🎮 Play minigames</button><button class="btn small gold" data-act="shop" data-v="codes">🎟️ Codes</button></div>
        </div>
      </div>
      <h3 class="sub">🎁 Daily Login Rewards <small class="muted" style="font-size:14px">— ${d.claimable ? `Day ${d.dayIndex + 1} of 7` : `${d.collected} of 7 claimed`}</small></h3>
      <div class="daily">${days}</div>
      <div class="row" style="margin-top:12px">${d.claimable ? `<button class="btn gold" data-act="daily">Claim Day ${d.dayIndex + 1}: ${SF}${d.reward}</button><span class="muted">${this.dailyNote(d)}</span>` : `<span class="muted">✅ Claimed today. ${d.dayIndex === 0 ? 'You collected all 7! Day 1 starts again tomorrow.' : `Day ${d.dayIndex + 1} unlocks tomorrow — you'll have ${d.nextWindow} days to claim it.`}</span>`}</div>
      <p class="muted" style="font-size:13px;margin:8px 0 0">No streak needed: after each claim you have a few days to claim the next reward (5 days for Day 2, 4 days for Days 3–5, 5 days for Days 6 and 7). Miss a window and you start again at Day 1.</p>
      <h3 class="sub">⚡ Quick Access</h3>
      <div class="quick">
        <button class="qa" data-act="arcade"><span class="ic">🎮</span><b>Minigames</b><span>6 games to play</span></button>
        <button class="qa" data-act="tab" data-v="reindeer"><span class="ic">🦌</span><b>Reindeer</b><span>${state.reindeer.length}/18 collected</span></button>
        <button class="qa" data-act="tab" data-v="sleigh"><span class="ic">🛷</span><b>My Sleigh</b><span>${teamCount()}/8 reindeer · speed ${sleighSpeed()}</span></button>
        <button class="qa" data-act="shop" data-v="avatars"><span class="ic">🎅</span><b>Santa Avatars</b><span>${state.avatars.length}/8 owned</span></button>
        <button class="qa" data-act="shop" data-v="sleighs"><span class="ic">✨</span><b>Sleigh Models</b><span>${state.sleighs.length}/${SLEIGHS.length} unlocked</span></button>
      </div>
      <h3 class="sub">📊 Your Event Stats</h3>
      <div class="stats3">
        <div class="stat3"><b>${state.reindeer.length}/18</b><small>Reindeer</small></div>
        <div class="stat3"><b>${state.avatars.length}/8</b><small>Santa Avatars</small></div>
        <div class="stat3"><b>${state.sleighs.length}/${SLEIGHS.length}</b><small>Sleighs</small></div>
        <div class="stat3"><b>${fmt(plays)}</b><small>Minigames played</small></div>
        <div class="stat3"><b>${fmt(state.totalEarned)}</b><small>Snowflakes earned</small></div>
      </div>`;
  }

  // ---- Reindeer ---------------------------------------------------------------------
  tabReindeer() {
    const f = this.filters;
    const list = REINDEER.filter(r => (f.own === 'all' || (f.own === 'owned') === state.reindeer.includes(r.id)) && (f.rarity === 'all' || r.rarity === f.rarity));
    const chips = (k, opts) => opts.map(([v, l]) => `<button class="chip ${f[k] === v ? 'active' : ''}" data-act="filter" data-f="${k}" data-v="${v}">${l}</button>`).join('');
    return `
      <h2 class="sec">🦌 Reindeer Collection <small>${state.reindeer.length}/18 owned · Team ${teamCount()}/${MAX_TEAM}</small><span class="spacer"></span><button class="btn small gold" data-act="tab" data-v="sleigh">🛷 Manage Team</button></h2>
      <div class="toolbar">${chips('own', [['all', 'All'], ['owned', 'Owned'], ['locked', 'Not owned']])}<span style="width:10px"></span>${chips('rarity', [['all', 'Any rarity'], ...Object.keys(RARITIES).map(r => [r, r])])}</div>
      <div class="grid">${list.map(r => this.reindeerCard(r)).join('') || '<p class="muted">No reindeer match this filter.</p>'}</div>
      <p class="muted" style="margin-top:16px;font-size:14px">All 18 reindeer are available from the start. Purchases are permanent and can't be sold. Buying a reindeer adds it to your collection — equip it to add it to your sleigh team. Your fastest equipped reindeer races for you in Reindeer Racing!</p>`;
  }
  reindeerCard(r) {
    const owned = state.reindeer.includes(r.id), eq = state.team.includes(r.id);
    const rc = RARITIES[r.rarity].color;
    let act;
    if (!owned) {
      const can = state.snowflakes >= r.price;
      act = `<button class="btn small ${can ? 'green' : ''} ${can ? '' : 'disabled'}" data-act="buy" data-kind="reindeer" data-id="${r.id}">Buy ${price(r.price)}</button>`;
    } else if (eq) act = `<button class="btn small ghost" data-act="unequip" data-id="${r.id}">Unequip</button>`;
    else act = `<button class="btn small gold" data-act="equip" data-id="${r.id}">Equip</button>`;
    return `<div class="item ${owned ? '' : 'locked'} ${r.rarity === 'Mythic' ? 'mythic' : ''}" style="--rc:${rc}" data-act="detail" data-kind="reindeer" data-id="${r.id}">
      <div class="thumb"><img src="${this.thumb('reindeer', r.id)}" alt="${esc(r.name)}" draggable="false"><span class="rar">${r.rarity}</span>${eq ? '<span class="tag eq">Equipped</span>' : owned ? '<span class="tag own">Owned</span>' : `<span class="tag">🔒</span>`}</div>
      <div class="info"><div class="nm">${esc(r.name)}</div>
      <div class="spd">⚡ ${r.speed}<div class="bar ice"><i style="width:${r.speed / MAX_REINDEER_SPEED * 100}%"></i></div></div>
      <div class="act">${act}</div></div></div>`;
  }

  // ---- Sleigh ---------------------------------------------------------------------------
  tabSleigh() {
    const stat = sleighSpeed();
    const rows = ['Lead pair', 'Swing pair', 'Team pair', 'Wheel pair (closest to sleigh)'];
    let slots = '';
    for (let row = 0; row < 4; row++) {
      slots += `<div class="rowlbl">${rows[row]}</div>`;
      for (let c = 0; c < 2; c++) {
        const i = row * 2 + c, id = state.team[i];
        if (id) {
          const r = REINDEER_BY_ID[id];
          slots += `<button class="slot filled ${this.selSlot === i ? 'sel' : ''}" style="--rc:${RARITIES[r.rarity].color}" data-act="slot" data-i="${i}" title="Click to unequip"><img src="${this.thumb('reindeer', id)}" alt=""><div><div class="n">${esc(r.name)}</div><div class="s">⚡ ${r.speed} · ${r.rarity}</div></div><span class="x">✕</span><span class="num">#${i + 1}</span></button>`;
        } else slots += `<button class="slot ${this.selSlot === i ? 'sel' : ''}" data-act="slot" data-i="${i}"><div style="width:46px;height:46px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:22px;opacity:.5">＋</div><div><div class="n muted">Empty slot</div><div class="s">${this.selSlot === i ? 'Pick a reindeer below' : 'Tap to choose'}</div></div><span class="num">#${i + 1}</span></button>`;
      }
    }
    const owned = REINDEER.filter(r => state.reindeer.includes(r.id));
    const roster = owned.map(r => `<button class="rchip ${state.team.includes(r.id) ? 'on' : ''}" style="--rc:${RARITIES[r.rarity].color}" data-act="rchip" data-id="${r.id}"><img src="${this.thumb('reindeer', r.id)}" alt="">${esc(r.name)} <span class="muted">⚡${r.speed}</span></button>`).join('');
    const sl = SLEIGH_BY_ID[state.sleigh];
    return `
      <h2 class="sec">🛷 My Sleigh <small>${esc(sl.name)} · ${teamCount()}/${MAX_TEAM} reindeer</small></h2>
      <div class="sleighTop">
        <div class="livebox" id="rigLive"><div class="ov">Drag to rotate</div></div>
        <div class="card">
          <div class="muted">Combined sleigh speed</div>
          <div class="speedBig">⚡ ${stat}<small>/ ${MAX_SLEIGH_SPEED} max</small></div>
          <div class="bar ice" style="margin:8px 0 4px;height:10px"><i style="width:${stat / MAX_SLEIGH_SPEED * 100}%"></i></div>
          <div class="muted" style="font-size:13px">Every equipped reindeer adds speed — the fastest counts the most. Team speed makes your sleigh faster in Present Shooter, and your fastest reindeer runs in Reindeer Racing.</div>
          <div class="formation">${slots}</div>
          <div class="row" style="margin-top:12px"><button class="btn small gold" data-act="autofill">⚡ Auto-fill fastest</button><button class="btn small ghost" data-act="clearteam">Clear team</button></div>
        </div>
      </div>
      <h3 class="sub">Your reindeer <small class="muted" style="font-size:14px">— tap to equip / unequip${this.selSlot >= 0 ? ` (into slot #${this.selSlot + 1})` : ''}</small></h3>
      <div class="roster">${roster}</div>
      ${owned.length < 18 ? `<p class="muted" style="font-size:14px">Want more? <a href="#" data-act="tab" data-v="reindeer" style="color:var(--gold)">Visit the Reindeer Shop →</a></p>` : ''}
      <h3 class="sub">Sleigh models</h3>
      <div class="grid">${SLEIGHS.map(s => this.sleighCard(s)).join('')}</div>`;
  }
  sleighCard(s) {
    const owned = state.sleighs.includes(s.id), eq = state.sleigh === s.id;
    const can = state.snowflakes >= s.price;
    const act = !owned ? `<button class="btn small ${can ? 'green' : 'disabled'}" data-act="buy" data-kind="sleigh" data-id="${s.id}">Unlock ${price(s.price)}</button>`
      : eq ? `<button class="btn small ghost disabled">✓ Equipped</button>` : `<button class="btn small gold" data-act="equipitem" data-kind="sleigh" data-id="${s.id}">Equip</button>`;
    return `<div class="item ${owned ? '' : 'locked'}" style="--rc:${owned ? '#f2c94c' : 'rgba(255,255,255,.15)'}" data-act="detail" data-kind="sleigh" data-id="${s.id}">
      <div class="thumb"><img src="${this.thumb('sleigh', s.id)}" alt="" draggable="false"><span class="rar" style="background:#1a3a7a">${s.tier}</span>${eq ? '<span class="tag eq">Equipped</span>' : owned ? '<span class="tag own">Owned</span>' : '<span class="tag">🔒</span>'}</div>
      <div class="info"><div class="nm">${esc(s.name)}</div><div class="muted" style="font-size:13px;line-height:1.2">${esc(s.blurb)}</div><div class="act">${act}</div></div></div>`;
  }

  // ---- Shop ----------------------------------------------------------------------------
  tabShop() {
    const t = this.shopTab;
    const chips = [['avatars', '🎅 Santa Avatars'], ['sleighs', '🛷 Sleigh Models'], ['items', '✨ Christmas Items'], ['reindeer', '🦌 Reindeer'], ['codes', '🎟️ Codes']]
      .map(([v, l]) => `<button class="chip ${t === v ? 'active' : ''}" data-act="shoptab" data-v="${v}">${l}</button>`).join('');
    let content = '';
    if (t === 'avatars') {
      content = `<div class="grid">${AVATARS.map(a => {
        const owned = state.avatars.includes(a.id), eq = state.avatar === a.id, can = state.snowflakes >= a.price;
        const act = !owned ? `<button class="btn small ${can ? 'green' : 'disabled'}" data-act="buy" data-kind="avatar" data-id="${a.id}">Buy ${price(a.price)}</button>`
          : eq ? `<button class="btn small ghost disabled">✓ Wearing</button>` : `<button class="btn small gold" data-act="equipitem" data-kind="avatar" data-id="${a.id}">Wear</button>`;
        return `<div class="item ${owned ? '' : 'locked'}" style="--rc:${owned ? '#ff4d5a' : 'rgba(255,255,255,.15)'}" data-act="detail" data-kind="avatar" data-id="${a.id}">
          <div class="thumb"><img src="${this.thumb('avatar', a.id)}" alt="" draggable="false">${eq ? '<span class="tag eq">Wearing</span>' : owned ? '<span class="tag own">Owned</span>' : '<span class="tag">🔒</span>'}</div>
          <div class="info"><div class="nm">${esc(a.name)} Santa</div><div class="muted" style="font-size:13px;line-height:1.2">${esc(a.blurb)}</div><div class="act">${act}</div></div></div>`;
      }).join('')}</div>`;
    } else if (t === 'sleighs') {
      content = `<div class="grid">${SLEIGHS.map(s => this.sleighCard(s)).join('')}</div>`;
    } else if (t === 'items') {
      content = `<p class="muted" style="margin-top:0">Your trail sets the colors of the presents you launch in Present Shooter.</p><div class="grid">${TRAILS.map(tr => {
        const owned = state.trails.includes(tr.id), eq = state.trail === tr.id, can = state.snowflakes >= tr.price;
        const grad = tr.colors.map(c => '#' + c.toString(16).padStart(6, '0')).join(',');
        const act = !owned ? `<button class="btn small ${can ? 'green' : 'disabled'}" data-act="buy" data-kind="trail" data-id="${tr.id}">Buy ${price(tr.price)}</button>`
          : eq ? `<button class="btn small ghost disabled">✓ Equipped</button>` : `<button class="btn small gold" data-act="equipitem" data-kind="trail" data-id="${tr.id}">Equip</button>`;
        return `<div class="item ${owned ? '' : 'locked'}" style="--rc:${owned ? '#5fe08a' : 'rgba(255,255,255,.15)'}">
          <div class="thumb" style="display:flex;align-items:center;justify-content:center"><div style="width:70%;height:30%;border-radius:999px;background:linear-gradient(90deg,transparent,${grad});filter:blur(2px) drop-shadow(0 0 12px #fff);"></div><span style="position:absolute;font-size:44px;left:12%;top:36%">🛷</span>${eq ? '<span class="tag eq">Equipped</span>' : owned ? '<span class="tag own">Owned</span>' : '<span class="tag">🔒</span>'}</div>
          <div class="info"><div class="nm">${esc(tr.name)}</div><div class="muted" style="font-size:13px;line-height:1.2">${esc(tr.blurb)}</div><div class="act">${act}</div></div></div>`;
      }).join('')}</div>`;
    } else if (t === 'codes') {
      content = `<div class="card" style="max-width:560px">
        <h3 class="sub" style="margin-top:0">🎟️ Redeem a code</h3>
        <p class="muted" style="margin-top:0">Got a code? Type it below to claim your reward. Each code works once.</p>
        <div class="row"><input id="codeInput" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" placeholder="Enter code" aria-label="Code"
          style="flex:1;min-width:0;font:inherit;font-weight:800;font-size:18px;letter-spacing:.08em;text-transform:uppercase;padding:10px 14px;border-radius:12px;border:1.5px solid var(--line);background:var(--panel-2);color:#fff">
          <button class="btn green" data-act="redeem">Redeem</button></div>
        ${state.redeemedCodes.length ? `<p class="muted" style="margin-bottom:0;font-size:14px">Redeemed: ${state.redeemedCodes.map(esc).join(', ')}</p>` : ''}
      </div>`;
    } else {
      content = `<p class="muted" style="margin-top:0">The full reindeer collection lives in the Reindeer tab.</p><button class="btn gold" data-act="tab" data-v="reindeer">🦌 Open Reindeer Shop</button>`;
    }
    return `<h2 class="sec">🎁 North Pole Shop <small>Spend your Snowflakes — no real money, ever.</small></h2><div class="toolbar">${chips}</div>${content}`;
  }

  // ---- Settings --------------------------------------------------------------------------
  tabSettings() {
    const s = state.settings;
    const tog = (k, l, sub = '') => `<div class="set"><label>${l}${sub ? `<small>${sub}</small>` : ''}</label><button class="toggle ${s[k] ? 'on' : ''}" data-act="toggle" data-k="${k}" aria-pressed="${!!s[k]}"></button></div>`;
    const range = (k, l, min, max, step) => `<div class="set"><label>${l}<small>${Math.round(s[k] * 100)}%</small></label><input type="range" min="${min}" max="${max}" step="${step}" value="${s[k]}" data-k="${k}"></div>`;
    return `
      <h2 class="sec">⚙️ Settings</h2>
      <h3 class="sub" style="margin-top:4px">🎵 Audio</h3>
      <div class="settings">${range('musicVolume', 'Music volume', 0, 1, 0.05)}${tog('musicMuted', 'Mute music')}${range('sfxVolume', 'Sound effects volume', 0, 1, 0.05)}${tog('sfxMuted', 'Mute sound effects')}</div>
      <h3 class="sub">⌨️ Controls</h3>
      <div class="card keys">
        <span><kbd>←</kbd><kbd>→</kbd> / <kbd>A</kbd><kbd>D</kbd></span><span>Move or steer in the minigames</span>
        <span><kbd>Space</kbd></span><span>Shoot · Boost · React</span>
        <span><kbd>Esc</kbd> / <kbd>P</kbd></span><span>Pause a minigame · close menus</span>
        <span>Touch</span><span>Drag to move, tap to act, or use the on-screen buttons</span>
      </div>
      <h3 class="sub">💾 Progress</h3>
      <div class="card"><div class="row"><div><b>Automatic saving is ON.</b> <span class="muted">Everything is saved on this device after every action.</span><br><span class="muted" id="saveStatus">${state.savedAt ? 'Last saved ' + new Date(state.savedAt).toLocaleTimeString() : ''}</span>${storageAvailable() ? '' : '<br><b style="color:#ff9aa2">Your browser is blocking storage — progress may not persist.</b>'}</div><span class="spacer"></span><button class="btn small ghost" data-act="savenow">Save now</button><button class="btn small" data-act="reset">Reset progress</button></div></div>
      <p class="muted" style="font-size:13px;margin-top:16px">AUG Reindeer Event · Music: public-domain carols, synthesized live. No real-money purchases.</p>`;
  }
  onSetting(e) {
    const el = e.target; const k = el.dataset?.k;
    if (!k || el.tagName === 'BUTTON') return;
    const s = state.settings;
    if (el.type === 'range') { s[k] = parseFloat(el.value); const lab = el.parentElement.querySelector('small'); if (lab) lab.textContent = Math.round(s[k] * 100) + '%'; }
    applyVolumes();
    if (e.type === 'change') save();
  }

  // ---------------------------------------------------------------- click handling
  onPanelClick(e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const a = el.dataset.act, id = el.dataset.id, kind = el.dataset.kind;
    if (el.tagName === 'A') e.preventDefault();
    if (a !== 'detail') e.stopPropagation();
    switch (a) {
      case 'tab': sfx('tab'); this.openTab(el.dataset.v); break;
      case 'shop': sfx('tab'); this.shopTab = el.dataset.v; this.openTab('shop'); break;
      case 'shoptab': sfx('tab'); this.shopTab = el.dataset.v; this.renderTab(); break;
      case 'filter': sfx('click'); this.filters[el.dataset.f] = el.dataset.v; this.renderTab(true); break;
      case 'buy': if (e.target.closest('.btn')) this.buy(kind, id); break;
      case 'equip': this.equip(id); break;
      case 'unequip': this.unequip(id); break;
      case 'equipitem': this.equipItem(kind, id); break;
      case 'detail': if (!e.target.closest('.btn')) { sfx('open'); this.showDetail(kind, id); } break;
      case 'slot': {
        const i = +el.dataset.i;
        if (state.team[i]) { const r = REINDEER_BY_ID[state.team[i]]; unequipSlot(i); sfx('unequip'); this.toast(`${r.name} left the team`, 'info', 1800); }
        else { sfx('click'); this.selSlot = this.selSlot === i ? -1 : i; this.renderTab(true); }
        break;
      }
      case 'rchip': {
        if (state.team.includes(id)) this.unequip(id);
        else this.equip(id, this.selSlot);
        break;
      }
      case 'autofill': autoFillTeam(); sfx('equip'); break;
      case 'clearteam': clearTeam(); sfx('unequip'); break;
      case 'daily': this.doDaily(); break;
      case 'christmas': this.doChristmas(); break;
      case 'arcade': this.closePanel(); this.g.play(); break;
      case 'toggle': { const k = el.dataset.k; state.settings[k] = !state.settings[k]; el.classList.toggle('on'); save(); applyVolumes(); sfx('click'); break; }
      case 'redeem': this.redeem(); break;
      case 'savenow': save(); this.toast('💾 Progress saved!', 'good'); break;
      case 'reset': this.confirmReset(); break;
    }
  }

  buy(kind, id) {
    const chk = canPurchase(kind, id);
    if (!chk.ok) { sfx('error'); this.toast(chk.reason, 'bad'); return; }
    const item = chk.item;
    const go = () => {
      const r = purchase(kind, id);
      if (!r.ok) { sfx('error'); return; }
      sfx(kind === 'avatar' ? 'avatar' : 'purchase');
      this.confetti();
      const tail = kind === 'reindeer' ? (teamCount() < MAX_TEAM ? ' Equip it to add it to your sleigh!' : '') : kind === 'avatar' ? ' Tap “Wear” to put it on.' : kind === 'sleigh' ? ' Tap “Equip” to ride it.' : '';
      this.toast(`🎉 <b>${esc(item.name)}</b> unlocked!${tail}`, 'good', 4000);
    };
    if (item.price >= CONFIRM_THRESHOLD) this.confirmPurchase(kind, item, go);
    else go();
  }
  redeem() {
    const el = $('#codeInput');
    const r = redeemCode(el ? el.value : '');
    if (!r.ok) { sfx('error'); this.toast(esc(r.reason), 'bad'); el?.focus(); return; }
    if (r.action === 'completeEverything') {
      // top reward of every minigame (once per hour) + today's daily reward
      const d = claimDailyReward();
      let mg = 0;
      if (state.codeMinigameHour !== hourNow()) {
        state.codeMinigameHour = hourNow();
        for (const m of MINIGAMES) { const st = state.minigames[m.id] || (state.minigames[m.id] = { plays: 0 }); st.plays = (st.plays || 0) + 1; mg += m.reward; }
        addSnowflakes(mg, 'minigame'); // also saves
      }
      const done = [];
      if (mg) done.push(`all ${MINIGAMES.length} minigame rewards`);
      if (d.ok) done.push('the daily reward');
      const total = mg + (d.ok ? d.reward : 0);
      if (!done.length) { sfx('error'); this.toast(`Already claimed! Minigame rewards come back in ${minsToHour()}; the daily reward resets tomorrow.`, 'info', 5000); return; }
      if (el) el.value = '';
      sfx('quest'); this.confetti();
      this.toast(`🎟️ Code ${esc(r.code)}: ${done.join(' and ')}! +${fmt(total)} ${SF}`, 'good', 5500);
      this.updateBadges();
      this.renderTab(true);
      return;
    }
    sfx('daily'); this.confetti();
    this.toast(`🎟️ Code ${esc(r.code)} redeemed! +${fmt(r.reward)} ${SF}`, 'good', 5000);
    this.renderTab(true);
  }
  equip(id, slot = -1) {
    const r = equipReindeer(id, slot);
    if (!r.ok) { sfx('error'); this.toast(r.reason, 'bad'); return; }
    sfx('equip'); this.selSlot = -1;
    this.toast(`🦌 ${REINDEER_BY_ID[id].name} joined your team! (${teamCount()}/${MAX_TEAM})`, 'good', 2000);
  }
  unequip(id) {
    const r = unequipReindeer(id);
    if (r.ok) { sfx('unequip'); this.toast(`${REINDEER_BY_ID[id].name} left the team (${teamCount()}/${MAX_TEAM})`, 'info', 1800); }
  }
  equipItem(kind, id) {
    const r = equipItem(kind, id);
    if (!r.ok) { sfx('error'); return; }
    sfx('equip');
    const name = { sleigh: SLEIGH_BY_ID, avatar: AVATAR_BY_ID, trail: TRAIL_BY_ID }[kind][id].name;
    this.toast(`✨ ${name}${kind === 'avatar' ? ' Santa' : ''} equipped!`, 'good', 2000);
  }
  doDaily() {
    const r = claimDailyReward();
    if (!r.ok) { this.toast(r.reason, 'info'); return; }
    sfx('daily'); this.confetti();
    this.toast(`🎁 Daily reward: +${r.reward} ${SF}!`, 'good');
    this.refresh();
    if (this.modalKind === 'daily') this.closeModal();
  }

  // ---------------------------------------------------------------- modals
  openModal(html, { wide = false, kind = '', refresh = null, locked = false } = {}) {
    this.modalOpen = true; this.modalKind = kind; this.modalRefresh = refresh; this.modalLocked = locked;
    const m = $('#modal');
    m.className = wide ? 'wide' : '';
    m.innerHTML = (locked ? '' : '<button class="mclose" data-mact="close">✕</button>') + html;
    $('#modalWrap').classList.remove('hidden');
  }
  closeModal() {
    if (!this.modalOpen) return;
    this.modalOpen = false; this.modalKind = ''; this.modalRefresh = null;
    this.g.preview.unmountLive();
    $('#modalWrap').classList.add('hidden');
    $('#modal').innerHTML = '';
    if (this.panelOpen && this.tab === 'sleigh') this.renderTab(true);
    const after = this.onModalClose; this.onModalClose = null; after?.(); // a callback may chain another popup
  }
  onModalClick(e) {
    const el = e.target.closest('[data-mact]');
    if (!el) return;
    const a = el.dataset.mact;
    if (a === 'close') { this.closeModal(); return; }
    if (a === 'confirm') { const fn = this.pendingConfirm; this.pendingConfirm = null; this.closeModal(); fn?.(); return; }
    if (a === 'buy') this.buy(el.dataset.kind, el.dataset.id);
    if (a === 'equip') this.equip(el.dataset.id);
    if (a === 'unequip') this.unequip(el.dataset.id);
    if (a === 'equipitem') this.equipItem(el.dataset.kind, el.dataset.id);
    if (a === 'daily') this.doDaily();
    if (a === 'christmas') this.doChristmas();
  }

  confirmPurchase(kind, item, onYes) {
    const img = kind === 'trail' ? '' : `<img src="${this.thumb(kind, item.id)}" alt="">`;
    const label = kind === 'avatar' ? `${item.name} Santa` : item.name;
    this.pendingConfirm = onYes;
    sfx('open');
    this.openModal(`<h2>Confirm purchase</h2><p class="muted">This is an expensive item — please confirm.</p>
      <div class="confirmItem">${img}<div><div style="font-size:22px;font-weight:800">${esc(label)}</div><div class="muted">${{ reindeer: 'Reindeer · ' + (item.rarity || ''), sleigh: 'Sleigh model', avatar: 'Santa avatar', trail: 'Sleigh trail' }[kind]}</div><div class="price" style="font-size:22px;margin-top:4px">${SF}${fmt(item.price)}</div></div></div>
      <div class="kv"><b>Your balance</b><span class="price">${SF}${fmt(state.snowflakes)}</span><b>After purchase</b><span class="price">${SF}${fmt(state.snowflakes - item.price)}</span></div>
      <div class="mactions"><button class="btn ghost" data-mact="close">Cancel</button><button class="btn green" data-mact="confirm">Buy for ${SF}${fmt(item.price)}</button></div>`, { kind: 'confirm' });
  }

  confirmReset() {
    this.pendingConfirm = () => {
      this.pendingConfirm = () => { resetProgress(); location.reload(); };
      this.openModal(`<h2>Are you absolutely sure?</h2><p>All Snowflakes, reindeer, sleighs, avatars and minigame records will be permanently erased.</p><div class="mactions"><button class="btn ghost" data-mact="close">Keep my progress</button><button class="btn" data-mact="confirm">Erase everything</button></div>`);
    };
    this.openModal(`<h2>Reset progress?</h2><p class="muted">This deletes your saved progress on this device. Settings are kept.</p><div class="mactions"><button class="btn ghost" data-mact="close">Cancel</button><button class="btn" data-mact="confirm">Continue</button></div>`);
  }

  showDetail(kind, id) {
    const render = () => {
      let title, info, act, rc = '#f2c94c';
      if (kind === 'reindeer') {
        const r = REINDEER_BY_ID[id]; rc = RARITIES[r.rarity].color;
        const owned = state.reindeer.includes(id), eq = state.team.includes(id);
        const slot = state.team.indexOf(id);
        const withIt = eq ? sleighSpeed() : computeSleighSpeed([...teamIds(), id]);
        title = r.name;
        info = `<div class="kv"><b>Rarity</b><span><span class="rbadge" style="--rc:${rc}">${r.rarity}</span></span>
          <b>Speed</b><span>⚡ ${r.speed} <div class="bar ice" style="display:inline-block;width:120px;vertical-align:middle;margin-left:6px"><i style="width:${r.speed / MAX_REINDEER_SPEED * 100}%"></i></div></span>
          <b>Price</b><span class="price">${price(r.price)}</span>
          <b>Status</b><span>${eq ? `✅ On your team (slot #${slot + 1})` : owned ? '✓ Owned' : '🔒 Not owned'}</span>
          ${!eq && teamCount() < MAX_TEAM ? `<b>Team speed</b><span>${sleighSpeed()} → <b style="color:var(--green-l)">${withIt}</b> if equipped</span>` : ''}</div>
          <p class="muted">${esc(r.blurb)}</p>`;
        act = !owned ? `<button class="btn green" data-mact="buy" data-kind="reindeer" data-id="${id}">Buy for ${price(r.price)}</button>`
          : eq ? `<button class="btn ghost" data-mact="unequip" data-id="${id}">Unequip</button>` : `<button class="btn gold" data-mact="equip" data-id="${id}">Equip to sleigh</button>`;
      } else if (kind === 'sleigh') {
        const s = SLEIGH_BY_ID[id]; const owned = state.sleighs.includes(id), eq = state.sleigh === id;
        title = s.name;
        info = `<div class="kv"><b>Tier</b><span>${s.tier}</span><b>Price</b><span class="price">${price(s.price)}</span><b>Status</b><span>${eq ? '✅ Equipped' : owned ? '✓ Owned' : '🔒 Locked'}</span></div><p class="muted">${esc(s.blurb)}</p><p class="muted" style="font-size:13px">Sleigh models are cosmetic — your speed comes from your reindeer team.</p>`;
        act = !owned ? `<button class="btn green" data-mact="buy" data-kind="sleigh" data-id="${id}">Unlock for ${price(s.price)}</button>` : eq ? `<button class="btn ghost disabled">✓ Equipped</button>` : `<button class="btn gold" data-mact="equipitem" data-kind="sleigh" data-id="${id}">Equip</button>`;
      } else {
        const a = AVATAR_BY_ID[id]; const owned = state.avatars.includes(id), eq = state.avatar === id; rc = '#ff4d5a';
        title = a.name + ' Santa';
        info = `<div class="kv"><b>Type</b><span>Santa avatar</span><b>Price</b><span class="price">${price(a.price)}</span><b>Status</b><span>${eq ? '✅ Wearing' : owned ? '✓ Owned' : '🔒 Not owned'}</span></div><p class="muted">${esc(a.blurb)}</p>`;
        act = !owned ? `<button class="btn green" data-mact="buy" data-kind="avatar" data-id="${id}">Buy for ${price(a.price)}</button>` : eq ? `<button class="btn ghost disabled">✓ Wearing</button>` : `<button class="btn gold" data-mact="equipitem" data-kind="avatar" data-id="${id}">Wear</button>`;
      }
      return `<div class="detail"><div class="livebox" id="detailLive" style="background:radial-gradient(ellipse at 50% 70%, color-mix(in srgb, ${rc} 35%, #2a3480), #141b48 75%)"><div class="ov">Drag to rotate</div></div>
        <div><h2>${esc(title)}</h2>${info}<div class="mactions" style="justify-content:flex-start">${act}</div></div></div>`;
    };
    const mount = () => { const box = $('#detailLive'); if (box) this.g.preview.mountLive(box, kind, id); };
    this.openModal(render(), { wide: true, kind: 'detail', refresh: () => { this.g.preview.unmountLive(); $('#modal').innerHTML = '<button class="mclose" data-mact="close">✕</button>' + render(); mount(); } });
    mount();
  }

  christmasBanner() {
    const c = christmasStatus();
    const action = c.claimable ? `<button class="btn gold" data-act="christmas">🎁 Claim ${SF}${fmt(CHRISTMAS_PRIZE)}</button>`
      : c.isChristmas ? `<b style="color:var(--green-l)">✅ Claimed</b>` : '';
    return `<div class="xmas"><span class="xi">🎄</span><div class="xt">${!c.isChristmas ? 'Log in on December 25th for a grand prize of 5,000 snowflakes!' : c.claimed ? '<b>Merry Christmas!</b> You claimed your grand prize of 5,000 snowflakes.' : '<b>Merry Christmas!</b> Your grand prize of 5,000 snowflakes is ready!'}</div>${action}</div>`;
  }
  doChristmas() {
    const r = claimChristmas();
    if (!r.ok) { this.toast(esc(r.reason), 'info'); return; }
    sfx('daily'); this.confetti(); setTimeout(() => this.confetti(), 600);
    this.toast(`🎄 Merry Christmas! +${fmt(r.reward)} ${SF}`, 'good', 5000);
    if (this.modalKind === 'christmas') this.closeModal();
    this.refresh(); this.renderArcade?.();
  }
  /** On Christmas Day, pop up the grand prize. Returns true if shown. */
  showChristmas() {
    if (!christmasStatus().claimable) return false;
    this.openModal(`<div style="text-align:center"><div style="font-size:64px">🎄🎅🎁</div><h2>Merry Christmas!</h2>
      <p class="muted">It's December 25th — here's your grand prize for playing the AUG Reindeer Event.</p>
      <div style="font-size:40px;font-weight:800;margin:10px 0" class="price">${SF}${fmt(CHRISTMAS_PRIZE)}</div></div>
      <div class="mactions" style="justify-content:center"><button class="btn gold big" data-mact="christmas">Claim 5,000 Snowflakes</button></div>`, { kind: 'christmas' });
    return true;
  }

  /** One line about the claim window for the reward that is ready now. */
  dailyNote(d) {
    if (d.expired) return 'Your last window ran out, so you\'re back at Day 1.';
    if (d.dayIndex === 0) return 'Claim it to unlock Day 2.';
    if (d.daysLeft <= 0) return '⏳ Last day to claim it!';
    return `⏳ ${d.daysLeft + 1} days left to claim it (including today).`;
  }

  showDaily() {
    const d = dailyStatus();
    if (!d.claimable) return false;
    const days = DAILY_REWARDS.map((r, i) => `<div class="day ${i < d.collected ? 'claimed' : i === d.dayIndex ? 'today' : ''}"><div class="d">Day ${i + 1}</div><div class="gift">${i === 6 ? '🎄' : '🎁'}</div><div class="r">${SF}${r}</div></div>`).join('');
    this.openModal(`<div style="text-align:center"><div style="font-size:54px">🎁</div><h2>Daily Login Reward</h2><p class="muted">Day ${d.dayIndex + 1} of 7 · ${this.dailyNote(d)}</p></div>
      <div class="daily" style="margin:16px 0">${days}</div>
      <div class="mactions" style="justify-content:center"><button class="btn gold big" data-mact="daily">Claim ${SF}${d.reward}</button></div>`, { wide: true, kind: 'daily' });
    return true;
  }

  // ---------------------------------------------------------------- minigame arcade screen
  showArcade() {
    this.closePanel();
    $('#arcade').classList.remove('hidden');
    this.renderArcade();
    this.updateBadges();
  }
  renderArcade() {
    const best = (m) => {
      const st = state.minigames[m.id] || {};
      if (st.best == null || (st.best === 0 && m.id !== 'pong')) return 'Not played yet';
      if (m.id === 'pong') return st.best ? `Beaten: ${['', 'Easy', 'Medium', 'Hard'][st.best]}` : 'No wins yet';
      if (m.id === 'race') return Number.isInteger(st.best) && st.best >= 1 && st.best <= 3 ? `Won: ${['', 'Easy', 'Medium', 'Hard'][st.best]}` : 'No wins yet';
      return 'Best: ' + st.best + ({ maze: 's', reaction: ' ms' }[m.id] || '');
    };
    $('#arcadeXmas').innerHTML = this.christmasBanner();
    $('#arcadeGrid').innerHTML = MINIGAMES.map(m => `<button class="agame" data-game="${m.id}" style="--gc:${m.color}">
      <span class="agi">${m.icon}</span><b>${m.name}</b><span class="agd">${esc(m.desc)}</span>
      <span class="agr">🏆 ${m.rewards}</span><span class="agb">${best(m)}</span><span class="btn small green">▶ Play</span></button>`).join('');
  }

  updateBadges() {
    const d = dailyStatus().claimable ? 1 : 0;
    document.querySelectorAll('[data-tab=home]').forEach(b => { b.querySelector('.badge')?.remove(); if (d) b.insertAdjacentHTML('beforeend', `<i class="badge" style="background:var(--gold);color:#3a2400">!</i>`); });
  }
}
