// Runtime dataset: reproducible from the tracked snapshot alone (no network, no enrichment
// outputs), byte-identical to the shipped file, and in agreement with the engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, loadModel, assessWithSignals } from '../core/engine.mjs';
import { assertWritable } from '../core/recalibration.mjs';
import { readSnapshot, buildRuntime, serializeRuntime, modelDepth } from '../runtime/build.mjs';
import { snapshotHash } from '../runtime/snapshot.mjs';
import { calibrate } from '../runtime/calibrate.mjs';

const SNAP = path.join(ROOT, 'rarity/snapshot/bank-signals.json');
const RUNTIME = path.join(ROOT, 'data/rarity/experimental.json');
const model = loadModel();
const snap = readSnapshot(SNAP);

test('snapshot hash verifies and covers the whole bank', () => {
  assert.equal(snapshotHash(snap), snap.hash);
  assert.equal(snap.items.length, 3653);
});

test('the shipped dataset is exactly what the snapshot and model rebuild', () => {
  const a = serializeRuntime(buildRuntime(snap, model));
  const b = serializeRuntime(buildRuntime(readSnapshot(SNAP), loadModel()));
  assert.equal(a, b, 'build is deterministic');
  assert.equal(readFileSync(RUNTIME, 'utf8'), a, 'data/rarity/experimental.json is stale: npm run build:rarity');
});

test('dataset rows agree with the engine on tier and confidence', () => {
  const d = buildRuntime(snap, model);
  for (const { item, signals } of snap.items.filter((_, i) => i % 7 === 0)) {
    const r = assessWithSignals(item, signals, model);
    const [, tier, conf] = d.questions[item.questionId][item.index];
    assert.equal(tier, r.estimate.tier ?? null);
    assert.equal(conf, r.confidence.level[0]);
  }
});

test('model depth stays inside the tier band and grows as the index falls', () => {
  const th = [75, 60, 45, 30, 15];
  assert.equal(modelDepth(1, 100, th), 0);
  assert.equal(modelDepth(1, 75, th), 30);
  assert.equal(modelDepth(6, 0, th), 11000);
  assert.equal(modelDepth(3, 80, th), 200);   // capped estimate above its band: top of band
  assert.equal(modelDepth(4, 10, th), 4000);  // below its band (confidence cap): deep end
  assert.ok(modelDepth(3, 50, th) > modelDepth(3, 55, th));
});

test('writes outside rarity/ are refused except the runtime directory on request', () => {
  assert.throws(() => assertWritable(path.join(ROOT, 'data/questions/x.json'), { allowRuntime: true }));
  assert.throws(() => assertWritable(RUNTIME));
  assert.equal(assertWritable(RUNTIME, { allowRuntime: true }), RUNTIME);
});

test('calibration separates uniform averages from expected scores', () => {
  const c = calibrate(snap, model);
  assert.equal(c.answers, 3653);
  assert.ok(c.classic.uniformMean > c.classic.expectedMean);
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  assert.equal(sum(c.reasons), 3653);
  assert.equal(c.sensitivity.length, 5);
});
