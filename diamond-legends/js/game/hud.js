// In-game HUD: scorebug, timing bar, strike-zone overlay, banners, touch controls.
import { el, fmtAvg, stars, ovrTag, textOn } from '../util.js';
import { logoSVG } from '../logos.js';
import { input, bindJoystick } from '../input.js';
import { shortName } from '../data.js';

export const ZONE_ORDER = ['red', 'redorange', 'orange', 'yellow', 'lime', 'green', 'lime', 'yellow', 'orange', 'redorange', 'red'];
export const ZONE_COLORS = { red: '#e0262b', redorange: '#f0532a', orange: '#f7931e', yellow: '#f5d327', lime: '#a6e22e', green: '#1fbf4c' };

export class HUD {
  constructor(root, settings) {
    this.settings = settings;
    this.root = el('div', { class: 'hud' });
    root.appendChild(this.root);
    this.build();
  }

  build() {
    const r = this.root;
    this.scorebug = el('div', { class: 'scorebug' });
    this.matchup = el('div', { class: 'matchup' });
    this.speed = el('div', { class: 'pitch-speed hidden' });
    this.feedback = el('div', { class: 'feedback' });
    this.banner = el('div', { class: 'banner hidden' });
    this.hint = el('div', { class: 'hint hidden' });
    this.playText = el('div', { class: 'play-text hidden' });
    this.replayTag = el('div', { class: 'replay-tag hidden' }, 'REPLAY');
    this.zoneCanvas = el('canvas', { class: 'zone-canvas' });
    this.miniMap = el('canvas', { class: 'mini-map hidden', width: 320, height: 300, 'aria-label': 'Field map showing runners' });
    this.mctx = this.miniMap.getContext('2d');
    this.zctx = this.zoneCanvas.getContext('2d');

    // Timing bar.
    this.timing = el('div', { class: 'timing hidden' });
    this.timingBar = el('div', { class: 'timing-bar' });
    this.indicator = el('div', { class: 'timing-ind' });
    this.swingMark = el('div', { class: 'timing-swing hidden' });
    this.timing.append(el('div', { class: 'timing-labels' }, el('span', {}, 'EARLY'), el('span', {}, 'PERFECT'), el('span', {}, 'LATE')), this.timingBar);
    this.timingBar.append(this.indicator, this.swingMark);

    // Touch controls.
    this.touch = el('div', { class: 'touch' });
    this.joyBase = el('div', { class: 'joy-base' });
    this.joyKnob = el('div', { class: 'joy-knob' });
    this.joyBase.appendChild(this.joyKnob);
    bindJoystick(this.joyBase, this.joyKnob);
    const tbtn = (label, cls, action, data) => {
      const b = el('button', { class: `tbtn ${cls}` }, label);
      const fire = (e) => { e.preventDefault(); e.stopPropagation(); input.emit(action, data); };
      b.addEventListener('touchstart', fire, { passive: false });
      b.addEventListener('mousedown', fire);
      return b;
    };
    this.batBtn = tbtn('BAT', 'bat-btn', 'swing');
    this.stealBtn = tbtn('STEAL', 'steal-btn hidden', 'steal');
    this.buntBtn = tbtn('BUNT', 'bunt-btn', 'bunt');
    this.stealBadge = el('div', { class: 'steal-badge hidden' });
    this.pitchBtn = tbtn('PITCH', 'pitch-btn', 'pitch');
    this.sprintBtn = el('button', { class: 'tbtn sprint-btn' }, 'SPRINT');
    const sOn = (e) => { e.preventDefault(); input.touchSprint = true; this.sprintBtn.classList.add('on'); };
    const sOff = () => { input.touchSprint = false; this.sprintBtn.classList.remove('on'); };
    this.sprintBtn.addEventListener('touchstart', sOn, { passive: false });
    this.sprintBtn.addEventListener('touchend', sOff);
    this.baseBtns = el('div', { class: 'base-btns' });
    this.baseButtons = {};
    for (const [n, label, cls] of [[2, '2', 'b2'], [3, '3', 'b3'], [1, '1', 'b1'], [4, '4', 'b4']]) {
      const b = tbtn(el('span', { class: 'bb-in' }, el('b', {}, label), el('small', {}, n === 4 ? 'HOME' : n === 1 ? '1ST' : n === 2 ? '2ND' : '3RD')), `base-btn ${cls}`, 'throw', n);
      this.baseButtons[n] = b;
      this.baseBtns.appendChild(b);
    }
    // Cutoff throw (E) sits in the middle of the diamond; lights up for outfielders.
    this.cutBtn = tbtn(el('span', { class: 'bb-in' }, el('b', {}, 'E'), el('small', {}, 'CUT')), 'base-btn bcut off', 'cutoff');
    this.baseBtns.appendChild(this.cutBtn);
    this.mercyBtn = el('button', { class: 'mercy-btn hidden', onclick: () => input.emit('mercy'), title: 'End your half-inning and switch sides (W)' }, 'MERCY', el('small', {}, 'W'));
    this.walkBtn = el('button', { class: 'walk-btn hidden', onclick: () => input.emit('ibb'), title: 'Intentionally walk this batter (W)' }, 'WALK', el('small', {}, 'W'));
    this.bullpenBtn = el('button', { class: 'bullpen-btn hidden', onclick: () => input.emit('bullpen'), title: 'Bring in a new pitcher' }, 'BULLPEN');
    this.pauseBtn = el('button', { class: 'pause-btn', onclick: () => input.emit('pause'), 'aria-label': 'Pause game' },
      el('i', { class: 'pb-icon' }, el('span'), el('span')), el('b', {}, 'PAUSE'));
    this.touch.append(this.joyBase, this.batBtn, this.buntBtn, this.stealBtn, this.pitchBtn, this.sprintBtn);

    // Keyboard throw legend (desktop).
    this.keyLegend = el('div', { class: 'key-legend hidden' });

    r.append(this.zoneCanvas, this.scorebug, this.matchup, this.speed, this.timing, this.feedback, this.playText, this.banner, this.hint, this.replayTag, this.miniMap, this.stealBadge, this.keyLegend, this.touch, this.baseBtns, this.mercyBtn, this.walkBtn, this.bullpenBtn, this.pauseBtn);
    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.setMode('none');
  }

  get touchEnabled() {
    const t = this.settings.touch;
    return t === 'on' || (t === 'auto' && ('ontouchstart' in window || navigator.maxTouchPoints > 0));
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.zoneCanvas.width = innerWidth * dpr;
    this.zoneCanvas.height = innerHeight * dpr;
    this.zctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  destroy() {
    window.removeEventListener('resize', this._onResize);
    clearInterval(this._tipT);
    this.root.remove();
  }

  // Practice: a panel with tips and the controls for whatever you're doing right now.
  setTraining(on, drill = null) {
    if (!on || this.trainPanel) return;
    this.drill = drill;
    const body = el('div', { class: 'tpn-body' });
    this.trainStats = el('div', { class: 'tpn-stats hidden' });
    const tip = el('p', { class: 'tpn-tip' });
    const toggle = el('button', { class: 'tpn-toggle', onclick: () => { this.trainPanel.classList.toggle('closed'); toggle.textContent = this.trainPanel.classList.contains('closed') ? 'SHOW' : 'HIDE'; } }, 'HIDE');
    const title = { hitting: 'HITTING DRILL', pitching: 'PITCHING DRILL', infield: 'INFIELD DRILL', outfield: 'OUTFIELD DRILL' }[drill] || 'PRACTICE';
    this.trainPanel = el('div', { class: 'train-panel' }, el('div', { class: 'tpn-head' }, el('b', {}, title), toggle), this.trainStats, tip, body);
    this.trainBody = body;
    this.root.appendChild(this.trainPanel);
    // Short phone screens: start collapsed so it doesn't cover the joystick.
    if (innerHeight < 520) { this.trainPanel.classList.add('closed'); toggle.textContent = 'SHOW'; }
    const DRILL_TIPS = {
      hitting: ['Swing when the marker hits GREEN: perfect timing hits hardest.', 'The machine pitches at real game speed: same timing as a real at-bat.', 'Only clean hits pay (+5): if the defense makes the play, it’s an out.', 'Taking a pitch is free. Wait for one in the zone.', 'Contact rating widens the green; upgrade it in UPGRADES.'],
      pitching: ['Strike everyone out: +3 diamonds per strikeout.', 'Edges of the zone get weak contact or whiffs.', 'Just outside the zone gets chases, especially with 2 strikes.', 'Four balls is a walk: keep it near the zone.', 'Better pitching rating = less scatter on your aim.'],
      infield: ['Your fielder runs to the ball by himself; you just make the throw.', 'Most grounders go to SS, 2B or 3B. Throw to first with 1.', 'Close to the bag? Run to it instead of throwing.', 'Strong arms beat runners from deep in the hole.'],
      outfield: ['Get under the landing marker and the catch is automatic.', 'The runner on third tags up on every catch: throw HOME with 4.', 'Turn off auto-run in Settings to steer your fielder yourself.', 'Hold Shift (or SPRINT) to close in on deep flies.'],
    };
    const TIPS = DRILL_TIPS[drill] || [
      'Swing when the marker hits GREEN. Contact rating makes the green bigger.',
      'Pitches outside the dashed box are balls: lay off them.',
      'Bunt with a runner on: he moves up even if you’re out.',
      'STEAL SITUATION badge = good time to run. 81+ speed doubles your odds.',
      'Paint the corners: edge pitches get weak contact.',
      'Just outside the zone gets chases, especially with 2 strikes.',
      'Your fielder runs to the ball on his own. Watch the RUNNERS map.',
      'Red glow on the map = force play. Beat the runner to the bag.',
      'Deep in the outfield? Hit the cutoff man with E.',
      'Dangerous hitter and first base open? W = intentional walk.',
    ];
    let i = Math.floor(Math.random() * TIPS.length);
    const next = () => { tip.innerHTML = `<span>TIP</span> ${TIPS[i++ % TIPS.length]}`; };
    next();
    this._tipT = setInterval(next, 9000);
    this.refreshTrainPanel();
  }

  refreshTrainPanel() {
    if (!this.trainBody) return;
    const t = this.touchEnabled;
    const k = (key, tap) => (t ? `<b class="tpn-tap">${tap}</b>` : `<kbd>${key}</kbd>`);
    const rows = {
      batting: [['Swing', k('Space', 'BAT')], ['Bunt', k('B', 'BUNT')], ['Steal', k('S', 'STEAL')]],
      pitching: [['Aim', t ? '<b class="tpn-tap">Tap zone</b>' : 'Mouse'], ['Pitch', t ? k('', 'PITCH') : '<kbd>Click</kbd>/<kbd>Space</kbd>'], ['Intentional walk', k('W', 'WALK')], ['New pitcher', '<b class="tpn-tap">BULLPEN</b>']],
      fielding: [['Move', t ? '<b class="tpn-tap">Joystick</b>' : '<kbd>WASD</kbd>'], ['Sprint', k('Shift', 'SPRINT')], ['Throw to base', t ? '<b class="tpn-tap">1 2 3 4</b>' : '<kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd>'], ['Cutoff man', k('E', 'CUT')]],
      none: [['Choose', t ? '<b class="tpn-tap">BAT / PITCH</b>' : '<kbd>B</kbd> bat · <kbd>P</kbd> pitch'], ['Pause / end practice', k('Esc', 'PAUSE')]],
    };
    if (this.drill) {
      rows.batting = [['Swing', k('Space', 'BAT')]];
      rows.pitching = rows.pitching.slice(0, 2);
      rows.fielding = rows.fielding.slice(0, 3);
      rows.none = [['End drill', k('P', 'PAUSE')]];
    }
    const m = this.mode === 'fieldingBall' ? 'fielding' : rows[this.mode] ? this.mode : 'none';
    const title = { batting: 'BATTING', pitching: 'PITCHING', fielding: 'FIELDING', none: 'BETWEEN AT-BATS' }[m];
    this.trainBody.innerHTML = `<h4>${title} CONTROLS</h4>` + rows[m].map(([a, b]) => `<div class="tpn-row"><span>${a}</span><span>${b}</span></div>`).join('');
  }

  // Drill scoreboard line in the practice panel (always visible, even collapsed).
  setDrillStats(html) {
    if (!this.trainStats) return;
    this.trainStats.innerHTML = html;
    this.trainStats.classList.remove('hidden');
  }

  // mode: batting | pitching | fielding | fieldingBall | none
  setMode(mode) {
    const changed = this.mode !== mode;
    this.mode = mode;
    if (changed) this.refreshTrainPanel();
    const t = this.touchEnabled;
    this.root.classList.toggle('touch-on', t);
    this.touch.classList.toggle('hidden', !t);
    this.batBtn.classList.toggle('hidden', mode !== 'batting');
    this.buntBtn.classList.toggle('hidden', mode !== 'batting');
    this.pitchBtn.classList.toggle('hidden', mode !== 'pitching');
    const fielding = mode === 'fielding' || mode === 'fieldingBall';
    this.joyBase.classList.toggle('hidden', !fielding);
    this.sprintBtn.classList.toggle('hidden', !fielding);
    // Base buttons show for everyone while fielding; they light up once you hold the ball.
    this.baseBtns.classList.toggle('hidden', !fielding);
    this.baseBtns.classList.toggle('disabled', mode !== 'fieldingBall');
    this.baseBtns.classList.toggle('desktop', !t);
    this.keyLegend.classList.toggle('hidden', t || !fielding);
    if (fielding && !t) {
      this.keyLegend.innerHTML = mode === 'fieldingBall'
        ? `<b>THROW!</b> Press <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd>${this.cutoffOn ? ' or <kbd>E</kbd> for the <b style="color:#4db8ff">cutoff man</b>' : ' or click a base'}`
        : '<b>FIELD</b> Running to the ball · <kbd>WASD</kbd> to steer · <kbd>Shift</kbd> sprint';
    }
    if (mode !== 'pitching') this.clearZone();
    if (mode === 'batting' || mode === 'pitching') this.hideMiniMap();
  }

  setCutoff(on) {
    if (this.cutoffOn === on) return;
    this.cutoffOn = on;
    this.cutBtn.classList.toggle('off', !on);
    if (this.mode === 'fieldingBall') this.setMode(this.mode);
  }

  updateScore(gs, home, away) {
    const row = (team, score, batting) => el('div', { class: `sb-row ${batting ? 'batting' : ''}`, style: { '--tc': team.primary, '--tt': textOn(team.primary) } },
      el('span', { class: 'sb-logo', html: logoSVG(team, 26, { text: false }) }),
      el('span', { class: 'sb-abbr' }, team.abbr),
      el('span', { class: 'sb-score' }, this.hideScore ? '–' : String(score)));
    const bases = el('div', { class: 'sb-bases' },
      ...[2, 3, 1].map((b) => el('i', { class: `b${b} ${gs.bases[b - 1] ? 'on' : ''}` })));
    const outs = el('div', { class: 'sb-outs' }, ...[0, 1].map((i) => el('i', { class: i < gs.outs ? 'on' : '' })), el('span', {}, 'OUT'));
    this.scorebug.replaceChildren(
      el('div', { class: 'sb-teams' }, row(away, gs.score.away, gs.half === 'top'), row(home, gs.score.home, gs.half === 'bottom')),
      el('div', { class: 'sb-state' },
        el('div', { class: 'sb-inning' }, el('span', { class: 'arrow' }, gs.half === 'top' ? '▲' : '▼'), String(gs.inning)),
        bases,
        el('div', { class: 'sb-count' }, `${gs.balls}-${gs.strikes}`),
        outs));
  }

  setMatchup(batter, pitcher, battingTeam, mph) {
    const avg = fmtAvg(batter.bat.h + (batter._g?.h || 0), batter.bat.ab + (batter._g?.ab || 0));
    this.matchup.innerHTML = '';
    this.matchup.append(
      el('div', { class: 'mu-row', style: { '--tc': battingTeam.primary } },
        el('span', { class: 'mu-num' }, `#${batter.num}`),
        el('div', {}, el('b', {}, shortName(batter)), el('small', { html: `${batter.pos} · ${avg} · ${ovrTag(batter)}` }))),
      el('div', { class: 'mu-row pitcher' },
        el('span', { class: 'mu-num' }, 'P'),
        el('div', {}, el('b', {}, shortName(pitcher)), el('small', { html: `${ovrTag(pitcher)} · ${pitcher.attrs.arm} ARM` }))));
  }

  showSpeed(mph) {
    this.speed.textContent = `${mph} MPH`;
    this.speed.classList.remove('hidden');
    clearTimeout(this._spT);
    this._spT = setTimeout(() => this.speed.classList.add('hidden'), 2600);
  }

  // zones: array of {name, w} widths summing to 1.
  showTiming(zones) {
    this.timingBar.querySelectorAll('.tz').forEach((n) => n.remove());
    for (const z of zones) {
      const d = el('div', { class: `tz tz-${z.name}`, style: { flex: `${z.w} 0 0`, background: ZONE_COLORS[z.name] } });
      this.timingBar.insertBefore(d, this.indicator);
    }
    this.swingMark.classList.add('hidden');
    this.timing.classList.remove('hidden');
    this.setIndicator(0);
  }
  setIndicator(u) { this.indicator.style.left = `${Math.max(0, Math.min(1, u)) * 100}%`; }
  markSwing(u) {
    this.swingMark.style.left = `${Math.max(0, Math.min(1, u)) * 100}%`;
    this.swingMark.classList.remove('hidden');
  }
  hideTiming() { this.timing.classList.add('hidden'); }

  flash(text, color = '#fff', big = false) {
    const n = el('div', { class: `fb ${big ? 'big' : ''}`, style: { color } }, text);
    this.feedback.appendChild(n);
    setTimeout(() => n.remove(), 1500);
  }

  showPlay(text, sub = '', color = '#ffd84d', ms = 1800) {
    this.playText.replaceChildren(el('div', { class: 'pt-main', style: { color } }, text), sub ? el('div', { class: 'pt-sub' }, sub) : '');
    this.playText.classList.remove('hidden');
    this.playText.classList.remove('pop');
    void this.playText.offsetWidth;
    this.playText.classList.add('pop');
    clearTimeout(this._ptT);
    this._ptT = setTimeout(() => this.playText.classList.add('hidden'), ms);
  }

  showBanner(main, sub = '', cls = '') {
    this.banner.className = `banner ${cls}`;
    this.banner.replaceChildren(el('div', { class: 'bn-main' }, main), sub ? el('div', { class: 'bn-sub' }, sub) : '');
  }
  hideBanner() { this.banner.classList.add('hidden'); }

  showHint(key, html) {
    const seen = this.settings.seenHints || (this.settings.seenHints = {});
    if (!this.settings.hints || seen[key]) return;
    seen[key] = true;
    this.hint.innerHTML = html;
    this.hint.classList.remove('hidden');
    clearTimeout(this._hT);
    this._hT = setTimeout(() => this.hint.classList.add('hidden'), 6000);
  }
  hideHint() { this.hint.classList.add('hidden'); }

  // state: null (no steal possible) | { situation, armed, speed }
  setSteal(state) {
    this.stealBadge.classList.toggle('hidden', !state);
    this.stealBtn.classList.toggle('hidden', !state || state.armed);
    if (!state) return;
    this.stealBadge.className = `steal-badge ${state.armed ? 'armed' : state.situation ? 'hot' : ''}`;
    const key = this.touchEnabled ? 'tap <b>STEAL</b>' : 'press <kbd>S</kbd>';
    this.stealBadge.innerHTML = state.armed ? '<b>RUNNER GOING!</b>'
      : state.situation ? `<b>STEAL SITUATION</b> Fast runner (${state.speed} SPD) · ${key}`
      : `Steal: ${key} · ${state.speed} SPD runner`;
  }

  hideMiniMap() { this.miniMap.classList.add('hidden'); }

  // Top-down field map: bases, runners between bases, the ball, and your fielder.
  // data: { runners: [{x,z,target,forced,out,scored}], ball:{x,z}, ctrl:{x,z}|null, holder }
  drawMiniMap(data) {
    const c = this.mctx, W = 320, H = 300;
    this.miniMap.classList.remove('hidden');
    c.clearRect(0, 0, W, H);
    // World (x,z) -> map: home at bottom, first base on the right.
    const S = 4.4, ox = W / 2, oy = H - 40;
    const P = (x, z) => [ox - x * S, oy - z * S];
    const clampP = ([px, py]) => [Math.max(10, Math.min(W - 10, px)), Math.max(10, Math.min(H - 10, py))];
    c.fillStyle = 'rgba(6,10,22,0.82)';
    c.beginPath(); c.roundRect(0, 0, W, H, 22); c.fill();
    // Grass wedge + infield.
    c.fillStyle = 'rgba(61,138,55,0.55)';
    c.beginPath(); c.moveTo(...P(0, 0)); c.lineTo(...P(48, 48)); c.lineTo(...P(-48, 48)); c.closePath(); c.fill();
    c.fillStyle = 'rgba(176,122,74,0.55)';
    c.beginPath(); c.moveTo(...P(0, -2)); c.lineTo(...P(21.5, 19.4)); c.lineTo(...P(0, 41)); c.lineTo(...P(-21.5, 19.4)); c.closePath(); c.fill();
    const bases = [[0, 0], [-19.4, 19.4], [0, 38.8], [19.4, 19.4]];
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2;
    c.beginPath(); bases.forEach((b, i) => (i ? c.lineTo(...P(...b)) : c.moveTo(...P(...b)))); c.closePath(); c.stroke();
    // Bases: glow the ones runners are heading to (red = force play).
    const targets = {};
    for (const r of data.runners) if (!r.out && !r.scored && r.target != null) targets[r.target] = targets[r.target] === 'force' || r.forced ? 'force' : 'tag';
    const labels = ['H', '1', '2', '3'];
    bases.forEach((b, i) => {
      const key = i === 0 ? 4 : i;
      const [px, py] = P(...b);
      const t = targets[key];
      if (t) {
        c.fillStyle = t === 'force' ? 'rgba(255,90,90,0.35)' : 'rgba(255,210,63,0.35)';
        c.beginPath(); c.arc(px, py, 22, 0, Math.PI * 2); c.fill();
      }
      c.save(); c.translate(px, py); c.rotate(Math.PI / 4);
      c.fillStyle = t ? (t === 'force' ? '#ff5a5a' : '#ffd23f') : '#ffffff';
      c.fillRect(-7, -7, 14, 14); c.restore();
      c.fillStyle = '#ffffff'; c.font = 'bold 20px Oswald, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const lx = i === 1 ? px + 20 : i === 3 ? px - 20 : px, ly = i === 2 ? py - 20 : i === 0 ? py + 20 : py;
      c.fillText(labels[i], lx, ly);
    });
    // Ball.
    if (data.ball) {
      const [bx, by] = clampP(P(data.ball.x, data.ball.z));
      c.fillStyle = '#ffffff'; c.strokeStyle = '#d0202a'; c.lineWidth = 2;
      c.beginPath(); c.arc(bx, by, 6, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    // Your fielder.
    if (data.ctrl) {
      const [fx, fy] = clampP(P(data.ctrl.x, data.ctrl.z));
      c.strokeStyle = '#ffd23f'; c.lineWidth = 3;
      c.beginPath(); c.arc(fx, fy, 9, 0, Math.PI * 2); c.stroke();
    }
    // Cutoff man (E).
    if (data.cutoff) {
      const [cx0, cy0] = clampP(P(data.cutoff.x, data.cutoff.z));
      const cx = cx0, cy = Math.max(44, cy0);
      c.fillStyle = '#4db8ff'; c.strokeStyle = '#fff'; c.lineWidth = 2;
      c.beginPath(); c.arc(cx, cy, 7, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.font = 'bold 13px Oswald, Impact, sans-serif'; c.textAlign = 'center';
      c.fillText('CUT', cx, cy - 15);
    }
    // Runners with an arrow toward the base they are running to.
    for (const r of data.runners) {
      if (r.out || r.scored) continue;
      const [rx, ry] = P(r.x, r.z);
      if (r.target != null) {
        const tb = bases[r.target === 4 ? 0 : r.target];
        const [tx, ty] = P(...tb);
        c.strokeStyle = 'rgba(255,255,255,0.55)'; c.setLineDash([5, 5]); c.lineWidth = 2;
        c.beginPath(); c.moveTo(rx, ry); c.lineTo(tx, ty); c.stroke(); c.setLineDash([]);
      }
      c.fillStyle = r.forced ? '#ff5a5a' : '#4db8ff'; c.strokeStyle = '#000'; c.lineWidth = 2;
      c.beginPath(); c.arc(rx, ry, 9, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,0.75)'; c.font = '600 15px Inter, sans-serif'; c.textAlign = 'left';
    c.fillText('RUNNERS', 14, 22);
  }

  setReplay(on) { this.replayTag.classList.toggle('hidden', !on); }

  clearZone() {
    this.zctx.clearRect(0, 0, innerWidth, innerHeight);
  }

  // corners: projected screen points of the strike zone {l,r,t,b} plus outer margin; aim: {x,y} screen
  drawZone(z, aim, region, actual, faint = false) {
    const c = this.zctx;
    c.clearRect(0, 0, innerWidth, innerHeight);
    const { l, r, t, b, ol, or, ot, ob } = z;
    if (faint) {
      // Batting view: subtle zone outline and where the last pitch crossed.
      c.strokeStyle = 'rgba(255,255,255,0.28)';
      c.lineWidth = 1.5;
      c.strokeRect(l, t, r - l, b - t);
      if (actual) {
        c.fillStyle = 'rgba(255,255,255,0.85)';
        c.beginPath(); c.arc(actual.x, actual.y, Math.max(4, (r - l) * 0.09), 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#d0202a'; c.lineWidth = 2; c.stroke();
      }
      return;
    }
    // Outer "edge" region.
    c.setLineDash([6, 6]);
    c.strokeStyle = 'rgba(255,255,255,0.45)';
    c.lineWidth = 1.5;
    c.strokeRect(ol, ot, or - ol, ob - ot);
    c.setLineDash([]);
    // Zone fill + grid.
    c.fillStyle = 'rgba(255,255,255,0.07)';
    c.fillRect(l, t, r - l, b - t);
    const w = (r - l) / 3, h = (b - t) / 3;
    c.fillStyle = 'rgba(255,215,64,0.16)';
    c.fillRect(l + w, t + h, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 1;
    for (let i = 1; i < 3; i++) {
      c.beginPath(); c.moveTo(l + w * i, t); c.lineTo(l + w * i, b); c.stroke();
      c.beginPath(); c.moveTo(l, t + h * i); c.lineTo(r, t + h * i); c.stroke();
    }
    c.strokeStyle = '#ffffff';
    c.lineWidth = 3;
    c.strokeRect(l, t, r - l, b - t);
    if (aim) {
      const col = { center: '#ffd740', zone: '#7CFC8A', edge: '#7fd3ff', out: '#ff6b6b' }[region] || '#fff';
      c.strokeStyle = col;
      c.lineWidth = 2.5;
      const rad = Math.max(8, w * 0.32);
      c.beginPath(); c.arc(aim.x, aim.y, rad, 0, Math.PI * 2); c.stroke();
      c.beginPath();
      c.moveTo(aim.x - rad * 1.6, aim.y); c.lineTo(aim.x - rad * 0.5, aim.y);
      c.moveTo(aim.x + rad * 0.5, aim.y); c.lineTo(aim.x + rad * 1.6, aim.y);
      c.moveTo(aim.x, aim.y - rad * 1.6); c.lineTo(aim.x, aim.y - rad * 0.5);
      c.moveTo(aim.x, aim.y + rad * 0.5); c.lineTo(aim.x, aim.y + rad * 1.6);
      c.stroke();
    }
    if (actual) {
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.beginPath(); c.arc(actual.x, actual.y, Math.max(4, w * 0.16), 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#d0202a'; c.lineWidth = 2; c.stroke();
    }
  }
}
