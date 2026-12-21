// Question selection (Task 7): content mix, session limits, memory, relaxation, flag, metadata.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadBank } from '../tools/check-bank.mjs';
import { buildSelection, parseSelection, validateSelection } from '../tools/build-selection.mjs';
import { createSelectionEngine, composition, everydaySplit, limitsFor, memoryWeight, SCOPES, RELAX_ORDER } from '../src/core/selection.js';
import { createHistory, HISTORY_VERSION } from '../src/data/history.js';
import { resolveSelection } from '../src/data/selectionMode.js';
import { createDeck } from '../src/core/selector.js';
import { createGame } from '../src/core/engine.js';
import { createMatcher, matcherConfig } from '../src/core/match.js';
import { EstimateProvider } from '../src/data/popularity.js';
import { mulberry32 } from '../src/core/rng.js';
import { SELECTION, RARITY } from '../src/config.js';

const STAGING = fileURLToPath(new URL('../staging/bank/', import.meta.url));
const skip = !existsSync(`${STAGING}selection.json`) && 'no staging selection (node tools/stage-bank.mjs)';
const stage = skip ? null : await loadBank(STAGING);
const sel = skip ? null : JSON.parse(readFileSync(`${STAGING}selection.json`, 'utf8'));
const engine = skip ? null : createSelectionEngine({ questions: stage.questions, meta: sel.questions });
const M = (id) => sel.questions[id];

/** In-memory Storage double; `fail` makes setItem throw (quota / blocked). */
function memStorage(init = {}, { fail = false, failGet = false } = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k) => { if (failGet) throw new Error('blocked'); return m.has(k) ? m.get(k) : null; },
    setItem: (k, v) => { if (fail) throw new Error('QuotaExceededError'); m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
    raw: m,
  };
}
const play = (deck, history) => { const ids = []; let q; while ((q = deck.next())) { ids.push(q.id); history?.record(q.id); } return ids; };

// ---------------------------------------------------------------- composition and limits
test('composition: exact 7-question probabilities and expected counts for every length', () => {
  const rand = mulberry32(1);
  const seen = {};
  const N = 40000;
  for (let i = 0; i < N; i++) { const c = composition(7, rand); const k = SCOPES.map((s) => c[s]).join('/'); seen[k] = (seen[k] ?? 0) + 1; }
  assert.deepEqual(Object.keys(seen).sort(), ['2/2/3', '2/3/2', '3/2/2']);
  assert.ok(Math.abs(seen['3/2/2'] / N - 0.45) < 0.01, `${seen['3/2/2']}`);
  assert.ok(Math.abs(seen['2/3/2'] / N - 0.45) < 0.01, `${seen['2/3/2']}`);
  assert.ok(Math.abs(seen['2/2/3'] / N - 0.10) < 0.01, `${seen['2/2/3']}`);
  for (const n of [5, 7, 10, 15, 1, 2, 3, 100]) {
    const sum = Object.fromEntries(SCOPES.map((s) => [s, 0]));
    for (let i = 0; i < 20000; i++) { const c = composition(n, rand); assert.equal(SCOPES.reduce((a, s) => a + c[s], 0), n); for (const s of SCOPES) sum[s] += c[s]; }
    for (const s of SCOPES) assert.ok(Math.abs(sum[s] / 20000 / n - SELECTION.shares[s]) < 0.01, `${n} ${s}`);
    if (n >= 4) for (let i = 0; i < 200; i++) { const c = composition(n, rand); for (const s of SCOPES) assert.ok(c[s] >= 1, `${n}: every scope present`); }
  }
});

test('limits scale with game length (7 = 2 sports, 1 history, 1 geography)', () => {
  assert.deepEqual(limitsFor(7).topic, { spor: 2, tarih: 1, cografya: 1 });
  assert.equal(limitsFor(7).subcategory, 1);
  assert.deepEqual(limitsFor(5).topic, { spor: 1, tarih: 1, cografya: 1 });
  assert.deepEqual(limitsFor(10).topic, { spor: 3, tarih: 1, cografya: 1 });
  assert.deepEqual(limitsFor(15).topic, { spor: 4, tarih: 2, cografya: 2 });
  assert.equal(limitsFor(15).subcategory, 2);
});

test('memory weight: recent rounds excluded, fading over 100, unseen preferred', () => {
  const m = SELECTION.memory;
  assert.ok(memoryWeight(1, 1, m) < 0.01 && memoryWeight(30, 1, m) < 0.011);
  assert.ok(Math.abs(memoryWeight(31, 1, m) - m.floor) < 0.02);
  assert.ok(memoryWeight(60, 1, m) < memoryWeight(90, 1, m));
  assert.equal(memoryWeight(100, 3, m), 1);
  assert.equal(memoryWeight(null, 2, m), 1);
  assert.equal(memoryWeight(null, 0, m), m.unseenBoost);
});

// ---------------------------------------------------------------- the real staging metadata
test('selection metadata: built from the reviewed source, one row per staging question, up to date', { skip }, async () => {
  const { file, errors, summary } = await buildSelection(STAGING, { write: false });
  assert.deepEqual(errors, []);
  assert.equal(file, readFileSync(`${STAGING}selection.json`, 'utf8'), 'staging/bank/selection.json is stale: node tools/build-selection.mjs');
  assert.equal(summary.questions, stage.questions.length);
  assert.equal(stage.questions.length, 231);
  assert.deepEqual(engine.missing, []);
  for (const q of stage.questions) {
    const m = M(q.id);
    assert.ok(SCOPES.includes(m.scope), q.id);
    if (q.meta?.contentScope) assert.equal(m.scope, q.meta.contentScope, `${q.id}: scope agrees with the bank`);
    assert.equal(m.category, q.category);
  }
  const inel = Object.entries(sel.questions).filter(([, m]) => !m.rotation.eligible).map(([id]) => id).sort();
  assert.deepEqual(inel, ['oyun-gta', 'oyun-lol', 'oyun-minecraft', 'oyun-valorant', 'spor-dk-ulke']);
  assert.equal(engine.eligible, 226);
});

test('accessibility is editorial, not derived from answer counts', { skip }, () => {
  // pool size and accessibility are not the same ranking
  const rows = stage.questions.map((q) => ({ n: q.answers.length, a: M(q.id).access }));
  const big = rows.filter((r) => r.n >= 200), small = rows.filter((r) => r.n < 60);
  assert.ok(big.some((r) => r.a < 3) && small.some((r) => r.a === 3), 'large pools are not automatically accessible');
});

// ---------------------------------------------------------------- engine behaviour on the real bank
test('classic sessions: all lengths, no duplicates, every scope, limits, no same-topic neighbours', { skip }, () => {
  for (const n of SELECTION.lengths) {
    const history = createHistory({ storage: null });
    const lim = limitsFor(n);
    for (let g = 0; g < 300; g++) {
      const deck = engine.deck({ mode: 'classic', length: n, rand: mulberry32(1000 * n + g), history });
      assert.equal(deck.length, n);
      const ids = play(deck, history);
      assert.equal(ids.length, n);
      assert.equal(new Set(ids).size, n, 'no repeats in a session');
      const ms = ids.map(M);
      for (const s of SCOPES) assert.ok(ms.some((m) => m.scope === s), `${n}: ${s} present`);
      const comp = deck.plan.composition;
      for (const s of SCOPES) assert.equal(ms.filter((m) => m.scope === s).length, comp[s]);
      for (const [t, v] of Object.entries(lim.topic)) assert.ok(ms.filter((m) => m.topic === t).length <= v, `${n}: ${t}`);
      for (let i = 1; i < ms.length; i++) {
        assert.notEqual(ms[i].topic, ms[i - 1].topic);
        assert.notEqual(ms[i].subcategory, ms[i - 1].subcategory);
        assert.ok(!ms[i].related.includes(ms[i - 1].subcategory) && !ms[i - 1].related.includes(ms[i].subcategory), 'related topics not adjacent');
      }
      for (const id of ids) assert.ok(M(id).rotation.eligible, `${id} is rotation-eligible`);
      assert.ok(deck.diagnostics.every((d) => d.relaxationLevel === 0));
    }
  }
});

test('memory: nothing shown in the last 30 rounds comes back; seeded runs are reproducible', { skip }, () => {
  const history = createHistory({ storage: null });
  const all = [];
  for (let g = 0; g < 60; g++) all.push(...play(engine.deck({ mode: 'classic', length: 7, rand: mulberry32(g), history }), history));
  for (let i = 0; i < all.length; i++) { const back = all.slice(Math.max(0, i - 30), i); assert.ok(!back.includes(all[i]), `round ${i}: ${all[i]}`); }
  const a = engine.deck({ mode: 'classic', length: 10, rand: mulberry32(42), history: null }).plan.questions.map((q) => q.id);
  const b = engine.deck({ mode: 'classic', length: 10, rand: mulberry32(42), history: null }).plan.questions.map((q) => q.id);
  assert.deepEqual(a, b);
});

test('endless: rolling mix, never ends, rolling limits and memory', { skip }, () => {
  const history = createHistory({ storage: null });
  const deck = engine.deck({ mode: 'endless', rand: mulberry32(5), history });
  assert.equal(deck.length, Infinity);
  const ids = [];
  for (let i = 0; i < 1400; i++) { const q = deck.next(); assert.ok(q); ids.push(q.id); history.record(q.id); }
  const share = (s) => ids.filter((id) => M(id).scope === s).length / ids.length;
  for (const s of SCOPES) assert.ok(Math.abs(share(s) - SELECTION.shares[s]) < 0.01, `${s} ${share(s)}`);
  // no repeat until a scope's whole pool has been used (45 international questions ≈ 128 rounds)
  assert.equal(new Set(ids.slice(0, 120)).size, 120);
  for (let i = 1; i < ids.length; i++) assert.notEqual(M(ids[i]).topic, M(ids[i - 1]).topic);
  for (let i = 0; i < ids.length; i++) assert.ok(!ids.slice(Math.max(0, i - 30), i).includes(ids[i]));
});

test('rotation: ineligible questions are never drawn, but the developer override can draw them', { skip }, () => {
  const inel = new Set(['spor-dk-ulke', 'oyun-lol', 'oyun-valorant', 'oyun-minecraft', 'oyun-gta']);
  const dev = createSelectionEngine({ questions: stage.questions, meta: sel.questions, includeIneligible: true });
  assert.equal(dev.eligible, 231);
  let devHits = 0;
  for (let g = 0; g < 400; g++) {
    for (const q of engine.deck({ mode: 'classic', length: 15, rand: mulberry32(g) }).plan.questions) assert.ok(!inel.has(q.id));
    const d = dev.deck({ mode: 'classic', length: 15, rand: mulberry32(g) });
    devHits += d.plan.questions.filter((q) => inel.has(q.id)).length;
    for (const x of d.diagnostics) assert.equal(x.rotationOverride, inel.has(x.id));
  }
  assert.ok(devHits > 0);
});

test('abandoned session: only displayed questions enter the memory', { skip }, () => {
  const history = createHistory({ storage: memStorage() });
  const deck = engine.deck({ mode: 'classic', length: 7, rand: mulberry32(9), history });
  const plan = deck.plan.questions.map((q) => q.id);
  for (let i = 0; i < 3; i++) history.record(deck.next().id); // player leaves after three questions
  assert.deepEqual(history.recent(), plan.slice(0, 3));
  for (const id of plan.slice(3)) assert.equal(history.age(id), null);
  // the next game may use the unplayed ones, but not the three shown
  const next = engine.deck({ mode: 'classic', length: 7, rand: mulberry32(10), history }).plan.questions.map((q) => q.id);
  for (const id of plan.slice(0, 3)) assert.ok(!next.includes(id));
});

// ---------------------------------------------------------------- relaxation on small / restricted pools
function toyBank(n, { scopes = SCOPES, topic = (i) => `t${i}`, sub = (i) => `s${i}` } = {}) {
  const questions = [], meta = {};
  for (let i = 0; i < n; i++) {
    const id = `toy-${i}`;
    questions.push({ id, prompt: `Soru ${i}`, category: `c${i % 3}`, answers: [] });
    meta[id] = { scope: scopes[i % scopes.length], topic: topic(i), subcategory: sub(i), related: [], pool: null, access: 2, specialist: 1, creative: 2, rotation: { eligible: true } };
  }
  return { questions, meta };
}

test('small pools always terminate; relaxations are recorded in the documented order', () => {
  // 3 questions, 7 slots: uniqueness is the last thing given up
  const t = toyBank(3);
  const e = createSelectionEngine(t);
  const d = e.deck({ mode: 'classic', length: 7, rand: mulberry32(1) });
  assert.equal(d.length, 7);
  assert.deepEqual(new Set(d.plan.questions.slice(0, 3).map((q) => q.id)).size, 3, 'first three are unique');
  assert.ok(d.diagnostics.slice(3).every((x) => x.relaxationLevel > 0));
  // one scope only: the scope plan is relaxed, uniqueness is kept while possible
  const one = toyBank(10, { scopes: ['turkey'] });
  const d1 = createSelectionEngine(one).deck({ mode: 'classic', length: 7, rand: mulberry32(2) });
  assert.equal(new Set(d1.plan.questions.map((q) => q.id)).size, 7);
  assert.ok(d1.diagnostics.some((x) => x.relaxed.includes('scope')));
  assert.ok(d1.diagnostics.every((x) => !x.relaxed.includes('unique')));
  // all questions share a topic: topic limits/adjacency relaxed before scope or uniqueness
  const same = toyBank(12, { topic: () => 'spor', sub: (i) => `s${i % 2}` });
  const d2 = createSelectionEngine(same).deck({ mode: 'classic', length: 7, rand: mulberry32(3) });
  assert.equal(new Set(d2.plan.questions.map((q) => q.id)).size, 7);
  for (const x of d2.diagnostics) for (const r of x.relaxed) assert.ok(RELAX_ORDER.indexOf(r) < RELAX_ORDER.indexOf('scope'), r);
  // nothing eligible: an empty deck, never an ineligible question
  const none = toyBank(4);
  for (const m of Object.values(none.meta)) m.rotation = { eligible: false, reason: 'x' };
  const d3 = createSelectionEngine(none).deck({ mode: 'classic', length: 7, rand: mulberry32(4) });
  assert.equal(d3.length, 0);
  assert.equal(d3.next(), null);
  // endless on a tiny pool keeps going
  const de = createSelectionEngine(toyBank(2)).deck({ mode: 'endless', rand: mulberry32(5) });
  for (let i = 0; i < 50; i++) assert.ok(de.next());
});

test('memory is relaxed only when nothing else is left', () => {
  const t = toyBank(9);
  const e = createSelectionEngine(t);
  const h = createHistory({ storage: null });
  for (const q of t.questions.slice(0, 6)) h.record(q.id);
  const d = e.deck({ mode: 'classic', length: 3, rand: mulberry32(6), history: h });
  for (const q of d.plan.questions) assert.equal(h.age(q.id), null, 'unshown questions first');
});

// ---------------------------------------------------------------- history storage
test('history: persists, caps at 100, and survives broken storage', () => {
  const st = memStorage();
  const h = createHistory({ storage: st });
  assert.equal(h.status, 'ok');
  for (let i = 0; i < 130; i++) h.record(`q-${i % 120}`);
  assert.equal(h.size, 100);
  assert.equal(h.age('q-9'), 1);
  assert.equal(h.count('q-5'), 2);
  const h2 = createHistory({ storage: st }); // "refresh"
  assert.deepEqual(h2.recent(), h.recent());
  assert.equal(h2.count('q-5'), 2);
  assert.ok(!/[@\s]/.test(st.raw.get('nadir.history')), 'only ids and numbers are stored');

  const corrupt = memStorage({ 'nadir.history': '{not json' });
  const hc = createHistory({ storage: corrupt });
  assert.equal(hc.status, 'corrupt'); assert.equal(hc.size, 0); assert.ok(!corrupt.raw.has('nadir.history'));
  hc.record('a-b'); assert.ok(corrupt.raw.has('nadir.history'), 'a fresh memory starts again');

  const old = memStorage({ 'nadir.history': JSON.stringify({ v: HISTORY_VERSION + 1, recent: ['x'], counts: {} }) });
  assert.equal(createHistory({ storage: old }).status, 'outdated');

  const shape = memStorage({ 'nadir.history': JSON.stringify({ v: HISTORY_VERSION, recent: 'x', counts: [] }) });
  assert.equal(createHistory({ storage: shape }).status, 'corrupt');

  const dirty = memStorage({ 'nadir.history': JSON.stringify({ v: HISTORY_VERSION, recent: ['ok-1', 42, '<script>', 'ok-2'], counts: { 'ok-1': 1, 'bad key': 3, 'ok-2': -1 } }) });
  const hd = createHistory({ storage: dirty });
  assert.equal(hd.status, 'repaired'); assert.deepEqual(hd.recent(), ['ok-1', 'ok-2']); assert.equal(hd.count('ok-2'), 0);

  const full = memStorage({}, { fail: true });
  const hf = createHistory({ storage: full });
  hf.record('a'); hf.record('b');
  assert.equal(hf.status, 'unavailable'); assert.equal(hf.persistent, false); assert.equal(hf.size, 2, 'memory keeps working');

  const blocked = createHistory({ storage: memStorage({}, { failGet: true }) });
  assert.equal(blocked.status, 'unavailable'); blocked.record('a'); assert.equal(blocked.age('a'), 1);

  const none = createHistory({ storage: null });
  assert.equal(none.status, 'unavailable'); none.record('a'); assert.equal(none.size, 1);
  none.record('Not An Id'); assert.equal(none.size, 1);
});

// ---------------------------------------------------------------- feature flag
test('flag: production keeps the legacy deck; staging and the dev switch use the new selection', () => {
  assert.equal(SELECTION.mode, 'legacy', 'production default stays legacy until Task 8');
  const r = (search, hostname = 'localhost', bankName = 'production') => resolveSelection(SELECTION, RARITY, { search, hostname, bankName });
  assert.equal(r('').mode, 'legacy');
  assert.equal(r('?selection=balanced', 'nadir.example').mode, 'legacy', 'players cannot switch');
  assert.equal(r('?dev&selection=balanced', 'nadir.example').mode, 'legacy', 'not on a public host');
  assert.equal(r('?dev&selection=balanced').mode, 'balanced');
  assert.equal(r('?dev&bank=staging', 'localhost', 'staging').mode, 'balanced');
  assert.equal(r('?dev&bank=staging&selection=legacy', 'localhost', 'staging').mode, 'legacy');
  assert.equal(r('?dev&rotation=all').includeIneligible, true);
  assert.equal(r('?rotation=all').includeIneligible, false);
  assert.equal(r('?rotation=all', 'nadir.example').includeIneligible, false);
});

// ---------------------------------------------------------------- the game engine with the new deck
test('game engine: length drives rounds, max score and the end of a Classic game; scoring unchanged', { skip }, () => {
  const matcher = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config: matcherConfig(stage.manifest) });
  for (const n of SELECTION.lengths) {
    const deck = engine.deck({ mode: 'classic', length: n, rand: mulberry32(n) });
    const g = createGame({ mode: 'classic', deck, matcher, provider: new EstimateProvider(), seed: n });
    let t = 0, q = g.start(t), rounds = 0;
    while (q) {
      if (rounds % 2 === 0) {
        const a = q.answers.find((x) => x.text?.length > 2);
        const r = g.submit(a.text, t + 1000);
        assert.equal(r.kind, 'correct', `${q.id}: ${a.text}`);
        assert.ok(r.round.points > 0);
      } else assert.ok(g.tick(t + 60_000));
      rounds++; t += 100_000;
      q = g.next(t);
    }
    assert.equal(rounds, n);
    assert.ok(g.isOver());
    assert.equal(g.summary().maxScore, n * 100);
  }
});

test('legacy deck is unchanged: 7 distinct categories on the production bank', async () => {
  const prod = await loadBank();
  const d = createDeck({ questions: prod.questions, mode: 'classic', rand: mulberry32(3) });
  const ids = play(d);
  assert.equal(ids.length, 7);
  const cats = ids.map((id) => prod.questions.find((q) => q.id === id).category);
  assert.equal(new Set(cats).size, 7);
});

test('share text names the game length only when it is not the default', async () => {
  const { shareText } = await import('../src/ui/format.js');
  const base = { mode: 'classic', rounds: [{ tier: null }], score: 10, rank: { title: 'X' }, deepest: null };
  assert.match(shareText(base), /^Nadir — Klasik\n/);
  assert.match(shareText({ ...base, length: 7 }), /^Nadir — Klasik\n/);
  assert.match(shareText({ ...base, length: 15 }), /^Nadir — Klasik · 15 soru\n/);
});

// ---------------------------------------------------------------- everyday association share (Task 7 final)
test('everyday split: 25% association / 5% other of all rounds, at least one association slot', () => {
  const rand = mulberry32(11);
  assert.equal(SELECTION.everydayMix.association + SELECTION.everydayMix.other, SELECTION.shares.everyday);
  for (const e of [1, 2, 3, 4, 5]) {
    let a = 0; const N = 30000;
    for (let i = 0; i < N; i++) { const x = everydaySplit(e, rand); assert.equal(x.association + x.other, e); assert.ok(x.association >= 1); a += x.association; }
    const want = Math.max(1, e * (25 / 30));
    if (e >= 2) assert.ok(Math.abs(a / N - want) < 0.02, `${e}: ${a / N}`);
  }
  assert.deepEqual(everydaySplit(0, rand), { association: 0, other: 0 });
  assert.deepEqual(everydaySplit(3, rand, { ...SELECTION, everydayMix: null }), { association: 0, other: 3 });
});

test('everyday kinds: association = exactly the 50 Task 6B questions; misclassification is refused', { skip }, () => {
  const kinds = {};
  for (const q of stage.questions) {
    const m = M(q.id);
    if (m.scope !== 'everyday') { assert.equal(m.kind, null, q.id); continue; }
    kinds[m.kind] = (kinds[m.kind] ?? 0) + 1;
    assert.equal(m.kind === 'association', q.meta?.batch === 'everyday-v1', q.id);
  }
  assert.deepEqual(kinds, { association: 50, factual: 4, brand: 16 });
  const ids = (k) => Object.entries(sel.questions).filter(([, m]) => m.kind === k).map(([id]) => id).sort();
  assert.deepEqual(ids('factual'), ['doga-cicek', 'mutfak-bakliyat', 'mutfak-kahvalti', 'mutfak-kahve']);
  // the validator refuses an association tag on a non-6B question and an everyday row without a kind
  const qs = [{ id: 'marka-x', category: 'marka', meta: {} }, { id: 'ev-x', category: 'ev', meta: { batch: 'everyday-v1' } }];
  const bad = parseSelection('marka-x | everyday/association | marka | m | | | 3 | 0 | 2 |\nev-x | everyday | ev | e | | | 3 | 0 | 3 |');
  const errs = [...bad.errors, ...validateSelection(bad.rows, qs).errors].join('\n');
  assert.match(errs, /marka-x: Görev 6B çağrışım sorusu değil/);
  assert.match(errs, /ev-x gündelik soruda tür gerekli/);
  assert.match(errs, /ev-x: Görev 6B çağrışım sorusu; tür everyday\/association olmalı/);
});

test('every 7-question game has an association question; long-run shares hold for every length', { skip }, () => {
  for (const n of SELECTION.lengths) {
    const history = createHistory({ storage: null });
    const c = { association: 0, other: 0, total: 0 };
    let without = 0;
    for (let g = 0; g < 1500; g++) {
      const ids = play(engine.deck({ mode: 'classic', length: n, rand: mulberry32(50000 + 100 * n + g), history }), history);
      const ks = ids.map((id) => M(id)).filter((m) => m.scope === 'everyday').map((m) => (m.kind === 'association' ? 'association' : 'other'));
      for (const k of ks) c[k]++;
      c.total += ids.length;
      if (!ks.includes('association')) without++;
    }
    assert.equal(without, 0, `${n}: games without an association question`);
    const a = c.association / c.total, o = c.other / c.total;
    const wantA = n === 5 ? 0.2667 : 0.25; // 5 questions: the minimum of one lifts the expected share to 26.7%
    assert.ok(Math.abs(a - wantA) < 0.012, `${n}: association ${a}`);
    assert.ok(Math.abs(a + o - 0.30) < 0.012, `${n}: everyday ${a + o}`);
  }
});
