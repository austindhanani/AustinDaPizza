import { loadJSON, saveJSON } from './save.js';

// Redeem codes: each entry can grant a flat coin amount and/or unlock+equip
// specific shop items for free.
export const REDEEM_CODES = {
  '0308': { coins: 1_200_000_000 },
  AUSTIN: { coins: 200_000_000, items: ['boost_owner', 'fly_on'] },
};

function getRedeemed() {
  const list = loadJSON('redeemedCodes', []);
  return Array.isArray(list) ? list : [];
}

export function redeemCode(rawCode, coinBank, cosmetics) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { ok: false, reason: 'empty' };

  const def = REDEEM_CODES[code];
  if (!def) return { ok: false, reason: 'invalid' };

  const redeemed = getRedeemed();
  if (redeemed.includes(code)) return { ok: false, reason: 'used' };

  if (def.coins) coinBank.grant(def.coins);
  const grantedItems = [];
  for (const id of def.items || []) {
    const item = cosmetics.grantAndEquip(id);
    if (item) grantedItems.push(item);
  }

  redeemed.push(code);
  saveJSON('redeemedCodes', redeemed);

  return { ok: true, coins: def.coins || 0, items: grantedItems };
}
