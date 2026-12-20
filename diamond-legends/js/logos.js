// Procedural SVG team logos: a badge shape + an emblem + optional letters.
import { textOn, shade } from './util.js';

export const LOGO_SHAPES = ['circle', 'shield', 'diamond', 'hexagon', 'pennant', 'star', 'roundel', 'square'];
export const LOGO_ICONS = ['bats', 'ball', 'crown', 'flame', 'bolt', 'star', 'anchor', 'wing', 'mountain', 'skull', 'none'];

const SHAPES = {
  circle: '<circle cx="50" cy="50" r="46"/>',
  roundel: '<circle cx="50" cy="50" r="46"/>',
  shield: '<path d="M50 4 L90 16 L88 54 Q84 80 50 96 Q16 80 12 54 L10 16 Z"/>',
  diamond: '<path d="M50 3 L97 50 L50 97 L3 50 Z"/>',
  hexagon: '<path d="M50 3 L91 26 L91 74 L50 97 L9 74 L9 26 Z"/>',
  pennant: '<path d="M6 14 L94 30 L94 70 L6 86 Z"/>',
  star: '<path d="M50 2 L62 34 L97 36 L69 57 L79 92 L50 72 L21 92 L31 57 L3 36 L38 34 Z"/>',
  square: '<rect x="6" y="6" width="88" height="88" rx="16"/>',
};

// Emblems are drawn in the "ink" color over the badge.
function icon(name, ink, accent) {
  switch (name) {
    case 'bats':
      return `<g stroke="${ink}" stroke-width="7" stroke-linecap="round"><path d="M28 74 L70 24"/><path d="M72 74 L30 24"/></g>
        <circle cx="50" cy="58" r="11" fill="#fff" stroke="${accent}" stroke-width="2"/>
        <path d="M43 52 Q47 58 43 64 M57 52 Q53 58 57 64" stroke="#d22" stroke-width="1.6" fill="none"/>`;
    case 'ball':
      return `<circle cx="50" cy="50" r="24" fill="#fff" stroke="${ink}" stroke-width="3"/>
        <path d="M36 32 Q46 50 36 68 M64 32 Q54 50 64 68" stroke="#d22" stroke-width="2.6" fill="none" stroke-dasharray="3 2"/>`;
    case 'crown':
      return `<path d="M24 66 L20 34 L36 48 L50 26 L64 48 L80 34 L76 66 Z" fill="${ink}"/><rect x="24" y="68" width="52" height="7" fill="${ink}"/>
        <circle cx="50" cy="26" r="4" fill="${accent}"/><circle cx="20" cy="34" r="3.5" fill="${accent}"/><circle cx="80" cy="34" r="3.5" fill="${accent}"/>`;
    case 'flame':
      return `<path d="M50 18 Q66 36 62 50 Q70 44 70 34 Q84 54 72 72 Q62 84 50 84 Q34 84 28 70 Q22 54 34 42 Q34 52 40 56 Q36 36 50 18 Z" fill="${ink}"/>
        <path d="M50 50 Q60 60 56 72 Q50 78 44 72 Q40 62 50 50 Z" fill="${accent}"/>`;
    case 'bolt':
      return `<path d="M58 12 L28 56 L46 56 L38 88 L72 40 L54 40 L64 12 Z" fill="${ink}" stroke="${accent}" stroke-width="2.5" stroke-linejoin="round"/>`;
    case 'star':
      return `<path d="M50 18 L58 40 L82 41 L63 55 L70 79 L50 65 L30 79 L37 55 L18 41 L42 40 Z" fill="${ink}" stroke="${accent}" stroke-width="2.5"/>`;
    case 'anchor':
      return `<g stroke="${ink}" stroke-width="6" fill="none" stroke-linecap="round"><circle cx="50" cy="24" r="7"/><path d="M50 31 L50 80"/><path d="M36 42 L64 42"/><path d="M24 60 Q28 80 50 80 Q72 80 76 60"/></g>`;
    case 'wing':
      return `<path d="M18 62 Q30 30 82 24 Q72 34 76 36 Q64 40 70 44 Q58 48 62 52 Q50 56 54 60 Q40 66 18 62 Z" fill="${ink}"/><path d="M18 62 Q40 70 60 64" stroke="${accent}" stroke-width="3" fill="none"/>`;
    case 'mountain':
      return `<path d="M12 76 L38 34 L50 52 L62 30 L88 76 Z" fill="${ink}"/><path d="M38 34 L45 45 L38 42 L31 46 Z M62 30 L70 43 L62 40 L55 44 Z" fill="${accent}"/>`;
    case 'skull':
      return `<path d="M30 46 Q30 22 50 22 Q70 22 70 46 Q70 58 62 62 L62 72 L38 72 L38 62 Q30 58 30 46 Z" fill="${ink}"/>
        <circle cx="42" cy="46" r="6" fill="${accent}"/><circle cx="58" cy="46" r="6" fill="${accent}"/><path d="M50 54 L46 60 L54 60 Z" fill="${accent}"/>`;
    // ---- Opponent signature emblems ----
    case 'tiger':
      return `<path d="M24 34 Q22 22 32 24 L40 30 Q50 26 60 30 L68 24 Q78 22 76 34 Q82 46 76 60 Q68 78 50 80 Q32 78 24 60 Q18 46 24 34 Z" fill="${ink}"/>
        <path d="M50 30 L46 40 L54 40 Z M30 46 L40 48 M30 54 L40 54 M70 46 L60 48 M70 54 L60 54" stroke="${accent}" stroke-width="3.5" fill="${accent}"/>
        <ellipse cx="41" cy="52" rx="4" ry="5" fill="#fff"/><ellipse cx="59" cy="52" rx="4" ry="5" fill="#fff"/>
        <circle cx="41" cy="53" r="2" fill="#111"/><circle cx="59" cy="53" r="2" fill="#111"/>
        <path d="M44 66 L50 70 L56 66" stroke="${accent}" stroke-width="3" fill="none"/>`;
    case 'lion': {
      let rays = '';
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const x1 = 50 + Math.cos(a) * 22, y1 = 52 + Math.sin(a) * 22;
        const x2 = 50 + Math.cos(a + 0.2) * 36, y2 = 52 + Math.sin(a + 0.2) * 36;
        const x3 = 50 + Math.cos(a + 0.39) * 22, y3 = 52 + Math.sin(a + 0.39) * 22;
        rays += `M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} L${x3.toFixed(1)} ${y3.toFixed(1)} Z `;
      }
      return `<path d="${rays}" fill="${ink}"/><circle cx="50" cy="52" r="20" fill="${accent}"/>
        <circle cx="43" cy="48" r="2.6" fill="#111"/><circle cx="57" cy="48" r="2.6" fill="#111"/>
        <path d="M46 56 L54 56 L50 61 Z" fill="#111"/><path d="M44 64 Q50 68 56 64" stroke="#111" stroke-width="2" fill="none"/>`;
    }
    case 'knight':
      return `<path d="M30 80 L30 44 Q30 18 50 18 Q70 18 70 44 L70 80 Z" fill="${ink}"/>
        <rect x="34" y="42" width="32" height="5" fill="${accent}"/><rect x="34" y="51" width="32" height="3" fill="${accent}"/>
        <path d="M50 18 L50 80" stroke="${accent}" stroke-width="2"/><path d="M50 8 Q62 10 66 22 Q56 16 50 18 Z" fill="${accent}"/>`;
    case 'bear':
      return `<ellipse cx="50" cy="62" rx="18" ry="15" fill="${ink}"/>
        <ellipse cx="30" cy="40" rx="7" ry="9" fill="${ink}"/><ellipse cx="43" cy="32" rx="7" ry="9" fill="${ink}"/>
        <ellipse cx="57" cy="32" rx="7" ry="9" fill="${ink}"/><ellipse cx="70" cy="40" rx="7" ry="9" fill="${ink}"/>
        <path d="M40 60 L60 60 M50 52 L50 70" stroke="${accent}" stroke-width="2.2"/>`;
    case 'wave':
      return `<path d="M14 62 Q26 40 42 54 Q54 64 62 46 Q70 28 88 40 Q76 40 72 52 Q64 74 46 70 Q32 66 26 72 Q20 76 14 62 Z" fill="${ink}"/>
        <path d="M18 78 Q34 70 50 78 Q66 86 84 76" stroke="${accent}" stroke-width="4" fill="none"/>
        <circle cx="70" cy="30" r="5" fill="${accent}"/>`;
    case 'trees':
      return `<path d="M50 12 L72 46 L62 46 L78 70 L22 70 L38 46 L28 46 Z" fill="${ink}"/><rect x="45" y="70" width="10" height="14" fill="${accent}"/>
        <path d="M24 30 L34 48 L14 48 Z M76 30 L86 48 L66 48 Z" fill="${accent}"/>`;
    case 'ranger':
      return `<path d="M50 14 L60 40 L88 40 L66 56 L74 84 L50 68 L26 84 L34 56 L12 40 L40 40 Z" fill="${ink}"/>
        <circle cx="50" cy="52" r="10" fill="${accent}"/><circle cx="50" cy="52" r="5" fill="${ink}"/>`;
    default:
      return '';
  }
}

export function logoSVG(team, size = 64, opts = {}) {
  const logo = team.logo || { shape: 'circle', icon: 'ball' };
  const p = team.primary;
  const s = team.secondary;
  const ink = s;
  const accent = textOn(s) === '#ffffff' && textOn(p) === '#ffffff' ? '#ffffff' : shade(p, -0.35);
  const showText = logo.text !== false && opts.text !== false;
  const shape = SHAPES[logo.shape] || SHAPES.circle;
  const ring = logo.shape === 'roundel' ? `<circle cx="50" cy="50" r="38" fill="none" stroke="${s}" stroke-width="3"/>` : '';
  const iconScale = showText ? 0.78 : 0.95;
  const iconY = showText ? 2 : 2.5;
  const txt = showText
    ? `<text x="50" y="${logo.shape === 'pennant' ? 58 : 88}" text-anchor="middle" font-family="Impact, 'Arial Black', sans-serif" font-size="${logo.shape === 'pennant' ? 22 : 15}" fill="${textOn(p)}" stroke="${shade(p, -0.5)}" stroke-width="0.6" letter-spacing="1">${team.abbr || ''}</text>`
    : '';
  const iconG = logo.shape === 'pennant' && showText ? '' : `<g transform="translate(${50 - 50 * iconScale} ${iconY}) scale(${iconScale})">${icon(logo.icon, ink, accent)}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">
    <g fill="${shade(p, -0.45)}" transform="translate(2 3)">${shape}</g>
    <g fill="${p}" stroke="${s}" stroke-width="3.5">${shape}</g>${ring}${iconG}${txt}</svg>`;
}

export function logoDataURL(team, size = 256, opts) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(logoSVG(team, size, opts));
}
