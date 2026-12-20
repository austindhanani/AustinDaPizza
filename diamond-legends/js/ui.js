// Menu screens: title, team creation, my team / lineup, roster, calendar,
// matchup, standings, game summary, upgrades, pitching, draft, settings.
import { el, stars, ovrTag, fmtAvg, fmtERA, fmtIP, prettyDate, parseKey, dateKey, MONTHS, DOW, textOn, shade, pick, rand, clamp, shuffle } from './util.js';
import { logoSVG, LOGO_SHAPES, LOGO_ICONS } from './logos.js';
import { POSITIONS, POS_NAMES, ATTRS, ATTR_LABELS, playerName, shortName, makeUserTeam, autoLineup, battingOrder, playerValue, refreshRating, fieldScore, isPitcher, UPGRADES, makeProspect, assignNumbers, tradeValue } from './data.js';
import { newSeason, currentEvent, opponentOf, standings, finishUserGame, rollover, CHAMPION_BONUS, SEASON_GAMES, GOAL_WINS, autoLineupIfBroken, setStarter, newDraft, diamondReward, RELEASE_COUNT, releasePlayers, tradePlayer } from './season.js';
import { simulateGame, simulateGameFor } from './game/sim.js';
import { sound, initAudio } from './audio.js';
import { exportSave, importSave, clearSave, persistent, writeSave } from './save.js';

const GEM = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 3h12l4 6-10 12L2 9z" fill="#4dd8ff"/><path d="M2 9h20M8 3l4 18M16 3l-4 18M6 3l2 6M18 3l-2 6" stroke="#0b6f94" stroke-width="1" fill="none"/></svg>';
const PATTERNS = ['plain', 'pinstripe', 'stripes', 'raglan', 'sash'];
const PRESETS = [
  ['#0e3a7a', '#f2b705'], ['#b8282e', '#f5f5f0'], ['#123d2a', '#d9b54a'], ['#4b1f6f', '#e8e8e8'], ['#e85d1a', '#1b1b1f'],
  ['#0f8a8a', '#fbd34d'], ['#1b1b1f', '#e63946'], ['#7a1f2b', '#9fb4c7'], ['#2a6fdb', '#ff9f1c'], ['#3d3d3d', '#7cfc00'],
];
const KIT_PARTS = [['jersey', 'Jersey'], ['pants', 'Pants'], ['cap', 'Cap'], ['helmet', 'Helmet'], ['socks', 'Socks'], ['trim', 'Trim / Lettering']];

function btn(label, onclick, cls = '', attrs = {}) {
  return el('button', { class: `btn ${cls}`, onclick: (e) => { sound.click(); onclick(e); }, onmouseenter: () => sound.hover(), ...attrs }, label);
}

function teamChip(team, size = 36, withName = true) {
  return el('span', { class: 'team-chip' }, el('span', { class: 'logo', html: logoSVG(team, size) }), withName ? el('span', {}, team.name) : '');
}

// Simple illustrated portrait for player cards.
export function portraitSVG(p, team, size = 72) {
  const cap = team?.uniform?.home?.cap || team?.primary || '#333';
  const capText = textOn(cap);
  const jersey = team?.uniform?.home?.jersey || '#eee';
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}">
    <defs><linearGradient id="bg${p.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(team?.primary || '#335', 0.25)}"/><stop offset="1" stop-color="${shade(team?.primary || '#335', -0.4)}"/></linearGradient></defs>
    <rect width="100" height="100" rx="14" fill="url(#bg${p.id})"/>
    <path d="M14 100 Q18 74 50 72 Q82 74 86 100 Z" fill="${jersey}" stroke="${team?.secondary || '#888'}" stroke-width="2"/>
    <path d="M42 72 L50 82 L58 72" fill="none" stroke="${team?.secondary || '#888'}" stroke-width="3"/>
    <rect x="43" y="58" width="14" height="16" fill="${p.skin}"/>
    <ellipse cx="50" cy="46" rx="19" ry="22" fill="${p.skin}"/>
    <ellipse cx="31" cy="48" rx="3.5" ry="6" fill="${p.skin}"/><ellipse cx="69" cy="48" rx="3.5" ry="6" fill="${p.skin}"/>
    ${p.beard ? `<path d="M32 50 Q34 70 50 70 Q66 70 68 50 Q64 62 50 62 Q36 62 32 50 Z" fill="${p.hair}"/>` : ''}
    <path d="M30 40 Q30 18 50 18 Q70 18 70 40 Q60 33 50 33 Q40 33 30 40 Z" fill="${cap}"/>
    <path d="M30 40 Q50 34 76 42 Q60 44 30 43 Z" fill="${shade(cap, -0.3)}"/>
    <text x="50" y="32" text-anchor="middle" font-size="10" font-family="Impact, Arial Black" fill="${capText}">${team?.abbr?.[0] || ''}</text>
    <ellipse cx="42" cy="49" rx="2.2" ry="2.6" fill="#1a1a1a"/><ellipse cx="58" cy="49" rx="2.2" ry="2.6" fill="#1a1a1a"/>
    <path d="M38 44 L46 43 M54 43 L62 44" stroke="${p.hair}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M44 61 Q50 64 56 61" stroke="#6b3a2a" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M50 50 L48 56 L52 56" stroke="${shade(p.skin, -0.25)}" stroke-width="1.5" fill="none"/>
    <text x="84" y="94" text-anchor="end" font-size="16" font-family="Impact, Arial Black" fill="${team?.secondary || '#fff'}" stroke="#0006" stroke-width="0.6">${p.num}</text>
  </svg>`;
}

function attrBar(label, v) {
  const col = v >= 80 ? '#3dff7a' : v >= 65 ? '#c6f135' : v >= 50 ? '#ffd23f' : v >= 35 ? '#ff9a3d' : '#ff5a5a';
  return el('div', { class: 'attr' }, el('span', { class: 'attr-l' }, label), el('div', { class: 'attr-bar' }, el('i', { style: { width: `${v}%`, background: col } })), el('b', {}, String(v)));
}

export function playerCard(p, team, opts = {}) {
  const isP = isPitcher(p);
  const statLine = isP
    ? `${p.pit.w}-${p.pit.l} · ${fmtERA(p.pit.r, p.pit.outs)} ERA · ${p.pit.k} K · ${fmtIP(p.pit.outs)} IP`
    : `${fmtAvg(p.bat.h, p.bat.ab)} AVG · ${p.bat.hr} HR · ${p.bat.rbi} RBI · ${p.bat.r} R`;
  return el('div', { class: `pcard ${opts.selected ? 'selected' : ''} ${opts.compact ? 'compact' : ''}`, style: { '--tc': team?.primary || '#335' }, onclick: opts.onclick },
    el('div', { class: 'pc-top' },
      el('div', { class: 'pc-portrait', html: portraitSVG(p, team, opts.compact ? 54 : 72) }),
      el('div', { class: 'pc-id' },
        el('div', { class: 'pc-name' }, playerName(p)),
        el('div', { class: 'pc-meta' }, el('span', { class: 'pos-tag' }, p.pos), ` #${p.num} · Age ${p.age} · B/T ${p.bats}/${p.throws}`),
        el('div', { class: 'pc-stars', html: ovrTag(p) }))),
    opts.compact ? '' : el('div', { class: 'pc-attrs' }, ...ATTRS.map((a) => attrBar(ATTR_LABELS[a], p.attrs[a]))),
    el('div', { class: 'pc-stats' }, statLine),
    opts.footer || '');
}

export class UI {
  constructor(app) {
    this.app = app;
    this.root = el('div', { class: 'screens' });
    app.uiRoot.appendChild(this.root);
    this.cameraView = 'orbit';
    this.calMonth = null;
  }

  get season() { return this.app.season; }
  get user() { return this.season?.teams.USER; }

  hideAll() {
    this.root.replaceChildren();
    this.root.classList.add('hidden');
  }

  show(name, params = {}) {
    this.root.classList.remove('hidden');
    this.cameraView = 'orbit';
    if (name !== 'create' && name !== 'myteam') this.app.setShowcase(null);
    if (!this.season && ['myteam', 'roster', 'upgrades', 'calendar', 'standings', 'draft'].includes(name)) {
      return this.show('create', { reason: 'Create your franchise first to unlock this screen.' });
    }
    const screen = this[`screen_${name}`](params);
    this.current = name;
    const wrap = el('div', { class: `screen screen-${name}` }, screen);
    const keepScroll = params.keepScroll && this.current === name;
    const prevScroll = this.root.scrollTop;
    this.root.replaceChildren(wrap);
    this.root.scrollTop = keepScroll ? prevScroll : 0;
    requestAnimationFrame(() => wrap.classList.add('in'));
  }

  header(title, back = 'title') {
    return el('div', { class: 'scr-head' },
      btn('‹ BACK', () => this.show(back), 'ghost back'),
      el('h1', {}, title),
      this.user ? el('div', { class: 'head-right' }, this.diamondChip(), el('div', { class: 'head-team' }, teamChip(this.user, 34), el('span', { class: 'rec' }, this.recordText()))) : el('div'));
  }

  diamondChip() {
    return el('button', { class: 'diamond-chip', title: 'Diamonds — spend them on upgrades', onclick: () => this.show('upgrades') }, el('span', { html: GEM }), el('b', {}, (this.user?.diamonds || 0).toLocaleString()));
  }

  recordText(id = 'USER') {
    const r = this.season?.records[id];
    return r ? `${r.w}-${r.l}` : '';
  }

  modal(content, cls = '') {
    const m = el('div', { class: `modal ${cls}`, onclick: (e) => { if (e.target === m) m.remove(); } }, el('div', { class: 'modal-card' }, el('button', { class: 'modal-x', onclick: () => m.remove(), 'aria-label': 'Close' }, '×'), content));
    this.root.appendChild(m);
    requestAnimationFrame(() => m.classList.add('in'));
    return m;
  }

  toast(text, kind = '') {
    const t = el('div', { class: `toast ${kind}` }, text);
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('in'), 10);
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 400); }, 2600);
  }

  // ================= TITLE =================
  screen_title() {
    const s = this.season;
    const ev = s && currentEvent(s);
    let status = null;
    if (s) {
      const opp = ev ? s.teams[opponentOf(ev)] : null;
      status = el('div', { class: 'title-status' },
        teamChip(this.user, 44),
        el('div', {},
          el('b', {}, `${s.year} Season · ${this.recordText()}`),
          el('small', {}, s.phase === 'complete' ? (s.champion === 'USER' ? 'Diamond Champions!' : 'Season complete') : s.inProgress ? 'Game in progress — resume from the calendar' : ev ? `Next: ${ev.home === 'USER' ? 'vs' : '@'} ${opp.name} · ${prettyDate(ev.date)}${ev.type === 'final' ? ' · CHAMPIONSHIP' : ''}` : '')));
    }
    const menu = el('div', { class: 'title-menu' },
      btn(el('span', {}, 'PLAY BALL', el('small', {}, s ? 'Season calendar' : 'Start a new franchise')), () => this.show(s ? 'calendar' : 'create'), 'menu-btn primary'),
      btn(el('span', {}, 'MY TEAM', el('small', {}, 'Lineup, branding, team stats')), () => this.show('myteam'), 'menu-btn'),
      s ? btn(el('span', {}, 'UNIFORMS', el('small', {}, 'Edit jerseys, caps, colors & logo')), () => this.show('create', { edit: true, back: 'title' }), 'menu-btn') : '',
      btn(el('span', {}, 'ROSTER', el('small', {}, 'Ratings, positions & stats')), () => this.show('roster'), 'menu-btn'),
      s ? btn(el('span', {}, 'TRAINING FACILITY', el('small', {}, 'No-score practice scrimmage · tips & controls')), () => this.show('training'), 'menu-btn') : '',
      btn(el('span', {}, 'UPGRADES', el('small', {}, s ? `Spend diamonds on player upgrades · ${(this.user.diamonds || 0).toLocaleString()} available` : 'Spend diamonds on player upgrades')), () => this.show('upgrades'), 'menu-btn'),
      btn(el('span', {}, 'SETTINGS', el('small', {}, 'Audio, controls, graphics, gameplay')), () => this.show('settings'), 'menu-btn'));
    return el('div', { class: 'title-wrap' },
      el('div', { class: 'brand' },
        el('div', { class: 'brand-mark', html: `<svg viewBox="0 0 100 100" width="76" height="76"><path d="M50 4 L96 50 L50 96 L4 50 Z" fill="#0b1a33" stroke="#ffd23f" stroke-width="4"/><circle cx="50" cy="50" r="20" fill="#fff"/><path d="M38 36 Q46 50 38 64 M62 36 Q54 50 62 64" stroke="#d22" stroke-width="2.6" fill="none" stroke-dasharray="3 2"/></svg>` }),
        el('div', {}, el('h1', { class: 'brand-title' }, 'DIAMOND', el('span', {}, 'LEGENDS')), el('p', { class: 'brand-sub' }, 'Build a franchise. Own the diamond.'))),
      status, menu,
      el('div', { class: 'title-foot' }, persistent() ? 'Progress saves automatically on this device.' : 'Browser storage is unavailable — use Settings › Export Save to keep your progress.'));
  }

  // ================= CREATE / EDIT TEAM =================
  defaultCfg() {
    const [p, s] = pick(PRESETS);
    return {
      name: '', city: '', abbr: '', primary: p, secondary: s, stadium: '',
      logo: { shape: 'shield', icon: 'bats', text: true },
      uniform: {
        pattern: 'pinstripe',
        home: { jersey: '#f5f5f0', pants: '#f5f5f0', cap: p, helmet: p, socks: p, trim: p },
        away: { jersey: p, pants: '#cfcfcf', cap: p, helmet: p, socks: s, trim: s },
      },
    };
  }

  screen_create(params = {}) {
    const editing = params.edit && this.user;
    const cfg = editing ? JSON.parse(JSON.stringify({ name: this.user.name, city: this.user.city, abbr: this.user.abbr, primary: this.user.primary, secondary: this.user.secondary, stadium: this.user.stadium, logo: this.user.logo, uniform: this.user.uniform })) : this.defaultCfg();
    let kitSide = 'home';
    this.cameraView = 'showcase';
    const preview = el('div', { class: 'cr-preview' });
    const kitPanel = el('div', { class: 'kit-panel' });
    const logoPanel = el('div', { class: 'logo-panel' });
    let showcaseTimer = null;

    const previewTeam = () => ({ id: 'PREVIEW', name: cfg.name || 'Your Team', abbr: (cfg.abbr || 'YOU').toUpperCase(), primary: cfg.primary, secondary: cfg.secondary, logo: cfg.logo, uniform: cfg.uniform, stadium: cfg.stadium });
    const refresh = () => {
      const t = previewTeam();
      preview.replaceChildren(
        el('div', { class: 'kit-toggle' },
          btn('HOME KIT', () => { kitSide = 'home'; buildKit(); refresh(); }, kitSide === 'home' ? 'on small' : 'small'),
          btn('AWAY KIT', () => { kitSide = 'away'; buildKit(); refresh(); }, kitSide === 'away' ? 'on small' : 'small')),
        el('div', { class: 'cr-id' },
          el('div', { class: 'cr-logo', html: logoSVG(t, 84) }),
          el('div', {},
            el('div', { class: 'cr-word', style: { color: '#fff', textShadow: `0 3px 0 ${cfg.primary}` } }, (cfg.city ? cfg.city + ' ' : '') + (cfg.name || 'Your Team')),
            el('div', { class: 'cr-stadium' }, cfg.stadium || 'Name your ballpark'))));
      const showP = this.user?.roster?.find((p) => p.pos !== 'SP' && p.pos !== 'RP');
      clearTimeout(showcaseTimer);
      showcaseTimer = setTimeout(() => this.app.setShowcase(t, cfg.uniform[kitSide], { num: showP?.num ?? 27, name: showP?.last || 'LEGEND', skin: showP?.skin || '#c68b5e', hair: showP?.hair || '#1b1209' }), 120);
    };
    const field = (label, input) => el('label', { class: 'field' }, el('span', {}, label), input);
    const text = (key, ph, max) => el('input', { type: 'text', value: cfg[key] || '', placeholder: ph, maxlength: max, oninput: (e) => {
      cfg[key] = e.target.value;
      if (key === 'name' && !abbrTouched) { cfg.abbr = autoAbbr(cfg.name); abbrInput.value = cfg.abbr; }
      if (key === 'name' && !stadiumTouched) { cfg.stadium = cfg.name ? `${cfg.name} Field` : ''; stadInput.value = cfg.stadium; }
      refresh();
    } });
    let abbrTouched = editing, stadiumTouched = editing;
    const nameInput = text('name', 'e.g. Thunderhawks', 16);
    const cityInput = text('city', 'e.g. Bay City (optional)', 16);
    const abbrInput = el('input', { type: 'text', value: cfg.abbr, maxlength: 3, placeholder: 'ABC', class: 'abbr', oninput: (e) => { abbrTouched = true; cfg.abbr = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); e.target.value = cfg.abbr; refresh(); } });
    const stadInput = el('input', { type: 'text', value: cfg.stadium, maxlength: 26, placeholder: 'e.g. Thunder Yard', oninput: (e) => { stadiumTouched = true; cfg.stadium = e.target.value; refresh(); } });
    const color = (get, set) => el('input', { type: 'color', value: get(), oninput: (e) => { set(e.target.value); refresh(); } });

    const buildLogo = () => {
      logoPanel.replaceChildren(
        el('h3', {}, 'Logo Shape'),
        el('div', { class: 'opt-grid' }, ...LOGO_SHAPES.map((sh) => el('button', { class: `opt ${cfg.logo.shape === sh ? 'on' : ''}`, title: sh, onclick: () => { cfg.logo.shape = sh; buildLogo(); refresh(); }, html: logoSVG({ ...previewTeam(), logo: { ...cfg.logo, shape: sh, icon: 'none', text: false } }, 44) }))),
        el('h3', {}, 'Emblem'),
        el('div', { class: 'opt-grid' }, ...LOGO_ICONS.map((ic) => el('button', { class: `opt ${cfg.logo.icon === ic ? 'on' : ''}`, title: ic, onclick: () => { cfg.logo.icon = ic; buildLogo(); refresh(); }, html: logoSVG({ ...previewTeam(), logo: { ...cfg.logo, icon: ic, text: false } }, 44) }))),
        el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: cfg.logo.text !== false, onchange: (e) => { cfg.logo.text = e.target.checked; buildLogo(); refresh(); } }), 'Show abbreviation on logo'));
    };
    const buildKit = () => {
      const kit = cfg.uniform[kitSide];
      kitPanel.replaceChildren(
        el('h3', {}, `${kitSide === 'home' ? 'Home' : 'Away'} Uniform`),
        el('div', { class: 'kit-grid' }, ...KIT_PARTS.map(([k, label]) => field(label, color(() => kit[k], (v) => (kit[k] = v))))),
        field('Jersey pattern', el('select', { onchange: (e) => { cfg.uniform.pattern = e.target.value; refresh(); } }, ...PATTERNS.map((p) => el('option', { value: p, selected: cfg.uniform.pattern === p }, p[0].toUpperCase() + p.slice(1))))),
        btn('Match team colors', () => {
          const p = cfg.primary, s = cfg.secondary;
          Object.assign(cfg.uniform.home, { cap: p, helmet: p, socks: p, trim: p });
          Object.assign(cfg.uniform.away, { jersey: p, cap: p, helmet: p, socks: s, trim: s });
          buildKit(); refresh();
        }, 'small'));
    };
    const swatches = el('div', { class: 'swatches' }, ...PRESETS.map(([p, s]) => el('button', { class: 'swatch', style: { background: `linear-gradient(135deg, ${p} 50%, ${s} 50%)` }, onclick: () => { cfg.primary = p; cfg.secondary = s; primIn.value = p; secIn.value = s; refresh(); buildLogo(); } })));
    const primIn = color(() => cfg.primary, (v) => (cfg.primary = v));
    const secIn = color(() => cfg.secondary, (v) => (cfg.secondary = v));

    const submit = () => {
      if (!cfg.name.trim()) { this.toast('Give your team a name.', 'bad'); nameInput.focus(); return; }
      if (cfg.abbr.length < 2) { this.toast('Abbreviation needs 2-3 letters.', 'bad'); abbrInput.focus(); return; }
      cfg.abbr = cfg.abbr.toUpperCase();
      cfg.name = cfg.name.trim();
      cfg.stadium = cfg.stadium.trim() || `${cfg.name} Field`;
      if (editing) {
        Object.assign(this.user, { name: cfg.name, city: cfg.city, abbr: cfg.abbr, primary: cfg.primary, secondary: cfg.secondary, logo: cfg.logo, uniform: cfg.uniform, stadium: cfg.stadium });
        this.app.save();
        this.app.buildMenuScene();
        this.toast('Uniforms saved!', 'good');
        this.show(params.back || 'myteam');
      } else {
        const team = makeUserTeam(cfg);
        const season = newSeason(team);
        this.app.state = { version: 1, nextId: 0, season };
        this.app.save();
        this.app.syncCodes();
        this.app.buildMenuScene();
        sound.success();
        this.show('myteam', { welcome: true });
      }
    };
    buildLogo(); buildKit(); refresh();
    return el('div', { class: 'create' },
      this.header(editing ? 'UNIFORMS & BRANDING' : 'CREATE YOUR FRANCHISE', editing ? params.back || 'myteam' : 'title'),
      params.reason ? el('div', { class: 'notice' }, params.reason) : '',
      el('div', { class: 'cr-cols' },
        el('div', { class: 'panel cr-form' },
          el('h3', {}, 'Identity'),
          field('Team name', nameInput),
          el('div', { class: 'row2' }, field('City', cityInput), field('Abbreviation', abbrInput)),
          field('Stadium name', stadInput),
          el('h3', {}, 'Team Colors'),
          el('div', { class: 'row2' }, field('Primary', primIn), field('Secondary', secIn)),
          swatches,
          logoPanel),
        el('div', { class: 'cr-center' }, preview),
        el('div', { class: 'panel cr-kit' }, kitPanel,
          el('div', { class: 'cr-actions' },
            editing ? '' : btn('RANDOMIZE', () => { Object.assign(cfg, this.defaultCfg(), { name: cfg.name, abbr: cfg.abbr, city: cfg.city, stadium: cfg.stadium }); cfg.logo = { shape: pick(LOGO_SHAPES), icon: pick(LOGO_ICONS.filter((i) => i !== 'none')), text: true }; primIn.value = cfg.primary; secIn.value = cfg.secondary; buildLogo(); buildKit(); refresh(); }, 'ghost'),
            btn(editing ? 'SAVE UNIFORMS' : 'CREATE FRANCHISE', submit, 'primary big')))));
  }

  // ================= MY TEAM =================
  screen_myteam(params = {}) {
    const team = this.user;
    autoLineupIfBroken(team);
    const tab = params.tab || 'lineup';
    this.lastTab = tab;
    const s = this.season;
    const rec = s.records.USER;
    const body = el('div', { class: 'mt-body' });
    const tabs = el('div', { class: 'tabs' },
      ...[['lineup', 'LINEUP'], ['pitching', 'PITCHING'], ['overview', 'OVERVIEW']].map(([k, l]) => btn(l, () => this.show('myteam', { tab: k }), tab === k ? 'tab on' : 'tab')),
      btn('BRANDING & UNIFORMS', () => this.show('create', { edit: true }), 'tab'),
      btn('ROSTER & RATINGS', () => this.show('roster'), 'tab'),
      btn('EDIT PLAYER NAMES', () => this.nameEditor(team, () => this.show('myteam', { tab })), 'tab'),
      btn('EDIT JERSEY NUMBERS', () => this.nameEditor(team, () => this.show('myteam', { tab }), 'numbers'), 'tab'));
    if (tab === 'overview') body.appendChild(this.teamOverview(team));
    else if (tab === 'pitching') body.appendChild(this.pitchingEditor(team));
    else body.appendChild(this.lineupEditor(team));
    return el('div', { class: 'myteam' },
      this.header('MY TEAM'),
      params.welcome ? el('div', { class: 'notice good' }, `Welcome to the ${team.name}! Your scouts assembled a roster. Set your lineup, then head to PLAY BALL to start the season.`) : '',
      el('div', { class: 'mt-hero', style: { '--tc': team.primary, '--ts': team.secondary } },
        el('div', { class: 'logo', html: logoSVG(team, 96) }),
        el('div', {}, el('h2', {}, `${team.city ? team.city + ' ' : ''}${team.name}`), el('div', { class: 'mt-sub' }, `${team.stadium} · ${s.year} · ${rec.w}-${rec.l}${rec.streak ? ' · ' + rec.streak : ''}`)),
        el('div', { class: 'mt-actions' }, btn('PLAY BALL ›', () => this.show('calendar'), 'primary'))),
      tabs, body);
  }

  teamOverview(team) {
    const s = this.season;
    const rec = s.records.USER;
    const ids = Object.values(team.lineup.positions);
    const starters = ids.map((id) => team.roster.find((p) => p.id === id));
    const avg = (arr, f) => Math.round(arr.reduce((a, p) => a + f(p), 0) / arr.length);
    const hitters = starters.filter((p) => p.id !== team.lineup.positions.SP);
    const tb = team.roster.reduce((a, p) => { for (const k in p.bat) a[k] = (a[k] || 0) + p.bat[k]; return a; }, {});
    const tp = team.roster.reduce((a, p) => { for (const k in p.pit) a[k] = (a[k] || 0) + p.pit[k]; return a; }, {});
    const card = (label, value, sub) => el('div', { class: 'stat-tile' }, el('small', {}, label), el('b', {}, value), sub ? el('span', {}, sub) : '');
    const sp = team.roster.find((p) => p.id === team.lineup.positions.SP);
    return el('div', { class: 'overview' },
      el('div', { class: 'tiles' },
        card('RECORD', `${rec.w}-${rec.l}`, rec.streak ? `Streak ${rec.streak}` : 'No games yet'),
        card('HOME', `${rec.hw}-${rec.hl}`, 'Home record'),
        card('AWAY', `${rec.aw}-${rec.al}`, 'Road record'),
        card('RUNS', `${rec.rs}`, `${rec.ra} allowed · ${rec.rs - rec.ra >= 0 ? '+' : ''}${rec.rs - rec.ra}`),
        card('TEAM AVG', fmtAvg(tb.h || 0, tb.ab || 0), `${tb.hr || 0} HR · ${tb.rbi || 0} RBI`),
        card('TEAM ERA', fmtERA(tp.r || 0, tp.outs || 0), `${tp.k || 0} K · ${tp.bb || 0} BB`),
        card('GOAL', `${rec.w}/${GOAL_WINS} W`, 'Win 14 & finish top 2')),
      el('div', { class: 'rating-row' },
        attrBar('HITTING', avg(hitters, (p) => p.attrs.contact * 0.6 + p.attrs.power * 0.4)),
        attrBar('SPEED', avg(hitters, (p) => p.attrs.speed)),
        attrBar('DEFENSE', avg(starters, (p) => p.attrs.fielding * 0.6 + p.attrs.arm * 0.4)),
        attrBar('PITCHING', sp ? sp.attrs.pitching : 0)),
      el('h3', {}, 'Team Leaders'),
      el('div', { class: 'leaders' }, ...this.leaders(team).map(([label, p, val]) => p ? el('div', { class: 'leader' }, el('div', { html: portraitSVG(p, team, 46) }), el('div', {}, el('small', {}, label), el('b', {}, shortName(p)), el('span', {}, val))) : '')));
  }

  leaders(team) {
    const best = (f, filt = () => true) => team.roster.filter(filt).sort((a, b) => f(b) - f(a))[0];
    const avgP = best((p) => (p.bat.ab >= 5 ? p.bat.h / p.bat.ab : -1), (p) => !isPitcher(p));
    const hr = best((p) => p.bat.hr);
    const rbi = best((p) => p.bat.rbi);
    const k = best((p) => p.pit.k, isPitcher);
    return [
      ['AVG', avgP, avgP && avgP.bat.ab ? fmtAvg(avgP.bat.h, avgP.bat.ab) : '—'],
      ['HOME RUNS', hr, hr ? `${hr.bat.hr}` : '0'],
      ['RBI', rbi, rbi ? `${rbi.bat.rbi}` : '0'],
      ['STRIKEOUTS', k, k ? `${k.pit.k}` : '0'],
    ];
  }

  lineupEditor(team) {
    const lu = team.lineup;
    const byId = (id) => team.roster.find((p) => p.id === id);
    const posOf = (id) => (id === lu.dh ? 'DH' : Object.keys(lu.positions).find((k) => lu.positions[k] === id));
    const wrap = el('div', { class: 'lineup' });
    const rerender = () => { this.app.save(); wrap.replaceWith(this.lineupEditor(team)); };
    const starterIds = new Set([...lu.order, ...Object.values(lu.positions)]);
    const bench = team.roster.filter((p) => !starterIds.has(p.id));

    const setPlayerAt = (slot, newId) => {
      const oldId = lu.order[slot];
      if (newId === oldId) return;
      const otherSlot = lu.order.indexOf(newId);
      const oldPos = posOf(oldId);
      if (otherSlot >= 0) {
        // Swap batting slots only.
        lu.order[otherSlot] = oldId;
        lu.order[slot] = newId;
      } else if (oldId === lu.dh) {
        // New designated hitter (bats in the DH's spot, doesn't field).
        lu.order[slot] = newId;
        lu.dh = newId;
      } else {
        // Bench player replaces starter in the same position and slot.
        lu.order[slot] = newId;
        lu.positions[oldPos] = newId;
      }
      rerender();
    };
    // Bench player becomes the DH, swapping with the current one.
    const makeDH = (q) => {
      const slot = lu.order.indexOf(lu.dh);
      if (slot < 0) return;
      const old = byId(lu.dh);
      setPlayerAt(slot, q.id);
      this.toast(`${playerName(q)} is your DH${old ? ` (${old.last} to the bench)` : ''}.`, 'good');
    };
    const setPos = (id, pos) => {
      const cur = posOf(id);
      if (cur === pos) return;
      const other = lu.positions[pos];
      lu.positions[pos] = id;
      lu.positions[cur] = other;
      rerender();
    };
    // Pick a bench player to replace the starter in batting slot `slot`.
    const subModal = (slot) => {
      const out = byId(lu.order[slot]);
      const m = this.modal(el('div', { class: 'sub-modal' },
        el('h2', {}, `Sub in for ${playerName(out)}`),
        el('p', { class: 'muted' }, `The bench player ${posOf(out.id) === 'DH' ? 'becomes the DH' : `takes over at ${posOf(out.id)}`} and bats ${ordinalNum(slot + 1)}. ${playerName(out)} moves to the bench.`),
        el('div', { class: 'sub-list' }, ...bench.map((q) => el('button', { class: 'sub-pick', onclick: () => { m.remove(); setPlayerAt(slot, q.id); this.toast(`${playerName(q)} is in the lineup.`, 'good'); } },
          el('span', { html: portraitSVG(q, team, 40) }),
          el('span', { class: 'sp-name' }, playerName(q), el('small', {}, isPitcher(q) ? `PIT ${q.attrs.pitching} · ARM ${q.attrs.arm}` : `HIT ${q.attrs.contact} · POW ${q.attrs.power} · FLD ${q.attrs.fielding}`)),
          el('span', { class: 'pos-tag' }, q.pos), el('span', { html: ovrTag(q) }))))));
    };
    // Pick which starter a bench player replaces.
    const replaceModal = (q) => {
      const m = this.modal(el('div', { class: 'sub-modal' },
        el('h2', {}, `Put ${playerName(q)} in the lineup`),
        el('p', { class: 'muted' }, `Choose who ${q.first} replaces. ${q.first} takes that player's position and batting spot.`),
        el('div', { class: 'sub-list' }, ...lu.order.map((id, slot) => {
          const s0 = byId(id);
          const pos = posOf(id);
          return el('button', { class: `sub-pick ${pos === q.pos ? 'match' : ''}`, onclick: () => { m.remove(); setPlayerAt(slot, q.id); this.toast(`${playerName(q)} replaces ${playerName(s0)}.`, 'good'); } },
            el('span', { class: 'lu-slot' }, String(slot + 1)),
            el('span', { class: 'sp-name' }, playerName(s0), el('small', {}, pos === 'DH' ? 'Designated hitter' : pos === q.pos ? 'Same position' : `Plays ${pos}`)),
            el('span', { class: 'pos-tag' }, pos), el('span', { html: ovrTag(s0) }));
        }))));
    };
    const move = (i, d) => {
      const j = i + d;
      if (j < 0 || j > 8) return;
      [lu.order[i], lu.order[j]] = [lu.order[j], lu.order[i]];
      rerender();
    };
    const rows = lu.order.map((id, i) => {
      const p = byId(id);
      const pos = posOf(id);
      const isDH = pos === 'DH';
      const off = !isDH && p.pos !== pos;
      const isP = pos === 'SP';
      return el('div', { class: `lu-row ${off ? 'offpos' : ''}` },
        el('span', { class: 'lu-slot' }, String(i + 1)),
        el('div', { class: 'lu-move' }, el('button', { onclick: () => move(i, -1), disabled: i === 0, 'aria-label': 'Move up' }, '▲'), el('button', { onclick: () => move(i, 1), disabled: i === 8, 'aria-label': 'Move down' }, '▼')),
        el('div', { class: 'lu-portrait', html: portraitSVG(p, team, 40) }),
        el('select', { class: 'lu-player', onchange: (e) => setPlayerAt(i, Number(e.target.value)) },
          el('option', { value: p.id, selected: true }, `${playerName(p)} (${p.pos})`),
          el('optgroup', { label: 'Swap batting slot' }, ...lu.order.filter((x) => x !== id).map((x) => { const q = byId(x); return el('option', { value: x }, `${playerName(q)} (${q.pos})`); })),
          bench.length ? el('optgroup', { label: 'Bench — sub in' }, ...bench.map((q) => el('option', { value: q.id }, `${playerName(q)} (${q.pos}) ${q.ovr} OVR`))) : ''),
        isDH ? el('span', { class: 'lu-pos lu-dh', title: 'Designated hitter: bats for the pitcher, doesn’t play the field' }, 'DH')
          : el('select', { class: 'lu-pos', 'aria-label': 'Position', onchange: (e) => setPos(id, e.target.value) }, ...POSITIONS.filter((k) => k !== 'SP' || isP || lu.dh == null).map((k) => el('option', { value: k, selected: k === pos }, k))),
        bench.length ? btn('SUB', () => subModal(i), 'small lu-sub', { title: 'Swap in a bench player' }) : el('span'),
        el('span', { class: 'lu-stars', html: ovrTag(p) }),
        el('span', { class: 'lu-stat' }, isP ? `PIT ${p.attrs.pitching}` : `${fmtAvg(p.bat.h, p.bat.ab)} · ${p.bat.hr} HR`),
        off ? el('span', { class: 'warn', title: 'Playing out of position: fielding suffers' }, 'OUT OF POS') : '');
    });
    wrap.append(
      el('div', { class: 'lu-head' },
        el('div', {}, el('h3', {}, 'Batting Order & Positions'), el('p', { class: 'muted' }, 'Use the arrows to change the batting order. Press SUB to bring in a bench player, or PUT IN LINEUP on a bench card. Change a position with its menu; the two players swap positions.')),
        el('div', { class: 'lu-actions' }, btn('AUTO LINEUP', () => { autoLineup(team); rerender(); this.toast('Optimal lineup set.', 'good'); }, 'small'))),
      el('div', { class: 'lu-list' }, ...rows),
      el('h3', {}, `Bench (${bench.length})`),
      el('div', { class: 'bench' }, ...bench.map((p) => playerCard(p, team, { compact: true, onclick: () => this.playerModal(p, team),
        footer: el('div', { class: 'bench-btns' },
          btn('PUT IN LINEUP', (e) => { e.stopPropagation(); replaceModal(p); }, 'small primary bench-in'),
          lu.dh != null && !isPitcher(p) ? btn('MAKE DH', (e) => { e.stopPropagation(); makeDH(p); }, 'small bench-dh', { title: 'Bat this player instead of the pitcher; swaps with your current DH' }) : '') }))),
      lu.dh != null ? el('p', { class: 'muted' }, `Today's starting pitcher: ${byId(lu.positions.SP) ? playerName(byId(lu.positions.SP)) : '—'}. He doesn't bat; your DH (${byId(lu.dh) ? playerName(byId(lu.dh)) : '—'}) hits for him. DH isn't a fielding position.`) : '',
      el('p', { class: 'muted' }, 'Your starting pitcher comes from your 5-man rotation (see the PITCHING tab) and rotates after every game. Lineup changes apply from your next game.'));
    return wrap;
  }

  playerModal(p, team) {
    const m = this.modal(el('div', { class: 'pm' }, playerCard(p, team), this.playerStatTable(p),
      team.user ? el('div', { class: 'pm-actions' },
        btn('EDIT NAMES & NUMBERS', () => { m.remove(); this.nameEditor(team, () => this.show(this.current, { keepScroll: true })); }, 'small'),
        this.tradeButton(p, () => m.remove())) : ''));
  }

  // Trade a player away for diamonds (two taps to confirm).
  tradeButton(p, done) {
    const value = tradeValue(p);
    if (this.season.inProgress) return el('p', { class: 'muted trade-note' }, 'Finish your game in progress to make trades.');
    const b = el('button', { class: 'btn small trade-btn', onclick: () => {
      if (!b.dataset.armed) {
        b.dataset.armed = '1';
        b.replaceChildren(`TAP AGAIN: TRADE ${p.last.toUpperCase()} FOR ${value}`, el('span', { html: GEM }));
        sound.click();
        return;
      }
      const res = tradePlayer(this.season, p.id);
      if (!res) { sound.error(); return; }
      this.app.syncCodes();
      this.app.save();
      sound.success();
      done?.();
      const call = res.callups.length ? ` Called up ${res.callups.map((q) => `${playerName(q)} (${q.pos})`).join(', ')} to fill the roster.` : '';
      this.toast(`Traded ${playerName(p)} to the ${res.to.name} for ${res.value} diamonds!${call}`, 'good');
      this.show(this.current, { keepScroll: true, tab: this.lastTab });
    } }, `TRADE FOR ${value}`, el('span', { html: GEM }));
    return b;
  }

  // Rename players and change jersey numbers for your own team.
  nameEditor(team, onSave, mode = 'names') {
    const numbersOnly = mode === 'numbers';
    const players = team.roster.slice().sort((a, b) => POSITIONS.indexOf(a.pos) - POSITIONS.indexOf(b.pos) || a.last.localeCompare(b.last));
    const err = el('div', { class: 'ne-err', role: 'alert' });
    const rows = players.map((p) => {
      const first = el('input', { type: 'text', id: `ne-first-${p.id}`, value: p.first, maxlength: 14, 'aria-label': `First name for #${p.num}` });
      const last = el('input', { type: 'text', id: `ne-last-${p.id}`, value: p.last, maxlength: 16, 'aria-label': `Last name for #${p.num}` });
      const num = el('input', { type: 'number', id: `ne-num-${p.id}`, value: p.num, min: 0, max: 99, 'aria-label': 'Jersey number' });
      if (numbersOnly) { first.readOnly = true; last.readOnly = true; first.tabIndex = -1; last.tabIndex = -1; }
      return { p, first, last, num, row: el('div', { class: `ne-row ${numbersOnly ? 'numbers' : ''}` }, el('span', { html: portraitSVG(p, team, 34) }), el('span', { class: 'pos-tag' }, p.pos), first, last, el('span', { class: 'ne-hash' }, '#'), num) };
    });
    const save = () => {
      const nums = new Map();
      for (const r of rows) {
        const f = r.first.value.trim(), l = r.last.value.trim(), n = Number(r.num.value);
        if (!f || !l) { err.textContent = 'Every player needs a first and last name.'; (f ? r.last : r.first).focus(); return; }
        if (!Number.isInteger(n) || n < 0 || n > 99) { err.textContent = 'Jersey numbers must be whole numbers from 0 to 99.'; r.num.focus(); return; }
        if (nums.has(n)) { err.textContent = `Two players are wearing #${n}. Give each player a different number.`; r.num.focus(); return; }
        nums.set(n, r);
      }
      for (const r of rows) {
        r.p.first = r.first.value.trim();
        r.p.last = r.last.value.trim();
        r.p.num = Number(r.num.value);
      }
      this.app.save();
      this.app.buildMenuScene();
      m.remove();
      sound.success();
      this.toast(numbersOnly ? 'Jersey numbers saved!' : 'Player names saved!', 'good');
      onSave?.();
    };
    const m = this.modal(el('div', { class: 'name-editor' },
      el('h2', {}, numbersOnly ? 'Edit Jersey Numbers' : 'Edit Player Names'),
      el('p', { class: 'muted' }, numbersOnly ? 'Pick a number from 0 to 99 for each player. Each player needs a different number. New numbers show on jerseys starting next game.' : 'Change names and jersey numbers. Updates show on jerseys, the scoreboard, and every screen.'),
      el('div', { class: 'ne-list' }, ...rows.map((r) => r.row)),
      err,
      el('div', { class: 'mu-actions' }, btn(numbersOnly ? 'SAVE NUMBERS' : 'SAVE NAMES', save, 'primary'), btn('CANCEL', () => m.remove(), 'ghost'))), 'wide');
  }

  playerStatTable(p) {
    const b = p.bat, q = p.pit;
    const tbl = (heads, vals) => el('table', { class: 'mini' }, el('tr', {}, ...heads.map((h) => el('th', {}, h))), el('tr', {}, ...vals.map((v) => el('td', {}, String(v)))));
    return el('div', { class: 'pm-stats' },
      el('h4', {}, 'Batting'), tbl(['G', 'AB', 'H', '2B', '3B', 'HR', 'RBI', 'R', 'BB', 'K', 'AVG'], [b.g, b.ab, b.h, b.d, b.t, b.hr, b.rbi, b.r, b.bb, b.k, fmtAvg(b.h, b.ab)]),
      isPitcher(p) || q.g ? el('div', {}, el('h4', {}, 'Pitching'), tbl(['G', 'W', 'L', 'IP', 'H', 'R', 'BB', 'K', 'HR', 'ERA'], [q.g, q.w, q.l, fmtIP(q.outs), q.h, q.r, q.bb, q.k, q.hr, fmtERA(q.r, q.outs)])) : '');
  }

  // ================= ROSTER =================
  screen_roster(params = {}) {
    const s = this.season;
    const teamId = params.team || 'USER';
    const team = s.teams[teamId];
    let sortKey = params.sort || 'pos';
    const posIdx = (p) => (p.pos === 'RP' ? 9 : POSITIONS.indexOf(p.pos));
    const sorters = {
      pos: (a, b) => posIdx(a) - posIdx(b) || b.ovr - a.ovr,
      ovr: (a, b) => b.ovr - a.ovr,
      name: (a, b) => a.last.localeCompare(b.last),
      ...Object.fromEntries(ATTRS.map((k) => [k, (a, b) => b.attrs[k] - a.attrs[k]])),
      avg: (a, b) => (b.bat.ab ? b.bat.h / b.bat.ab : 0) - (a.bat.ab ? a.bat.h / a.bat.ab : 0),
      hr: (a, b) => b.bat.hr - a.bat.hr,
      rbi: (a, b) => b.bat.rbi - a.bat.rbi,
    };
    const players = team.roster.slice().sort(sorters[sortKey] || sorters.pos);
    const starters = new Set(team.lineup.order);
    const th = (label, key) => el('th', { class: sortKey === key ? 'sorted' : '', onclick: () => this.show('roster', { team: teamId, sort: key, keepScroll: true }) }, label);
    const table = el('table', { class: 'roster-table' },
      el('thead', {}, el('tr', {}, th('#', 'pos'), th('PLAYER', 'name'), th('POS', 'pos'), th('OVR', 'ovr'), ...ATTRS.map((a) => th(ATTR_LABELS[a], a)), th('AVG', 'avg'), th('HR', 'hr'), th('RBI', 'rbi'), el('th', {}, 'ERA'), el('th', {}, 'K'), team.user ? el('th', { title: 'Diamonds you get for trading him away' }, 'TRADE') : '')),
      el('tbody', {}, ...players.map((p) => el('tr', { onclick: () => this.playerModal(p, team), class: starters.has(p.id) ? 'starter' : '' },
        el('td', {}, String(p.num)),
        el('td', { class: 'pname' }, el('span', { html: portraitSVG(p, team, 30) }), el('span', {}, playerName(p), starters.has(p.id) ? '' : el('small', { class: 'bench-tag' }, 'BENCH'))),
        el('td', {}, el('span', { class: 'pos-tag' }, p.pos)),
        el('td', { html: ovrTag(p) }),
        ...ATTRS.map((a) => el('td', { class: `attr-c ${p.attrs[a] >= 80 ? 'hi' : p.attrs[a] < 45 ? 'lo' : ''}` }, String(p.attrs[a]))),
        el('td', {}, fmtAvg(p.bat.h, p.bat.ab)), el('td', {}, String(p.bat.hr)), el('td', {}, String(p.bat.rbi)),
        el('td', {}, isPitcher(p) ? fmtERA(p.pit.r, p.pit.outs) : '—'), el('td', {}, isPitcher(p) ? String(p.pit.k) : '—'),
        team.user ? el('td', { class: 'trade-val' }, el('span', { html: GEM }), String(tradeValue(p))) : ''))));
    const teamSel = el('select', { class: 'team-select', onchange: (e) => this.show('roster', { team: e.target.value, sort: sortKey }) },
      ...Object.values(s.teams).map((t) => el('option', { value: t.id, selected: t.id === teamId }, `${t.user ? '★ ' : ''}${t.name} (${this.recordText(t.id)})`)));
    return el('div', { class: 'roster' },
      this.header('ROSTER'),
      el('div', { class: 'roster-head', style: { '--tc': team.primary } },
        el('div', { class: 'logo', html: logoSVG(team, 64) }),
        el('div', {}, el('h2', {}, `${team.city ? team.city + ' ' : ''}${team.name}`), el('p', { class: 'muted' }, team.identity || '')),
        el('div', { class: 'grow' }),
        el('label', { class: 'field inline' }, el('span', {}, 'View team'), teamSel),
        team.user ? btn('EDIT NAMES', () => this.nameEditor(team, () => this.show('roster', { team: teamId, sort: sortKey, keepScroll: true })), 'small') : '',
        team.user ? btn('EDIT NUMBERS', () => this.nameEditor(team, () => this.show('roster', { team: teamId, sort: sortKey, keepScroll: true }), 'numbers'), 'small') : '',
        team.user ? btn('EDIT LINEUP', () => this.show('myteam'), 'small') : ''),
      el('div', { class: 'table-wrap' }, table),
      el('p', { class: 'muted' }, team.user ? 'Click a column to sort; click a player for his full card, where you can TRADE him away for diamonds (0-69 OVR: 80 · 70-79: 110 · 80-89: 200 · 90+: 400).' : 'Click a column to sort; click a player for their full card.'));
  }

  // ================= CALENDAR =================
  screen_calendar(params = {}) {
    const s = this.season;
    const sched = s.schedule;
    const cur = currentEvent(s);
    const byDate = Object.fromEntries(sched.map((e, i) => [e.date, { ...e, idx: i }]));
    const first = parseKey(sched[0].date);
    const last = parseKey(sched[sched.length - 1].date);
    if (!this.calMonth) {
      const d = cur ? parseKey(cur.date) : last;
      this.calMonth = { y: d.getFullYear(), m: d.getMonth() };
    }
    const { y, m } = this.calMonth;
    const monthStart = new Date(y, m, 1);
    const grid = el('div', { class: 'cal-grid' }, ...DOW.map((d) => el('div', { class: 'cal-dow' }, d)));
    for (let i = 0; i < monthStart.getDay(); i++) grid.appendChild(el('div', { class: 'cal-cell empty' }));
    const daysIn = new Date(y, m + 1, 0).getDate();
    for (let d = 1; d <= daysIn; d++) {
      const key = dateKey(new Date(y, m, d));
      const ev = byDate[key];
      const cell = el('div', { class: 'cal-cell' }, el('span', { class: 'cal-day' }, String(d)));
      if (ev) {
        const isCur = cur && ev.idx === s.index;
        cell.classList.add('has', ev.type);
        if (isCur) cell.classList.add('current');
        if (ev.idx < s.index) cell.classList.add('past');
        {
          const opp = s.teams[ev.home === 'USER' ? ev.away : ev.home];
          cell.style.setProperty('--oc', opp.primary);
          cell.append(el('div', { class: 'cal-opp', html: logoSVG(opp, 34) }), el('div', { class: 'cal-lbl' }, `${ev.home === 'USER' ? 'vs' : '@'} ${opp.abbr}`));
          if (ev.result) {
            const us = ev.home === 'USER' ? ev.result.homeScore : ev.result.awayScore;
            const them = ev.home === 'USER' ? ev.result.awayScore : ev.result.homeScore;
            cell.append(el('div', { class: `cal-res ${us > them ? 'w' : 'l'}` }, `${us > them ? 'W' : 'L'} ${us}-${them}`));
          } else if (isCur && s.inProgress) cell.append(el('div', { class: 'cal-res live' }, 'IN PROGRESS'));
          if (ev.type === 'final') cell.append(el('div', { class: 'cal-final' }, 'CHAMPIONSHIP'));
        }
        cell.addEventListener('click', () => { sound.click(); this.eventModal(ev.idx); });
      }
      grid.appendChild(cell);
    }
    const canPrev = new Date(y, m, 1) > new Date(first.getFullYear(), first.getMonth(), 1);
    const canNext = new Date(y, m + 1, 1) <= new Date(last.getFullYear(), last.getMonth(), 1);
    const nav = el('div', { class: 'cal-nav' },
      btn('‹', () => { this.calMonth = { y: m === 0 ? y - 1 : y, m: (m + 11) % 12 }; this.show('calendar'); }, 'ghost', { disabled: !canPrev }),
      el('h2', {}, `${MONTHS[m]} ${y}`),
      btn('›', () => { this.calMonth = { y: m === 11 ? y + 1 : y, m: (m + 1) % 12 }; this.show('calendar'); }, 'ghost', { disabled: !canNext }));
    const rec = s.records.USER;
    const played = rec.w + rec.l;
    const side = el('div', { class: 'cal-side' },
      this.nextEventCard(),
      el('div', { class: 'panel goal' },
        el('h3', {}, 'Season Goal'),
        el('p', {}, `Win ${GOAL_WINS}+ games and finish in the top 2 to reach the Diamond Championship.`),
        el('div', { class: 'goal-bar' }, el('i', { style: { width: `${Math.min(100, (rec.w / GOAL_WINS) * 100)}%` } })),
        el('div', { class: 'goal-meta' }, `${rec.w} / ${GOAL_WINS} wins · ${played}/${SEASON_GAMES} games played · ${rec.streak || '—'}`)),
      this.miniStandings(),
      el('div', { class: 'side-btns' }, btn('FULL STANDINGS', () => this.show('standings'), 'small'), btn('MY TEAM', () => this.show('myteam'), 'small'), btn('UNIFORMS', () => this.show('create', { edit: true, back: 'calendar' }), 'small')));
    const view = el('div', { class: 'calendar' },
      this.header(`${s.year} SEASON`),
      el('div', { class: 'cal-cols' }, el('div', { class: 'panel cal-main' }, nav, grid,
        el('div', { class: 'cal-legend' }, el('span', { class: 'lg cur' }, 'Next event'), el('span', { class: 'lg w' }, 'Win'), el('span', { class: 'lg l' }, 'Loss'))), side));
    if (params.summaryFor) setTimeout(() => this.summaryModal(params.summaryFor), 50);
    return view;
  }

  startNextSeason() {
    this.app.state.season = rollover(this.season);
    this.app.state.draft = null;
    this.calMonth = null;
    this.app.syncCodes();
    this.app.save();
    this.app.buildMenuScene();
  }

  nextEventCard() {
    const s = this.season;
    const ev = currentEvent(s);
    if (s.phase === 'complete') {
      const champ = s.teams[s.champion];
      return el('div', { class: 'panel next-card done' },
        el('h3', {}, 'Season Complete'),
        el('div', { class: 'champ', html: logoSVG(champ, 80) }),
        el('p', {}, s.champion === 'USER' ? `Your ${champ.name} are the ${s.year} Diamond Champions!` : `${champ.name} won the ${s.year} Diamond Championship.${s.finalists && !s.finalists.includes('USER') ? ' Your team missed the final.' : ''}`),
        s.finalResult ? el('p', { class: 'muted' }, `Final: ${s.teams[s.finalResult.away].abbr} ${s.finalResult.as} @ ${s.teams[s.finalResult.home].abbr} ${s.finalResult.hs}`) : '',
        s.champion === 'USER'
          ? el('div', { class: 'gem-earned' }, el('span', { html: GEM }), `Champion bonus: you start ${s.year + 1} with ${CHAMPION_BONUS.toLocaleString()} diamonds`)
          : el('p', { class: 'muted' }, `Diamonds reset to 0 for ${s.year + 1}. Your players keep their overalls.`),
        s.champion === 'USER'
          ? btn('START DRAFT FOR NEXT SEASON', () => { if (!this.app.state.draft) this.app.state.draft = newDraft(); this.app.save(); this.show('draft'); }, 'primary')
          : btn(`START ${s.year + 1} SEASON`, () => this.startNextSeason(), 'primary'));
    }
    if (!ev) return el('div');
    const opp = s.teams[opponentOf(ev)];
    return el('div', { class: 'panel next-card', style: { '--oc': opp.primary } },
      el('h3', {}, ev.type === 'final' ? 'DIAMOND CHAMPIONSHIP' : 'Next Game'), el('div', { class: 'nc-date' }, prettyDate(ev.date)),
      el('div', { class: 'nc-match' }, el('span', { html: logoSVG(s.teams[ev.away], 56) }), el('b', {}, '@'), el('span', { html: logoSVG(s.teams[ev.home], 56) })),
      el('p', {}, `${s.teams[ev.away].name} at ${s.teams[ev.home].name}`),
      btn(s.inProgress ? 'RESUME GAME' : 'VIEW MATCHUP', () => this.eventModal(s.index), 'primary'),
      // Quick sim right from the calendar (not for games in progress or the championship).
      s.inProgress || ev.type === 'final' ? '' : btn('QUICK SIM', () => { this.calMonth = null; this.quickSim(ev); }, 'ghost nc-sim'),
      s.inProgress || ev.type === 'final' ? '' : btn('SIM WEEK', () => this.simWeek(), 'ghost nc-sim', { title: 'Simulate every game in the next 7 days' }),
      ev.type === 'final' ? el('p', { class: 'muted' }, 'The championship has to be played.') : '');
  }

  miniStandings() {
    const rows = standings(this.season).slice(0, 9);
    return el('div', { class: 'panel mini-stand' }, el('h3', {}, 'Standings'),
      el('table', { class: 'mini' }, el('tr', {}, el('th', {}, ''), el('th', {}, 'TEAM'), el('th', {}, 'W'), el('th', {}, 'L'), el('th', {}, 'GB')),
        ...rows.map((r, i) => el('tr', { class: r.id === 'USER' ? 'me' : '' }, el('td', {}, String(i + 1)), el('td', { class: 'tn' }, el('span', { html: logoSVG(r.team, 20, { text: false }) }), r.team.abbr), el('td', {}, String(r.w)), el('td', {}, String(r.l)), el('td', {}, r.gb ? r.gb.toFixed(1) : '—')))));
  }

  eventModal(idx) {
    const s = this.season;
    const ev = s.schedule[idx];
    const isCur = idx === s.index && s.phase !== 'complete';
    if (ev.result) return this.summaryModal(ev);
    const home = s.teams[ev.home], away = s.teams[ev.away];
    const side = (t, label) => el('div', { class: 'mu-team', style: { '--tc': t.primary } },
      el('div', { class: 'logo', html: logoSVG(t, 110) }),
      el('h3', {}, t.name), el('div', { class: 'mu-rec' }, `${this.recordText(t.id)} · ${label}`),
      el('div', { class: 'mu-id' }, t.identity || ''),
      this.teamRatingsMini(t));
    const content = el('div', { class: 'matchup-screen' },
      el('div', { class: 'mu-date' }, `${prettyDate(ev.date)}${ev.type === 'final' ? ' · DIAMOND CHAMPIONSHIP' : ''}`),
      el('div', { class: 'mu-teams' }, side(away, 'Away'), el('div', { class: 'mu-vs' }, 'VS'), side(home, 'Home')),
      el('div', { class: 'mu-stadium' }, `${home.stadium}`),
      isCur
        ? el('div', { class: 'mu-actions' },
            btn(s.inProgress ? 'RESUME GAME' : 'PLAY BALL', () => { initAudio(); this.app.startMatch(ev); }, 'primary big'),
            s.inProgress || ev.type === 'final' ? '' : btn('QUICK SIM', () => this.quickSim(ev), 'ghost', { title: 'Simulate this game using team ratings' }),
            s.inProgress || ev.type === 'final' ? '' : btn('SIM WEEK', () => this.simWeek(), 'ghost', { title: 'Simulate every game in the next 7 days' }),
            ev.type === 'final' ? el('p', { class: 'muted' }, 'The Diamond Championship has to be played. It can’t be simulated.') : '')
        : el('p', { class: 'muted' }, idx > s.index ? 'Play your earlier games first to reach this date.' : ''));
    this.modal(content, 'wide');
  }

  teamRatingsMini(t) {
    const ids = Object.values(t.lineup.positions);
    const ps = ids.map((id) => t.roster.find((p) => p.id === id));
    const sp = t.roster.find((p) => p.id === t.lineup.positions.SP);
    const hit = Math.round(ps.filter((p) => p !== sp).reduce((a, p) => a + p.attrs.contact * 0.6 + p.attrs.power * 0.4, 0) / 8);
    const def = Math.round(ps.reduce((a, p) => a + p.attrs.fielding * 0.6 + p.attrs.arm * 0.4, 0) / 9);
    return el('div', { class: 'mu-ratings' }, attrBar('HIT', hit), attrBar('DEF', def), attrBar('SP', sp.attrs.pitching), el('div', { class: 'mu-sp' }, `Starter: ${shortName(sp)} · ${sp.ovr} OVR`));
  }

  // Simulate one user game and record it (no screen change).
  simOne(ev) {
    const s = this.season;
    // Normal sims are a coin flip for your team; code 0308 makes it 90%.
    const r = simulateGameFor(s.teams[ev.home], s.teams[ev.away], ev.home === 'USER', this.app.settings.codes?.['0308'] ? 0.9 : 0.5);
    const result = { homeScore: r.homeScore, awayScore: r.awayScore, homeHits: r.homeHits, awayHits: r.awayHits, line: r.line, box: r.box, innings: r.line.away.length, simmed: true };
    result.summary = this.buildSummary(result, ev);
    finishUserGame(s, result);
  }

  quickSim(ev) {
    this.simOne(ev);
    this.app.save();
    this.show('calendar', { summaryFor: ev });
  }

  // Sim every regular-season game in the next 7 days (stops before the championship).
  simWeek() {
    const s = this.season;
    const start = currentEvent(s);
    if (!start || s.inProgress || start.type === 'final') return;
    const end = parseKey(start.date);
    end.setDate(end.getDate() + 7);
    const games = [];
    for (let ev = currentEvent(s); ev && ev.type === 'game' && !s.inProgress && parseKey(ev.date) < end; ev = currentEvent(s)) {
      this.simOne(ev);
      games.push(ev);
    }
    this.app.save();
    this.calMonth = null;
    this.show('calendar');
    const wins = games.filter((g) => (g.home === 'USER' ? g.result.homeScore > g.result.awayScore : g.result.awayScore > g.result.homeScore)).length;
    const gems = games.reduce((a, g) => a + (g.result.diamonds || 0), 0);
    this.modal(el('div', { class: 'week-sum' },
      el('h2', {}, 'Week Simulated'),
      el('div', { class: 'ws-rec' }, `${wins}-${games.length - wins} this week`, el('small', {}, `Season: ${this.recordText('USER')}`)),
      gems ? el('div', { class: 'gem-earned' }, el('span', { html: GEM }), `+${gems.toLocaleString()} diamonds`) : '',
      el('div', { class: 'ws-list' }, ...games.map((g) => {
        const home = g.home === 'USER';
        const us = home ? g.result.homeScore : g.result.awayScore, them = home ? g.result.awayScore : g.result.homeScore;
        const opp = s.teams[opponentOf(g)];
        return el('button', { class: `ws-row ${us > them ? 'w' : 'l'}`, onclick: () => this.summaryModal(g) },
          el('span', { class: 'ws-date' }, prettyDate(g.date)),
          el('span', { class: 'ws-opp' }, el('span', { html: logoSVG(opp, 24, { text: false }) }), `${home ? 'vs' : '@'} ${opp.abbr}`),
          el('b', {}, `${us > them ? 'W' : 'L'} ${us}-${them}`));
      })),
      s.phase === 'championship' ? el('p', { class: 'muted' }, 'The regular season is over. The Diamond Championship has to be played.') : ''), 'wide');
  }

  buildSummary(result, ev) {
    const s = this.season;
    const box = result.box;
    const lines = (teamId) => {
      const t = s.teams[teamId];
      const order = result.lineups?.[ev.home === teamId ? 'home' : 'away']?.order || t.lineup.order;
      return order.map((id) => {
        const p = t.roster.find((q) => q.id === id);
        const b = box.bat[id] || {};
        return p ? { name: shortName(p), pos: p.pos, ab: b.ab || 0, h: b.h || 0, r: b.r || 0, rbi: b.rbi || 0, hr: b.hr || 0, bb: b.bb || 0, k: b.k || 0, d: b.d || 0, t: b.t || 0 } : null;
      }).filter(Boolean);
    };
    const pitchers = (teamId) => {
      const t = s.teams[teamId];
      return Object.entries(box.pit).map(([id, q]) => ({ p: t.roster.find((x) => x.id === Number(id)), q })).filter((x) => x.p).map(({ p, q }) => ({ name: shortName(p), ip: fmtIP(q.outs || 0), h: q.h || 0, r: q.r || 0, bb: q.bb || 0, k: q.k || 0, dec: q.w ? 'W' : q.l ? 'L' : '' }));
    };
    let star = null;
    for (const teamId of [ev.home, ev.away]) {
      for (const l of lines(teamId)) {
        const score = l.h * 2 + l.hr * 4 + l.rbi * 2 + l.r + l.d + l.t * 2;
        if (!star || score > star.score) star = { ...l, team: teamId, score };
      }
    }
    return { home: ev.home, away: ev.away, hs: result.homeScore, as: result.awayScore, hh: result.homeHits, ah: result.awayHits, line: result.line, simmed: !!result.simmed, partialSim: !!result.partialSim, walkoff: !!result.walkoff, bat: { home: lines(ev.home), away: lines(ev.away) }, pit: { home: pitchers(ev.home), away: pitchers(ev.away) }, star };
  }

  summaryModal(ev) {
    const s = this.season;
    const sm = ev.result?.summary;
    if (!sm) return;
    const home = s.teams[sm.home], away = s.teams[sm.away];
    const userHome = sm.home === 'USER';
    const us = userHome ? sm.hs : sm.as, them = userHome ? sm.as : sm.hs;
    const won = us > them;
    const n = Math.max(9, sm.line.home.length, sm.line.away.length);
    const lineRow = (t, side, runs, hits) => el('tr', {}, el('td', { class: 'tn' }, el('span', { html: logoSVG(t, 22, { text: false }) }), t.abbr),
      ...Array.from({ length: n }, (_, i) => el('td', {}, sm.line[side][i] == null ? '' : String(sm.line[side][i]))), el('td', { class: 'rh' }, String(runs)), el('td', { class: 'rh' }, String(hits)));
    const batTable = (rows) => el('table', { class: 'mini box' }, el('tr', {}, ...['BATTER', 'AB', 'R', 'H', 'RBI', 'HR', 'BB', 'K'].map((h) => el('th', {}, h))),
      ...rows.map((r) => el('tr', {}, el('td', { class: 'tn' }, `${r.name} `, el('small', {}, r.pos)), ...[r.ab, r.r, r.h, r.rbi, r.hr, r.bb, r.k].map((v) => el('td', {}, String(v))))));
    const pitTable = (rows) => el('table', { class: 'mini box' }, el('tr', {}, ...['PITCHER', 'IP', 'H', 'R', 'BB', 'K', ''].map((h) => el('th', {}, h))),
      ...rows.map((r) => el('tr', {}, el('td', { class: 'tn' }, r.name), ...[r.ip, r.h, r.r, r.bb, r.k, r.dec].map((v) => el('td', {}, String(v))))));
    this.modal(el('div', { class: 'summary' },
      el('div', { class: `sum-head ${won ? 'won' : 'lost'}` },
        el('div', { class: 'sum-res' }, won ? 'VICTORY' : 'DEFEAT'),
        el('div', { class: 'sum-score' }, el('span', { html: logoSVG(away, 64) }), el('b', {}, `${sm.as} — ${sm.hs}`), el('span', { html: logoSVG(home, 64) })),
        el('div', { class: 'muted' }, `${prettyDate(ev.date)} · ${home.stadium}${sm.line.home.length > 9 ? ` · ${sm.line.home.length} innings` : ''}${sm.walkoff ? ' · Walk-off' : ''}${sm.simmed ? ' · Simulated' : ''}${sm.partialSim ? ' · Finished by sim' : ''}`)),
      el('table', { class: 'linescore' }, el('tr', {}, el('th', {}, ''), ...Array.from({ length: n }, (_, i) => el('th', {}, String(i + 1))), el('th', {}, 'R'), el('th', {}, 'H')),
        lineRow(away, 'away', sm.as, sm.ah), lineRow(home, 'home', sm.hs, sm.hh)),
      ev.result?.diamonds ? el('div', { class: 'gem-earned' }, el('span', { html: GEM }), `+${ev.result.diamonds} diamonds for the win${ev.result.diamonds >= 175 ? ' (won by 6+)' : ''}`) : '',
      sm.star ? el('div', { class: 'star-perf' }, el('small', {}, 'PLAYER OF THE GAME'), el('b', {}, `${sm.star.name} (${s.teams[sm.star.team].abbr})`), el('span', {}, `${sm.star.h}-for-${sm.star.ab}${sm.star.hr ? `, ${sm.star.hr} HR` : ''}${sm.star.rbi ? `, ${sm.star.rbi} RBI` : ''}${sm.star.r ? `, ${sm.star.r} R` : ''}`)) : '',
      el('div', { class: 'box-cols' },
        el('div', {}, el('h4', {}, away.name), batTable(sm.bat.away), pitTable(sm.pit.away)),
        el('div', {}, el('h4', {}, home.name), batTable(sm.bat.home), pitTable(sm.pit.home))),
      el('p', { class: 'muted' }, 'Completed games are final and cannot be replayed.')), 'wide');
  }

  // ================= STANDINGS =================
  screen_standings() {
    const rows = standings(this.season);
    return el('div', { class: 'standings' },
      this.header('LEAGUE STANDINGS', 'calendar'),
      el('div', { class: 'panel table-wrap' }, el('table', { class: 'stand-table' },
        el('thead', {}, el('tr', {}, ...['', 'TEAM', 'W', 'L', 'PCT', 'GB', 'RS', 'RA', 'DIFF', 'HOME', 'AWAY', 'STRK'].map((h) => el('th', {}, h)))),
        el('tbody', {}, ...rows.map((r, i) => el('tr', { class: `${r.id === 'USER' ? 'me' : ''} ${i < 2 ? 'playoff' : ''}` },
          el('td', {}, String(i + 1)),
          el('td', { class: 'tn' }, el('span', { html: logoSVG(r.team, 28) }), `${r.team.city ? r.team.city + ' ' : ''}${r.team.name}`),
          ...[r.w, r.l, r.w + r.l ? r.pct.toFixed(3).replace(/^0/, '') : '.000', r.gb ? r.gb.toFixed(1) : '—', r.rs, r.ra, (r.rs - r.ra > 0 ? '+' : '') + (r.rs - r.ra), `${r.hw}-${r.hl}`, `${r.aw}-${r.al}`, r.streak || '—'].map((v) => el('td', {}, String(v)))))))),
      el('p', { class: 'muted' }, 'Top two teams meet in the one-game Diamond Championship at the end of the regular season.'),
      this.leagueLeaders());
  }

  leagueLeaders() {
    const all = Object.values(this.season.teams).flatMap((t) => t.roster.map((p) => ({ p, t })));
    const top = (f, filt) => all.filter(filt).sort((a, b) => f(b.p) - f(a.p)).slice(0, 5);
    const block = (title, list, fmt) => el('div', { class: 'panel leaders-block' }, el('h3', {}, title), ...list.map(({ p, t }) => el('div', { class: 'll-row' }, el('span', { html: logoSVG(t, 20, { text: false }) }), el('span', {}, shortName(p)), el('b', {}, fmt(p)))));
    return el('div', { class: 'league-leaders' },
      block('Batting Avg', top((p) => p.bat.h / Math.max(1, p.bat.ab), ({ p }) => p.bat.ab >= 10), (p) => fmtAvg(p.bat.h, p.bat.ab)),
      block('Home Runs', top((p) => p.bat.hr, () => true), (p) => p.bat.hr),
      block('RBI', top((p) => p.bat.rbi, () => true), (p) => p.bat.rbi),
      block('Strikeouts (P)', top((p) => p.pit.k, ({ p }) => isPitcher(p)), (p) => p.pit.k));
  }

  // ================= UPGRADES (diamond shop) =================
  screen_upgrades(params = {}) {
    const team = this.user;
    const players = team.roster.slice().sort((a, b) => (isPitcher(a) - isPitcher(b)) || b.ovr - a.ovr);
    let sel = players.find((p) => p.id === params.player) || players[0];
    const shop = el('div', { class: 'panel up-shop' });
    const list = el('div', { class: 'up-list' });
    const renderList = () => list.replaceChildren(...players.map((p) => el('button', { class: `up-row ${p === sel ? 'on' : ''}`, onclick: () => { sel = p; renderList(); renderShop(); } },
      el('span', { html: portraitSVG(p, team, 34) }), el('span', { class: 'sp-name' }, playerName(p), el('small', {}, `#${p.num}`)), el('span', { class: 'pos-tag' }, p.pos), el('span', { html: ovrTag(p) }))));
    const renderShop = () => {
      const kind = isPitcher(sel) ? 'pitcher' : 'hitter';
      const cats = UPGRADES[kind];
      const buy = (attr, n, cost) => {
        if ((team.diamonds || 0) < cost) { sound.error(); this.toast(`You need ${cost - team.diamonds} more diamonds.`, 'bad'); return; }
        if (sel.attrs[attr] + n > 99) { sound.error(); this.toast(`${cats[attr].label} maxes out at 99.`, 'bad'); return; }
        const before = sel.ovr;
        team.diamonds -= cost;
        sel.attrs[attr] += n;
        refreshRating(sel);
        this.app.save();
        sound.success();
        this.toast(`${playerName(sel)}: +${n} ${cats[attr].label}${sel.ovr > before ? ` · OVR ${before} → ${sel.ovr}` : ''}`, 'good');
        renderList(); renderShop();
        this.root.querySelector('.diamond-chip b').textContent = team.diamonds.toLocaleString();
      };
      shop.replaceChildren(
        el('div', { class: 'up-head' }, el('div', { html: portraitSVG(sel, team, 72) }),
          el('div', {}, el('h2', {}, playerName(sel)), el('div', { class: 'muted' }, `${POS_NAMES[sel.pos] || 'Relief Pitcher'} · #${sel.num}`), el('div', { html: ovrTag(sel, true) }))),
        el('p', { class: 'muted' }, kind === 'pitcher' ? 'Pitcher overall = average of Pitching and Arm Strength.' : 'Overall = average of Speed, Contact, Power and Arm Strength. Each point helps a little; a few +5s add up to a real difference.'),
        ...Object.entries(cats).map(([attr, c]) => el('div', { class: 'up-cat' },
          el('div', { class: 'up-cat-head' }, el('b', {}, c.label), el('span', { class: 'muted' }, c.blurb)),
          attrBar(c.label.split(' ')[0].toUpperCase(), sel.attrs[attr]),
          el('div', { class: 'up-buys' }, ...Object.entries(c.prices).map(([n, cost]) => {
            const ok = (team.diamonds || 0) >= cost && sel.attrs[attr] + Number(n) <= 99;
            return el('button', { class: `up-buy ${ok ? '' : 'cant'}`, onclick: () => buy(attr, Number(n), cost) }, el('b', {}, `+${n}`), el('span', { html: `${GEM} ${cost}` }));
          })))));
    };
    renderList(); renderShop();
    return el('div', { class: 'upgrades' },
      this.header('UPGRADES'),
      el('div', { class: 'notice' }, `Earn diamonds by winning: 100 for a win by 1–5 runs, 175 for a win by 6 or more. Spend them here to make your players better. Diamonds reset to 0 each new season (upgrades stay); winning the Diamond Championship starts you with ${CHAMPION_BONUS.toLocaleString()}. Need more? Trade a player away from his player card (ROSTER): 80 / 110 / 200 / 400 diamonds by overall.`),
      el('div', { class: 'up-cols' }, el('div', { class: 'panel' }, el('h3', {}, 'Your Players'), list), shop));
  }

  // ================= PITCHING (rotation + bullpen) =================
  pitchingEditor(team) {
    const wrap = el('div', { class: 'lineup pitching' });
    const byId = (id) => team.roster.find((p) => p.id === id);
    const pitchers = team.roster.filter(isPitcher);
    const rerender = () => { this.app.save(); wrap.replaceWith(this.pitchingEditor(team)); };
    // Selecting a pitcher swaps him with whoever holds that spot.
    const place = (list, idx, newId) => {
      const other = team.rotation.includes(newId) ? ['rotation', team.rotation.indexOf(newId)] : ['bullpen', team.bullpen.indexOf(newId)];
      const old = team[list][idx];
      team[list][idx] = newId;
      if (other[1] >= 0) team[other[0]][other[1]] = old;
      setStarter(team);
      rerender();
    };
    const picker = (list, idx, id) => el('select', { class: 'lu-player', 'aria-label': list === 'rotation' ? `Rotation spot ${idx + 1}` : 'Bullpen arm', onchange: (e) => place(list, idx, Number(e.target.value)) },
      ...pitchers.map((q) => el('option', { value: q.id, selected: q.id === id }, `${playerName(q)} (${q.pos}) · ${q.ovr} OVR`)));
    const row = (list, idx, id, label, next) => {
      const p = byId(id);
      return el('div', { class: `lu-row pit-row ${next ? 'next' : ''}` },
        el('span', { class: 'lu-slot' }, label),
        el('div', { class: 'lu-portrait', html: portraitSVG(p, team, 40) }),
        picker(list, idx, id),
        el('span', { html: ovrTag(p) }),
        el('span', { class: 'lu-stat' }, `PIT ${p.attrs.pitching} · ARM ${p.attrs.arm}`),
        el('span', { class: 'lu-stat' }, `${p.pit.w}-${p.pit.l} · ${fmtERA(p.pit.r, p.pit.outs)} ERA`),
        next ? el('span', { class: 'next-tag' }, 'NEXT START') : el('span'));
    };
    const nextIdx = (team.rotIdx || 0) % team.rotation.length;
    wrap.append(
      el('div', { class: 'lu-head' }, el('div', {}, el('h3', {}, 'Starting Rotation'), el('p', { class: 'muted' }, 'Your 5 starters take turns, one per game. Pick a pitcher in any spot to swap him with whoever is there now.'))),
      el('div', { class: 'lu-list' }, ...team.rotation.map((id, i) => row('rotation', i, id, String(i + 1), i === nextIdx))),
      el('h3', {}, `Bullpen (${team.bullpen.length})`),
      el('p', { class: 'muted' }, 'Relievers come in late in simulated games, and you can call one in during any game from the pause menu (PITCHING CHANGE).'),
      el('div', { class: 'lu-list' }, ...team.bullpen.map((id, i) => row('bullpen', i, id, 'RP', false))));
    return wrap;
  }

  // ================= DRAFT =================
  screen_draft() {
    const st = this.app.state;
    const team = this.user;
    const d = st.draft || (st.draft = newDraft());
    const ROUNDS = 5;
    const others = Object.values(this.season.teams).filter((t) => !t.user);
    const body = el('div', { class: 'draft-body' });
    d.fa ||= []; d.released ||= [];
    d.stage ||= d.picks.length || d.round > 1 || d.waiting ? 'draft' : 'release';
    const notice = el('div', { class: 'notice good' });
    let chosen = [];
    const render = () => {
      notice.textContent = d.stage === 'release'
        ? `Before the draft, pick ${RELEASE_COUNT === 1 ? '1 player' : `${RELEASE_COUNT} players`} to release as a free agent. You can draft him back if no other team signs him.`
        : 'Champions get first pick! Draft 5 players, then set your lineup for next season.';
      if (d.stage === 'release') {
        const ready = chosen.length === RELEASE_COUNT;
        const grid = el('div', { class: 'draft-picks release-grid' }, ...team.roster.slice().sort((a, b) => a.ovr - b.ovr).map((p) => playerCard(p, team, {
          compact: true, selected: chosen.includes(p.id),
          onclick: () => {
            if (chosen.includes(p.id)) chosen = chosen.filter((id) => id !== p.id);
            else if (chosen.length < RELEASE_COUNT) chosen.push(p.id);
            else if (RELEASE_COUNT === 1) chosen = [p.id]; // single pick: tapping another player switches
            else { sound.error(); this.toast(`You can only release ${RELEASE_COUNT} players. Tap one to unselect it.`, 'bad'); return; }
            sound.click?.();
            render();
          },
        })));
        body.replaceChildren(
          el('div', { class: 'draft-status' }, el('b', {}, 'FREE AGENCY'), el('span', {}, RELEASE_COUNT === 1 ? (chosen.length ? `Releasing ${playerName(team.roster.find((p) => p.id === chosen[0]))}` : 'Tap the player you want to release') : `Tap ${RELEASE_COUNT} players to release · ${chosen.length}/${RELEASE_COUNT} selected`)),
          grid,
          el('div', { class: 'release-bar' }, btn(ready ? `RELEASE ${chosen.length === 1 ? 'PLAYER' : `${chosen.length} PLAYERS`} & START DRAFT` : RELEASE_COUNT === 1 ? 'SELECT A PLAYER' : `SELECT ${RELEASE_COUNT - chosen.length} MORE`, () => {
            if (!ready) return;
            const out = releasePlayers(team, chosen);
            for (const p of out) p.fa = true;
            d.fa = out;
            d.released = out.map((p) => ({ id: p.id, name: playerName(p), pos: p.pos, ovr: p.ovr, outcome: 'unsigned' }));
            d.stage = 'draft';
            this.app.save();
            this.toast(`Released ${out.map((p) => p.last).join(', ')}. ${out.length === 1 ? "He's" : "They're"} in the draft pool now.`, 'good');
            render();
          }, ready ? 'primary big' : 'ghost big', ready ? {} : { disabled: true })));
        return;
      }
      if (d.round > ROUNDS) {
        body.replaceChildren(el('div', { class: 'panel draft-done' },
          el('h2', {}, 'Draft Complete'),
          el('p', {}, `You added ${d.picks.length} players. Prospects get better as they play.`),
          d.released.length ? el('div', { class: 'fa-recap' },
            ...d.released.map((r) => el('div', { class: `fa-row ${r.outcome}` }, el('b', {}, r.name), ` (${r.pos}, ${r.ovr} OVR) — `,
              r.outcome === 'redrafted' ? 'drafted back by you' : r.outcome === 'signed' ? `signed by the ${r.team}` : 'went unsigned'))) : '',
          el('div', { class: 'gem-earned' }, el('span', { html: GEM }), `Champion bonus: ${CHAMPION_BONUS.toLocaleString()} diamonds to start ${this.season.year + 1}. Your players keep their overalls.`),
          el('div', { class: 'draft-picks' }, ...d.picks.map((id) => { const p = team.roster.find((q) => q.id === id); return p ? playerCard(p, team, { compact: true }) : ''; })),
          btn(`SET LINEUP FOR ${this.season.year + 1}`, () => { this.startNextSeason(); this.show('myteam', { tab: 'lineup' }); this.toast('New season! Set your lineup and rotation.', 'good'); }, 'primary big')));
        return;
      }
      if (d.waiting) {
        let left = 3;
        const ticker = el('div', { class: 'draft-ticker' });
        const count = el('div', { class: 'draft-count' }, String(left));
        body.replaceChildren(el('div', { class: 'panel draft-wait' }, el('h2', {}, 'Other teams are on the clock…'), count, ticker));
        // Each round other teams may sign your released free agents (better players go faster).
        const signings = new Map();
        const pickers = shuffle(others.slice());
        for (const fa of d.fa) {
          if (Math.random() < clamp(0.15 + (fa.ovr - 55) * 0.02, 0.1, 0.6)) {
            const t = pickers.find((x) => !signings.has(x));
            if (t) signings.set(t, fa);
          }
        }
        const picks = others.map((t) => ({ t, p: signings.get(t) || makeProspect(d.round), fa: signings.has(t) }));
        for (const { t, p, fa } of picks) {
          if (!fa) continue;
          d.fa = d.fa.filter((q) => q !== p);
          const r = d.released.find((x) => x.id === p.id);
          if (r) { r.outcome = 'signed'; r.team = t.name; }
        }
        let i = 0;
        const tick = setInterval(() => {
          for (let k = 0; k < 3 && i < picks.length; k++, i++) {
            const { t, p, fa } = picks[i];
            ticker.prepend(el('div', { class: `tick-row${fa ? ' fa' : ''}` }, el('span', { html: logoSVG(t, 26, { text: false }) }),
              fa ? `${t.name} sign your free agent ${playerName(p)} (${p.pos}, ${p.ovr} OVR)` : `${t.name} select ${playerName(p)} (${p.pos}, POT ${p.pot})`));
          }
        }, 330);
        const cd = setInterval(() => {
          left--;
          count.textContent = String(Math.max(0, left));
          if (left <= 0) {
            clearInterval(cd); clearInterval(tick);
            d.waiting = false;
            d.round++;
            d.pool = d.round <= ROUNDS ? Array.from({ length: 10 }, () => makeProspect(d.round)) : [];
            this.app.save();
            render();
          }
        }, 1000);
        return;
      }
      body.replaceChildren(
        el('div', { class: 'draft-status' }, el('b', {}, `ROUND ${d.round} OF ${ROUNDS}`), el('span', {}, `Pick one player. Potential (POT) is how good he can become. ${d.picks.length}/${ROUNDS} drafted.`)),
        d.fa.length ? el('h3', { class: 'fa-head' }, d.fa.length === 1 ? 'Your Free Agent' : `Your Free Agents (${d.fa.length})`) : '',
        d.fa.length ? el('div', { class: 'draft-pool' }, ...d.fa.map((p) => el('div', { class: 'prospect fa' },
          el('div', { class: 'pot-big' }, el('small', {}, 'FREE AGENT'), el('b', {}, `${p.ovr}`)),
          playerCard(p, team, { compact: false }),
          btn(`DRAFT BACK ${p.last.toUpperCase()}`, () => {
            delete p.fa;
            team.roster.push(p);
            assignNumbers(team.roster);
            if (isPitcher(p)) team.bullpen.push(p.id);
            d.fa = d.fa.filter((q) => q !== p);
            const r = d.released.find((x) => x.id === p.id);
            if (r) r.outcome = 'redrafted';
            d.picks.push(p.id);
            d.waiting = true;
            this.app.save();
            sound.success();
            this.toast(`${playerName(p)} is back on your team!`, 'good');
            render();
          }, 'primary')))) : '',
        d.fa.length ? el('h3', { class: 'fa-head' }, 'Prospects') : '',
        el('div', { class: 'draft-pool' }, ...d.pool.map((p) => el('div', { class: 'prospect' },
          el('div', { class: 'pot-big' }, el('small', {}, 'POTENTIAL'), el('b', {}, String(p.pot))),
          playerCard(p, team, { compact: false }),
          btn(`DRAFT ${p.last.toUpperCase()}`, () => {
            p.num = 0;
            team.roster.push(p);
            assignNumbers(team.roster);
            if (isPitcher(p)) team.bullpen.push(p.id);
            d.picks.push(p.id);
            d.waiting = true;
            this.app.save();
            sound.success();
            this.toast(`You drafted ${playerName(p)}!`, 'good');
            render();
          }, 'primary')))));
    };
    render();
    return el('div', { class: 'draft' },
      this.header('DIAMOND DRAFT', 'calendar'),
      notice,
      body);
  }
  codesPanel() {
    const st = this.app.settings;
    st.codes ||= {};
    const CODES = {
      AUSTIN: 'Better hitting, +12 to every player rating, easier wins',
      '0308': 'Throw more strikes; simmed games are a 90% win (normally 50%)',
    };
    // Diamond grants: once per season (reset at rollover).
    const GRANTS = { BONUS: 50000, FREE: 100000 };
    const panel = el('div', { class: 'panel codes' });
    const render = () => {
      const input = el('input', { type: 'text', id: 'code-input', placeholder: 'Enter a code', maxlength: 12, autocomplete: 'off',
        onkeydown: (e) => { if (e.key === 'Enter') submit(); } });
      const submit = () => {
        const c = input.value.trim().toUpperCase();
        if (GRANTS[c]) {
          const team = this.user;
          if (!team) { sound.error(); this.toast('Create a franchise first, then enter this code.', 'bad'); return; }
          team.redeemed ||= {};
          if (team.redeemed[c]) { sound.error(); this.toast(`Code ${c} was already used this season. It unlocks again next season.`, 'bad'); return; }
          team.redeemed[c] = true;
          team.diamonds = (team.diamonds || 0) + GRANTS[c];
          this.app.save();
          sound.success();
          this.toast(`+${GRANTS[c].toLocaleString()} diamonds!`, 'good');
          render();
          return;
        }
        if (!CODES[c]) { sound.error(); this.toast('That code doesn\'t exist.', 'bad'); input.select(); return; }
        st.codes[c] = true;
        this.app.applySettings();
        this.app.syncCodes();
        sound.success();
        this.toast(`Code ${c} activated!`, 'good');
        render();
      };
      const active = Object.keys(CODES).filter((c) => st.codes[c]);
      panel.replaceChildren(
        el('h3', {}, 'Codes'),
        el('div', { class: 'code-row' }, input, btn('ENTER', submit, 'small primary')),
        active.length ? el('div', { class: 'code-list' }, ...active.map((c) => el('div', { class: 'code-item' },
          el('b', {}, c), el('span', {}, CODES[c]),
          btn('TURN OFF', () => { st.codes[c] = false; this.app.applySettings(); this.app.syncCodes(); this.toast(`Code ${c} turned off.`); render(); }, 'small ghost'))))
          : el('p', { class: 'muted' }, 'No codes active.'));
    };
    render();
    return panel;
  }

  // Full controls guide: what every button and key does, grouped by situation.
  controlsGuide() {
    const k = (...keys) => keys.map((x) => `<kbd>${x}</kbd>`).join(' ');
    const groups = [
      ['Batting', '#ff6b5a', [
        ['Swing', k('Space'), 'BAT', 'Swing when the marker on the timing bar hits GREEN. Earlier or later = weaker contact.'],
        ['Bunt', k('B'), 'BUNT', 'Square to bunt before the pitch arrives: 50% chance of a bunt single; runners move up either way.'],
        ['Steal', k('S'), 'STEAL', 'With a runner on base, he takes off on the next pitch. Under 80 speed: 20% safe. 81+: 40%. Look for the STEAL SITUATION badge.'],
        ['Mercy', k('W'), 'MERCY', 'Ends your half-inning right away and switches sides (only while you are batting).'],
      ]],
      ['Pitching', '#ffd23f', [
        ['Aim', 'Mouse', 'Tap the zone', 'Move the target inside the strike zone for strikes, or just outside to get chases.'],
        ['Throw pitch', `Click or ${k('Space')}`, 'PITCH', 'Throws to wherever you are aiming.'],
        ['Intentional walk', k('W'), 'WALK', 'Skip the at-bat and put this batter on first base (runners who are forced move up).'],
        ['Bullpen', '—', 'BULLPEN', 'Bring in a new pitcher (also in the pause menu as PITCHING CHANGE).'],
      ]],
      ['Fielding', '#4db8ff', [
        ['Move fielder', `${k('W', 'A', 'S', 'D')} or arrows`, 'Joystick', 'Your fielder runs to the ball on his own; steer him if you want.'],
        ['Sprint', k('Shift'), 'SPRINT', 'Run faster while held.'],
        ['Throw to 1st', k('1'), '1 · 1ST', 'Blue diamond buttons light up once you have the ball.'],
        ['Throw to 2nd', k('2'), '2 · 2ND', 'Check the RUNNERS map (top right) to see where runners are.'],
        ['Throw to 3rd', k('3'), '3 · 3RD', 'A red glow on the map means a force play at that base.'],
        ['Throw home', k('4'), '4 · HOME', 'The red button: cut down a runner trying to score.'],
        ['Cutoff throw', k('E'), 'E · CUT', 'Outfielders only: throw to the cutoff man (a middle infielder lined up between you and second). He catches it, you control him, then throw 1-4 for the shorter throw.'],
      ]],
      ['Game', '#b98cff', [
        ['Pause', `${k('Esc')} or ${k('P')}`, 'PAUSE', 'Resume, lineups & stats, sim the rest, pitching change, uniforms, save & exit.'],
        ['Skip replay', k('Space'), 'Tap', 'Skips replays and between-play cut scenes.'],
      ]],
    ];
    return el('div', { class: 'panel controls-guide' },
      el('h3', {}, 'How to Play: Controls'),
      el('div', { class: 'cg-grid' }, ...groups.map(([title, color, rows]) => el('div', { class: 'cg-group', style: { '--cg': color } },
        el('h4', {}, title),
        ...rows.map(([action, keys, touch, desc]) => el('div', { class: 'cg-row' },
          el('div', { class: 'cg-top' }, el('b', {}, action),
            el('span', { class: 'cg-keys', html: keys }),
            el('span', { class: 'cg-touch' }, touch)),
          el('p', {}, desc)))))),
      el('p', { class: 'muted' }, 'Computer keys are shown first; the yellow tag is the on-screen button for touch screens.'));
  }

  // ================= TRAINING FACILITY =================
  screen_training() {
    const tips = [
      ['Batting', 'Swing when the marker is in the GREEN. Contact rating makes the green bigger; Power makes hits go farther.'],
      ['Batting', 'Pitches outside the dashed box are balls: let them go and work a walk.'],
      ['Batting', 'Bunt (B) with a runner on: he moves up even if you’re thrown out.'],
      ['Running', 'Watch for the STEAL SITUATION badge, then press S. 81+ speed doubles your odds.'],
      ['Pitching', 'Paint the corners: pitches on the edge get weak contact, and just outside gets chases.'],
      ['Pitching', 'Down in the count to a slugger with a base open? Press W for an intentional walk.'],
      ['Fielding', 'Your fielder runs to the ball by himself. Read the RUNNERS map, then throw 1-4.'],
      ['Fielding', 'Red glow on the map = force play: just beat the runner to that bag. Long throw from the outfield? Press E for the cutoff man.'],
    ];
    return el('div', { class: 'training' },
      this.header('TRAINING FACILITY'),
      el('div', { class: 'panel train-tips' }, el('h3', {}, 'Tips'),
        el('div', { class: 'tt-grid' }, ...tips.map(([tag, t]) => el('div', { class: 'tt' }, el('span', { class: 'tt-tag' }, tag), el('p', {}, t))))),
      el('h3', { class: 'train-h' }, 'Choose a session'),
      el('div', { class: 'train-modes' },
        this.trainCard('SCRIMMAGE', 'Your roster split into two random squads. Pick BAT or PITCH every at-bat. No score; 3 outs switch sides.', 'Just for practice', () => this.app.startTraining()),
        this.trainCard('HITTING DRILLS', 'Pick a hitter and face a pitching machine set to real game speed. 3-second break between pitches. Same difficulty as a real at-bat.', '+5 diamonds per hit', () => this.pickDrillPlayer('hitting')),
        this.trainCard('PITCHING DRILLS', 'Pick a pitcher and work through your whole lineup, batter after batter. No fielding, no innings.', '+3 diamonds per strikeout', () => this.pickDrillPlayer('pitching')),
        this.trainCard('FIELDING DRILLS', 'Infield grounders from the coach, or outfield flies with a runner tagging from third. Empty stands.', 'Choose infield or outfield', () => this.pickFieldingDrill())),
      el('p', { class: 'muted' }, 'Drills and scrimmages never touch your stats or season. Press P (or PAUSE) and END to stop any time. Diamonds you earn in drills are yours to keep.'),
      this.controlsGuide());
  }

  trainCard(title, text, tag, go) {
    return el('button', { class: 'train-card', onclick: () => { sound.click(); go(); } },
      el('b', {}, title), el('p', {}, text), el('span', { class: 'tc-tag' }, tag), el('span', { class: 'tc-go' }, 'START ›'));
  }

  // Hitting / pitching drills: choose who takes part.
  pickDrillPlayer(kind) {
    const team = this.user;
    const list = team.roster.filter((p) => (kind === 'pitching' ? isPitcher(p) : !isPitcher(p))).sort((a, b) => b.ovr - a.ovr);
    const m = this.modal(el('div', { class: 'sub-modal' },
      el('h2', {}, kind === 'pitching' ? 'Pick your pitcher' : 'Pick your hitter'),
      el('p', { class: 'muted' }, kind === 'pitching' ? 'He pitches to every hitter on your team, over and over. +3 diamonds per strikeout.' : 'He steps in against a machine pitching at real game speed. +5 diamonds for every hit the fielders don’t get to.'),
      el('div', { class: 'sub-list' }, ...list.map((p) => el('button', { class: 'sub-pick', onclick: () => { m.remove(); this.app.startDrill(kind, kind === 'pitching' ? { pitcherId: p.id } : { batterId: p.id }); } },
        el('span', { html: portraitSVG(p, team, 40) }),
        el('span', { class: 'sp-name' }, playerName(p), el('small', {}, kind === 'pitching' ? `PIT ${p.attrs.pitching} · ARM ${p.attrs.arm}` : `HIT ${p.attrs.contact} · POW ${p.attrs.power}`)),
        el('span', { class: 'pos-tag' }, p.pos), el('span', { html: ovrTag(p) }))))));
  }

  pickInfieldMode() {
    const m = this.modal(el('div', { class: 'sub-modal' },
      el('h2', {}, 'Infield drill'),
      el('div', { class: 'train-modes two' },
        this.trainCard('PLAY TO FIRST', 'The coach hits a grounder and runs to first. Field it cleanly and throw him out (1).', '+7 diamonds per out', () => { m.remove(); this.app.startDrill('infield', { mode: 'first' }); }),
        this.trainCard('DOUBLE PLAY', 'The assistant coach is on first. Field the grounder, get the force at second (2), then turn it to first (1).', '+12 per double play', () => { m.remove(); this.app.startDrill('infield', { mode: 'dp' }); })),
      el('button', { class: 'btn ghost', onclick: () => { m.remove(); this.pickFieldingDrill(); } }, 'BACK')));
  }

  pickFieldingDrill() {
    const st = this.app.settings;
    const auto = el('label', { class: 'set-row' }, el('span', {}, 'Auto-run to the ball'),
      el('input', { type: 'checkbox', class: 'switch', checked: st.autoRun !== false, onchange: (e) => { st.autoRun = e.target.checked; this.app.applySettings(); } }));
    const m = this.modal(el('div', { class: 'sub-modal' },
      el('h2', {}, 'Fielding drills'),
      el('div', { class: 'train-modes two' },
        this.trainCard('INFIELD', 'The coach hits grounders to SS, 2B and 3B (sometimes the pitcher or 1B). Choose plays to first or double plays next.', 'Grounders', () => { m.remove(); this.pickInfieldMode(); }),
        this.trainCard('OUTFIELD', 'Fungo flies to the outfield, no infielders. You control the closest outfielder. Catch it, then throw HOME (4): the runner on third is tagging.', '+1 per catch · +4 per out at home', () => { m.remove(); this.app.startDrill('outfield'); })),
      auto,
      el('p', { class: 'muted' }, 'Auto-run is also in SETTINGS. Turn it off to steer your fielder yourself (WASD or the joystick).')));
  }

  screen_settings() {
    const st = this.app.settings;
    const apply = (reload) => { this.app.applySettings(); if (reload) this.toast('Graphics change applies after reload.', ''); };
    const slider = (label, key) => el('label', { class: 'set-row' }, el('span', {}, label),
      el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: st[key], oninput: (e) => { st[key] = Number(e.target.value); apply(); } }),
      el('b', {}, `${Math.round(st[key] * 100)}%`));
    const select = (label, key, opts, reload) => el('label', { class: 'set-row' }, el('span', {}, label),
      el('select', { onchange: (e) => { st[key] = isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value); apply(reload); if (reload) reloadBtn.classList.remove('hidden'); } }, ...opts.map(([v, l]) => el('option', { value: v, selected: String(st[key]) === String(v) }, l))));
    const toggle = (label, key, reload) => el('label', { class: 'set-row' }, el('span', {}, label),
      el('input', { type: 'checkbox', class: 'switch', checked: !!st[key], onchange: (e) => { st[key] = e.target.checked; apply(reload); if (reload) reloadBtn.classList.remove('hidden'); } }));
    const reloadBtn = btn('RELOAD TO APPLY GRAPHICS', () => location.reload(), 'primary hidden');
    const fileIn = el('input', { type: 'file', accept: 'application/json', class: 'hidden', onchange: async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const data = await importSave(f);
        this.app.state = data;
        writeSave(data);
        location.reload();
      } catch (err) { this.toast(err.message || 'Could not import that file.', 'bad'); }
    } });
    return el('div', { class: 'settings' },
      this.header('SETTINGS'),
      el('div', { class: 'set-cols' },
        el('div', { class: 'panel' }, el('h3', {}, 'Audio'), toggle('Sound', 'soundOn'), slider('Master volume', 'master'), slider('Sound effects', 'sfx'), slider('Crowd', 'crowd'), slider('Organ / music', 'music'), toggle('Umpire voice calls', 'umpireVoice')),
        el('div', { class: 'panel' }, el('h3', {}, 'Gameplay'),
          select('Difficulty', 'difficulty', [['rookie', 'Rookie — wider timing, slower pitches'], ['pro', 'Pro — balanced'], ['legend', 'Legend — tight timing, sharp CPU defense']]),
          select('Pitch speed', 'pitchSpeed', [[0.8, 'Slow'], [1, 'Normal'], [1.2, 'Fast']]),
          select('Start games in', 'startInning', [[1, '1st inning (full game)'], [4, '4th inning'], [6, '6th inning'], [8, '8th inning']]),
          toggle('Fielders auto-run to the ball', 'autoRun'),
          toggle('Show control hints', 'hints'),
          btn('Reset control hints', () => { st.seenHints = {}; apply(); this.toast('Hints will show again.', 'good'); }, 'small ghost')),
        el('div', { class: 'panel' }, el('h3', {}, 'Controls'),
          select('Touch buttons', 'touch', [['on', 'On'], ['auto', 'Automatic (phones & tablets)'], ['off', 'Off']]),
          el('p', { class: 'muted' }, 'Touch buttons show on screen for phones and tablets. The full guide to every button is below.')),
        this.controlsGuide(),
        this.codesPanel(),
        el('div', { class: 'panel' }, el('h3', {}, 'Graphics'),
          select('Quality', 'quality', [['low', 'Low (best performance)'], ['medium', 'Medium'], ['high', 'High']], true),
          toggle('Shadows', 'shadows', true),
          toggle('Camera shake', 'cameraShake'),
          reloadBtn),
        el('div', { class: 'panel' }, el('h3', {}, 'Save Data'),
          el('p', { class: 'muted' }, persistent() ? 'Your franchise saves automatically to this browser (localStorage) after every pitch, game, upgrade, and draft pick. Clearing browser data will erase it — export a backup to be safe.' : 'This browser is blocking local storage, so progress only lasts until you close the tab. Export your save to keep it, and import it next time.'),
          el('div', { class: 'btn-row' },
            btn('EXPORT SAVE', () => this.app.state ? exportSave(this.app.state) : this.toast('No franchise to export yet.', 'bad'), 'small'),
            btn('IMPORT SAVE', () => fileIn.click(), 'small'), fileIn),
          btn('DELETE FRANCHISE', () => {
            const m = this.modal(el('div', { class: 'ev-modal' }, el('h2', {}, 'Delete franchise?'), el('p', {}, 'This permanently erases your team, roster, and season.'),
              el('div', { class: 'mu-actions' }, btn('DELETE', () => { clearSave(); location.reload(); }, 'danger'), btn('CANCEL', () => m.remove(), 'ghost'))));
          }, 'danger small'))));
  }
}

function ordinalNum(n) {
  return n + (['th', 'st', 'nd', 'rd'][(n % 100 >> 3) ^ 1 && n % 10] || 'th');
}

function autoAbbr(name) {
  const w = name.trim().toUpperCase().replace(/[^A-Z0-9 ]/g, '').split(/\s+/).filter(Boolean);
  if (!w.length) return '';
  if (w.length >= 2) return (w[0][0] + w[1][0] + (w[2]?.[0] || w[1][1] || '')).slice(0, 3);
  return w[0].slice(0, 3);
}
