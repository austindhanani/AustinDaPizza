// In-match HUD: leaderboard, timer, health, weapon, crosshair, notifications and overlays.
import * as THREE from '../lib/three.module.min.js';
import { WEAPONS, MATCH_TIME, KILL_TARGET, CROSSHAIR_COLORS, CROSSHAIR_SIZES } from './data.js';
import { Save } from './save.js';
import { rankBadge } from './data.js';
import { clanLogo } from './clans.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function crosshairSVG(shape, colorName, sizeName) {
  const color = CROSSHAIR_COLORS[colorName] || '#2aff5c';
  const size = CROSSHAIR_SIZES[sizeName] || 22;
  const dark = ['Black', 'Brown', 'Grey', 'Bronze'].includes(colorName);
  const outline = dark ? '#ffffff' : '#000000';
  const s = 100;
  let body;
  switch (shape) {
    case 'Triangle': body = `<polygon points="50,18 84,78 16,78" fill="none"/>`; break;
    case 'Square': body = `<rect x="22" y="22" width="56" height="56" fill="none"/>`; break;
    case 'X': body = `<path d="M22 22 L40 40 M78 22 L60 40 M22 78 L40 60 M78 78 L60 60"/>`; break;
    case 'Circle': body = `<circle cx="50" cy="50" r="30" fill="none"/>`; break;
    case 'Diamond': body = `<polygon points="50,16 84,50 50,84 16,50" fill="none"/>`; break;
    case 'U': body = `<path d="M24 22 L24 56 Q24 80 50 80 Q76 80 76 56 L76 22" fill="none"/>`; break;
    case 'A': body = `<path d="M20 84 L50 16 L80 84 M32 58 L68 58" fill="none"/>`; break;
    default: body = `<path d="M50 14 L50 38 M50 62 L50 86 M14 50 L38 50 M62 50 L86 50"/>`;
  }
  const sw = 7;
  return `<svg viewBox="0 0 ${s} ${s}" width="${size * 2}" height="${size * 2}" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round">
    <g stroke="${outline}" stroke-width="${sw + 5}" opacity="0.75">${body}</g>
    <g stroke="${color}" stroke-width="${sw}">${body}</g>
    <circle cx="50" cy="50" r="4.5" fill="${color}" stroke="${outline}" stroke-width="2"/>
  </svg>`;
}

export class HUD {
  constructor(camera, portraits) {
    this.camera = camera;
    this.portraits = portraits; // avatarId -> dataURL
    this.root = $('hud');
    this.dmgPool = [];
    this.tags = new Map();
    this.lbSig = '';
    this.lastTimer = '';
    this.notifyTimer = null;
    this.tagCheck = 0;
    this.v = new THREE.Vector3();
  }

  show(on) { this.root.classList.toggle('hidden', !on); }

  applyCrosshair() {
    const st = Save.data.settings;
    $('crosshair').innerHTML = crosshairSVG(st.crosshairShape, st.crosshairColor, st.crosshairSize);
  }

  reset(game) {
    this.lbSig = '';
    this.lastTimer = '';
    $('killfeed').innerHTML = '';
    $('notify').className = '';
    $('death').classList.add('hidden');
    $('matchover').classList.add('hidden');
    $('countdown').className = '';
    $('dmgnums').innerHTML = '';
    $('tags').innerHTML = '';
    this.tags.clear();
    this.applyCrosshair();
    if (!game.player) return;
    for (const c of game.combatants) {
      if (c.isPlayer) continue;
      const el = document.createElement('div');
      el.className = 'tag';
      el.style.display = 'none';
      el.innerHTML = `<div class="tag-name">${game.ranked ? this.badgeFor(c, true) : ''}${esc(c.name)}</div><div class="tag-bar"><i></i></div>`;
      $('tags').appendChild(el);
      this.tags.set(c, { el, bar: el.querySelector('i'), vis: false, los: false, lastHp: -1 });
    }
    this.lastWeapon = -1;
    $('diffTag').textContent = (game.ranked ? 'RANKED · ' : '') + game.diff.name.toUpperCase();
    $('rankHud').classList.toggle('hidden', !game.ranked);
    document.body.classList.toggle('ranked-match', !!game.ranked);
    this.rankSig = '';
    $('diffTag').style.color = game.diff.color;
  }

  showCountdown(n) {
    const el = $('countdown');
    el.textContent = n;
    el.className = '';
    void el.offsetWidth;
    el.className = 'pop' + (typeof n === 'string' ? ' go' : '');
  }

  notify(title, sub, color, extra) {
    const el = $('notify');
    el.innerHTML = `<div class="n-title" style="color:${color}">${esc(title)}</div><div class="n-sub">${esc(sub)}</div>${extra ? `<div class="n-extra">${esc(extra)}</div>` : ''}`;
    el.className = '';
    void el.offsetWidth;
    el.className = 'show';
    clearTimeout(this.notifyTimer);
    this.notifyTimer = setTimeout(() => { el.className = ''; }, 1800);
  }

  killFeed(k, v, weapon) {
    const feed = $('killfeed');
    const row = document.createElement('div');
    row.className = 'kf' + (k.isPlayer ? ' me' : v.isPlayer ? ' mine' : '');
    row.innerHTML = `<span class="kf-k">${esc(k.name)}</span><span class="kf-w">${esc(weapon)}</span><span class="kf-v">${esc(v.name)}</span>`;
    feed.prepend(row);
    while (feed.children.length > 5) feed.lastChild.remove();
    setTimeout(() => row.classList.add('fade'), 4000);
    setTimeout(() => row.remove(), 4600);
  }

  hitMarker(kill) {
    const el = $('hitmarker');
    el.className = '';
    void el.offsetWidth;
    el.className = kill ? 'kill' : 'hit';
  }

  damageNumber(pos, amount, kill, shield) {
    const el = document.createElement('div');
    el.className = 'dmg' + (kill ? ' kill' : '') + (shield ? ' shield' : '');
    el.textContent = amount;
    const p = pos.clone();
    $('dmgnums').appendChild(el);
    this.dmgPool.push({ el, p, t: 0, jx: (Math.random() - 0.5) * 30 });
    if (this.dmgPool.length > 24) this.dmgPool.shift().el.remove();
  }

  hurt(angle, frac) {
    const v = $('hurt');
    v.style.opacity = Math.min(0.85, 0.35 + frac * 1.5);
    clearTimeout(this.hurtT);
    this.hurtT = setTimeout(() => { v.style.opacity = 0; }, 260);
    const d = document.createElement('div');
    d.className = 'hurtdir';
    d.style.transform = `translate(-50%,-50%) rotate(${-angle + Math.PI}rad)`;
    $('hurtdirs').appendChild(d);
    setTimeout(() => d.remove(), 900);
  }

  death(killer, weapon) {
    const el = $('death');
    el.innerHTML = `<div class="d-title">ELIMINATED</div><div class="d-by">by <b>${esc(killer.name)}</b> with ${esc(weapon)}</div><div class="d-timer" id="respawnTimer">Respawning…</div>`;
    el.classList.remove('hidden');
  }

  respawned() { $('death').classList.add('hidden'); }

  matchOver(result) {
    const el = $('matchover');
    el.innerHTML = result.victory ? `<div class="mo win">${result.shared ? 'SHARED VICTORY!' : 'VICTORY!'}</div>` : `<div class="mo">MATCH OVER</div><div class="mo-sub">${esc(result.winner.name)} wins</div>`;
    el.classList.remove('hidden');
    $('death').classList.add('hidden');
  }

  // Rank badge beside a name: ranked matches only (yours is live, bots' were rolled at match start)
  badgeFor(c, ranked, cls = 'lb-badge') {
    if (!ranked) return '';
    const r = c.isPlayer ? Save.rank : c.rank;
    return r ? `<img class="${cls}" src="${rankBadge(r.id)}" alt="${r.name}" title="${r.name}">` : '';
  }
  // Your clan badge (every mode)
  clanFor(c) { return c.isPlayer && Save.clanBadge ? clanLogo(Save.clanBadge, 'lb-clanbadge') : ''; }

  update(game, dt) {
    if (!game.player) return;
    const p = game.player;
    // Timer
    const remain = Math.max(0, MATCH_TIME - game.elapsed);
    const txt = `${Math.floor(remain / 60)}:${String(Math.floor(remain % 60)).padStart(2, '0')}`;
    if (txt !== this.lastTimer) {
      this.lastTimer = txt;
      $('timer').textContent = txt;
      $('timer').classList.toggle('low', remain <= 30);
    }
    // Leaderboard
    const rk = game.ranking;
    const sig = rk.slice(0, 7).map(c => c.id + ':' + c.kills).join(',') + '|' + rk.indexOf(p) + ':' + p.kills;
    if (sig !== this.lbSig) {
      this.lbSig = sig;
      $('lb').innerHTML = rk.slice(0, 7).map((c, i) => `
        <div class="lb-card ${c.isPlayer ? 'me' : ''} ${i === 0 ? 'first' : ''}">
          <div class="lb-rank">#${i + 1}</div>
          <img src="${this.portraits[c.avatar.id]}" alt="">
          ${this.badgeFor(c, game.ranked, 'lb-rankbadge')}${this.clanFor(c)}
          <div class="lb-name" title="${esc(c.name)}">${esc(c.name)}</div>
          <div class="lb-kills">${c.kills}</div>
        </div>`).join('');
      const myRank = rk.indexOf(p) + 1;
      const mr = $('myrank');
      if (myRank > 7) {
        mr.innerHTML = `<div class="lb-card me"><div class="lb-rank">#${myRank}</div><img src="${this.portraits[p.avatar.id]}" alt="">${this.badgeFor(p, game.ranked, 'lb-rankbadge')}${this.clanFor(p)}<div class="lb-name" title="${esc(p.name)}">${esc(p.name)}</div><div class="lb-kills">${p.kills}</div></div>`;
        mr.classList.remove('hidden');
      } else mr.classList.add('hidden');
      $('mykills').textContent = `${p.kills} / ${KILL_TARGET}`;
    }
    // Ranked progress
    if (game.ranked) {
      const sig = Save.data.rankedKills + ':' + Save.data.rankIndex;
      if (sig !== this.rankSig) {
        this.rankSig = sig;
        this.lbSig = ''; // badge on the leaderboard may have changed
        const r = Save.rank, next = Save.nextRank;
        $('rankHudBadge').src = rankBadge(r.id);
        $('rankHudName').textContent = r.name.toUpperCase();
        $('rankHudName').style.color = r.color;
        $('rankHudKills').textContent = `Ranked Kills: ${Save.data.rankedKills.toLocaleString('en-US')}` + (next ? ` · ${Save.killsToNextRank.toLocaleString('en-US')} to ${next.name}` : ' · MAX RANK');
        $('rankHudFill').style.width = (Save.rankProgress * 100) + '%';
      }
    }
    // Health
    const hpk = Math.max(0, p.hp / p.maxHp);
    $('hpfill').style.width = (hpk * 100) + '%';
    $('hpfill').className = hpk < 0.3 ? 'low' : hpk < 0.6 ? 'mid' : '';
    $('hptext').textContent = `${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp}`;
    // Weapon
    const w = p.weapon(), s = p.wstate;
    if (this.lastWeapon !== p.weaponIndex) {
      this.lastWeapon = p.weaponIndex;
      $('wname').textContent = w.name;
      $('wnum').textContent = `WEAPON ${p.weaponIndex + 1} / 20`;
      $('wicon').src = this.weaponIcons?.[p.weaponIndex] || '';
      $('weapon').classList.toggle('god', !!w.god);
      $('wdmg').textContent = `${w.dmg} DMG`;
      $('wnext').textContent = p.weaponIndex < 19 ? `NEXT: ${WEAPONS[p.weaponIndex + 1].name}` : 'FINAL WEAPON';
    }
    let ammo;
    if (w.type === 'melee') ammo = 'MELEE';
    else if (!w.mag) ammo = w.charge ? (s.charging ? `DRAW ${Math.round(s.charge / w.charge * 100)}%` : '∞') : '∞';
    else ammo = s.reloading ? 'RELOADING' : `${s.ammo} / ${w.mag}`;
    $('wammo').textContent = ammo;
    $('wammo').classList.toggle('empty', w.mag > 0 && s.ammo === 0);
    const rb = $('reloadbar');
    if (s.reloading) { rb.style.opacity = 1; rb.firstElementChild.style.width = Math.min(100, (game.time - s.reloadStart) / (s.reloadEnd - s.reloadStart) * 100) + '%'; }
    else if (w.charge && s.charging) { rb.style.opacity = 1; rb.firstElementChild.style.width = (s.charge / w.charge * 100) + '%'; }
    else rb.style.opacity = 0;
    // Protection, scope, crosshair
    $('protect').classList.toggle('hidden', !(p.alive && p.protectedNow(game.time) && game.state === 'active'));
    $('scope').classList.toggle('hidden', !game.scoped);
    $('autoTag').classList.toggle('hidden', !game.autoOn || !p.alive);
    $('crosshair').classList.toggle('hidden', !!game.scoped || !p.alive || game.state === 'ended');
    if (!p.alive && game.state === 'active') {
      const rt = $('respawnTimer');
      if (rt) rt.textContent = `Respawning in ${Math.max(0, p.respawnAt - game.time).toFixed(1)}s`;
    }
    // Damage numbers
    const cam = this.camera, W = window.innerWidth, H = window.innerHeight;
    for (let i = this.dmgPool.length - 1; i >= 0; i--) {
      const d = this.dmgPool[i];
      d.t += dt;
      if (d.t > 0.9) { d.el.remove(); this.dmgPool.splice(i, 1); continue; }
      const v = this.v.copy(d.p); v.y += d.t * 0.8;
      v.project(cam);
      if (v.z > 1) { d.el.style.opacity = 0; continue; }
      d.el.style.opacity = d.t > 0.6 ? (0.9 - d.t) / 0.3 : 1;
      d.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * W + d.jx}px, ${(-v.y * 0.5 + 0.5) * H}px) translate(-50%,-50%)`;
    }
    // Name tags + health bars above bots
    this.tagCheck -= dt;
    const recheck = this.tagCheck <= 0;
    if (recheck) this.tagCheck = 0.2;
    const camPos = cam.position;
    for (const [c, tg] of this.tags) {
      let show = c.alive && game.state !== 'ended';
      const d = c.pos.distanceTo(camPos);
      if (show && d > 42) show = false;
      if (show) {
        const v = c.eye(this.v); v.y += 0.55;
        if (recheck) tg.los = game.arena.hasLOS(camPos, v);
        v.project(cam);
        if (v.z > 1 || !tg.los || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) show = false;
        else {
          tg.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * W}px, ${(-v.y * 0.5 + 0.5) * H}px) translate(-50%,-100%) scale(${Math.max(0.6, Math.min(1.1, 12 / d))})`;
          if (tg.lastHp !== c.hp) { tg.lastHp = c.hp; tg.bar.style.width = Math.max(0, c.hp / c.maxHp * 100) + '%'; }
          tg.el.classList.toggle('prot', c.protectedNow(game.time));
        }
      }
      if (show !== tg.vis) { tg.vis = show; tg.el.style.display = show ? '' : 'none'; }
    }
  }
}
