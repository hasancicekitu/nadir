// Invariants of the calibration panel's balanced block design (synthetic data only).
import test from 'node:test';
import assert from 'node:assert/strict';
import { combinations, dealSubBlocks, buildForms, exposure, wilson, seededRng, shuffleWith } from '../tools/lib/field-forms.mjs';

test('combinations: C(5,2) has 10 pairs and each element is in 4 of them', () => {
  const c = combinations(5, 2);
  assert.equal(c.length, 10);
  for (let i = 0; i < 5; i++) assert.equal(c.filter((p) => p.includes(i)).length, 4);
});

test('dealing keeps sub-block sizes within one and spreads consecutive items', () => {
  const items = Array.from({ length: 37 }, (_, i) => ({ id: `x${i}` }));
  const b = dealSubBlocks(items, 5);
  const sizes = b.map((x) => x.length);
  assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
  assert.equal(sizes.reduce((s, x) => s + x, 0), 37);
  // five foils dealt first land in five different sub-blocks
  const withFoils = dealSubBlocks([...Array.from({ length: 5 }, (_, i) => ({ id: `f${i}`, foil: true })), ...items], 5);
  for (const blk of withFoils) assert.equal(blk.filter((x) => x.foil).length, 1);
});

test('forms: equal exposure for rotated items, full exposure for anchors, balanced pairs', () => {
  const mk = (p, n) => Array.from({ length: n }, (_, i) => ({ id: `${p}${i}` }));
  const domains = [
    { id: 'a', blocks: dealSubBlocks(mk('a', 33), 5), anchors: [{ id: 'A*' }] },
    { id: 'b', blocks: dealSubBlocks(mk('b', 24), 5) },
    { id: 'c', blocks: dealSubBlocks(mk('c', 41), 5), anchors: [{ id: 'C*' }] },
  ];
  const forms = buildForms(domains, 5, 2);
  assert.equal(forms.length, 10);
  const ex = exposure(forms);
  for (const [id, share] of ex) assert.equal(share, id.endsWith('*') ? 1 : 0.4, id);
  // every pair of sub-blocks of one domain shares exactly one form
  for (const d of ['a', 'b', 'c']) {
    const seen = new Map();
    for (const f of forms) { const sb = f.domains.find((x) => x.id === d).subBlocks.join('-'); seen.set(sb, (seen.get(sb) || 0) + 1); }
    assert.equal(seen.size, 10);
    for (const v of seen.values()) assert.equal(v, 1);
  }
  // domains are rotated against each other: not the same sub-block pair in every domain of a form
  assert.ok(forms.some((f) => f.domains[0].subBlocks.join() !== f.domains[1].subBlocks.join()));
});

test('wilson interval stays inside [0,1] and narrows with n', () => {
  const [l1, h1] = wilson(0.02, 100), [l2, h2] = wilson(0.02, 1000);
  assert.ok(l1 >= 0 && h1 <= 1 && l1 < 0.02 && h1 > 0.02);
  assert.ok(h2 - l2 < h1 - l1);
});

test('seeded shuffles are reproducible per label and differ between labels', () => {
  const a = shuffleWith(seededRng('g1:1812'), [1, 2, 3, 4, 5, 6, 7, 8]);
  const b = shuffleWith(seededRng('g1:1812'), [1, 2, 3, 4, 5, 6, 7, 8]);
  const c = shuffleWith(seededRng('g2:1812'), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});
