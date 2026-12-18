// FROZEN BASELINE: src/core/match.js as of commit d137720 (before the A + B proposal).
// Copied verbatim except the config import path. The pilot compares proposals against
// this file so its findings stay reproducible after production changes. Do not edit.
// Answer validation. Strict first, fuzzy last and only when it is unambiguous.
//
// Order: ignored → exact → folded (ASCII-insensitive) → known-wrong guard → fuzzy → miss.
// A false accept is far worse than a false reject: a rejected typo costs the player
// a second try, an accepted wrong answer corrupts the score.

import { CONFIG } from '../../../src/config.js';

const APOSTROPHES = /[’'`´ʼ]/g;
const NON_WORD = /[^\p{L}\p{N}\s]/gu;
const HAS_LETTER = /[\p{L}\p{N}]/u;

/** Lowercase (Turkish rules), NFC, strip punctuation, collapse spaces. */
export function normalize(s) {
  return String(s ?? '')
    .normalize('NFC')
    .toLocaleLowerCase('tr-TR')
    .replace(APOSTROPHES, '')
    .replace(NON_WORD, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Remove Turkish diacritics: ç→c ğ→g ı→i ö→o ş→s ü→u â→a … */
export function fold(s) {
  return s.replace(/ı/g, 'i').normalize('NFD').replace(/\p{M}/gu, '');
}

const compact = (s) => s.replace(/ /g, '');

/** Exact key (keeps Turkish letters) and folded key, both without spaces. */
export function keysOf(text) {
  const n = normalize(text);
  return { exact: compact(n), folded: compact(fold(n)) };
}

/** Optimal-string-alignment distance (Damerau-Levenshtein with adjacent swaps), capped. */
export function editDistance(a, b, cap = Infinity) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  const m = a.length, n = b.length;
  let prev2 = null;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > cap) return cap + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[n];
}

const ROMAN = { i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8' };
const ORDINAL_WORDS = { birinci: '1', ikinci: '2', üçüncü: '3', dördüncü: '4', beşinci: '5', altıncı: '6', yedinci: '7', sekizinci: '8' };

/** "II. Mehmed", "2 mehmed", "Mehmed II", "ikinci mehmed" -> "2 mehmed". */
function ordinalize(n) {
  const t = n.split(' ').map((w) => ROMAN[w.replace(/ı/g, 'i')] || ORDINAL_WORDS[w] || w);
  if (t.length > 1 && /^\d+$/.test(t[t.length - 1]) && !/^\d+$/.test(t[0])) t.unshift(t.pop());
  return t.join(' ');
}

/**
 * Every normalised form of a text under a question's rules:
 *  - `suffixes`: generic trailing words that may be omitted ("gölü", "ili")
 *  - `ignoreWords`: words that never matter ("sultan", "han")
 *  - `ordinals`: Roman numerals / ordinal words become digits and lead
 */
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

/**
 * Build a matcher for a whole bank.
 * @param {{questions: object[], gazetteer?: {text:string, aliases?:string[], desc?:string}[], config?: object}} opts
 */
export function createMatcher({ questions, gazetteer = [], config = CONFIG } = {}) {
  const fz = config.fuzzy;

  // Every known entity in the world of the game, keyed by folded form.
  const known = new Map();
  const addKnown = (text, info) => {
    const k = keysOf(text).folded;
    if (k && !known.has(k)) known.set(k, { text: info.text, desc: info.desc || null });
  };
  for (const g of gazetteer) {
    for (const t of [g.text, ...(g.aliases || [])]) addKnown(t, g);
  }
  for (const q of questions) {
    for (const a of q.answers) addKnown(a.text, { text: a.text });
  }
  const knownList = [...known.entries()].map(([key, info]) => ({ key, ...info }));

  const indexCache = new WeakMap();
  function indexOf(q) {
    let idx = indexCache.get(q);
    if (idx) return idx;
    const exact = new Map();
    const folded = new Map();
    const fuzzyKeys = []; // { key, answer }
    q.answers.forEach((a, i) => {
      for (const spelling of [a.text, ...(a.aliases || [])]) {
        for (const f of formsOf(spelling, q)) {
          const ex = compact(f), fo = compact(fold(f));
          if (!exact.has(ex)) exact.set(ex, i);
          if (!folded.has(fo)) folded.set(fo, i);
          fuzzyKeys.push({ key: fo, answer: i });
        }
      }
    });
    // Answers that sit within distance 2 of a different answer never take a fuzzy match.
    const near = new Set();
    for (let x = 0; x < fuzzyKeys.length; x++) {
      for (let y = x + 1; y < fuzzyKeys.length; y++) {
        const A = fuzzyKeys[x], B = fuzzyKeys[y];
        if (A.answer === B.answer) continue;
        if (editDistance(A.key, B.key, 2) <= 2) { near.add(A.answer); near.add(B.answer); }
      }
    }
    const hints = new Map();
    for (const [k, msg] of Object.entries(q.hints || {})) {
      for (const f of formsOf(k, q)) hints.set(compact(fold(f)), msg);
    }
    idx = { exact, folded, fuzzyKeys, near, hints };
    indexCache.set(q, idx);
    return idx;
  }

  /**
   * Check one input against one question.
   * @returns {{status:'ignored'} | {status:'ok', answerIndex:number, via:'exact'|'folded'|'fuzzy', matched:string}
   *   | {status:'known-wrong', entity:string, desc:string|null} | {status:'hint', hint:string}
 *   | {status:'ambiguous'} | {status:'miss'}}
   */
  function check(q, input) {
    const raw = normalize(input);
    if (compact(raw).length < 2 || !HAS_LETTER.test(raw)) return { status: 'ignored' };
    const idx = indexOf(q);
    const variants = formsOf(input, q);

    for (const v of variants) {
      const i = idx.exact.get(compact(v));
      if (i !== undefined) return ok(q, i, 'exact');
    }
    for (const v of variants) {
      const i = idx.folded.get(compact(fold(v)));
      if (i !== undefined) return ok(q, i, 'folded');
    }

    const key = compact(fold(variants[0]));

    for (const v of variants) {
      const h = idx.hints.get(compact(fold(v)));
      if (h) return { status: 'hint', hint: h };
    }

    // A real, different thing: never fuzzy-match it into something it is not.
    for (const v of variants) {
      const k = known.get(compact(fold(v)));
      if (k) return { status: 'known-wrong', entity: k.text, desc: k.desc };
    }

    if (key.length < fz.minLength) return { status: 'miss' };
    const maxDist = key.length >= fz.longLength ? 2 : 1;
    const cap = maxDist + fz.gap;

    // Best distance per answer of this question.
    const perAnswer = new Map();
    for (const { key: k, answer } of idx.fuzzyKeys) {
      const d = editDistance(key, k, cap);
      if (d <= cap && (!perAnswer.has(answer) || d < perAnswer.get(answer))) perAnswer.set(answer, d);
    }
    const ranked = [...perAnswer.entries()].sort((a, b) => a[1] - b[1]);
    if (!ranked.length || ranked[0][1] > maxDist) return { status: 'miss' };
    const [bestAnswer, best] = ranked[0];

    const ambiguous = () => ({ status: 'ambiguous' });
    if (ranked.length > 1 && ranked[1][1] < best + fz.gap) return ambiguous();
    if (idx.near.has(bestAnswer)) return ambiguous();
    const bestKeys = idx.fuzzyKeys.filter((f) => f.answer === bestAnswer).map((f) => f.key);
    if (!bestKeys.some((k) => k[0] === key[0])) return { status: 'miss' };

    // A different real entity just as close (or closer) means we cannot be sure.
    const own = new Set(idx.fuzzyKeys.map((f) => f.key));
    for (const k of knownList) {
      if (own.has(k.key)) continue;
      if (editDistance(key, k.key, best + fz.gap - 1) < best + fz.gap) return ambiguous();
    }
    return ok(q, bestAnswer, 'fuzzy');
  }

  function ok(q, i, via) {
    return { status: 'ok', answerIndex: i, via, matched: q.answers[i].text };
  }

  /** Stable key for "did the player already try this?" */
  function attemptKey(input) {
    return compact(fold(normalize(input)));
  }

  return { check, attemptKey, indexOf, known };
}

/** Every folded key an answer can be reached by (for bank validation). */
export function answerKeys(q) {
  const out = [];
  q.answers.forEach((a, i) => {
    for (const spelling of [a.text, ...(a.aliases || [])]) {
      for (const f of formsOf(spelling, q)) out.push({ answer: i, spelling, key: compact(fold(f)) });
    }
  });
  return out;
}
