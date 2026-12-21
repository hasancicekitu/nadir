// Answer validation. Strict first, fuzzy last and only when it is unambiguous.
//
// Order: ignored → exact → folded (ASCII-insensitive) → [inflected, opt-in per question] → hints →
// known guard → fuzzy → miss.
// Known guard: a place from the gazetteer is rejected with its description (known-wrong).
// An answer of another question is rejected as known-wrong in a closed list (the list is
// complete, so it really is not an answer) and neutrally as known-elsewhere in an open,
// curated list, where it may be a valid answer the list does not have yet.
// A false accept is far worse than a false reject: a rejected typo costs the player
// a second try, an accepted wrong answer corrupts the score.

import { CONFIG } from '../config.js';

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

/** Edits a single word may absorb in a fuzzy match: short words none, long words two. */
export function wordBudget(len) {
  return len <= 3 ? 0 : len <= 7 ? 1 : 2;
}

/**
 * Is `input` a plausible misspelling of `target` word by word? Both are folded, spaced
 * strings. Same word count: every word within its own budget ("Metin Aktaş" is not a
 * typo of "Metin Oktay": both edits fall on one five-letter word). Different word
 * count (a split or merged word): the space-free strings may differ by at most 1.
 */
export function tokenPlausible(input, target) {
  const a = input.split(' '), b = target.split(' ');
  if (a.length !== b.length) return editDistance(compact(input), compact(target), 1) <= 1;
  return b.every((w, i) => editDistance(a[i], w, wordBudget(w.length)) <= wordBudget(w.length));
}

/**
 * Turkish plural readings of a folded, spaced input, for questions that set `inflection: 'tr'`
 * (the everyday association questions, where players naturally type "kitaplar" or "diş
 * fırçaları"). Only the last word changes: "-lar/-ler" is dropped ("kitaplar" -> "kitap"), and a
 * compound's "-ları/-leri" becomes its singular possessive ("fırçaları" -> "fırçası", with the
 * softened stem "bardakları" -> "bardağı"). The stem keeps at least three letters. A reading only
 * counts when it is exactly (folded) a spelling of an answer of the same question, so this never
 * guesses: it cannot reach anything a correct singular spelling would not reach.
 */
export function inflectionCandidates(spaced) {
  const words = spaced.split(' ');
  const last = words.pop();
  const head = words.length ? words.join(' ') + ' ' : '';
  const out = [];
  const m2 = last.match(/^(.{3,})l[ae]ri$/);
  if (m2 && words.length) {
    const st = m2[1];
    const soft = st.replace(/k$/, 'g').replace(/p$/, 'b').replace(/t$/, 'd');
    for (const s of ['si', 'su', 'i', 'u']) out.push(head + st + s);
    if (soft !== st) for (const s of ['i', 'u']) out.push(head + soft + s);
  }
  const m1 = last.match(/^(.{3,})l[ae]r$/);
  if (m1) out.push(head + m1[1]);
  return out;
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
 * Matcher settings for a bank: the game's CONFIG plus the options the bank's manifest may
 * set. Only `matcher.relaxNear`, `matcher.guardScope: "category"` and `matcher.oneCharExact`
 * are honoured (the staging bank sets them); anything else in the manifest is ignored, so a bank
 * file cannot loosen the other fuzzy limits.
 */
export function matcherConfig(manifest, base = CONFIG) {
  const relax = manifest?.matcher?.relaxNear === true;
  const scope = manifest?.matcher?.guardScope === 'category' ? 'category' : 'all';
  const one = manifest?.matcher?.oneCharExact === true;
  if (relax === Boolean(base.fuzzy.relaxNear) && scope === (base.fuzzy.guardScope ?? 'all') && one === Boolean(base.fuzzy.oneCharExact)) return base;
  return { ...base, fuzzy: { ...base.fuzzy, relaxNear: relax, guardScope: scope, ...(one ? { oneCharExact: true } : {}) } };
}

/**
 * Build a matcher for a whole bank.
 * @param {{questions: object[], gazetteer?: {text:string, aliases?:string[], desc?:string}[], config?: object}} opts
 */
export function createMatcher({ questions, gazetteer = [], config = CONFIG } = {}) {
  const fz = config.fuzzy;

  // Every known entity in the world of the game, keyed by folded form. The first source
  // wins, so a place that is both in the gazetteer and an answer keeps its description.
  const known = new Map();
  // A question with knownScope 'category' (the everyday association questions) makes its answers
  // known only inside its own category: "Masa" answering "Balkonda ne olur?" must not change how
  // a film or football question treats the input "Masa". `open` = known everywhere.
  const addKnown = (text, info, source, questionId, category, scoped = false) => {
    const k = keysOf(text).folded;
    if (!k) return;
    if (!known.has(k)) known.set(k, { text: info.text, desc: info.desc || null, source, questions: [], categories: [], open: false });
    const e = known.get(k);
    if (!scoped) e.open = true;
    if (questionId && !e.questions.includes(questionId)) e.questions.push(questionId);
    if (category && !e.categories.includes(category)) e.categories.push(category);
  };
  for (const g of gazetteer) {
    for (const t of [g.text, ...(g.aliases || [])]) addKnown(t, g, 'gazetteer');
  }
  for (const q of questions) {
    for (const a of q.answers) addKnown(a.text, { text: a.text }, 'answer', q.id, q.category, q.knownScope === 'category');
  }
  const knownList = [...known.entries()].map(([key, info]) => ({ key, ...info }));

  const indexCache = new WeakMap();
  function indexOf(q) {
    let idx = indexCache.get(q);
    if (idx) return idx;
    const exact = new Map();
    const folded = new Map();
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
    // Answers that sit within distance 2 of a different answer never take a fuzzy match.
    // Keys are compared in length order: two keys whose lengths differ by more than 2 cannot be
    // within distance 2, so each key only meets the next few lengths (same result as all pairs,
    // without the quadratic cost on large lists).
    // A letter-count filter skips most pairs first: every edit changes the larger one-sided
    // difference of the two letter multisets by at most one (a transposition by none), so a
    // difference above 2 already means a distance above 2. Counting letters in 32 buckets
    // (code % 32) can only shrink that difference, so the filter never skips a near pair.
    const near = new Set();
    const byLen = fuzzyKeys.slice().sort((A, B) => A.key.length - B.key.length);
    const hist = byLen.map(({ key }) => { const h = new Int8Array(32); for (let i = 0; i < key.length; i++) h[key.charCodeAt(i) & 31]++; return h; });
    const bagOver2 = (a, b) => { let p = 0, m = 0; for (let i = 0; i < 32; i++) { const d = a[i] - b[i]; if (d > 0) p += d; else m -= d; } return p > 2 || m > 2; };
    for (let x = 0; x < byLen.length; x++) {
      const A = byLen[x];
      for (let y = x + 1; y < byLen.length; y++) {
        const B = byLen[y];
        if (B.key.length - A.key.length > 2) break;
        if (A.answer === B.answer || (near.has(A.answer) && near.has(B.answer))) continue;
        if (bagOver2(hist[x], hist[y])) continue;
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
   * @returns {{status:'ignored'} | {status:'ok', answerIndex:number, via:'exact'|'folded'|'inflected'|'fuzzy', matched:string}
   *   | {status:'known-wrong', entity:string, desc:string|null}
   *   | {status:'known-elsewhere', entity:string, questions:string[]} | {status:'hint', hint:string}
 *   | {status:'ambiguous'} | {status:'miss'}}
   */
  function check(q, input) {
    const raw = normalize(input);
    if (compact(raw).length < 2 || !HAS_LETTER.test(raw)) {
      // oneCharExact (staging): a single letter is an answer only when the question has exactly
      // that one-letter spelling ("X" for X/Twitter); otherwise it stays ignored, never fuzzy
      if (fz.oneCharExact && compact(raw).length === 1 && HAS_LETTER.test(raw)) {
        const idx1 = indexOf(q);
        const i = idx1.exact.get(compact(raw)) ?? idx1.folded.get(compact(fold(raw)));
        if (i !== undefined) return ok(q, i, idx1.exact.has(compact(raw)) ? 'exact' : 'folded');
      }
      return { status: 'ignored' };
    }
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

    // inflection 'tr' (everyday questions only): a plural reading that is exactly an answer
    if (q.inflection === 'tr') {
      for (const v of variants) {
        for (const c of inflectionCandidates(fold(v))) {
          const i = idx.folded.get(compact(c));
          if (i !== undefined) return ok(q, i, 'inflected');
        }
      }
    }

    const key = compact(fold(variants[0]));
    const spaced = fold(variants[0]);

    for (const v of variants) {
      const h = idx.hints.get(compact(fold(v)));
      if (h) return { status: 'hint', hint: h };
    }

    // A real, different thing: never fuzzy-match it into something it is not.
    for (const v of variants) {
      const k = known.get(compact(fold(v)));
      if (!k || (!k.open && !k.categories.includes(q.category))) continue;
      if (k.source !== 'gazetteer' && q.setType !== 'closed') {
        return { status: 'known-elsewhere', entity: k.text, questions: k.questions.slice() };
      }
      return { status: 'known-wrong', entity: k.text, desc: k.desc };
    }

    if (key.length < fz.minLength) return { status: 'miss' };
    const maxDist = key.length >= fz.longLength ? 2 : 1;
    const cap = maxDist + fz.gap;

    // Best distance per answer of this question.
    const perAnswer = new Map();
    for (const { key: k, spaced: sp, answer } of idx.fuzzyKeys) {
      const d = editDistance(key, k, cap);
      if (d > cap) continue;
      // Within the overall budget but implausible word by word: a different name, not a typo.
      if (d <= maxDist && !tokenPlausible(spaced, sp)) continue;
      if (!perAnswer.has(answer) || d < perAnswer.get(answer)) perAnswer.set(answer, d);
    }
    const ranked = [...perAnswer.entries()].sort((a, b) => a[1] - b[1]);
    if (!ranked.length || ranked[0][1] > maxDist) return { status: 'miss' };
    const [bestAnswer, best] = ranked[0];

    const ambiguous = () => ({ status: 'ambiguous' });
    if (ranked.length > 1 && ranked[1][1] < best + fz.gap) return ambiguous();
    // Near answers (two answers within distance 2) take no fuzzy match, unless relaxNear is on
    // (staging only): then a single-edit typo may still reach one of them, because the
    // runner-up gap above has already required every other answer to be `gap` edits further.
    if (idx.near.has(bestAnswer) && !(fz.relaxNear && best <= 1)) return ambiguous();
    const bestKeys = idx.fuzzyKeys.filter((f) => f.answer === bestAnswer).map((f) => f.key);
    if (!bestKeys.some((k) => k[0] === key[0])) return { status: 'miss' };

    // A different real entity just as close (or closer) means we cannot be sure.
    // guardScope "category" (staging): only gazetteer places and answers of the same category
    // count; a basketball player's name does not make a typo of a Turkish city ambiguous. An
    // exact name of any known entity is still refused above, before any fuzzy match.
    const own = new Set(idx.fuzzyKeys.map((f) => f.key));
    const scoped = fz.guardScope === 'category' && q.category;
    for (const k of knownList) {
      if (own.has(k.key)) continue;
      if (scoped && k.source !== 'gazetteer' && !k.categories.includes(q.category)) continue;
      if (!k.open && !k.categories.includes(q.category)) continue; // knownScope 'category' answers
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
