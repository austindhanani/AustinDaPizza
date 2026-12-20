/* Menus & screens: main menu, boss select, boss list, pillows, shop, codes, stats, settings,
   victory/defeat screens, modal confirmations. */
PF.UI = (function () {
  const C = PF.CONFIG, A = PF.Art, P = PF.Progress;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const S = () => PF.Save.data;
  let current = 'menu';
  let settingsFromPause = false;
  let selectedPillow = null; // Pillows menu: hovered/clicked pillow, equipped with keys 1/2/3

  // ---------- helpers ----------
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function fmt(n) { return Number(n).toLocaleString(); }
  function toast(msg, kind) {
    const t = $('#toast'); t.textContent = msg; t.className = 'show ' + (kind || '');
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.className = ''; }, 2400);
  }
  function rarityBadge(p) {
    const r = PF.RARITIES[p.rarity];
    return r ? `<span class="rarity rarity-${p.rarity}" style="--rc:${r.color}">${r.label}</span>` : '';
  }
  // Pillows you can count toward completion: progression pillows only (limited ones are extras)
  const progressionPillows = () => PF.PILLOWS.filter((p) => !p.limited);
  function countdownText(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
  }
  function refreshCoins() { $$('.coin-val').forEach((el) => { el.textContent = fmt(S().coins); }); }
  function stars(n) { const lvl = Math.min(5, Math.ceil(n / 3)); return '★'.repeat(lvl) + '☆'.repeat(5 - lvl); }
  function drawBossPreviews(root) { $$('canvas[data-boss]', root).forEach((cv) => PF.BossArt.drawPreview(cv, cv.dataset.boss, 0.4, cv.dataset.locked === '1')); }
  function drawPillowPreviews(root) { $$('canvas[data-pillow]', root).forEach((cv) => PF.BossArt.drawPillowPreview(cv, cv.dataset.pillow, 0.6, cv.dataset.locked === '1')); }

  // ---------- navigation ----------
  function show(name) {
    PF.Input.cancelCapture();
    current = name;
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 'screen-' + name));
    refreshCoins();
    const renderers = { menu: renderMenu, play: renderBossSelect, realm: renderRealm, bosslist: renderBossList, pillows: renderPillows, shop: renderShop, codes: renderCodes, stats: renderStats, settings: renderSettings };
    if (renderers[name]) renderers[name]();
    const body = $('#screen-' + name + ' .screen-body'); if (body) body.scrollTop = 0;
  }
  function goMenu() {
    PF.Game.stop();
    $('#result').classList.add('hidden');
    $('#screens').classList.remove('in-game', 'over-game');
    settingsFromPause = false;
    PF.Audio.playMusic('menu');
    show('menu');
  }
  function startBoss(id) {
    if (!P.isBossUnlocked(id)) { toast('Defeat the previous boss to unlock this one.', 'err'); PF.Audio.play('error'); return; }
    PF.Audio.unlock(); PF.Audio.play('click');
    $('#result').classList.add('hidden');
    $('#screens').classList.add('in-game');
    PF.Game.start(id);
  }

  // ---------- main menu ----------
  function renderMenu() {
    const d = S();
    const realm = P.realmUnlocked();
    $('#btn-realm').classList.toggle('hidden', !realm);
    const mainDone = PF.MAIN_BOSSES().filter((b) => d.defeatedBosses.includes(b.id)).length;
    const realmDone = PF.REALM_BOSSES().filter((b) => d.defeatedBosses.includes(b.id)).length;
    const pillowsOwned = progressionPillows().filter((p) => d.unlockedPillows.includes(p.id)).length;
    $('#menu-progress').innerHTML = `Bosses defeated <b>${mainDone} / ${PF.MAIN_BOSSES().length}</b>${realm ? ` · Unknown Realm <b>${realmDone} / ${PF.REALM_BOSSES().length}</b>` : ''} · Pillows <b>${pillowsOwned} / ${realm ? progressionPillows().length : progressionPillows().filter((p) => !p.realm).length}</b> · Max HP <b>${d.maxHp}</b>${PF.Save.storageOk ? '' : '<br><span style="color:#ff6a7a">⚠ Saving is unavailable in this browser mode</span>'}`;
  }

  // ---------- boss select ----------
  function bossCard(b, i) {
    const unlocked = P.isBossUnlocked(b.id), defeated = P.isBossDefeated(b.id);
    const pil = PF.pillowById(b.pillow);
    const cp = P.checkpointFor(b.id);
    const status = defeated ? ['defeated', '✔ DEFEATED'] : unlocked ? ['available', 'AVAILABLE'] : ['locked', '🔒 LOCKED'];
    const reward = defeated ? `${fmt(PF.replayReward(b.id))} coins (replay)` : `${fmt(b.reward)} coins`;
    return `<button class="boss-card ${unlocked ? '' : 'locked'}" style="--bc:${b.color}" data-boss-id="${b.id}" ${unlocked ? '' : 'aria-disabled="true"'}>
      <canvas data-boss="${b.id}" data-locked="${unlocked ? 0 : 1}"></canvas>
      <span class="bc-num">#${i + 1}</span><span class="bc-status ${status[0]}">${status[1]}</span>
      <div class="bc-body">
        <div class="bc-name">${unlocked ? esc(b.name) : esc(b.name)}</div>
        <div class="bc-meta"><span class="diff" title="Difficulty">${stars(i + 1)}</span><span>${fmt(PF.bossMaxHp(b.id))} HP</span></div>
        <div class="bc-reward"><canvas data-pillow="${pil.id}" data-locked="${P.isPillowUnlocked(pil.id) ? 0 : 1}"></canvas><span>${esc(pil.name)}${defeated ? ' ✔' : ''} ${rarityBadge(pil)}</span></div>
        <div class="bc-meta"><span>Reward: ${reward}</span></div>
        ${cp ? `<div class="bc-cp">⚑ Checkpoint: ${fmt(cp)} HP left</div>` : ''}
      </div></button>`;
  }
  function renderBossSelect() {
    const grid = $('#boss-grid');
    grid.innerHTML = PF.MAIN_BOSSES().map(bossCard).join('');
    $$('.boss-card', grid).forEach((el) => el.addEventListener('click', () => startBoss(el.dataset.bossId)));
    requestAnimationFrame(() => { drawBossPreviews(grid); drawPillowPreviews(grid); });
  }
  function renderRealm() {
    const grid = $('#realm-grid');
    if (!P.realmUnlocked()) { show('menu'); return; }
    grid.innerHTML = PF.REALM_BOSSES().map((b, i) => bossCard(b, i)).join('');
    $$('.boss-card', grid).forEach((el) => el.addEventListener('click', () => startBoss(el.dataset.bossId)));
    requestAnimationFrame(() => { drawBossPreviews(grid); drawPillowPreviews(grid); });
  }

  // ---------- boss list ----------
  function renderBossList() {
    const list = $('#boss-list');
    const shown = P.realmUnlocked() ? PF.BOSSES : PF.MAIN_BOSSES();
    list.innerHTML = shown.map((b, i) => {
      const realmHead = b.id === 'shadow_king' ? '<h3 class="realm-head glitch-text" data-text="The Unknown Realm">The Unknown Realm</h3>' : '';
      const n = b.realm ? i - PF.MAIN_BOSSES().length : i;
      const unlocked = P.isBossUnlocked(b.id), defeated = P.isBossDefeated(b.id);
      const pil = PF.pillowById(b.pillow);
      return `${realmHead}<div class="bl-row ${b.realm ? 'realm-row' : ''}" style="--bc:${b.color}">
        <canvas data-boss="${b.id}" data-locked="${unlocked ? 0 : 1}"></canvas>
        <div><h4>#${n + 1} ${esc(b.name)}</h4><div class="bl-title">${esc(b.title)} · <span class="diff">${stars(i + 1)}</span> · ${fmt(PF.bossMaxHp(b.id))} HP</div>
          <ul>${b.attacks.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div>
        <div class="bl-side">
          <span class="tag ${defeated ? '' : 'lock'}">${defeated ? '✔ Defeated' : unlocked ? 'Unlocked' : '🔒 Locked'}</span>
          <canvas data-pillow="${pil.id}" data-locked="${P.isPillowUnlocked(pil.id) ? 0 : 1}"></canvas>
          <span>Unlocks: ${esc(pil.name)} ${rarityBadge(pil)}</span>
          <span class="price"><i class="coin-ico"></i>${fmt(b.reward)}</span>
          ${unlocked ? `<button class="btn btn-sm btn-primary" data-fight="${b.id}">Fight</button>` : ''}
        </div></div>`;
    }).join('');
    $$('[data-fight]', list).forEach((el) => el.addEventListener('click', () => startBoss(el.dataset.fight)));
    requestAnimationFrame(() => { drawBossPreviews(list); drawPillowPreviews(list); });
  }

  // ---------- pillows ----------
  function abilityText(p) { return `<b>${esc(p.ability.name)}</b> — ${esc(p.ability.desc)} <span class="muted">(${p.ability.cooldown}s cooldown)</span>`; }
  function pillowStats(p) {
    const m = P.damageMultiplier();
    return `<div class="pc-stats"><div class="pc-stat">Damage<b>${fmt(p.damage * m)}${p.damageProvisional ? '<span class="prov" title="Provisional value">*</span>' : ''}</b>${m > 1 ? `<span class="boost">${fmt(p.damage)} × ${m}</span>` : ''}</div><div class="pc-stat">Knockback<b>${p.knockback}</b></div><div class="pc-stat">Cooldown<b>${p.ability.cooldown}s</b></div></div>`;
  }
  // Damage boost picker: "Off" plus every owned boost. Shown in the Shop and the Pillows menu.
  function boostPicker() {
    const d = S(), owned = C.DAMAGE_BOOSTS.filter((b) => (d.damageBoosts || []).includes(b.id));
    if (!owned.length) return '';
    const opt = (id, label) => `<button data-boost="${id || ''}" class="${(d.equippedBoost || null) === id ? 'on' : ''}" aria-pressed="${(d.equippedBoost || null) === id}">${label}</button>`;
    return `<div class="boost-pick"><span class="eb-title">Damage boost</span><div class="seg">${opt(null, 'Off')}${owned.map((b) => opt(b.id, b.mult + 'x')).join('')}</div></div>`;
  }
  function wireBoostPicker(root, rerender) {
    $$('[data-boost]', root).forEach((b) => b.addEventListener('click', () => {
      const r = P.equipBoost(b.dataset.boost || null);
      if (r.ok) { PF.Audio.play('click'); toast(r.mult > 1 ? `${r.mult}x damage boost equipped` : 'Damage boost off (1x)', 'ok'); } else { PF.Audio.play('error'); toast(r.reason, 'err'); }
      rerender();
    }));
  }
  function renderEquipBar() {
    const d = S(), bar = $('#equip-bar');
    const slots = d.tripleEquips ? [0, 1, 2] : [0];
    bar.innerHTML = `<span class="eb-title">Equipped</span>` + slots.map((i) => {
      const id = d.equipped[i]; const p = id && PF.pillowById(id);
      return `<div class="eq-slot ${p ? 'filled' : ''}"><span class="eq-k">${i + 1}</span>${p ? `<canvas data-pillow="${p.id}"></canvas><span class="eq-n">${esc(p.name)}</span>${i > 0 ? `<button class="eq-x" data-unequip="${i}" title="Remove">✕</button>` : ''}` : '<span class="muted small">Empty slot</span>'}</div>`;
    }).join('') + (d.tripleEquips ? '<span class="muted small">Point at or tap a pillow, then press <b>1</b>, <b>2</b> or <b>3</b> to put it in that slot. In a fight, 1/2/3 switches pillows.</span>' : '<span class="muted small">Buy <b>Triple Equips</b> in the Shop to equip 3 pillows.</span>');
    bar.insertAdjacentHTML('beforeend', boostPicker());
    wireBoostPicker(bar, renderPillows);
    $$('[data-unequip]', bar).forEach((b) => b.addEventListener('click', () => { P.unequip(Number(b.dataset.unequip)); PF.Audio.play('click'); renderPillows(); }));
  }
  function renderPillows() {
    renderEquipBar();
    const d = S(), grid = $('#pillow-grid');
    const realm = P.realmUnlocked();
    grid.innerHTML = PF.PILLOWS.filter((p) => !p.limited || P.isPillowUnlocked(p.id) || P.limitedOfferActive()).map((p) => {
      const unlocked = P.isPillowUnlocked(p.id);
      if (p.realm && !realm) {
        return `<div class="pillow-card mystery"><div class="mystery-art">?</div><div class="pc-name">??? ${rarityBadge(p)}</div><div class="pc-req">🔒 A hidden realm awaits whoever claims the Austin Pillow…</div></div>`;
      }
      const slot = d.equipped.indexOf(p.id);
      const boss = p.boss && PF.bossById(p.boss);
      let actions = '';
      if (unlocked) {
        if (d.tripleEquips) actions = [0, 1, 2].map((i) => `<button class="btn btn-sm ${slot === i ? 'btn-good' : ''}" data-equip="${p.id}" data-slot="${i}" ${slot === i ? 'disabled' : ''}>${slot === i ? '✔ Slot ' + (i + 1) : 'Slot ' + (i + 1)}</button>`).join('');
        else actions = slot === 0 ? '<button class="btn btn-sm btn-good" disabled>✔ Equipped</button>' : `<button class="btn btn-sm btn-primary" data-equip="${p.id}" data-slot="0">Equip</button>`;
      } else actions = p.limited ? `<div class="pc-req">⏳ Limited time: buy it in the Shop</div>` : `<div class="pc-req">🔒 Defeat ${esc(boss.name)}${p.realm ? ' in the Unknown Realm' : ''} to unlock</div>`;
      return `<div class="pillow-card rar-${p.rarity} ${slot >= 0 ? 'equipped' : ''} ${p.id === 'austin' ? 'austin' : ''} ${unlocked && selectedPillow === p.id ? 'selected' : ''}" data-card="${p.id}" data-unlocked="${unlocked ? 1 : 0}">
        <canvas data-pillow="${p.id}" data-locked="${unlocked ? 0 : 1}"></canvas>
        <div class="pc-name">${esc(p.name)} ${rarityBadge(p)}</div>
        <div>${unlocked ? '<span class="tag">Unlocked</span>' : '<span class="tag lock">Locked</span>'}</div>
        ${pillowStats(p)}
        <div class="pc-ab">${abilityText(p)}</div>
        <div class="pc-actions">${actions}</div></div>`;
    }).join('') ;
    $$('[data-equip]', grid).forEach((b) => b.addEventListener('click', () => {
      const r = P.equip(b.dataset.equip, Number(b.dataset.slot));
      if (r.ok) { PF.Audio.play('click'); toast(`${PF.pillowById(b.dataset.equip).name} equipped`, 'ok'); } else { PF.Audio.play('error'); toast(r.reason, 'err'); }
      renderPillows();
    }));
    $$('[data-card]', grid).forEach((c) => {
      if (c.dataset.unlocked !== '1') return;
      const pick = () => { selectedPillow = c.dataset.card; $$('.pillow-card.selected', grid).forEach((x) => x.classList.remove('selected')); c.classList.add('selected'); };
      c.addEventListener('mouseenter', pick);
      c.addEventListener('click', pick);
    });
    requestAnimationFrame(() => drawPillowPreviews($('#screen-pillows')));
  }
  function equipSelectedToSlot(slot) {
    if (!selectedPillow) { toast('Point at or tap a pillow first, then press 1, 2 or 3.', 'err'); return; }
    if (slot > 0 && !S().tripleEquips) { PF.Audio.play('error'); toast('Buy Triple Equips in the Shop to use slots 2 and 3.', 'err'); return; }
    const r = P.equip(selectedPillow, slot);
    if (r.ok) { PF.Audio.play('click'); toast(`${PF.pillowById(selectedPillow).name} → slot ${slot + 1}`, 'ok'); } else { PF.Audio.play('error'); toast(r.reason, 'err'); }
    renderPillows();
  }

  // ---------- shop (special abilities only; pillows live in the Pillows menu) ----------
  function renderShop() {
    const box = $('#shop-content');
    const d = S();
    const pct = ((d.maxHp - C.PLAYER_START_HP) / (C.PLAYER_MAX_HP_CAP - C.PLAYER_START_HP)) * 100;
    const hpBtns = C.HEALTH_UPGRADES.map((u) => {
      const st = P.healthUpgradeState(u);
      return `<div><button class="btn ${st.ok ? 'btn-good' : ''}" data-hp="${u.id}" ${st.ok ? '' : 'disabled'}>+${u.amount} HP<small><i class="coin-ico" style="width:12px;height:12px"></i> ${fmt(u.cost)}</small></button><div class="reason">${st.ok ? '' : esc(st.reason)}</div></div>`;
    }).join('');
    const mult = P.damageMultiplier();
    const dmgBtns = C.DAMAGE_BOOSTS.map((bo) => {
      const st = P.damageBoostState(bo);
      const label = st.owned ? `✔ ${bo.mult}x Owned` : `${bo.mult}x Damage`;
      return `<div><button class="btn ${st.owned ? 'btn-good' : st.ok ? 'btn-primary' : ''}" data-dmg="${bo.id}" ${st.ok ? '' : 'disabled'}>${label}<small><i class="coin-ico" style="width:12px;height:12px"></i> ${fmt(bo.cost)}</small></button><div class="reason">${st.ok || st.owned ? '' : esc(st.reason)}</div></div>`;
    }).join('');
    const offer = P.limitedOfferActive() ? `<div class="panel limited-panel">
        <div class="limited-head"><h3>🎃 Limited-Time Pillows</h3><span class="countdown">Gone in <b id="offer-countdown">${countdownText(PF.LIMITED_OFFER.endsAt - Date.now())}</b></span></div>
        <p class="muted small">These two special pillows leave the shop forever when the timer hits zero. Pillows you buy are yours to keep.</p>
        <div class="limited-grid">${PF.LIMITED_OFFER.items.map((it) => {
          const p = PF.pillowById(it.pillow), st = P.limitedState(p.id);
          return `<div class="pillow-card rar-${p.rarity}"><canvas data-pillow="${p.id}"></canvas>
            <div class="pc-name">${esc(p.name)} ${rarityBadge(p)}</div>${pillowStats(p)}<div class="pc-ab">${abilityText(p)}</div>
            <div class="pc-actions">${st.owned ? '<button class="btn btn-good btn-sm" disabled>✔ Owned</button>' : `<button class="btn btn-primary btn-sm" data-limited="${p.id}" ${st.ok ? '' : 'disabled'}>Buy · <i class="coin-ico" style="width:12px;height:12px;vertical-align:-2px"></i> ${fmt(it.cost)}</button>${st.ok ? '' : `<div class="reason">${esc(st.reason)}</div>`}`}</div></div>`;
        }).join('')}</div></div>` : '';
    box.innerHTML = `${offer}<div class="shop-grid">
      <div class="panel shop-item"><h3>Damage Boosts <span class="price">⚔ ${mult}x active</span></h3>
        <p>Multiply the damage of <b>every</b> pillow, including swings and special abilities. Each boost can be bought once. Boosts don't add up: only <b>one</b> is equipped at a time, so 2x and 10x gives 10x, not 12x. Buying a bigger boost equips it automatically, and you can switch to any boost you own below or in the Pillows menu.</p>
        <div class="hp-buy dmg-buy">${dmgBtns}</div>
        ${boostPicker()}
      </div>
      <div class="panel shop-item"><h3>Triple Equips <span class="price"><i class="coin-ico"></i>${fmt(C.TRIPLE_EQUIPS_COST)}</span></h3>
        <p>Permanently equip up to <b>three</b> pillows at once. Slot 1 starts each fight. Press <b>1</b>, <b>2</b> or <b>3</b> (or tap the switch buttons on mobile) to swap mid-fight. Each pillow keeps its own stats, ability and cooldown.</p>
        ${d.tripleEquips ? '<button class="btn btn-good" disabled>✔ Owned</button>' : `<button class="btn btn-primary" id="buy-triple" ${d.coins >= C.TRIPLE_EQUIPS_COST ? '' : 'disabled'}>Buy Triple Equips</button>${d.coins >= C.TRIPLE_EQUIPS_COST ? '' : '<div class="reason">Not enough coins</div>'}`}
      </div>
      <div class="panel shop-item"><h3>Quick Abilities <span class="price"><i class="coin-ico"></i>${fmt(C.QUICK_ABILITIES_COST)}</span></h3>
        <p>Use all three equipped abilities <b>without switching pillows</b>. The pillow you're holding does the damage. <b>E</b> uses its own ability, <b>Q</b> uses the next slot's ability and <b>R</b> uses the slot after that.</p>
        <table class="quick-table"><tr><th>Holding</th><th>E</th><th>Q</th><th>R</th></tr><tr><td>Slot 1</td><td>1</td><td>2</td><td>3</td></tr><tr><td>Slot 2</td><td>2</td><td>3</td><td>1</td></tr><tr><td>Slot 3</td><td>3</td><td>1</td><td>2</td></tr></table>
        <p class="muted small">Requires Triple Equips. Each ability keeps one shared cooldown.</p>
        ${(() => { const st = P.quickAbilitiesState(); return st.owned ? '<button class="btn btn-good" disabled>✔ Owned</button>' : `<button class="btn ${st.ok ? 'btn-primary' : ''}" id="buy-quick" ${st.ok ? '' : 'disabled'}>Buy Quick Abilities</button>${st.ok ? '' : `<div class="reason">${esc(st.reason)}</div>`}`; })()}
      </div>
      <div class="panel shop-item"><h3>Health Upgrades <span class="price">❤ ${d.maxHp} / ${C.PLAYER_MAX_HP_CAP}</span></h3>
        <p>Raise your <b>maximum</b> health. Repeatable until ${C.PLAYER_MAX_HP_CAP} HP. Upgrades that would go past the cap are disabled.</p>
        <div class="hp-meter"><div style="width:${pct}%"></div></div>
        <div class="muted small">Base ${C.PLAYER_START_HP} HP · Current max ${d.maxHp} HP · ${C.PLAYER_MAX_HP_CAP - d.maxHp} HP left to cap</div>
        <div class="hp-buy">${hpBtns}</div>
      </div></div>`;
    const tb = $('#buy-triple');
    if (tb) tb.addEventListener('click', () => {
      const r = P.buyTripleEquips();
      if (r.ok) { PF.Audio.play('purchase'); toast('Triple Equips unlocked! Equip more pillows in the Pillows menu.', 'ok'); } else { PF.Audio.play('error'); toast(r.reason, 'err'); }
      refreshCoins(); renderShop();
    });
    $$('[data-hp]', box).forEach((b) => b.addEventListener('click', () => {
      const r = P.buyHealth(b.dataset.hp);
      if (r.ok) { PF.Audio.play('purchase'); toast(`Max HP is now ${r.maxHp}`, 'ok'); } else { PF.Audio.play('error'); toast(r.reason, 'err'); }
      refreshCoins(); renderShop();
    }));
    const qb = $('#buy-quick');
    if (qb) qb.addEventListener('click', () => {
      const r = P.buyQuickAbilities();
      if (r.ok) { PF.Audio.play('purchase'); toast('Quick Abilities unlocked! Use E, Q and R in fights.', 'ok'); } else { PF.Audio.play('error'); toast(r.reason, 'err'); }
      refreshCoins(); renderShop();
    });
    $$('[data-dmg]', box).forEach((b) => b.addEventListener('click', () => {
      const r = P.buyDamageBoost(b.dataset.dmg);
      if (r.ok) { PF.Audio.play('purchase'); toast(r.equipped ? `Bought and equipped: your pillows now deal ${r.mult}x damage!` : `Bought! You still have ${r.mult}x equipped. Switch boosts below.`, 'ok'); } else { PF.Audio.play('error'); toast(r.reason, 'err'); }
      refreshCoins(); renderShop();
    }));
    wireBoostPicker(box, renderShop);
    $$('[data-limited]', box).forEach((b) => b.addEventListener('click', () => {
      const r = P.buyLimited(b.dataset.limited);
      if (r.ok) { PF.Audio.play('unlock'); toast(`${PF.pillowById(b.dataset.limited).name} is yours! Equip it in the Pillows menu.`, 'ok'); } else { PF.Audio.play('error'); toast(r.reason, 'err'); }
      refreshCoins(); renderShop();
    }));
    requestAnimationFrame(() => drawPillowPreviews(box));
    clearInterval(renderShop.timer);
    if (offer) renderShop.timer = setInterval(() => {
      const el = $('#offer-countdown');
      if (!el || current !== 'shop') { clearInterval(renderShop.timer); return; }
      const left = PF.LIMITED_OFFER.endsAt - Date.now();
      if (left <= 0) { clearInterval(renderShop.timer); renderShop(); return; } // the offer disappears
      el.textContent = countdownText(left);
    }, 1000);
  }

  // ---------- codes ----------
  function renderCodes() {
    $('#code-msg').textContent = ''; $('#code-msg').className = 'code-msg';
    $('#code-input').value = '';
    $('#code-count').textContent = `Codes redeemed: ${S().redeemedCodes.length}`;
  }
  function submitCode(e) {
    e.preventDefault();
    const r = P.redeemCode($('#code-input').value);
    const m = $('#code-msg'); m.textContent = r.msg; m.className = 'code-msg ' + (r.ok ? 'ok' : 'err');
    PF.Audio.play(r.ok ? 'purchase' : 'error');
    if (r.ok) $('#code-input').value = '';
    refreshCoins();
    $('#code-count').textContent = `Codes redeemed: ${S().redeemedCodes.length}`;
  }

  // ---------- stats ----------
  function renderStats() {
    const d = S(), s = d.stats;
    const mins = Math.floor(s.playSeconds / 60), secs = s.playSeconds % 60;
    const tiles = [
      ['Bosses defeated', `${d.defeatedBosses.length} / ${P.realmUnlocked() ? PF.BOSSES.length : PF.MAIN_BOSSES().length}`], ['Pillows unlocked', `${progressionPillows().filter((p) => d.unlockedPillows.includes(p.id)).length} / ${P.realmUnlocked() ? progressionPillows().length : progressionPillows().filter((p) => !p.realm).length}`],
      ['Victories', fmt(s.wins)], ['Defeats', fmt(s.losses)], ['Coins earned (bosses)', fmt(s.coinsEarned)], ['Damage dealt', fmt(s.damageDealt)],
      ['Time fighting', `${mins}m ${secs}s`], ['Max HP', `${d.maxHp}`],
    ];
    const most = P.mostPlayedPillow(), best = P.bestOwnedPillow(), fav = d.favouritePillow && PF.pillowById(d.favouritePillow);
    const owned = PF.PILLOWS.filter((p) => d.unlockedPillows.includes(p.id));
    const pillowTile = (label, p, detail) => `<div class="stat-pillow"><span class="sp-label">${label}</span>${p
      ? `<canvas data-pillow="${p.id}"></canvas><b>${esc(p.name)}</b>${rarityBadge(p)}<span class="sp-detail">${detail}</span>`
      : `<div class="sp-empty">?</div><span class="sp-detail">${detail}</span>`}</div>`;
    $('#stats-body').innerHTML = `<div class="stats-pillows">
        ${pillowTile('Most played', most && PF.pillowById(most.id), most ? `Used in ${fmt(most.matches)} match${most.matches === 1 ? '' : 'es'}` : 'Play a fight to find out')}
        ${pillowTile('Favourite', fav, `<label class="sr-only" for="fav-select">Choose your favourite pillow</label><select id="fav-select"><option value="">Choose a favourite…</option>${owned.map((p) => `<option value="${p.id}" ${fav && fav.id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`)}
        ${pillowTile('Best', best, best ? `${fmt(best.damage)} damage · ${best.knockback} knockback` : '')}
      </div>
      <div class="stats-grid">${tiles.map(([k, v]) => `<div class="stat-tile"><b>${v}</b><span>${k}</span></div>`).join('')}</div>
      <div class="panel"><h3>Fastest victories</h3><table class="best-table">${(P.realmUnlocked() ? PF.BOSSES : PF.MAIN_BOSSES()).map((b) => `<tr><td style="color:${b.color}">${esc(b.name)}</td><td>${s.bestTimes[b.id] ? s.bestTimes[b.id] + 's' : '—'}</td></tr>`).join('')}</table></div>`;
    $('#fav-select').addEventListener('change', (e) => {
      const r = P.setFavourite(e.target.value || null);
      if (r.ok) { PF.Audio.play('click'); if (e.target.value) toast(`${PF.pillowById(e.target.value).name} is your favourite!`, 'ok'); } else toast(r.reason, 'err');
      renderStats();
    });
    requestAnimationFrame(() => drawPillowPreviews($('#stats-body')));
  }

  // ---------- settings ----------
  function renderSettings() {
    const st = S().settings;
    const body = $('#settings-body');
    const gfxDesc = { low: 'Lower resolution, minimal particles, no glow or shadows — best for older phones.', medium: 'Balanced: reduced resolution and particles, soft shadows.', high: 'Full resolution, glow lighting, shadows and full particles.', ultra: 'Up to 2× pixel density, extra particles and ambient effects.' };
    body.innerHTML = `
      ${settingsFromPause ? '<button class="btn btn-primary" id="back-to-game" style="margin-bottom:12px">← Back to Game</button>' : ''}
      <div class="panel set-section"><h3>Graphics</h3>
        <div class="set-row"><label>Quality preset</label><div class="seg" id="gfx-seg">${Object.keys(C.GRAPHICS).map((k) => `<button data-gfx="${k}" class="${st.graphics === k ? 'on' : ''}">${C.GRAPHICS[k].label}</button>`).join('')}</div><div class="gfx-desc">${gfxDesc[st.graphics]}</div></div>
        <div class="set-row"><label>Screen shake</label><button class="toggle ${st.screenShake ? 'on' : ''}" id="tg-shake" aria-label="Screen shake"></button></div>
      </div>
      <div class="panel set-section"><h3>Audio</h3>
        <div class="set-row"><label>Music</label><div class="vol"><input type="range" min="0" max="100" id="vol-music" value="${Math.round(st.music * 100)}"><output id="out-music">${Math.round(st.music * 100)}%</output><button class="btn btn-sm" id="mute-music">${st.musicMuted ? '🔇 Unmute' : '🔊 Mute'}</button></div></div>
        <div class="set-row"><label>Sound effects</label><div class="vol"><input type="range" min="0" max="100" id="vol-sfx" value="${Math.round(st.sfx * 100)}"><output id="out-sfx">${Math.round(st.sfx * 100)}%</output><button class="btn btn-sm" id="mute-sfx">${st.sfxMuted ? '🔇 Unmute' : '🔊 Mute'}</button></div></div>
      </div>
      <div class="panel set-section"><h3>Controls (Keyboard)</h3>
        ${C.BINDABLE_ACTIONS.map((a) => `<div class="set-row"><label>${a.label}</label><button class="btn btn-sm keybtn" data-bind="${a.id}">${PF.keyLabel(st.bindings[a.id])}</button></div>`).join('')}
        <div class="set-row"><span class="muted small">Pillow switching is fixed to 1 / 2 / 3 · Pause is Esc / P · Quick Abilities need the Quick Abilities shop item</span><button class="btn btn-sm" id="bind-reset">Restore Defaults</button></div>
        <div class="set-msg" id="bind-msg"></div>
        <div class="set-row"><label>Touch controls</label><div class="seg" id="touch-seg">${['auto', 'on', 'off'].map((k) => `<button data-touch="${k}" class="${st.touch === k ? 'on' : ''}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div><div class="gfx-desc">Auto shows on-screen buttons on touch devices. Touch controls always work on phones and tablets in Auto mode.</div></div>
      </div>
      <div class="panel set-section"><h3>Saving</h3>
        <p class="muted small">Progress saves automatically to this browser's local storage after every victory, purchase, code and setting change. It stays on this device/browser only — clearing site data or using private browsing will remove it, and it does not sync between devices.</p>
        <div class="set-row"><label>Reset All Progress</label><button class="btn btn-danger btn-sm" id="reset-progress">Reset All Progress…</button></div>
      </div>`;
    $$('[data-gfx]', body).forEach((b) => b.addEventListener('click', () => { st.graphics = b.dataset.gfx; PF.Save.persist(); PF.Game.applySettings(); PF.Audio.play('click'); renderSettings(); }));
    $('#tg-shake').addEventListener('click', () => { st.screenShake = !st.screenShake; PF.Save.persist(); PF.Audio.play('click'); renderSettings(); });
    const vol = (key, outId) => (e) => { st[key] = Number(e.target.value) / 100; $('#' + outId).textContent = e.target.value + '%'; PF.Audio.applyVolumes(); };
    $('#vol-music').addEventListener('input', vol('music', 'out-music'));
    $('#vol-sfx').addEventListener('input', vol('sfx', 'out-sfx'));
    $('#vol-music').addEventListener('change', () => PF.Save.persist());
    $('#vol-sfx').addEventListener('change', () => { PF.Save.persist(); PF.Audio.play('hit'); });
    $('#mute-music').addEventListener('click', () => { st.musicMuted = !st.musicMuted; PF.Save.persist(); PF.Audio.applyVolumes(); renderSettings(); });
    $('#mute-sfx').addEventListener('click', () => { st.sfxMuted = !st.sfxMuted; PF.Save.persist(); PF.Audio.applyVolumes(); PF.Audio.play('click'); renderSettings(); });
    $$('[data-bind]', body).forEach((b) => b.addEventListener('click', () => startRebind(b)));
    $('#bind-reset').addEventListener('click', () => { st.bindings = Object.assign({}, C.DEFAULT_BINDINGS); PF.Save.persist(); PF.Audio.play('click'); renderSettings(); $('#bind-msg').textContent = 'Default key bindings restored.'; });
    $$('[data-touch]', body).forEach((b) => b.addEventListener('click', () => { st.touch = b.dataset.touch; PF.Save.persist(); PF.Audio.play('click'); renderSettings(); }));
    $('#reset-progress').addEventListener('click', confirmReset);
    const btg = $('#back-to-game'); if (btg) btg.addEventListener('click', closePauseSettings);
  }
  function startRebind(btn) {
    const action = btn.dataset.bind, st = S().settings;
    $$('.keybtn').forEach((b) => b.classList.remove('listening'));
    btn.classList.add('listening'); btn.textContent = 'Press a key…';
    $('#bind-msg').textContent = 'Press the new key (Esc to cancel).';
    PF.Input.captureNextKey((code) => {
      btn.classList.remove('listening');
      if (code === 'Escape') { $('#bind-msg').textContent = 'Rebinding cancelled.'; btn.textContent = PF.keyLabel(st.bindings[action]); return; }
      if (C.RESERVED_KEYS.includes(code)) { $('#bind-msg').textContent = `${PF.keyLabel(code)} is reserved (pillow switching / pause).`; PF.Audio.play('error'); btn.textContent = PF.keyLabel(st.bindings[action]); return; }
      const clash = Object.keys(st.bindings).find((k) => k !== action && st.bindings[k] === code);
      if (clash) { $('#bind-msg').textContent = `${PF.keyLabel(code)} is already used for "${C.BINDABLE_ACTIONS.find((a) => a.id === clash).label}". Choose another key.`; PF.Audio.play('error'); btn.textContent = PF.keyLabel(st.bindings[action]); return; }
      st.bindings[action] = code; PF.Save.persist(); PF.Audio.play('click');
      renderSettings(); $('#bind-msg').textContent = `${C.BINDABLE_ACTIONS.find((a) => a.id === action).label} → ${PF.keyLabel(code)}`;
    });
  }
  function confirmReset() {
    const card = $('#modal-card');
    card.innerHTML = `<h2 style="color:#ff6a7a">Reset All Progress?</h2>
      <p>This permanently erases your saved progress: <b>unlocked bosses, defeated bosses, boss checkpoints, unlocked pillows, equipped pillows, Triple Equips, health upgrades, coins, redeemed codes and stats.</b></p>
      <p class="muted small">Your settings and key bindings are kept. This cannot be undone.</p>
      <label class="check"><input type="checkbox" id="reset-ack"> I understand that all of my progress will be erased.</label>
      <div class="rc-btns"><button class="btn" id="reset-cancel">Cancel</button><button class="btn btn-danger" id="reset-confirm" disabled>Erase Everything</button></div>`;
    $('#modal').classList.remove('hidden');
    $('#reset-ack').addEventListener('change', (e) => { $('#reset-confirm').disabled = !e.target.checked; });
    $('#reset-cancel').addEventListener('click', () => $('#modal').classList.add('hidden'));
    $('#reset-confirm').addEventListener('click', () => {
      if (!$('#reset-ack').checked) return;
      PF.Save.resetProgress();
      $('#modal').classList.add('hidden');
      PF.Audio.play('explosion');
      toast('All progress has been reset.', 'ok');
      refreshCoins(); renderSettings();
    });
  }

  // ---------- pause ----------
  function openPauseSettings() {
    settingsFromPause = true;
    $('#screens').classList.remove('in-game'); $('#screens').classList.add('over-game');
    show('settings');
  }
  function closePauseSettings() {
    settingsFromPause = false;
    $('#screens').classList.remove('over-game'); $('#screens').classList.add('in-game');
  }

  // ---------- victory / defeat ----------
  function showVictory(bossId, res, f) {
    const b = PF.bossById(bossId), idx = PF.bossIndex(bossId);
    const pil = res.pillowUnlocked && PF.pillowById(res.pillowUnlocked);
    const next = res.nextBoss && PF.bossById(res.nextBoss);
    const nextAny = PF.BOSSES[idx + 1];
    const card = $('#result-card');
    card.className = 'overlay-card result-card win';
    card.innerHTML = `<h2>${(res.finalBoss || res.mainComplete) && res.firstWin ? 'CHAMPION!' : 'VICTORY!'}</h2>
      <div class="rc-boss" style="color:${b.color}">${esc(b.name)} defeated</div>
      ${res.realmJustUnlocked ? '<div class="realm-unlock"><div class="glitch-text" data-text="THE UNKNOWN REALM HAS OPENED">THE UNKNOWN REALM HAS OPENED</div><div class="small">A mysterious <b>? ? ?</b> button has appeared on the home screen. Five new bosses await.</div></div>' : ''}
      ${res.finalBoss && res.firstWin ? '<p>You have conquered the Unknown Realm and every boss in Pillow Fighters!</p>' : ''}
      <div class="rc-line"><span>Coins earned${res.firstWin ? ' (first victory)' : ' (replay reward)'}</span><span class="price"><i class="coin-ico"></i>+${fmt(res.coins)}</span></div>
      ${pil ? `<div class="rc-unlock"><div class="lbl">NEW PILLOW UNLOCKED!</div><canvas data-pillow="${pil.id}"></canvas><div class="pc-name">${esc(pil.name)} ${rarityBadge(pil)}</div><div class="small">${abilityText(pil)}</div></div>` : (res.firstWin ? '' : `<div class="muted small">${esc(PF.pillowById(b.pillow).name)} already unlocked — replay rewards are reduced.</div>`)}
      ${next ? `<div class="rc-next">➜ Next boss unlocked: <b style="color:${next.color}">${esc(next.name)}</b></div>` : ''}
      <div class="rc-line"><span>Fight time</span><span>${f.fightTime.toFixed(1)}s</span></div>
      <div class="rc-line"><span>Coin balance</span><span class="price"><i class="coin-ico"></i>${fmt(S().coins)}</span></div>
      <div class="rc-btns"><button class="btn btn-primary" id="rc-continue">${nextAny && P.isBossUnlocked(nextAny.id) ? 'Continue ➜ ' + esc(nextAny.name) : 'Continue'}</button><button class="btn" id="rc-menu">Main Menu</button></div>`;
    $('#result').classList.remove('hidden');
    if (pil) { PF.Audio.play('unlock'); requestAnimationFrame(() => drawPillowPreviews(card)); }
    $('#rc-continue').addEventListener('click', () => {
      if (nextAny && P.isBossUnlocked(nextAny.id)) startBoss(nextAny.id);
      else { goMenu(); show('play'); }
    });
    $('#rc-menu').addEventListener('click', goMenu);
  }
  function showDefeat(bossId, bossHp, f) {
    const b = PF.bossById(bossId), max = PF.bossMaxHp(bossId);
    const card = $('#result-card');
    card.className = 'overlay-card result-card lose';
    card.innerHTML = `<h2>DEFEATED</h2>
      <div class="rc-boss" style="color:${b.color}">${esc(b.name)} wins this round…</div>
      <div><div class="rc-hpbar"><div style="width:${(bossHp / max) * 100}%"></div></div><div class="small" style="margin-top:6px"><b>Boss HP remaining: ${fmt(Math.ceil(bossHp))} / ${fmt(max)}</b></div></div>
      <div class="rc-line" style="background:rgba(255,176,58,.12)"><span>⚑ Checkpoint saved — the boss stays at ${fmt(Math.ceil(bossHp))} HP when you retry.</span></div>
      <div class="rc-line"><span>Damage dealt this fight</span><span>${fmt(f.stats.damageDealt)}</span></div>
      <p class="muted small">Tip: watch for the glowing <b>!</b> and red floor markers — they warn you before every attack.</p>
      <div class="rc-btns"><button class="btn btn-primary" id="rc-retry">Retry</button><button class="btn" id="rc-menu">Main Menu</button></div>`;
    $('#result').classList.remove('hidden');
    $('#rc-retry').addEventListener('click', () => startBoss(bossId));
    $('#rc-menu').addEventListener('click', goMenu);
  }

  // ---------- animated menu background ----------
  const bg = { cv: null, ctx: null, t: 0, feathers: [], pillows: [], last: 0 };
  function initBg() {
    bg.cv = $('#menu-bg'); bg.ctx = bg.cv.getContext('2d');
    for (let i = 0; i < 40; i++) bg.feathers.push({ x: Math.random(), y: Math.random(), s: 3 + Math.random() * 5, sp: 0.02 + Math.random() * 0.04, ph: Math.random() * 6 });
    const ids = ['basic', 'gold', 'diamond', 'emerald', 'austin', 'lightning', 'god', 'comfy'];
    ids.forEach((id, i) => bg.pillows.push({ id, x: (i + 0.5) / ids.length, y: 0.15 + Math.random() * 0.7, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.6, ph: Math.random() * 6, s: 0.6 + Math.random() * 0.6 }));
    requestAnimationFrame(bgFrame);
  }
  function bgFrame(ts) {
    requestAnimationFrame(bgFrame);
    if (!$('#game-wrap').classList.contains('hidden') && !$('#screens').classList.contains('over-game')) return;
    const dt = Math.min(0.05, (ts - bg.last) / 1000 || 0.016); bg.last = ts; bg.t += dt;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const w = window.innerWidth, h = window.innerHeight;
    if (bg.cv.width !== Math.round(w * dpr) || bg.cv.height !== Math.round(h * dpr)) { bg.cv.width = Math.round(w * dpr); bg.cv.height = Math.round(h * dpr); }
    const c = bg.ctx; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a0624'); g.addColorStop(0.6, '#1f1150'); g.addColorStop(1, '#3a1a5c');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const rg = c.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.42, Math.max(w, h) * 0.6);
    rg.addColorStop(0, 'rgba(123,92,255,0.35)'); rg.addColorStop(1, 'rgba(123,92,255,0)');
    c.fillStyle = rg; c.fillRect(0, 0, w, h);
    // moon
    A.ellipse(c, w * 0.85, h * 0.18, 46, 46, 'rgba(255,244,200,0.9)'); A.ellipse(c, w * 0.85 + 16, h * 0.18 - 10, 42, 42, '#120a33');
    // stars
    for (let i = 0; i < 70; i++) { const x = (i * 137.5 % 100) / 100 * w, y = (i * 59.3 % 60) / 100 * h; A.ellipse(c, x, y, 1.2, 1.2, `rgba(255,255,255,${0.3 + 0.5 * Math.abs(Math.sin(bg.t + i))})`); }
    // floating pillows
    for (const p of bg.pillows) {
      p.r += p.vr * dt;
      const x = p.x * w, y = p.y * h + Math.sin(bg.t * 0.8 + p.ph) * 14;
      c.save(); c.globalAlpha = 0.5; c.translate(x, y); c.rotate(p.r); A.drawPillow(c, PF.pillowById(p.id), 90 * p.s, 60 * p.s, bg.t); c.restore();
    }
    // feathers
    for (const f of bg.feathers) {
      f.y += f.sp * dt; if (f.y > 1.05) { f.y = -0.05; f.x = Math.random(); }
      const x = f.x * w + Math.sin(bg.t * 1.4 + f.ph) * 30, y = f.y * h;
      c.save(); c.translate(x, y); c.rotate(Math.sin(bg.t * 2 + f.ph) * 0.9); A.ellipse(c, 0, 0, f.s * 1.7, f.s * 0.55, 'rgba(255,255,255,0.65)'); c.restore();
    }
    // ground silhouette
    c.fillStyle = 'rgba(8,4,24,0.85)'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.9); c.quadraticCurveTo(w * 0.5, h * 0.84, w, h * 0.9); c.lineTo(w, h); c.fill();
  }

  // ---------- wiring ----------
  function wire() {
    $$('[data-nav]').forEach((b) => b.addEventListener('click', () => {
      PF.Audio.unlock(); PF.Audio.play('click'); PF.Audio.playMusic('menu');
      if (b.dataset.nav === 'menu' && settingsFromPause) { closePauseSettings(); return; }
      show(b.dataset.nav);
    }));
    $('#code-form').addEventListener('submit', submitCode);
    $('#hud-pause').addEventListener('click', () => PF.Game.pause());
    $('#btn-resume').addEventListener('click', () => PF.Game.resume());
    $('#btn-quit').addEventListener('click', () => { PF.Game.quitToMenu(); goMenu(); });
    $('#btn-pause-settings').addEventListener('click', openPauseSettings);
    const binds = { 'tb-left': 'left', 'tb-right': 'right', 'tb-jump': 'jump', 'tb-swing': 'swing', 'tb-ability': 'ability' };
    for (const id in binds) PF.Input.bindTouchButton($('#' + id), binds[id]);
    window.addEventListener('keydown', (e) => {
      const slotKey = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
      if (slotKey != null && current === 'pillows' && $('#game-wrap').classList.contains('hidden') && document.activeElement.tagName !== 'INPUT') equipSelectedToSlot(slotKey);
      if (e.code === 'Escape' && !$('#pause-menu').classList.contains('hidden') && !settingsFromPause) { PF.Game.resume(); }
      if (e.code === 'Escape' && !$('#modal').classList.contains('hidden')) $('#modal').classList.add('hidden');
    });
    document.addEventListener('contextmenu', (e) => { if (!$('#game-wrap').classList.contains('hidden')) e.preventDefault(); });
  }

  function boot() {
    PF.Save.load();
    PF.Art.setQuality(C.GRAPHICS[S().settings.graphics]);
    wire();
    initBg();
    show('menu');
    PF.Audio.playMusic('menu');
  }
  document.addEventListener('DOMContentLoaded', boot);

  return { show, goMenu, startBoss, showVictory, showDefeat, toast, refreshCoins };
})();
