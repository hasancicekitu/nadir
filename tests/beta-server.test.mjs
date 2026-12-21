// Beta backend (Task 8): validation, idempotent storage, rate limits, owner-only access and the
// calibration views, run against SQLite (D1 is SQLite) through the same handlers Pages runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { handleCollect, handleFeedback, handleAdmin, resetBurst, burstAllowed, safely } from '../beta/server/handler.js';
import { D1Sqlite } from '../beta/server/d1-sqlite.mjs';
import { validateEvent, validateBatch, EVENT_TYPES, LIMITS } from '../beta/server/schema.js';
import { randomId } from '../src/data/analytics.js';

const SCHEMA = fileURLToPath(new URL('../beta/schema.sql', import.meta.url));
const ORIGIN = 'https://nadir-beta.pages.dev';
const TOKEN = 'owner-token-0123456789-abcdefghijklmnop';
const CTX = { app: '0.2.0-beta.1', bank: 'staging-58eae3e64338', scoring: 'experimental/0.2.0-exp.3+757699d031da/default-policy', selection: 'balanced' };
const T0 = Date.UTC(2027, 0, 10, 12);

const fresh = (extra = {}) => ({ DB: new D1Sqlite().applySchema(SCHEMA), ADMIN_TOKEN: TOKEN, ...extra });
function req(path, { method = 'POST', body, headers = {}, raw } = {}) {
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers: { 'content-type': 'application/json', origin: ORIGIN, 'cf-connecting-ip': '203.0.113.7', ...headers },
    body: method === 'GET' || method === 'DELETE' ? undefined : raw ?? JSON.stringify(body),
  });
}
const post = async (env, body, opts = {}) => { const r = await handleCollect(req('/api/collect', { body, ...opts }), env, { now: opts.now ?? T0, rand: () => 1 }); return { status: r.status, body: await r.json() }; };
const fb = async (env, body, opts = {}) => { const r = await handleFeedback(req('/api/feedback', { body, ...opts }), env, { now: opts.now ?? T0, rand: () => 1 }); return { status: r.status, body: await r.json() }; };
const admin = async (env, path, { method = 'GET', token = TOKEN, body } = {}) => {
  const [action, qs = ''] = path.split('?');
  const r = await handleAdmin(req(`/api/admin/${action}${qs ? `?${qs}` : ''}`, { method, body, headers: token ? { authorization: `Bearer ${token}` } : {} }), env, action);
  return { status: r.status, body: await r.json() };
};
const ev = (type, gid, fields) => ({ id: randomId(), t: T0, type, gid, ...fields });
const batch = (sid, events) => ({ v: 1, sid, ctx: CTX, events });
const rows = async (env, sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results;

test.beforeEach(() => resetBurst());

// ───────────────────────────────────────────────────────────── validation
test('schema: every event type has a valid example; extra fields (typed text, device data) are refused', () => {
  const gid = randomId();
  const examples = {
    game_started: { mode: 'classic', length: 7, replay: false },
    replay_started: { mode: 'endless', length: null },
    question_shown: { round: 1, qid: 'il-herhangi', cat: 'iller', scope: 'turkey', kind: null },
    answer_rejected: { round: 1, qid: 'il-herhangi', attempt: 1, reason: 'miss', ms: 3200 },
    answer_accepted: { round: 1, qid: 'il-herhangi', attempt: 2, aid: '0a1b2c3d', via: 'fuzzy', tier: 4, points: 55, src: 'model', ms: 5100 },
    question_timeout: { round: 2, qid: 'ev-buzdolabi', attempts: 0 },
    game_completed: { rounds: 7, score: 300, correct: 6, timeouts: 1 },
    game_abandoned: { rounds: 3, open: true, end: 'quit' },
    feedback_submitted: { round: 1, qid: 'il-herhangi', fb: 'score' },
  };
  assert.deepEqual(Object.keys(examples).sort(), EVENT_TYPES.slice().sort());
  for (const [type, f] of Object.entries(examples)) assert.ok(validateEvent(ev(type, gid, f)).ok, type);
  const acc = ev('answer_accepted', gid, examples.answer_accepted);
  assert.equal(validateEvent({ ...acc, input: 'Ankara' }).error, 'unknown-field:input');
  assert.equal(validateEvent({ ...acc, userAgent: 'x' }).error, 'unknown-field:userAgent');
  assert.equal(validateEvent({ ...acc, points: 80 }).error, 'points');
  assert.equal(validateEvent({ ...acc, aid: 'Ankara' }).error, 'field:aid');
  assert.equal(validateEvent({ ...acc, qid: '../etc' }).error, 'field:qid');
  assert.equal(validateEvent({ ...acc, ms: -1 }).error, 'field:ms');
  assert.equal(validateEvent({ ...ev('game_completed', gid, examples.game_completed), correct: 9 }).error, 'totals');
  assert.equal(validateEvent({ ...acc, type: 'pageview' }).error, 'type');
  assert.equal(validateBatch({ v: 1, sid: randomId(), ctx: { ...CTX, ip: '1.2.3.4' }, events: [acc] }).error, 'ctx-field');
  assert.equal(validateBatch({ v: 1, sid: 'short', ctx: CTX, events: [acc] }).error, 'sid');
  assert.equal(validateBatch(batch(randomId(), Array.from({ length: LIMITS.maxEvents + 1 }, () => acc))).error, 'too-many-events');
});

// ───────────────────────────────────────────────────────────── collect
test('collect: stores valid events, drops invalid ones, ignores resent and semantic duplicates', async () => {
  const env = fresh();
  const sid = randomId();
  const gid = randomId();
  const shown = ev('question_shown', gid, { round: 1, qid: 'il-herhangi', cat: 'iller', scope: 'turkey', kind: null });
  const events = [ev('game_started', gid, { mode: 'classic', length: 7, replay: false }), shown, { ...shown, id: randomId(), input: 'x' }];
  let r = await post(env, batch(sid, events));
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.stored, r.body.rejected], [2, 1]);
  r = await post(env, batch(sid, events.slice(0, 2)));         // exact resend (network retry)
  assert.deepEqual([r.body.stored, r.body.duplicates], [0, 2]);
  r = await post(env, batch(sid, [{ ...shown, id: randomId() }])); // same round shown again under a new id
  assert.deepEqual([r.body.stored, r.body.duplicates], [0, 1]);
  const acc = { round: 1, qid: 'il-herhangi', aid: '0a1b2c3d', via: 'exact', tier: 2, points: 20, src: 'estimate', ms: 4000 };
  r = await post(env, batch(sid, [ev('answer_accepted', gid, { ...acc, attempt: 1 }), ev('answer_accepted', gid, { ...acc, attempt: 2 })]));
  assert.equal(r.body.stored, 1, 'at most one accepted answer per round');
  r = await post(env, batch(sid, [ev('answer_rejected', gid, { round: 1, qid: 'il-herhangi', attempt: 1, reason: 'miss', ms: 900 }),
    ev('answer_rejected', gid, { round: 1, qid: 'il-herhangi', attempt: 2, reason: 'miss', ms: 1900 }),
    ev('answer_rejected', gid, { round: 1, qid: 'il-herhangi', attempt: 2, reason: 'miss', ms: 1900 })]));
  assert.equal(r.body.stored, 2, 'one row per attempt number');
  const all = await rows(env, 'SELECT type, sid, round, received_at, app, bank, scoring, selection FROM events ORDER BY type');
  assert.equal(all.length, 5);
  assert.ok(all.every((x) => x.sid === sid && x.received_at === T0 && x.bank === CTX.bank && x.scoring === CTX.scoring));
  // the client IP is never stored
  const dump = JSON.stringify(await rows(env, 'SELECT * FROM events')) + JSON.stringify(await rows(env, 'SELECT * FROM limits'));
  assert.ok(!dump.includes('203.0.113.7'));
});

test('collect: refuses cross-site, wrong method, oversize, wrong type, broken JSON; no database → 503', async () => {
  const env = fresh();
  const body = batch(randomId(), [ev('game_started', randomId(), { mode: 'classic', length: 7, replay: false })]);
  assert.equal((await post(env, body, { headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await post(env, body, { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  assert.equal((await post(env, body, { headers: { origin: '' } })).status, 200, 'no Origin header (e.g. beacon on old browsers) is allowed');
  assert.equal((await handleCollect(req('/api/collect', { method: 'GET' }), env)).status, 405);
  assert.equal((await post(env, null, { raw: 'x'.repeat(LIMITS.maxBodyBytes + 1) })).status, 413);
  assert.equal((await post(env, body, { headers: { 'content-type': 'multipart/form-data' } })).status, 415);
  assert.equal((await post(env, null, { raw: '{not json' })).status, 400);
  assert.equal((await post(env, { ...body, v: 2 })).status, 400);
  assert.equal((await post({}, body)).status, 503);
  assert.equal((await post(fresh({ ALLOWED_ORIGINS: 'https://nadir.example' }), body, { headers: { origin: 'https://nadir.example' } })).status, 200);
});

test('storage failure (D1 outage or free-tier limit reached) answers a JSON 503, never an error page', async () => {
  const broken = { DB: { prepare() { throw new Error('D1_ERROR: daily limit exceeded'); }, batch() { throw new Error('D1_ERROR'); } }, ADMIN_TOKEN: TOKEN };
  const body = batch(randomId(), [ev('game_started', randomId(), { mode: 'classic', length: 7, replay: false })]);
  await assert.rejects(handleCollect(req('/api/collect', { body }), broken, { now: T0, rand: () => 1 }), 'the raw handler throws');
  for (const [h, path, b] of [[handleCollect, '/api/collect', body], [handleFeedback, '/api/feedback', { v: 1, id: randomId(), sid: null, ctx: CTX, kind: 'score', qid: 'il-turkiye', aid: '0a1b2c3d', tier: 3, direction: 'rarer' }]]) {
    const r = await safely(h)(req(path, { body: b }), broken, { now: T0, rand: () => 1 });
    assert.equal(r.status, 503);
    assert.equal(r.headers.get('content-type'), 'application/json; charset=utf-8');
    assert.deepEqual(await r.json(), { ok: false, error: 'storage-error' }, 'no error detail leaks');
  }
});

test('collect: per-session and global daily caps, IP burst limit (memory only)', async () => {
  const env = fresh({ SESSION_EVENTS_PER_DAY: '3', GLOBAL_EVENTS_PER_DAY: '5' });
  const sid = randomId();
  const two = () => batch(sid, [ev('game_started', randomId(), { mode: 'classic', length: 7, replay: false }), ev('game_started', randomId(), { mode: 'classic', length: 7, replay: false })]);
  assert.equal((await post(env, two())).status, 200);
  const r = await post(env, two());
  assert.equal(r.status, 429);
  assert.equal(r.body.error, 'session-cap');
  assert.equal((await post(env, two(), { now: T0 + 86_400_000 })).status, 200, 'a new day resets the session counter');
  const other = randomId();
  const r2 = await post(env, batch(other, [ev('game_started', randomId(), { mode: 'classic', length: 7, replay: false }), ev('game_started', randomId(), { mode: 'classic', length: 7, replay: false })]), { now: T0 + 86_400_000 });
  assert.equal(r2.status, 200);
  const r3 = await post(env, batch(randomId(), [ev('game_started', randomId(), { mode: 'classic', length: 7, replay: false }), ev('game_started', randomId(), { mode: 'classic', length: 7, replay: false })]), { now: T0 + 86_400_000 });
  assert.equal(r3.body.error, 'daily-cap', 'global cap keeps usage inside the free tier');
  resetBurst();
  let ok = 0;
  for (let i = 0; i < 70; i++) ok += burstAllowed('198.51.100.1', T0, 60) ? 1 : 0;
  assert.equal(ok, 60);
  assert.equal(burstAllowed('198.51.100.1', T0 + 61_000, 60), true, 'the window slides');
});

test('collect: housekeeping removes events past the retention window and old counters', async () => {
  const env = fresh({ RETENTION_DAYS: '30' });
  const sid = randomId();
  await post(env, batch(sid, [ev('game_started', randomId(), { mode: 'classic', length: 7, replay: false })]), { now: T0 });
  const later = T0 + 31 * 86_400_000;
  const r = await handleCollect(req('/api/collect', { body: batch(sid, [ev('game_started', randomId(), { mode: 'endless', length: null, replay: false })]) }), env, { now: later, rand: () => 0 });
  assert.equal(r.status, 200);
  const left = await rows(env, 'SELECT received_at FROM events');
  assert.deepEqual(left.map((x) => x.received_at), [later]);
  assert.ok((await rows(env, 'SELECT day FROM limits')).every((x) => x.day === new Date(later).toISOString().slice(0, 10)));
});

// ───────────────────────────────────────────────────────────── feedback
test('feedback: missing answers and score reports are stored once; contact details and links refused', async () => {
  const env = fresh();
  const sid = randomId();
  const miss = { v: 1, id: randomId(), sid, ctx: CTX, kind: 'missing_answer', qid: 'mutfak-icecek', text: '  Şalgam   suyu ', reason: 'miss' };
  let r = await fb(env, miss);
  assert.deepEqual([r.status, r.body.stored], [200, 1]);
  r = await fb(env, { ...miss, id: randomId(), text: 'şalgam suyu' });
  assert.equal(r.body.duplicate, true, 'same player, same question, same answer (case-folded)');
  const anon = { ...miss, id: randomId(), sid: null };
  assert.equal((await fb(env, anon)).body.stored, 1, 'allowed without analytics consent');
  const score = { v: 1, id: randomId(), sid, ctx: CTX, kind: 'score', qid: 'mutfak-icecek', aid: '0a1b2c3d', tier: 3, direction: 'more_common' };
  assert.equal((await fb(env, score)).body.stored, 1);
  assert.equal((await fb(env, { ...score, id: randomId(), direction: 'rarer' })).body.duplicate, true, 'one score report per answer and player');
  for (const [text, err] of [['ali@example.com', 'text-email'], ['bak www.site.com', 'text-url'], ['0532 123 45 67', 'text-digits'], ['<script>', 'text-markup'], ['x'.repeat(61), 'text-too-long'], ['   ', 'text-empty']]) {
    assert.equal((await fb(env, { ...miss, id: randomId(), text })).body.error, err, text);
  }
  assert.equal((await fb(env, { ...score, id: randomId(), direction: 'up' })).body.error, 'direction');
  assert.equal((await fb(env, { ...score, id: randomId(), extra: 1 })).body.error, 'unknown-field:extra');
  const stored = await rows(env, 'SELECT kind, text, direction, status FROM feedback ORDER BY kind, text');
  assert.deepEqual(stored, [
    { kind: 'missing_answer', text: 'Şalgam suyu', direction: null, status: 'new' },
    { kind: 'missing_answer', text: 'Şalgam suyu', direction: null, status: 'new' },
    { kind: 'score', text: null, direction: 'more_common', status: 'new' },
  ]);
});

test('feedback: per-question and per-session caps', async () => {
  const env = fresh({ QUESTION_FEEDBACK_PER_DAY: '2', SESSION_FEEDBACK_PER_DAY: '50' });
  const mk = (i) => ({ v: 1, id: randomId(), sid: null, ctx: CTX, kind: 'missing_answer', qid: 'mutfak-icecek', text: `cevap ${i}`, reason: 'miss' });
  assert.equal((await fb(env, mk(1))).status, 200);
  assert.equal((await fb(env, mk(2))).status, 200);
  const r = await fb(env, mk(3));
  assert.deepEqual([r.status, r.body.error], [429, 'question-cap']);
});

// ───────────────────────────────────────────────────────────── owner access
test('admin: invisible without the owner token; summary, export, deletion request, status', async () => {
  const env = fresh();
  for (const t of [null, 'wrong-token-0123456789-abcdefghijklmnop', TOKEN.slice(0, -1)]) {
    assert.equal((await admin(env, 'summary', { token: t })).status, 404);
  }
  assert.equal((await admin(fresh({ ADMIN_TOKEN: 'short' }), 'summary', { token: 'short' })).status, 404, 'a weak token disables the endpoints');
  const sidA = randomId();
  const sidB = randomId();
  const g = randomId();
  await post(env, batch(sidA, [ev('game_started', g, { mode: 'classic', length: 7, replay: false }), ev('question_shown', g, { round: 1, qid: 'il-herhangi', cat: 'iller', scope: 'turkey', kind: null })]));
  await post(env, batch(sidB, [ev('game_started', randomId(), { mode: 'endless', length: null, replay: false })]));
  await fb(env, { v: 1, id: randomId(), sid: sidA, ctx: CTX, kind: 'score', qid: 'il-herhangi', aid: '0a1b2c3d', tier: 1, direction: 'rarer' });
  let r = await admin(env, 'summary');
  assert.deepEqual([r.body.events.events, r.body.events.players, r.body.events.games], [3, 2, 2]);
  r = await admin(env, 'export?table=events&limit=2');
  assert.equal(r.body.rows.length, 2);
  assert.ok(r.body.next);
  const r2 = await admin(env, `export?table=events&limit=2&after=${encodeURIComponent(r.body.next)}`);
  assert.equal(r2.body.rows.length, 1);
  assert.equal(r2.body.next, null);
  const ids = new Set([...r.body.rows, ...r2.body.rows].map((x) => x.id));
  assert.equal(ids.size, 3);
  r = await admin(env, 'feedback');
  assert.equal(r.body.rows.length, 1);
  r = await admin(env, 'feedback-status', { method: 'POST', body: { id: r.body.rows[0].id, status: 'accepted' } });
  assert.equal(r.body.updated, 1);
  r = await admin(env, `session?sid=${sidA}`, { method: 'DELETE' });
  assert.deepEqual([r.body.events, r.body.feedback], [2, 1]);
  assert.equal((await admin(env, 'summary')).body.events.events, 1);
  assert.equal((await admin(env, 'session?sid=bad', { method: 'DELETE' })).status, 400);
  assert.equal((await admin(env, 'drop-tables')).status, 404);
});

// ───────────────────────────────────────────────────────────── calibration views
test('calibration views: displayed rounds are the denominator; first vs final answers; skipped rounds; no inflation', async () => {
  const env = fresh();
  const Q = 'mutfak-icecek';
  const A = '11111111';
  const B = '22222222';
  const shown = (g, round) => ev('question_shown', g, { round, qid: Q, cat: 'mutfak', scope: 'turkey', kind: null });
  const acc = (g, round, attempt, aid, tier = 2) => ev('answer_accepted', g, { round, qid: Q, attempt, aid, via: 'exact', tier, points: [0, 10, 20, 35, 55, 80, 100][tier], src: 'estimate', ms: 1000 * attempt });
  const rej = (g, round, attempt) => ev('answer_rejected', g, { round, qid: Q, attempt, reason: 'miss', ms: 500 * attempt });
  const p1 = randomId();
  const p2 = randomId();
  const g1 = randomId();
  const g2 = randomId();
  const g3 = randomId();
  // player 1, game 1: A on first try (round 1); B after one miss (round 2); timeout after 2 misses (round 3)
  await post(env, batch(p1, [ev('game_started', g1, { mode: 'classic', length: 5, replay: false }),
    shown(g1, 1), acc(g1, 1, 1, A), shown(g1, 2), rej(g1, 2, 1), acc(g1, 2, 2, B), shown(g1, 3), rej(g1, 3, 1), rej(g1, 3, 2),
    ev('question_timeout', g1, { round: 3, qid: Q, attempts: 2 })]));
  // player 1, game 2: the same events resent (retry) + A again on first try, then left mid-question (skipped)
  await post(env, batch(p1, [shown(g1, 1), acc(g1, 1, 1, A)]));
  await post(env, batch(p1, [ev('game_started', g2, { mode: 'endless', length: null, replay: true }), shown(g2, 1), acc(g2, 1, 1, A), shown(g2, 2), rej(g2, 2, 1),
    ev('game_abandoned', g2, { rounds: 1, open: true, end: 'quit' })]));
  // player 2: A, accepted on the third attempt
  await post(env, batch(p2, [ev('game_started', g3, { mode: 'classic', length: 7, replay: false }), shown(g3, 1), rej(g3, 1, 1), rej(g3, 1, 2), acc(g3, 1, 3, A, 3)]));

  const [qs] = await rows(env, 'SELECT * FROM v_question_stats WHERE qid = ?1', Q);
  assert.equal(qs.rounds_shown, 6);
  assert.equal(qs.accepted, 4);
  assert.equal(qs.timeouts, 1);
  assert.equal(qs.skipped, 1);
  assert.equal(qs.first_attempt_accepted, 2);
  assert.equal(qs.players, 2);
  assert.equal(qs.games, 3);
  assert.equal(qs.avg_attempts, Number(((1 + 2 + 2 + 1 + 1 + 3) / 6).toFixed(3)));
  const ans = await rows(env, 'SELECT aid, rounds_shown, final_count, first_count, final_freq, first_freq, players, tier_min, tier_max FROM v_answer_stats WHERE qid = ?1 ORDER BY aid', Q);
  assert.deepEqual(ans, [
    { aid: A, rounds_shown: 6, final_count: 3, first_count: 2, final_freq: 0.5, first_freq: 0.33333, players: 2, tier_min: 2, tier_max: 3 },
    { aid: B, rounds_shown: 6, final_count: 1, first_count: 0, final_freq: 0.16667, first_freq: 0, players: 1, tier_min: 2, tier_max: 2 },
  ]);
  const rounds = await rows(env, 'SELECT gid, round, outcome, attempts, first_outcome, first_reason, mode FROM v_rounds ORDER BY received_at, gid, round');
  assert.equal(rounds.length, 6);
  assert.ok(rounds.some((x) => x.outcome === 'skipped' && x.attempts === 1 && x.first_outcome === 'rejected' && x.mode === 'endless'));
  // owner endpoint serves the same numbers
  const r = await admin(env, `answers?qid=${Q}`);
  assert.equal(r.body.rows.length, 2);
  assert.equal((await admin(env, 'questions')).body.rows[0].rounds_shown, 6);
});
