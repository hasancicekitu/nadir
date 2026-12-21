// Playtest backend for the Nadir V0.2 beta: request handling for Cloudflare Pages Functions.
// Runtime-neutral (Request/Response/crypto from the platform), so the same code runs under
// Node in the tests. Storage is a D1 binding (env.DB); the tests pass a SQLite shim.
//
// Security model (see staging/RAPOR-8.md):
// - No credentials in the browser. The database is reachable only through these handlers;
//   there is no public read path. Owner endpoints need env.ADMIN_TOKEN (a Pages secret).
// - Strict validation (schema.js), body size and batch caps, idempotent inserts.
// - Rate limits: per session and per question per day (D1 counters), a global daily cap that
//   keeps usage inside the free tier, and a best-effort per-IP burst limit held only in memory
//   (IP addresses are never written anywhere).

import { LIMITS, EVENT_COLUMNS, validateBatch, eventRow, validateFeedback } from './schema.js';

export const DEFAULTS = {
  sessionEventsPerDay: 3000,   // about 35 long games a day for one player
  globalEventsPerDay: 15000,   // each event costs ~2 D1 row writes; free tier: 100,000 writes/day
  sessionFeedbackPerDay: 40,
  questionFeedbackPerDay: 300,
  globalFeedbackPerDay: 2000,
  burstPerMinute: 240,         // requests per IP per minute, per isolate (memory only); several players
                               // can share one address (home Wi-Fi, mobile carrier NAT)
  retentionDays: 180,
};

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex, nofollow',
  'x-content-type-options': 'nosniff',
};

export const json = (status, body, extra = {}) => new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...extra } });

/**
 * Wrap a handler so a storage failure (D1 outage, daily free-tier limit reached) answers a plain
 * JSON 503 instead of an error page. The client treats 503 as "try later"; gameplay never waits.
 */
export function safely(handler) {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch {
      return json(503, { ok: false, error: 'storage-error' }, { 'retry-after': '300' });
    }
  };
}

function cfg(env) {
  const n = (k, d) => (Number.isFinite(Number(env?.[k])) && Number(env[k]) > 0 ? Number(env[k]) : d);
  return {
    sessionEventsPerDay: n('SESSION_EVENTS_PER_DAY', DEFAULTS.sessionEventsPerDay),
    globalEventsPerDay: n('GLOBAL_EVENTS_PER_DAY', DEFAULTS.globalEventsPerDay),
    sessionFeedbackPerDay: n('SESSION_FEEDBACK_PER_DAY', DEFAULTS.sessionFeedbackPerDay),
    questionFeedbackPerDay: n('QUESTION_FEEDBACK_PER_DAY', DEFAULTS.questionFeedbackPerDay),
    globalFeedbackPerDay: n('GLOBAL_FEEDBACK_PER_DAY', DEFAULTS.globalFeedbackPerDay),
    burstPerMinute: n('BURST_PER_MINUTE', DEFAULTS.burstPerMinute),
    retentionDays: n('RETENTION_DAYS', DEFAULTS.retentionDays),
  };
}

const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);

// ── Burst limiter (memory only, per isolate; never persisted) ───────────────────────────
const burst = new Map();
export function burstAllowed(ip, now, perMinute) {
  if (!ip) return true;
  if (burst.size > 5000) burst.clear();
  const b = burst.get(ip);
  if (!b || now - b.start >= 60_000) { burst.set(ip, { start: now, n: 1 }); return true; }
  b.n += 1;
  return b.n <= perMinute;
}
export function resetBurst() { burst.clear(); }

/** Reject cross-site requests. Same-origin pages send an Origin equal to the request's. */
function sameOrigin(request, env) {
  const site = request.headers.get('sec-fetch-site');
  if (site && !['same-origin', 'none'].includes(site)) return false;
  const origin = request.headers.get('origin');
  if (!origin) return true;
  const own = new URL(request.url).origin;
  const extra = String(env?.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return origin === own || extra.includes(origin);
}

async function readJson(request) {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > LIMITS.maxBodyBytes) return { error: 413 };
  const type = (request.headers.get('content-type') ?? '').split(';')[0].trim();
  if (type && !['application/json', 'text/plain'].includes(type)) return { error: 415 };
  const text = await request.text();
  if (new TextEncoder().encode(text).length > LIMITS.maxBodyBytes) return { error: 413 };
  try { return { body: JSON.parse(text) }; } catch { return { error: 400 }; }
}

/** Add n to a daily counter; returns the new total for today. */
async function bump(db, key, day, n) {
  const r = await db.prepare(
    `INSERT INTO limits (key, day, n) VALUES (?1, ?2, ?3)
     ON CONFLICT(key) DO UPDATE SET n = CASE WHEN limits.day = excluded.day THEN limits.n + excluded.n ELSE excluded.n END,
                                    day = excluded.day
     RETURNING n`).bind(key, day, n).first();
  return r?.n ?? n;
}

async function peek(db, key, day) {
  const r = await db.prepare('SELECT n FROM limits WHERE key = ?1 AND day = ?2').bind(key, day).first();
  return r?.n ?? 0;
}

/** Occasional housekeeping: old counters and events past the retention window. */
async function housekeeping(db, now, c, rand = Math.random) {
  if (rand() > 0.01) return;
  const today = dayOf(now);
  await db.batch([
    db.prepare('DELETE FROM limits WHERE day < ?1').bind(today),
    db.prepare('DELETE FROM events WHERE received_at < ?1').bind(now - c.retentionDays * 86_400_000),
    db.prepare('DELETE FROM feedback WHERE received_at < ?1').bind(now - c.retentionDays * 86_400_000),
  ]);
}

function guard(request, env, now, c) {
  if (request.method !== 'POST') return json(405, { ok: false, error: 'method' }, { allow: 'POST' });
  if (!env?.DB) return json(503, { ok: false, error: 'storage-unavailable' });
  if (!sameOrigin(request, env)) return json(403, { ok: false, error: 'origin' });
  if (!burstAllowed(request.headers.get('cf-connecting-ip'), now, c.burstPerMinute)) {
    return json(429, { ok: false, error: 'rate' }, { 'retry-after': '60' });
  }
  return null;
}

const INSERT_EVENT = `INSERT OR IGNORE INTO events (${EVENT_COLUMNS.join(', ')}) VALUES (${EVENT_COLUMNS.map((_, i) => `?${i + 1}`).join(', ')})`;

/** POST /api/collect */
export async function handleCollect(request, env, { now = Date.now(), rand } = {}) {
  const c = cfg(env);
  const blocked = guard(request, env, now, c);
  if (blocked) return blocked;
  const { body, error } = await readJson(request);
  if (error) return json(error, { ok: false, error: 'body' });
  const v = validateBatch(body);
  if (!v.ok) return json(400, { ok: false, error: v.error });
  if (!v.events.length) return json(200, { ok: true, stored: 0, duplicates: 0, rejected: v.errors.length, errors: v.errors.slice(0, 5) });

  const db = env.DB;
  const day = dayOf(now);
  const n = v.events.length;
  if ((await peek(db, `g:${day}`, day)) + n > c.globalEventsPerDay) return json(429, { ok: false, error: 'daily-cap' }, { 'retry-after': '3600' });
  if ((await peek(db, `s:${v.sid}`, day)) + n > c.sessionEventsPerDay) return json(429, { ok: false, error: 'session-cap' }, { 'retry-after': '3600' });

  const stmt = db.prepare(INSERT_EVENT);
  const rows = v.events.map((e) => eventRow(e, { sid: v.sid, ctx: v.ctx, receivedAt: now }));
  const results = await db.batch(rows.map((r) => stmt.bind(...EVENT_COLUMNS.map((k) => r[k]))));
  const stored = results.reduce((s, r) => s + (r?.meta?.changes ?? 0), 0);
  if (stored) {
    await bump(db, `g:${day}`, day, stored);
    await bump(db, `s:${v.sid}`, day, stored);
  }
  await housekeeping(db, now, c, rand);
  // The client drops the whole batch on 200: stored, already stored or invalid (never retried).
  return json(200, { ok: true, stored, duplicates: n - stored, rejected: v.errors.length, errors: v.errors.slice(0, 5) });
}

/** POST /api/feedback */
export async function handleFeedback(request, env, { now = Date.now(), rand } = {}) {
  const c = cfg(env);
  const blocked = guard(request, env, now, c);
  if (blocked) return blocked;
  const { body, error } = await readJson(request);
  if (error) return json(error, { ok: false, error: 'body' });
  const v = validateFeedback(body);
  if (!v.ok) return json(400, { ok: false, error: v.error });

  const db = env.DB;
  const day = dayOf(now);
  const r = v.row;
  if ((await peek(db, `fg:${day}`, day)) >= c.globalFeedbackPerDay) return json(429, { ok: false, error: 'daily-cap' }, { 'retry-after': '3600' });
  if ((await peek(db, `fq:${r.qid}`, day)) >= c.questionFeedbackPerDay) return json(429, { ok: false, error: 'question-cap' }, { 'retry-after': '3600' });
  if (r.sid && (await peek(db, `fs:${r.sid}`, day)) >= c.sessionFeedbackPerDay) return json(429, { ok: false, error: 'session-cap' }, { 'retry-after': '3600' });

  const res = await db.prepare(
    `INSERT OR IGNORE INTO feedback (id, sid, kind, qid, aid, tier, direction, reason, text, text_key, app, bank, scoring, selection, received_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)`)
    .bind(r.id, r.sid, r.kind, r.qid, r.aid, r.tier, r.direction, r.reason, r.text, r.text_key, r.app, r.bank, r.scoring, r.selection, now).run();
  const stored = res?.meta?.changes ?? 0;
  if (stored) {
    await bump(db, `fg:${day}`, day, 1);
    await bump(db, `fq:${r.qid}`, day, 1);
    if (r.sid) await bump(db, `fs:${r.sid}`, day, 1);
  }
  await housekeeping(db, now, c, rand);
  return json(200, { ok: true, stored, duplicate: stored === 0 });
}

// ── Owner endpoints: GET/DELETE /api/admin/<action>, Authorization: Bearer <ADMIN_TOKEN> ──

async function sha256(s) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
}

/** Constant-time token check. Disabled (false) unless ADMIN_TOKEN is set and at least 32 chars. */
export async function isOwner(request, env) {
  const token = String(env?.ADMIN_TOKEN ?? '');
  if (token.length < 32) return false;
  const given = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const [a, b] = await Promise.all([sha256(given), sha256(token)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

const SID = /^[A-Za-z0-9_-]{16,40}$/;
const QID = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** /api/admin/<action>; action is the path after /api/admin/. */
export async function handleAdmin(request, env, action) {
  // Unknown to anyone without the token: same answer whether or not the endpoint exists.
  if (!env?.DB || !(await isOwner(request, env))) return json(404, { ok: false, error: 'not-found' });
  const db = env.DB;
  const url = new URL(request.url);
  const q = (k) => url.searchParams.get(k);
  const all = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;

  if (request.method === 'GET' && action === 'summary') {
    const [events] = await all('SELECT COUNT(*) AS events, COUNT(DISTINCT sid) AS players, COUNT(DISTINCT gid) AS games, MIN(received_at) AS first, MAX(received_at) AS last FROM events');
    const byType = await all('SELECT type, COUNT(*) AS n FROM events GROUP BY type ORDER BY type');
    const feedback = await all('SELECT kind, status, COUNT(*) AS n FROM feedback GROUP BY kind, status ORDER BY kind, status');
    return json(200, { ok: true, events, byType, feedback });
  }
  if (request.method === 'GET' && action === 'questions') {
    return json(200, { ok: true, rows: await all('SELECT * FROM v_question_stats ORDER BY rounds_shown DESC, qid') });
  }
  if (request.method === 'GET' && action === 'answers') {
    const qid = q('qid');
    if (qid && !QID.test(qid)) return json(400, { ok: false, error: 'qid' });
    const rows = qid
      ? await all('SELECT * FROM v_answer_stats WHERE qid = ?1 ORDER BY final_count DESC, aid', qid)
      : await all('SELECT * FROM v_answer_stats ORDER BY qid, final_count DESC, aid');
    return json(200, { ok: true, rows });
  }
  if (request.method === 'GET' && action === 'feedback') {
    const status = q('status') ?? 'new';
    return json(200, { ok: true, rows: await all('SELECT * FROM feedback WHERE status = ?1 ORDER BY qid, kind, received_at', status) });
  }
  if (request.method === 'GET' && action === 'export') {
    // Paged raw export: ?table=events|feedback&after=<received_at>:<id>&limit=<=5000
    const table = q('table') === 'feedback' ? 'feedback' : 'events';
    const limit = Math.min(Math.max(Number(q('limit')) || 1000, 1), 5000);
    const [ts, id] = String(q('after') ?? '0:').split(':');
    const rows = await all(`SELECT * FROM ${table} WHERE (received_at > ?1) OR (received_at = ?1 AND id > ?2) ORDER BY received_at, id LIMIT ?3`, Number(ts) || 0, id ?? '', limit);
    const last = rows.at(-1);
    return json(200, { ok: true, table, rows, next: rows.length === limit && last ? `${last.received_at}:${last.id}` : null });
  }
  if (request.method === 'DELETE' && action === 'session') {
    // A player's deletion request: they read their participant code from the privacy dialog.
    const sid = q('sid');
    if (!sid || !SID.test(sid)) return json(400, { ok: false, error: 'sid' });
    const [e, f] = await db.batch([
      db.prepare('DELETE FROM events WHERE sid = ?1').bind(sid),
      db.prepare('DELETE FROM feedback WHERE sid = ?1').bind(sid),
    ]);
    return json(200, { ok: true, events: e?.meta?.changes ?? 0, feedback: f?.meta?.changes ?? 0 });
  }
  if (request.method === 'POST' && action === 'feedback-status') {
    const { body } = await readJson(request);
    const ok = body && typeof body.id === 'string' && ['new', 'accepted', 'rejected', 'duplicate'].includes(body.status);
    if (!ok) return json(400, { ok: false, error: 'body' });
    const r = await db.prepare('UPDATE feedback SET status = ?1 WHERE id = ?2').bind(body.status, body.id).run();
    return json(200, { ok: true, updated: r?.meta?.changes ?? 0 });
  }
  return json(404, { ok: false, error: 'not-found' });
}
