/*
 * 007 — match controller. Connects input, the rules engine, the
 * AI, the Hospital shoot-off, rewards and the HUD. All rule decisions are
 * delegated to D.Rules; this file only sequences and displays them.
 */
(function (D) {
  'use strict';

  var Rules = D.Rules;
  var R = D.RULES;

  var G = {
    state: null, brain: null, level: null, pendingAi: null, busy: false,
    matchId: 0, resultRecorded: false, hosp: null, timers: [], lastEvents: []
  };

  function $(id) { return document.getElementById(id); }
  function later(fn, ms) { var id = setTimeout(fn, ms); G.timers.push(id); return id; }
  function clearTimers() { G.timers.forEach(clearTimeout); G.timers = []; if (G.hospRaf) cancelAnimationFrame(G.hospRaf); }
  function sp() { return D.App.gfx().extraAnims ? 1 : 0.6; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function firstWeapon(f) {
    for (var i = 0; i < D.WEAPONS.length; i++) if (Rules.has(f, D.WEAPONS[i])) return D.WEAPONS[i];
    return 'gun';
  }
  function who(side) { return side === 'player' ? 'You' : 'The AI'; }
  function whose(side) { return side === 'player' ? 'Your' : "The AI's"; }
  function wname(w) { return D.ITEMS[w].name; }

  // ------------------------------------------------------------ match lifecycle
  G.start = function (levelNum) {
    clearTimers();
    G.matchId += 1;
    G.level = D.LEVELS[levelNum - 1];
    G.state = Rules.createMatch(levelNum, D.Shop.arsenal(D.App.store.profile), D.Shop.aiLoadoutFor(D.App.store, levelNum));
    G.brain = D.AI.createBrain(levelNum);
    G.resultRecorded = false;
    G.busy = false;
    G.hosp = null;
    G.pendingAi = G.brain.choose(G.state);
    $('end').classList.add('hidden');
    $('hospital').classList.add('hidden');
    $('reveal').classList.add('hidden');
    D.App.nav.go('game');
    D.Render.clear();
    D.Render.setView({
      player: { alive: true, frozen: false, guard: null, weapon: firstWeapon(G.state.player) },
      ai: { alive: true, frozen: false, guard: null, weapon: firstWeapon(G.state.ai) }
    });
    D.Render.start();
    G.buildControls();
    setMsg('Level ' + levelNum + ' — ' + G.level.name + '. Pick your move: the AI chooses at the same time.');
    G.renderHud();
  };

  G.abort = function () {
    clearTimers();
    G.matchId += 1;
    G.state = null;
    G.hosp = null;
    D.Render.stop();
  };

  G.active = function () { return !!G.state; };

  // ------------------------------------------------------------------- input
  G.input = function (action) {
    if (!G.state) return;
    pressFx(action);
    if (action === 'hospital') {
      if (G.state.phase === 'hospital') hospitalPress('player');
      else if (G.state.phase === 'select') { setMsg('Hospital is only used when BOTH fighters shoot on the same turn.', 'bad'); D.Audio.play('error'); }
      return;
    }
    if (G.state.phase !== 'select' || G.busy) return;
    var v = Rules.validateAction(G.state.player, action);
    if (!v.ok) { setMsg(v.reason + ' (No turn used.)', 'bad'); D.Audio.play('error'); return; }
    playTurn(action);
  };

  function playTurn(action) {
    G.busy = true;
    var token = G.matchId;
    var before = G.state;
    var aiAct = G.pendingAi;
    G.pendingAi = null;
    G.brain.observe(before, action);
    var res = Rules.resolveTurn(before, action, aiAct);
    G.lastEvents = res.events;
    $('controls').classList.add('locked');
    showReveal(action, aiAct);
    animateTurn(res, action, aiAct);
    later(function () {
      if (token !== G.matchId) return;
      G.state = res.state;
      var d = describe(res.events);
      setMsg(d.text, d.tone);
      syncFrozenView();
      G.renderHud();
      if (res.outcome === 'hospital') later(startHospital, 250 * sp());
      else if (G.state.phase === 'over') later(finish, 650 * sp());
      else {
        G.pendingAi = G.brain.choose(G.state);
        G.busy = false;
        $('controls').classList.remove('locked');
        later(function () { $('reveal').classList.add('hidden'); }, 600);
      }
    }, 540 * sp());
  }

  function syncFrozenView() {
    D.Render.setView({ player: { frozen: G.state.player.frozen > 0 }, ai: { frozen: G.state.ai.frozen > 0 } });
  }

  function showReveal(pa, aa) {
    var el = $('reveal');
    var A = D.ACTIONS;
    el.innerHTML = '<span class="you">You: ' + A[pa].icon + ' ' + esc(A[pa].label) + '</span><span class="vs">VS</span>' +
      '<span class="them">AI: ' + A[aa].icon + ' ' + esc(A[aa].label) + '</span>';
    el.classList.remove('hidden');
    // restart pop animation
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  }

  var SHOT_SFX = { gun: 'shoot', laser: 'laser', potion: 'potion', freeze: 'freeze', godStaff: 'god' };

  function animateTurn(res, pa, aa) {
    var acts = { player: D.ACTIONS[pa], ai: D.ACTIONS[aa] };
    var view = {};
    ['player', 'ai'].forEach(function (side) {
      var a = acts[side];
      view[side] = { guard: a.type === 'defend' ? a.item : null };
      if (a.weapon) view[side].weapon = a.weapon;
    });
    D.Render.setView(view);
    var t = 300 * sp();
    var evs = res.events;
    function find(type, side) { return evs.filter(function (e) { return e.type === type && (e.who === side || e.target === side); })[0]; }
    evs.forEach(function (e) {
      switch (e.type) {
        case 'reload':
          D.Render.float(e.who, '+1 ' + D.ITEMS[e.weapon].icon, '#ffd23f');
          D.Audio.play('reload');
          break;
        case 'attack': {
          var tgt = Rules.other(e.who);
          var blocked = find('block', tgt), deflected = find('deflect', tgt);
          D.Render.shot(e.who, e.weapon, { stop: !!(blocked || deflected), deflect: !!deflected, reflect: !!deflected && R.MIRROR_REFLECTS_DAMAGE });
          D.Audio.play(SHOT_SFX[e.weapon]);
          break;
        }
        case 'block':
          later(function () { D.Render.float(e.who, 'BLOCKED!', '#9fd0ff'); D.Render.shake(4); D.Audio.play('block'); }, t);
          break;
        case 'deflect':
          later(function () { D.Render.float(e.who, 'DEFLECTED!', '#ffffff'); D.Render.shake(4); D.Audio.play('deflect'); }, t);
          break;
        case 'pierce':
          later(function () { D.Render.float(e.who, 'PIERCED!', '#ff9f43'); }, t - 60);
          break;
        case 'hit':
          later(function () {
            if (e.effect === 'eliminate') {
              D.Render.setView(e.target === 'player' ? { player: { alive: false } } : { ai: { alive: false } });
              D.Render.flash(e.weapon === 'godStaff' ? 'rgba(255,220,80,A)' : 'rgba(255,255,255,A)');
              D.Render.burstAt(e.target, '#ff4d5a', 30);
              D.Render.float(e.target, e.reflected ? 'REFLECTED!' : 'HIT!', '#ff6b5e');
              D.Render.shake(14);
              D.Audio.play('hit');
            } else if (e.effect === 'freeze') {
              D.Render.setView(e.target === 'player' ? { player: { frozen: true } } : { ai: { frozen: true } });
              D.Render.burstAt(e.target, '#bff3ff', 26);
              D.Render.float(e.target, 'FROZEN!', '#7fe3ff');
              D.Render.shake(6);
              D.Audio.play('freeze');
            }
          }, e.reflected ? 2.3 * t : t); // a reflected shot lands after bouncing back
          break;
        case 'wait':
          if (e.frozen) D.Render.float(e.who, '❄️ frozen', '#7fe3ff');
          break;
        case 'guard':
          D.Audio.play('guard');
          break;
        case 'hospital':
          later(function () { D.Audio.play('alarm'); D.Render.shake(8); }, t);
          break;
      }
    });
  }

  // Human-readable summary of a turn, from the player's point of view.
  function describe(events) {
    var parts = [];
    var tone = '';
    events.forEach(function (e) {
      switch (e.type) {
        case 'reload': parts.push(who(e.who) + ' loaded the ' + wname(e.weapon) + '.'); break;
        case 'block': parts.push(whose(e.who) + ' ' + D.ITEMS[e.item].name + ' blocked ' + (e.attacker === 'player' ? 'your' : "the AI's") + ' ' + wname(e.weapon) + '!');
          tone = e.who === 'player' ? 'good' : 'bad'; break;
        case 'deflect': parts.push(whose(e.who) + ' Mirror deflected ' + (e.attacker === 'player' ? 'your' : "the AI's") + ' ' + wname(e.weapon) + '!');
          tone = e.who === 'player' ? 'good' : 'bad'; break;
        case 'pierce': parts.push('The ' + wname(e.weapon) + ' went straight through ' + (e.who === 'player' ? 'your' : "the AI's") + ' ' + D.ITEMS[e.item].name + '!'); break;
        case 'hit':
          if (e.effect === 'freeze') { parts.push((e.target === 'player' ? 'You are' : 'The AI is') + ' FROZEN for 1 turn — can defend but not attack!'); tone = e.target === 'ai' ? 'good' : 'bad'; }
          else if (e.reflected) { parts.push('It bounced back and hit ' + (e.target === 'player' ? 'you' : 'the AI') + '!'); tone = e.who === 'player' ? 'good' : 'bad'; }
          else { parts.push(whose(e.who) + ' ' + wname(e.weapon) + ' hit!'); tone = e.who === 'player' ? 'good' : 'bad'; }
          break;
        case 'win': parts.push(e.who === 'player' ? 'YOU WIN!' : 'You were eliminated.'); break;
        case 'hospital': parts.push('Both fired at once — HOSPITAL shoot-off!'); tone = 'bad'; break;
        case 'wait': parts.push(e.frozen ? who(e.who) + (e.who === 'player' ? ' were' : ' was') + ' frozen solid.' : who(e.who) + (e.who === 'player' ? ' waited.' : ' waited.')); break;
        case 'thaw': parts.push(who(e.who) + (e.who === 'player' ? ' have' : ' has') + ' thawed out.'); break;
        case 'guard': parts.push(who(e.who) + ' raised the ' + D.ITEMS[e.item].name + ' — nothing to stop.'); break;
      }
    });
    return { text: parts.join(' '), tone: tone };
  }
  G.describe = describe;

  // --------------------------------------------------------------- Hospital
  function startHospital() {
    var token = G.matchId;
    G.hosp = { armed: false, done: false, goAt: 0, aiDelay: null };
    var ov = $('hospital'), btn = $('hosp-btn');
    ov.classList.remove('hidden');
    $('reveal').classList.add('hidden');
    btn.disabled = true; btn.classList.remove('armed');
    $('hosp-status').textContent = 'Both fired at once! Get ready…';
    $('hosp-ai').textContent = G.level.group + ' AI reaction: ' + G.level.hospitalSpeed.toLowerCase();
    $('hosp-fill').style.width = '0%';
    G.renderHud();
    var ready = R.HOSPITAL_READY_MIN_MS + Math.random() * (R.HOSPITAL_READY_MAX_MS - R.HOSPITAL_READY_MIN_MS);
    later(function () {
      if (token !== G.matchId || !G.hosp || G.hosp.done) return;
      G.hosp.armed = true;
      G.hosp.goAt = performance.now();
      btn.disabled = false; btn.classList.add('armed');
      $('hosp-status').textContent = 'NOW! Hit HOSPITAL!';
      D.Audio.play('go');
      G.renderHud();
      var d = G.brain.reactionDelay();
      G.hosp.aiDelay = d;
      if (d !== null && d < R.HOSPITAL_WINDOW_MS) later(function () { hospitalPress('ai'); }, d);
      later(function () { hospitalPress(null); }, R.HOSPITAL_WINDOW_MS);
      var tick = function () {
        if (!G.hosp || G.hosp.done) return;
        var k = Math.min(1, (performance.now() - G.hosp.goAt) / R.HOSPITAL_WINDOW_MS);
        $('hosp-fill').style.width = (k * 100).toFixed(1) + '%';
        G.hospRaf = requestAnimationFrame(tick);
      };
      tick();
    }, ready);
  }

  function hospitalPress(side) {
    var h = G.hosp;
    if (!h || h.done || !G.state || G.state.phase !== 'hospital') return;
    if (!h.armed) {
      if (side === 'player') $('hosp-status').textContent = 'Not yet… wait for NOW!';
      return;
    }
    h.done = true;
    clearTimers();
    var ms = Math.round(performance.now() - h.goAt);
    var token = G.matchId;
    G.brain.observeHospital(side);
    var res = Rules.resolveHospital(G.state, side);
    G.state = res.state;
    var btn = $('hosp-btn');
    btn.disabled = true; btn.classList.remove('armed');
    if (side) {
      $('hosp-status').textContent = side === 'player'
        ? 'You hit HOSPITAL first! (' + ms + ' ms)'
        : 'The AI hit HOSPITAL first (' + ms + ' ms)!';
      var loser = Rules.other(side);
      later(function () {
        $('hospital').classList.add('hidden');
        var w = res.events[0].weapon || 'gun';
        D.Render.shot(side, w, {});
        D.Audio.play(SHOT_SFX[w]);
        later(function () {
          D.Render.setView(loser === 'player' ? { player: { alive: false } } : { ai: { alive: false } });
          D.Render.burstAt(loser, '#ff4d5a', 30); D.Render.shake(14); D.Audio.play('hit');
        }, 300 * sp());
        setMsg(side === 'player' ? 'You won the Hospital shoot-off! YOU WIN!' : 'The AI won the Hospital shoot-off. You were eliminated.', side === 'player' ? 'good' : 'bad');
        later(finish, 900 * sp());
      }, 700);
    } else {
      $('hosp-status').textContent = 'Nobody pressed in time — draw!';
      D.Audio.play('draw');
      later(function () {
        if (token !== G.matchId) return;
        $('hospital').classList.add('hidden');
        setMsg('The shoot-off was a draw. Both shots were spent — the duel continues!');
        G.pendingAi = G.brain.choose(G.state);
        G.busy = false;
        $('controls').classList.remove('locked');
        G.renderHud();
      }, 1200);
    }
    G.renderHud();
  }

  // ----------------------------------------------------------------- finish
  function finish() {
    if (!G.state || G.resultRecorded) return;
    G.resultRecorded = true; // one result (and at most one reward) per match
    var won = G.state.winner === 'player';
    var profile = D.App.store.profile;
    var reward = G.level.reward;
    var winsGained = D.Shop.winValue(D.App.store);
    if (won) { profile.coins += reward; profile.stats.wins += winsGained; }
    else profile.stats.losses += 1;
    D.App.store.saveProfile();
    D.App.refreshCoins(won);
    var el = $('end');
    el.className = 'end ' + (won ? 'win' : 'lose');
    el.innerHTML = (won
      ? '<h2>VICTORY!</h2><p>Level ' + G.level.n + ' — ' + esc(G.level.name) + ' defeated.</p><div class="reward" id="end-reward">+0 🪙</div>' +
        '<p class="wins-gained">🏆 +' + winsGained + (winsGained === 1 ? ' win' : ' wins (×10 from code 0308)') + '</p>'
      : '<h2>DEFEATED</h2><p>' + esc(G.level.name) + ' got you this time. No coins lost — try again!</p>') +
      '<div class="btn-row">' +
      '<button class="btn btn-primary" data-end="replay">↻ Play Again</button>' +
      '<button class="btn" data-end="levels">☰ Levels</button>' +
      '<button class="btn" data-end="menu">⌂ Main Menu</button></div>';
    el.classList.remove('hidden');
    $('controls').classList.add('locked');
    G.renderHud();
    if (won) {
      D.Audio.play('win');
      D.Render.confetti();
      countUp($('end-reward'), reward);
      later(function () { D.Audio.play('coins'); flyCoins(); }, 300);
    } else D.Audio.play('lose');
    var first = el.querySelector('button'); if (first) first.focus();
  }

  function countUp(el, target) {
    if (!el) return;
    var start = performance.now(), dur = D.App.gfx().extraAnims ? 700 : 1;
    (function step() {
      var k = Math.min(1, (performance.now() - start) / dur);
      el.textContent = '+' + Math.round(target * k) + ' 🪙 coins';
      if (k < 1) requestAnimationFrame(step);
    })();
  }

  function flyCoins() {
    if (!D.App.gfx().extraAnims) return;
    var from = $('end-reward'), to = document.querySelector('#screen-game .coin-pill');
    if (!from || !to) return;
    var a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    for (var i = 0; i < 6; i++) {
      (function (i) {
        var c = document.createElement('div');
        c.className = 'flying-coin'; c.textContent = '🪙';
        c.style.left = (a.left + a.width / 2) + 'px'; c.style.top = (a.top) + 'px';
        document.body.appendChild(c);
        setTimeout(function () {
          c.style.transform = 'translate(' + (b.left - a.left - a.width / 2 + 10) + 'px,' + (b.top - a.top) + 'px) scale(0.6)';
          c.style.opacity = '0.2';
        }, 30 + i * 70);
        setTimeout(function () { c.remove(); }, 1100 + i * 70);
      })(i);
    }
  }

  // ------------------------------------------------------------------- HUD
  function setMsg(text, tone) {
    var el = $('combat-msg');
    el.textContent = text;
    el.className = 'combat-msg flash' + (tone ? ' ' + tone : '');
    void el.offsetWidth;
  }
  G.setMsg = setMsg;

  var SUBS = {
    shield: 'Stops Gun, Freeze Ray', mirror: (R.MIRROR_REFLECTS_DAMAGE ? 'Reflects' : 'Stops') + ' Gun, Laser, Potion, Freeze' + (R.COUNTERS.godStaff.mirror ? ', God Staff' : ''),
    mask: 'Stops Potion'
  };

  G.buildControls = function () {
    var grid = $('act-grid');
    // Usable actions first so they stay on top on small screens; ones for
    // items not owned yet follow, still listed with their keys.
    var f = G.state.player;
    var usable = function (id) { var a = D.ACTIONS[id]; return a.type === 'wait' || Rules.has(f, a.weapon || a.item); };
    var ids = D.ACTION_ORDER.filter(function (id) { return id !== 'hospital'; });
    ids = ids.filter(usable).concat(ids.filter(function (id) { return !usable(id); }));
    grid.innerHTML = ids.map(function (id) {
      var a = D.ACTIONS[id];
      return '<button class="act t-' + a.type + '" data-action="' + id + '" type="button">' +
        '<span class="a-icon">' + a.icon + '</span><span class="a-label">' + esc(a.label) + '</span>' +
        '<kbd data-key-for="' + id + '"></kbd><span class="a-sub"></span></button>';
    }).join('');
    $('act-hospital').innerHTML = '<span class="a-icon">🏥</span><span class="a-label">Hospital</span>' +
      '<kbd data-key-for="hospital"></kbd><span class="a-sub"></span>';
    D.App.refreshKeyLabels();
  };

  function actionSub(f, id) {
    var a = D.ACTIONS[id];
    var v = Rules.validateAction(f, id);
    if (a.type === 'wait') return { cls: '', text: 'Pass this turn' };
    var item = a.weapon || a.item;
    if (!Rules.has(f, item)) return { cls: 'unavail', text: 'Not owned' };
    if (a.type === 'attack') {
      if (f.frozen > 0) return { cls: 'blocked', text: 'Frozen — can\'t attack' };
      if (!Rules.needsReload(a.weapon)) return { cls: 'ready', text: 'Ready (no reload)' };
      return v.ok ? { cls: 'ready', text: 'Loaded ✓ fire!' } : { cls: 'blocked', text: 'Empty — load first' };
    }
    if (a.type === 'reload') {
      if (f.frozen > 0) return { cls: 'blocked', text: 'Frozen' };
      return v.ok ? { cls: '', text: 'Load 1 charge' } : { cls: 'blocked', text: 'Already loaded' };
    }
    if (a.type === 'defend') return { cls: '', text: SUBS[a.item] };
    return { cls: '', text: '' };
  }

  function card(side) {
    var f = G.state[side];
    var name = side === 'player' ? 'YOU' : 'AI · ' + esc(G.level.name);
    var weapons = D.WEAPONS.filter(function (w) { return Rules.has(f, w); }).map(function (w) {
      if (!Rules.needsReload(w)) return '<span class="pip loaded" title="' + wname(w) + ': always ready">' + D.ITEMS[w].icon + ' ∞</span>';
      var l = f.loaded[w] > 0;
      return '<span class="pip ' + (l ? 'loaded' : 'empty') + '" title="' + wname(w) + (l ? ' loaded' : ' empty') + '">' +
        D.ITEMS[w].icon + (l ? ' LOADED' : ' empty') + '</span>';
    }).join('');
    var defs = D.DEFENSES.filter(function (d) { return Rules.has(f, d); }).map(function (d) {
      return '<span class="pip def" title="' + D.ITEMS[d].name + '">' + D.ITEMS[d].icon + '</span>';
    }).join('');
    var frozen = f.frozen > 0 ? '<span class="pip frozen">❄️ Frozen: ' + f.frozen + ' turn</span>' : '';
    return '<div class="fc-name">' + name + '</div><div class="fc-row">' + weapons + '</div><div class="fc-row">' + defs + frozen + '</div>';
  }

  G.renderHud = function () {
    if (!G.state) return;
    var s = G.state;
    $('hud-level').innerHTML = 'Level ' + G.level.n + ' · ' + esc(G.level.name) + '<small>' + G.level.group + ' · Win = ' + G.level.reward + ' 🪙</small>';
    $('hud-turn').textContent = s.phase === 'over' ? (s.winner === 'player' ? 'Victory' : 'Defeat') : 'Turn ' + s.turn;
    $('card-player').innerHTML = card('player');
    $('card-ai').innerHTML = card('ai');
    document.querySelectorAll('#act-grid .act').forEach(function (b) {
      var id = b.getAttribute('data-action');
      var st = actionSub(s.player, id);
      b.classList.remove('ready', 'blocked', 'unavail');
      if (st.cls) b.classList.add(st.cls);
      b.querySelector('.a-sub').textContent = st.text;
      b.setAttribute('aria-disabled', st.cls === 'unavail' || st.cls === 'blocked' ? 'true' : 'false');
      b.title = D.ACTIONS[id].label + (st.text ? ' — ' + st.text : '');
    });
    var hb = $('act-hospital');
    var armed = s.phase === 'hospital' && G.hosp && G.hosp.armed && !G.hosp.done;
    hb.classList.toggle('armed', !!armed);
    hb.querySelector('.a-sub').textContent = s.phase === 'hospital'
      ? (armed ? 'PRESS NOW!' : 'Shoot-off! Get ready…')
      : 'Only in a shoot-off (both shoot at once)';
  };

  function pressFx(action) {
    var b = document.querySelector('#screen-game [data-action="' + action + '"]');
    if (!b) return;
    b.classList.add('pressed');
    setTimeout(function () { b.classList.remove('pressed'); }, 120);
  }

  D.Game = G;
})(globalThis.D07 = globalThis.D07 || {});
