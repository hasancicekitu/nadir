// The expanded staging bank (staging/bank, built by tools/stage-bank.mjs) against production.
// Skipped when no staging bank has been built.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadBank, checkBank } from '../tools/check-bank.mjs';
import { typoProbes } from '../tools/stage-bank.mjs';
import { createMatcher } from '../src/core/match.js';
import { createGame } from '../src/core/engine.js';
import { EstimateProvider } from '../src/data/popularity.js';
import { ExperimentalProvider } from '../src/data/experimentalRarity.js';
import { TIERS } from '../src/config.js';

const STAGING = fileURLToPath(new URL('../staging/bank/', import.meta.url));
const skip = !existsSync(STAGING) && 'no staging bank (node tools/stage-bank.mjs)';

const prod = await loadBank();
const stage = skip ? null : await loadBank(STAGING);
const byId = (b) => new Map(b.questions.map((q) => [q.id, q]));
const P = byId(prod), S = stage ? byId(stage) : new Map();
const dataset = JSON.parse(readFileSync(new URL('../data/rarity/experimental.json', import.meta.url), 'utf8'));
const meta = skip ? null : JSON.parse(readFileSync(new URL('../staging/meta/additions.json', import.meta.url), 'utf8'));

test('staging: same questions, prompts and settings; production files untouched by the build', { skip }, () => {
  assert.deepEqual([...S.keys()].sort(), [...P.keys()].sort());
  for (const [id, p] of P) {
    const s = S.get(id);
    for (const k of ['prompt', 'setType', 'pattern', 'popSource', 'category', 'suffixes', 'ignoreWords', 'ordinals', 'hints']) assert.deepEqual(s[k], p[k], `${id}.${k}`);
  }
  assert.deepEqual(checkBank(stage).errors, []);
});

test('staging: every existing answer keeps its index, text, pop and aliases; closed lists are identical', { skip }, () => {
  for (const [id, p] of P) {
    const s = S.get(id);
    if (p.setType === 'closed') { assert.deepEqual(s.answers, p.answers, id); continue; }
    p.answers.forEach((a, i) => {
      const b = s.answers[i];
      assert.equal(b.text, a.text, `${id}#${i}`);
      assert.equal(b.pop, a.pop, `${id}#${i}`);
      assert.deepEqual(b.aliases.slice(0, a.aliases.length), a.aliases, `${id}#${i} aliases (only appended)`);
    });
  }
});

test('staging: new answers carry a tier estimate and no percentage, with recorded evidence', { skip }, () => {
  let n = 0;
  for (const [id, p] of P) {
    const added = S.get(id).answers.slice(p.answers.length);
    const m = meta[id] ?? [];
    assert.equal(added.length, m.length, id);
    added.forEach((a, j) => {
      n++;
      assert.equal(a.pop, null);
      assert.ok(TIERS.some((t) => t.id === a.estimate.tier), `${id}: ${a.text}`);
      assert.equal(a.estimate.basis, 'recognition-neighbours');
      assert.equal(m[j].text, a.text);
      assert.ok(m[j].entityId && m[j].evidence.length, `${a.text}: provenance`);
      assert.ok(m[j].rarity.neighbours.length >= 5, `${a.text}: reference answers`);
      assert.notEqual(m[j].rarity.modelConfidence, 'insufficient');
    });
  }
  assert.ok(n > 0);
});

test('staging: Classic and Experimental scores of every existing answer are unchanged', { skip }, () => {
  const classic = new EstimateProvider();
  const exp = new ExperimentalProvider({ dataset });
  const oneDeck = (q) => { let done = false; return { next: () => (done ? null : (done = true, q)), length: 1 }; };
  const at = (i) => ({ check: () => ({ status: 'ok', answerIndex: i, via: 'exact' }), attemptKey: (s) => s });
  let n = 0;
  for (const [id, p] of P) {
    const s = S.get(id);
    p.answers.forEach((_, i) => {
      for (const provider of [classic, exp]) {
        assert.deepEqual(provider.get(s, i), provider.get(p, i), `${id}#${i}`);
        const play = (q) => { const g = createGame({ mode: 'classic', deck: oneDeck(q), matcher: at(i), provider }); g.start(0); return g.submit('x', 1234).round; };
        const a = play(p), b = play(s);
        assert.equal(b.points, a.points, `${id}#${i}`);
        assert.equal(b.tier.id, a.tier.id, `${id}#${i}`);
        n++;
      }
    });
  }
  assert.equal(n, 2 * prod.questions.reduce((x, q) => x + q.answers.length, 0));
});

test('staging: the real matcher treats every existing spelling and its typos as before, in every question', { skip }, () => {
  const mp = createMatcher({ questions: prod.questions, gazetteer: prod.gazetteer });
  const ms = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer });
  const lost = [];
  let probes = 0;
  for (const [id, p] of P) {
    const s = S.get(id);
    p.answers.forEach((a, i) => {
      for (const sp of [a.text, ...a.aliases]) {
        for (const input of [sp, ...typoProbes(sp)]) {
          probes++;
          const before = mp.check(p, input);
          if (before.status !== 'ok') continue;
          const after = ms.check(s, input);
          if (!(after.status === 'ok' && after.answerIndex === before.answerIndex)) lost.push(`${id}: “${input}” ${before.matched} -> ${after.status}`);
        }
      }
    });
  }
  assert.deepEqual(lost.slice(0, 10), []);
  assert.ok(probes > 20000);
});

test('staging: every new spelling reaches its own answer', { skip }, () => {
  const ms = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer });
  for (const [id, p] of P) {
    const s = S.get(id);
    for (let i = p.answers.length; i < s.answers.length; i++) {
      for (const sp of [s.answers[i].text, ...s.answers[i].aliases]) {
        const r = ms.check(s, sp);
        assert.ok(r.status === 'ok' && r.answerIndex === i, `${id}: ${sp} -> ${r.status} ${r.matched ?? ''}`);
      }
    }
  }
});
