/* Knockout Legends — core game logic */

const STORAGE_KEY = 'knockoutLegends_save_v1';

const DEFAULT_STATE = {
  coins: 0,
  strength: 0,
  ownedBags: ['red'],
  activeBag: 'red',
  ownedSkins: ['default'],
  equippedSkin: 'default',
  ownedGloves: ['white'],
  equippedGloves: 'white',
  ownedShorts: ['red'],
  equippedShorts: 'red',
  ownedMultipliers: [],
  activeMultiplier: null,
  defeatedBosses: [],
  redeemedCodes: [],
  superFightUnlocked: false,
  secretFightUnlocked: false,
};

let state = loadState();
let isPunching = false;
let punchTimer = null;
let fighting = false;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_STATE, ...parsed };
  } catch (e) {
    return { ...DEFAULT_STATE };
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) { /* storage unavailable — progress just won't persist */ }
}

const NUMBER_UNITS = [
  { threshold: 1e12, suffix: 'T' },
  { threshold: 1e9, suffix: 'B' },
  { threshold: 1e6, suffix: 'M' },
];

function formatNumber(n) {
  n = Math.floor(n);
  for (let i = 0; i < NUMBER_UNITS.length; i++) {
    const { threshold, suffix } = NUMBER_UNITS[i];
    if (n < threshold) continue;
    const rounded = Math.round((n / threshold) * 100) / 100;
    // toFixed(2) can round e.g. 999.999999B up to "1000.00B" — that's actually 1T, so bump up a unit.
    if (rounded >= 1000 && i > 0) {
      const bigger = NUMBER_UNITS[i - 1];
      return (n / bigger.threshold).toFixed(2).replace(/\.00$/, '') + bigger.suffix;
    }
    return rounded.toFixed(2).replace(/\.00$/, '') + suffix;
  }
  return n.toLocaleString('en-US');
}

function byId(id) { return document.getElementById(id); }

// ---------- HUD ----------
function updateHUD(pulseCoins, pulseStrength) {
  byId('coinsValue').textContent = formatNumber(state.coins);
  byId('strengthValue').textContent = formatNumber(state.strength);
  if (pulseCoins) {
    pulse(byId('coinsPill'));
    // Coins changed: buy buttons across bags/skins/gloves may have flipped affordable/not.
    refreshShopGrids();
  }
  if (pulseStrength) {
    pulse(byId('strengthPill'));
    // Strength changed: boss readiness badges and super/secret unlocks may be stale.
    renderBosses();
    checkUnlocks();
    refreshShopGrids();
  }
}

// ---------- Super / Secret unlocks ----------
function checkUnlocks() {
  const superUnlockedNow = state.strength >= SUPER_UNLOCK_STRENGTH;
  const secretUnlockedNow = state.strength >= SECRET_UNLOCK_STRENGTH;

  if (superUnlockedNow) {
    byId('superFightTab').style.display = '';
    byId('specialShopTab').style.display = '';
  }
  if (secretUnlockedNow) byId('secretFightTab').style.display = '';

  if (superUnlockedNow && !state.superFightUnlocked) {
    state.superFightUnlocked = true;
    saveState();
    AudioEngine.unlock();
    toast('⭐ Super Fight unlocked!');
  }
  if (secretUnlockedNow && !state.secretFightUnlocked) {
    state.secretFightUnlocked = true;
    saveState();
    AudioEngine.unlock();
    toast('🔒 Secret Fight unlocked!');
  }
}

function isItemUnlocked(item) {
  if (item.secretItem) return state.strength >= SECRET_UNLOCK_STRENGTH;
  if (item.superItem) return state.strength >= SUPER_UNLOCK_STRENGTH;
  if (item.earnedFrom) return state.strength >= SECRET_UNLOCK_STRENGTH;
  return true;
}

function isSpecialItem(item) {
  return !!(item.superItem || item.secretItem || item.armour);
}

function findBoss(id) {
  return BOSSES.find(b => b.id === id) || SUPER_BOSSES.find(b => b.id === id) || SECRET_BOSSES.find(b => b.id === id);
}

function pulse(el) {
  el.classList.remove('pulse');
  void el.offsetWidth;
  el.classList.add('pulse');
}

// ---------- Toast ----------
function toast(msg) {
  const wrap = byId('toastWrap');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 2100);
}

// ---------- Tabs ----------
function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      AudioEngine.click();
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.tab;
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      byId('view-' + tab).classList.add('active');
    });
  });

  document.querySelectorAll('.subtabs').forEach(group => {
    const buttons = group.querySelectorAll('.subtab-btn');
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        AudioEngine.click();
        buttons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (btn.dataset.subtab) {
          const sub = btn.dataset.subtab;
          byId('shopBags').style.display = sub === 'bags' ? 'block' : 'none';
          byId('shopSkins').style.display = sub === 'skins' ? 'block' : 'none';
          byId('shopGloves').style.display = sub === 'gloves' ? 'block' : 'none';
          byId('shopShorts').style.display = sub === 'shorts' ? 'block' : 'none';
        } else if (btn.dataset.specialSubtab) {
          const sub = btn.dataset.specialSubtab;
          byId('specialShopBags').style.display = sub === 'bags' ? 'block' : 'none';
          byId('specialShopSkins').style.display = sub === 'skins' ? 'block' : 'none';
          byId('specialShopGloves').style.display = sub === 'gloves' ? 'block' : 'none';
        }
      });
    });
  });
}

// ---------- Equipped visuals ----------
function currentSkin() { return SKINS.find(s => s.id === state.equippedSkin) || SKINS[0]; }
function currentGloves() { return GLOVES.find(g => g.id === state.equippedGloves) || GLOVES[0]; }
function currentShorts() { return SHORTS.find(s => s.id === state.equippedShorts) || SHORTS[0]; }
function currentBag() { return BAGS.find(b => b.id === state.activeBag) || BAGS[0]; }
function currentMultiplier() { return MULTIPLIERS.find(m => m.id === state.activeMultiplier) || { multiplier: 1 }; }

const SPECIAL_VISUAL_CLASSES = ['rainbow', 'super-glow', 'secret-flicker', 'armour-glow'];

function applyBoxerVisuals(prefix) {
  const skin = currentSkin();
  const gloves = currentGloves();

  const parts = ['Head', 'Body', 'ArmL', 'ArmR'];
  parts.forEach(p => {
    const el = byId(prefix + p);
    if (!el) return;
    el.classList.remove(...SPECIAL_VISUAL_CLASSES);
    if (skin.rainbow) {
      el.classList.add('rainbow');
      el.style.background = '';
    } else {
      el.style.background = skin.color;
      if (skin.superItem) el.classList.add('super-glow');
      else if (skin.secretItem) el.classList.add('secret-flicker');
      else if (skin.armour) el.classList.add('armour-glow');
    }
  });

  ['GloveL', 'GloveR'].forEach(p => {
    const el = byId(prefix + p);
    if (!el) return;
    el.classList.remove(...SPECIAL_VISUAL_CLASSES);
    if (gloves.rainbow) {
      el.classList.add('rainbow');
      el.style.background = '';
    } else {
      el.style.background = gloves.color;
      if (gloves.superItem) el.classList.add('super-glow');
      else if (gloves.secretItem) el.classList.add('secret-flicker');
      else if (gloves.armour) el.classList.add('armour-glow');
    }
  });

  const shortsEl = byId(prefix + 'Shorts');
  if (shortsEl) shortsEl.style.background = currentShorts().color;
}

function refreshAllVisuals() {
  applyBoxerVisuals('player');
  applyBoxerVisuals('fightPlayer');
  const bag = currentBag();
  const bagEl = byId('punchingBag');
  bagEl.style.setProperty('--bag-color', bag.color);
  bagEl.classList.remove('super-glow', 'secret-flicker');
  if (bag.superItem) bagEl.classList.add('super-glow');
  else if (bag.secretItem) bagEl.classList.add('secret-flicker');
  byId('rateValue').textContent = '+' + formatNumber(totalStrengthPerPunch());
}

function totalStrengthPerPunch() {
  const base = currentBag().strength + currentSkin().bonus + currentGloves().bonus;
  return base * currentMultiplier().multiplier;
}

// ---------- Floating text / impact ----------
function spawnImpact(container, x, y) {
  const burst = document.createElement('div');
  burst.className = 'impact-burst';
  burst.style.left = x + 'px';
  burst.style.top = y + 'px';
  container.appendChild(burst);
  setTimeout(() => burst.remove(), 400);
}

function spawnFloatText(container, x, y, text, cls) {
  const el = document.createElement('div');
  el.className = 'float-text' + (cls ? ' ' + cls : '');
  el.style.left = (x + (Math.random() * 30 - 15)) + 'px';
  el.style.top = y + 'px';
  el.textContent = text;
  container.appendChild(el);
  setTimeout(() => el.remove(), 950);
}

// ---------- Training ----------
function doPunch() {
  const gain = totalStrengthPerPunch();
  state.strength += gain;
  updateHUD(false, true);
  saveState();

  const bag = byId('punchingBag');
  bag.classList.remove('hit');
  void bag.offsetWidth;
  bag.classList.add('hit');

  const boxer = byId('playerBoxer');
  boxer.classList.remove('punching');
  void boxer.offsetWidth;
  boxer.classList.add('punching');

  const stage = byId('trainStage');
  const bagRect = bag.getBoundingClientRect();
  const stageRect = stage.getBoundingClientRect();
  const x = bagRect.left - stageRect.left + bagRect.width / 2 - 20;
  const y = bagRect.top - stageRect.top + 20;
  spawnImpact(stage, x, y);
  spawnFloatText(stage, x + 20, y, '+' + formatNumber(gain));

  AudioEngine.punch();
}

function setPunching(on) {
  isPunching = on;
  const btn = byId('punchToggleBtn');
  if (on) {
    AudioEngine.ensureCtx();
    btn.textContent = 'Stop Punching';
    btn.classList.add('stop');
    doPunch();
    punchTimer = setInterval(doPunch, 500);
  } else {
    btn.textContent = 'Start Punching';
    btn.classList.remove('stop');
    clearInterval(punchTimer);
    punchTimer = null;
  }
}

function setupTrainControls() {
  byId('punchToggleBtn').addEventListener('click', () => setPunching(!isPunching));
}

// ---------- Bags ----------
function renderBagList(list, gridId) {
  const grid = byId(gridId);
  if (!grid) return;
  grid.innerHTML = '';
  list.forEach(bag => {
    const owned = state.ownedBags.includes(bag.id);
    const active = state.activeBag === bag.id;
    let cls = 'item-card';
    if (active) cls += ' active';
    if (bag.special) cls += ' special';
    if (bag.superItem) cls += ' super-item-card';
    if (bag.secretItem) cls += ' secret-item-card';
    if (bag.armour) cls += ' armour-item-card';
    const card = document.createElement('div');
    card.className = cls;
    const iconCls = ['item-icon'];
    if (bag.superItem) iconCls.push('super-glow');
    if (bag.secretItem) iconCls.push('secret-flicker');
    if (bag.armour) iconCls.push('armour-glow');
    const priceLine = bag.earnedFrom
      ? `<div class="item-price">${owned ? 'Earned' : 'Defeat ' + (findBoss(bag.earnedFrom) || {}).name}</div>`
      : `<div class="item-price">${bag.cost === 0 ? 'Free' : formatNumber(bag.cost) + ' coins'}</div>`;
    card.innerHTML = `
      <div class="${iconCls.join(' ')}">${bag.emoji}</div>
      <div class="item-name">${bag.name}</div>
      <div class="item-bonus">+${formatNumber(bag.strength)} / 0.5s</div>
      ${priceLine}
    `;
    const btn = document.createElement('button');
    if (active) {
      btn.className = 'item-btn equipped';
      btn.textContent = 'Active';
      btn.disabled = true;
    } else if (owned) {
      btn.className = 'item-btn equip';
      btn.textContent = 'Select';
      btn.addEventListener('click', () => selectBag(bag.id));
    } else if (bag.earnedFrom) {
      btn.className = 'item-btn';
      btn.textContent = 'Locked';
      btn.disabled = true;
    } else {
      btn.className = 'item-btn buy';
      btn.textContent = 'Buy';
      btn.disabled = state.coins < bag.cost;
      btn.addEventListener('click', () => buyBag(bag.id));
    }
    card.appendChild(btn);
    grid.appendChild(card);
  });
}

function renderBags() {
  renderBagList(BAGS.filter(b => !isSpecialItem(b)), 'bagGrid');
}
function renderSpecialBags() {
  renderBagList(BAGS.filter(b => isSpecialItem(b) && isItemUnlocked(b)), 'specialBagGrid');
}

function buyBag(id) {
  const bag = BAGS.find(b => b.id === id);
  if (!bag || state.coins < bag.cost) { toast('Not enough coins!'); return; }
  state.coins -= bag.cost;
  state.ownedBags.push(id);
  state.activeBag = id;
  AudioEngine.buy();
  saveState();
  updateHUD(true, false);
  refreshShopGrids();
  refreshAllVisuals();
  toast(`${bag.name} purchased!`);
}

function selectBag(id) {
  state.activeBag = id;
  AudioEngine.click();
  saveState();
  refreshShopGrids();
  refreshAllVisuals();
}

// ---------- Strength multipliers ----------
function renderMultipliers() {
  const grid = byId('multiplierGrid');
  if (!grid) return;
  grid.innerHTML = '';
  MULTIPLIERS.forEach(mult => {
    const owned = state.ownedMultipliers.includes(mult.id);
    const active = state.activeMultiplier === mult.id;
    const card = document.createElement('div');
    card.className = 'item-card' + (active ? ' active' : '');
    card.innerHTML = `
      <div class="item-icon">${mult.emoji}</div>
      <div class="item-name">${mult.name}</div>
      <div class="item-bonus">All Strength ×${mult.multiplier}</div>
      <div class="item-price">${formatNumber(mult.cost)} coins</div>
    `;
    const btn = document.createElement('button');
    if (active) {
      btn.className = 'item-btn equipped';
      btn.textContent = 'Active';
      btn.disabled = true;
    } else if (owned) {
      btn.className = 'item-btn equip';
      btn.textContent = 'Select';
      btn.addEventListener('click', () => selectMultiplier(mult.id));
    } else {
      btn.className = 'item-btn buy';
      btn.textContent = 'Buy';
      btn.disabled = state.coins < mult.cost;
      btn.addEventListener('click', () => buyMultiplier(mult.id));
    }
    card.appendChild(btn);
    grid.appendChild(card);
  });
}

function buyMultiplier(id) {
  const mult = MULTIPLIERS.find(m => m.id === id);
  if (!mult || state.coins < mult.cost) { toast('Not enough coins!'); return; }
  state.coins -= mult.cost;
  state.ownedMultipliers.push(id);
  state.activeMultiplier = id;
  AudioEngine.buy();
  saveState();
  updateHUD(true, false);
  refreshShopGrids();
  refreshAllVisuals();
  toast(`${mult.name} purchased!`);
}

function selectMultiplier(id) {
  state.activeMultiplier = id;
  AudioEngine.click();
  saveState();
  refreshShopGrids();
  refreshAllVisuals();
}

// ---------- Shop (skins / gloves) ----------
function renderShopGrid(items, gridId, ownedKey, equippedKey, buyFn, equipFn) {
  const grid = byId(gridId);
  if (!grid) return;
  grid.innerHTML = '';
  items.forEach(item => {
    const owned = state[ownedKey].includes(item.id);
    const equipped = state[equippedKey] === item.id;
    let cls = 'item-card';
    if (equipped) cls += ' active';
    if (item.special) cls += ' special';
    if (item.superItem) cls += ' super-item-card';
    if (item.secretItem) cls += ' secret-item-card';
    if (item.armour) cls += ' armour-item-card';
    const card = document.createElement('div');
    card.className = cls;
    const iconCls = ['item-icon'];
    if (item.superItem) iconCls.push('super-glow');
    if (item.secretItem) iconCls.push('secret-flicker');
    if (item.armour) iconCls.push('armour-glow');
    const swatch = item.rainbow
      ? `<div class="item-swatch rainbow"></div>`
      : `<div class="item-swatch" style="background:${item.color}"></div>`;
    const priceLine = item.earnedFrom
      ? `<div class="item-price">${owned ? 'Earned' : 'Defeat ' + (findBoss(item.earnedFrom) || {}).name}</div>`
      : `<div class="item-price">${item.price === 0 ? 'Free' : formatNumber(item.price) + ' coins'}</div>`;
    card.innerHTML = `
      ${item.emoji ? `<div class="${iconCls.join(' ')}">${item.emoji}</div>` : swatch}
      <div class="item-name">${item.name}</div>
      <div class="item-bonus">${item.bonus > 0 ? '+' + formatNumber(item.bonus) + ' Strength/hit' : (item.bonus === undefined ? 'Cosmetic' : 'No bonus')}</div>
      ${priceLine}
    `;
    const btn = document.createElement('button');
    if (equipped) {
      btn.className = 'item-btn equipped';
      btn.textContent = 'Equipped';
      btn.disabled = true;
    } else if (owned) {
      btn.className = 'item-btn equip';
      btn.textContent = 'Equip';
      btn.addEventListener('click', () => equipFn(item.id));
    } else if (item.earnedFrom) {
      btn.className = 'item-btn';
      btn.textContent = 'Locked';
      btn.disabled = true;
    } else {
      btn.className = 'item-btn buy';
      btn.textContent = 'Buy';
      btn.disabled = state.coins < item.price;
      btn.addEventListener('click', () => buyFn(item.id));
    }
    card.appendChild(btn);
    grid.appendChild(card);
  });
}

function renderSkins() {
  renderShopGrid(SKINS.filter(s => !isSpecialItem(s)), 'skinGrid', 'ownedSkins', 'equippedSkin', buySkin, equipSkin);
}
function renderGloves() {
  renderShopGrid(GLOVES.filter(g => !isSpecialItem(g)), 'gloveGrid', 'ownedGloves', 'equippedGloves', buyGloves, equipGloves);
}
function renderSpecialSkins() {
  renderShopGrid(SKINS.filter(s => isSpecialItem(s) && isItemUnlocked(s)), 'specialSkinGrid', 'ownedSkins', 'equippedSkin', buySkin, equipSkin);
}
function renderSpecialGloves() {
  renderShopGrid(GLOVES.filter(g => isSpecialItem(g) && isItemUnlocked(g)), 'specialGloveGrid', 'ownedGloves', 'equippedGloves', buyGloves, equipGloves);
}
function renderShorts() {
  renderShopGrid(SHORTS, 'shortsGrid', 'ownedShorts', 'equippedShorts', buyShorts, equipShorts);
}

function refreshShopGrids() {
  renderBags();
  renderSpecialBags();
  renderMultipliers();
  renderSkins();
  renderSpecialSkins();
  renderGloves();
  renderSpecialGloves();
  renderShorts();
}

function buySkin(id) {
  const item = SKINS.find(s => s.id === id);
  if (!item || state.coins < item.price) { toast('Not enough coins!'); return; }
  state.coins -= item.price;
  state.ownedSkins.push(id);
  state.equippedSkin = id;
  AudioEngine.buy();
  saveState();
  updateHUD(true, false);
  refreshShopGrids();
  refreshAllVisuals();
  toast(`${item.name} purchased & equipped!`);
}

function equipSkin(id) {
  state.equippedSkin = id;
  AudioEngine.click();
  saveState();
  refreshShopGrids();
  refreshAllVisuals();
}

function buyGloves(id) {
  const item = GLOVES.find(g => g.id === id);
  if (!item || state.coins < item.price) { toast('Not enough coins!'); return; }
  state.coins -= item.price;
  state.ownedGloves.push(id);
  state.equippedGloves = id;
  AudioEngine.buy();
  saveState();
  updateHUD(true, false);
  refreshShopGrids();
  refreshAllVisuals();
  toast(`${item.name} purchased & equipped!`);
}

function equipGloves(id) {
  state.equippedGloves = id;
  AudioEngine.click();
  saveState();
  refreshShopGrids();
  refreshAllVisuals();
}

function buyShorts(id) {
  const item = SHORTS.find(s => s.id === id);
  if (!item || state.coins < item.price) { toast('Not enough coins!'); return; }
  state.coins -= item.price;
  state.ownedShorts.push(id);
  state.equippedShorts = id;
  AudioEngine.buy();
  saveState();
  updateHUD(true, false);
  refreshShopGrids();
  refreshAllVisuals();
  toast(`${item.name} purchased & equipped!`);
}

function equipShorts(id) {
  state.equippedShorts = id;
  AudioEngine.click();
  saveState();
  refreshShopGrids();
  refreshAllVisuals();
}

// ---------- Bosses ----------
function readiness(boss) {
  const ratio = state.strength / boss.recommended;
  if (ratio >= 1) return { cls: 'ready', label: 'Ready' };
  if (ratio >= 0.5) return { cls: 'risky', label: 'Risky' };
  return { cls: 'danger', label: 'Too Weak' };
}

function renderBossGrid(list, gridId) {
  const grid = byId(gridId);
  if (!grid) return;
  grid.innerHTML = '';
  list.forEach(boss => {
    const r = readiness(boss);
    const defeated = state.defeatedBosses.includes(boss.id);
    const card = document.createElement('div');
    card.className = 'boss-card';
    const portraitCls = ['boss-portrait'];
    if (boss.super) portraitCls.push('super-glow');
    if (boss.secret) portraitCls.push('secret-flicker');
    card.innerHTML = `
      <div class="${portraitCls.join(' ')}" style="--bp-color:${boss.color}; --bp-accent:${boss.accent}">${boss.emoji}</div>
      <div class="boss-name">${boss.name}${defeated ? ' 🏆' : ''}</div>
      <div class="boss-rec">Recommended: ${formatNumber(boss.recommended)} Strength</div>
      <div class="boss-reward">Reward: +${formatNumber(boss.reward)} coins</div>
      <div class="boss-readiness ${r.cls}">${r.label}</div>
    `;
    const btn = document.createElement('button');
    btn.className = 'fight-btn';
    btn.textContent = 'Fight';
    btn.disabled = fighting;
    btn.addEventListener('click', () => startFight(boss.id));
    card.appendChild(btn);
    grid.appendChild(card);
  });
}

function renderBosses() {
  renderBossGrid(BOSSES, 'bossGrid');
  renderBossGrid(SUPER_BOSSES, 'superBossGrid');
  renderBossGrid(SECRET_BOSSES, 'secretBossGrid');
}

// ---------- Fight ----------
function startFight(bossId) {
  if (fighting) return;
  const boss = findBoss(bossId);
  if (!boss) return;
  fighting = true;
  AudioEngine.ensureCtx();
  renderBosses();

  const overlay = byId('fightOverlay');
  overlay.classList.add('active');
  byId('fightTitle').textContent = `You vs ${boss.name}`;
  byId('fightBossName').textContent = boss.name;
  const portrait = byId('fightBossPortrait');
  portrait.classList.remove('super-glow', 'secret-flicker');
  if (boss.super) portrait.classList.add('super-glow');
  if (boss.secret) portrait.classList.add('secret-flicker');
  portrait.style.setProperty('--bp-color', boss.color);
  portrait.style.setProperty('--bp-accent', boss.accent);
  portrait.textContent = boss.emoji;
  byId('fightResult').style.display = 'none';
  byId('fightLog').textContent = 'The bell rings...';
  applyBoxerVisuals('fightPlayer');

  const playerPower = Math.max(state.strength, 1);
  const bossPower = boss.recommended;

  let bossHP = boss.recommended * 1.5;
  const bossMaxHP = bossHP;
  let playerHP = playerPower * 1.5;
  const playerMaxHP = playerHP;

  updateHpBars(playerHP, playerMaxHP, bossHP, bossMaxHP);

  const stage = document.querySelector('#fightOverlay .fight-stage');

  const round = () => {
    // Player attacks
    const pDmg = playerPower * (0.15 + Math.random() * 0.1);
    bossHP = Math.max(0, bossHP - pDmg);
    const bossPortrait = byId('fightBossPortrait');
    bossPortrait.classList.remove('hit');
    void bossPortrait.offsetWidth;
    bossPortrait.classList.add('hit');
    spawnFloatText(stage, stage.clientWidth * 0.72, 20, '-' + formatNumber(pDmg), 'dmg');
    AudioEngine.punch();
    updateHpBars(playerHP, playerMaxHP, bossHP, bossMaxHP);

    if (bossHP <= 0) { endFight(true, boss); return; }

    setTimeout(() => {
      // Boss counter-attacks
      const bDmg = bossPower * (0.15 + Math.random() * 0.1);
      playerHP = Math.max(0, playerHP - bDmg);
      const playerBoxer = byId('fightPlayerBoxer');
      playerBoxer.classList.add('shake');
      setTimeout(() => playerBoxer.classList.remove('shake'), 350);
      spawnFloatText(stage, stage.clientWidth * 0.22, 20, '-' + formatNumber(bDmg), 'dmg');
      AudioEngine.bigPunch();
      updateHpBars(playerHP, playerMaxHP, bossHP, bossMaxHP);

      if (playerHP <= 0) { endFight(false, boss); return; }

      byId('fightLog').textContent = pickFightLine();
      fightRoundTimer = setTimeout(round, 500);
    }, 250);
  };

  let fightRoundTimer = setTimeout(round, 400);
}

function pickFightLine() {
  const lines = ['Trading blows!', 'Keep swinging!', 'This one\'s close!', 'Stay focused!', 'One more round!'];
  return lines[Math.floor(Math.random() * lines.length)];
}

function updateHpBars(playerHP, playerMax, bossHP, bossMax) {
  byId('playerHpBar').style.width = Math.max(0, (playerHP / playerMax) * 100) + '%';
  byId('bossHpBar').style.width = Math.max(0, (bossHP / bossMax) * 100) + '%';
}

function endFight(won, boss) {
  fighting = false;
  const resultBox = byId('fightResult');
  resultBox.style.display = 'block';
  resultBox.className = 'fight-result ' + (won ? 'win' : 'lose');

  if (won) {
    state.coins += boss.reward;
    if (!state.defeatedBosses.includes(boss.id)) state.defeatedBosses.push(boss.id);
    const bonusParts = [];
    if (boss.grantsSkin && !state.ownedSkins.includes(boss.grantsSkin)) {
      state.ownedSkins.push(boss.grantsSkin);
      const skinItem = SKINS.find(s => s.id === boss.grantsSkin);
      if (skinItem) bonusParts.push(skinItem.name);
    }
    if (boss.grantsBag && !state.ownedBags.includes(boss.grantsBag)) {
      state.ownedBags.push(boss.grantsBag);
      const bagItem = BAGS.find(b => b.id === boss.grantsBag);
      if (bagItem) bonusParts.push(bagItem.name);
    }
    if (boss.grantsGloves && !state.ownedGloves.includes(boss.grantsGloves)) {
      state.ownedGloves.push(boss.grantsGloves);
      const gloveItem = GLOVES.find(g => g.id === boss.grantsGloves);
      if (gloveItem) bonusParts.push(gloveItem.name);
    }
    const bonusList = bonusParts.length > 1
      ? bonusParts.slice(0, -1).join(', ') + ' and ' + bonusParts[bonusParts.length - 1]
      : bonusParts[0];
    const bonusMsg = bonusParts.length ? ` ${bonusList} unlocked — equip ${bonusParts.length > 1 ? 'them' : 'it'} in the Secret/Super Shop!` : '';
    saveState();
    updateHUD(true, false);
    byId('fightResultTitle').textContent = `${boss.name} Defeated!`;
    byId('fightResultDesc').textContent = `You earned +${formatNumber(boss.reward)} coins.${bonusMsg}`;
    byId('fightLog').textContent = 'Knockout!';
    AudioEngine.victory();
    spawnConfetti(document.querySelector('#fightOverlay .fight-panel'));
  } else {
    byId('fightResultTitle').textContent = 'Defeated...';
    byId('fightResultDesc').textContent = `${boss.name} was too strong. Train more and try again!`;
    byId('fightLog').textContent = 'You hit the canvas...';
    AudioEngine.defeat();
  }
  renderBosses();
}

function spawnConfetti(container) {
  const colors = ['#ff4d4d', '#ffd23f', '#3fd67c', '#3d8bfd', '#a45cff'];
  for (let i = 0; i < 24; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = Math.random() * 100 + '%';
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDelay = (Math.random() * 0.3) + 's';
    container.appendChild(piece);
    setTimeout(() => piece.remove(), 1600);
  }
}

function setupFightOverlay() {
  byId('fightCloseBtn').addEventListener('click', () => {
    AudioEngine.click();
    byId('fightOverlay').classList.remove('active');
  });
}

// ---------- Cheat codes ----------
function openCodeModal() {
  AudioEngine.click();
  byId('codeFeedback').textContent = '';
  byId('codeFeedback').className = 'code-feedback';
  const input = byId('codeInput');
  input.value = '';
  byId('codeOverlay').classList.add('active');
  setTimeout(() => input.focus(), 50);
}

function closeCodeModal() {
  AudioEngine.click();
  byId('codeOverlay').classList.remove('active');
}

function redeemCode() {
  const raw = byId('codeInput').value.trim();
  const code = raw.toUpperCase();
  const feedback = byId('codeFeedback');
  if (!code) return;

  const reward = CODES[code];
  if (!reward) {
    feedback.textContent = 'Invalid code.';
    feedback.className = 'code-feedback error';
    AudioEngine.defeat();
    return;
  }
  if (state.redeemedCodes.includes(code)) {
    feedback.textContent = 'Code already redeemed.';
    feedback.className = 'code-feedback error';
    return;
  }

  state.redeemedCodes.push(code);
  const parts = [];
  if (reward.strength) {
    state.strength += reward.strength;
    parts.push(`+${formatNumber(reward.strength)} Strength`);
  }
  if (reward.coins) {
    state.coins += reward.coins;
    parts.push(`+${formatNumber(reward.coins)} coins`);
  }
  saveState();
  updateHUD(!!reward.coins, !!reward.strength);
  refreshAllVisuals();

  feedback.textContent = `Redeemed: ${parts.join(', ')}!`;
  feedback.className = 'code-feedback success';
  AudioEngine.unlock();
  toast(`Code accepted — ${parts.join(', ')}`);
}

function setupCheatModal() {
  byId('cheatTrigger').addEventListener('click', openCodeModal);
  byId('codeCancelBtn').addEventListener('click', closeCodeModal);
  byId('codeSubmitBtn').addEventListener('click', redeemCode);
  byId('codeInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') redeemCode();
  });
  byId('codeOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'codeOverlay') closeCodeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && byId('codeOverlay').classList.contains('active')) closeCodeModal();
  });
}

// ---------- Init ----------
function init() {
  setupTabs();
  setupTrainControls();
  setupFightOverlay();
  setupCheatModal();
  refreshShopGrids();
  renderBosses();
  checkUnlocks();
  refreshAllVisuals();
  updateHUD(false, false);

  setInterval(saveState, 5000);
  window.addEventListener('beforeunload', saveState);
}

document.addEventListener('DOMContentLoaded', init);
