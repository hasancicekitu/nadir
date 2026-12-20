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
export const CORROBORATED_CEILING = 4;

/** The narrow-evidence ceiling: 3, or 4 when at least `corroboratingFamilies` independent ecosystems back the index. */
export function narrowCeiling(families, narrow = null) {
  const n = narrow ?? { ceiling: NARROW_CEILING, corroboratedCeiling: CORROBORATED_CEILING, corroboratingFamilies: 2 };
  return families >= n.corroboratingFamilies ? n.corroboratedCeiling : n.ceiling;
}

/**
 * Independent evidence ecosystems behind a set of engine input families: every Wikipedia/
 * Wikidata readership or presence family (the engine's wikiOnlyFamilies) together count as ONE;
 * each other family (outside catalogues, follower counts, activity dates ...) counts on its own.
 */
export function evidenceEcosystems(families, wikiOnlyFamilies = []) {
  const wiki = new Set(wikiOnlyFamilies);
  const fs = [...new Set(families ?? [])];
  return (fs.some((f) => wiki.has(f)) ? 1 : 0) + fs.filter((f) => !wiki.has(f)).length;
}

// ------------------------------------------------ question context (Task 6A.1)
// tools/bank-src/new-question-rarity.json maps a new question to an entity kind (team, state,
// character ...). The kind names recorded Wikidata counts (pipeline/tools/context-signals.mjs:
// external catalogues, seasons won, award statements, follower counts) and the frozen absolute
// scale each is read on. They become one more engine parameter (domain, family "domain") with
// the kind's weight; the question's own profile is otherwise unchanged. A count of zero is
// not evidence: Wikidata coverage is incomplete (a Turkish internet personality with no
// catalogue entry is uncatalogued, not unknown to players), so a zero is left out and can
// neither lower an answer's index nor raise the engine's confidence.

/**
 * Competitive rotation (Task 6A.1): a question whose estimates still cannot tell its answers
 * apart (at least `minAnswers` answers, `maxDominantShare` or more of them in one tier) cannot
 * reward a rare answer, so it is marked unsuitable for competitive (scored) rotation. It stays
 * playable; nothing is re-spread to hide it.
 * @returns {null | { suitable: false, reason, dominantTier, dominantShare }}
 */
export function rotationOf(answers, rule = { minAnswers: 20, maxDominantShare: 0.9 }) {
  const t = {};
  for (const a of answers) t[a.estimate?.tier] = (t[a.estimate?.tier] ?? 0) + 1;
  const [tier, n] = Object.entries(t).sort((x, y) => y[1] - x[1])[0] ?? [null, 0];
  if (answers.length < rule.minAnswers || n / answers.length < rule.maxDominantShare) return null;
  return { suitable: false, reason: 'flat-estimate', dominantTier: +tier, dominantShare: Math.round((100 * n) / answers.length) / 100 };
}

/** The engine profile key a new question uses: its own, or `<profile>@<kind>` with context. */
export const contextProfileKey = (rarityProfile, kind) => (kind ? `${rarityProfile}@${kind}` : rarityProfile);

/** A copy of the model with the context profiles the configured questions need (the file's model is untouched). */
export function contextModel(model, cfg, defs) {
  const profiles = { ...model.profiles };
  for (const d of defs) {
    const kind = cfg?.questions?.[d.id];
    if (!kind) continue;
    const k = cfg.kinds[kind];
    if (!k) throw new Error(`${d.id}: unknown context kind ${kind}`);
    const base = model.profiles[d.rarityProfile];
    if (!base) throw new Error(`${d.id}: unknown rarity profile ${d.rarityProfile}`);
    profiles[contextProfileKey(d.rarityProfile, kind)] = { ...base, domain: 'context', target: { ...base.target, domain: k.domainWeight } };
  }
  return { ...model, profiles, contextVersion: cfg?.version ?? null };
}

/** The engine `context` input for one answer, from its recorded signals (null: none recorded). */
export function contextOf(kind, rec) {
  if (!kind || !rec) return null;
  const components = {};
  for (const [name, scale] of Object.entries(kind.components)) {
    const v = rec[name];
    if (!(v > 0)) continue;
    components[name] = { value: v, scale };
  }
  const followers = kind.followers && rec.followers ? rec.followers : null;
  if (!Object.keys(components).length && !followers) return null;
  return { components, ...(followers ? { followers } : {}) };
}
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
export function newQuestionTier({ modelTier, uncappedTier = null, confidence, count = null, salience = null, closed = false, narrowTier = null, narrowFamilies = 1, narrow = null }) {
  if (modelTier == null || confidence === 'insufficient') {
    // narrow evidence (one ecosystem: Wikipedia presence and language count) is trusted only
    // towards "common": its conservative tier, never above NARROW_CEILING. Task 6A.1: when the
    // narrow index rests on two independent measured families (language editions AND outside
    // catalogues, say: see evidenceEcosystems) the ceiling is CORROBORATED_CEILING (Gece
    // Yarısı); never Abis/Hadal.
    if (narrowTier != null) {
      const s = salienceOf(count, salience);
      const ceiling = narrowCeiling(narrowFamilies, narrow);
      return { tier: Math.max(1, Math.min(narrowTier, ceiling) - s), basis: 'narrow-evidence', salience: s, cappedByConfidence: narrowTier > ceiling, ceiling };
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
// a generational suffix is not a surname: "Barty Crouch Junior" → Crouch, "Gary Payton II" → Payton
const GENERATIONAL = /^(jr\.?|junior|sr\.?|senior|ii|iii|iv)$/i;
const words = (s) => { const w = stripQ(s).split(/\s+/).filter(Boolean); while (w.length > 2 && GENERATIONAL.test(w.at(-1).replace(/,$/, ''))) w.pop(); if (w.length > 1) w[w.length - 1] = w.at(-1).replace(/,$/, ''); return w; };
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
 * Short forms players type (FC Barcelona → Barcelona, Lionel Messi → Messi), unique within the
 * question. Alias eligibility never depends on rarity (Task 6A.1): a short form that two answers
 * share, or that begins another answer's name, goes to NOBODY, whatever their tiers, and is
 * returned as ambiguous so the bank can answer it with a "type the full name" hint. An answer's
 * own source alias that another answer also claims as its short form is ambiguous in the same
 * way (it is returned in `drop`). The result is the same for any order and any tiers.
 * @param {Array<{text:string, aliases:string[], en?:string|null}>} answers  one question's answers
 * @param {string} profile  pipeline profile (person, character, organization, product, …)
 * @returns {{aliases: Array<string[]>, drop: Array<string[]>, ambiguous: Array<{spelling:string, answers:number[]}>}}
 */
export function deriveAliases(answers, profile) {
  const textKey = new Map(); // key -> answer index whose DISPLAY name it is (an exact name stays unambiguous)
  answers.forEach((a, i) => textKey.set(keyOf(a.text), i));
  // claims: key -> Map(i -> {spelling, full, source}); a FULL name (English label, a source alias
  // that is not just a short form of the answer's own names) belongs to its one owner; a SHORT
  // form (surname, name without club affix) is the answer's only while no other answer claims it
  const claims = new Map();
  const claim = (k, i, spelling, full, source) => {
    if (k.length < 2 || (textKey.has(k) && textKey.get(k) !== i)) return;
    if (!claims.has(k)) claims.set(k, new Map());
    const prev = claims.get(k).get(i);
    if (!prev || (full && !prev.full) || (source && !prev.source)) claims.get(k).set(i, { spelling: prev?.source ? prev.spelling : spelling, full: full || Boolean(prev?.full), source: source || Boolean(prev?.source) });
  };
  answers.forEach((a, i) => {
    const own = [a.text, ...(a.en ? [a.en] : [])];
    const ownShort = new Set(own.flatMap((n) => shortForms(n, profile)).map(keyOf));
    for (const s of a.aliases ?? []) claim(keyOf(s), i, s, !ownShort.has(keyOf(s)), true);
    if (a.en && keyOf(a.en) !== keyOf(a.text)) claim(keyOf(stripQ(a.en)), i, stripQ(a.en), true, false);
    for (const n of [a.text, ...(a.aliases ?? []), ...(a.en ? [a.en] : [])]) for (const f of shortForms(n, profile)) claim(keyOf(f), i, f, false, false);
  });
  // a short form that begins another answer's name ("Paris" in "Paris Saint-Germain") is ambiguous
  const firstWords = answers.map((a) => [a.text, ...(a.aliases ?? []), ...(a.en ? [a.en] : [])].map((n) => normalize(stripQ(n))));
  const beginners = (spelling) => { const k = normalize(spelling); return answers.map((_, j) => j).filter((j) => firstWords[j].some((n) => n.length > k.length && n.startsWith(`${k} `))); };
  const out = answers.map(() => []), drop = answers.map(() => []), ambiguous = [];
  for (const [k, by] of claims) {
    if (textKey.has(k)) continue; // an answer's own display name
    const full = [...by].filter(([, c]) => c.full);
    let winner = null;
    if (full.length === 1) winner = full[0][0];
    else if (!full.length) {
      const who = new Set(by.keys());
      for (const j of beginners(by.values().next().value.spelling)) who.add(j);
      if (who.size === 1) winner = [...who][0];
    }
    if (winner != null) {
      const c = by.get(winner);
      if (!c.source) out[winner].push(c.spelling);
      for (const [i, x] of by) if (i !== winner && x.source) drop[i].push(x.spelling); // another answer's source alias that is only its short form
      continue;
    }
    const who = new Set(by.keys());
    if (!full.length) for (const j of beginners(by.values().next().value.spelling)) who.add(j);
    for (const [i, x] of by) if (x.source) drop[i].push(x.spelling);
    const sp = [...by.values()].find((x) => x.source)?.spelling ?? by.values().next().value.spelling;
    ambiguous.push({ spelling: sp, answers: [...who].sort((x, y) => x - y) });
  }
  return { aliases: out, drop, ambiguous };
}

/**
 * Task 6A.1: unrelated fame in a creator/streamer question. Eligibility is never decided here
 * (the question's own criteria decide it); an answer that also holds an occupation of one of
 * the configured groups is flagged, because its recognition evidence may come from that fame.
 * @param {string[]|null} occupations  Wikidata occupation QIDs of the entity
 * @param {{questions:string[], groups:Object<string,string[]>}|null} cfg
 * @returns {string[]|null}  the matching groups, or null
 */
export function crossoverOf(occupations, cfg, questionId) {
  if (!cfg?.questions?.includes(questionId)) return null;
  const occ = new Set(occupations ?? []);
  const groups = Object.entries(cfg.groups ?? {}).filter(([, ids]) => ids.some((x) => occ.has(x))).map(([g]) => g);
  return groups.length ? groups : null;
}
