// Christmas event: runs until 6:00 AM on 1 January 2027 (the player's local time).
// Afterwards the Christmas map and the Christmas Merch shop tab are gone; merch you bought
// stays in the shop's Backpack tab and can still be worn.
export const XMAS_END = new Date(2027, 0, 1, 6, 0, 0).getTime();
export const isXmas = () => Date.now() < XMAS_END;
export const themeNow = () => (isXmas() ? 'xmas' : 'normal');

// Time left, e.g. "37d 4h" / "5h 12m"
export function xmasLeft() {
  const ms = Math.max(0, XMAS_END - Date.now());
  const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return d ? `${d}d ${h % 24}h` : h ? `${h}h ${m % 60}m` : `${m}m`;
}
