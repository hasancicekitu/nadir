// New answers (bank expansion) carry no answer-frequency percentage: they hold an
// evidence-based tier estimate { pop: null, estimate: { tier } }. These tests pin how
// the game scores and shows such answers, and the dev-only staging-bank switch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/core/engine.js';
import { tierEstimateStat, hasTierEstimate, rarityKey, tierFor } from '../src/core/scoring.js';
import { EstimateProvider } from '../src/data/popularity.js';
import { ExperimentalProvider, DATASET_FORMAT, resolveBank } from '../src/data/experimentalRarity.js';
import { feedbackHTML, statHTML } from '../src/ui/format.js';
import { compareAnswer } from '../src/ui/dev.js';
import { TIERS, RARITY } from '../src/config.js';
import { checkBank, loadBank } from '../tools/check-bank.mjs';

const q = {
  id: 't', prompt: 'T?',
  answers: [
    { text: 'A', pop: 30 }, { text: 'B', pop: 12 }, { text: 'C', pop: 1 },
    { text: 'Yeni', pop: null, estimate: { tier: 4, basis: 'recognition-neighbours' } },
    { text: 'Yeni2', pop: null, estimate: { tier: 2, basis: 'recognition-neighbours' } },
  ],
};
const oneDeck = (x) => { let done = false; return { next: () => (done ? null : (done = true, x)), length: 1 }; };
const matcherFor = (i) => ({ check: () => ({ status: 'ok', answerIndex: i, via: 'exact' }), attemptKey: (s) => s });

test('a tier-estimate stat has a tier, a mid-tier depth and no percentage', () => {
  for (const t of TIERS) {
    const s = tierEstimateStat({ estimate: { tier: t.id } });
    assert.equal(s.pct, null);
    assert.equal(s.source, 'tier-estimate');
    assert.equal(s.tierId, t.id);
    assert.ok(s.depth >= t.depthFrom && s.depth <= t.depthTo);
  }
  assert.ok(hasTierEstimate(q.answers[3]));
  assert.ok(!hasTierEstimate(q.answers[0]));
});

test('Classic scores a tier-estimate answer with exactly that tier’s points', () => {
  for (const [i, tier] of [[3, 4], [4, 2]]) {
    const g = createGame({ mode: 'classic', deck: oneDeck(q), matcher: matcherFor(i), provider: new EstimateProvider() });
    g.start(0);
    const r = g.submit('x', 800).round;
    assert.equal(r.tier.id, tier);
    assert.equal(r.points, TIERS.find((t) => t.id === tier).points);
    assert.equal(r.pct, null);
  }
});

test('tier-estimate answers sort between the percentage answers of neighbouring tiers', () => {
  const p = new EstimateProvider();
  const keys = q.answers.map((_, i) => rarityKey(p.get(q, i)));
  // 'Yeni' (tier 4, 2–5 %) is rarer than B (12 %) and commoner than C (1 %)
  assert.ok(keys[3] > keys[1] && keys[3] < keys[2], JSON.stringify(keys));
  assert.equal(tierFor(1).id, 5);
});

test('a tier estimate is never shown as a player percentage', () => {
  const p = new EstimateProvider();
  const html = statHTML(p.get(q, 3));
  assert.ok(!html.includes('%'), html);
  assert.match(html, /tahmini kademe/);
  assert.match(html, /Gece Yarısı/);
  const g = createGame({ mode: 'classic', deck: oneDeck(q), matcher: matcherFor(3), provider: p });
  g.start(0);
  const fb = feedbackHTML(g.submit('Yeni', 900).round, { provider: p });
  const steps = fb.slice(fb.indexOf('<dl class="steps">'), fb.indexOf('</dl>'));
  assert.ok(!steps.includes('%'), steps);
  assert.ok(!steps.includes('Popülerlik'));
  assert.match(steps, /Tahmin/);
});

test('Experimental mode keeps the estimate tier for new answers missing from its dataset', () => {
  const p = new ExperimentalProvider({ dataset: { format: DATASET_FORMAT, datasetVersion: 'test+0', questions: { t: [] } } });
  const s = p.get(q, 3);
  assert.equal(s.tierId, 4);
  assert.equal(s.pct, null);
  assert.equal(s.model.reason, 'no-estimate');
  const g = createGame({ mode: 'classic', deck: oneDeck(q), matcher: matcherFor(3), provider: p });
  g.start(0);
  assert.equal(g.submit('Yeni', 900).round.points, 55);
  const c = compareAnswer(q, 3, { classic: new EstimateProvider(), experimental: p });
  assert.ok(c);
});

test('the bank checker accepts tier-estimate answers and rejects an invalid tier', async () => {
  const real = await loadBank();
  const withAnswers = (extra) => ({
    ...real,
    questions: real.questions.map((x) => (x.id === 'mutfak-tatli' ? { ...x, answers: [...x.answers, extra] } : x)),
  });
  const ok = checkBank(withAnswers({ text: 'Tahmini Tatlı', aliases: [], pop: null, estimate: { tier: 4, basis: 'test' } }));
  assert.deepEqual(ok.errors, []);
  const bad = checkBank(withAnswers({ text: 'Tahmini Tatlı', aliases: [], pop: null, estimate: { tier: 9 } }));
  assert.ok(bad.errors.some((e) => /tier|estimate/i.test(e)), JSON.stringify(bad.errors));
  const missing = checkBank(withAnswers({ text: 'Değersiz Tatlı', aliases: [], pop: null }));
  assert.ok(missing.errors.length > 0, 'an answer with neither pop nor estimate is refused');
});

test('the staging bank loads only in local dev with ?dev&bank=staging', () => {
  const prod = (o) => assert.equal(resolveBank(RARITY, o).name, 'production');
  prod({ search: '', hostname: 'localhost' });
  prod({ search: '?bank=staging', hostname: 'localhost' });
  prod({ search: '?dev&bank=staging', hostname: 'nadir.example.org' });
  const s = resolveBank(RARITY, { search: '?dev&bank=staging', hostname: '127.0.0.1' });
  assert.equal(s.name, 'staging');
  assert.equal(s.baseUrl, RARITY.stagingBank);
  assert.equal(resolveBank(RARITY, {}).baseUrl, './data/');
});
