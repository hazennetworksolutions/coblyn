// Achievements: short-term goals across the season. They live only in the browser (their own storage
// key, never in the save or on chain) and give no BLK, so the economy stays exactly the same.
// check(ctx) is pure: it reads the farm and a few one-off flags and says which goals are met.
import * as E from './economy.js?v=4';

const DAY = 86400000;

const installedCards = (st) => E.installed(st).map((id) => st.cards[id]).filter(Boolean);
const hasGen = (st, g) => installedCards(st).some((c) => E.card(c.t).gen >= g);
const valueAt = (st, name) => (st.value || 0) >= (E.BADGES.find((b) => b.name === name)?.min ?? Infinity);

// icon: one short glyph; group: shown together in the list
export const ACHIEVEMENTS = [
  // getting started
  { id: 'first-collect', group: 'Start', icon: '⛏', name: 'First haul', desc: 'Collect BLK for the first time', check: (c) => c.flags.collect },
  { id: 'second-card', group: 'Start', icon: '▣', name: 'Two is a farm', desc: 'Run two cards at once', check: (c) => installedCards(c.st).length >= 2 },
  { id: 'full-rig', group: 'Start', icon: '▦', name: 'Packed rig', desc: 'Fill every slot of a rig', check: (c) => c.st.rigs.some((r) => r.length && r.every((x) => x !== null)) },
  { id: 'offer', group: 'Start', icon: '%', name: 'Bargain hunter', desc: 'Buy a daily offer', check: (c) => (c.st.offersBought || []).length > 0 },
  // facilities
  { id: 'room-1', group: 'Facilities', icon: '⌂', name: 'Out of the bedroom', desc: 'Move to the Garage', check: (c) => c.st.room >= 1 },
  { id: 'room-2', group: 'Facilities', icon: '⌂', name: 'Shipping in', desc: 'Move to the Container Farm', check: (c) => c.st.room >= 2 },
  { id: 'room-3', group: 'Facilities', icon: '⌂', name: 'Forklift licence', desc: 'Move to the Warehouse', check: (c) => c.st.room >= 3 },
  { id: 'room-4', group: 'Facilities', icon: '⌂', name: 'Cold aisle', desc: 'Move to the Data Center', check: (c) => c.st.room >= 4 },
  { id: 'room-5', group: 'Facilities', icon: '❄', name: 'North of everything', desc: 'Move to the Arctic Hall', check: (c) => c.st.room >= 5 },
  { id: 'rigs-5', group: 'Facilities', icon: '▤', name: 'Rack and roll', desc: 'Own 5 rigs', check: (c) => c.st.rigs.length >= 5 },
  { id: 'cards-40', group: 'Facilities', icon: '▤', name: 'Forty strong', desc: 'Run 40 cards', check: (c) => installedCards(c.st).length >= 40 },
  { id: 'cards-100', group: 'Facilities', icon: '▤', name: 'Hundred-card hall', desc: 'Run 100 cards', check: (c) => installedCards(c.st).length >= 100 },
  { id: 'watch-48', group: 'Facilities', icon: '◔', name: 'Night shift', desc: 'Upgrade monitoring to 48 hours', check: (c) => E.watchHours(c.st) >= 48 },
  // cards
  { id: 'oc-max', group: 'Cards', icon: '⚡', name: 'Redline', desc: 'Overclock a card to the maximum', check: (c) => installedCards(c.st).some((x) => (x.oc || 0) >= E.OC.max) },
  { id: 'rgb', group: 'Cards', icon: '◈', name: 'Rainbow cooling', desc: 'Run an RGB card', check: (c) => installedCards(c.st).some((x) => x.rgb) },
  { id: 'gen-1', group: 'Cards', icon: '↑', name: 'Volt age', desc: 'Run a Volt card (2nd generation)', check: (c) => hasGen(c.st, 1) },
  { id: 'gen-2', group: 'Cards', icon: '↑', name: 'Eye of the storm', desc: 'Run a Storm card (3rd generation)', check: (c) => hasGen(c.st, 2) },
  { id: 'gen-3', group: 'Cards', icon: '✦', name: 'Quasar light', desc: 'Run a Quasar card (4th generation)', check: (c) => hasGen(c.st, 3) },
  { id: 'max-class', group: 'Cards', icon: '★', name: 'Max power', desc: 'Run a Max-class card', check: (c) => installedCards(c.st).some((x) => E.card(x.t).cls === 3) },
  // season
  { id: 'halving-1', group: 'Season', icon: '½', name: 'Halved, not stopped', desc: 'Keep mining through the first halving', check: (c) => c.day >= E.NET.halvingDays && c.st.lastClaim >= c.st.seasonStart + E.NET.halvingDays * DAY },
  { id: 'halving-3', group: 'Season', icon: '¼', name: 'Old hand', desc: 'Keep mining through the third halving', check: (c) => c.day >= 3 * E.NET.halvingDays && c.st.lastClaim >= c.st.seasonStart + 3 * E.NET.halvingDays * DAY },
  { id: 'badge-copper', group: 'Season', icon: '◎', name: 'On the ladder', desc: 'Reach the Copper badge', check: (c) => valueAt(c.st, 'Copper') },
  { id: 'badge-gold', group: 'Season', icon: '◎', name: 'Struck gold', desc: 'Reach the Gold badge', check: (c) => valueAt(c.st, 'Gold') },
  { id: 'badge-pearl', group: 'Season', icon: '◎', name: 'Pearl diver', desc: 'Reach the Pearl badge', check: (c) => valueAt(c.st, 'Pearl') },
  { id: 'season-done', group: 'Season', icon: '✓', name: 'Season veteran', desc: 'Finish a whole season', check: (c) => (c.st.history || []).length > 0 },
  // on chain
  { id: 'linked', group: 'On chain', icon: '⛓', name: 'On the record', desc: 'Link your Adena wallet', check: (c) => !!c.flags.linked },
  { id: 'chain-collect', group: 'On chain', icon: '⛓', name: 'Verified haul', desc: 'Record a Collect on Gno.land', check: (c) => c.flags.chainCollect },
];

// Ids of the achievements whose goal is met now. ctx: { st, day, flags }.
export function check(ctx) {
  const met = [];
  for (const a of ACHIEVEMENTS) {
    try {
      if (a.check(ctx)) met.push(a.id);
    } catch { /* a check never breaks the game */ }
  }
  return met;
}

// Stored as { id: unlock time (ms) }.
export function load(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch { return {}; }
}
export function store(key, got) {
  try { localStorage.setItem(key, JSON.stringify(got)); } catch { /* storage unavailable */ }
}
