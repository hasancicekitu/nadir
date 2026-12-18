// Matcher simulations: deterministic typo corpora and outcome comparisons.
// Used by tools/matcher-lab.mjs (report) and tests/matcher-proposal.test.mjs.
import { normalize, fold } from '../../../src/core/match.js';

const compact = (s) => s.replace(/ /g, '');
export const keyOf = (s) => compact(fold(normalize(s)));

// Plausible keyboard / phonetic slips for Turkish names (one letter each way).
const SWAPS = { a: 'e', e: 'a', i: 'e', o: 'u', u: 'o', s: 'z', z: 's', k: 'g', g: 'k', t: 'd', d: 't', n: 'm', m: 'n', r: 'l', l: 'r', b: 'p', p: 'b', c: 'j', y: 'i' };

/**
 * One-edit misspellings of `text`: in each word of 4+ letters, drop a letter, double a
 * letter, swap two neighbours, or replace a letter with a likely slip. The first letter
 * of a word is never touched (the matcher requires it anyway). Deterministic.
 */
export function singleTypos(text) {
  const words = normalize(text).split(' ');
  const out = new Set();
  words.forEach((w, wi) => {
    if (w.length < 4) return;
    const put = (nw) => { const t = [...words]; t[wi] = nw; out.add(t.join(' ')); };
    for (let i = 1; i < w.length; i++) {
      put(w.slice(0, i) + w.slice(i + 1));
      put(w.slice(0, i) + w[i] + w.slice(i));
      if (i < w.length - 1) put(w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2));
      const s = SWAPS[fold(w[i])];
      if (s) put(w.slice(0, i) + s + w.slice(i + 1));
    }
  });
  out.delete(normalize(text));
  return [...out];
}

/** Two-edit misspellings: one slip in each of two different words (multi-word names). */
export function doubleTypos(text, perPair = 3) {
  const words = normalize(text).split(' ');
  const out = new Set();
  for (let a = 0; a < words.length; a++) {
    for (let b = a + 1; b < words.length; b++) {
      const ta = singleTypos(words[a]).slice(0, perPair), tb = singleTypos(words[b]).slice(0, perPair);
      for (const x of ta) for (const y of tb) { const t = [...words]; t[a] = x; t[b] = y; out.add(t.join(' ')); }
    }
  }
  return [...out];
}

/** Deterministic sample of `n` items spread over the list. */
export function spread(list, n) {
  if (list.length <= n) return list;
  const step = list.length / n;
  return Array.from({ length: n }, (_, i) => list[Math.floor(i * step)]);
}

/**
 * Typo corpus for a question: every answer's typos, minus any that is exactly another
 * answer (that would be a different, correct answer, not a typo).
 */
export function typoCorpus(q, { double = false, perAnswer = Infinity } = {}) {
  const taken = new Map();
  q.answers.forEach((a, i) => { for (const s of [a.text, ...(a.aliases || [])]) taken.set(keyOf(s), i); });
  const out = [];
  q.answers.forEach((a, i) => {
    const typos = spread(double ? doubleTypos(a.text) : singleTypos(a.text), perAnswer);
    for (const t of typos) {
      const owner = taken.get(keyOf(t));
      if (owner !== undefined && owner !== i) continue;
      out.push({ input: t, answerIndex: i, answer: a.text });
    }
  });
  return out;
}

/** Outcome buckets for inputs that SHOULD reach `answerIndex`. */
export function scoreTypos(matcher, q, corpus) {
  const r = { total: corpus.length, correct: 0, wrong: 0, ambiguous: 0, rejected: 0, wrongCases: [], lost: [] };
  for (const c of corpus) {
    const res = matcher.check(q, c.input);
    if (res.status === 'ok' && res.answerIndex === c.answerIndex) r.correct++;
    else if (res.status === 'ok') { r.wrong++; r.wrongCases.push({ ...c, got: res.matched }); }
    else if (res.status === 'ambiguous') { r.ambiguous++; r.lost.push({ ...c, status: res.status }); }
    else { r.rejected++; r.lost.push({ ...c, status: res.status }); }
  }
  return r;
}

/** Inputs that should NOT be accepted (other people / places): what does the matcher do? */
export function scoreOutsiders(matcher, q, inputs) {
  const r = { total: inputs.length, accepted: [], knownWrong: [], knownElsewhere: [], ambiguous: [], other: 0 };
  for (const s of inputs) {
    const res = matcher.check(q, s.input);
    if (res.status === 'ok') r.accepted.push({ ...s, got: res.matched, via: res.via });
    else if (res.status === 'known-wrong') r.knownWrong.push({ ...s, entity: res.entity });
    else if (res.status === 'known-elsewhere') r.knownElsewhere.push({ ...s, entity: res.entity, questions: res.questions });
    else if (res.status === 'ambiguous') r.ambiguous.push({ ...s, why: res.why });
    else r.other++;
  }
  return r;
}

/** A copy of the bank with one question's answers extended (in memory only). */
export function withQuestion(bank, questionId, edit) {
  const questions = bank.questions.map((q) => (q.id === questionId ? edit({ ...q, answers: q.answers.map((a) => ({ ...a, aliases: [...(a.aliases || [])] })) }) : q));
  return { ...bank, questions, q: questions.find((q) => q.id === questionId) };
}
