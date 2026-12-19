// Classic/Experimental rarity scoring (Nadir V0.2): fallback policy, anchoring, honest labels,
// the shipped dataset, and Classic staying exactly as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadBank } from '../tools/check-bank.mjs';
import { createGame } from '../src/core/engine.js';
import { createMatcher } from '../src/core/match.js';
import { tierFor, depthFor, rarityKey } from '../src/core/scoring.js';
import { EstimateProvider } from '../src/data/popularity.js';
import { ExperimentalProvider, answerKey, decide, validateDataset, resolveRarityMode, DEFAULT_POLICY, DATASET_FORMAT } from '../src/data/experimentalRarity.js';
import { feedbackHTML, statHTML, revealLists } from '../src/ui/format.js';
import { compareAnswer, devCompareHTML } from '../src/ui/dev.js';
import { TIERS, RARITY } from '../src/config.js';

const bank = await loadBank();
const matcher = createMatcher({ questions: bank.questions, gazetteer: bank.gazetteer });
const dataset = JSON.parse(readFileSync(new URL('../data/rarity/experimental.json', import.meta.url), 'utf8'));
const Q = (id) => bank.questions.find((q) => q.id === id);
const oneDeck = (q) => { let done = false; return { next: () => (done ? null : (done = true, q)), length: 1 }; };
const play = (q, i, provider) => {
  const g = createGame({ mode: 'classic', deck: oneDeck(q), matcher, provider });
  g.start(0);
  return { round: g.submit(q.answers[i].text, 1000).round, game: g };
};

// A tiny hand-made question and dataset for the policy tests.
const q = { id: 't', prompt: 'T?', answers: ['A', 'B', 'C', 'D', 'E', 'F'].map((text, i) => ({ text, pop: [30, 15, 7, 3, 1, 0.2][i] })) };
const ds = (rows) => ({ format: DATASET_FORMAT, datasetVersion: 'test+0', questions: { t: rows } });
// display and ordering tests use the unclamped policy so tiers far from editorial stay visible
const UNCLAMPED = { ...DEFAULT_POLICY, high: 'model' };
const row = (i, tier, conf, link = 'l', depth = null) => [answerKey(q.answers[i].text), tier, conf, link, depth];

test('the answer key is stable and Unicode-normalised', () => {
  assert.equal(answerKey('İstanbul'), answerKey('I\u0307stanbul'.normalize('NFC')));
  assert.equal(answerKey('Şımarık'), answerKey('Şımarık'));
  assert.notEqual(answerKey('Tarkan'), answerKey('tarkan'));
  assert.match(answerKey('x'), /^[0-9a-f]{8}$/);
});

test('policy: high is held to ±2 tiers, medium to ±1, low and insufficient keep editorial', () => {
  const k = answerKey('A');
  assert.deepEqual(decide([k, 3, 'h', 'l', 500], 'A', 1), { use: 'model', tier: 3, depth: 500, reason: 'high-model' });
  assert.deepEqual(decide([k, 4, 'h', 'l', 1500], 'A', 1), { use: 'model', tier: 3, depth: null, reason: 'high-clamped' });
  assert.deepEqual(decide([k, 2, 'h', 'l', 100], 'A', 6), { use: 'model', tier: 4, depth: null, reason: 'high-clamped' });
  assert.deepEqual(decide([k, 2, 'm', 'l', 100], 'A', 1), { use: 'model', tier: 2, depth: 100, reason: 'medium-model' });
  assert.deepEqual(decide([k, 4, 'm', 'l', 1500], 'A', 1), { use: 'model', tier: 2, depth: null, reason: 'medium-clamped' });
  assert.deepEqual(decide([k, 1, 'm', 'l', 10], 'A', 6), { use: 'model', tier: 5, depth: null, reason: 'medium-clamped' });
  assert.equal(decide([k, 3, 'l', 'l', 500], 'A', 1).use, 'editorial');
  assert.equal(decide([k, 3, 'l', 'l', 500], 'A', 1).reason, 'low-confidence');
  assert.equal(decide([k, null, 'i', 'l', null], 'A', 1).reason, 'insufficient');
});

test('policy is reversible: high=model restores the unclamped model tier', () => {
  const k = answerKey('A');
  const unclamped = { ...DEFAULT_POLICY, high: 'model' };
  assert.deepEqual(decide([k, 4, 'h', 'l', 1500], 'A', 1, unclamped), { use: 'model', tier: 4, depth: 1500, reason: 'high-model' });
  const p = new ExperimentalProvider({ dataset: ds([row(0, 5, 'h', 'l', 5000)]), policy: unclamped });
  assert.equal(p.get(q, 0).tierId, 5);
  assert.equal(new ExperimentalProvider({ dataset: ds([row(0, 5, 'h', 'l', 5000)]) }).get(q, 0).tierId, 3);
  assert.deepEqual(DEFAULT_POLICY, { high: 'clamp2', medium: 'clamp1', low: 'editorial', insufficient: 'editorial', uncertainLinks: ['ambiguous', 'untyped'] });
});

test('the raw model tier stays available next to the policy result', () => {
  const p = new ExperimentalProvider({ dataset: ds([row(0, 5, 'h', 'l', 5000), row(1, 1, 'l', 'l', 10), row(2, null, 'i', 'n')]) });
  assert.deepEqual([p.get(q, 0).tierId, p.get(q, 0).model.rawTier], [3, 5]);
  assert.deepEqual([p.get(q, 1).source, p.get(q, 1).model.rawTier], ['estimate', 1]);
  assert.equal(p.get(q, 2).model.rawTier, null);
});

test('policy: ambiguous or untyped entity links never influence scoring, even at high confidence', () => {
  const k = answerKey('A');
  assert.deepEqual(decide([k, 4, 'h', 'a', 1500], 'A', 1), { use: 'editorial', reason: 'link-ambiguous' });
  assert.deepEqual(decide([k, 4, 'h', 'u', 1500], 'A', 1), { use: 'editorial', reason: 'link-untyped' });
  assert.equal(decide([k, 4, 'h', 'p', 1500], 'A', 1).use, 'model'); // prominent: scored, reported
});

test('policy: a missing entry or a changed answer text falls back to editorial', () => {
  assert.equal(decide(undefined, 'A', 1).reason, 'no-estimate');
  assert.equal(decide([answerKey('A'), 4, 'h', 'l', 1500], 'A (yeni)', 1).reason, 'answer-changed');
});

test('experimental model rows carry a tier and no percentage; fallback rows are the editorial estimate', () => {
  const p = new ExperimentalProvider({ dataset: ds([row(0, 4, 'h', 'l', 2000), row(1, 3, 'l')]) , policy: UNCLAMPED });
  const m = p.get(q, 0);
  assert.equal(m.pct, null);
  assert.equal(m.source, 'model');
  assert.equal(m.tierId, 4);
  assert.equal(m.depth, 2000);
  const f = p.get(q, 1);
  assert.equal(f.pct, 15);
  assert.equal(f.source, 'estimate');
  assert.equal(f.model.reason, 'low-confidence');
  assert.equal(p.get(q, 5).model.reason, 'no-estimate');
});

test('a model tier is never printed as a player percentage', () => {
  const p = new ExperimentalProvider({ dataset: ds([row(0, 4, 'h', 'l', 2000), row(1, 3, 'l')]) , policy: UNCLAMPED });
  const html = statHTML(p.get(q, 0));
  assert.ok(!html.includes('%'), html);
  assert.match(html, /deneysel model/);
  assert.match(html, /Gece Yarısı/);
  const g = createGame({ mode: 'classic', deck: oneDeck(q), matcher: { check: () => ({ status: 'ok', answerIndex: 0, via: 'exact' }), attemptKey: (s) => s }, provider: p });
  g.start(0);
  const r = g.submit('A', 500).round;
  assert.equal(r.tier.id, 4);
  assert.equal(r.points, 55);
  assert.equal(r.pct, null);
  const fb = feedbackHTML(r, { provider: p });
  const steps = fb.slice(fb.indexOf('<dl class="steps">'), fb.indexOf('</dl>'));
  assert.ok(!steps.includes('%'), steps);
  assert.ok(!steps.includes('Popülerlik'));
  assert.match(steps, /Tahmin/);
  assert.match(steps, /güven yüksek/);
  assert.match(steps, /Gece Yarısı<\/span><span class="est model"/); // the tier name, not a placeholder
  // the reveal list shows the model row without a percentage too
  const lists = revealLists(q, p, 0);
  const all = [...lists.common, ...lists.rare];
  for (const x of all.filter((y) => y.source === 'model')) assert.ok(!statHTML(x).includes('%'));
});

test('anchoring: appending answers to a question does not change existing scores', () => {
  const p = new ExperimentalProvider({ dataset: ds([row(0, 4, 'h', 'l', 2000), row(1, 2, 'm', 'l', 120), row(2, 3, 'l'), row(3, null, 'i', 'n')]) });
  const before = q.answers.map((_, i) => p.get(q, i));
  const grown = { ...q, answers: [...q.answers, { text: 'Yeni', pop: 0.1 }, { text: 'Yeni 2', pop: 50 }] };
  const after = q.answers.map((_, i) => p.get(grown, i));
  assert.deepEqual(after, before);
  assert.equal(p.get(grown, 6).model.reason, 'no-estimate'); // a new answer is editorial until rebuilt
});

test('engine orders experimental rows by depth (rarityKey), classic rows by percentage', () => {
  assert.equal(rarityKey({ pct: 3 }), -3);
  assert.equal(rarityKey({ pct: null, rarity: 2500 }), 2500);
  const p = new ExperimentalProvider({ dataset: ds([row(0, 6, 'h', 'l', 9000), row(1, 1, 'h', 'l', 10)]) , policy: UNCLAMPED });
  const g = createGame({ mode: 'classic', deck: oneDeck(q), matcher: { check: () => ({ status: 'ok', answerIndex: 0, via: 'exact' }), attemptKey: (s) => s }, provider: p });
  g.start(0);
  const r = g.submit('A', 500).round;
  assert.equal(r.rarityRank, 1);          // A (Hadal by model) is now the rarest of the question
  assert.equal(g.summary().deepest, r);
});

test('Classic is unchanged across the whole bank', () => {
  const classic = new EstimateProvider();
  let n = 0;
  for (const qq of bank.questions) {
    const pops = qq.answers.map((a) => a.pop);
    qq.answers.forEach((a, i) => {
      const { round } = play(qq, i, classic);
      if (!round || round.answerIndex !== i) return; // text matches another answer first
      const t = tierFor(a.pop);
      assert.equal(round.tier, t);
      assert.equal(round.points, t.points);
      assert.equal(round.depth, depthFor(a.pop));
      assert.equal(round.pct, a.pop);
      assert.equal(round.source, 'estimate');
      assert.equal(round.rarityRank, 1 + pops.filter((x) => x < a.pop).length);
      assert.ok(!('rarity' in round) && !('model' in round));
      n++;
    });
  }
  assert.ok(n > 3600, `checked ${n}`);
});

test('Classic is the default mode; the dev switch works only on a local host with ?dev', () => {
  assert.equal(RARITY.mode, 'classic');
  const r = (search, hostname, cfg = RARITY) => resolveRarityMode(cfg, { search, hostname });
  assert.deepEqual(r('', 'nadir.example'), { mode: 'classic', dev: false });
  assert.deepEqual(r('?rarity=experimental', 'nadir.example'), { mode: 'classic', dev: false });
  assert.deepEqual(r('?dev&rarity=experimental', 'nadir.example'), { mode: 'classic', dev: false });
  assert.deepEqual(r('?rarity=experimental', 'localhost'), { mode: 'classic', dev: false });
  assert.deepEqual(r('?dev&rarity=experimental', 'localhost'), { mode: 'experimental', dev: true });
  assert.deepEqual(r('?dev', '127.0.0.1'), { mode: 'classic', dev: true });
  assert.deepEqual(r('?dev&rarity=experimental', 'localhost', { ...RARITY, devSwitch: false }), { mode: 'classic', dev: false });
  assert.deepEqual(r('', 'nadir.example', { ...RARITY, mode: 'experimental' }), { mode: 'experimental', dev: false });
});

test('the shipped dataset covers every bank answer with a matching key', () => {
  assert.deepEqual(validateDataset(dataset), []);
  assert.equal(dataset.format, DATASET_FORMAT);
  assert.match(dataset.datasetVersion, /^\d+\.\d+\.\d+-exp\.\d+\+[0-9a-f]{12}$/);
  assert.ok(!JSON.stringify(dataset).includes('"pct"'));
  for (const qq of bank.questions) {
    const rows = dataset.questions[qq.id];
    assert.ok(rows, `no rows for ${qq.id}`);
    assert.equal(rows.length, qq.answers.length, qq.id);
    qq.answers.forEach((a, i) => {
      const [key, tier, conf, link, depth] = rows[i];
      assert.equal(key, answerKey(a.text), `${qq.id}#${i}`);
      assert.ok(tier === null || (tier >= 1 && tier <= 6));
      assert.ok('hmli'.includes(conf) && 'lpaun'.includes(link));
      if (tier) {
        const t = TIERS.find((x) => x.id === tier);
        assert.ok(depth >= t.depthFrom && depth <= t.depthTo, `${qq.id}#${i} depth ${depth}`);
      } else assert.equal(depth, null);
    });
  }
});

test('experimental play on the real bank: fallback answers score exactly like Classic', () => {
  const exp = new ExperimentalProvider({ dataset });
  const classic = new EstimateProvider();
  const counts = {};
  for (const qq of bank.questions) {
    qq.answers.forEach((a, i) => {
      const s = exp.get(qq, i);
      counts[s.model.reason] = (counts[s.model.reason] ?? 0) + 1;
      if (s.model.use === 'editorial') assert.deepEqual({ pct: s.pct, source: s.source, sampleSize: s.sampleSize }, classic.get(qq, i));
      else {
        assert.equal(s.pct, null);
        const ed = tierFor(a.pop).id;
        if (s.model.confidence === 'medium') assert.ok(Math.abs(s.tierId - ed) <= 1, `${qq.id}#${i}`);
        if (s.model.confidence === 'high') assert.ok(Math.abs(s.tierId - ed) <= 2, `${qq.id}#${i}`);
        assert.ok(s.model.rawTier >= 1);
        assert.ok(['high', 'medium'].includes(s.model.confidence));
      }
    });
  }
  assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), 3653);
  assert.ok(!counts['answer-changed'] && !counts['no-estimate'], JSON.stringify(counts));
});

test('dev comparison shows both scorings of the same answer', () => {
  const exp = new ExperimentalProvider({ dataset });
  const qq = Q('spor-futbolcu');
  const i = qq.answers.findIndex((a) => a.text === 'Hakan Şükür');
  const x = compareAnswer(qq, i, { classic: new EstimateProvider(), experimental: exp });
  assert.equal(x.classic.tier.id, tierFor(qq.answers[i].pop).id);
  assert.ok(x.experimental.tier);
  const { round } = play(qq, i, exp);
  const html = devCompareHTML(round, { classic: new EstimateProvider(), experimental: exp }, 'experimental');
  assert.match(html, /Klasik/);
  assert.match(html, /Deneysel/);
});
