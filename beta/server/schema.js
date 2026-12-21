// Playtest event and feedback schema (Nadir V0.2 beta). Pure: no I/O, runs in the Cloudflare
// Workers runtime and in Node (tests). The server accepts ONLY what is listed here; an event with
// an unknown or malformed field is dropped as a whole, so nothing extra (raw typed text, device
// details) can slip into the database.
//
// Envelope (POST /api/collect):
//   { v: 1, sid, ctx: { app, bank, scoring, selection }, events: [ { id, t, type, gid, ...fields } ] }
// Feedback (POST /api/feedback):
//   { v: 1, id, sid|null, ctx, kind: 'missing_answer'|'score', qid, ... }

import { cleanText, textKey, textProblem, REPORT_TEXT_MAX } from '../../src/core/reportText.js';

export { cleanText, textKey, textProblem };
export const SCHEMA_VERSION = 1;

export const LIMITS = {
  maxBodyBytes: 32 * 1024,
  maxEvents: 25,           // per request; keeps a D1 batch well under the per-invocation query cap
  maxFeedbackText: REPORT_TEXT_MAX,
};

const ID = /^[A-Za-z0-9_-]{16,40}$/;            // client-generated random ids (event, session, game)
const QID = /^[a-z0-9][a-z0-9-]{0,63}$/;        // bank question ids
const AID = /^[0-9a-f]{8}$/;                    // canonical answer id: answerKey(answer.text)
const CAT = /^[a-z0-9][a-z0-9-]{0,31}$/;
const VERSION = /^[A-Za-z0-9.+_:/-]{1,80}$/;

const int = (min, max) => (v) => Number.isInteger(v) && v >= min && v <= max;
const oneOf = (...xs) => (v) => xs.includes(v);
const re = (r) => (v) => typeof v === 'string' && r.test(v);
const bool = (v) => typeof v === 'boolean';
const nullable = (f) => (v) => v === null || f(v);

export const TIER_POINTS = { 1: 10, 2: 20, 3: 35, 4: 55, 5: 80, 6: 100 };

const F = {
  mode: oneOf('classic', 'endless'),
  length: nullable(int(1, 50)),          // Classic length; null for Endless
  replay: bool,
  round: int(1, 500),                    // 1-based position in the game
  qid: re(QID),
  cat: re(CAT),
  scope: nullable(oneOf('turkey', 'international', 'everyday')),
  kind: nullable(oneOf('association', 'factual', 'brand')),
  attempt: int(1, 100),                  // counted attempts only (repeats and empty input never count)
  reason: oneOf('miss', 'known-wrong', 'known-elsewhere', 'ambiguous', 'hint'),
  aid: re(AID),
  via: oneOf('exact', 'folded', 'inflected', 'fuzzy'),
  tier: int(1, 6),
  points: int(0, 100),
  src: oneOf('estimate', 'model', 'tier-estimate', 'players'),
  ms: int(0, 120_000),                   // game-clock ms since the question appeared (pauses excluded)
  attempts: int(0, 100),
  rounds: int(0, 500),
  score: int(0, 50_000),
  correct: int(0, 500),
  timeouts: int(0, 500),
  open: bool,                            // abandoned while a question was on screen (a skipped round)
  end: oneOf('quit', 'closed'),
  fb: oneOf('missing_answer', 'score'),
};

/** Required fields per event type (all listed fields are required; no others are allowed). */
export const EVENT_FIELDS = {
  game_started: ['mode', 'length', 'replay'],
  replay_started: ['mode', 'length'],
  question_shown: ['round', 'qid', 'cat', 'scope', 'kind'],
  answer_rejected: ['round', 'qid', 'attempt', 'reason', 'ms'],
  answer_accepted: ['round', 'qid', 'attempt', 'aid', 'via', 'tier', 'points', 'src', 'ms'],
  question_timeout: ['round', 'qid', 'attempts'],
  game_completed: ['rounds', 'score', 'correct', 'timeouts'],
  game_abandoned: ['rounds', 'open', 'end'],
  feedback_submitted: ['round', 'qid', 'fb'],
};

export const EVENT_TYPES = Object.keys(EVENT_FIELDS);
const COMMON = ['id', 't', 'type', 'gid'];

// Every event column in the database, in insert order (see beta/schema.sql).
export const EVENT_COLUMNS = ['id', 'sid', 'gid', 'type', 'client_ts', 'received_at', 'app', 'bank', 'scoring', 'selection',
  'mode', 'length', 'replay', 'round', 'qid', 'cat', 'scope', 'kind', 'attempt', 'reason', 'aid', 'via', 'tier', 'points',
  'src', 'ms', 'attempts', 'rounds', 'score', 'correct', 'timeouts', 'open', 'end_reason', 'fb_kind'];

const RENAME = { end: 'end_reason', fb: 'fb_kind', t: 'client_ts' };

/** Validate the envelope context. Returns { ok, ctx } or { ok: false, error }. */
export function validateCtx(ctx) {
  if (!ctx || typeof ctx !== 'object' || Array.isArray(ctx)) return { ok: false, error: 'ctx' };
  const keys = Object.keys(ctx);
  if (keys.some((k) => !['app', 'bank', 'scoring', 'selection'].includes(k))) return { ok: false, error: 'ctx-field' };
  for (const k of ['app', 'bank', 'scoring']) if (!re(VERSION)(ctx[k])) return { ok: false, error: `ctx-${k}` };
  if (!oneOf('balanced', 'legacy')(ctx.selection)) return { ok: false, error: 'ctx-selection' };
  return { ok: true, ctx: { app: ctx.app, bank: ctx.bank, scoring: ctx.scoring, selection: ctx.selection } };
}

/** Validate one event. Returns { ok: true, event } or { ok: false, error }. */
export function validateEvent(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return { ok: false, error: 'not-object' };
  const fields = EVENT_FIELDS[e.type];
  if (!fields) return { ok: false, error: 'type' };
  const allowed = new Set([...COMMON, ...fields]);
  for (const k of Object.keys(e)) if (!allowed.has(k)) return { ok: false, error: `unknown-field:${k}` };
  if (!re(ID)(e.id)) return { ok: false, error: 'id' };
  if (!re(ID)(e.gid)) return { ok: false, error: 'gid' };
  if (!int(1_600_000_000_000, 4_100_000_000_000)(e.t)) return { ok: false, error: 't' };
  for (const f of fields) {
    if (!(f in e)) return { ok: false, error: `missing:${f}` };
    if (!F[f](e[f])) return { ok: false, error: `field:${f}` };
  }
  if (e.type === 'answer_accepted' && TIER_POINTS[e.tier] !== e.points) return { ok: false, error: 'points' };
  if (e.type === 'game_completed' && e.correct + e.timeouts !== e.rounds) return { ok: false, error: 'totals' };
  return { ok: true, event: e };
}

/** Validate a whole /api/collect body (already parsed). Invalid events are dropped, not fatal. */
export function validateBatch(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'body' };
  if (body.v !== SCHEMA_VERSION) return { ok: false, error: 'version' };
  if (!re(ID)(body.sid)) return { ok: false, error: 'sid' };
  const c = validateCtx(body.ctx);
  if (!c.ok) return c;
  if (!Array.isArray(body.events) || body.events.length === 0) return { ok: false, error: 'events' };
  if (body.events.length > LIMITS.maxEvents) return { ok: false, error: 'too-many-events' };
  const events = [];
  const errors = [];
  const seen = new Set();
  for (const raw of body.events) {
    const r = validateEvent(raw);
    if (!r.ok) { errors.push(r.error); continue; }
    if (seen.has(raw.id)) continue; // duplicate inside one request
    seen.add(raw.id);
    events.push(raw);
  }
  return { ok: true, sid: body.sid, ctx: c.ctx, events, errors };
}

/** One database row (all EVENT_COLUMNS, missing ones null) for a validated event. */
export function eventRow(e, { sid, ctx, receivedAt }) {
  const row = Object.fromEntries(EVENT_COLUMNS.map((c) => [c, null]));
  Object.assign(row, { sid, received_at: receivedAt, ...ctx });
  for (const [k, v] of Object.entries(e)) row[RENAME[k] ?? k] = typeof v === 'boolean' ? (v ? 1 : 0) : v;
  return row;
}

// ── Feedback ────────────────────────────────────────────────────────────────

/** Validate a /api/feedback body. Returns { ok, row } or { ok: false, error }. */
export function validateFeedback(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { ok: false, error: 'body' };
  if (b.v !== SCHEMA_VERSION) return { ok: false, error: 'version' };
  const common = ['v', 'id', 'sid', 'ctx', 'kind', 'qid'];
  const extra = b.kind === 'missing_answer' ? ['text', 'reason'] : b.kind === 'score' ? ['aid', 'tier', 'direction'] : null;
  if (!extra) return { ok: false, error: 'kind' };
  for (const k of Object.keys(b)) if (![...common, ...extra].includes(k)) return { ok: false, error: `unknown-field:${k}` };
  if (!re(ID)(b.id)) return { ok: false, error: 'id' };
  if (!(b.sid === null || re(ID)(b.sid))) return { ok: false, error: 'sid' };
  const c = validateCtx(b.ctx);
  if (!c.ok) return c;
  if (!re(QID)(b.qid)) return { ok: false, error: 'qid' };
  const row = { id: b.id, sid: b.sid, kind: b.kind, qid: b.qid, aid: null, tier: null, direction: null, reason: null, text: null, text_key: '', ...c.ctx };
  if (b.kind === 'missing_answer') {
    const text = cleanText(b.text);
    const p = textProblem(text);
    if (p) return { ok: false, error: `text-${p}` };
    if (!F.reason(b.reason)) return { ok: false, error: 'reason' };
    Object.assign(row, { text, text_key: textKey(text), reason: b.reason });
  } else {
    if (!F.aid(b.aid)) return { ok: false, error: 'aid' };
    if (!F.tier(b.tier)) return { ok: false, error: 'tier' };
    if (!oneOf('rarer', 'more_common')(b.direction)) return { ok: false, error: 'direction' };
    Object.assign(row, { aid: b.aid, tier: b.tier, direction: b.direction });
  }
  return { ok: true, row };
}
