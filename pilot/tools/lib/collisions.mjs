// Dry run of an expanded answer list through the game's real matcher (read-only import).
// Nothing is written to the bank: the expanded question exists only in memory.

import { answerKeys, createMatcher, editDistance } from '../../../src/core/match.js';
import { performance } from 'node:perf_hooks';

/**
 * @param {object} bank      { questions, gazetteer } from tools/check-bank.mjs loadBank()
 * @param {string} questionId
 * @param {{text:string, aliases:string[]}[]} answers  the proposed full list
 */
export function dryRun(bank, questionId, answers) {
  const base = bank.questions.find((q) => q.id === questionId);
  const expanded = { ...base, answers: answers.map((a) => ({ text: a.text, aliases: a.aliases || [], pop: 1 })) };
  const questions = bank.questions.map((q) => (q.id === questionId ? expanded : q));

  // 1. A spelling must never reach two different answers (same rule as check-bank).
  const owner = new Map();
  const duplicates = [];
  for (const k of answerKeys(expanded)) {
    if (!k.key) continue;
    const prev = owner.get(k.key);
    if (prev && prev.answer !== k.answer) {
      duplicates.push({ key: k.key, a: expanded.answers[prev.answer].text, b: expanded.answers[k.answer].text, spelling: k.spelling });
    } else if (!prev) owner.set(k.key, k);
  }

  // 2. Near pairs: fuzzy matching is switched off between these answers.
  const keys = [...owner.values()];
  const nearAnswers = new Set();
  let nearPairs = 0;
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
    if (keys[i].answer !== keys[j].answer && editDistance(keys[i].key, keys[j].key, 2) <= 2) {
      nearPairs++; nearAnswers.add(keys[i].answer); nearAnswers.add(keys[j].answer);
    }
  }

  // 3. Every spelling must match its own answer through the real matcher; time it.
  const t0 = performance.now();
  const matcher = createMatcher({ questions, gazetteer: bank.gazetteer });
  const tBuild = performance.now() - t0;
  const t1 = performance.now();
  matcher.indexOf(expanded);
  const tIndex = performance.now() - t1;
  const selfFails = [];
  const all = answerKeys(expanded);
  const t2 = performance.now();
  for (const k of all) {
    const r = matcher.check(expanded, k.spelling);
    if (r.status !== 'ok' || r.answerIndex !== k.answer) selfFails.push({ spelling: k.spelling, answer: expanded.answers[k.answer].text, got: r.status, matched: r.matched || r.entity || null });
  }
  const tChecks = performance.now() - t2;

  // 4. Typo probes: one deleted letter in long spellings, the slow (fuzzy) path.
  const probes = all.filter((k) => k.spelling.length >= 8).slice(0, 300).map((k) => k.spelling.slice(0, -2) + k.spelling.slice(-1));
  const t3 = performance.now();
  for (const p of probes) matcher.check(expanded, p);
  const tFuzzy = performance.now() - t3;

  // 5. Names that are also a different known entity elsewhere in the game (e.g. a district).
  const gazKeys = new Map();
  for (const g of bank.gazetteer) {
    const k = answerKeys({ answers: [{ text: g.text, aliases: [] }] })[0]?.key;
    if (k && !gazKeys.has(k)) gazKeys.set(k, g);
  }
  const otherKnown = [];
  for (const a of expanded.answers) {
    const k = answerKeys({ answers: [{ text: a.text, aliases: [] }] })[0]?.key;
    const hit = k && gazKeys.get(k);
    if (hit) otherKnown.push({ answer: a.text, entity: hit.text, desc: hit.desc });
  }

  return {
    answers: expanded.answers.length,
    spellings: all.length,
    duplicates,
    nearPairs,
    fuzzyDisabledAnswers: nearAnswers.size,
    selfFails,
    otherKnown,
    timingMs: {
      buildMatcher: round(tBuild),
      indexQuestion: round(tIndex),
      perExactCheck: round(tChecks / Math.max(1, all.length), 3),
      perFuzzyProbe: round(tFuzzy / Math.max(1, probes.length), 3),
    },
  };
}

const round = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;
