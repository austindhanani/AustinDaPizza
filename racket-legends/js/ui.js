// DOM UI: menus, shops, settings, profile, in-game HUD, pause, and results.
import { RACKETS, SKINS, RARITY_COLORS, DIFFICULTY, MATCH_LENGTHS, racketById, skinById } from './data.js';
import { save, persist, resetSave } from './save.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

const SCREENS = ['menu', 'play', 'rackets', 'skins', 'settings', 'profile', 'codes'];

// Redeemable codes. Each one works once per player.
const CODES = {
  AUSTIN: { coins: 120000, desc: '120,000 coins' },
  '0308': { coins: 30000, powerBoost: true, desc: '30,000 coins + 50% faster power meter' },
};

// Phones and tablets: the browser's own mobile flag, a mobile user agent, or an iPad
// (which reports itself as a Mac with a touchscreen). Touchscreen laptops don't count.
function isMobileDevice() {
  if (navigator.userAgentData && navigator.userAgentData.mobile) return true;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile|Silk|Kindle|BlackBerry|Opera Mini|IEMobile/i.test(ua)) return true;
  return /Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export class UI {
  constructor(app) {
    this.app = app;
    if (!MATCH_LENGTHS[save.settings.matchLength]) save.settings.matchLength = 'quick';
    this.thumbs = { skins: {}, rackets: {} };
    this.current = null;
    this.preview = { skin: save.skin, racket: save.racket };
    this.lastPower = -1;

    $$('[data-goto]').forEach((b) => b.addEventListener('click', () => { this.app.audio.click(); this.show(b.dataset.goto); }));
    $('#start-btn').addEventListener('click', () => this.startMatch());
    $('#pause-btn').addEventListener('click', () => this.app.game.togglePause(true));
    $('#resume-btn').addEventListener('click', () => { this.app.audio.click(); this.app.game.togglePause(false); });
    $('#quit-btn').addEventListener('click', () => {
      this.confirm('Quit this match? You will not earn coins for it.', () => this.app.quitMatch());
    });
    $('#pause-settings-btn').addEventListener('click', () => {
      const order = ['broadcast', 'close', 'dynamic'];
      save.settings.camera = order[(order.indexOf(save.settings.camera) + 1) % order.length];
      persist();
      this.syncPause();
    });
    $('#pause-sound-btn').addEventListener('click', () => {
      save.settings.sound = !save.settings.sound;
      persist();
      this.app.audio.applyVolumes();
      this.syncPause();
    });
    $('#rematch-btn').addEventListener('click', () => { this.app.audio.click(); this.startMatch(); });
    $('#menu-btn').addEventListener('click', () => { this.app.audio.click(); this.app.quitMatch(); });
    $('#reset-btn').addEventListener('click', () => this.confirm('Reset ALL coins, unlocks and stats?', () => {
      resetSave();
      this.app.applySettings(true);
      this.refreshAll();
      this.applyTouchMode();
      this.show('menu');
    }));

    // On-screen controls: Auto = phones and tablets only, or forced On/Off in Settings.
    this.applyTouchMode();

    this.buildPlay();
    this.buildSettings();
    $('#code-form').addEventListener('submit', (e) => { e.preventDefault(); this.redeem($('#code-input').value); });
  }

  applyTouchMode() {
    const m = save.settings.touchControls;
    document.body.classList.toggle('touch', m === 'on' || (m !== 'off' && isMobileDevice()));
  }

  // ------------------------------------------------------------- navigation

  show(name) {
    if (this.current === 'rackets' || this.current === 'skins') {
      this.preview = { skin: save.skin, racket: save.racket };
      this.app.menu.setPreview(save.skin, save.racket);
    }
    this.current = name;
    for (const s of SCREENS) $(`#screen-${s}`).classList.toggle('show', s === name);
    const inGame = name === 'game';
    $('#topbar').classList.toggle('hidden', inGame);
    $('#hud').classList.toggle('hidden', !inGame);
    document.body.classList.toggle('in-game', inGame);
    if (!inGame) {
      $('#pause').classList.add('hidden');
      $('#results').classList.add('hidden');
    }
    if (name === 'rackets') this.buildRackets();
    if (name === 'skins') this.buildSkins();
    if (name === 'profile') this.buildProfile();
    if (name === 'settings') this.syncSettings();
    if (name === 'codes') this.buildCodes();
    if (name === 'menu') this.buildMenuEquip();
    this.refreshTopbar();
  }

  setThumbs(t) { this.thumbs = t; this.refreshAll(); }

  refreshAll() {
    this.refreshTopbar();
    this.buildMenuEquip();
    if (this.current === 'rackets') this.buildRackets();
    if (this.current === 'skins') this.buildSkins();
    if (this.current === 'profile') this.buildProfile();
    this.buildPlay();
    this.syncSettings();
  }

  refreshTopbar(bump = false) {
    $('#coin-count').textContent = save.coins.toLocaleString();
    $('#chip-name').textContent = save.name;
    const img = this.thumbs.skins[save.skin];
    if (img) $('#chip-avatar').src = img;
    if (bump) {
      const c = $('.coins');
      c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
    }
  }

  buildMenuEquip() {
    const r = racketById(save.racket), s = skinById(save.skin);
    $('#menu-equip').innerHTML = `
      <div class="eq"><img src="${this.thumbs.skins[s.id] || ''}" alt=""><div><small>AVATAR</small><b>${esc(s.name)}</b></div></div>
      <div class="eq"><img src="${this.thumbs.rackets[r.id] || ''}" alt=""><div><small>RACKET</small><b>${esc(r.name)}</b></div></div>`;
  }

  confirm(text, yes) {
    $('#modal-text').textContent = text;
    $('#modal').classList.remove('hidden');
    const close = () => $('#modal').classList.add('hidden');
    $('#modal-yes').onclick = () => { close(); yes(); };
    $('#modal-no').onclick = close;
  }

  // ------------------------------------------------------------- play setup

  buildPlay() {
    const st = save.settings;
    const modes = $('#mode-list');
    modes.innerHTML = '';
    const blurbs = { 1: 'Duel', 2: 'Doubles', 3: 'Trios', 4: 'Squads', 5: 'Mayhem' };
    for (let n = 1; n <= 5; n++) {
      const b = document.createElement('button');
      b.className = 'mode' + (st.mode === n ? ' sel' : '');
      const col = (cls) => `<div class="${cls}">${'<i></i>'.repeat(n)}</div>`;
      b.innerHTML = `<span class="mv">${n}v${n}</span><span class="dots">${col('a')}<span class="vs">VS</span>${col('b')}</span><small>${blurbs[n]}</small>`;
      b.addEventListener('click', () => { st.mode = n; persist(); this.app.audio.click(); this.buildPlay(); });
      modes.appendChild(b);
    }
    const seg = (el, items, key) => {
      el.innerHTML = '';
      for (const [k, v] of Object.entries(items)) {
        const b = document.createElement('button');
        b.className = st[key] === k ? 'sel' : '';
        b.innerHTML = `${esc(v.label)}${v.desc ? `<small>${esc(v.desc)}</small>` : ''}`;
        b.addEventListener('click', () => { st[key] = k; persist(); this.app.audio.click(); this.buildPlay(); });
        el.appendChild(b);
      }
    };
    const diffs = {};
    for (const [k, v] of Object.entries(DIFFICULTY)) diffs[k] = { label: v.label, desc: `Coins ×${v.coinMul}` };
    seg($('#diff-seg'), diffs, 'difficulty');
    seg($('#len-seg'), MATCH_LENGTHS, 'matchLength');
  }

  startMatch() {
    const st = save.settings;
    $('#results').classList.add('hidden');
    this.app.startMatch({ teamSize: st.mode, difficulty: st.difficulty, matchLength: st.matchLength });
  }

  // ------------------------------------------------------------- shops

  statBars(stats) {
    return `<div class="stats">${['power', 'control', 'spin', 'speed'].map((k) =>
      `<span>${k[0].toUpperCase() + k.slice(1)}</span><div class="bar"><i style="width:${stats[k] * 10}%"></i></div>`).join('')}</div>`;
  }

  shopCard(item, kind) {
    const owned = (kind === 'racket' ? save.ownedRackets : save.ownedSkins).includes(item.id);
    const equipped = (kind === 'racket' ? save.racket : save.skin) === item.id;
    const previewing = (kind === 'racket' ? this.preview.racket : this.preview.skin) === item.id;
    const img = (kind === 'racket' ? this.thumbs.rackets : this.thumbs.skins)[item.id];
    const card = document.createElement('div');
    card.className = 'card' + (equipped ? ' equipped' : '') + (previewing && !equipped ? ' previewing' : '');
    let btn;
    if (equipped) btn = '<button class="btn small act green" disabled>EQUIPPED</button>';
    else if (owned) btn = '<button class="btn small act" data-do="equip">EQUIP</button>';
    else {
      const afford = save.coins >= item.price;
      btn = afford
        ? `<button class="btn small act primary" data-do="buy">BUY <i class="price"><i class="coin-ico"></i>${item.price.toLocaleString()}</i></button>`
        : `<button class="btn small act" disabled>🔒 <i class="price"><i class="coin-ico"></i>${item.price.toLocaleString()}</i></button>`;
    }
    const extra = kind === 'racket'
      ? `${this.statBars(item.stats)}<div class="move">⚡ <b>${esc(item.move.name)}</b><br>${esc(item.move.desc)}</div>`
      : `<div class="desc">${esc(item.desc)}</div>`;
    card.innerHTML = `
      ${equipped ? '<span class="badge">EQUIPPED</span>' : ''}
      <div class="thumb">${img ? `<img src="${img}" alt="">` : ''}</div>
      <div class="rarity" style="color:${RARITY_COLORS[item.rarity]}">${item.rarity}</div>
      <div class="nm">${esc(item.name)}</div>
      ${extra}
      ${btn}`;
    card.addEventListener('click', (e) => {
      const act = e.target.closest('[data-do]');
      if (act && !act.disabled) {
        e.stopPropagation();
        if (act.dataset.do === 'buy') this.buy(item, kind);
        else this.equip(item, kind);
        return;
      }
      this.app.audio.click();
      if (kind === 'racket') this.preview.racket = item.id; else this.preview.skin = item.id;
      this.app.menu.setPreview(this.preview.skin, this.preview.racket);
      kind === 'racket' ? this.buildRackets() : this.buildSkins();
    });
    return card;
  }

  buy(item, kind) {
    if (save.coins < item.price) { this.app.audio.error(); return; }
    save.coins -= item.price;
    (kind === 'racket' ? save.ownedRackets : save.ownedSkins).push(item.id);
    this.app.audio.buy();
    this.equip(item, kind, true);
    this.refreshTopbar(true);
  }

  equip(item, kind, silent = false) {
    if (kind === 'racket') save.racket = item.id; else save.skin = item.id;
    persist();
    if (!silent) this.app.audio.coin();
    this.preview = { skin: save.skin, racket: save.racket };
    this.app.menu.setPreview(save.skin, save.racket);
    kind === 'racket' ? this.buildRackets() : this.buildSkins();
    this.refreshTopbar();
  }

  buildRackets() {
    const el = $('#racket-cards');
    el.innerHTML = '';
    RACKETS.forEach((r) => el.appendChild(this.shopCard(r, 'racket')));
  }

  buildSkins() {
    const el = $('#skin-cards');
    el.innerHTML = '';
    SKINS.forEach((s) => el.appendChild(this.shopCard(s, 'skin')));
  }

  // ------------------------------------------------------------- settings

  buildSettings() {
    const segs = {
      quality: { low: 'Low', medium: 'Medium', high: 'High' },
      camera: { broadcast: 'Broadcast', close: 'Close', dynamic: 'Dynamic' },
      touchControls: { auto: 'Auto', on: 'On', off: 'Off' },
    };
    $$('[data-seg]').forEach((el) => {
      const key = el.dataset.seg;
      el.innerHTML = '';
      for (const [k, label] of Object.entries(segs[key])) {
        const b = document.createElement('button');
        b.dataset.val = k;
        b.textContent = label;
        b.addEventListener('click', () => {
          save.settings[key] = k; persist();
          this.app.audio.click();
          this.syncSettings();
          this.applyTouchMode();
          this.app.applySettings(key === 'quality');
        });
        el.appendChild(b);
      }
    });
    $$('[data-set]').forEach((inp) => {
      const key = inp.dataset.set;
      inp.addEventListener('input', () => {
        save.settings[key] = inp.type === 'checkbox' ? inp.checked : parseFloat(inp.value);
        persist();
        this.app.applySettings(key === 'shadows');
        if (inp.type === 'checkbox') this.app.audio.click();
      });
    });
    this.syncSettings();
  }

  syncSettings() {
    $$('[data-set]').forEach((inp) => {
      const v = save.settings[inp.dataset.set];
      if (inp.type === 'checkbox') inp.checked = !!v; else inp.value = v;
    });
    $$('[data-seg]').forEach((el) => {
      el.querySelectorAll('button').forEach((b) => b.classList.toggle('sel', save.settings[el.dataset.seg] === b.dataset.val));
    });
  }

  // ------------------------------------------------------------- codes

  redeem(raw) {
    const code = raw.trim().toUpperCase();
    const msg = $('#code-msg');
    const c = CODES[code];
    if (!code) return;
    if (!c) { msg.textContent = 'That code doesn\'t exist. Check the spelling and try again.'; msg.className = 'code-msg bad'; this.app.audio.error(); return; }
    if (save.redeemedCodes.includes(code)) { msg.textContent = `You've already redeemed ${code}.`; msg.className = 'code-msg bad'; this.app.audio.error(); return; }
    save.redeemedCodes.push(code);
    save.coins += c.coins;
    if (c.powerBoost) save.perks.powerBoost = true;
    persist();
    msg.textContent = `Redeemed ${code}: ${c.desc}!`;
    msg.className = 'code-msg ok';
    $('#code-input').value = '';
    this.app.audio.buy();
    this.refreshTopbar(true);
    this.buildCodes();
  }

  buildCodes() {
    const list = $('#code-list');
    if (!save.redeemedCodes.length) { list.textContent = 'No codes redeemed yet.'; return; }
    list.innerHTML = save.redeemedCodes.map((k) => `<div class="code-item"><b>${esc(k)}</b><span>${esc(CODES[k] ? CODES[k].desc : '')}</span></div>`).join('');
  }

  // ------------------------------------------------------------- profile

  buildProfile() {
    const s = save.stats;
    const r = racketById(save.racket), sk = skinById(save.skin);
    const xp = s.wins * 100 + s.matches * 40 + s.pointsWon * 2;
    const level = Math.floor(Math.sqrt(xp / 50)) + 1;
    const title = level >= 20 ? 'LEGEND' : level >= 12 ? 'CHAMPION' : level >= 6 ? 'PRO' : 'ROOKIE';
    const winRate = s.matches ? Math.round((s.wins / s.matches) * 100) : 0;
    const stat = (v, l) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`;
    $('#profile-body').innerHTML = `
      <div class="prof-head">
        <img src="${this.thumbs.skins[sk.id] || ''}" alt="">
        <div style="flex:1">
          <input id="name-input" maxlength="14" value="${esc(save.name)}" aria-label="Player name">
          <div class="lvl">LEVEL ${level} · ${title}</div>
        </div>
      </div>
      <h3>Equipped</h3>
      <div class="equip-row">
        <div class="equip-box"><img src="${this.thumbs.rackets[r.id] || ''}" alt=""><div><small>RACKET</small><b>${esc(r.name)}</b><div class="mv">⚡ ${esc(r.move.name)}</div></div></div>
        <div class="equip-box"><img src="${this.thumbs.skins[sk.id] || ''}" alt=""><div><small>AVATAR</small><b>${esc(sk.name)}</b><div class="mv">${esc(sk.rarity)}</div></div></div>
      </div>
      <h3>Match statistics</h3>
      <div class="stat-grid">
        ${stat(s.matches, 'Matches')}${stat(s.wins, 'Wins')}${stat(s.losses, 'Losses')}
        ${stat(winRate + '%', 'Win rate')}${stat(s.pointsWon, 'Points won')}${stat(s.aces, 'Aces')}
        ${stat(s.winners, 'Winners')}${stat(s.smashes, 'Smashes')}${stat(s.powerMoves, 'Power moves')}
        ${stat(s.longestRally, 'Longest rally')}${stat(s.coinsEarned.toLocaleString(), 'Coins earned')}${stat(save.ownedRackets.length + save.ownedSkins.length, 'Items owned')}
      </div>
      <h3>Wins by mode</h3>
      <div class="stat-grid">${[1, 2, 3, 4, 5].map((n) => stat(s.modeWins[n] || 0, `${n}v${n}`)).join('')}</div>`;
    const inp = $('#name-input');
    inp.addEventListener('change', () => {
      const v = inp.value.trim().slice(0, 14);
      save.name = v || 'Player';
      inp.value = save.name;
      persist();
      this.refreshTopbar();
    });
  }

  // ------------------------------------------------------------- HUD (called by Game)

  hudStart(game) {
    this.game = game;
    this.lastPower = -1;
    $('#banner').className = '';
    $('#toasts').innerHTML = '';
    $('#countdown').className = '';
    this.prompt(null);
    this.show('game');
    document.body.classList.toggle('portrait', window.innerHeight > window.innerWidth);
  }

  updateScore(game) {
    const sc = game.score;
    for (const t of [0, 1]) {
      const row = $(`.sb-row.t${t}`);
      row.querySelector('.name b').textContent = game.teams[t].name;
      row.querySelector('.sets').textContent = sc.sets[t];
      row.querySelector('.games').textContent = sc.games[t];
      row.querySelector('.pts').textContent = sc.pointText(t);
      row.classList.toggle('serving', sc.servingTeam === t);
    }
    const server = game.server ? game.server.name : '';
    const status = sc.status();
    const pressure = sc.winner < 0 ? sc.pressure() : null;
    const parts = [`First to ${sc.gamesPerSet} game${sc.gamesPerSet > 1 ? 's' : ''}`];
    if (server) parts.push(`Serve: ${esc(server)}${game.secondServe ? ' (2nd)' : ''}`);
    let right = status;
    if (pressure) right = `<span class="press">${pressure.kind}</span>`;
    $('.sb-info').innerHTML = `<span>${parts.join(' · ')}</span><span>${right}</span>`;
  }

  countdown(text) {
    const el = $('#countdown');
    el.textContent = text;
    el.className = '';
    void el.offsetWidth;
    el.className = 'pop';
  }

  banner(title, sub, cls = '', dur = 1.2) {
    const el = $('#banner');
    el.querySelector('.title').textContent = title;
    const s = el.querySelector('.sub');
    s.textContent = sub || '';
    s.style.display = sub ? '' : 'none';
    el.className = '';
    void el.offsetWidth;
    el.style.setProperty('--dur', `${dur}s`);
    el.className = `show ${cls}`;
  }

  toast(text, color = '#fff') {
    const box = $('#toasts');
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = text;
    t.style.color = color;
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.remove(), 1150);
  }

  toastIf(cond, text, color) { if (cond) this.toast(text, color); }

  prompt(html) {
    const el = $('#prompt');
    if (html) {
      const touch = document.body.classList.contains('touch');
      el.innerHTML = touch ? html.replace(/right-click/gi, 'tap SERVE').replace('A/D to aim', 'joystick to aim') : html;
    }
    el.classList.toggle('show', !!html);
  }

  updatePower(h) {
    const v = Math.round(h.power * 100) + (h.armed ? 1000 : 0);
    if (v === this.lastPower) return;
    this.lastPower = v;
    $('#pw-fill').style.width = `${h.armed ? 100 : h.power * 100}%`;
    $('#pw-name').textContent = `⚡ ${h.racket.move.name.toUpperCase()}`;
    const full = h.power >= 1 && !h.armed;
    const touch = document.body.classList.contains('touch');
    $('#pw-hint').textContent = h.armed ? 'ARMED — HIT!' : full ? (touch ? 'TAP POWER!' : 'PRESS E!') : `${Math.round(h.power * 100)}%`;
    $('#power').classList.toggle('full', full);
    $('#power').classList.toggle('armed', h.armed);
  }

  syncPause() {
    $('#pause-cam').textContent = save.settings.camera.toUpperCase();
    $('#pause-sound').textContent = save.settings.sound ? 'ON' : 'OFF';
  }

  showPause(on) {
    this.syncPause();
    $('#pause').classList.toggle('hidden', !on);
  }

  showResults(r) {
    persist();
    const title = $('#res-title');
    title.textContent = r.won ? 'VICTORY!' : 'DEFEAT';
    title.className = r.won ? 'win' : 'lose';
    const sc = r.score;
    const rows = [0, 1].map((t) => `<tr class="${sc.winner === t ? 'w' : ''}"><td>${sc.winner === t ? '🏆 ' : ''}${esc(r.teams[t].name)}</td>${
      sc.setHistory.map((s) => `<td class="set">${s[t]}</td>`).join('')}</tr>`).join('');
    $('#res-score').innerHTML = `<table class="final-table">${rows}</table>`;
    const st = r.stats;
    const kv = (k, v, cls = '') => `<div class="kv ${cls}"><span>${k}</span><b>${v}</b></div>`;
    $('#res-stats').innerHTML = `<h3>MATCH STATS · ${r.mode}v${r.mode}</h3>
      ${kv('Points won', `${st.pointsWon} / ${st.pointsWon + st.pointsLost}`)}
      ${kv('Aces', st.aces)}${kv('Winners', st.winners)}${kv('Smashes', st.smashes)}
      ${kv('Power moves', st.powerMoves)}${kv('Longest rally', `${st.longestRally} shots`)}`;
    const c = r.coins;
    $('#res-coins').innerHTML = `<h3>COINS EARNED</h3>
      ${kv(r.won ? 'Victory bonus' : 'Match played', `+${c.base}`)}
      ${kv('Points won', `+${c.points}`)}
      ${kv('Aces', `+${c.aces}`)}
      ${kv('Team size bonus', `+${c.mode}`)}
      ${kv('Difficulty', `×${c.difficultyMul}`)}
      ${c.midas ? kv('Midas Touch', `+${c.midas}`) : ''}
      ${kv('TOTAL', `<span id="coin-total">+0</span>`, 'total')}`;
    $('#results').classList.remove('hidden');
    let shown = 0;
    const step = Math.max(1, Math.round(c.total / 40));
    const iv = setInterval(() => {
      shown = Math.min(c.total, shown + step);
      const el = $('#coin-total');
      if (el) el.textContent = `+${shown}`;
      if (shown >= c.total) clearInterval(iv);
    }, 30);
    this.refreshTopbar(true);
  }
}
