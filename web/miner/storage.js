// Browser storage keys live under the "coblyn:" prefix. Saves written before the rename used an
// older prefix; this module moves them once, before any other module reads storage (app.js imports
// it first), so a player's farm, settings and backups carry over unchanged.
export const PREFIX = 'coblyn:';
const OLD_PREFIX = ['gno', 'game:'].join(''); // the prefix used before 2026-11-23

try {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(OLD_PREFIX)) keys.push(k);
  }
  for (const k of keys) {
    const next = PREFIX + k.slice(OLD_PREFIX.length);
    if (localStorage.getItem(next) === null) localStorage.setItem(next, localStorage.getItem(k));
    localStorage.removeItem(k);
  }
} catch { /* storage unavailable (private mode, blocked): nothing to move */ }
