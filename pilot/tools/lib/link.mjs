// Link existing bank answers to Wikidata entities, and pick display names for new ones.
// Uses the game's own normalisation (src/core/match.js), read-only, so "the same
// answer" means exactly what it means to the matcher.

import { answerKeys, editDistance } from '../../../src/core/match.js';

/** "Side (antik kent)" -> "Side". */
export function stripQualifier(title) {
  return String(title || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
}

/** Folded keys of a name under a question's rules (suffixes, ignoreWords, ordinals). */
export function nameKeys(q, name) {
  if (!name) return [];
  const rules = { suffixes: q.suffixes, ignoreWords: q.ignoreWords, ordinals: q.ordinals };
  return [...new Set(answerKeys({ ...rules, answers: [{ text: name, aliases: [] }] }).map((k) => k.key).filter(Boolean))];
}

/** Every name of a candidate, best first: [name, strength]. */
export function namesOf(c) {
  const out = [];
  const add = (n, s) => { if (n && !out.some(([m]) => m === n)) out.push([n, s]); };
  add(stripQualifier(c.trTitle), 3);
  add(c.trTitle, 3);
  add(c.trLabel, 3);
  for (const a of c.aliases || []) add(a, 2);
  add(c.enLabel, 1);
  return out;
}

/** key -> [{ qid, strength }] over a pool of candidates. */
export function buildIndex(q, pool) {
  const idx = new Map();
  for (const [qid, c] of pool) {
    for (const [name, strength] of namesOf(c)) {
      for (const k of nameKeys(q, name)) {
        if (!idx.has(k)) idx.set(k, []);
        const list = idx.get(k);
        const prev = list.find((x) => x.qid === qid);
        if (!prev) list.push({ qid, strength });
        else prev.strength = Math.max(prev.strength, strength);
      }
    }
  }
  return idx;
}

/**
 * Link each existing answer of `q` to a pool entity.
 * Exact key matches first (strongest name, then most sitelinks); then a distance-1
 * fallback for long names (Mehmed/Mehmet), marked so a reviewer checks it.
 * @returns [{ answerIndex, text, qid|null, via: 'manual'|'exact'|'near'|null, alternatives: qid[] }]
 */
export function linkExisting(q, pool, { manualLinks = {} } = {}) {
  const idx = buildIndex(q, pool);
  const keys = answerKeys(q);
  const allKeys = [...idx.keys()];
  return q.answers.map((a, i) => {
    if (manualLinks[a.text]) return { answerIndex: i, text: a.text, qid: manualLinks[a.text], via: 'manual', alternatives: [] };
    const mine = keys.filter((k) => k.answer === i).map((k) => k.key);
    const hits = new Map();
    for (const k of mine) for (const h of idx.get(k) || []) hits.set(h.qid, Math.max(hits.get(h.qid) || 0, h.strength));
    let via = 'exact';
    if (!hits.size) {
      via = 'near';
      for (const k of mine) {
        if (k.length < 8) continue;
        for (const other of allKeys) {
          if (Math.abs(other.length - k.length) > 1 || editDistance(k, other, 1) > 1) continue;
          for (const h of idx.get(other)) hits.set(h.qid, Math.max(hits.get(h.qid) || 0, h.strength - 1));
        }
      }
    }
    if (!hits.size) return { answerIndex: i, text: a.text, qid: null, via: null, alternatives: [] };
    const ranked = [...hits.entries()].sort((x, y) => y[1] - x[1] || (pool.get(y[0]).sitelinks || 0) - (pool.get(x[0]).sitelinks || 0));
    return { answerIndex: i, text: a.text, qid: ranked[0][0], via, alternatives: ranked.slice(1).map(([qid]) => qid) };
  });
}

/**
 * Display text and alias proposals for a discovered entity. Aliases that fold to the
 * same key as the text are dropped (the matcher already treats them as equal).
 */
export function proposeNames(q, c) {
  const names = namesOf(c).filter(([, s]) => s >= 2).map(([n]) => n);
  const text = stripQualifier(c.trTitle) || c.trLabel || c.enLabel || null;
  if (!text) return { text: null, aliases: [] };
  const seen = new Set(nameKeys(q, text));
  const aliases = [];
  for (const n of names) {
    const ks = nameKeys(q, n);
    if (!ks.length || ks.every((k) => seen.has(k))) continue;
    if (/\(/.test(n)) continue; // qualified titles are not something a player types
    ks.forEach((k) => seen.add(k));
    aliases.push(n);
  }
  return { text, aliases };
}
