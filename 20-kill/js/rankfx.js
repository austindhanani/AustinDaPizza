// Rank badges and the promotion animation, shared by menus and the in-match HUD.
import { rankBadge, rankLabel } from './data.js';
import { play } from './audio.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Small badge image; the name art from the chart where it exists, styled text for Unranked
export function badgeImg(rank, cls = 'rk-badge') {
  return `<img class="${cls}" src="${rankBadge(rank.id)}" alt="${esc(rank.name)} rank badge">`;
}
export function rankName(rank, cls = 'rk-name') {
  return rank.id === 'unranked'
    ? `<span class="${cls} rk-text" style="color:${rank.color}">UNRANKED</span>`
    : `<img class="${cls}" src="${rankLabel(rank.id)}" alt="${esc(rank.name)}">`;
}

// Full-screen promotion moment: rays, the new badge bursting in, PROMOTED and the rank name
export function showPromotion(rank, { rankedKills, inMatch = false } = {}) {
  document.querySelectorAll('.promo').forEach(e => e.remove());
  const el = document.createElement('div');
  el.className = 'promo' + (inMatch ? ' in-match' : '');
  el.style.setProperty('--rk', rank.color);
  el.innerHTML = `
    <div class="promo-rays"></div>
    <div class="promo-card">
      <div class="promo-title">PROMOTED!</div>
      <div class="promo-badge-wrap"><div class="promo-glow"></div>${badgeImg(rank, 'promo-badge')}</div>
      ${rankName(rank, 'promo-name')}
      ${rankedKills !== undefined ? `<div class="promo-kills">Ranked kills: ${rankedKills.toLocaleString('en-US')}</div>` : ''}
      ${inMatch ? '' : '<div class="promo-tap">Tap anywhere to continue</div>'}
    </div>`;
  document.body.appendChild(el);
  play('promote');
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 400); };
  if (!inMatch) el.addEventListener('click', close);
  setTimeout(close, inMatch ? 3000 : 4500);
}
