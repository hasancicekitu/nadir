// PROTOTYPE ONLY — a modified copy of src/core/match.js for testing proposed fixes.
// The game never imports this file. Production behaviour is reproduced exactly when
// every option is off (a regression test checks that on the whole bank).
//
// Proposed changes, each behind an option:
//   tokenGuard   — a fuzzy match must be plausible word by word. Today the edit budget
//                  (1, or 2 from 10 letters) is spent on the whole name, so both edits can
//                  land in one short word: "Metin Aktaş" → "Metin Oktay" (aktas/oktay = 2).
//                  With the guard, each word may differ by at most 0 (≤3 letters),
//                  1 (4–7 letters) or 2 (≥8 letters) edits.
//   neutralKnown — an exact hit on another question's answer still blocks fuzzy matching,
//                  but no longer claims "this is not an answer to this question". Only
//                  gazetteer entries (places with a description) keep that definite message.
//                  New status: 'known-elsewhere' (the UI would show the ordinary miss text).
//   domainKnown  — { [questionId]: names[] }: real names of the question's domain that are
//                  NOT answers (e.g. the other national-team players found by the pilot).
//                  Typed exactly they get a neutral miss; and like any known entity they
//                  stop a fuzzy match when the input is about as close to them.
//   relaxNear    — answers within distance 2 of another answer may still take a fuzzy
//                  match when the input is clearly closer to one of them (best ≤ 1 and the
//                  runner-up at least `gap` further away). Today they never do.

import { CONFIG } from '../../../src/config.js';
import { normalize, fold, editDistance } from '../../../src/core/match.js';

const HAS_LETTER = /[\p{L}\p{N}]/u;
const compact = (s) => s.replace(/ /g, '');

// formsOf/ordinalize are not exported by production; copied verbatim.
const ROMAN = { i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8' };
const ORDINAL_WORDS = { birinci: '1', ikinci: '2', üçüncü: '3', dördüncü: '4', beşinci: '5', altıncı: '6', yedinci: '7', sekizinci: '8' };
function ordinalize(n) {
  const t = n.split(' ').map((w) => ROMAN[w.replace(/ı/g, 'i')] || ORDINAL_WORDS[w] || w);
  if (t.length > 1 && /^\d+$/.test(t[t.length - 1]) && !/^\d+$/.test(t[0])) t.unshift(t.pop());
  return t.join(' ');
}
function formsOf(text, q) {
  let base = normalize(text);
  if (q.ignoreWords && q.ignoreWords.length) {
    const ig = new Set(q.ignoreWords.map(normalize));
    const kept = base.split(' ').filter((w) => !ig.has(w));
    if (kept.length) base = kept.join(' ');
  }
  if (q.ordinals) base = ordinalize(base);
  const out = new Set([base]);
  for (const suf of q.suffixes || []) {
    const ns = normalize(suf);
    if (base.endsWith(' ' + ns)) out.add(base.slice(0, -ns.length - 1));
    else if (ns.length >= 4 && base.endsWith(ns) && base.length > ns.length + 2) out.add(base.slice(0, -ns.length));
  }
  return [...out].filter(Boolean);
}

/** Edits a single word may absorb under the token guard. */
export function wordBudget(len) {
  return len <= 3 ? 0 : len <= 7 ? 1 : 2;
}

/**
 * Is `input` a plausible misspelling of `target`, word by word? Both are folded,
 * spaced strings. Same word count: every word within its own budget. Different word
 * count (a split or merged word): the space-free strings may differ by at most 1.
 */
export function tokenPlausible(input, target) {
  const a = input.split(' '), b = target.split(' ');
  if (a.length !== b.length) return editDistance(compact(input), compact(target), 1) <= 1;
  return b.every((w, i) => editDistance(a[i], w, wordBudget(w.length)) <= wordBudget(w.length));
}

export const DEFAULT_OPTIONS = { tokenGuard: true, neutralKnown: true, relaxNear: false, domainKnown: null };

export function createProposedMatcher({ questions, gazetteer = [], config = CONFIG, options = DEFAULT_OPTIONS } = {}) {
  const opt = { tokenGuard: false, neutralKnown: false, relaxNear: false, domainKnown: null, ...options };
  const domain = new Map(); // questionId -> Map(key -> text)
  for (const [qid, names] of Object.entries(opt.domainKnown || {})) {
    const m = new Map();
    for (const n of names) { const k = compact(fold(normalize(n))); if (k && !m.has(k)) m.set(k, n); }
    domain.set(qid, m);
  }
  const fz = config.fuzzy;

  // Known entities, remembering where each came from.
  const known = new Map();
  const addKnown = (text, info, source, questionId) => {
    const k = compact(fold(normalize(text)));
    if (!k) return;
    if (!known.has(k)) known.set(k, { text: info.text, desc: info.desc || null, source, questions: new Set() });
    if (questionId) known.get(k).questions.add(questionId);
  };
  for (const g of gazetteer) for (const t of [g.text, ...(g.aliases || [])]) addKnown(t, g, 'gazetteer');
  for (const q of questions) for (const a of q.answers) addKnown(a.text, { text: a.text }, 'answer', q.id);
  const knownList = [...known.entries()].map(([key, info]) => ({ key, ...info }));

  const indexCache = new WeakMap();
  function indexOf(q) {
    let idx = indexCache.get(q);
    if (idx) return idx;
    const exact = new Map(), folded = new Map();
    const fuzzyKeys = []; // { key, spaced, answer }
    q.answers.forEach((a, i) => {
      for (const spelling of [a.text, ...(a.aliases || [])]) {
        for (const f of formsOf(spelling, q)) {
          const ex = compact(f), fo = compact(fold(f));
          if (!exact.has(ex)) exact.set(ex, i);
          if (!folded.has(fo)) folded.set(fo, i);
          fuzzyKeys.push({ key: fo, spaced: fold(f), answer: i });
        }
      }
    });
    const near = new Set();
    for (let x = 0; x < fuzzyKeys.length; x++) {
      for (let y = x + 1; y < fuzzyKeys.length; y++) {
        const A = fuzzyKeys[x], B = fuzzyKeys[y];
        if (A.answer === B.answer) continue;
        if (editDistance(A.key, B.key, 2) <= 2) { near.add(A.answer); near.add(B.answer); }
      }
    }
    const hints = new Map();
    for (const [k, msg] of Object.entries(q.hints || {})) for (const f of formsOf(k, q)) hints.set(compact(fold(f)), msg);
    idx = { exact, folded, fuzzyKeys, near, hints };
    indexCache.set(q, idx);
    return idx;
  }

  function check(q, input) {
    const raw = normalize(input);
    if (compact(raw).length < 2 || !HAS_LETTER.test(raw)) return { status: 'ignored' };
    const idx = indexOf(q);
    const variants = formsOf(input, q);

    for (const v of variants) { const i = idx.exact.get(compact(v)); if (i !== undefined) return ok(q, i, 'exact'); }
    for (const v of variants) { const i = idx.folded.get(compact(fold(v))); if (i !== undefined) return ok(q, i, 'folded'); }

    const key = compact(fold(variants[0]));
    const spaced = fold(variants[0]);

    for (const v of variants) { const h = idx.hints.get(compact(fold(v))); if (h) return { status: 'hint', hint: h }; }

    for (const v of variants) {
      const k = known.get(compact(fold(v)));
      if (!k) continue;
      // B (as approved): neutral only in open lists; a closed list keeps "not the answer".
      if (opt.neutralKnown && k.source !== 'gazetteer' && q.setType !== 'closed') {
        return { status: 'known-elsewhere', entity: k.text, questions: [...k.questions] };
      }
      return { status: 'known-wrong', entity: k.text, desc: k.desc };
    }

    const dom = domain.get(q.id);
    if (dom) {
      for (const v of variants) {
        const t = dom.get(compact(fold(v)));
        if (t) return { status: 'known-elsewhere', entity: t, questions: [], domain: true };
      }
    }

    if (key.length < fz.minLength) return { status: 'miss' };
    const maxDist = key.length >= fz.longLength ? 2 : 1;
    const cap = maxDist + fz.gap;

    const perAnswer = new Map();
    for (const { key: k, spaced: sp, answer } of idx.fuzzyKeys) {
      const d = editDistance(key, k, cap);
      if (d > cap) continue;
      // Token guard: a key within the overall budget but implausible word by word is
      // not a candidate for this input at all (it is a different name).
      if (opt.tokenGuard && d <= maxDist && !tokenPlausible(spaced, sp)) continue;
      if (!perAnswer.has(answer) || d < perAnswer.get(answer)) perAnswer.set(answer, d);
    }
    const ranked = [...perAnswer.entries()].sort((a, b) => a[1] - b[1]);
    if (!ranked.length || ranked[0][1] > maxDist) return { status: 'miss' };
    const [bestAnswer, best] = ranked[0];

    const ambiguous = (why) => ({ status: 'ambiguous', why });
    if (ranked.length > 1 && ranked[1][1] < best + fz.gap) return ambiguous('runner-up');
    if (idx.near.has(bestAnswer) && !(opt.relaxNear && best <= 1)) return ambiguous('near-answer');
    const bestKeys = idx.fuzzyKeys.filter((f) => f.answer === bestAnswer).map((f) => f.key);
    if (!bestKeys.some((k) => k[0] === key[0])) return { status: 'miss' };

    const own = new Set(idx.fuzzyKeys.map((f) => f.key));
    for (const k of knownList) {
      if (own.has(k.key)) continue;
      if (editDistance(key, k.key, best + fz.gap - 1) < best + fz.gap) return ambiguous('known-entity');
    }
    if (dom) {
      for (const k of dom.keys()) {
        if (own.has(k)) continue;
        if (editDistance(key, k, best + fz.gap - 1) < best + fz.gap) return ambiguous('domain-name');
      }
    }
    return ok(q, bestAnswer, 'fuzzy');
  }

  function ok(q, i, via) {
    return { status: 'ok', answerIndex: i, via, matched: q.answers[i].text };
  }

  return { check, indexOf, known };
}
