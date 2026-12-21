// Question memory (Task 7): which questions this browser has shown recently. Local only.
//
// Stored under one localStorage key as { v, recent: [question ids, oldest first, at most `limit`],
// counts: { id: times shown } }. Question ids only: no answers, no personal data, no network.
// A question is recorded when it is DISPLAYED (the caller does that), so the unplayed rest of an
// abandoned game is never marked as seen.
//
// Storage that is missing, blocked, full, corrupted or from another version never breaks the game:
// the memory falls back to an in-memory copy and reports why in `status`.

export const HISTORY_VERSION = 1;
const MAX_COUNTS = 5000;
const ID = /^[a-z0-9-]{1,80}$/;

function browserStorage() {
  try {
    const s = globalThis.localStorage;
    if (!s) return null;
    const k = '__nadir_probe__';
    s.setItem(k, '1');
    s.removeItem(k);
    return s;
  } catch {
    return null; // disabled cookies, private mode, sandboxed iframe ...
  }
}

/** Validate a stored value. Returns { recent, counts } or a string reason. */
function parse(raw, limit) {
  if (raw == null) return 'empty';
  let o;
  try { o = JSON.parse(raw); } catch { return 'corrupt'; }
  if (!o || typeof o !== 'object') return 'corrupt';
  if (o.v !== HISTORY_VERSION) return 'outdated';
  if (!Array.isArray(o.recent) || !o.counts || typeof o.counts !== 'object' || Array.isArray(o.counts)) return 'corrupt';
  const recent = o.recent.filter((x) => typeof x === 'string' && ID.test(x)).slice(-limit);
  const counts = new Map();
  for (const [k, v] of Object.entries(o.counts)) if (ID.test(k) && Number.isInteger(v) && v > 0 && v < 1e7) counts.set(k, v);
  // entries that are not question ids are dropped; the rest of the memory is kept
  const dropped = Math.min(o.recent.length, limit) - recent.length + (Object.keys(o.counts).length - counts.size);
  return { recent, counts, repaired: dropped > 0 };
}

/**
 * @param {object} [o]
 * @param {Storage|null} [o.storage]  defaults to localStorage when usable; null = memory only
 * @param {string} [o.key]
 * @param {number} [o.limit]          rounds kept in `recent` (memory length)
 */
export function createHistory({ storage = browserStorage(), key = 'nadir.history', limit = 100 } = {}) {
  let recent = [], counts = new Map();
  let status = storage ? 'ok' : 'unavailable';
  let persistent = !!storage;
  let ages = null; // cache, rebuilt after each record

  if (storage) {
    let raw = null;
    try { raw = storage.getItem(key); } catch { status = 'unavailable'; persistent = false; }
    if (persistent) {
      const r = parse(raw, limit);
      if (typeof r === 'string') {
        status = r === 'empty' ? 'ok' : r;
        if (r !== 'empty') { try { storage.removeItem(key); } catch { /* ignore */ } }
      } else {
        ({ recent, counts } = r);
        if (r.repaired) { status = 'repaired'; save(); }
      }
    }
  }

  function save() {
    if (!persistent) return;
    try {
      if (counts.size > MAX_COUNTS) { // keep the most recent ones
        const keep = new Set(recent);
        for (const k of [...counts.keys()]) { if (counts.size <= MAX_COUNTS) break; if (!keep.has(k)) counts.delete(k); }
      }
      storage.setItem(key, JSON.stringify({ v: HISTORY_VERSION, recent, counts: Object.fromEntries(counts) }));
    } catch {
      persistent = false; // quota or blocked: keep going in memory
      status = 'unavailable';
    }
  }

  return {
    /** Record a question as displayed. */
    record(id) {
      if (typeof id !== 'string' || !ID.test(id)) return;
      recent.push(id);
      if (recent.length > limit) recent.splice(0, recent.length - limit);
      counts.set(id, (counts.get(id) ?? 0) + 1);
      ages = null;
      save();
    },
    /** id -> rounds since last shown (1 = the last displayed question). */
    ages() {
      if (!ages) {
        ages = new Map();
        for (let i = recent.length - 1; i >= 0; i--) if (!ages.has(recent[i])) ages.set(recent[i], recent.length - i);
      }
      return ages;
    },
    age(id) { return this.ages().get(id) ?? null; },
    count(id) { return counts.get(id) ?? 0; },
    recent: () => recent.slice(),
    clear() { recent = []; counts = new Map(); ages = null; save(); },
    get status() { return status; },
    get persistent() { return persistent; },
    get size() { return recent.length; },
  };
}
