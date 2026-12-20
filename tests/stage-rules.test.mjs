// Rules the staging build uses for new answers (tools/stage-bank.mjs). No staging bank needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { windowOf, referenceOf, newAnswerTier, regressionKind } from '../tools/stage-bank.mjs';
import { DEFAULT_POLICY } from '../src/data/experimentalRarity.js';

const CEIL = { high: 6, medium: 5, low: 4 };
const tierOf = (modelTier, reference, confidence) => newAnswerTier({ modelTier, reference, confidence, policy: DEFAULT_POLICY, ceilings: CEIL }).tier;

test('policy windows: the same as Experimental scoring of existing answers', () => {
  assert.equal(windowOf(DEFAULT_POLICY.high), 2);
  assert.equal(windowOf(DEFAULT_POLICY.medium), 1);
  assert.equal(windowOf(DEFAULT_POLICY.low), 0);
  assert.equal(windowOf('model'), Infinity);
});

test('new-answer tier: model clamped to the reference window, then capped by confidence', () => {
  assert.equal(tierOf(2, 5, 'high'), 3);   // model says common, reference rare: up to 2 tiers toward the model
  assert.equal(tierOf(2, 5, 'medium'), 4);
  assert.equal(tierOf(2, 5, 'low'), 4);    // low: the reference, but never above the low ceiling
  assert.equal(tierOf(4, 6, 'low'), 4);    // weak evidence never gives an extreme tier
  assert.equal(tierOf(4, 6, 'medium'), 5);
  assert.equal(tierOf(4, 6, 'high'), 4);
  assert.equal(tierOf(6, 6, 'high'), 6);   // Hadal only when a high-confidence model says so
  for (const c of ['low', 'medium']) for (let m = 1; m <= 6; m++) for (let r = 1; r <= 6; r++) assert.ok(tierOf(m, r, c) <= CEIL[c]);
  for (let m = 1; m <= 5; m++) for (let r = 1; r <= 6; r++) assert.ok(tierOf(m, r, 'high') < 6);
});

test('reference: monotone in recognition, read off the published values, not renormalised', () => {
  const pool = [80, 60, 40, 30, 20, 10, 5].map((rec, i) => ({ rec, pop: [30, 15, 8, 4, 1.5, 0.6, 0.2][i] }));
  let prev = Infinity;
  for (const rec of [100, 75, 50, 35, 25, 15, 7, 1]) {
    const r = referenceOf(rec, pool);
    assert.ok(r.pop <= prev, `rec ${rec}`);
    prev = r.pop;
  }
  assert.ok(Math.abs(referenceOf(30, pool).pop - 4) < 1e-9);  // ties sit on the existing answer's value
  assert.ok(Math.abs(referenceOf(1000, pool).pop - 30) < 1e-9); // above every reference: the top value, not more
  assert.ok(Math.abs(referenceOf(-1, pool).pop - 0.2) < 1e-9);  // below: the bottom value, not less
});

test('matcher QC regression kinds', () => {
  assert.equal(regressionKind({ kind: 'spelling' }, { status: 'ambiguous' }, 10), 'spelling');
  assert.equal(regressionKind({ kind: 'typo' }, { status: 'ok', via: 'fuzzy', answerIndex: 12 }, 10), 'redirect');
  assert.equal(regressionKind({ kind: 'typo' }, { status: 'ok', via: 'exact', answerIndex: 3 }, 10), 'redirect');
  assert.equal(regressionKind({ kind: 'typo' }, { status: 'ok', via: 'exact', answerIndex: 12 }, 10), 'exact-other');
  assert.equal(regressionKind({ kind: 'typo' }, { status: 'ambiguous' }, 10), 'lost');
});
