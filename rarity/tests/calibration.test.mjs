// Recalibration, rollback, observed-data calibration and production-safety tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, statSync, mkdirSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, loadModel, assessWithSignals, tierFor } from '../core/engine.mjs';
import { loadBankItems } from '../core/items.mjs';
import { observedPlayProvider } from '../providers/index.mjs';
import { assertWritable, baselineOf, effectiveValues, keyOf, proposeFromEngine, proposeFromObserved, writeProposal,
  applyProposal, rollback, loadRegistry, valueInTier, diffText } from '../core/recalibration.mjs';

const model = loadModel();
const bank = loadBankItems(ROOT);
const baseline = baselineOf(bank);
const tmp = () => mkdtempSync(path.join(os.tmpdir(), 'nadir-rc-'));
const opt = { allowTemp: true };
const AT = '2026-12-19T00:00:00Z';

const sampleChanges = () => bank.slice(0, 3).map((b) => {
  const t = tierFor(b.pop).id, to = t === 1 ? 2 : t - 1;
  return { key: keyOf(b), questionId: b.questionId, text: b.text, from: { pop: b.pop, tier: t }, to: { pop: valueInTier(b.pop, to), tier: to }, reason: 'test' };
});

test('valueInTier moves minimally into the target tier', () => {
  for (const [pop, t] of [[27, 2], [0.3, 4], [12, 1], [1.2, 6], [3, 3]]) assert.equal(tierFor(valueInTier(pop, t)).id, t, `${pop}->${t}`);
  assert.equal(valueInTier(27, 2), 19.99);
  assert.equal(valueInTier(0.3, 5), 0.5);
});

test('empty registry: effective values are exactly the editorial baseline', () => {
  const dir = tmp();
  const eff = effectiveValues(baseline, dir);
  assert.equal(eff.size, baseline.size);
  for (const [k, pop] of baseline) assert.deepEqual(eff.get(k), { pop, source: 'editorial' });
});

test('propose -> apply -> rollback round trip, versioned and reviewable', () => {
  const dir = tmp();
  const changes = sampleChanges();
  const v1 = writeProposal(dir, { source: 'test', rationale: 'r', changes, model, createdAt: AT }, opt);
  assert.equal(v1, 'rc-0001');
  // proposing applies nothing
  assert.deepEqual(loadRegistry(dir).applied, []);
  assert.match(diffText(dir, v1), /->/);
  applyProposal(dir, v1, baseline, { at: AT, ...opt });
  const eff = effectiveValues(baseline, dir);
  for (const c of changes) assert.deepEqual(eff.get(c.key), { pop: c.to.pop, source: v1 });
  let other = 0;
  for (const [k, pop] of baseline) if (!changes.some((c) => c.key === k)) { assert.equal(eff.get(k).pop, pop); other++; }
  assert.ok(other > 3000);
  assert.throws(() => applyProposal(dir, v1, baseline, { at: AT, ...opt }), /already applied/);
  // a second proposal stacks; rolling back from v1 removes both
  const c2 = [{ ...changes[0], from: { pop: changes[0].to.pop, tier: changes[0].to.tier }, to: { pop: changes[0].from.pop, tier: changes[0].from.tier } }];
  const v2 = writeProposal(dir, { source: 'test', changes: c2, model, createdAt: AT }, opt);
  applyProposal(dir, v2, baseline, { at: AT, ...opt });
  assert.equal(effectiveValues(baseline, dir).get(changes[0].key).source, v2);
  const { removed } = rollback(dir, v1, { at: AT, ...opt });
  assert.deepEqual(removed, [v1, v2]);
  const back = effectiveValues(baseline, dir);
  for (const [k, pop] of baseline) assert.equal(back.get(k).pop, pop);
  assert.deepEqual(loadRegistry(dir).history.map((h) => h.action), ['apply', 'apply', 'rollback', 'rollback']);
  assert.throws(() => rollback(dir, null, opt), /nothing to roll back/);
});

test('stale or tampered proposals are refused', () => {
  const dir = tmp();
  const bad = sampleChanges().map((c) => ({ ...c, from: { ...c.from, pop: c.from.pop + 1 } }));
  const v = writeProposal(dir, { source: 'test', changes: bad, model, createdAt: AT }, opt);
  assert.throws(() => applyProposal(dir, v, baseline, { at: AT, ...opt }), /stale/);
  const v2 = writeProposal(dir, { source: 'test', changes: sampleChanges(), model, createdAt: AT }, opt);
  const f = path.join(dir, `${v2}.json`);
  const doc = JSON.parse(readFileSync(f, 'utf8'));
  doc.changes[0].to.pop = 99;
  writeFileSync(f, JSON.stringify(doc));
  assert.throws(() => applyProposal(dir, v2, baseline, { at: AT, ...opt }), /hash mismatch/);
});

test('writes outside rarity/ are refused', () => {
  for (const p of ['data/questions/spor.json', 'src/config.js', 'pipeline/out/x.json', '../elsewhere.json']) {
    assert.throws(() => assertWritable(path.join(ROOT, p)), /refusing/, p);
  }
  assert.ok(assertWritable(path.join(ROOT, 'rarity/out/x.json')));
});

test('engine proposals only include confident, large disagreements', () => {
  const sig = { linked: true, qid: 'Q', sources: {}, sitelinks: 70, trwiki: true, born: 2003, ntStart: 2021, ntOpen: 1, openSpells: 1, caps: 50, followers: { x: { n: 2e6, at: '2026-01-01' } } };
  const strong = assessWithSignals({ origin: 'bank', questionId: 'spor-futbolcu', index: 99, text: 'S', pop: 0.3 }, sig, model);
  const weak = assessWithSignals({ origin: 'bank', questionId: 'spor-futbolcu', index: 98, text: 'W', pop: 0.3 }, { linked: true, qid: 'Q2', sources: {}, sitelinks: 70 }, model);
  const props = proposeFromEngine([strong, weak], model);
  assert.equal(strong.confidence.level, 'high');
  assert.deepEqual(props.map((p) => p.text), ['S']);
  assert.equal(props[0].from.pop, 0.3);
  assert.equal(tierFor(props[0].to.pop).id, strong.estimate.tier);
});

test('player-data calibration: measured frequency, Wilson interval, no survey needed', () => {
  const dir = tmp();
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'spor-futbolcu.json'), JSON.stringify({ rounds: 1000, counts: { 'Orkun Kökçü': 80, 'Arda Güler': 125 } }));
  writeFileSync(path.join(dir, 'spor-hoca.json'), JSON.stringify({ rounds: 50, counts: { 'Fatih Terim': 5 } }));
  const prov = observedPlayProvider(dir);
  const sig = { linked: true, qid: 'Q', sources: {}, sitelinks: 40 };
  const mk = (q, text, pop) => assessWithSignals({ origin: 'bank', questionId: q, index: 0, text, pop }, sig, model, prov.lookup({ questionId: q, text }));
  const orkun = mk('spor-futbolcu', 'Orkun Kökçü', 0.28);
  const arda = mk('spor-futbolcu', 'Arda Güler', 12.46);
  const terim = mk('spor-hoca', 'Fatih Terim', 35.6);
  const none = mk('spor-voleybol', 'X', 3);
  assert.equal(orkun.observed.pct, 8);
  assert.ok(orkun.observed.ci[0] < 8 && orkun.observed.ci[1] > 8);
  assert.equal(none.observed.status, 'not-measured');
  // observed data never alters the estimate or the editorial value
  assert.equal(orkun.editorial.pop, 0.28);
  assert.deepEqual(orkun.recognition, mk('spor-futbolcu', 'Orkun Kökçü', 0.28).recognition);
  const props = proposeFromObserved([orkun, arda, terim, none], model);
  // Orkun: CI inside Alacakaranlık, editorial Hadal -> proposed. Arda: CI spans Resif/Alacakaranlık -> no.
  // Fatih Terim: only 50 rounds -> no.
  assert.deepEqual(props.map((p) => p.text), ['Orkun Kökçü']);
  assert.equal(props[0].to.pop, 8);
});

// ------------------------------------------------------------------ production safety
function treeHash(rel) {
  const h = createHash('sha256');
  const walk = (p) => {
    const st = statSync(p);
    if (st.isDirectory()) { for (const f of readdirSync(p).sort()) walk(path.join(p, f)); return; }
    h.update(path.relative(ROOT, p)); h.update(readFileSync(p));
  };
  walk(path.join(ROOT, rel));
  return h.digest('hex');
}

test('no unintended production changes: simulate touches only rarity/out', () => {
  const guarded = ['src', 'data', 'tools', 'tests', 'index.html', 'package.json', 'pilot', 'pipeline/core', 'pipeline/questions', 'pipeline/profiles', 'pipeline/content/decisions']
    .filter((p) => existsSync(path.join(ROOT, p)));
  assert.ok(guarded.length >= 9);
  const before = guarded.map(treeHash);
  const cli = path.join(ROOT, 'rarity/cli.mjs');
  execFileSync(process.execPath, [cli, 'simulate'], { cwd: ROOT, stdio: 'pipe' });
  const first = readFileSync(path.join(ROOT, 'rarity/out/karsilastirma.md'), 'utf8');
  execFileSync(process.execPath, [cli, 'simulate'], { cwd: ROOT, stdio: 'pipe' });
  assert.equal(readFileSync(path.join(ROOT, 'rarity/out/karsilastirma.md'), 'utf8'), first, 'simulation is reproducible');
  assert.deepEqual(guarded.map(treeHash), before);
});
