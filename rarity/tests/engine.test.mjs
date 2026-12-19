// Rarity engine regression tests (offline).  node --test rarity/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROOT, loadModel, assessWithSignals, assess, tierFromIndex, TIERS } from '../core/engine.mjs';
import { gatherSignals } from '../core/signals.mjs';
import { loadBankItems } from '../core/items.mjs';
import { defaultProviders } from '../providers/index.mjs';
import { PARAMS } from '../core/parameters.mjs';
import { logScale } from '../core/transforms.mjs';
import { stabilityChecks, syntheticPrepared, seededRng, shuffle } from '../core/stability.mjs';

const model = loadModel();
const providers = defaultProviders(ROOT);
const bank = loadBankItems(ROOT);
const prepared = bank.filter((b) => b.qid).map((item) => ({ item, ...gatherSignals(item, providers) }));
const canon = (r) => JSON.stringify([r.recognition, r.estimate, r.confidence, r.editorial]);

// A footballer-like signal bundle; tests vary one thing at a time.
const base = (over = {}) => ({ linked: true, qid: 'QTEST', sources: {}, sitelinks: 40, trwiki: true, born: 1998, ntStart: 2019, ntOpen: 1,
  openSpells: 1, caps: 40, accounts: ['instagram'], ...over });
const item = (over = {}) => ({ origin: 'test', questionId: 'spor-futbolcu', text: 'Test', pop: null, ...over });

test('bank is linked through the pilot probe', () => {
  assert.equal(bank.length, 3653);
  assert.ok(prepared.length >= 500, `linked ${prepared.length}`);
});

test('expansion stability: adding 5, 20, 100, 1000 answers changes no existing result', () => {
  const res = stabilityChecks(prepared, syntheticPrepared(1000), model);
  for (const e of res.expansion) assert.equal(e.changed, 0, `+${e.added}`);
});

test('order independence and batch-size independence', () => {
  const res = stabilityChecks(prepared, [], model);
  for (const e of res.order) assert.equal(e.changed, 0, `seed ${e.seed}`);
  for (const e of res.batch) assert.equal(e.changed, 0, `batch ${e.size}`);
});

test('an answer is assessed the same alone and inside any pool', () => {
  const one = prepared.find((p) => p.item.text === 'Arda Güler');
  const alone = canon(assessWithSignals(one.item, one.signals, model));
  const pool = shuffle(seededRng(3), [...prepared, ...syntheticPrepared(50)]).map((p) => assessWithSignals(p.item, p.signals, model));
  assert.equal(canon(pool.find((r) => r.text === 'Arda Güler' && r.questionId === 'spor-futbolcu')), alone);
});

test('transforms are absolute (frozen reference points, no pool)', () => {
  assert.equal(logScale(3, { lo: 3, hi: 150 }), 0);
  assert.equal(logScale(150, { lo: 3, hi: 150 }), 1);
  assert.equal(logScale(null, { lo: 3, hi: 150 }), null);
  assert.deepEqual([80, 61, 50, 31, 16, 3].map((x) => tierFromIndex(x, [75, 60, 45, 30, 15])), [1, 2, 3, 4, 5, 6]);
});

test('missing data is not zero recognition', () => {
  const only = assessWithSignals(item(), { linked: true, qid: 'Q1', sources: {}, sitelinks: 120 }, model);
  for (const k of ['youthTR', 'currentMedia', 'socialVideo', 'domain', 'internetPop']) assert.equal(only.recognition.params[k].status, 'missing', k);
  for (const k of PARAMS) if (only.recognition.params[k].status === 'missing') assert.equal(only.recognition.params[k].value, null);
  // the same item with those parameters measured at zero scores lower: missing was not read as zero
  const zeros = assessWithSignals(item(), { linked: true, qid: 'Q1', sources: {}, sitelinks: 120, born: 1900, ntStart: 1920, ntEnd: 1930, caps: 0 }, model);
  assert.ok(only.recognition.target.index > zeros.recognition.target.index);
  const t = only.recognition.target;
  assert.ok(t.lower <= t.index && t.index <= t.upper && t.upper - t.lower > 30, 'wide interval when most weight is missing');
  assert.ok(only.confidence.score < zeros.confidence.score);
  assert.ok(only.confidence.missing.includes('youthTR'));
});

test('unavailable providers report unavailable, never a value', () => {
  const { lookups } = gatherSignals(item({ qid: 'Q192974' }), providers);
  const future = lookups.filter((l) => ['googleTrends', 'youtube', 'musicPlatforms'].includes(l.provider));
  assert.equal(future.length, 3);
  for (const l of future) { assert.equal(l.status, 'unavailable'); assert.equal(l.data, undefined); }
  const r = assess(item({ text: 'Nobody', qid: null }), providers, model);
  assert.equal(r.recognition, null);
  assert.equal(r.estimate.tier, null);
  assert.equal(r.confidence.level, 'insufficient');
});

test('conflicting signals are flagged and lower confidence', () => {
  const calm = assessWithSignals(item(), base(), model);
  const clash = assessWithSignals(item(), base({ sitelinks: 250, trwiki: false, born: 1930, ntStart: 1950, ntEnd: 1960, ntOpen: 0, openSpells: 0, caps: 120 }), model);
  assert.ok(clash.confidence.flags.includes('conflicting-signals'), clash.confidence.flags.join());
  assert.ok(!calm.confidence.flags.includes('conflicting-signals'));
  assert.ok(clash.confidence.score < calm.confidence.score);
});

test('known data traps raise flags rather than silently scoring', () => {
  const old = assessWithSignals(item(), base({ born: 1975, ntStart: 1996, ntEnd: 2006, ntOpen: 0, openSpells: 1 }), model);
  assert.ok(old.confidence.flags.includes('open-spell-suspect'));
  assert.equal(old.recognition.span.active, false);
  const noStart = assessWithSignals(item(), base({ ntStart: undefined }), model);
  assert.ok(noStart.confidence.flags.includes('derived-start'));
  const amb = assessWithSignals(item({ ambiguous: true }), base(), model);
  assert.ok(amb.confidence.flags.includes('ambiguous-link'));
  assert.ok(amb.confidence.score < assessWithSignals(item(), base(), model).confidence.score);
});

test('category coefficients: same signals, different profile -> different weights and index', () => {
  const s = base({ works: 30, workStart: 2005, lastWork: 2025 });
  const foot = assessWithSignals(item({ questionId: 'spor-futbolcu' }), s, model);
  const hist = assessWithSignals(item({ questionId: 'tarih-kurtulus' }), s, model);
  assert.notEqual(foot.recognition.target.index, hist.recognition.target.index);
  assert.equal(hist.recognition.params.socialVideo.status, 'n/a');
  // changing one profile's coefficient moves only that profile
  const m2 = structuredClone(model);
  m2.profiles.footballer.target.socialVideo = 0.5;
  assert.notEqual(assessWithSignals(item(), s, m2).recognition.target.index, foot.recognition.target.index);
  assert.equal(assessWithSignals(item({ questionId: 'tarih-kurtulus' }), s, m2).recognition.target.index, hist.recognition.target.index);
});

test('every profile weight vector is non-negative and sums to 1', () => {
  for (const [k, p] of Object.entries(model.profiles)) {
    const sum = PARAMS.reduce((a, x) => a + (p.target[x] ?? 0), 0);
    assert.ok(Math.abs(sum - 1) < 1e-9, `${k} sums to ${sum}`);
    for (const x of PARAMS) assert.ok((p.target[x] ?? 0) >= 0);
  }
});

test('no single input family dominates the index', () => {
  const r = assessWithSignals(item(), base(), model);
  const fam = {};
  for (const [k, v] of Object.entries(r.recognition.target.contributions)) fam[r.recognition.params[k].family] = (fam[r.recognition.params[k].family] ?? 0) + v;
  const total = Object.values(fam).reduce((a, b) => a + b, 0);
  // the activity family's share of index points can exceed the weight cap only if its values are higher than others'
  assert.ok(fam.activity / total <= 0.6, JSON.stringify(fam));
});

test('low confidence never reaches the highest rarity rewards', () => {
  const all = [...prepared.map((p) => assessWithSignals(p.item, p.signals, model)),
    ...syntheticPrepared(1000).map((p) => assessWithSignals(p.item, p.signals, model))];
  for (const r of all) {
    if (r.confidence.level === 'insufficient') assert.equal(r.estimate.tier, null);
    if (r.confidence.level === 'low') assert.ok(r.estimate.tier <= 4, `${r.text} low -> ${r.estimate.tier}`);
    if (r.confidence.level === 'medium') assert.ok(r.estimate.tier <= 5, `${r.text} medium -> ${r.estimate.tier}`);
  }
  // an explicit weak-evidence case: an old, briefly capped player known only from sitelinks and national-team dates
  const weak = assessWithSignals(item(), { linked: true, qid: 'QW', sources: {}, sitelinks: 3, born: 1900, ntStart: 1920, ntEnd: 1925 }, model);
  assert.equal(weak.confidence.level, 'medium');
  assert.equal(weak.estimate.uncappedTier, 6);
  assert.equal(weak.estimate.tier, 5);
  assert.ok(weak.estimate.capped);
});

test('concepts stay separate in the output', () => {
  const r = assessWithSignals(item({ pop: 3.2 }), base(), model);
  assert.deepEqual(Object.keys(r).filter((k) => ['validity', 'recognition', 'recall', 'observed', 'estimate', 'editorial', 'confidence'].includes(k)).sort(),
    ['confidence', 'editorial', 'estimate', 'observed', 'recall', 'recognition', 'validity']);
  assert.equal(r.recall.status, 'not-measured');
  assert.equal(r.observed.status, 'not-measured');
  assert.ok(r.recognition.target.index !== r.recognition.general.index);
  assert.equal(r.editorial.pop, 3.2);
  assert.match(r.estimate.basis, /experimental/);
});

test('existing editorial values are carried untouched and scoring is the production table', () => {
  const before = JSON.stringify(bank);
  for (const p of prepared) {
    const r = assessWithSignals(p.item, p.signals, model);
    assert.equal(r.editorial.pop, p.item.pop);
    assert.equal(r.editorial.points, TIERS.find((t) => t.id === r.editorial.tier).points);
    if (r.estimate.tier) assert.equal(r.estimate.points, TIERS.find((t) => t.id === r.estimate.tier).points);
  }
  assert.equal(JSON.stringify(bank), before, 'assess must not mutate items');
  assert.deepEqual(TIERS.map((t) => t.points), [10, 20, 35, 55, 80, 100]);
});
