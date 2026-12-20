// The expanded staging bank (staging/bank, built by tools/stage-bank.mjs) against production.
// Skipped when no staging bank has been built.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadBank, checkBank } from '../tools/check-bank.mjs';
import { typoProbes, newAnswerTier } from '../tools/stage-bank.mjs';
import { createMatcher, matcherConfig } from '../src/core/match.js';
import { DEFAULT_POLICY } from '../src/data/experimentalRarity.js';
import { createGame } from '../src/core/engine.js';
import { EstimateProvider } from '../src/data/popularity.js';
import { ExperimentalProvider } from '../src/data/experimentalRarity.js';
import { TIERS, CONFIG } from '../src/config.js';

const STAGING = fileURLToPath(new URL('../staging/bank/', import.meta.url));
const skip = !existsSync(STAGING) && 'no staging bank (node tools/stage-bank.mjs)';

const prod = await loadBank();
const stage = skip ? null : await loadBank(STAGING);
const byId = (b) => new Map(b.questions.map((q) => [q.id, q]));
const P = byId(prod), S = stage ? byId(stage) : new Map();
const dataset = JSON.parse(readFileSync(new URL('../data/rarity/experimental.json', import.meta.url), 'utf8'));
const meta = skip ? null : JSON.parse(readFileSync(new URL('../staging/meta/additions.json', import.meta.url), 'utf8'));
const metaFile = (f) => JSON.parse(readFileSync(new URL(`../staging/meta/${f}`, import.meta.url), 'utf8'));
const stageCfg = skip ? null : matcherConfig(stage.manifest);

test('staging: same questions, prompts and settings; production files untouched by the build', { skip }, () => {
  // every production question is there; any other question is a NEW one (Task 6A, tests/new-questions.test.mjs)
  for (const id of P.keys()) assert.ok(S.has(id), id);
  for (const [id, q] of S) if (!P.has(id)) assert.ok(q.meta?.contentScope, `${id}: an extra question must be a new, annotated one`);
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
      assert.equal(a.estimate.basis, 'recognition-policy');
      assert.equal(m[j].text, a.text);
      assert.ok(m[j].entityId && m[j].evidence.length, `${a.text}: provenance`);
      const r = m[j].rarity;
      assert.ok(r.neighbours.length >= 5, `${a.text}: reference answers`);
      assert.notEqual(r.modelConfidence, 'insufficient');
      // the recorded inputs reproduce the tier under the Experimental policy and the confidence ceilings
      const d = newAnswerTier({ modelTier: r.rawModelTier, reference: r.referenceTier, confidence: r.modelConfidence, policy: DEFAULT_POLICY, ceilings: { high: 6, medium: 5, low: 4 } });
      assert.equal(a.estimate.tier, d.tier, `${id}: ${a.text}`);
      assert.equal(r.tier, d.tier);
      assert.ok(a.estimate.tier <= r.ceiling, `${a.text}: ceiling`);
      if (a.estimate.tier === 6) assert.ok(r.modelConfidence === 'high' && r.rawModelTier === 6, `${a.text}: Hadal needs a high-confidence model`);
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

test('staging: matcher options come from the staging manifest (relaxNear; category-scoped guard and one-letter exact with new questions); production stays default', { skip }, () => {
  assert.deepEqual(stage.manifest.matcher, stage.manifest.newQuestions ? { relaxNear: true, guardScope: 'category', oneCharExact: true } : { relaxNear: true });
  assert.equal(prod.manifest.matcher, undefined);
  assert.equal(matcherConfig(prod.manifest), CONFIG);
  assert.equal(CONFIG.fuzzy.guardScope, 'all');
  assert.equal(CONFIG.fuzzy.oneCharExact, false);
  assert.equal(stageCfg.fuzzy.relaxNear, true);
});

test('staging: existing spellings keep their result; no typo is fuzzy-redirected; lost typos are few and counted', { skip }, () => {
  const mp = createMatcher({ questions: prod.questions, gazetteer: prod.gazetteer });
  const ms = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config: stageCfg });
  const lost = [], redirected = [];
  let probes = 0, lostTypos = 0;
  for (const [id, p] of P) {
    const s = S.get(id);
    p.answers.forEach((a, i) => {
      for (const sp of [a.text, ...a.aliases]) {
        for (const input of [sp, ...typoProbes(sp)]) {
          probes++;
          const before = mp.check(p, input);
          if (before.status !== 'ok') continue;
          const after = ms.check(s, input);
          if (after.status === 'ok' && after.answerIndex === before.answerIndex) continue;
          if (input === sp) lost.push(`${id}: “${input}” ${before.matched} -> ${after.status}`);
          else if (after.status === 'ok') redirected.push(`${id}: “${input}” ${before.matched} -> ${after.via} ${after.matched}`);
          else lostTypos++;
        }
      }
    });
  }
  assert.deepEqual(lost.slice(0, 10), [], 'existing spellings');
  assert.deepEqual(redirected.slice(0, 10), [], 'typos moved to another answer');
  assert.ok(probes > 20000);
  const summary = metaFile('summary.json');
  assert.equal(lostTypos, summary.matcherQC.probeCost.lost.typo);
  assert.ok(lostTypos / probes < 0.02, `lost typos ${lostTypos}/${probes}`);
});

test('staging: a valid exact answer beats another question\'s answer with the same name (homonyms)', { skip }, () => {
  const ms = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config: stageCfg });
  const homonyms = metaFile('review.json').inBank.filter((x) => x.flag.startsWith('homonym-'));
  assert.ok(homonyms.length > 0);
  for (const h of homonyms) {
    const input = /^“(.*)” is also/.exec(h.detail)[1];
    const r = ms.check(S.get(h.questionId), input);
    assert.ok(r.status === 'ok' && r.matched === h.text, `${h.questionId}: ${input} -> ${r.status} ${r.matched ?? ''}`);
  }
});

test('staging: QC decisions are applied (incorrect out, ambiguous in and listed, display fixed)', { skip }, () => {
  const qc = JSON.parse(readFileSync(new URL('../tools/bank-src/staging-qc.json', import.meta.url), 'utf8'));
  const has = (qid, text) => S.get(qid).answers.slice(P.get(qid)?.answers.length ?? 0).some((a) => a.text === text); // new questions: all answers are additions
  const review = metaFile('review.json').inBank;
  for (const d of qc.incorrect) assert.ok(!has(d.questionId, d.text), `incorrect still in: ${d.text}`);
  for (const d of qc.ambiguous) {
    assert.ok(has(d.questionId, d.text), `ambiguous missing: ${d.text}`);
    assert.ok(review.some((x) => x.questionId === d.questionId && x.text === d.text && x.flag === 'qc-ambiguous'), d.text);
  }
  for (const d of qc.display) {
    assert.ok(has(d.questionId, d.display) && !has(d.questionId, d.text), d.display);
    assert.ok(S.get(d.questionId).answers.find((a) => a.text === d.display).aliases.includes(d.text));
  }
  for (const d of qc.aliases ?? []) for (const al of d.add) assert.ok(S.get(d.questionId).answers.find((a) => a.text === d.text)?.aliases.includes(al), `${d.questionId}: ${d.text} +${al}`);
});

test('staging: every new spelling reaches its own answer', { skip }, () => {
  const ms = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config: stageCfg });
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
