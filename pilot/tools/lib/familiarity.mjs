// Turkish-familiarity inputs for the review shortlist. These describe how much
// Turkish-language attention and context an entity has. They are NOT popularity or
// recall: they only decide which candidates a reviewer looks at first.
//
//   trLength     size of the Turkish Wikipedia article (bytes), from category page info
//   trCategories question-relevant Turkish Wikipedia categories the article is in
//   facts        question-specific Wikidata facts (caps, big clubs, UNESCO, ...)
//   bankMentions other Nadir questions whose answers contain this name (read-only)

import { sparql, categoryMembers } from './wikidata.mjs';
import { normalize, fold } from '../../../src/core/match.js';

/** Category members with article length for every configured category. */
export async function fetchCategoryFamiliarity(client, categories, log = () => {}) {
  const out = new Map(); // qid -> { length, categories: [{ category, depth }] }
  for (const { category, depth = 0 } of categories) {
    const members = await categoryMembers(client, category, depth, { withLength: true });
    for (const [qid, m] of members) {
      if (!out.has(qid)) out.set(qid, { length: null, categories: [] });
      const o = out.get(qid);
      if (m.length) o.length = Math.max(o.length || 0, m.length);
      o.categories.push({ category: m.category, depth: m.depth });
    }
    log(`  ${category}${depth ? ` (depth ${depth})` : ''}: ${members.size}`);
  }
  return out;
}

/** Question-specific facts: qid -> row (columns other than ?item). */
export async function fetchFacts(client, facts) {
  const out = new Map();
  if (!facts?.query) return out;
  for (const r of await sparql(client, facts.query)) {
    if (!r.item) continue;
    const { item, ...rest } = r;
    out.set(item, { ...(out.get(item) || {}), ...rest });
  }
  return out;
}

const words = (s) => fold(normalize(s)).split(' ').filter(Boolean);

/**
 * Index of every other question's answer spellings, for "mentioned elsewhere in Nadir".
 * Keys are folded full names; see mentionsOf for the matching rule.
 */
export function mentionIndex(bank, excludeQuestionId) {
  const entries = new Map(); // folded full name -> [{questionId, text}]
  for (const q of bank.questions) {
    if (q.id === excludeQuestionId) continue;
    for (const a of q.answers) {
      for (const s of [a.text, ...(a.aliases || [])]) {
        const k = words(s).join(' ');
        if (!k) continue;
        if (!entries.has(k)) entries.set(k, []);
        entries.get(k).push({ questionId: q.id, text: a.text });
      }
    }
  }
  return entries;
}

/**
 * Other questions whose answer (or alias) is exactly one of `names`, after folding.
 * Whole-name equality only: a partial match ("Tekin" in "Latife Tekin", "Enver" in
 * "Enver Gökçe") says nothing about this entity, so it is not counted.
 */
export function mentionsOf(index, names) {
  const hits = new Map(); // questionId -> answer text
  for (const n of names) {
    const w = words(n || '');
    if (!w.length || w.join('').length < 4) continue;
    for (const e of index.get(w.join(' ')) || []) if (!hits.has(e.questionId)) hits.set(e.questionId, e.text);
  }
  return [...hits.entries()].map(([questionId, text]) => ({ questionId, text }));
}
