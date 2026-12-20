// Clans: join one or more when you meet the requirements, get weekly coins and a clan badge.
import { rankBadge } from './data.js';

export const CLAN_PAY_PERIOD = 7 * 24 * 3600 * 1000; // one week

// req: level = minimum level · rankMin = at least this rank · rankAbove = strictly higher than this rank
//      rankedGames = ranked matches played
// Listed from the lowest to the highest weekly payment.
export const CLANS = [
  { id: 'starter', name: 'Starter Clan', type: 'Normal', leader: 'StartUpTacoBoy', pay: 10, color: '#ffd23f', req: { level: 3, rankAbove: 'bronze' } },
  { id: 'dino', name: 'Dino Clan', type: 'Normal', leader: 'TyranosaurusOG', pay: 17, color: '#ff7a2f', req: { level: 20, rankedGames: 1 } },
  { id: 'gaga', name: 'Gaga Clan', type: 'Ranked Only', leader: 'Dabigbaby', pay: 29, color: '#ff8fc8', req: { level: 40, rankAbove: 'silver' } },
  { id: 'diamond', name: 'Diamond Clan', type: 'Ranked Only', leader: 'Diamond_Joz', pay: 60, color: '#3fa8ff', req: { level: 50, rankMin: 'diamond' } },
  { id: 'warrior', name: 'Warrior Clan', type: 'Normal', leader: 'WarriorMike', pay: 80, color: '#c9a36b', req: { level: 400, rankAbove: 'gold' } },
  { id: 'generation', name: 'Generation Clan', type: 'Normal', leader: 'Xgen030', pay: 115, color: '#9b6bff', req: { level: 600, rankAbove: 'diamond' } },
  { id: 'tommy', name: 'Tommy Clan', type: 'Normal', leader: 'Pro_Tommygun53', pay: 130, color: '#cfd6e4', req: { level: 750, rankAbove: 'ruby' } },
];
export const clanById = id => CLANS.find(c => c.id === id) || null;

let uid = 0;
const SVG = {
  // Viking helmet: steel dome, riveted band, nose guard, two horns
  warrior: g => `
    <defs><linearGradient id="${g}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9edf2"/><stop offset=".55" stop-color="#9aa4b1"/><stop offset="1" stop-color="#5d6672"/></linearGradient>
    <linearGradient id="${g}h" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#d9c9a3"/><stop offset="1" stop-color="#fff6de"/></linearGradient></defs>
    <circle cx="50" cy="50" r="47" fill="#3a2a1c" stroke="#c9a36b" stroke-width="4"/>
    <path d="M27 58 C14 52 10 36 16 20 C20 34 26 42 34 46 Z" fill="url(#${g}h)" stroke="#6b5636" stroke-width="2"/>
    <path d="M73 58 C86 52 90 36 84 20 C80 34 74 42 66 46 Z" fill="url(#${g}h)" stroke="#6b5636" stroke-width="2"/>
    <path d="M26 62 C26 38 36 26 50 26 C64 26 74 38 74 62 Z" fill="url(#${g}s)" stroke="#3b4048" stroke-width="2.5"/>
    <path d="M50 26 L50 62" stroke="#c9a36b" stroke-width="5"/>
    <rect x="23" y="58" width="54" height="10" rx="3" fill="#c9a36b" stroke="#6b5636" stroke-width="2"/>
    <circle cx="32" cy="63" r="2" fill="#6b5636"/><circle cx="41" cy="63" r="2" fill="#6b5636"/><circle cx="59" cy="63" r="2" fill="#6b5636"/><circle cx="68" cy="63" r="2" fill="#6b5636"/>
    <path d="M45 66 L55 66 L53 84 L47 84 Z" fill="url(#${g}s)" stroke="#3b4048" stroke-width="2"/>`,
  // Silver badge with a Tommy gun on it
  tommy: g => `
    <defs><linearGradient id="${g}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#c3cad6"/><stop offset=".7" stop-color="#8d96a5"/><stop offset="1" stop-color="#e2e7ef"/></linearGradient></defs>
    <path d="M50 4 L88 18 L84 58 C80 76 66 88 50 96 C34 88 20 76 16 58 L12 18 Z" fill="url(#${g}s)" stroke="#5c6573" stroke-width="3.5"/>
    <path d="M50 12 L80 23 L77 57 C73 72 62 82 50 88 C38 82 27 72 23 57 L20 23 Z" fill="none" stroke="#7d8694" stroke-width="1.5"/>
    <g fill="#232833">
      <path d="M17 44 L33 40 L35 50 L21 56 Z"/>
      <rect x="32" y="40" width="30" height="9" rx="2"/>
      <rect x="60" y="42" width="24" height="5" rx="1.5"/>
      <rect x="84" y="41" width="3" height="7"/>
      <rect x="64" y="40.5" width="2" height="8" fill="#5c6573"/><rect x="69" y="40.5" width="2" height="8" fill="#5c6573"/><rect x="74" y="40.5" width="2" height="8" fill="#5c6573"/>
      <circle cx="48" cy="60" r="9"/>
      <circle cx="48" cy="60" r="3.5" fill="#8d96a5"/>
      <path d="M36 48 L41 48 L39 60 L34 60 Z"/>
      <path d="M68 47 L74 47 L73 58 L68 58 Z"/>
    </g>`,
  // Yellow smiley face
  starter: g => `
    <defs><radialGradient id="${g}y" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff59a"/><stop offset=".6" stop-color="#ffd23f"/><stop offset="1" stop-color="#f0a800"/></radialGradient></defs>
    <circle cx="50" cy="50" r="46" fill="url(#${g}y)" stroke="#b77900" stroke-width="3.5"/>
    <ellipse cx="36" cy="40" rx="5.5" ry="9" fill="#3a2600"/><ellipse cx="64" cy="40" rx="5.5" ry="9" fill="#3a2600"/>
    <path d="M26 58 C34 78 66 78 74 58" fill="none" stroke="#3a2600" stroke-width="6" stroke-linecap="round"/>`,
  // Purple, blue and green energy logo
  generation: g => `
    <defs><linearGradient id="${g}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b45cff"/><stop offset=".5" stop-color="#2f8bff"/><stop offset="1" stop-color="#3dff8a"/></linearGradient>
    <radialGradient id="${g}c" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="#2a1d55"/><stop offset="1" stop-color="#0b0f24"/></radialGradient>
    <linearGradient id="${g}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#c7f3ff"/><stop offset="1" stop-color="#9dffcf"/></linearGradient></defs>
    <circle cx="50" cy="50" r="45" fill="url(#${g}c)" stroke="url(#${g}r)" stroke-width="7"/>
    <path d="M14 50 C24 30 40 70 50 50 C60 30 76 70 86 50" fill="none" stroke="#b45cff" stroke-width="3.5" opacity=".75"/>
    <path d="M14 56 C24 36 40 76 50 56 C60 36 76 76 86 56" fill="none" stroke="#3dff8a" stroke-width="3" opacity=".6"/>
    <path d="M57 12 L30 54 L47 54 L40 88 L71 42 L53 42 Z" fill="url(#${g}b)" stroke="#2f8bff" stroke-width="2.5" stroke-linejoin="round"/>`,
  // Yellow and red claw
  dino: g => `
    <defs><linearGradient id="${g}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff07a"/><stop offset=".55" stop-color="#ffc21a"/><stop offset="1" stop-color="#ff3b1f"/></linearGradient></defs>
    <circle cx="50" cy="50" r="46" fill="#3a0d07" stroke="#ff3b1f" stroke-width="4"/>
    <path d="M30 86 C38 74 44 70 50 70 C56 70 62 74 70 86 Z" fill="#c4271a"/>
    <path d="M30 76 C20 58 18 40 26 16 C30 36 36 52 44 66 Z" fill="url(#${g}c)" stroke="#8a1508" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M45 70 C40 50 42 30 52 8 C54 30 56 48 56 68 Z" fill="url(#${g}c)" stroke="#8a1508" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M58 70 C66 54 72 38 80 18 C80 40 76 56 70 74 Z" fill="url(#${g}c)" stroke="#8a1508" stroke-width="2.5" stroke-linejoin="round"/>`,
  // Pacifier
  gaga: g => `
    <defs><linearGradient id="${g}p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd1ea"/><stop offset="1" stop-color="#ff6fb5"/></linearGradient>
    <radialGradient id="${g}n" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff3d6"/><stop offset="1" stop-color="#f1b97a"/></radialGradient></defs>
    <circle cx="50" cy="50" r="46" fill="#bfe7ff" stroke="#ff6fb5" stroke-width="4"/>
    <circle cx="50" cy="30" r="15" fill="none" stroke="#7fd0ff" stroke-width="7"/>
    <circle cx="50" cy="30" r="15" fill="none" stroke="#3aa6e8" stroke-width="2" opacity=".6"/>
    <path d="M18 56 C18 40 36 42 50 46 C64 42 82 40 82 56 C82 70 64 66 50 64 C36 66 18 70 18 56 Z" fill="url(#${g}p)" stroke="#d14d93" stroke-width="2.5"/>
    <circle cx="33" cy="55" r="3" fill="#fff" opacity=".8"/><circle cx="67" cy="55" r="3" fill="#fff" opacity=".8"/>
    <rect x="44" y="62" width="12" height="6" rx="2" fill="#d14d93"/>
    <path d="M44 67 C38 76 42 88 50 88 C58 88 62 76 56 67 Z" fill="url(#${g}n)" stroke="#c98a4d" stroke-width="2"/>`,
};

// Clan logo markup. Diamond Clan uses the Diamond rank badge inside a blue circle.
export function clanLogo(clan, cls = 'clan-logo') {
  if (!clan) return '';
  const title = `title="${clan.name}"`;
  if (clan.id === 'diamond') {
    return `<span class="${cls} clan-logo-diamond" ${title}><img src="${rankBadge('diamond')}" alt="${clan.name}"></span>`;
  }
  const g = `cl${clan.id}${++uid}`;
  return `<svg class="${cls}" viewBox="0 0 100 100" role="img" aria-label="${clan.name}">${SVG[clan.id](g)}</svg>`;
}
