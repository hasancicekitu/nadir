// Shareable beta (Task 8): profile, build output, selection and scoring in the beta, analytics
// client (consent, duplicates, backend failure, reload), playtest events, player reports.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { BETA, RARITY, SELECTION, CONFIG, TIERS } from '../src/config.js';
import { BUILD } from '../src/build-info.js';
import { resolveProfile, scoringVersion } from '../src/data/profile.js';
import { resolveBank, resolveRarityMode, ExperimentalProvider, DEFAULT_POLICY, answerKey } from '../src/data/experimentalRarity.js';
import { resolveSelection } from '../src/data/selectionMode.js';
import { createConsent, createAnalytics, createReporter, randomId, CONSENT_KEY, OUTBOX_KEY } from '../src/data/analytics.js';
import { createPlaytest } from '../src/data/playtest.js';
import { createSelectionEngine } from '../src/core/selection.js';
import { createGame } from '../src/core/engine.js';
import { createMatcher, matcherConfig } from '../src/core/match.js';
import { mulberry32 } from '../src/core/rng.js';
import { createHistory } from '../src/data/history.js';
import { reportableAttempts, roundFeedbackHTML, privacyHTML, cleanUrl } from '../src/ui/betaText.js';
import { shareText } from '../src/ui/format.js';
import { validateBatch, validateEvent, validateFeedback } from '../beta/server/schema.js';
import { build, verify, moduleGraph, EXPECT } from '../tools/build-beta.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = mkdtempSync(join(tmpdir(), 'nadir-beta-'));
const built = build({ out: OUT, app: '0.2.0-beta.test' });
test.after(() => rmSync(OUT, { recursive: true, force: true }));

const info = built.build;
const readOut = (p) => readFileSync(join(OUT, p), 'utf8');
const shippedBank = (() => {
  const dir = join(OUT, info.bankUrl);
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  const questions = manifest.categories.flatMap((c) => JSON.parse(readFileSync(join(dir, 'questions', c.file), 'utf8')).questions.map((q) => ({ ...q, category: c.id })));
  return {
    manifest, questions,
    gazetteer: JSON.parse(readFileSync(join(dir, 'gazetteer.json'), 'utf8')).entries,
    selection: JSON.parse(readFileSync(join(dir, 'selection.json'), 'utf8')),
    dataset: JSON.parse(readFileSync(join(OUT, info.rarityUrl), 'utf8')),
  };
})();
const matcher = createMatcher({ questions: shippedBank.questions, gazetteer: shippedBank.gazetteer, config: matcherConfig(shippedBank.manifest) });
const provider = new ExperimentalProvider({ dataset: shippedBank.dataset, policy: { ...DEFAULT_POLICY, ...RARITY.policy } });

function memStorage({ fail = false } = {}) {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { if (fail) throw new Error('QuotaExceededError'); m.set(k, String(v)); }, removeItem: (k) => m.delete(k), raw: m };
}
let idn = 0;
const seqId = () => `id${String(++idn).padStart(20, '0')}`;
const CTX = { app: '0.2.0-beta.test', bank: 'staging-test', scoring: 'experimental/x/default-policy', selection: 'balanced' };

/** A fake endpoint: records envelopes and answers with the given status (or throws). */
function fakeFetch(statuses = [200]) {
  const calls = [];
  let i = 0;
  const f = async (url, init) => {
    const st = statuses[Math.min(i++, statuses.length - 1)];
    calls.push({ url, body: JSON.parse(init.body) });
    if (st === 'throw') throw new TypeError('Failed to fetch');
    return { ok: st >= 200 && st < 300, status: st };
  };
  f.calls = calls;
  return f;
}
const manualTimers = () => { const t = []; return { setTimer: (fn, ms) => { t.push({ fn, ms }); return t.length; }, clearTimer: () => {}, t }; };

// ───────────────────────────────────────────────────────────── configuration and fallback
test('beta profile: only a beta build stamp turns it on; the repository runs production', () => {
  assert.equal(BUILD, null, 'src/build-info.js in the repository must stay null');
  assert.equal(resolveProfile(null), null);
  assert.equal(resolveProfile({ profile: 'production' }), null);
  const p = resolveProfile(info);
  assert.equal(p.name, 'beta');
  assert.equal(p.label, 'NADİR V0.2 BETA');
  assert.deepEqual(p.bank, { name: 'staging', baseUrl: info.bankUrl });
  assert.deepEqual(p.rarity, { mode: 'experimental', dev: false });
  assert.deepEqual(p.selection, { mode: 'balanced', dev: false, includeIneligible: false });
  assert.equal(p.analytics.collect, './api/collect');
  assert.equal(p.contact, null, 'no contact is invented: the owner fills BETA.contact in');
  assert.equal(p.retentionDays, 180);
  // production defaults: unchanged, and still the fallback
  assert.equal(SELECTION.mode, 'legacy');
  assert.equal(RARITY.mode, 'classic');
  assert.deepEqual(RARITY.policy, {});
  assert.deepEqual(resolveBank(RARITY, { search: '', hostname: 'nadir.example' }), { name: 'production', baseUrl: './data/' });
  assert.equal(resolveSelection(SELECTION, RARITY, { search: '', hostname: 'nadir.example' }).mode, 'legacy');
  // URL parameters cannot reach the beta switches off a local host, and the beta ignores the URL entirely
  assert.equal(resolveRarityMode(RARITY, { search: '?dev&rarity=experimental', hostname: 'nadir.pages.dev' }).dev, false);
  assert.equal(scoringVersion('experimental', '0.2.0-exp.3'), 'experimental/0.2.0-exp.3/default-policy');
  assert.equal(scoringVersion('classic', '0.2.0-exp.3'), 'classic/editorial');
});

test('production page: no beta stylesheet, developer views only on demand', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  assert.ok(!html.includes('beta.css') && !html.includes('noindex'));
  const main = readFileSync(join(ROOT, 'src/main.js'), 'utf8');
  assert.ok(!/^import .*ui\/dev\.js/m.test(main), 'dev views are not statically imported');
  assert.ok(/rarity\.dev \? await import\('\.\/ui\/dev\.js'\)/.test(main));
  assert.ok(/profile \? \(await import\('\.\/ui\/beta\.js'\)\)/.test(main), 'beta UI only with the beta profile');
});

// ───────────────────────────────────────────────────────────── build output
test('beta build: ships only what the game needs, nothing internal', () => {
  const files = [];
  const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else files.push(relative(OUT, p).split('\\').join('/')); } };
  walk(OUT);
  const allowed = [/^index\.html$/, /^404\.html$/, /^robots\.txt$/, /^_headers$/, /^nomodule\.js$/, /^css\/[a-z]+\.css$/, /^fonts\/[\w.-]+\.(woff2|txt)$/,
    /^src\/[\w/-]+\.js$/, /^bank\/[0-9a-f]{12}\/(manifest|gazetteer|selection)\.json$/, /^bank\/[0-9a-f]{12}\/questions\/[a-z]+\.json$/, /^rarity\/[0-9a-f]{12}\.json$/];
  for (const f of files) assert.ok(allowed.some((r) => r.test(f)), `unexpected file in the beta: ${f}`);
  for (const bad of ['src/ui/dev.js', 'data/manifest.json', 'staging', 'pipeline', 'pilot', 'tests', 'tools', 'beta', 'package.json']) {
    assert.ok(!files.some((f) => f === bad || f.startsWith(`${bad}/`)), `${bad} must not ship`);
  }
  assert.ok(!files.some((f) => /\.md$|RAPOR|review|pending|sqlite/i.test(f)));
  // every shipped module is reachable from main.js, and every reachable one is shipped
  const graph = moduleGraph();
  assert.deepEqual(graph.skipped, ['src/ui/dev.js']);
  assert.deepEqual(files.filter((f) => f.startsWith('src/')).sort(), graph.slice().sort());
  // the shipped bank is the approved one, answers byte-identical; only question `meta` is dropped
  assert.equal(built.questions, EXPECT.questions);
  assert.equal(built.answers, EXPECT.answers);
  assert.equal(built.eligible, EXPECT.eligible);
  assert.deepEqual(verify(OUT), []);
  assert.ok(shippedBank.questions.every((q) => !('meta' in q)));
});

test('beta build: noindex everywhere, security headers, beta stamp, preloads', () => {
  const html = readOut('index.html');
  assert.match(html, /<meta name="robots" content="noindex, nofollow, noarchive">/);
  assert.match(html, /<title>Nadir · V0\.2 Beta<\/title>/);
  assert.match(html, /href="css\/beta\.css"/);
  assert.match(html, /<script nomodule src="nomodule\.js"><\/script>/);
  assert.ok(html.includes(`<link rel="preload" href="${info.bankUrl.slice(2)}manifest.json" as="fetch" type="application/json" crossorigin>`));
  assert.ok(html.includes('<link rel="modulepreload" href="src/build-info.js">'));
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html.replace(/xmlns="[^"]+"/g, '')), 'no external URL in the page');
  assert.equal(readOut('robots.txt').trim(), 'User-agent: *\nDisallow: /');
  const h = readOut('_headers');
  assert.match(h, /^\/\*\n {2}X-Robots-Tag: noindex/m);
  assert.match(h, /Content-Security-Policy: default-src 'self'; script-src 'self';/);
  assert.match(h, /connect-src 'self'/);
  assert.match(h, /\/bank\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
  assert.match(readOut('404.html'), /noindex/);
  const stamp = readOut('src/build-info.js');
  assert.match(stamp, /"profile": "beta"/);
  assert.equal(info.bank, `staging-${info.bankUrl.match(/bank\/([0-9a-f]{12})\//)[1]}`);
  assert.equal(info.rarityVersion, shippedBank.dataset.datasetVersion);
});

// ───────────────────────────────────────────────────────────── selection and scoring in the beta
test('beta selection: 226 questions in rotation; every length and Endless play correctly with experimental scoring', () => {
  const engine = createSelectionEngine({ questions: shippedBank.questions, meta: shippedBank.selection.questions });
  assert.equal(engine.eligible, 226);
  const ineligible = new Set(Object.entries(shippedBank.selection.questions).filter(([, m]) => !m.rotation.eligible).map(([id]) => id));
  const rand = mulberry32(8);
  const history = createHistory({ storage: memStorage(), key: SELECTION.memory.historyKey, limit: SELECTION.memory.fade });
  const scopes = { turkey: 0, international: 0, everyday: 0 };
  let association = 0;
  let rounds = 0;
  for (const length of [...SELECTION.lengths, ...SELECTION.lengths]) {
    const deck = engine.deck({ mode: 'classic', length, rand, history });
    const game = createGame({ mode: 'classic', deck, matcher, provider });
    let t = 0;
    let q = game.start(t);
    const ids = [];
    while (q) {
      ids.push(q.id);
      history.record(q.id);
      const m = shippedBank.selection.questions[q.id];
      scopes[m.scope] += 1; association += m.kind === 'association' ? 1 : 0; rounds += 1;
      const pick = q.answers[(ids.length * 13) % q.answers.length];
      const res = game.submit(pick.text, (t += 2000));
      assert.equal(res.kind, 'correct', `${q.id}: "${pick.text}" accepted`);
      const stat = provider.get(q, res.round.answerIndex);
      const tier = stat.tierId != null ? stat.tierId : TIERS.find((x) => stat.pct >= x.min && stat.pct < x.max).id;
      assert.equal(res.round.tier.id, tier);
      assert.equal(res.round.points, TIERS[tier - 1].points);
      q = game.next((t += 10));
    }
    assert.equal(ids.length, length);
    assert.equal(new Set(ids).size, length, 'no repeat inside a game');
    assert.ok(ids.every((id) => !ineligible.has(id)), 'rotation-ineligible questions never drawn');
    assert.equal(game.summary().maxScore, length * 100);
  }
  assert.ok(association >= 8, 'every game has an association question');
  for (const s of Object.keys(scopes)) assert.ok(scopes[s] / rounds > 0.2, `${s} present`);
  // Endless: 3 lives, ends after three timeouts, no repeats inside the run
  const deck = engine.deck({ mode: 'endless', rand, history });
  const game = createGame({ mode: 'endless', deck, matcher, provider });
  let t = 0;
  let q = game.start(t);
  const seen = new Set();
  for (let i = 0; i < 40 && q; i++) {
    assert.ok(!seen.has(q.id)); seen.add(q.id);
    if (i < 30) game.submit(q.answers[0].text, (t += 1000)); else game.tick((t += CONFIG.roundSeconds * 1000 + 1));
    q = game.next((t += 10));
  }
  assert.equal(game.state.lives, 0);
  assert.equal(game.state.rounds.length, 33);
});

test('beta scoring and matching are exactly the staging behaviour (fingerprint over all 30,796 answers)', () => {
  // Frozen before Task 8 (commit 8d990f3) with the staging bank, its matcher options and the
  // experimental provider with the default policy. The shipped (minified, meta-free) bank must agree.
  const h = createHash('sha256');
  let n = 0;
  for (const q of shippedBank.questions) {
    for (let i = 0; i < q.answers.length; i++) {
      const one = { next: (() => { let d = false; return () => (d ? null : (d = true, q)); })(), length: 1 };
      const g = createGame({ mode: 'classic', deck: one, matcher, provider });
      g.start(0);
      const r = g.submit(q.answers[i].text, 1000);
      h.update(`${JSON.stringify([q.id, i, r.kind, r.round?.answerIndex, r.round?.tier?.id, r.round?.points, r.round?.source])}\n`);
      n++;
    }
  }
  assert.equal(n, 30796);
  assert.equal(h.digest('hex').slice(0, 16), 'aa2f9960f1806d54');
});

test('canonical answer ids are unique inside every question', () => {
  for (const q of shippedBank.questions) {
    const keys = new Map();
    for (const a of q.answers) {
      const k = answerKey(a.text);
      assert.ok(!keys.has(k) || keys.get(k) === a.text, `${q.id}: ${k}`);
      keys.set(k, a.text);
    }
  }
});

// ───────────────────────────────────────────────────────────── consent
test('analytics: nothing is collected before or without consent', async () => {
  const storage = memStorage();
  const consent = createConsent({ storage, makeId: seqId });
  const fetchImpl = fakeFetch();
  const a = createAnalytics({ endpoint: '/api/collect', consent, ctx: CTX, storage, fetchImpl, makeId: seqId, ...manualTimers() });
  assert.equal(consent.state, 'unset');
  assert.equal(a.track('game_started', 'g'.repeat(22), { mode: 'classic', length: 7, replay: false }), null);
  consent.deny();
  assert.equal(consent.state, 'denied');
  assert.equal(consent.sid, null);
  assert.equal(a.track('game_started', 'g'.repeat(22), { mode: 'classic', length: 7, replay: false }), null);
  await a.flush();
  assert.equal(fetchImpl.calls.length, 0);
  assert.equal(storage.getItem(OUTBOX_KEY), null);
  // the choice survives a reload
  assert.equal(createConsent({ storage }).state, 'denied');
});

test('analytics: consent on → events sent with a random participant code; withdrawing forgets code and queue', async () => {
  const storage = memStorage();
  const consent = createConsent({ storage });
  const fetchImpl = fakeFetch();
  const timers = manualTimers();
  const a = createAnalytics({ endpoint: '/api/collect', consent, ctx: CTX, storage, fetchImpl, ...timers });
  consent.grant();
  assert.match(consent.sid, /^[A-Za-z0-9_-]{22}$/);
  const e = a.track('game_started', randomId(), { mode: 'endless', length: null, replay: false });
  assert.ok(validateEvent(e).ok, JSON.stringify(validateEvent(e)));
  assert.equal(a.pending, 1);
  assert.equal(timers.t.length, 1, 'a flush is scheduled, never run inline');
  await a.flush();
  assert.equal(fetchImpl.calls.length, 1);
  const body = fetchImpl.calls[0].body;
  assert.ok(validateBatch(body).ok);
  assert.equal(body.sid, consent.sid);
  assert.deepEqual(body.ctx, CTX);
  assert.equal(a.pending, 0);
  // withdraw
  a.track('game_started', randomId(), { mode: 'endless', length: null, replay: false });
  assert.equal(a.pending, 1);
  consent.deny();
  assert.equal(a.pending, 0);
  assert.equal(storage.getItem(OUTBOX_KEY), null);
  assert.equal(JSON.parse(storage.getItem(CONSENT_KEY)).sid, null);
  // granting again starts a NEW participant code
  const old = body.sid;
  consent.grant();
  assert.notEqual(consent.sid, old);
});

// ───────────────────────────────────────────────────────────── duplicates, failures, reload
test('analytics: every event once — concurrent flushes share one request, resends carry the same ids', async () => {
  const storage = memStorage();
  const consent = createConsent({ storage });
  consent.grant();
  let release;
  const gate = new Promise((r) => { release = r; });
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push(JSON.parse(init.body)); await gate; return { ok: true, status: 200 }; };
  const a = createAnalytics({ endpoint: '/api/collect', consent, ctx: CTX, storage, fetchImpl, ...manualTimers() });
  const gid = randomId();
  for (let i = 1; i <= 3; i++) a.track('question_shown', gid, { round: i, qid: 'il-herhangi', cat: 'iller', scope: 'turkey', kind: null });
  const p1 = a.flush();
  const p2 = a.flush();
  assert.equal(p1, p2, 'second flush joins the running one');
  release();
  await p1;
  assert.equal(calls.length, 1);
  assert.equal(calls[0].events.length, 3);
  assert.equal(new Set(calls[0].events.map((e) => e.id)).size, 3);
  await a.flush();
  assert.equal(calls.length, 1, 'nothing left to send');
});

test('analytics: backend down or missing never breaks the game and loses nothing it can keep', async () => {
  const storage = memStorage();
  const consent = createConsent({ storage });
  consent.grant();
  let clock = 1_800_000_000_000;
  const timers = manualTimers();
  const fetchImpl = fakeFetch(['throw', 503, 200]);
  const a = createAnalytics({ endpoint: '/api/collect', consent, ctx: CTX, storage, fetchImpl, now: () => clock, ...timers });
  const gid = randomId();
  a.track('game_started', gid, { mode: 'classic', length: 7, replay: false });
  let r = await a.flush();                   // network error
  assert.deepEqual(r, { sent: 0, pending: 1 });
  r = await a.flush();                       // too early: backoff, no request
  assert.equal(fetchImpl.calls.length, 1);
  clock += 5_000;
  r = await a.flush();                       // 503: still kept
  assert.equal(r.pending, 1);
  assert.equal(fetchImpl.calls.length, 2);
  clock += 10_000;
  r = await a.flush();                       // back up
  assert.deepEqual(r, { sent: 1, pending: 0 });
  assert.equal(fetchImpl.calls[0].body.events[0].id, fetchImpl.calls[2].body.events[0].id, 'same event id on every resend');

  // no backend at all (static host): 404 switches sending off for the page; tracking stays harmless
  const f404 = fakeFetch([404]);
  const b = createAnalytics({ endpoint: '/api/collect', consent, ctx: CTX, storage: memStorage(), fetchImpl: f404, ...manualTimers() });
  b.track('game_started', gid, { mode: 'classic', length: 7, replay: false });
  await b.flush();
  assert.equal(b.disabled, true);
  b.track('game_completed', gid, { rounds: 0, score: 0, correct: 0, timeouts: 0 });
  await b.flush();
  assert.equal(f404.calls.length, 1);

  // storage that throws (quota, blocked): tracking still returns events, never throws
  const c = createAnalytics({ endpoint: '/api/collect', consent, ctx: CTX, storage: memStorage({ fail: true }), fetchImpl: fakeFetch([200]), ...manualTimers() });
  assert.ok(c.track('game_started', gid, { mode: 'classic', length: 7, replay: false }));
  // a fetch that throws synchronously
  const d = createAnalytics({ endpoint: '/api/collect', consent, ctx: CTX, storage: memStorage(), fetchImpl: () => { throw new Error('boom'); }, ...manualTimers() });
  d.track('game_started', gid, { mode: 'classic', length: 7, replay: false });
  assert.deepEqual(await d.flush(), { sent: 0, pending: 1 });
});

test('analytics: the queue survives a reload, is capped, and an invalid batch is not retried forever', async () => {
  const storage = memStorage();
  const consent = createConsent({ storage });
  consent.grant();
  const gid = randomId();
  const a = createAnalytics({ endpoint: '/api/collect', consent, ctx: CTX, storage, fetchImpl: null, maxQueue: 5, ...manualTimers() });
  for (let i = 1; i <= 8; i++) a.track('question_shown', gid, { round: i, qid: 'il-herhangi', cat: 'iller', scope: 'turkey', kind: null });
  assert.equal(a.pending, 5, 'capped: the oldest are dropped');
  assert.equal(a.stats.dropped, 3);
  // "reload": a new page with the same storage sends what was queued
  const consent2 = createConsent({ storage });
  const f = fakeFetch([200]);
  const b = createAnalytics({ endpoint: '/api/collect', consent: consent2, ctx: { ...CTX, app: 'newer' }, storage, fetchImpl: f, ...manualTimers() });
  assert.equal(b.pending, 5);
  await b.flush();
  assert.equal(f.calls[0].body.ctx.app, CTX.app, 'queued events keep the build they were recorded under');
  assert.deepEqual(f.calls[0].body.events.map((e) => e.round), [4, 5, 6, 7, 8]);
  // 400 (rejected envelope) drops the batch instead of retrying
  const f400 = fakeFetch([400]);
  const c = createAnalytics({ endpoint: '/api/collect', consent: consent2, ctx: CTX, storage: memStorage(), fetchImpl: f400, ...manualTimers() });
  c.track('game_started', gid, { mode: 'classic', length: 7, replay: false });
  await c.flush();
  assert.equal(c.pending, 0);
  // page exit: beacon gets the queue, the outbox is kept (the server ignores what it already has)
  const sent = [];
  const e = createAnalytics({ endpoint: '/api/collect', consent: consent2, ctx: CTX, storage: memStorage(), fetchImpl: f, beacon: (u, body) => { sent.push(JSON.parse(body)); return true; }, ...manualTimers() });
  e.track('game_abandoned', gid, { rounds: 2, open: true, end: 'closed' });
  assert.equal(e.flushOnExit(), true);
  assert.equal(sent[0].events[0].type, 'game_abandoned');
  assert.equal(e.pending, 1);
});

// ───────────────────────────────────────────────────────────── playtest events from real games
function recorder() {
  const events = [];
  return { events, track: (type, gid, fields) => { const e = { id: randomId(), t: 1_800_000_000_000, type, gid, ...fields }; events.push(e); return e; } };
}

test('playtest events: displayed rounds, counted attempts only, first vs later attempts, canonical ids', () => {
  const engine = createSelectionEngine({ questions: shippedBank.questions, meta: shippedBank.selection.questions });
  const rec = recorder();
  const pt = createPlaytest({ analytics: rec, meta: shippedBank.selection.questions, makeId: randomId });
  const deck = engine.deck({ mode: 'classic', length: 5, rand: mulberry32(3), history: null });
  const game = createGame({ mode: 'classic', deck, matcher, provider });
  let t = 0;
  pt.gameStarted({ mode: 'classic', length: deck.length });
  let q = game.start(t);
  let round = 0;
  while (q) {
    round += 1;
    pt.questionShown(game.state);
    pt.questionShown(game.state); // a second render of the same question is not a second round
    if (round === 1) {
      for (const input of ['qqqzzzx', 'qqqzzzx', '', '   ', 'yyyxxxq']) { // repeat and empty input are not attempts
        const res = game.submit(input, (t += 500));
        pt.attempt(res, game.state);
      }
      const res = game.submit(q.answers[0].text, (t += 500));
      pt.attempt(res, game.state);
      pt.roundEnded(res.round, game.state);
      pt.roundEnded(res.round, game.state); // twice: still one outcome
    } else if (round === 2) {
      const r = game.tick((t += CONFIG.roundSeconds * 1000 + 5));
      pt.roundEnded(r, game.state);
    } else {
      const res = game.submit(q.answers[1].text, (t += 700));
      pt.roundEnded(res.round, game.state);
    }
    q = game.next((t += 10));
  }
  pt.gameCompleted(game.summary());
  pt.gameCompleted(game.summary());
  pt.gameAbandoned(game.state, 'closed'); // after completion: ignored
  const by = (type) => rec.events.filter((e) => e.type === type);
  assert.equal(by('game_started').length, 1);
  assert.equal(by('question_shown').length, 5);
  assert.deepEqual(by('question_shown').map((e) => e.round), [1, 2, 3, 4, 5]);
  assert.deepEqual(by('answer_rejected').map((e) => [e.round, e.attempt, e.reason]), [[1, 1, 'miss'], [1, 2, 'miss']]);
  const acc = by('answer_accepted');
  assert.equal(acc.length, 4);
  assert.deepEqual([acc[0].round, acc[0].attempt], [1, 3], 'accepted on the third counted attempt');
  assert.ok(acc.slice(1).every((e) => e.attempt === 1));
  assert.equal(by('question_timeout').length, 1);
  assert.equal(by('question_timeout')[0].round, 2);
  assert.equal(by('game_completed').length, 1);
  assert.equal(by('game_abandoned').length, 0);
  for (const e of acc) {
    const qq = shippedBank.questions.find((x) => x.id === e.qid);
    assert.ok(qq.answers.some((a) => answerKey(a.text) === e.aid));
  }
  for (const e of rec.events) assert.ok(validateEvent(e).ok, `${e.type}: ${JSON.stringify(validateEvent(e))}`);
  // no typed text anywhere
  assert.ok(!JSON.stringify(rec.events).includes('qqqzzzx'));
});

test('playtest events: quitting mid-question records a skipped round; replay is marked', () => {
  const engine = createSelectionEngine({ questions: shippedBank.questions, meta: shippedBank.selection.questions });
  const rec = recorder();
  const pt = createPlaytest({ analytics: rec, meta: shippedBank.selection.questions, makeId: randomId });
  const deck = engine.deck({ mode: 'classic', length: 7, rand: mulberry32(4), history: null });
  const game = createGame({ mode: 'classic', deck, matcher, provider });
  const gid1 = pt.gameStarted({ mode: 'classic', length: 7 });
  game.start(0);
  pt.questionShown(game.state);
  pt.gameAbandoned(game.state, 'quit');
  pt.gameAbandoned(game.state, 'closed');
  const ab = rec.events.filter((e) => e.type === 'game_abandoned');
  assert.deepEqual(ab.map((e) => [e.rounds, e.open, e.end]), [[0, true, 'quit']]);
  const gid2 = pt.gameStarted({ mode: 'classic', length: 7, replay: true });
  assert.notEqual(gid1, gid2);
  assert.deepEqual(rec.events.slice(-2).map((e) => [e.type, e.gid]), [['replay_started', gid2], ['game_started', gid2]]);
});

// ───────────────────────────────────────────────────────────── player reports
test('reports: only rejected attempts that look like answers; the preview shows exactly what is sent', () => {
  const attempts = [
    { input: 'Çay ', status: 'miss' }, { input: 'çay', status: 'known-elsewhere' }, { input: 'ali@example.com', status: 'miss' },
    { input: '0532 123 45 67', status: 'miss' }, { input: 'Ayr', status: 'hint' }, { input: 'www.site.com', status: 'miss' },
    { input: '<b>x</b>', status: 'miss' }, { input: 'Şalgam  suyu', status: 'ambiguous' },
  ];
  const r = reportableAttempts(attempts);
  assert.deepEqual(r.map((x) => x.text), ['çay', 'Şalgam suyu']);
  const q = shippedBank.questions[0];
  const html = roundFeedbackHTML({ result: 'timeout', question: { ...q, prompt: 'Bir <içecek> söyle.' } }, r);
  assert.ok(html.includes('Bu cevap kabul edilmeliydi.'));
  assert.ok(html.includes('Bir &lt;içecek&gt; söyle.'));
  assert.ok(html.includes('“Şalgam suyu”'));
  assert.ok(!html.includes('Bu cevabın puanı adil değil.'));
  const ok = roundFeedbackHTML({ result: 'correct', question: q, aid: 'abcdef01' }, []);
  assert.ok(ok.includes('Bu cevabın puanı adil değil.') && ok.includes('Daha nadir olmalıydı.') && ok.includes('Daha yaygın olmalıydı.'));
  const done = roundFeedbackHTML({ result: 'correct', question: q, aid: 'abcdef01' }, [], { reported: () => true });
  assert.ok(done.includes('bildirimin alındı') && !done.includes('bf-open'));
});

test('reports: sent once per question and answer, independent of analytics consent; failures are reported, not thrown', async () => {
  const storage = memStorage();
  const consent = createConsent({ storage });
  let clock = 1_800_000_000_000;
  const f = fakeFetch([200, 200, 429, 'throw']);
  const rep = createReporter({ endpoint: '/api/feedback', consent, ctx: CTX, storage, fetchImpl: f, now: () => clock });
  // analytics declined: the report still goes (the player pressed Send), without a participant code
  consent.deny();
  const missing = { kind: 'missing_answer', qid: 'mutfak-icecek', text: 'Şalgam suyu', textKey: 'şalgam suyu', reason: 'miss' };
  assert.deepEqual(await rep.send(missing), { ok: true, duplicate: false });
  const body = f.calls[0].body;
  assert.equal(body.sid, null);
  assert.equal(body.text, 'Şalgam suyu');
  assert.ok(validateFeedback(body).ok);
  assert.equal(rep.reported(missing), true);
  clock += 5000;
  assert.deepEqual(await rep.send(missing), { ok: true, duplicate: true });
  assert.equal(f.calls.length, 1, 'a duplicate is not sent again');
  // scoring feedback, with consent → participant code attached
  consent.grant();
  const score = { kind: 'score', qid: 'mutfak-icecek', aid: 'abcdef01', tier: 3, direction: 'rarer' };
  assert.deepEqual(await rep.send(score), { ok: true, duplicate: false });
  assert.equal(f.calls[1].body.sid, consent.sid);
  assert.ok(validateFeedback(f.calls[1].body).ok);
  // too fast
  assert.deepEqual(await rep.send({ ...score, aid: 'abcdef02' }), { ok: false, error: 'too-many' });
  clock += 5000;
  assert.deepEqual(await rep.send({ ...score, aid: 'abcdef02' }), { ok: false, error: 'too-many' }); // 429
  clock += 5000;
  assert.deepEqual(await rep.send({ ...score, aid: 'abcdef03' }), { ok: false, error: 'network' });
  // remembered across a reload
  const again = createReporter({ endpoint: '/api/feedback', consent, ctx: CTX, storage, fetchImpl: f, now: () => clock });
  assert.equal(again.reported(missing), true);
});

// ───────────────────────────────────────────────────────────── sharing and privacy text
test('sharing: the beta result text names no answer unless asked, and links the game', () => {
  const s = {
    mode: 'classic', length: 7, score: 245, rank: { title: 'Dalgıç' },
    rounds: [{ tier: TIERS[2] }, { tier: null }], deepest: { answer: { text: 'Şalgam suyu' }, tier: TIERS[2] },
  };
  const url = cleanUrl('https://nadir-beta.pages.dev/?x=1#y');
  assert.equal(url, 'https://nadir-beta.pages.dev/');
  const plain = shareText(s, TIERS, { includeAnswer: false, title: 'Nadir V0.2 Beta', url });
  assert.ok(!plain.includes('Şalgam'));
  assert.ok(plain.includes('En derin cevabım: Alacakaranlık'));
  assert.ok(plain.endsWith('\nhttps://nadir-beta.pages.dev/'));
  assert.ok(shareText(s, TIERS, { includeAnswer: true, title: 'Nadir V0.2 Beta', url }).includes('Şalgam suyu'));
  // production text unchanged
  assert.equal(shareText(s), 'Nadir — Klasik\n🪼⬛\n245 puan · Dalgıç\nEn derin cevabım: Şalgam suyu (Alacakaranlık)');
});

test('privacy notice: says what is and is not collected, retention, withdrawal; code only while on', () => {
  const off = privacyHTML({ state: 'unset', sid: null });
  for (const s of ['isteğe bağlıdır', 'katılımcı kodu', 'e-postan', 'IP adresin', 'Kabul edilmeyen cevaplarının metni', '180 gün', 'geri alabilirsin', 'Henüz seçmedin']) {
    assert.ok(off.includes(s), s);
  }
  assert.ok(!off.includes('pv-sid'));
  const on = privacyHTML({ state: 'granted', sid: 'abcDEF1234567890abcdef' });
  assert.ok(on.includes('abcDEF1234567890abcdef') && on.includes('Açık'));
  assert.ok(off.includes('oyunu seninle paylaşan kişi'), 'without a configured contact');
  assert.ok(privacyHTML({ state: 'unset', sid: null, contact: 'beta@<örnek>' }).includes('beta@&lt;örnek&gt;'), 'a configured contact is shown, escaped');
  assert.ok(BETA.label.includes('İ'), 'dotted capital İ in the label');
});
