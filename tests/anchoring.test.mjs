// Anchored values: adding answers to a question must never change existing answers' pop,
// tier or points. The builder's Zipf curve depends on list length, so the pop lock is what
// keeps existing values fixed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { buildQuestion, parseAnswers } from '../tools/build-bank.mjs';
import { loadBank } from '../tools/check-bank.mjs';
import { tierFor } from '../src/core/scoring.js';

const lock = JSON.parse(readFileSync(new URL('../tools/bank-src/pop-lock.json', import.meta.url), 'utf8'));
const srcDir = new URL('../tools/bank-src/', import.meta.url);
const sources = [];
for (const f of readdirSync(srcDir).filter((x) => /^\d\d-.*\.mjs$/.test(x)).sort()) sources.push(...(await import(new URL(f, srcDir))).default.questions);
const bank = await loadBank();

test('the lock covers every answer of the published bank with its exact pop', () => {
  for (const q of bank.questions) {
    for (const a of q.answers) assert.equal(lock.questions[q.id][a.text], a.pop, `${q.id} / ${a.text}`);
  }
});

test('without the lock, appending an answer re-scales every existing answer (the hazard)', () => {
  const q = sources.find((x) => x.id === 'spor-futbolcu');
  const before = buildQuestion(q).answers;
  const after = buildQuestion({ ...q, answers: q.answers + '; Yeni Futbolcu' }).answers;
  assert.ok(before.some((a, i) => a.pop !== after[i].pop), 'the curve should shift without a lock');
});

test('with the lock, appending answers leaves every existing pop, tier and point value unchanged (whole bank)', () => {
  for (const q of sources) {
    const published = bank.questions.find((x) => x.id === q.id);
    const grown = buildQuestion({ ...q, answers: `${q.answers}; Yeni Cevap Bir ~T4; Yeni Cevap İki %0.3` }, lock);
    published.answers.forEach((a, i) => {
      assert.equal(grown.answers[i].text, a.text);
      assert.equal(grown.answers[i].pop, a.pop, `${q.id} / ${a.text}`);
      assert.equal(tierFor(grown.answers[i].pop).points, tierFor(a.pop).points);
    });
    const [t, p] = grown.answers.slice(-2);
    assert.deepEqual([t.pop, t.estimate], [null, { tier: 4, basis: 'editorial-tier' }]);
    assert.equal(p.pop, 0.3);
  }
});

test('with the lock, a new answer without an explicit value is refused', () => {
  const q = sources.find((x) => x.id === 'muz-pop');
  assert.throws(() => buildQuestion({ ...q, answers: q.answers + '; Yeni Şarkıcı' }, lock), /needs an explicit value/);
});

test('explicit value syntax parses', () => {
  assert.deepEqual(parseAnswers('A | a2 ~T3; B %1.5; C =40'), [
    { text: 'A', aliases: ['a2'], weight: null, tier: 3, pct: null },
    { text: 'B', aliases: [], weight: null, tier: null, pct: 1.5 },
    { text: 'C', aliases: [], weight: 40, tier: null, pct: null },
  ]);
});
