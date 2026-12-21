'use strict';
// App shell: screen flow, main loop, input, camera and spectator view.
(function () {
  const U = CL.U, D = CL.DATA, S = CL.Save, M = CL.Map, R = CL.Render, UI = CL.UI, A = CL.Audio;
  const STEP = 1 / 60;
  const VIEW_H = 600; // world units visible vertically in the main view
  const QUALITY = {
    low: { res: 0.6, lights: false, particles: 0.35, glow: false, vignette: false, shake: false, staticScale: 0.75 },
    medium: { res: 0.85, lights: true, particles: 0.7, glow: false, vignette: false, shake: true, staticScale: 1 },
    high: { res: 1, lights: true, particles: 1, glow: true, vignette: true, shake: true, staticScale: 1.25 },
    ultra: { res: 0, lights: true, particles: 1.5, glow: true, vignette: true, shake: true, staticScale: 1.75 },
  };
  const OPS = ['NIGHTFALL', 'IRON VEIL', 'BLACK LANTERN', 'SILENT HOUND', 'RED LEDGER', 'GLASS TIGER', 'COLD HARBOR', 'DEEP STATIC'];

  const App = {
    state: 'menu', game: null, difficulty: 'medium',
    paused: false, skipping: false, stateT: 0, vt: 0, realT: 0, acc: 0,
    canvas: null, ctx: null, q: null, cw: 0, ch: 0, res: 1,
    cam: { x: 0, y: 0, z: 1 }, mouse: { x: 0, y: 0, in: false }, keys: {},
    lastE: 0, eHintUntil: 0, touchMode: false, touch: { move: 0, climb: 0 }, showMurderer: false, showAllRoles: false, specFocus: null, specCells: [], lastRewardAmount: 0, rewarded: false,
    _lastOfferTick: 0,

    init() {
      S.load();
      this.canvas = document.getElementById('view');
      this.ctx = this.canvas.getContext('2d');
      this.q = QUALITY[S.data.settings.graphics];
      this.resize();
      window.addEventListener('resize', () => this.resize());
      A.setSettings(S.data.settings);
      UI.init(this);
      this.bindInput();
      UI.showMenu();
      A.setTrack('menu');
      window.addEventListener('beforeunload', () => S.tickOffers(true));
      document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing' && !this.paused) this.togglePause(true); });
      window.addEventListener('blur', () => { if (this.state === 'playing' && !this.paused && !this.skipping) this.togglePause(true); });
      let last = performance.now();
      const frame = now => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        requestAnimationFrame(frame); // schedule first so one bad frame can't stop the loop
        this.frame(dt);
      };
      requestAnimationFrame(frame);
    },

    resize() {
      const q = this.q;
      const dpr = window.devicePixelRatio || 1;
      this.res = q.res || Math.min(2, Math.max(1.25, dpr));
      this.cw = Math.round(window.innerWidth * this.res);
      this.ch = Math.round(window.innerHeight * this.res);
      this.canvas.width = this.cw;
      this.canvas.height = this.ch;
    },
    setQuality(g) {
      S.setSetting('graphics', g);
      this.q = QUALITY[g];
      this.resize();
      M.invalidate();
      if (this.game) this.game.fxScale = this.q.particles;
    },
    applyAudio() { A.setSettings(S.data.settings); },

    // ---------- round flow ----------
    startRound() {
      UI.hideAllRound();
      UI.show('screen-menu', false);
      M.ensureStatic(this.q.staticScale);
      this.game = new CL.Game({ difficulty: this.difficulty, save: S.data, fxScale: this.q.particles });
      this.paused = false; this.skipping = false; this.specFocus = null; this.rewarded = false; this.acc = 0;
      this.state = 'intro';
      this.stateT = 0;
      UI.showIntro(U.pick(OPS), '10 OPERATIVES DEPLOYED  //  ' + D.DIFF[this.difficulty].label.toUpperCase() + ' THREAT LEVEL');
      A.play('intro');
      A.setTrack('game');
    },
    skipIntro() { if (this.state === 'intro') this.afterIntro(); },
    afterIntro() {
      UI.show('screen-intro', false);
      if (S.data.chooseRole) {
        this.state = 'roleselect';
        const g = this.game;
        UI.showRoleSelect(role => {
          if (this.state !== 'roleselect' || this.game !== g) return;
          g.assignRoles(role);
          this.toReveal();
        });
      } else {
        this.game.assignRoles(null);
        this.toReveal();
      }
    },
    toReveal() {
      this.state = 'reveal';
      this.stateT = 0;
      UI.showReveal(this.game.human, this.game);
      A.play('reveal');
    },
    beginPlay() {
      if (this.state !== 'reveal' || this.stateT < 0.4) return;
      UI.show('screen-reveal', false);
      UI.resetHud();
      UI.show('hud', true);
      this.game.start();
      this.state = 'playing';
      this.stateT = 0;
    },
    toVictory() {
      const g = this.game;
      this.state = 'victory';
      this.stateT = 0;
      this.paused = false;
      this.skipping = false;
      // Award exactly once per completed round (also guarded in the save by round id).
      if (!this.rewarded) {
        this.rewarded = true;
        this.lastRewardAmount = g.reward();
        S.awardRound(g.id, this.lastRewardAmount);
      }
      UI.hideAllRound();
      UI.showVictory(g);
      const won = g.human.role === 'murderer' ? g.winner === 'murderer' : g.winner === 'team';
      A.play(won ? 'victory' : 'defeat');
    },
    toResults() {
      if (this.state !== 'victory' || this.stateT < 0.6) return;
      this.state = 'results';
      UI.show('screen-victory', false);
      UI.showResults(this.game, this.lastRewardAmount, S.data.money);
    },
    toMenu() {
      this.game = null;
      this.state = 'menu';
      this.paused = false; this.skipping = false;
      UI.hideAllRound();
      UI.showMenu();
      A.setTrack('menu');
    },
    abandon() { this.toMenu(); },

    togglePause(force) {
      if (this.state !== 'playing' || this.skipping) return;
      const p = force === undefined ? !this.paused : force;
      if (p === this.paused) return;
      this.paused = p;
      UI.show('screen-pause', p);
      document.getElementById('pauseMain').classList.remove('hidden');
      document.getElementById('pauseConfirm').classList.add('hidden');
      if (p) { this.keys = {}; this.touch.move = 0; this.touch.climb = 0; }
    },
    skipSpectate() {
      const g = this.game;
      if (this.state !== 'playing' || !g || g.human.alive || g.ended) return;
      this.skipping = true;
      this.specFocus = null;
    },

    // ---------- input ----------
    bindInput() {
      const unlock = () => A.unlock();
      window.addEventListener('pointerdown', unlock);
      window.addEventListener('keydown', unlock);
      window.addEventListener('keydown', e => this.onKey(e, true));
      window.addEventListener('keyup', e => this.onKey(e, false));
      this.canvas.addEventListener('mousemove', e => this.setMouse(e));
      this.canvas.addEventListener('mouseenter', e => this.setMouse(e));
      this.canvas.addEventListener('mouseleave', () => { this.mouse.in = false; });
      this.canvas.addEventListener('pointerdown', e => {
        const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
        if (touch) this.enableTouch();
        this.setMouse(e);
        if (e.button !== 0) return;
        if (this.state === 'playing' && !this.paused) {
          const g = this.game;
          // A tap on the screen attacks toward the tapped spot.
          if (g.human.alive && !g.meeting) this.humanAttack();
          else if (!g.human.alive) this.specClick();
        }
        if (touch) this.mouse.in = false; // a finger doesn't hover, so don't keep aiming at it
      });
      window.addEventListener('touchstart', () => this.enableTouch(), { passive: true, once: true });
      if (window.matchMedia && matchMedia('(pointer: coarse)').matches) this.enableTouch();
      UI.initTouch(this);
      this.applyTouchMode();
      this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    },
    // Touch controls follow the setting: Auto (on once a touchscreen is detected), On, or Off.
    enableTouch() {
      if (this.touchDetected) return;
      this.touchDetected = true;
      this.applyTouchMode();
    },
    applyTouchMode() {
      const mode = S.data.settings.touch;
      this.touchMode = mode === 'on' || (mode === 'auto' && !!this.touchDetected);
      document.body.classList.toggle('touch', this.touchMode);
      if (!this.touchMode) { this.touch.move = 0; this.touch.climb = 0; }
    },
    setMouse(e) {
      this.mouse.x = e.clientX * this.res;
      this.mouse.y = e.clientY * this.res;
      this.mouse.in = true;
    },
    mouseWorld() {
      const c = this.cam;
      return { x: c.x + (this.mouse.x - this.cw / 2) / c.z, y: c.y + (this.mouse.y - this.ch / 2) / c.z };
    },
    onKey(e, down) {
      const code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) && this.state !== 'menu') e.preventDefault();
      if (!down) { this.keys[code] = false; return; }
      if (e.repeat) { this.keys[code] = true; return; }
      this.keys[code] = true;
      this.handleCode(code);
    },
    // One action handler shared by the keyboard and the touch buttons.
    handleCode(code) {
      const st = this.state;
      if (st === 'intro' && (code === 'Space' || code === 'Enter' || code === 'Escape')) return this.skipIntro();
      if (st === 'reveal' && (code === 'Space' || code === 'Enter')) return this.beginPlay();
      if (st === 'victory' && (code === 'Space' || code === 'Enter')) return this.toResults();
      if (st !== 'playing') return;
      const g = this.game, h = g.human;
      if (code === 'Escape' || code === 'KeyP') {
        if (code === 'Escape' && UI.isOn('screen-heal')) return UI.closeHeal();
        return this.togglePause();
      }
      // Intel panels (shop abilities). M is the Murderer's meeting key, so it only toggles for other roles.
      if (!this.paused && code === 'KeyV' && S.data.revealAll) { this.showAllRoles = !this.showAllRoles; A.play('click'); return; }
      if (!this.paused && code === 'KeyM' && S.data.revealMurderer && h.role !== 'murderer') { this.showMurderer = !this.showMurderer; A.play('click'); return; }
      if (this.paused || g.meeting || !h.alive || !g.isActive()) return;
      switch (code) {
        case 'Space': this.humanAttack(); break;
        case 'Digit1': g.toggleDisguise(h); break;
        // Picking a weapon draws it: you leave your disguise and hold it in plain sight.
        case 'Digit2': if (h.role === 'murderer') { g.equip(h, 'gun'); if (h.disguised) g.toggleDisguise(h); } break;
        case 'Digit3': if (h.role === 'murderer') { g.equip(h, 'knife'); if (h.disguised) g.toggleDisguise(h); } break;
        case 'KeyR': if (h.role === 'murderer' && h.weapon === 'gun') g.startReload(h); break;
        case 'Digit4':
          if (h.role !== 'murderer') break;
          if (!h.hasBombPack) { UI.toast('Buy the Bomb Pack in Shop \u2192 Special Abilities', 'bad'); A.play('deny'); }
          else { g.equip(h, 'bomb'); if (h.disguised) g.toggleDisguise(h); }
          break;
        case 'KeyF': if (h.role === 'murderer' && h.weapon === 'bomb') g.placeBomb(h); break;
        // Murderer quick attacks: the weapon flashes for an instant and the disguise stays on.
        case 'KeyQ': if (h.role === 'murderer') this.humanAttack({ weapon: 'gun', quick: true }); break;
        case 'KeyH':
          if (h.role === 'doctor') { if (UI.isOn('screen-heal')) UI.closeHeal(); else UI.openHeal(); }
          break;
        case 'KeyE':
          if (h.role === 'murderer') { this.humanAttack({ weapon: 'knife', quick: true }); break; }
        // falls through: everyone else double-taps E for a meeting
        case 'KeyM': {
          const n = performance.now();
          if (n - this.lastE < 400) {
            this.lastE = 0; this.eHintUntil = 0;
            const r = g.requestMeeting(h);
            if (!r.ok) { UI.toast(r.msg, 'bad'); A.play('deny'); }
          } else { this.lastE = n; this.eHintUntil = n + 400; }
          break;
        }
      }
    },
    humanAttack(opts) {
      const g = this.game, h = g.human;
      if (h.role !== 'sheriff' && h.role !== 'murderer' && h.role !== 'doctor') return;
      let tx, ty;
      if (this.mouse.in) ({ x: tx, y: ty } = this.mouseWorld());
      else { tx = h.x + h.facing * 300; ty = h.y - 38; }
      g.attack(h, tx, ty, opts);
    },
    applyHumanInput() {
      const g = this.game, h = g.human, k = this.keys;
      if (!h.alive || this.paused) { h.input.move = 0; h.input.climb = 0; return; }
      h.input.move = U.clamp((k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.touch.move, -1, 1);
      h.input.climb = U.clamp((k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) + this.touch.climb, -1, 1);
      const armed = h.role === 'sheriff' || h.role === 'murderer' || h.role === 'doctor';
      // Walking decides which way you face; you only turn toward the cursor while standing still.
      g.humanAimFacing = armed && this.mouse.in && !h.climbing && h.input.move === 0;
      if (h.input.move !== 0 && !h.climbing && g.time - h.attackT > 0.15) h.facing = h.input.move > 0 ? 1 : -1;
      const m = this.mouse.in ? this.mouseWorld() : null;
      if (armed && m && !h.climbing && (g.humanAimFacing || (m.x - h.x) * h.facing > 0)) {
        if (g.humanAimFacing) h.facing = m.x >= h.x ? 1 : -1;
        let a = Math.atan2(m.y - (h.y - 38), m.x - (h.x + h.facing * 8));
        if (h.facing > 0) a = U.clamp(a, -1.3, 1.3);
        else a = a > 0 ? U.clamp(a, Math.PI - 1.3, Math.PI) : U.clamp(a, -Math.PI, -Math.PI + 1.3);
        if (g.time - h.attackT > 0.15) h.aim = a;
      } else {
        h.aim = h.facing > 0 ? 0 : Math.PI;
      }
    },

    // ---------- camera ----------
    camFor(x, y, vw, vh, z) {
      const hw = vw / z / 2, hh = vh / z / 2;
      return {
        x: hw * 2 >= M.W ? M.W / 2 : U.clamp(x, hw, M.W - hw),
        y: hh * 2 >= M.H ? M.H / 2 : U.clamp(y, hh, M.H - hh),
        z,
      };
    },
    mainZoom() { return Math.min(this.ch / VIEW_H, this.cw / 950); },
    followCam(dt, target, snap) {
      const z = this.mainZoom();
      const want = this.camFor(target.x, target.y - 70, this.cw, this.ch, z);
      const k = snap ? 1 : 1 - Math.exp(-8 * dt);
      this.cam.x += (want.x - this.cam.x) * k;
      this.cam.y += (want.y - this.cam.y) * k;
      this.cam.z = z;
      const c = this.camFor(this.cam.x, this.cam.y, this.cw, this.ch, z);
      this.cam.x = c.x; this.cam.y = c.y;
    },

    // ---------- main loop ----------
    frame(dt) {
      this.realT += dt;
      if (this.realT - this._lastOfferTick > 1) { this._lastOfferTick = this.realT; S.tickOffers(); }
      const ctx = this.ctx, q = this.q;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (this.state === 'menu') {
        R.menuScene(ctx, this.cw, this.ch, this.realT, q);
        if (UI.shopVisible()) UI.animateShop(this.realT);
        return;
      }
      const g = this.game;
      if (!g) return;
      M.ensureStatic(q.staticScale);
      this.stateT += dt;
      if (!this.paused) this.vt += dt;

      if (this.state === 'intro') {
        // Sweep from a full view of the facility down to your position.
        const k = U.clamp(this.stateT / 3.2, 0, 1);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const zFar = Math.min(this.cw / M.W, this.ch / M.H) * 1.02;
        const zNear = this.mainZoom();
        const z = zFar + (zNear - zFar) * e;
        const h = g.human;
        const c = this.camFor(U.lerp(M.W / 2, h.x, e), U.lerp(M.H / 2, h.y - 70, e), this.cw, this.ch, z);
        this.cam = c;
        g.updateFx(dt);
        this.draw(dt);
        if (this.stateT > 3.4) this.afterIntro();
        return;
      }
      if (this.state === 'roleselect' || this.state === 'reveal') {
        this.followCam(dt, g.human, false);
        this.draw(dt);
        if (this.state === 'reveal' && this.stateT > 5) this.beginPlay();
        return;
      }
      if (this.state === 'victory' || this.state === 'results') {
        g.updateFx(dt);
        this.draw(dt);
        if (this.state === 'victory' && this.stateT > 3.6) this.toResults();
        return;
      }

      // ---- playing ----
      if (!this.paused) {
        if (this.skipping) this.fastForward();
        else {
          this.acc += dt;
          let n = 0;
          while (this.acc >= STEP && n < 5) {
            this.applyHumanInput();
            g.update(STEP);
            this.acc -= STEP;
            n++;
            if (g.ended && !g.meeting) break;
          }
          if (n === 5) this.acc = 0;
        }
        g.updateFx(dt);
      }
      this.drainNotices();
      // meeting overlay
      if (g.meeting && !this.skipping) {
        if (!UI.isOn('screen-meeting')) { UI.closeHeal(); UI.openMeeting(g); A.setTrack('meeting'); }
        UI.updateMeeting(g);
      } else if (UI.isOn('screen-meeting')) {
        UI.closeMeeting();
        A.setTrack('game');
      }
      if (UI.isOn('screen-heal')) {
        if (!g.human.alive || !g.isActive()) UI.closeHeal(); else UI.renderHeal(g);
      }
      const spectating = !g.human.alive && !g.ended;
      UI.show('screen-spectator', spectating && !g.meeting);
      UI.show('hud', !spectating);
      if (spectating) UI.updateSpectator(g, this.skipping);
      else UI.updateHud(g);
      UI.updateTouch(g, this.touchMode && !spectating && !this.paused && !g.meeting && !UI.isOn('screen-heal'));
      if (g.ended && !g.meeting) { this.toVictory(); return; }
      this.draw(dt);
    },

    fastForward() {
      const g = this.game;
      const start = performance.now();
      while (performance.now() - start < 12) {
        if (g.meeting) g.fastForwardMeeting();
        this.applyHumanInput();
        g.update(1 / 30);
        g.updateFx(1 / 30);
        g.notices.length = 0;
        if (g.ended && !g.meeting) break;
        if (g.human.alive) {
          this.skipping = false;
          UI.toast('A Doctor revived you! Back in action.', 'good', 3500);
          UI.banner('REVIVED!', '#7dffb0');
          break;
        }
      }
    },

    drainNotices() {
      const g = this.game;
      while (g.notices.length) {
        const n = g.notices.shift();
        UI.toast(n.text, n.kind);
        if (n.kind === 'alarm') UI.banner('EMERGENCY MEETING', '#ff4040');
        if (n.kind === 'bad' && /eliminated|voted out/.test(n.text) && !g.human.alive) UI.banner('ELIMINATED', '#ff4040');
      }
    },

    // ---------- drawing ----------
    draw(dt) {
      const ctx = this.ctx, g = this.game, q = this.q;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#05070a';
      ctx.fillRect(0, 0, this.cw, this.ch);
      const spectating = this.state === 'playing' && !g.human.alive && !g.ended && !g.meeting;
      if (spectating && !this.skipping) { this.drawSpectator(); return; }
      if (this.state === 'playing') {
        const h = g.human;
        const target = h.alive ? h : (this.lastAlive || h);
        this.followCam(dt, target, false);
      }
      ctx.save();
      if (q.shake && g.shake > 0 && this.state === 'playing' && !this.paused) ctx.translate(U.rand(-g.shake, g.shake), U.rand(-g.shake, g.shake));
      const h = g.human;
      R.drawScene(ctx, g, this.cam, this.cw, this.ch, this.vt, q, {
        ownView: this.state !== 'intro',
        highlightTags: h.role === 'doctor' && h.alive,
      });
      ctx.restore();
      A.setListener(this.cam.x, this.cam.y);
      if (q.vignette) this.vignette(0, 0, this.cw, this.ch, 0.5);
      if (this.state === 'playing' && h.alive && h.role === 'innocent' && h.stillT > 2 && !g.meeting) {
        const a = U.clamp((h.stillT - 2) / 3, 0, 1) * (0.25 + Math.sin(this.vt * 12) * 0.1);
        ctx.fillStyle = `rgba(255,0,0,${a})`;
        ctx.fillRect(0, 0, this.cw, this.ch);
      }
    },
    vignette(x, y, w, h, a) {
      const ctx = this.ctx;
      const v = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.35, x + w / 2, y + h / 2, Math.max(w, h) * 0.7);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${a})`);
      ctx.fillStyle = v; ctx.fillRect(x, y, w, h);
    },

    // Grid of live surveillance feeds, one per surviving operative.
    drawSpectator() {
      const ctx = this.ctx, g = this.game, q = this.q;
      const top = 52 * this.res, bot = 28 * this.res;
      const W = this.cw, H = this.ch - top - bot;
      let alive = g.players.filter(p => p.alive);
      if (this.specFocus != null) {
        const f = g.byId(this.specFocus);
        if (f && f.alive) alive = [f]; else this.specFocus = null;
      }
      const n = Math.max(1, alive.length);
      const cols = n === 1 ? 1 : n <= 4 ? 2 : 3;
      const rows = Math.ceil(n / cols);
      const pad = 6 * this.res;
      const cwid = (W - pad * (cols + 1)) / cols, chei = (H - pad * (rows + 1)) / rows;
      this.specCells = [];
      ctx.fillStyle = '#020804'; ctx.fillRect(0, 0, this.cw, this.ch);
      const qs = Object.assign({}, q, { lights: q.lights && n <= 4, glow: q.glow && n <= 4 });
      alive.forEach((p, i) => {
        const cx = pad + (i % cols) * (cwid + pad), cy = top + pad + Math.floor(i / cols) * (chei + pad);
        const z = Math.min(chei / 380, cwid / 620);
        const cam = this.camFor(p.x, p.y - 60, cwid, chei, z);
        ctx.save();
        ctx.beginPath(); ctx.rect(cx, cy, cwid, chei); ctx.clip();
        ctx.translate(cx, cy);
        R.drawScene(ctx, g, cam, cwid, chei, this.vt, qs, { labels: true, lights: qs.lights });
        // CRT treatment
        ctx.fillStyle = 'rgba(0,40,10,.12)'; ctx.fillRect(0, 0, cwid, chei);
        if (q.glow) {
          ctx.fillStyle = 'rgba(0,0,0,.14)';
          for (let y = (this.vt * 40) % 4; y < chei; y += 4) ctx.fillRect(0, y, cwid, 1.5);
        }
        ctx.restore();
        ctx.strokeStyle = '#2fbf6a'; ctx.lineWidth = 2 * this.res;
        ctx.strokeRect(cx, cy, cwid, chei);
        const fs = Math.round(13 * this.res);
        ctx.font = `bold ${fs}px "Courier New", monospace`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = 'rgba(0,20,8,.8)'; ctx.fillRect(cx, cy, Math.min(cwid, fs * 20), fs * 1.7);
        ctx.fillStyle = '#7dffb0';
        ctx.fillText(`CAM ${String(i + 1).padStart(2, '0')} ▸ ${p.name.toUpperCase()}`, cx + 8, cy + fs * 0.35);
        ctx.fillStyle = Math.sin(this.vt * 6) > 0 ? '#ff3030' : '#601010';
        ctx.beginPath(); ctx.arc(cx + cwid - 14 * this.res, cy + 12 * this.res, 5 * this.res, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7dffb0'; ctx.textAlign = 'right';
        ctx.fillText(M.roomAt(p.x, p.f).name.toUpperCase(), cx + cwid - 8, cy + chei - fs * 1.5);
        this.specCells.push({ x: cx / this.res, y: cy / this.res, w: cwid / this.res, h: chei / this.res, id: p.id });
      });
      this.lastAlive = alive[0];
    },
    specClick() {
      const mx = this.mouse.x / this.res, my = this.mouse.y / this.res;
      if (this.specFocus != null) { this.specFocus = null; return; }
      for (const c of this.specCells) if (mx >= c.x && mx <= c.x + c.w && my >= c.y && my <= c.y + c.h) { this.specFocus = c.id; return; }
    },
  };

  window.CLASSIFIED = App;
  window.addEventListener('load', () => App.init());
})();
