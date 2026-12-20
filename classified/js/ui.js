'use strict';
// DOM interface: menus, shop, settings, HUD and all in-round overlays.
CL.UI = (function () {
  const U = CL.U, D = CL.DATA, S = CL.Save;
  const $ = id => document.getElementById(id);
  let app = null;
  let shopCat = 'skins';
  let previews = [];
  let lastTimerUpdate = 0;

  function show(id, on) { $(id).classList.toggle('on', !!on); }
  function isOn(id) { return $(id).classList.contains('on'); }

  function sfx(n) { CL.Audio.play(n); }

  // ---------- toasts / banner ----------
  function toast(text, kind = 'info', ms = 2600) {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.textContent = text;
    const box = $('toasts');
    box.appendChild(el);
    while (box.children.length > 5) box.firstChild.remove();
    setTimeout(() => el.classList.add('out'), ms);
    setTimeout(() => el.remove(), ms + 400);
  }
  function banner(text, color) {
    const b = $('banner');
    b.textContent = text;
    b.style.color = color || '#fff';
    b.style.textShadow = `0 0 30px ${color || '#fff'}, 3px 3px 0 #000`;
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
  }

  // ---------- init / bindings ----------
  function init(a) {
    app = a;
    document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => setTab(t.dataset.tab)));
    document.querySelectorAll('.diff').forEach(b => b.addEventListener('click', () => {
      app.difficulty = b.dataset.diff;
      document.querySelectorAll('.diff').forEach(x => x.classList.toggle('selected', x === b));
    }));
    $('btnDeploy').addEventListener('click', () => app.startRound());
    $('codeForm').addEventListener('submit', e => {
      e.preventDefault();
      const res = S.redeemCode($('codeInput').value);
      const msg = $('codeMsg');
      msg.textContent = res.msg;
      msg.className = 'code-msg ' + (res.ok ? 'good' : 'bad');
      if (res.ok) { sfx('buy'); $('codeInput').value = ''; renderMoney(true); toast(res.msg, 'good'); } else sfx('deny');
      renderCodes();
    });
    // Keep typing in the code box from triggering game keys.
    $('codeInput').addEventListener('keydown', e => e.stopPropagation());
    document.querySelectorAll('.cat').forEach(c => c.addEventListener('click', () => { shopCat = c.dataset.cat; renderShop(); }));
    document.querySelectorAll('#gfxSeg button').forEach(b => b.addEventListener('click', () => { app.setQuality(b.dataset.gfx); renderSettings(); }));
    document.querySelectorAll('#touchSeg button').forEach(b => b.addEventListener('click', () => { S.setSetting('touch', b.dataset.touch); app.applyTouchMode(); renderSettings(); }));
    $('musicVol').addEventListener('input', e => { S.setSetting('music', e.target.value / 100); app.applyAudio(); renderSettings(); });
    $('sfxVol').addEventListener('input', e => { S.setSetting('sfx', e.target.value / 100); app.applyAudio(); renderSettings(); });
    $('sfxVol').addEventListener('change', () => sfx('gun'));
    $('musicMute').addEventListener('click', () => { S.setSetting('musicMuted', !S.data.settings.musicMuted); app.applyAudio(); renderSettings(); });
    $('muteAll').addEventListener('click', () => { S.setSetting('allMuted', !S.data.settings.allMuted); app.applyAudio(); renderSettings(); });
    $('sfxMute').addEventListener('click', () => { S.setSetting('sfxMuted', !S.data.settings.sfxMuted); app.applyAudio(); renderSettings(); sfx('click'); });
    $('healClose').addEventListener('click', () => closeHeal());
    $('healConfirm').addEventListener('click', () => confirmHeal());
    $('mSkip').addEventListener('click', () => submitVote(true));
    $('mSubmit').addEventListener('click', () => submitVote(false));
    $('btnPause').addEventListener('click', () => app.togglePause());
    $('btnResume').addEventListener('click', () => app.togglePause(false));
    $('btnQuit').addEventListener('click', () => { $('pauseMain').classList.add('hidden'); $('pauseConfirm').classList.remove('hidden'); });
    $('btnQuitNo').addEventListener('click', () => { $('pauseMain').classList.remove('hidden'); $('pauseConfirm').classList.add('hidden'); });
    $('btnQuitYes').addEventListener('click', () => app.abandon());
    $('btnSkip').addEventListener('click', () => app.skipSpectate());
    $('btnResMenu').addEventListener('click', () => app.toMenu());
    $('btnResAgain').addEventListener('click', () => app.startRound());
    $('screen-intro').addEventListener('click', () => app.skipIntro());
    $('screen-reveal').addEventListener('click', () => app.beginPlay());
    $('screen-victory').addEventListener('click', () => app.toResults());
    // Click sounds for every button (delegated, so re-rendered buttons are covered too).
    document.addEventListener('click', e => { if (e.target.closest('button')) sfx('click'); }, true);
  }

  // ---------- main menu ----------
  function setTab(tab) {
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
    for (const id of ['play', 'shop', 'settings', 'codes']) $('tab-' + id).classList.toggle('hidden', id !== tab);
    if (tab === 'shop') renderShop();
    if (tab === 'settings') renderSettings();
    if (tab === 'play') renderPlay();
    if (tab === 'codes') renderCodes();
  }
  function renderMoney(bump) {
    const el = $('menuMoney');
    el.textContent = U.fmtMoney(S.data.money);
    if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  }
  function renderPlay() {
    const el = $('playAbility');
    if (S.data.chooseRole) { el.className = 'role-ability owned'; el.innerHTML = '&#10003; CHOOSE YOUR ROLE is active: you will pick your role before every round.'; }
    else { el.className = 'role-ability'; el.innerHTML = 'Roles are assigned randomly. Unlock <b>Choose Your Role</b> in the Shop (' + U.fmtMoney(D.CHOOSE_ROLE_PRICE) + ') to pick your own.'; }
    document.querySelectorAll('.diff').forEach(x => x.classList.toggle('selected', x.dataset.diff === app.difficulty));
  }
  function showMenu() {
    show('screen-menu', true);
    renderMoney();
    setTab(document.querySelector('.tab.active').dataset.tab);
    if (!S.storageOK) toast('Browser storage is unavailable: progress cannot be saved this session.', 'bad', 5000);
  }

  function renderCodes() {
    const list = $('codeList');
    const r = S.data.redeemed;
    list.innerHTML = r.length
      ? r.map(c => `<span class="code-chip">\u2713 ${U.esc(c)} <b>${U.esc(S.describeCode(c))}</b></span>`).join('')
      : '<span class="muted">None yet.</span>';
  }

  // ---------- shop ----------
  function purchase(res) {
    if (res.ok) { sfx('buy'); toast(res.msg, 'good'); renderMoney(true); }
    else { sfx('deny'); toast(res.msg, 'bad'); }
    renderShop();
  }
  function fmtCountdown(ms) {
    const s = Math.floor(ms / 1000);
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
  }
  function itemCard(o) {
    const el = document.createElement('div');
    el.className = 'item' + (o.equipped ? ' equipped' : '');
    el.innerHTML = (o.ribbon ? `<div class="ribbon">${o.ribbon}</div>` : '') +
      `<canvas width="240" height="120"></canvas><div class="item-name">${U.esc(o.name)}</div>` +
      `<div class="item-price">${o.price ? U.fmtMoney(o.price) : 'FREE'}</div>` +
      `<div class="item-status ${o.statusClass || ''}" ${o.timerKey ? `data-timer="${o.timerKey}"` : ''}>${o.status || ''}</div>`;
    const btn = document.createElement('button');
    btn.className = 'btn' + (o.primary ? ' primary' : '');
    btn.textContent = o.btn;
    btn.disabled = !!o.disabled;
    if (o.onClick) btn.addEventListener('click', o.onClick);
    el.appendChild(btn);
    const cv = el.querySelector('canvas');
    previews.push({ cv, draw: o.draw });
    return el;
  }
  function renderShop() {
    document.querySelectorAll('.cat').forEach(c => c.classList.toggle('active', c.dataset.cat === shopCat));
    const body = $('shopBody');
    body.innerHTML = '';
    previews = [];
    const data = S.data;
    if (shopCat === 'skins') {
      for (const role of ['murderer', 'sheriff', 'doctor']) {
        const h = document.createElement('div');
        h.className = 'shop-section ' + ({ murderer: 'c-red', sheriff: 'c-blue', doctor: 'c-teal' })[role];
        h.textContent = ({ murderer: 'MURDERER WEAPONS (gun + knife)', sheriff: 'SHERIFF REVOLVER', doctor: 'DOCTOR MEDIC BLASTER' })[role];
        body.appendChild(h);
        const grid = document.createElement('div');
        grid.className = 'shop-grid';
        for (const s of D.SKINS[role]) {
          const owned = data.skins[role].includes(s.id);
          const avail = S.skinAvailable(role, s);
          // Retired or expired offers are only shown to players who own them.
          if (!avail && !owned) continue;
          const eq = data.equipped[role] === s.id;
          let status = owned ? (eq ? 'EQUIPPED' : 'OWNED') : '';
          let statusClass = owned ? 'owned' : '';
          let timerKey = null;
          if (s.limited && !owned) {
            if (avail) { timerKey = role + ':' + s.id; status = '⏱ ' + fmtCountdown(S.offerRemainingMs(role, s.id)); statusClass = 'timer-chip'; }
            else { status = 'OFFER EXPIRED'; statusClass = 'expired'; }
          }
          grid.appendChild(itemCard({
            name: s.name, price: s.price, equipped: eq, status, statusClass, timerKey,
            ribbon: s.limited ? (avail ? 'LIMITED' : 'RETIRED') : null,
            btn: owned ? (eq ? 'EQUIPPED' : 'EQUIP') : (avail ? 'BUY' : 'UNAVAILABLE'),
            primary: !owned && avail,
            disabled: eq || (!owned && !avail),
            onClick: () => purchase(owned ? S.equipSkin(role, s.id) : S.buySkin(role, s.id)),
            draw: (ctx, w, h, t) => {
              ctx.save();
              if (role === 'murderer') {
                ctx.translate(w * 0.16, h * 0.5); ctx.scale(2.3, 2.3); CL.Render.drawWeapon(ctx, 'gun', s.id, t);
                ctx.restore(); ctx.save();
                ctx.translate(w * 0.58, h * 0.56); ctx.rotate(-0.35); ctx.scale(2.1, 2.1); CL.Render.drawWeapon(ctx, 'knife', s.id, t);
              } else {
                ctx.translate(w * 0.3, h * 0.58); ctx.scale(2.9, 2.9); CL.Render.drawWeapon(ctx, role === 'doctor' ? 'medicGun' : 'sheriffGun', s.id, t);
              }
              ctx.restore();
            },
          }));
        }
        body.appendChild(grid);
      }
    } else if (shopCat === 'avatars') {
      const grid = document.createElement('div');
      grid.className = 'shop-grid';
      for (const a of D.AVATARS) {
        const owned = data.avatars.includes(a.id);
        const eq = data.avatar === a.id;
        grid.appendChild(itemCard({
          name: a.name, price: a.price, equipped: eq,
          status: owned ? (eq ? 'EQUIPPED' : 'OWNED') : '', statusClass: owned ? 'owned' : '',
          btn: owned ? (eq ? 'EQUIPPED' : 'EQUIP') : 'BUY', primary: !owned, disabled: eq,
          onClick: () => purchase(owned ? S.equipAvatar(a.id) : S.buyAvatar(a.id)),
          draw: (ctx, w, h, t, cv) => {
            const fake = { x: w / 2, y: h - 6, facing: 1, color: a.color, skinTone: '#f2c79b', moving: true, walkPhase: t * 7, id: 1, climbing: null, alive: true, aim: 0, reloadUntil: 0, swingT: -9, attackT: -9, reviveT: -99, role: 'innocent', weapon: 'none', visibleWeapon: () => null, skinFor: () => 'default' };
            ctx.save(); ctx.translate(w / 2, h - 6); ctx.scale(1.5, 1.5); ctx.translate(-w / 2, -(h - 6));
            CL.Render.drawCharacter(ctx, fake, { time: 0 }, t, {});
            ctx.restore();
          },
        }));
      }
      body.appendChild(grid);
    } else if (shopCat === 'speed') {
      const box = document.createElement('div');
      box.className = 'speed-box';
      const pct = (data.speed - D.BASE_SPEED) / (D.MAX_SPEED - D.BASE_SPEED) * 100;
      box.innerHTML = `<div><div class="set-label">CURRENT SPEED</div><div class="speed-num">${data.speed}</div></div>
        <div class="speed-meter"><div class="set-label">${data.speed >= D.MAX_SPEED ? 'MAXIMUM SPEED REACHED' : 'PERMANENT UPGRADES — MAX ' + D.MAX_SPEED}</div>
        <div class="speed-bar"><div class="speed-fill" style="width:${pct}%"></div></div>
        <div class="set-hint">Base 100. Upgrades stack and persist forever. Purchases that would exceed ${D.MAX_SPEED} are disabled.</div></div>`;
      body.appendChild(box);
      const grid = document.createElement('div');
      grid.className = 'shop-grid';
      for (const u of D.SPEED_UPGRADES) {
        const can = S.canBuySpeed(u.id);
        grid.appendChild(itemCard({
          name: '+' + u.inc + ' Speed', price: u.price,
          status: data.speed >= D.MAX_SPEED ? 'MAX SPEED' : can ? '→ ' + (data.speed + u.inc) : 'WOULD EXCEED CAP',
          statusClass: can ? '' : 'expired',
          btn: can ? 'BUY' : 'UNAVAILABLE', primary: can, disabled: !can,
          onClick: () => purchase(S.buySpeed(u.id)),
          draw: (ctx, w, h, t) => {
            ctx.save();
            ctx.font = '44px "Black Ops One", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillStyle = '#ffc531'; ctx.shadowColor = '#ffc531'; ctx.shadowBlur = 12;
            ctx.fillText('+' + u.inc, w / 2 + 10, h / 2);
            ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,197,49,.6)'; ctx.lineWidth = 4;
            for (let i = 0; i < 3; i++) {
              const off = ((t * 120 + i * 30) % 90);
              ctx.beginPath(); ctx.moveTo(30 + off * 0.3, h / 2 - 20 + i * 20); ctx.lineTo(70 + off * 0.3, h / 2 - 20 + i * 20); ctx.stroke();
            }
            ctx.restore();
          },
        }));
      }
      body.appendChild(grid);
    } else {
      const owned = data.chooseRole;
      const card = document.createElement('div');
      card.className = 'ability-card';
      card.innerHTML = `<div class="ability-icon">\u{1F3AF}</div><div style="flex:1"><h3>CHOOSE YOUR ROLE</h3>
        <div class="muted" style="font-weight:600;font-size:16px">Permanently unlocks a role-selection screen before every round. Pick Murderer, Sheriff, Innocent or Doctor; the bots get the remaining roles at random. Bots can never use this.</div>
        <div class="item-price" style="font-size:24px;margin-top:8px">${U.fmtMoney(D.CHOOSE_ROLE_PRICE)}</div></div>`;
      const btn = document.createElement('button');
      btn.className = 'btn big ' + (owned ? '' : 'primary');
      btn.textContent = owned ? 'OWNED ✓' : 'BUY';
      btn.disabled = owned;
      btn.addEventListener('click', () => purchase(S.buyChooseRole()));
      card.appendChild(btn);
      body.appendChild(card);

      const bp = data.bombPack;
      const card3 = document.createElement('div');
      card3.className = 'ability-card bomb-card';
      card3.innerHTML = `<div class="ability-icon">\u{1F4A3}</div><div style="flex:1"><h3>BOMB PACK <span class="tag-m">MURDERER</span></h3>
        <div class="muted" style="font-weight:600;font-size:16px">As the Murderer, press <kbd>4</kbd> to strap on a small backpack, then <kbd>F</kbd> to plant a bomb. It explodes after ${D.BOMB.fuse} seconds and takes out everyone nearby, but walls and closed doors block the blast. ${D.BOMB.charges} bombs per round. Your disguise stays on.</div>
        <div class="item-price" style="font-size:24px;margin-top:8px">${U.fmtMoney(D.BOMB.price)}</div></div>`;
      const btn3 = document.createElement('button');
      btn3.className = 'btn big ' + (bp ? '' : 'primary');
      btn3.textContent = bp ? 'OWNED \u2713' : 'BUY';
      btn3.disabled = bp;
      btn3.addEventListener('click', () => purchase(S.buyBombPack()));
      card3.appendChild(btn3);
      body.appendChild(card3);

      // Reveal abilities.
      for (const r of [
        { key: 'revealMurderer', name: 'REVEAL MURDERER', icon: '\u{1F575}', price: D.REVEAL_MURDERER_PRICE, buy: S.buyRevealMurderer, cls: 'reveal-m',
          text: 'Press <kbd>M</kbd> in a round to show the Murderer\'s name and colour in the top left of your screen for the whole game. Press <kbd>M</kbd> again to hide it. (Not available when you are the Murderer.)' },
        { key: 'revealAll', name: 'REVEAL ALL ROLES', icon: '\u{1F441}', price: D.REVEAL_ALL_PRICE, buy: S.buyRevealAll, cls: 'reveal-a',
          text: 'Press <kbd>V</kbd> in a round to see EVERYONE\'s role, name and colour in the top left of your screen. Press <kbd>V</kbd> again to hide it.' },
      ]) {
        const own = data[r.key];
        const c = document.createElement('div');
        c.className = 'ability-card ' + r.cls;
        c.innerHTML = `<div class="ability-icon">${r.icon}</div><div style="flex:1"><h3>${r.name}</h3>
          <div class="muted" style="font-weight:600;font-size:16px">${r.text}</div>
          <div class="item-price" style="font-size:24px;margin-top:8px">${U.fmtMoney(r.price)}</div></div>`;
        const bt = document.createElement('button');
        bt.className = 'btn big ' + (own ? '' : 'primary');
        bt.textContent = own ? 'OWNED \u2713' : 'BUY';
        bt.disabled = own;
        bt.addEventListener('click', () => purchase(r.buy()));
        c.appendChild(bt);
        body.appendChild(c);
      }

      const em = D.EXTRA_MEETING, have = data.extraMeetings, maxed = have >= em.max;
      const card2 = document.createElement('div');
      card2.className = 'ability-card meeting-card';
      card2.innerHTML = `<div class="ability-icon">\u{1F6A8}</div><div style="flex:1"><h3>EXTRA EMERGENCY MEETING</h3>
        <div class="muted" style="font-weight:600;font-size:16px">Every player gets ${D.MEETINGS_PER_ROUND} emergency meetings per round. Each purchase permanently adds 1 more for you, every round. Up to ${em.max} extra.</div>
        <div class="meet-pips">${'<span class="pip on"></span>'.repeat(D.MEETINGS_PER_ROUND + have)}${'<span class="pip"></span>'.repeat(em.max - have)}<b>${D.MEETINGS_PER_ROUND + have} per round</b></div>
        <div class="item-price" style="font-size:24px;margin-top:8px">${maxed ? 'MAXED OUT' : U.fmtMoney(em.price) + ' each'}</div></div>`;
      const btn2 = document.createElement('button');
      btn2.className = 'btn big ' + (maxed ? '' : 'primary');
      btn2.textContent = maxed ? 'MAX \u2713' : 'BUY +1';
      btn2.disabled = maxed;
      btn2.addEventListener('click', () => purchase(S.buyExtraMeeting()));
      card2.appendChild(btn2);
      body.appendChild(card2);
    }
    animateShop(performance.now() / 1000);
  }
  function animateShop(t) {
    for (const p of previews) {
      const ctx = p.cv.getContext('2d');
      ctx.clearRect(0, 0, p.cv.width, p.cv.height);
      p.draw(ctx, p.cv.width, p.cv.height, t, p.cv);
    }
    if (t - lastTimerUpdate > 0.5) {
      lastTimerUpdate = t;
      S.tickOffers();
      let expired = false;
      document.querySelectorAll('[data-timer]').forEach(el => {
        const [role, id] = el.dataset.timer.split(':');
        const ms = S.offerRemainingMs(role, id);
        if (ms <= 0) expired = true;
        el.textContent = '⏱ ' + fmtCountdown(ms);
      });
      if (expired) renderShop();
    }
  }
  function shopVisible() { return isOn('screen-menu') && !$('tab-shop').classList.contains('hidden'); }

  // ---------- settings ----------
  const GFX_HINT = {
    low: 'Low: reduced resolution, no dynamic lighting or glow, minimal particles. Best performance.',
    medium: 'Medium: dynamic lamp lighting and moderate particles.',
    high: 'High: full resolution, lighting, weapon glow, vignette and screen shake.',
    ultra: 'Ultra: high-DPI rendering, sharper map detail, extra particles and every effect enabled.',
  };
  function renderSettings() {
    const s = S.data.settings;
    document.querySelectorAll('#gfxSeg button').forEach(b => b.classList.toggle('active', b.dataset.gfx === s.graphics));
    $('gfxHint').textContent = GFX_HINT[s.graphics];
    document.querySelectorAll('#touchSeg button').forEach(b => b.classList.toggle('active', b.dataset.touch === s.touch));
    $('touchHint').textContent = {
      auto: 'Auto: the joystick and buttons appear when you play on a touchscreen' + (app.touchDetected ? ' (touchscreen detected).' : ' (no touchscreen detected yet).'),
      on: 'On: always show the joystick and on-screen buttons.',
      off: 'Off: never show touch controls. Use the keyboard and mouse.',
    }[s.touch];
    $('musicVol').value = Math.round(s.music * 100);
    $('sfxVol').value = Math.round(s.sfx * 100);
    $('musicVal').textContent = Math.round(s.music * 100) + '%';
    $('sfxVal').textContent = Math.round(s.sfx * 100) + '%';
    $('musicMute').textContent = s.musicMuted ? 'MUTED' : 'MUTE';
    $('musicMute').classList.toggle('on', s.musicMuted);
    $('sfxMute').textContent = s.sfxMuted ? 'MUTED' : 'MUTE';
    $('sfxMute').classList.toggle('on', s.sfxMuted);
    $('muteAll').textContent = s.allMuted ? '\u{1F507} ALL AUDIO MUTED \u2014 TAP TO UNMUTE' : '\u{1F50A} MUTE ALL AUDIO';
    $('muteAll').classList.toggle('on', s.allMuted);
    $('muteAllHint').textContent = s.allMuted ? 'Every sound is off: music, effects, alarms and menu clicks. Your volume levels are kept for when you unmute.' : 'Turns off every sound in the game at once.';
    $('saveHint').textContent = S.storageOK ? 'Settings are saved automatically.' : 'Storage unavailable: settings will not persist.';
  }

  // ---------- intro / role select / reveal ----------
  function showIntro(op, sub) {
    $('introOp').textContent = op;
    $('introSub').textContent = sub;
    show('screen-intro', true);
  }
  const ROLE_KEYS = {
    murderer: ['<kbd>WASD</kbd> Move', '<kbd>1</kbd> Hide weapon', '<kbd>2</kbd> Draw gun', '<kbd>3</kbd> Draw knife', '<kbd>LMB</kbd>/<kbd>Space</kbd> Attack', '<kbd>E</kbd> Quick stab', '<kbd>Q</kbd> Quick shot', '<kbd>R</kbd> Reload'],
    sheriff: ['<kbd>WASD</kbd> Move', '<kbd>LMB</kbd>/<kbd>Space</kbd> Shoot (unlimited ammo)'],
    innocent: ['<kbd>WASD</kbd> Move', 'Keep moving!'],
    doctor: ['<kbd>WASD</kbd> Move', '<kbd>H</kbd> Open medkit', '<kbd>LMB</kbd>/<kbd>Space</kbd> Shoot (5s reload)'],
  };
  function showRoleSelect(cb) {
    const box = $('rsCards');
    box.innerHTML = '';
    for (const r of ['murderer', 'sheriff', 'innocent', 'doctor']) {
      const R = D.ROLES[r];
      const b = document.createElement('button');
      b.className = 'rs-card';
      b.style.borderColor = R.color;
      b.innerHTML = `<canvas width="120" height="120"></canvas><div class="rs-name" style="color:${R.color}">${R.name}</div><div class="rs-desc">${R.goal}</div>`;
      b.addEventListener('mouseenter', () => { b.style.boxShadow = `0 0 24px ${R.color}`; sfx('hover'); });
      b.addEventListener('mouseleave', () => { b.style.boxShadow = ''; });
      b.addEventListener('click', () => { show('screen-roleselect', false); cb(r); });
      box.appendChild(b);
      CL.Render.portrait(b.querySelector('canvas'), S.data.avatars.includes(S.data.avatar) ? (D.AVATARS.find(a => a.id === S.data.avatar) || D.AVATARS[0]).color : '#eee', { role: r, weapon: r === 'murderer' ? null : roleWeapon(r), skin: r === 'sheriff' ? S.data.equipped.sheriff : S.data.equipped.murderer });
    }
    show('screen-roleselect', true);
  }
  function roleWeapon(r) { return r === 'murderer' ? 'knife' : r === 'sheriff' ? 'sheriffGun' : r === 'doctor' ? 'medicGun' : null; }
  function showReveal(human, game) {
    const R = D.ROLES[human.role];
    $('revealRole').textContent = R.name;
    $('revealRole').style.color = R.color;
    $('revealRole').style.textShadow = `0 0 40px ${R.color}, 4px 4px 0 #000`;
    $('revealGoal').textContent = R.goal;
    $('revealKeys').innerHTML = ROLE_KEYS[human.role].map(k => `<span>${k}</span>`).join('');
    $('revealExtra').textContent = (human.role === 'doctor' ? (game.doctorCount === 2 ? 'There are 2 Doctors this round.' : 'You are the only Doctor this round.') : '') +
      (human.role === 'murderer' && human.hasBombPack ? ' Bomb Pack ready: press 4, then F to plant.' : '') +
      (S.data.revealMurderer && human.role !== 'murderer' ? ' Press M to reveal the Murderer.' : '') +
      (S.data.revealAll ? ' Press V to reveal all roles.' : '') +
      ` Double-tap ${human.role === 'murderer' ? 'M' : 'E'} to call an emergency meeting (you have ${human.meetingsLeft} this round).`;
    const cv = $('revealPortrait');
    cv.style.color = R.color;
    CL.Render.portrait(cv, human.color, { skinTone: human.skinTone, role: human.role, weapon: human.role === 'murderer' ? null : roleWeapon(human.role), skin: human.skinFor() });
    show('screen-reveal', true);
  }

  // ---------- HUD ----------
  let hudCache = {};
  function setHtml(id, html) { if (hudCache[id] !== html) { hudCache[id] = html; $(id).innerHTML = html; } }
  function updateHud(g) {
    const h = g.human, t = g.time, R = D.ROLES[h.role];
    setHtml('hudRole', `<span style="color:${R.color}">${R.name}</span><small>${h.alive ? (h.stats.revived ? 'Revived — back in action' : 'Codename: ' + U.esc(h.name)) : 'ELIMINATED'}</small>`);
    $('hudRole').style.color = R.color;
    let w = '';
    if (h.alive) {
      if (h.role === 'murderer') {
        const gun = h.weapon === 'gun';
        w += `<div class="hud-line"><span>WEAPON</span><span class="v">${gun ? 'PISTOL' : h.weapon === 'bomb' ? 'BOMB PACK' : 'KNIFE'}</span></div>`;
        if (h.weapon === 'bomb') {
          const cd = U.clamp((h.nextBomb - t) / D.BOMB.cooldown, 0, 1);
          w += `<div class="hud-line"><span>BOMBS [F]</span><span class="v">${h.bombs} / ${D.BOMB.charges}</span></div><div class="bar red"><i style="width:${((1 - cd) * 100).toFixed(0)}%"></i></div>`;
          w += `<div class="hud-line"><span>PISTOL</span><span class="v">${h.reloadUntil ? 'RELOADING' : h.mag + ' / ' + D.GUN.mag}</span></div>`;
        } else if (gun) {
          if (h.reloadUntil) {
            const p = U.clamp((t - h.reloadStart) / D.GUN.reload, 0, 1);
            w += `<div class="hud-line"><span>AMMO</span><span class="v c-red">RELOADING</span></div><div class="bar red"><i style="width:${(p * 100).toFixed(0)}%"></i></div>`;
          } else {
            const cd = U.clamp((h.nextFire - t) / D.GUN.cooldown, 0, 1);
            w += `<div class="hud-line"><span>AMMO</span><span class="v">${h.mag} / ${D.GUN.mag}</span></div><div class="bar"><i style="width:${((1 - cd) * 100).toFixed(0)}%"></i></div>`;
          }
        } else {
          const cd = U.clamp((h.nextKnife - t) / D.KNIFE.cooldown, 0, 1);
          w += `<div class="hud-line"><span>KNIFE</span><span class="v">${cd > 0 ? 'COOLDOWN' : 'READY'}</span></div><div class="bar red"><i style="width:${((1 - cd) * 100).toFixed(0)}%"></i></div>`;
          w += `<div class="hud-line"><span>PISTOL</span><span class="v">${h.reloadUntil ? 'RELOADING' : h.mag + ' / ' + D.GUN.mag}</span></div>`;
        }
        w += `<div class="hud-line"><span>KILL BONUS</span><span class="v">${U.fmtMoney(h.stats.kills * D.KILL_BONUS.murderer)}</span></div>`;
        w += `<div class="hud-line"><span>DISGUISE [1]</span><span class="${h.disguised ? 'tag-on' : 'tag-off'}">${h.disguised ? 'ON — WEAPON HIDDEN' : 'OFF — WEAPON OUT'}</span></div>`;
      } else if (h.role === 'sheriff') {
        const cd = U.clamp((h.nextFire - t) / D.SHERIFF_GUN.cooldown, 0, 1);
        w += `<div class="hud-line"><span>WEAPON</span><span class="v c-blue">REVOLVER</span></div>`;
        w += `<div class="hud-line"><span>AMMO</span><span class="v">∞</span></div>`;
        w += `<div class="hud-line"><span>COOLDOWN</span><span class="v">${cd > 0 ? (cd * D.SHERIFF_GUN.cooldown).toFixed(1) + 's' : 'READY'}</span></div><div class="bar blue"><i style="width:${((1 - cd) * 100).toFixed(0)}%"></i></div>`;
      } else if (h.role === 'doctor') {
        const cd = U.clamp((h.nextFire - t) / D.MEDIC_GUN.cooldown, 0, 1);
        w += `<div class="hud-line"><span>BLASTER</span><span class="v">${cd > 0 ? (cd * D.MEDIC_GUN.cooldown).toFixed(1) + 's' : 'READY'}</span></div><div class="bar"><i style="width:${((1 - cd) * 100).toFixed(0)}%"></i></div>`;
        w += `<div class="hud-line"><span>HEALS</span><span class="pips">${'✚'.repeat(h.heals)}${'<span style="opacity:.25">✚</span>'.repeat(Math.max(0, D.HEALS_PER_DOCTOR - h.heals))}</span></div>`;
        w += `<div class="hud-line"><span>REMAINING</span><span class="v">${h.heals} / ${D.HEALS_PER_DOCTOR}</span></div>`;
        w += `<div class="hud-line"><span>MEDKIT</span><span>Press <kbd>H</kbd></span></div>`;
      } else {
        const p = U.clamp(h.stillT / D.STILL_LIMIT, 0, 1);
        w += `<div class="hud-line"><span>STILLNESS</span><span class="v ${p > 0.4 ? 'c-red' : ''}">${h.stillT.toFixed(1)}s / ${D.STILL_LIMIT}s</span></div><div class="bar ${p > 0.4 ? 'red' : 'green'}"><i style="width:${(p * 100).toFixed(0)}%"></i></div>`;
      }
    }
    setHtml('hudWeapon', w);
    // Intel panels from the Reveal Murderer / Reveal All Roles abilities.
    let intel = '';
    const row = p => `<div class="intel-row${p.alive ? '' : ' dead'}"><span class="sw" style="background:${p.color}"></span><b>${U.esc(p.name)}${p.isHuman ? ' (YOU)' : ''}</b><span class="intel-role" style="color:${D.ROLES[p.role].color}">${D.ROLES[p.role].name}</span>${p.alive ? '' : '<span class="intel-kia">KIA</span>'}</div>`;
    if (app.showAllRoles && S.data.revealAll) {
      intel = `<div class="intel-title">ALL ROLES <span>[V] hide</span></div>` + g.players.map(row).join('');
    } else if (app.showMurderer && S.data.revealMurderer && h.role !== 'murderer') {
      const m = g.players.find(p => p.role === 'murderer');
      intel = `<div class="intel-title">MURDERER <span>[M] hide</span></div>` + row(m);
    }
    setHtml('hudIntel', intel);
    setHtml('hudAlive', g.aliveCount() + '/' + g.players.length);
    setHtml('hudMeetings', String(h.meetingsLeft));
    setHtml('hudSpeed', String(Math.round(h.speedStat)));
    const left = g.timeLeft();
    setHtml('hudTimer', U.fmtTime(Math.ceil(left)));
    $('hudTimerChip').classList.toggle('low', left <= 30);
    const warn = $('hudWarn');
    if (h.alive && h.role === 'innocent' && h.stillT > 2 && g.isActive()) {
      warn.textContent = 'MOVE! ' + Math.max(0, D.STILL_LIMIT - h.stillT).toFixed(1) + 's';
      warn.classList.add('on');
    } else warn.classList.remove('on');
    const hints = {
      murderer: '[1] Disguise [2] Gun [3] Knife' + (h.hasBombPack ? ' [4] Bombs [F] Plant' : '') + ' [E] Quick stab [Q] Quick shot [MM] Meeting',
      sheriff: '[LMB/Space] Shoot  [EE] Meeting  — a wrong shot eliminates you too',
      innocent: 'Keep moving  [W/S] Ladders  [EE] Meeting',
      doctor: '[H] Medkit  [LMB/Space] Blaster (5s)  [EE] Meeting  — the Murderer can never be revived',
    };
    setHtml('hudHint', hints[h.role] + (app.eHintUntil > performance.now() ? '  —  press E again to call a meeting!' : ''));
  }
  function resetHud() { hudCache = {}; }

  // ---------- touch controls ----------
  let meetArmedUntil = 0;
  function initTouch(a) {
    // Joystick: drag inside the circle; horizontal = walk, vertical = climb ladders.
    const joy = $('joy'), knob = $('joyKnob');
    let pid = null;
    const setJoy = e => {
      const r = joy.querySelector('.joy-base').getBoundingClientRect();
      const R = r.width / 2;
      let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
      const len = Math.hypot(dx, dy);
      if (len > R) { dx *= R / len; dy *= R / len; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const nx = dx / R, ny = dy / R;
      a.touch.move = Math.abs(nx) > 0.25 ? Math.sign(nx) : 0;
      a.touch.climb = Math.abs(ny) > 0.55 ? Math.sign(ny) : 0;
    };
    const endJoy = () => { pid = null; knob.style.transform = ''; a.touch.move = 0; a.touch.climb = 0; };
    joy.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; joy.setPointerCapture(pid); setJoy(e); });
    joy.addEventListener('pointermove', e => { if (e.pointerId === pid) setJoy(e); });
    joy.addEventListener('pointerup', endJoy);
    joy.addEventListener('pointercancel', endJoy);
    // Action buttons fire on press (not on release) so they feel instant.
    document.querySelectorAll('#touchUI [data-code]').forEach(b => b.addEventListener('pointerdown', e => {
      e.preventDefault();
      a.handleCode(b.dataset.code);
    }));
    $('tRevM').addEventListener('pointerdown', e => { e.preventDefault(); a.handleCode('KeyM'); });
    $('tRevV').addEventListener('pointerdown', e => { e.preventDefault(); a.handleCode('KeyV'); });
    // Meeting: tap once to arm, tap again to confirm (like the double-tap on the keyboard).
    $('tMeet').addEventListener('pointerdown', e => {
      e.preventDefault();
      const g = a.game;
      if (!g || !g.human.alive) return;
      if (performance.now() < meetArmedUntil) {
        meetArmedUntil = 0;
        const r = g.requestMeeting(g.human);
        if (!r.ok) { toast(r.msg, 'bad'); sfx('deny'); }
      } else { meetArmedUntil = performance.now() + 2000; sfx('hover'); }
    });
  }
  function updateTouch(g, visible) {
    show('touchUI', visible);
    if (!visible) return;
    const h = g.human, r = h.role, mur = r === 'murderer';
    const vis = (id, on) => { $(id).hidden = !on; };
    const armed = r === 'murderer' || r === 'sheriff' || r === 'doctor';
    vis('tAttack', armed);
    $('tAttack').textContent = mur ? (h.weapon === 'bomb' ? 'PLANT' : 'ATTACK') : 'SHOOT';
    $('tAttack').className = 'tbtn t-attack ' + r;
    vis('tDisg', mur); vis('tGun', mur); vis('tKnife', mur);
    vis('tBomb', mur && h.hasBombPack); vis('tPlant', mur && h.weapon === 'bomb');
    vis('tStab', mur); vis('tShot', mur); vis('tReload', mur && h.weapon === 'gun');
    vis('tHeal', r === 'doctor');
    $('tDisg').classList.toggle('on', mur && h.disguised);
    $('tGun').classList.toggle('on', mur && !h.disguised && h.weapon === 'gun');
    $('tKnife').classList.toggle('on', mur && !h.disguised && h.weapon === 'knife');
    $('tBomb').classList.toggle('on', mur && !h.disguised && h.weapon === 'bomb');
    const armedMeet = performance.now() < meetArmedUntil;
    $('tMeet').innerHTML = armedMeet ? 'TAP AGAIN<br>TO CALL' : `MEETING<br><small>${h.meetingsLeft} left</small>`;
    $('tMeet').classList.toggle('armed', armedMeet);
    vis('tRevM', S.data.revealMurderer && !mur);
    vis('tRevV', S.data.revealAll);
    $('tRevM').classList.toggle('on', !!app.showMurderer);
    $('tRevV').classList.toggle('on', !!app.showAllRoles);
  }

  // ---------- doctor medkit ----------
  let healSel = null, healSig = '';
  function openHeal() {
    healSel = null; healSig = '';
    $('healMsg').textContent = '';
    show('screen-heal', true);
    renderHeal(app.game);
  }
  function closeHeal() { show('screen-heal', false); }
  function renderHeal(g) {
    const h = g.human;
    const dead = g.players.filter(p => !p.alive && p !== h);
    const sig = dead.map(p => p.id).join(',') + '|' + h.heals + '|' + healSel;
    if (sig === healSig) return;
    healSig = sig;
    $('healLeft').textContent = `HEALS: ${h.heals} / ${D.HEALS_PER_DOCTOR}`;
    const list = $('healList');
    list.innerHTML = '';
    if (!dead.length) list.innerHTML = '<div class="heal-empty">No eliminated operatives. Everyone is still standing.</div>';
    if (healSel != null && !dead.some(p => p.id === healSel)) healSel = null;
    for (const p of dead) {
      const isM = p.role === 'murderer';
      const b = document.createElement('button');
      b.className = 'pcard' + (healSel === p.id ? ' sel' : '');
      b.disabled = isM || h.heals <= 0;
      b.innerHTML = `<canvas width="54" height="54"></canvas><div><div class="pn">${U.esc(p.name)}</div><div class="ps">${isM ? 'CANNOT BE REVIVED' : 'ELIMINATED ' + U.fmtTime(g.time - p.stats.deathT) + ' AGO'}</div></div>`;
      b.addEventListener('click', () => { healSel = p.id; renderHeal(g); });
      list.appendChild(b);
      CL.Render.portrait(b.querySelector('canvas'), p.color, { skinTone: p.skinTone, dead: true });
    }
    const btn = $('healConfirm');
    btn.disabled = healSel == null || h.heals <= 0;
    btn.textContent = healSel != null ? `REVIVE ${g.byId(healSel).name.toUpperCase()} (1 HEAL)` : 'CONFIRM REVIVE';
  }
  function confirmHeal() {
    const g = app.game;
    if (!g || healSel == null) return;
    const res = g.revive(g.human, g.byId(healSel));
    $('healMsg').textContent = res.msg;
    if (res.ok) { healSel = null; toast(res.msg, 'good'); setTimeout(() => { if (isOn('screen-heal')) closeHeal(); }, 500); }
    else sfx('deny');
    healSig = '';
    renderHeal(g);
  }

  // ---------- meeting ----------
  let mSel = null, mLogN = 0, mVersion = -1, mResultShown = false;
  function openMeeting(g) {
    const m = g.meeting;
    mSel = null; mLogN = 0; mVersion = -1; mResultShown = false;
    $('mSub').innerHTML = `Called by <b>${U.esc(m.caller.name)}${m.caller.isHuman ? ' (YOU)' : ''}</b> — the most votes is eliminated. Ties eliminate nobody.`;
    $('mLog').innerHTML = '<div class="sys">&gt; Secure channel open. All operatives report in.</div>';
    $('mResult').classList.add('hidden');
    const grid = $('mGrid');
    grid.innerHTML = '';
    for (const p of g.players) {
      const voter = m.voters.includes(p);
      const b = document.createElement('button');
      b.className = 'pcard' + (voter ? '' : ' dead');
      b.dataset.id = p.id;
      b.disabled = !voter || p.isHuman || !g.human.alive || !m.voters.includes(g.human);
      b.innerHTML = `<canvas width="54" height="54"></canvas><div><div class="pn">${U.esc(p.name)}${p.isHuman ? ' (YOU)' : ''}</div><div class="ps">${voter ? 'ACTIVE' : 'ELIMINATED'}</div></div>`;
      b.addEventListener('click', () => {
        if (m.votes.has(g.human.id) || m.stage !== 'voting') return;
        mSel = p.id;
        sfx('hover');
        grid.querySelectorAll('.pcard').forEach(x => x.classList.toggle('sel', +x.dataset.id === mSel));
        $('mSubmit').disabled = false;
        $('mSubmit').textContent = 'VOTE ' + p.name.toUpperCase();
      });
      grid.appendChild(b);
      CL.Render.portrait(b.querySelector('canvas'), p.color, { skinTone: p.skinTone, dead: !voter });
    }
    $('mSubmit').disabled = true;
    $('mSubmit').textContent = 'SUBMIT VOTE';
    const canVote = g.human.alive && m.voters.includes(g.human);
    $('mSkip').disabled = !canVote;
    $('mStatus').textContent = canVote ? 'Select a suspect, then submit — or skip.' : 'SPECTATING — eliminated players cannot vote.';
    show('screen-meeting', true);
  }
  function submitVote(skip) {
    const g = app.game;
    if (!g || !g.meeting) return;
    if (!skip && mSel == null) return;
    if (g.castVote(g.human, skip ? null : mSel)) {
      $('mSubmit').disabled = true; $('mSkip').disabled = true;
      $('mGrid').querySelectorAll('.pcard').forEach(x => { x.disabled = true; });
      $('mStatus').textContent = skip ? 'You skipped your vote.' : 'Vote submitted: ' + g.byId(mSel).name;
    }
  }
  function updateMeeting(g) {
    const m = g.meeting;
    if (!m) return;
    const left = Math.max(0, Math.ceil(m.dur - m.t));
    const tn = $('mTimer');
    tn.textContent = m.stage === 'voting' ? left : '0';
    tn.classList.toggle('low', m.stage === 'voting' && left <= 5);
    if (m.version !== mVersion) {
      mVersion = m.version;
      const log = $('mLog');
      while (mLogN < m.statements.length) {
        const s = m.statements[mLogN++];
        const d = document.createElement('div');
        d.innerHTML = `<b style="color:${s.speaker.color}">${U.esc(s.speaker.name)}:</b> ${U.esc(s.text)}`;
        log.appendChild(d);
        log.scrollTop = log.scrollHeight;
      }
      $('mGrid').querySelectorAll('.pcard').forEach(card => {
        const id = +card.dataset.id;
        let badge = card.querySelector('.badge');
        if (m.votes.has(id) && !badge) { badge = document.createElement('span'); badge.className = 'badge'; badge.textContent = 'VOTED'; card.appendChild(badge); }
      });
      if (m.stage === 'result' && !mResultShown) showMeetingResult(g);
    }
  }
  function showMeetingResult(g) {
    mResultShown = true;
    const m = g.meeting, o = m.outcome;
    $('mGrid').querySelectorAll('.pcard').forEach(card => {
      const n = m.tally.get(+card.dataset.id);
      if (n) { const v = document.createElement('span'); v.className = 'votes'; v.textContent = n; card.appendChild(v); }
    });
    const el = $('mResult');
    let html = '';
    if (o.type === 'eject') {
      const R = D.ROLES[o.role];
      const isM = o.role === 'murderer';
      html = `<canvas width="130" height="130"></canvas><div class="mr-title">${U.esc(o.victim.name)}${o.victim.isHuman ? ' (YOU)' : ''} WAS ELIMINATED</div>
        <div class="mr-sub" style="color:${R.color}">${U.esc(o.victim.name)} was ${isM ? 'THE MURDERER!' : (o.role === 'innocent' ? 'an INNOCENT.' : 'the ' + R.name + '.')}</div>`;
    } else {
      html = `<div class="mr-title">${o.type === 'tie' ? 'TIED VOTE' : 'NO VOTES CAST'}</div><div class="mr-sub muted">Nobody was eliminated.</div>`;
    }
    const counts = [];
    for (const [id, n] of m.tally) counts.push(`${U.esc(g.byId(id).name)}: ${n}`);
    const skipped = [...m.votes.values()].filter(v => v == null).length;
    const missing = m.voters.length - m.votes.size;
    html += `<div class="mr-tally">${counts.join(' &nbsp;•&nbsp; ') || 'No votes'}${skipped ? ' &nbsp;•&nbsp; Skipped: ' + skipped : ''}${missing ? ' &nbsp;•&nbsp; No vote: ' + missing : ''}</div>`;
    el.innerHTML = html;
    el.classList.remove('hidden');
    if (o.type === 'eject') CL.Render.portrait(el.querySelector('canvas'), o.victim.color, { skinTone: o.victim.skinTone, role: o.role, weapon: roleWeapon(o.role), dead: false });
    $('mSubmit').disabled = true; $('mSkip').disabled = true;
  }
  function closeMeeting() { show('screen-meeting', false); }

  // ---------- spectator ----------
  function updateSpectator(g, skipping) {
    $('specInfo').textContent = `${g.aliveCount()} OPERATIVES ACTIVE  //  ${U.fmtTime(Math.ceil(g.timeLeft()))} LEFT`;
    $('specSkipping').classList.toggle('hidden', !skipping);
    $('specFoot').classList.toggle('hidden', skipping);
    $('btnSkip').disabled = skipping;
    if (skipping) $('skTime').textContent = 'ROUND CLOCK T+' + U.fmtTime(g.time) + '  //  ' + g.aliveCount() + ' ACTIVE';
  }

  // ---------- victory / results ----------
  function showVictory(g) {
    const team = g.winner === 'team';
    const h = g.human;
    const won = h.role === 'murderer' ? !team : team;
    $('victoryText').textContent = team ? 'SURVIVING TEAM WINS!' : 'MURDERER WINS!';
    $('victoryText').style.color = team ? '#5cc8ff' : '#ff3b3b';
    $('victorySub').textContent = (g.timeUp ? 'TIME RAN OUT \u2014 ' : '') + (won ? 'MISSION ACCOMPLISHED' : 'MISSION FAILED');
    $('victorySub').style.color = won ? '#ffc531' : '#b0b8c0';
    show('screen-victory', true);
  }
  function showResults(g, reward, newBalance) {
    const team = g.winner === 'team';
    $('resWinner').textContent = team ? 'SURVIVING TEAM WINS' : 'MURDERER WINS';
    $('resWinner').style.color = team ? '#5cc8ff' : '#ff3b3b';
    $('resMeta').textContent = `Difficulty: ${D.DIFF[g.difficulty].label}  •  Round length: ${U.fmtTime(g.endTime)}${g.timeUp ? ' (time ran out)' : ''}  •  Doctors this round: ${g.doctorCount}`;
    $('resCash').textContent = '+' + U.fmtMoney(reward);
    const br = g.rewardBreakdown();
    $('resBreak').textContent = br.bonus ? `${U.fmtMoney(br.base)} result + ${U.fmtMoney(br.bonus)} bonus (${br.bonusText})` : `${U.fmtMoney(br.base)} result`;
    $('resBal').textContent = 'Balance: ' + U.fmtMoney(newBalance);
    const rows = g.results();
    let html = '<tr><th>OPERATIVE</th><th>ROLE</th><th>STATUS</th><th>KILLS</th><th>HEALS USED</th><th>SURVIVAL TIME</th></tr>';
    for (const r of rows) {
      const R = D.ROLES[r.role];
      html += `<tr class="${r.isHuman ? 'me' : ''}"><td><span class="sw" style="background:${r.color}"></span>${U.esc(r.name)}${r.isHuman ? ' <b class="c-teal">(YOU)</b>' : ''}</td>
        <td class="role" style="color:${R.color}">${R.name}</td><td>${r.status}</td><td>${r.kills}</td><td>${r.heals}</td><td>${U.fmtTime(r.survival)}</td></tr>`;
    }
    $('resTable').innerHTML = html;
    show('screen-results', true);
  }

  function hideAllRound() {
    for (const id of ['touchUI', 'screen-intro', 'screen-roleselect', 'screen-reveal', 'hud', 'screen-heal', 'screen-meeting', 'screen-pause', 'screen-spectator', 'screen-victory', 'screen-results']) show(id, false);
    $('pauseMain').classList.remove('hidden');
    $('pauseConfirm').classList.add('hidden');
    $('toasts').innerHTML = '';
  }

  return {
    init, show, isOn, toast, banner, showMenu, renderMoney, shopVisible, animateShop, renderSettings,
    showIntro, showRoleSelect, showReveal, updateHud, resetHud,
    initTouch, updateTouch, openHeal, closeHeal, renderHeal, openMeeting, updateMeeting, closeMeeting,
    updateSpectator, showVictory, showResults, hideAllRound,
  };
})();
