// New staging questions (Task 6A): the pure rules stage-bank.mjs applies to questions that do
// not exist in the production bank. Kept separate so they can be tested without a build.
//
// Rarity for a new question has NO editorial reference (no existing answers, no published
// percentages): none is invented. A new answer's tier is
//   M        the engine's model tier for the answer, computed with the question's own rarity
//            profile (a footballer profile for a Ballon d'Or question, character for MCU ...),
//            already capped by the engine's confidence ceiling (high 6, medium 5, low 4);
//   salience a bounded, question-specific context adjustment: an answer the question's own
//            source records many times (titles won, models made, states using a currency) is
//            a more obvious answer to THIS question: one tier more common (never rarer);
//   tier   = max(1, M - salience).
// Narrow evidence: the engine needs three independent input families; most new international
// entities have only Wikipedia presence (language count, Turkish article), so the engine marks
// them "insufficient". Such evidence is bounded on the rare side only: the engine's recognition
// index (its point estimate from the measured inputs) gives a tier, capped at NARROW_CEILING
// (Alacakaranlık). A famous answer can still be Yüzey; an obscure one can never earn more than
// 35 points on Wikipedia evidence alone. (The engine's conservative index is not used here: with
// a confidence score near zero it sits at the upper bound and would call every answer Yüzey.)
// Missing evidence never yields a high tier: a curated (open) question leaves such an answer
// pending; a closed question (which must list every valid answer) gives it a provisional
// no-evidence tier (NO_EVIDENCE_TIER, mid-scale), flagged for review.
// List position and pool size are never inputs.

import { fold, normalize } from '../src/core/match.js';

export const NO_EVIDENCE_TIER = 3;
export const NARROW_CEILING = 3;
export const SALIENCE_STRONG = 3;
const keyOf = (s) => fold(normalize(String(s ?? ''))).replace(/[^a-z0-9]/g, '');
const stripQ = (s) => String(s ?? '').replace(/\s*\([^)]*\)\s*$/, '').trim();

/** Context salience for one answer: -1 (more common) when its own record count is strong. */
export function salienceOf(count, salience) {
  if (!salience || !Number.isFinite(count)) return 0;
  return count >= (salience.strong ?? SALIENCE_STRONG) ? 1 : 0;
}

/**
 * Tier of a new question's answer.
 * @returns {{ tier, basis, salience, cappedByConfidence }}
 */
export function newQuestionTier({ modelTier, uncappedTier = null, confidence, count = null, salience = null, closed = false, narrowTier = null }) {
  if (modelTier == null || confidence === 'insufficient') {
    // narrow evidence (one ecosystem: Wikipedia presence and language count) is trusted only
    // towards "common": its conservative tier, never above NARROW_CEILING
    if (narrowTier != null) {
      const s = salienceOf(count, salience);
      return { tier: Math.max(1, Math.min(narrowTier, NARROW_CEILING) - s), basis: 'narrow-evidence', salience: s, cappedByConfidence: narrowTier > NARROW_CEILING };
    }
    return closed ? { tier: NO_EVIDENCE_TIER, basis: 'no-evidence-default', salience: 0, cappedByConfidence: false } : null;
  }
  const s = salienceOf(count, salience);
  return { tier: Math.max(1, modelTier - s), basis: s ? 'model+salience' : 'model', salience: s, cappedByConfidence: uncappedTier != null && uncappedTier > modelTier };
}

/** Every name a pipeline candidate is known by (for the reference check). */
export function namesOf(rec) {
  return [rec.text, ...(rec.aliases || []), rec.labels?.en, rec.labels?.tr, rec.titles?.enwiki, rec.titles?.trwiki]
    .filter(Boolean).map(stripQ);
}

/**
 * Closed questions: compare the discovered answers with the reference list (names as of a date).
 * A reference name matches an answer when the folded keys are equal, or when one key contains the
 * other and that answer is the only one that does (“Bayern Munich” ~ “FC Bayern Munich”).
 * @param {{ text, names: string[] }[]} answers
 * @param {string[]} reference
 * @returns {{ matched: [ref, text][], missing: string[], extra: string[] }}
 */
export function referenceCheck(answers, reference) {
  const keyed = answers.map((a) => ({ text: a.text, keys: [...new Set(a.names.map(keyOf).filter((k) => k.length >= 2))] }));
  const used = new Set(), matched = [], missing = [];
  for (const ref of [...new Set(reference)]) {
    const rk = keyOf(ref);
    let hit = keyed.filter((a) => a.keys.includes(rk));
    if (hit.length !== 1) {
      const loose = keyed.filter((a) => a.keys.some((k) => (k.length >= 4 && rk.includes(k)) || (rk.length >= 4 && k.includes(rk))));
      if (!hit.length && loose.length === 1) hit = loose;
    }
    if (hit.length === 1) { matched.push([ref, hit[0].text]); used.add(hit[0].text); } else missing.push(ref);
  }
  return { matched, missing, extra: answers.map((a) => a.text).filter((t) => !used.has(t)) };
}

/** Metadata block stored on a new staging question (Task 6A §6). */
export function questionMeta(def, { status, sources, reference }) {
  const m = def.meta || {};
  return {
    contentScope: m.contentScope, category: def.category, subcategory: m.subcategory ?? null, questionType: m.questionType,
    timeSensitivity: m.timeSensitivity ?? { kind: 'permanent' }, verificationStatus: status,
    sourceReferences: sources, lastVerified: m.lastVerified ?? null, relatedTopics: m.relatedTopics ?? [],
    ...(reference ? { reference } : {}),
  };
}

export const SCOPES = new Set(['turkey', 'international', 'everyday']);
export const QUESTION_TYPES = new Set(['closed', 'knowledge', 'association']);
export const TIME_KINDS = new Set(['permanent', 'grows', 'changes', 'fixed']);

/** Schema check for a new question's metadata; returns a list of problems. */
export function checkQuestionMeta(q) {
  const errs = [], m = q.meta;
  if (!m) return [`${q.id}: meta missing`];
  if (!SCOPES.has(m.contentScope)) errs.push(`${q.id}: contentScope ${m.contentScope}`);
  if (!QUESTION_TYPES.has(m.questionType)) errs.push(`${q.id}: questionType ${m.questionType}`);
  if (!TIME_KINDS.has(m.timeSensitivity?.kind)) errs.push(`${q.id}: timeSensitivity ${JSON.stringify(m.timeSensitivity)}`);
  if (m.timeSensitivity?.kind !== 'permanent' && !m.timeSensitivity?.cutoff) errs.push(`${q.id}: time-sensitive question without cutoff`);
  if (!m.category || m.category !== q.category) errs.push(`${q.id}: meta.category`);
  if (!m.verificationStatus) errs.push(`${q.id}: verificationStatus`);
  if (!Array.isArray(m.sourceReferences) || !m.sourceReferences.length) errs.push(`${q.id}: sourceReferences`);
  if (!/^\d{4}-\d\d-\d\d$/.test(m.lastVerified ?? '')) errs.push(`${q.id}: lastVerified`);
  if (!Array.isArray(m.relatedTopics)) errs.push(`${q.id}: relatedTopics`);
  if (m.questionType === 'closed' && q.setType !== 'closed') errs.push(`${q.id}: closed type but setType ${q.setType}`);
  return errs;
}

// ------------------------------------------------------------------ derived short aliases
// Players type "Barcelona", "Messi", "Louvre", "Ross", not "FC Barcelona", "Lionel Messi",
// "Louvre Müzesi", "Ross Geller". For NEW questions only, staging derives such short forms
// from the display name and the English label. A derived alias is added only when no other
// answer of the same question has that spelling; when several answers would share it, the
// one that is clearly the most common (strictly lowest tier) gets it, otherwise nobody does.
// Nothing is invented: every derived alias is a part of a name the answer already has.
const ORG_AFFIX = /^(?:(?:A\.?F\.?C|F\.?C|C\.?F|A\.?C|S\.?C|S\.?L|S\.?S\.?C|C\.?F\.?C|R\.?C\.?D|U\.?S|S\.?S|A\.?S|K\.?V|1\.)\.?\s+)+|\s+(?:A\.?F\.?C|F\.?C|C\.?F|A\.?C|S\.?C|S\.?L|C\.?F\.?C|Inc\.?|GmbH|S\.?A\.?|S\.?p\.?A\.?|SE|AG|N\.?V\.?|Ltd\.?|Limited|plc|Corporation|Corp\.?|Company|Co\.|Group|Holding|Motor Company|Motor Corporation|Beverage|Watch Company|Müzesi|Museum)\.?$/i;
const PARTICLES = new Set(['van', 'von', 'de', 'di', 'da', 'del', 'della', 'dos', 'das', 'du', 'le', 'la', 'al', 'el', 'ben', 'bin', 'mac', 'st', 'der', 'den', 'ten', 'ter']);
const words = (s) => stripQ(s).split(/\s+/).filter(Boolean);
/** Short forms of one name: organisation affixes stripped; for people and characters the surname (with its particle), for characters also the first name. */
export function shortForms(name, profile) {
  const out = new Set();
  let s = stripQ(name);
  for (let i = 0; i < 3; i++) { const t = s.replace(ORG_AFFIX, '').replace(/[\s,;:]+$/, '').trim(); if (t === s) break; s = t; }
  if (s && s !== stripQ(name)) out.add(s);
  const w = words(name);
  // (a descriptive name such as "Carl Johnson's father" has no short form; names start with a capital)
  if ((profile === 'person' || profile === 'character') && w.length >= 2 && !/[.,]$/.test(w.at(-1)) && !/['’]s\b/.test(name)) {
    const last = w.at(-1), prev = w.at(-2).toLowerCase();
    out.add(w.length >= 3 && PARTICLES.has(prev) ? `${w.at(-2)} ${last}` : last);
    if (profile === 'character') out.add(w[0]);
  }
  for (const x of [...out]) if (!/^[\p{Lu}\p{N}]/u.test(x)) out.delete(x);
  return [...out].filter((x) => keyOf(x).length >= 4 && !/^\d+$/.test(x));
}

/**
 * @param {Array<{text:string, aliases:string[], tier:number, en?:string|null}>} answers  one question's answers
 * @param {string} profile  pipeline profile (person, character, organization, product, …)
 * @returns {Array<string[]>}  the new aliases of each answer, by index
 */
export function deriveAliases(answers, profile) {
  const taken = new Map(); // key -> answer index of an existing spelling
  answers.forEach((a, i) => { for (const s of [a.text, ...(a.aliases ?? [])]) taken.set(keyOf(s), i); });
  const want = new Map(); // key -> [{i, spelling}]
  answers.forEach((a, i) => {
    const names = [a.text, ...(a.aliases ?? [])];
    const cands = new Set();
    if (a.en && keyOf(a.en) !== keyOf(a.text)) cands.add(stripQ(a.en));
    for (const n of [...names, ...(a.en ? [a.en] : [])]) for (const f of shortForms(n, profile)) cands.add(f);
    for (const c of cands) {
      const k = keyOf(c);
      if (k.length < 2 || taken.has(k)) continue;
      if (!want.has(k)) want.set(k, []);
      if (!want.get(k).some((x) => x.i === i)) want.get(k).push({ i, spelling: c });
    }
  });
  // a short form that begins another answer's name ("Paris" in "Paris Saint-Germain") is ambiguous
  const firstWords = answers.map((a) => [a.text, ...(a.aliases ?? [])].map((n) => normalize(stripQ(n))));
  const begins = (k, i) => answers.some((_, j) => j !== i && firstWords[j].some((n) => n.length > k.length && n.startsWith(`${k} `)));
  const out = answers.map(() => []);
  for (const list of want.values()) {
    if (list.some((x) => begins(normalize(x.spelling), x.i))) continue;
    let pick = list[0];
    if (list.length > 1) {
      const sorted = list.slice().sort((x, y) => answers[x.i].tier - answers[y.i].tier);
      if (answers[sorted[0].i].tier === answers[sorted[1].i].tier) continue;
      pick = sorted[0];
    }
    out[pick.i].push(pick.spelling);
  }
  return out;
}
