import { formatTime } from './systems/timer.js';
import { getLeaderboard } from './systems/leaderboard.js';
import { SHOP_ITEMS, SHOP_CATEGORIES } from './systems/cosmetics.js';
import { redeemCode } from './systems/codes.js';
import { loadJSON, saveJSON } from './systems/save.js';
import { sanitizeName } from './systems/antiCheat.js';
import { audio } from './engine/audio.js';

const $ = (id) => document.getElementById(id);
const fmtCoins = (n) => Number(n).toLocaleString('en-US');

export class UI {
  constructor({ coinBank, cosmetics, handlers }) {
    this.coinBank = coinBank;
    this.cosmetics = cosmetics;
    this.handlers = handlers;
    this._bind();
    this._toastTimer = 0;
    this._activeShopCategory = SHOP_CATEGORIES[0].id;
  }

  _bind() {
    const h = this.handlers;
    $('btn-play').addEventListener('click', () => { audio.resume(); audio.button(); h.onPlay(); });
    $('btn-play-again').addEventListener('click', () => { audio.button(); h.onPlay(); });
    $('btn-shop').addEventListener('click', () => { audio.button(); this.openShop(); });
    $('btn-victory-shop').addEventListener('click', () => { audio.button(); this.openShop(); });
    $('btn-shop-close').addEventListener('click', () => { audio.button(); this.closeShop(); });
    $('btn-leaderboard').addEventListener('click', () => { audio.button(); this.openLeaderboard(); });
    $('btn-victory-leaderboard').addEventListener('click', () => { audio.button(); this.openLeaderboard(); });
    $('btn-leaderboard-close').addEventListener('click', () => { audio.button(); this.closeLeaderboard(); });
    $('btn-howto').addEventListener('click', () => { audio.button(); this.show('howto-screen'); });
    $('btn-howto-close').addEventListener('click', () => { audio.button(); this.hide('howto-screen'); });
    $('btn-resume').addEventListener('click', () => { audio.button(); h.onResume(); });
    $('btn-restart').addEventListener('click', () => { audio.button(); h.onRestart(); });
    $('btn-quit').addEventListener('click', () => { audio.button(); h.onQuit(); });

    $('btn-redeem').addEventListener('click', () => { audio.button(); $('redeem-input').value = ''; this.show('redeem-screen'); });
    $('btn-redeem-close').addEventListener('click', () => { audio.button(); this.hide('redeem-screen'); });
    $('btn-redeem-submit').addEventListener('click', () => this._submitRedeem());
    $('redeem-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') this._submitRedeem(); });

    const nameInput = $('player-name');
    const savePlayerName = () => {
      const clean = sanitizeName(nameInput.value);
      nameInput.value = nameInput.value.trim() ? clean : '';
      saveJSON('playerName', nameInput.value);
    };
    nameInput.addEventListener('blur', savePlayerName);
    nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { savePlayerName(); nameInput.blur(); } });
  }

  show(id) { $(id).classList.remove('hidden'); }
  hide(id) { $(id).classList.add('hidden'); }

  _submitRedeem() {
    const input = $('redeem-input');
    const result = redeemCode(input.value, this.coinBank, this.cosmetics);
    if (result.ok) {
      audio.purchase();
      const parts = [];
      if (result.coins) parts.push(`+${fmtCoins(result.coins)} coins`);
      for (const item of result.items) parts.push(item.name);
      this.toast(`🎉 Code redeemed! ${parts.join(' · ')}`);
      $('start-coins').textContent = fmtCoins(this.coinBank.total);
      input.value = '';
      this.hide('redeem-screen');
    } else if (result.reason === 'used') {
      this.toast('That code has already been redeemed.');
    } else if (result.reason === 'invalid') {
      this.toast('Invalid code.');
    } else {
      this.toast('Enter a code first.');
    }
  }

  showStartScreen() {
    $('start-coins').textContent = fmtCoins(this.coinBank.total);
    const best = loadJSON('bestTimeMs', null);
    $('start-best').textContent = formatTime(best);
    $('player-name').value = loadJSON('playerName', '');
    this.show('start-screen');
  }
  hideStartScreen() { this.hide('start-screen'); }

  showLoadingScreen() {
    // restart the CSS fill animation from zero each time it's shown
    const fill = document.querySelector('.loading-bar-fill');
    fill.style.animation = 'none';
    void fill.offsetWidth;
    fill.style.animation = '';
    this.show('loading-screen');
  }
  hideLoadingScreen() { this.hide('loading-screen'); }

  showHUD() { this.show('hud'); }
  hideHUD() { this.hide('hud'); }

  updateHUD({ checkpoint, total, coins, timeMs, bestMs }) {
    $('hud-checkpoint').textContent = `CHECKPOINT ${checkpoint} / ${total}`;
    $('hud-coins').textContent = `🪙 ${fmtCoins(coins)}`;
    $('hud-timer').textContent = formatTime(timeMs);
    $('hud-best').textContent = `BEST ${formatTime(bestMs)}`;
  }

  flashDeath() {
    const el = $('death-flash');
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }

  toast(text) {
    const layer = $('toast-layer');
    const div = document.createElement('div');
    div.className = 'toast';
    div.textContent = text;
    layer.appendChild(div);
    audio.toast();
    setTimeout(() => div.remove(), 3200);
  }

  roomBanner(text) {
    const el = $('room-banner');
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  showPause() { this.show('pause-screen'); }
  hidePause() { this.hide('pause-screen'); }

  showVictory({ timeMs, bestMs, isNewBest, coinsEarned, addedToLeaderboard = true }) {
    $('victory-time').textContent = formatTime(timeMs);
    $('victory-best').textContent = formatTime(bestMs);
    $('victory-coins').textContent = `+${fmtCoins(coinsEarned)}`;
    $('victory-newrecord').classList.toggle('hidden', !isNewBest);
    $('victory-lb-added').classList.toggle('hidden', !addedToLeaderboard);
    this.show('victory-screen');
  }
  hideVictory() { this.hide('victory-screen'); }

  openShop() {
    this._renderShop();
    this.show('shop-screen');
  }
  closeShop() { this.hide('shop-screen'); }

  _renderShop() {
    $('shop-coins').textContent = fmtCoins(this.coinBank.total);

    const tabs = $('shop-tabs');
    tabs.innerHTML = '';
    for (const cat of SHOP_CATEGORIES) {
      const btn = document.createElement('button');
      btn.className = 'shop-tab' + (cat.id === this._activeShopCategory ? ' active' : '');
      btn.innerHTML = `${cat.icon} ${cat.label}`;
      btn.onclick = () => { audio.button(); this._activeShopCategory = cat.id; this._renderShop(); };
      tabs.appendChild(btn);
    }

    const grid = $('shop-grid');
    grid.innerHTML = '';
    const items = SHOP_ITEMS.filter((item) => item.category === this._activeShopCategory);
    for (const item of items) {
      const owned = this.cosmetics.isOwned(item.id);
      const equipped = this.cosmetics.isEquipped(item);
      const div = document.createElement('div');
      div.className = 'shop-item' + (equipped ? ' equipped' : '');
      const swatchBg = item.color === 'rainbow'
        ? 'linear-gradient(90deg,#ff3860,#ffd54a,#7cff3a,#34e2ff,#a24dff)'
        : (item.color || '#33445a');
      div.innerHTML = `
        <div class="swatch" style="background:${swatchBg}"></div>
        <div class="name">${item.name}</div>
        <div class="price">${item.desc ? item.desc + ' &middot; ' : ''}${owned ? (equipped ? 'EQUIPPED' : 'OWNED') : '🪙 ' + fmtCoins(item.price)}</div>
      `;
      const btn = document.createElement('button');
      btn.className = 'btn';
      if (equipped) { btn.textContent = 'EQUIPPED'; btn.disabled = true; }
      else if (owned) { btn.textContent = 'EQUIP'; btn.onclick = () => { this.cosmetics.equip(item); this._renderShop(); }; }
      else { btn.textContent = 'BUY'; btn.onclick = () => { const r = this.cosmetics.buy(item, this.coinBank); if (r.ok) this._renderShop(); else this.toast('Not enough coins!'); }; }
      div.appendChild(btn);
      grid.appendChild(div);
    }
  }

  openLeaderboard() {
    const list = getLeaderboard();
    const ol = $('leaderboard-list');
    ol.innerHTML = '';
    if (list.length === 0) {
      ol.innerHTML = '<li style="color:#7a92a3;">No escapes recorded yet. Be the first!</li>';
    } else {
      list.forEach((entry, i) => {
        const li = document.createElement('li');
        li.textContent = `${i + 1}. ${formatTime(entry.ms)}`;
        ol.appendChild(li);
      });
    }
    this.show('leaderboard-screen');
  }
  closeLeaderboard() { this.hide('leaderboard-screen'); }
}
