// ============================================================================
// AUG Reindeer Event — bootstrap.
// The game is a menu-driven hub: 2D minigames earn Snowflakes, and the
// Reindeer / Sleigh / Shop tabs show the collection in 3D.
// ============================================================================
import * as THREE from 'three';
import { state, load, save, christmasStatus } from './state.js';
import { REINDEER, SLEIGHS, AVATARS } from './data.js';
import { Preview } from './preview.js';
import { UI } from './ui.js';
import { Arcade } from './arcade.js';
import { initAudio, startMusic, sfx, applyVolumes } from './audio.js';

const $ = s => document.querySelector(s);

class Game {
  boot() {
    load();
    const playBtn = $('#playBtn');
    // One small off-screen WebGL renderer draws the 3D shop previews.
    let renderer = null;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: false, alpha: true, powerPreference: 'low-power' });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.setSize(1, 1, false);
    } catch (e) {
      console.warn('3D previews unavailable', e);
    }
    this.preview = renderer ? new Preview(renderer) : { thumb: () => '', mountLive() { }, unmountLive() { } };
    this.ui = new UI(this);
    this.arcade = new Arcade(this.ui);
    // menu pictures are made in the background, a few at a time
    this.pendingThumbs = [...REINDEER.map(x => ['reindeer', x.id]), ...SLEIGHS.map(x => ['sleigh', x.id]), ...AVATARS.map(x => ['avatar', x.id])];
    const next = () => {
      const job = this.pendingThumbs.shift(); if (!job) return;
      try { this.preview.thumb(job[0], job[1]); } catch (e) { console.warn('thumb', e); }
      if (window.requestIdleCallback) requestIdleCallback(next, { timeout: 400 }); else setTimeout(next, 40);
    };
    setTimeout(next, 300);
    playBtn.disabled = false;
    playBtn.textContent = '▶ Play';
    this.ui.animateBalance(1);
    this.ui.updateBadges();
    const xmas = christmasStatus();
    if (xmas.isChristmas) $('#title .xmas .xt').innerHTML = xmas.claimed ? '<b>Merry Christmas!</b> You claimed your grand prize of 5,000 snowflakes.' : '<b>Merry Christmas!</b> Press Play to claim your grand prize of 5,000 snowflakes!';
    window.addEventListener('beforeunload', () => save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
    const unlock = () => this.unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
  }

  unlockAudio() { initAudio(); startMusic(); applyVolumes(); }

  /** Play → the Minigame Arcade. */
  play() {
    this.unlockAudio();
    sfx('go');
    $('#title').classList.add('hidden');
    this.started = true;
    this.ui.showArcade();
    const daily = () => { if (!this.ui.showDaily()) this.ui.toast('🎄 Pick a minigame to earn Snowflakes!', 'good'); };
    const welcome = () => { if (this.ui.showChristmas()) this.ui.onModalClose = daily; else daily(); };
    if (!state.tutorialSeen) {
      state.tutorialSeen = true; save();
      this.ui.onModalClose = welcome;
      this.ui.openModal(`<div style="text-align:center"><div style="font-size:54px">🦌🎁🛷</div><h2>Welcome to the AUG Reindeer Event!</h2></div>
        <div class="kv" style="margin-top:12px">
          <b>🎮 Minigames</b><span>Play the six Christmas minigames to earn Snowflakes.</span>
          <b>❄ Snowflakes</b><span>The event currency. You start with 25 — claim your daily reward for more!</span>
          <b>🦌 Reindeer</b><span>Collect all 18 in the Reindeer tab and equip up to 8. Your fastest one runs in Reindeer Racing.</span>
          <b>🛷 Sleigh &amp; Shop</b><span>Unlock sleighs, Santa avatars and trails. They show up in your minigames!</span>
        </div>
        <div class="mactions" style="justify-content:center"><button class="btn green big" data-mact="close">Let's go! 🎄</button></div>`, { wide: true });
    } else welcome();
  }
}

const game = new Game();
window.__game = game; // handy for debugging
try { game.boot(); } catch (e) { console.error(e); const b = $('#playBtn'); if (b) b.textContent = 'Error: ' + e.message; }
