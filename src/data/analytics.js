// Playtest analytics for the beta (opt-in). Browser-independent: storage, fetch, beacon and
// clock are injected, so the tests run it in Node.
//
// - Nothing is collected until the player agrees (consent 'granted'). 'unset' and 'denied' are off.
// - Events carry a random id: the server ignores an event it already has, so resending after a
//   network error never double-counts. Events wait in a small persisted outbox (localStorage),
//   are sent in batches at natural pauses, and are dropped once the server has answered.
// - Any failure (offline, backend missing, quota) is swallowed: the game never waits for or
//   breaks because of analytics. A missing backend (404/405) switches sending off for the page.

export const CONSENT_KEY = 'nadir.consent';
export const OUTBOX_KEY = 'nadir.outbox';
export const REPORTS_KEY = 'nadir.reports';

/** 128 random bits as base64url (22 characters). */
export function randomId(c = globalThis.crypto) {
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function readJson(storage, key) {
  try { const v = storage?.getItem(key); return v ? JSON.parse(v) : null; } catch { return null; }
}
function writeJson(storage, key, v) {
  try { storage?.setItem(key, JSON.stringify(v)); return true; } catch { return false; }
}
function remove(storage, key) {
  try { storage?.removeItem(key); } catch { /* ignore */ }
}

/**
 * The player's analytics choice, kept on this device.
 * state: 'unset' | 'granted' | 'denied'; sid: random participant code, only while granted.
 */
export function createConsent({ storage, makeId = randomId, today = () => new Date().toISOString().slice(0, 10) } = {}) {
  let cur = readJson(storage, CONSENT_KEY);
  if (!cur || cur.v !== 1 || !['granted', 'denied'].includes(cur.state) || (cur.state === 'granted' && !/^[A-Za-z0-9_-]{16,40}$/.test(cur.sid ?? ''))) {
    cur = { v: 1, state: 'unset', sid: null, at: null };
  }
  const listeners = new Set();
  const save = () => { writeJson(storage, CONSENT_KEY, cur); for (const f of listeners) f(cur.state); };
  return {
    get state() { return cur.state; },
    get sid() { return cur.state === 'granted' ? cur.sid : null; },
    grant() {
      if (cur.state !== 'granted') cur = { v: 1, state: 'granted', sid: makeId(), at: today() };
      save();
    },
    /** Declining (or withdrawing) forgets the participant code; queued events are discarded. */
    deny() {
      cur = { v: 1, state: 'denied', sid: null, at: today() };
      remove(storage, OUTBOX_KEY);
      save();
    },
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
  };
}

export function createAnalytics({
  endpoint, consent, ctx, storage = null, fetchImpl = null, beacon = null,
  now = () => Date.now(), makeId = randomId, setTimer = (f, ms) => setTimeout(f, ms), clearTimer = (t) => clearTimeout(t),
  batchSize = 25, maxQueue = 300, flushDelayMs = 4000, maxAgeMs = 7 * 86_400_000,
} = {}) {
  // outbox items: { sid, ctx, e } — the context travels with the event, so an event queued
  // under an older build is still sent with that build's versions.
  let queue = (readJson(storage, OUTBOX_KEY) ?? []).filter((x) => x && x.e && x.sid && x.ctx && now() - (x.e.t ?? 0) < maxAgeMs);
  let sending = null;
  let timer = null;
  let failures = 0;
  let retryAt = 0;
  let disabled = false;
  const stats = { tracked: 0, sent: 0, dropped: 0, failed: 0 };

  const persist = () => {
    if (queue.length > maxQueue) { stats.dropped += queue.length - maxQueue; queue = queue.slice(-maxQueue); }
    if (!writeJson(storage, OUTBOX_KEY, queue) && queue.length > 50) queue = queue.slice(-50); // quota: keep the newest
  };
  consent.onChange?.((state) => { if (state !== 'granted') { queue = []; clearTimer(timer); timer = null; } });

  const envelope = (items) => JSON.stringify({ v: 1, sid: items[0].sid, ctx: items[0].ctx, events: items.map((x) => x.e) });
  const groupKey = (x) => `${x.sid}|${x.ctx.app}|${x.ctx.bank}|${x.ctx.scoring}|${x.ctx.selection}`;
  function nextBatch() {
    if (!queue.length) return [];
    const k = groupKey(queue[0]);
    return queue.filter((x) => groupKey(x) === k).slice(0, batchSize);
  }

  function schedule(ms = flushDelayMs) {
    if (timer || disabled) return;
    timer = setTimer(() => { timer = null; api.flush(); }, ms);
  }

  async function sendOne(items) {
    let res;
    try {
      res = await fetchImpl(endpoint, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: envelope(items), keepalive: true, credentials: 'same-origin',
      });
    } catch {
      return 'retry';
    }
    if (res.status === 404 || res.status === 405 || res.status === 501) return 'disable';
    if (res.ok || res.status === 400 || res.status === 413) return 'done'; // stored, duplicate or unfixable: never resend
    return 'retry'; // 429, 5xx
  }

  const api = {
    get enabled() { return consent.state === 'granted'; },
    get pending() { return queue.length; },
    get disabled() { return disabled; },
    stats,

    /** Queue one event. Returns the event, or null when analytics is off. Never throws. */
    track(type, gid, fields = {}) {
      try {
        if (consent.state !== 'granted' || !consent.sid) return null;
        const e = { id: makeId(), t: now(), type, gid, ...fields };
        queue.push({ sid: consent.sid, ctx, e });
        stats.tracked += 1;
        persist();
        if (queue.length >= batchSize) schedule(0); else schedule();
        return e;
      } catch {
        return null;
      }
    },

    /** Send what is queued, batch by batch. Resolves (never rejects) when done or on failure. */
    flush() {
      if (sending) return sending;
      if (disabled || !fetchImpl || !queue.length || consent.state !== 'granted') return Promise.resolve({ sent: 0, pending: queue.length });
      if (now() < retryAt) { schedule(retryAt - now()); return Promise.resolve({ sent: 0, pending: queue.length }); }
      clearTimer(timer); timer = null;
      sending = (async () => {
        let sent = 0;
        try {
          for (let guard = 0; guard < 20 && queue.length; guard++) {
            const items = nextBatch();
            const outcome = await sendOne(items);
            if (outcome === 'disable') { disabled = true; break; }
            if (outcome === 'retry') {
              failures += 1; stats.failed += 1;
              retryAt = now() + Math.min(300_000, 2000 * 2 ** Math.min(failures, 8));
              schedule(retryAt - now());
              break;
            }
            failures = 0;
            const ids = new Set(items.map((x) => x.e.id));
            queue = queue.filter((x) => !ids.has(x.e.id));
            sent += items.length; stats.sent += items.length;
            persist();
          }
        } catch { /* never surface */ }
        sending = null;
        return { sent, pending: queue.length };
      })();
      return sending;
    },

    /**
     * The page is going away: hand the queue to sendBeacon. The outbox is kept, so if the beacon
     * is lost the events go again next visit and the server ignores the ones it already has.
     */
    flushOnExit() {
      try {
        if (disabled || !beacon || !queue.length || consent.state !== 'granted') return false;
        persist();
        let ok = true;
        const seen = new Set();
        for (const x of queue) {
          const k = groupKey(x);
          if (seen.has(k)) continue;
          seen.add(k);
          const items = queue.filter((y) => groupKey(y) === k).slice(-batchSize);
          ok = beacon(endpoint, envelope(items)) && ok;
        }
        return ok;
      } catch {
        return false;
      }
    },
  };
  return api;
}

/**
 * Voluntary player reports (missing answer, unfair score). Sent only when the player presses
 * "Gönder" after seeing the exact content; independent of analytics consent (the participant
 * code is attached only when analytics is on). One report per question+answer per device.
 */
export function createReporter({ endpoint, consent, ctx, storage = null, fetchImpl = null, now = () => Date.now(), makeId = randomId, minGapMs = 2000, maxPerDay = 30 } = {}) {
  const day = () => new Date(now()).toISOString().slice(0, 10);
  let log = readJson(storage, REPORTS_KEY);
  if (!log || log.v !== 1 || !Array.isArray(log.keys)) log = { v: 1, keys: [], day: day(), n: 0 };
  let last = 0;
  const keyOf = (r) => `${r.kind}|${r.qid}|${r.kind === 'score' ? r.aid : r.textKey}`;

  return {
    reported: (r) => log.keys.includes(keyOf(r)),
    /** r: { kind:'missing_answer', qid, text, textKey, reason } | { kind:'score', qid, aid, tier, direction } */
    async send(r) {
      if (log.keys.includes(keyOf(r))) return { ok: true, duplicate: true };
      if (log.day !== day()) { log.day = day(); log.n = 0; }
      if (log.n >= maxPerDay || now() - last < minGapMs) return { ok: false, error: 'too-many' };
      if (!fetchImpl) return { ok: false, error: 'offline' };
      last = now();
      const body = r.kind === 'score'
        ? { v: 1, id: makeId(), sid: consent.sid, ctx, kind: 'score', qid: r.qid, aid: r.aid, tier: r.tier, direction: r.direction }
        : { v: 1, id: makeId(), sid: consent.sid, ctx, kind: 'missing_answer', qid: r.qid, text: r.text, reason: r.reason };
      let res;
      try {
        res = await fetchImpl(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' });
      } catch {
        return { ok: false, error: 'network' };
      }
      if (!res.ok) return { ok: false, error: res.status === 429 ? 'too-many' : res.status === 400 ? 'invalid' : 'unavailable' };
      log.keys = [...log.keys, keyOf(r)].slice(-500);
      log.n += 1;
      writeJson(storage, REPORTS_KEY, log);
      return { ok: true, duplicate: false };
    },
  };
}
