#!/usr/bin/env node
// Builds the expanded STAGING answer bank (Nadir V0.2) next to the production bank.
// Production data/ is only read, never written.
//
//   node tools/stage-bank.mjs [--out=staging] [--k=7] [--min-refs=5] [--relax-near=0]
//
//   --relax-near=0  build without Fix C (near answers take no fuzzy match), for comparison
//   --shuffle=SEED  (independence check) process the candidates in a different order
//   --drop=K        (independence check) leave out every K-th candidate
//
// Inputs (all local, no network):
//   data/                          production bank (copied unchanged)
//   pipeline/out/staging/*.json    validated pipeline additions per bank question
//   pipeline/content/memberships   existing answers' linked entities (alias proposals)
//   rarity/snapshot/bank-signals.json, rarity/enriched/, rarity/config/model.json
//                                  recognition evidence for existing and new answers
//
// Output:
//   staging/bank/                  a bank in the data/ layout the game loads (?dev&bank=staging)
//   staging/meta/additions.json    provenance and rarity basis of every new answer
//   staging/meta/aliases.json      aliases added to existing answers, with their checks
//   staging/meta/pending.json      candidates kept out, with the reason
//   staging/meta/summary.json      counts, before/after distributions, matcher QC
//   staging/meta/review.json       for the editor: flagged answers in the bank, ambiguous pending
//                                  entries, existing typos the expansion makes ambiguous
// QC decisions (proposals, reviewable): tools/bank-src/staging-qc.json
//
// Rules:
//   * existing answers keep text, aliases order, pop and index (append-only); closed
//     questions are copied untouched;
//   * a new answer has no percentage: { pop: null, estimate: { tier, basis } }. The tier comes
//     from the same rule Experimental scoring applies to existing answers (Task 5.1):
//       M = the engine's model tier (capped by confidence),
//       R = a reference tier: the published pop the question's existing answers have at the
//           candidate's recognition rank (monotone rank insertion, log-interpolated),
//       tier = min(clamp(M, R - w, R + w), ceiling) with w from the Experimental policy
//           (high ±2, medium ±1, low 0) and ceiling = the engine's maxTierByLevel
//           (high 6, medium 5, low 4): weak evidence can never produce an extreme tier;
//   * no estimate without evidence: insufficient confidence, no recognition index or fewer
//     than min-refs reference answers -> pending (never "rare by default");
//   * matcher QC: an existing spelling must keep its result in every question, and an
//     existing typo may never be moved to a different answer by a fuzzy match. A typo that
//     is lost (now ambiguous, or exactly another valid answer's name) is an accepted, counted
//     cost: a correctly spelled valid answer is not dropped to keep an ambiguous typo;
//   * a new answer's own exact spelling or suffix short form may be another question's answer
//     (a homonym: Fatih the series, Elma Dağı): allowed and listed for review. A full-name
//     clash with a gazetteer place, or a fuzzy clash, stays pending.
import { mkdir, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBank, checkBank } from './check-bank.mjs';
import { createMatcher, editDistance, fold, normalize, matcherConfig } from '../src/core/match.js';
import { tierFor } from '../src/core/scoring.js';
import { TIERS, RARITY } from '../src/config.js';
import { DEFAULT_POLICY } from '../src/data/experimentalRarity.js';
import { loadModel, assess, assessWithSignals } from '../rarity/core/engine.mjs';
import { defaultProviders } from '../rarity/providers/index.mjs';
import { readSnapshot } from '../rarity/runtime/build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const readJson = async (p) => JSON.parse(await readFile(p, 'utf8'));
const compact = (s) => s.replace(/\s+/g, '');
const keyOf = (s) => compact(fold(normalize(s)));

// ---------------------------------------------------------------- new-answer tier
/** Window of a policy rule: 'clampN' -> N, 'model' -> unbounded, 'editorial' -> 0. */
export function windowOf(rule) {
  if (rule === 'model') return Infinity;
  const m = /^clamp(\d)$/.exec(rule ?? '');
  return m ? Number(m[1]) : 0;
}

/**
 * Reference for a candidate: where its recognition index ranks among the question's existing
 * answers, and the published pop an existing answer has at that rank (log-interpolated).
 * Monotone: a better-recognised candidate never gets a rarer reference. Uses the published
 * existing values only (nothing is renormalised for the larger pool).
 * @param {number} rec @param {{rec:number, pop:number}[]} pool
 */
export function referenceOf(rec, pool) {
  const n = pool.length;
  const percentile = (pool.filter((p) => p.rec < rec).length + 0.5 * pool.filter((p) => p.rec === rec).length) / n;
  const desc = pool.map((p) => p.pop).sort((a, b) => b - a);
  const pos = (1 - percentile) * (n - 1), lo = Math.floor(pos), hi = Math.ceil(pos), f = pos - lo;
  const pop = Math.exp(Math.log(desc[lo]) * (1 - f) + Math.log(desc[hi]) * f);
  return { percentile, pop, tier: tierFor(pop).id };
}

/**
 * The Experimental rule for one new answer: the model tier, clamped to the confidence window
 * around the reference, then capped by the confidence ceiling.
 */
export function newAnswerTier({ modelTier, reference, confidence, policy, ceilings }) {
  const window = windowOf(policy[confidence]);
  const ceiling = ceilings[confidence] ?? TIERS.length;
  const clamped = Math.max(reference - window, Math.min(reference + window, modelTier));
  const tier = Math.max(1, Math.min(clamped, ceiling));
  return { tier, window: Number.isFinite(window) ? window : null, ceiling, clampedToReference: clamped !== modelTier, cappedByConfidence: tier < clamped };
}

// ---------------------------------------------------------------- typo probes
/** Deterministic misspellings of a spelling: drop, swap, double, substitute. */
export function typoProbes(s) {
  const t = normalize(s);
  if (t.length < 4) return [];
  const m = Math.floor(t.length / 2);
  const sub = { a: 'e', e: 'a', i: 'ı', ı: 'i', o: 'u', u: 'o', ö: 'o', ü: 'u', ş: 's', ç: 'c', ğ: 'g', r: 'l', l: 'r', n: 'm', m: 'n', k: 'g', t: 'd', d: 't' };
  const out = new Set();
  out.add(t.slice(0, m) + t.slice(m + 1)); // drop
  if (t[m] !== t[m + 1] && t[m + 1]) out.add(t.slice(0, m) + t[m + 1] + t[m] + t.slice(m + 2)); // swap
  out.add(t.slice(0, m) + t[m] + t.slice(m)); // double
  const j = [...t].findIndex((c, i) => i >= 2 && sub[c]);
  if (j >= 0) out.add(t.slice(0, j) + sub[t[j]] + t.slice(j + 1)); // substitute
  out.add(t.slice(0, -1)); // truncated end
  out.delete(t);
  return [...out].filter((x) => compact(x).length >= 3);
}

const same = (a, b) => a.status === b.status && a.answerIndex === b.answerIndex;
// existing spelling or its typo: only a loss of an existing acceptance (or a changed target) is a regression
const regressed = (before, after) => before.status === 'ok' && !(after.status === 'ok' && after.answerIndex === before.answerIndex);
/**
 * How bad is a regression of one existing probe? 'spelling' (a real spelling lost: never
 * allowed), 'redirect' (a typo now fuzzy-matches a different answer: a false acceptance,
 * never allowed), 'exact-other' (the typo is exactly another valid answer's spelling: that
 * answer wins) or 'lost' (the typo is now ambiguous / unmatched: an accepted cost).
 */
export function regressionKind(probe, after, n0) {
  if (probe.kind === 'spelling') return 'spelling';
  if (after.status === 'ok') return after.via !== 'fuzzy' && after.answerIndex >= n0 ? 'exact-other' : 'redirect';
  return 'lost';
}

/** Every probe the QC runs for the existing answers of one question (spellings and typos). */
function probesOf(q, upto) {
  const out = [];
  q.answers.slice(0, upto).forEach((a, i) => {
    for (const s of [a.text, ...(a.aliases || [])]) {
      out.push({ input: s, answer: i, kind: 'spelling' });
      for (const t of typoProbes(s)) out.push({ input: t, answer: i, kind: 'typo' });
    }
  });
  return out;
}

// ---------------------------------------------------------------- alias proposals for existing answers
const BAD_ALIAS = /(diskografi|filmografi|listesi|ödülleri|kariyeri|\(|\)|https?:|[0-9]{4})/i;
function aliasCandidates(rec, existingSpellings) {
  const display = rec.bank.text;
  const dTokens = fold(normalize(display)).split(' ').filter(Boolean);
  const out = [];
  for (const a of rec.proposed?.aliases ?? []) {
    const t = a.text?.trim();
    if (!t || BAD_ALIAS.test(t) || t.length < 3) continue;
    const ft = fold(normalize(t));
    if (existingSpellings.has(compact(ft))) continue;
    const toks = ft.split(' ').filter(Boolean);
    // a person alias must keep the surname (full names, not nicknames); others must share a word
    // or be a spacing/hyphen variant of the display
    const spacing = compact(ft) === compact(fold(normalize(display)).replace(/-/g, ''));
    const ok = rec.type === 'person'
      ? toks.includes(dTokens[dTokens.length - 1]) && toks.length >= 2
      : spacing || toks.some((x) => x.length >= 3 && dTokens.includes(x));
    if (ok) out.push({ text: t, from: a.from });
  }
  return out;
}

// ---------------------------------------------------------------- main
async function main() {
  const OUT = path.resolve(ROOT, arg('out', 'staging'));
  const K = Number(arg('k', 7)), MIN_REFS = Number(arg('min-refs', 5));
  // the staging bank's matcher settings (written to its manifest; the game reads only these)
  const matcherOptions = { relaxNear: arg('relax-near', '1') !== '0' };
  const mcfg = matcherConfig({ matcher: matcherOptions });
  const policy = { ...DEFAULT_POLICY, ...(RARITY.policy ?? {}) };
  if (path.resolve(OUT) === path.join(ROOT, 'data')) throw new Error('refusing to write into the production bank');

  const prod = await loadBank(path.join(ROOT, 'data'));
  const byId = new Map(prod.questions.map((q) => [q.id, q]));
  const model = loadModel();
  const providers = defaultProviders(ROOT, { enrich: true });
  const snap = readSnapshot(path.join(ROOT, 'rarity/snapshot/bank-signals.json'));

  // recognition index of every existing answer (the same frozen inputs as the runtime dataset)
  const refs = new Map(); // qid -> [{ index, text, tier, rec }]
  for (const { item, signals } of snap.items) {
    const r = assessWithSignals(item, signals, model);
    const rec = r.recognition?.target?.index;
    if (rec == null || r.confidence.level === 'insufficient') continue;
    if (!refs.has(item.questionId)) refs.set(item.questionId, []);
    refs.get(item.questionId).push({ index: item.index, text: item.text, pop: item.pop, tier: tierFor(item.pop).id, rec });
  }

  // Wikidata identity of existing answers (whole-bank linker; confident links only)
  const linksFile = path.join(ROOT, 'rarity/enriched/links.json');
  const linkOf = new Map(); // `${qid}#${index}` -> 'wd:Q…'
  if (existsSync(linksFile)) for (const [qid, rows] of Object.entries((await readJson(linksFile)).questions)) {
    for (const r of rows) if (r.qid && ['linked', 'prominent'].includes(r.status)) linkOf.set(`${qid}#${r.index}`, `wd:${r.qid}`);
  }
  // the categories in which each linked entity is already an answer: someone the bank already
  // knows as a sultan or a singer is not an obvious "poet" / "Yeşilçam actor" answer
  const categoriesOf = new Map();
  for (const q of prod.questions) q.answers.forEach((_, i) => {
    const e = linkOf.get(`${q.id}#${i}`);
    if (e) categoriesOf.set(e, new Set([...(categoriesOf.get(e) ?? []), q.category]));
  });
  // every input the production game already knows as a specific thing: gazetteer entries and
  // existing answers (with their identity where linked)
  const knownInputs = [
    ...prod.gazetteer.flatMap((g) => [g.text, ...(g.aliases || [])].map((input) => ({ input, from: 'gazetteer', entity: null, owner: null }))),
    ...prod.questions.flatMap((q) => q.answers.flatMap((a, i) => [a.text, ...(a.aliases || [])].map((input) => ({ input, from: 'answer', entity: linkOf.get(`${q.id}#${i}`) ?? null, owner: q.id })))),
  ];

  // Wikidata occupations of pipeline entities (for the cross-category check)
  const occupationsOf = new Map();
  const entDir = path.join(ROOT, 'pipeline/content/entities');
  if (existsSync(entDir)) for (const f of (await readdir(entDir)).filter((x) => x.endsWith('.jsonl'))) {
    for (const l of (await readFile(path.join(entDir, f), 'utf8')).split('\n')) {
      if (!l.trim()) continue;
      const e = JSON.parse(l);
      if (e.facts?.occupations?.value?.length) occupationsOf.set(e.id, e.facts.occupations.value);
    }
  }
  /** The question's defining occupation: the first P106 value its verifying source requires. */
  const primaryOccupation = (cfg) => {
    for (const src of cfg?.sources ?? []) for (const m of src.match ?? []) if (m.p === 'P106') return m.v ?? m.values?.[0] ?? null;
    return null;
  };

  // ------------------------------------------------ candidates from the pipeline
  const stageDir = path.join(ROOT, 'pipeline/out/staging');
  const pending = [], additions = new Map(), discovered = {}, review = [];
  // independence check only: reorder / thin out the candidates (a tier must not depend on them)
  const SHUFFLE = arg('shuffle', null), DROP = Number(arg('drop', 0));
  let rng = Number(SHUFFLE ?? 0) >>> 0 || 1;
  const rand = () => ((rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const order = (l) => { if (SHUFFLE == null) return l; const o = l.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  let seenCandidates = 0;
  for (const f of order((await readdir(stageDir)).filter((x) => x.endsWith('.json')).sort())) {
    const s = await readJson(path.join(stageDir, f));
    s.additions = order(s.additions).filter(() => !(DROP > 0 && ++seenCandidates % DROP === 0));
    const q = byId.get(s.bankQuestionId);
    if (!q) continue; // a pipeline question that is not in the bank (demo questions)
    const excl = s.excluded ?? {};
    discovered[q.id] = { validated: s.additions.length, uncertain: excl.uncertain ?? 0, rejected: (excl.rejected ?? 0) + (excl.editorRejected ?? 0), deferred: excl.deferred ?? 0 };
    // pipeline-uncertain candidates stay pending as they are (from the review export)
    const rv = path.join(ROOT, 'pipeline/out/review', `${s.questionId}.json`);
    if (existsSync(rv)) for (const r of await readJson(rv)) if (r.status === 'uncertain') pending.push({ questionId: q.id, text: r.display, entityId: r.entityId, reason: 'pipeline-uncertain', detail: r.issues });
    // people only: a film and the novel it adapts are different works with the same name
    const qcfg = path.join(ROOT, 'pipeline/questions', `${s.questionId}.json`);
    const cfg = existsSync(qcfg) ? await readJson(qcfg) : null;
    const aboutPeople = ['person', 'musical-artist'].includes(cfg?.profile);
    const primary = primaryOccupation(cfg);
    if (q.setType === 'closed') { for (const a of s.additions) pending.push({ questionId: q.id, text: a.text, entityId: a.meta.entityId, reason: 'closed-question' }); continue; }

    for (const a of s.additions) {
      const item = { origin: 'pipeline', category: q.category, questionId: q.id, text: a.text, pop: null, entityId: a.meta.entityId,
        qid: a.meta.entityId?.startsWith('wd:') ? a.meta.entityId.slice(3) : null, visibility: a.meta.visibility ?? null,
        validity: { status: a.meta.status, source: 'pipeline' } };
      const r = assess(item, providers, model);
      const base = { questionId: q.id, text: a.text, entityId: a.meta.entityId };
      const rec = r.recognition?.target?.index;
      const elsewhere = !aboutPeople ? [] : [...(categoriesOf.get(a.meta.entityId) ?? [])].filter((c) => c !== q.category);
      if (elsewhere.length) {
        // someone the bank knows from another category is kept only with direct evidence for this
        // one: the question's own defining occupation among the person's Wikidata occupations
        const occ = occupationsOf.get(a.meta.entityId) ?? [];
        if (!primary || !occ.includes(primary)) { pending.push({ ...base, reason: 'known-for-other-category', detail: `already an answer in: ${elsewhere.join(', ')}; occupation ${primary ?? '(none defined)'} not listed`, review: 'ambiguous' }); continue; }
        review.push({ questionId: q.id, text: a.text, entityId: a.meta.entityId, flag: 'known-for-other-category', detail: `also an answer in: ${elsewhere.join(', ')}; occupation ${primary} listed` });
      }
      if (r.estimate.tier == null || rec == null) { pending.push({ ...base, reason: 'insufficient-evidence', detail: `confidence ${r.confidence.level}` }); continue; }
      const pool = refs.get(q.id) ?? [];
      if (pool.length < MIN_REFS) { pending.push({ ...base, reason: 'too-few-reference-answers', detail: `${pool.length} < ${MIN_REFS}` }); continue; }
      // kept for comparison: the Task 5 basis (lower median tier of the k nearest references)
      const near = pool.map((p) => ({ ...p, d: Math.abs(p.rec - rec) })).sort((x, y) => x.d - y.d || x.index - y.index).slice(0, K);
      const tiers = near.map((n) => n.tier).sort((x, y) => x - y);
      const neighbourTier = tiers[Math.floor((tiers.length - 1) / 2)];
      const ref = referenceOf(rec, pool);
      const conf = r.confidence.level;
      const decision = newAnswerTier({ modelTier: r.estimate.tier, reference: ref.tier, confidence: conf, policy, ceilings: model.confidence.maxTierByLevel });
      const tier = decision.tier;
      const recs = pool.map((p) => p.rec);
      const range = rec > Math.max(...recs) ? 'above-references' : rec < Math.min(...recs) ? 'below-references' : 'within-references';
      if (!additions.has(q.id)) additions.set(q.id, []);
      additions.get(q.id).push({
        answer: { text: a.text, aliases: a.aliases ?? [], pop: null, estimate: { tier, basis: 'recognition-policy' } },
        meta: { entityId: a.meta.entityId, status: a.meta.status, confidence: a.meta.confidence, evidence: a.meta.evidence.map((e) => e.source),
          visibility: a.meta.visibility, rarity: { tier, recognitionIndex: rec, modelConfidence: conf, rawModelTier: r.estimate.tier,
            uncappedModelTier: r.estimate.uncappedTier ?? null, referenceTier: ref.tier, referencePop: Math.round(ref.pop * 1000) / 1000,
            percentile: Math.round(ref.percentile * 1000) / 1000, window: decision.window, ceiling: decision.ceiling,
            clampedToReference: decision.clampedToReference, cappedByConfidence: decision.cappedByConfidence, range,
            neighbourTier, neighbours: near.map((n) => [n.text, n.tier, Math.round(n.rec * 10) / 10]) } },
      });
    }
  }

  // ------------------------------------------------ staging QC decisions (tools/bank-src/staging-qc.json)
  const qcFile = path.join(ROOT, 'tools/bank-src/staging-qc.json');
  const qc = existsSync(qcFile) ? await readJson(qcFile) : { incorrect: [], ambiguous: [], display: [] };
  const qcApplied = { incorrect: 0, ambiguous: 0, display: 0, notFound: [] };
  const findNew = (qid, text) => { const l = additions.get(qid) ?? []; const i = l.findIndex((x) => x.answer.text === text); return { l, i }; };
  for (const d of qc.incorrect ?? []) {
    const { l, i } = findNew(d.questionId, d.text);
    if (i < 0) { qcApplied.notFound.push(`incorrect ${d.questionId}: ${d.text}`); continue; }
    pending.push({ questionId: d.questionId, text: d.text, entityId: l[i].meta.entityId, reason: 'qc-incorrect', detail: d.reason });
    l.splice(i, 1); qcApplied.incorrect++;
  }
  for (const d of qc.display ?? []) {
    const { l, i } = findNew(d.questionId, d.text);
    if (i < 0) { qcApplied.notFound.push(`display ${d.questionId}: ${d.text}`); continue; }
    const ans = l[i].answer;
    l[i].answer = { ...ans, text: d.display, aliases: [...new Set([d.text, ...ans.aliases])].filter((x) => x !== d.display) };
    l[i].meta.displayFrom = d.text;
    review.push({ questionId: d.questionId, text: d.display, entityId: l[i].meta.entityId, flag: 'display-changed', detail: `was “${d.text}”: ${d.reason}` });
    qcApplied.display++;
  }
  for (const d of qc.ambiguous ?? []) {
    const { l, i } = findNew(d.questionId, d.text);
    if (i < 0) { qcApplied.notFound.push(`ambiguous ${d.questionId}: ${d.text}`); continue; }
    review.push({ questionId: d.questionId, text: d.text, entityId: l[i].meta.entityId, flag: 'qc-ambiguous', detail: d.reason });
    qcApplied.ambiguous++;
  }
  if (qcApplied.notFound.length) console.warn(`staging QC entries not found: ${qcApplied.notFound.join('; ')}`);

  // ------------------------------------------------ alias proposals for existing answers
  const aliasAdds = new Map(); // qid -> [{ index, text, from }]
  const memDir = path.join(ROOT, 'pipeline/content/memberships');
  for (const q of prod.questions) {
    const file = path.join(memDir, `${q.id}.jsonl`);
    if (q.setType === 'closed' || !existsSync(file)) continue;
    const lines = (await readFile(file, 'utf8')).split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
    const spellings = new Set(q.answers.flatMap((a) => [a.text, ...(a.aliases || [])]).map((s) => compact(fold(normalize(s)))));
    for (const rec of lines) {
      if (rec.origin !== 'existing' || !rec.bank || !rec.entityId?.startsWith('wd:')) continue;
      if (rec.validity?.status !== 'validated' || (rec.link?.alternatives?.length ?? 0) > 0) continue; // only unambiguous, source-backed links
      const a = q.answers[rec.bank.index];
      if (!a || a.text !== rec.bank.text) continue;
      for (const c of aliasCandidates(rec, spellings)) {
        if (!aliasAdds.has(q.id)) aliasAdds.set(q.id, []);
        aliasAdds.get(q.id).push({ index: rec.bank.index, text: c.text, from: c.from, entityId: rec.entityId });
        spellings.add(compact(fold(normalize(c.text))));
      }
    }
  }

  // ------------------------------------------------ assemble + matcher QC, repeated until clean
  const prodMatcher = createMatcher({ questions: prod.questions, gazetteer: prod.gazetteer });
  const baseline = new Map(); // qid -> probes with production results
  for (const q of prod.questions) baseline.set(q.id, probesOf(q, q.answers.length).map((p) => ({ ...p, before: prodMatcher.check(q, p.input) })));

  const assemble = () => prod.questions.map((q) => {
    const extra = additions.get(q.id) ?? [];
    const al = aliasAdds.get(q.id) ?? [];
    if (!extra.length && !al.length) return q;
    const answers = q.answers.map((a, i) => {
      const add = al.filter((x) => x.index === i).map((x) => x.text);
      return add.length ? { ...a, aliases: [...(a.aliases || []), ...add] } : a;
    });
    return { ...q, answers: [...answers, ...extra.map((x) => x.answer)] };
  });

  const rounds = [];
  let questions, matcher, homonyms = [];
  for (let round = 1; round <= 8; round++) {
    questions = assemble();
    matcher = createMatcher({ questions, gazetteer: prod.gazetteer, config: mcfg });
    const removeAnswer = new Map(), removeAlias = new Set();
    // 1. new answers must reach themselves (no duplicate identity with an existing spelling)
    for (const q of questions) {
      const n0 = byId.get(q.id).answers.length;
      for (let i = n0; i < q.answers.length; i++) {
        for (const s of [q.answers[i].text, ...(q.answers[i].aliases || [])]) {
          const r = matcher.check(q, s);
          if (!(r.status === 'ok' && r.answerIndex === i)) removeAnswer.set(`${q.id}\u0000${q.answers[i].text}`, { reason: r.status === 'ok' && r.answerIndex < n0 ? 'duplicate-of-existing' : 'self-match-failed', detail: `${s} -> ${r.status}${r.matched ? ' ' + r.matched : ''}` });
        }
      }
    }
    // 2. existing spellings keep their result everywhere; an existing typo may be lost (counted)
    //    but never fuzzy-redirected to a different answer
    const kinds = { spelling: 0, redirect: 0, 'exact-other': 0, lost: 0 };
    const regressionSamples = [];
    for (const q of questions) {
      const n0 = byId.get(q.id).answers.length;
      const idx = matcher.indexOf(q);
      for (const p of baseline.get(q.id)) {
        const after = matcher.check(q, p.input);
        if (!regressed(p.before, after)) continue;
        const kind = regressionKind(p, after, n0);
        kinds[kind]++;
        const pk = keyOf(p.input);
        const ownKeys = idx.fuzzyKeys.filter((f) => f.answer === p.answer).map((f) => f.key);
        // added aliases of existing answers are optional: any regression near one removes it
        for (const x of aliasAdds.get(q.id) ?? []) {
          const xk = keyOf(x.text);
          if (editDistance(pk, xk, 3) <= 3 || ownKeys.some((k) => editDistance(k, xk, 2) <= 2)) removeAlias.add(`${q.id}\u0000${x.index}\u0000${x.text}`);
        }
        if (kind === 'lost' || kind === 'exact-other') continue; // accepted cost, measured at the end
        if (regressionSamples.length < 40) regressionSamples.push({ questionId: q.id, input: p.input, kind, before: p.before.matched, after: after.status + (after.matched ? ' ' + after.matched : '') });
        // culprits: new answers close to the probe or to the answer it belongs to
        for (const fk of idx.fuzzyKeys) {
          if (fk.answer < n0) continue;
          const close = editDistance(pk, fk.key, 3) <= 3 || ownKeys.some((k) => editDistance(k, fk.key, 2) <= 2);
          if (close) removeAnswer.set(`${q.id}\u0000${q.answers[fk.answer].text}`, { reason: 'matcher-conflict', detail: `${p.kind} “${p.input}” (${p.before.matched}) -> ${after.status}${after.matched ? ' ' + after.matched : ''}` });
        }
      }
    }
    // 3. an input the game knows as something else (a gazetteer place, another question's answer)
    //    that now matches in this question
    const dropNewAlias = [];
    let collisions = 0, sameEntity = 0;
    homonyms = [];
    for (const q of questions) {
      const n0 = byId.get(q.id).answers.length, list = additions.get(q.id) ?? [], al = aliasAdds.get(q.id) ?? [];
      if (!list.length && !al.length) continue;
      const pq = byId.get(q.id);
      for (const k of knownInputs) {
        if (k.owner === q.id) continue;
        const after = matcher.check(q, k.input);
        if (after.status !== 'ok') continue;
        const before = prodMatcher.check(pq, k.input);
        if (before.status === 'ok' && before.answerIndex === after.answerIndex) continue;
        const ent = after.answerIndex >= n0 ? list[after.answerIndex - n0]?.meta.entityId : linkOf.get(`${q.id}#${after.answerIndex}`);
        if (k.entity && ent && k.entity === ent) { sameEntity++; continue; }
        // which spelling of the answer took the input?
        const target = q.answers[after.answerIndex];
        // (an exact/folded hit on a spelling beats a fuzzy one on another spelling)
        const solo = (sp) => { const one = { ...q, answers: [{ text: sp, aliases: [] }] }; return createMatcher({ questions: [one], config: mcfg }).check(one, k.input); };
        const spellings = [target.text, ...(target.aliases || [])];
        const tried = spellings.map((sp) => ({ sp, r: solo(sp) })).filter((x) => x.r.status === 'ok');
        const took = (tried.find((x) => x.r.via !== 'fuzzy') ?? tried[0])?.sp;
        const detail = `“${k.input}” (${k.from}${k.owner ? ' ' + k.owner : ''}) -> ${target.text}`;
        if (after.answerIndex < n0) {
          collisions++;
          if (al.some((x) => x.index === after.answerIndex && x.text === took)) removeAlias.add(`${q.id}\u0000${after.answerIndex}\u0000${took}`);
          continue;
        }
        if (took && took !== target.text) { collisions++; dropNewAlias.push({ qid: q.id, text: target.text, alias: took, detail }); continue; }
        // the new answer's own name: exact/folded on the full name or on its suffix short form
        const form = keyOf(k.input) === keyOf(target.text) ? 'full' : 'short';
        if (after.via !== 'fuzzy' && !(k.from === 'gazetteer' && form === 'full')) {
          homonyms.push({ questionId: q.id, text: target.text, input: k.input, from: k.from, owner: k.owner, form });
          continue;
        }
        collisions++;
        removeAnswer.set(`${q.id}\u0000${target.text}`, { reason: 'known-entity-collision', detail: `${detail} (${after.via}, ${form})`, review: 'ambiguous' });
      }
    }
    for (const d of dropNewAlias) {
      const x = (additions.get(d.qid) ?? []).find((y) => y.answer.text === d.text);
      if (!x || !x.answer.aliases.includes(d.alias)) continue;
      x.answer.aliases = x.answer.aliases.filter((a) => a !== d.alias);
      pending.push({ questionId: d.qid, text: d.alias, reason: 'alias-known-entity-collision', detail: `alias of new answer ${d.text}: ${d.detail}` });
    }
    const blocking = kinds.spelling + kinds.redirect + collisions;
    rounds.push({ round, regressions: kinds, collisions, sameEntity, homonyms: homonyms.length, droppedNewAliases: dropNewAlias.length, removedAnswers: removeAnswer.size, removedAliases: removeAlias.size, samples: regressionSamples.slice(0, 15) });
    console.log(`round ${round}: regressions ${JSON.stringify(kinds)}, ${collisions} collisions (${sameEntity} same entity, ${homonyms.length} homonyms allowed); remove ${removeAnswer.size} answers, ${removeAlias.size} aliases, ${dropNewAlias.length} new-answer aliases`);
    if (!removeAnswer.size && !removeAlias.size && !dropNewAlias.length) {
      if (blocking) throw new Error(`${blocking} blocking regressions / collisions without an identifiable culprit`);
      break;
    }
    for (const [key, why] of removeAnswer) {
      const [qid, text] = key.split('\u0000');
      const list = additions.get(qid) ?? [];
      const i = list.findIndex((x) => x.answer.text === text);
      if (i >= 0) { pending.push({ questionId: qid, text, entityId: list[i].meta.entityId, ...why }); list.splice(i, 1); }
    }
    for (const key of removeAlias) {
      const [qid, index, text] = key.split('\u0000');
      aliasAdds.set(qid, (aliasAdds.get(qid) ?? []).filter((x) => !(String(x.index) === index && x.text === text)));
      pending.push({ questionId: qid, text, reason: 'alias-matcher-conflict', detail: `alias for answer #${index}` });
    }
    if (round === 8) throw new Error('matcher QC did not converge');
  }

  // ------------------------------------------------ final matcher cost: every existing probe, prod vs staging
  const probeCost = { probes: 0, unchanged: 0, gained: 0, lost: { spelling: 0, typo: 0 }, toNewExact: 0, redirectedFuzzy: 0, lostSamples: [] };
  for (const q of questions) {
    const n0 = byId.get(q.id).answers.length;
    for (const p of baseline.get(q.id)) {
      probeCost.probes++;
      const after = matcher.check(q, p.input);
      if (same(p.before, after)) { probeCost.unchanged++; continue; }
      if (p.before.status !== 'ok') { if (after.status === 'ok' && after.answerIndex === p.answer) probeCost.gained++; continue; }
      const kind = regressionKind(p, after, n0);
      if (kind === 'spelling') probeCost.lost.spelling++;
      else if (kind === 'redirect') probeCost.redirectedFuzzy++;
      else if (kind === 'exact-other') probeCost.toNewExact++;
      else probeCost.lost.typo++;
      if (probeCost.lostSamples.length < 400) probeCost.lostSamples.push({ questionId: q.id, input: p.input, answer: p.before.matched, after: after.status + (after.matched ? ' ' + after.matched : '') });
    }
  }
  if (probeCost.lost.spelling || probeCost.redirectedFuzzy) throw new Error(`matcher QC: ${probeCost.lost.spelling} spellings lost, ${probeCost.redirectedFuzzy} fuzzy redirects`);

  // ------------------------------------------------ invariants: existing answers untouched
  const preserved = { answers: 0, changed: [] };
  for (const q of questions) {
    const p = byId.get(q.id);
    p.answers.forEach((a, i) => {
      const b = q.answers[i];
      preserved.answers++;
      if (b.text !== a.text || b.pop !== a.pop || JSON.stringify((b.aliases || []).slice(0, (a.aliases || []).length)) !== JSON.stringify(a.aliases || [])) preserved.changed.push(`${q.id}#${i}`);
    });
    if (p.setType === 'closed' && q.answers.length !== p.answers.length) preserved.changed.push(`${q.id}: closed list changed`);
  }
  if (preserved.changed.length) throw new Error(`existing answers changed: ${preserved.changed.slice(0, 5).join(', ')}`);

  // false-acceptance probe: other questions' answers and the gazetteer, tried against every
  // expanded question; a new acceptance must be an exact/folded hit on a new answer (same name)
  const newAccept = { exactOnNew: 0, fuzzyOnNew: 0, onExisting: 0, samples: [] };
  const others = [...prod.gazetteer.flatMap((g) => [g.text]), ...prod.questions.flatMap((q) => q.answers.map((a) => a.text))];
  for (const q of questions) {
    if (!(additions.get(q.id)?.length) && !(aliasAdds.get(q.id)?.length)) continue;
    const pq = byId.get(q.id), n0 = pq.answers.length;
    for (const input of others) {
      const before = prodMatcher.check(pq, input), after = matcher.check(q, input);
      if (same(before, after) || after.status !== 'ok') continue;
      if (after.answerIndex >= n0) after.via === 'fuzzy' ? newAccept.fuzzyOnNew++ : newAccept.exactOnNew++;
      else newAccept.onExisting++;
      if (newAccept.samples.length < 30) newAccept.samples.push({ questionId: q.id, input, before: before.status, after: `${after.via} ${after.matched}` });
    }
  }

  // ------------------------------------------------ write
  const staged = { manifest: { ...prod.manifest, version: `${prod.manifest.version}-staging`, staging: true, matcher: matcherOptions,
    note: prod.manifest.note + ' Staging: yeni cevaplar yüzde taşımaz, kanıta dayalı kademe tahmini taşır.' }, questions, gazetteer: prod.gazetteer };
  const check = checkBank(staged);
  await rm(path.join(OUT, 'bank'), { recursive: true, force: true });
  await mkdir(path.join(OUT, 'bank/questions'), { recursive: true });
  await mkdir(path.join(OUT, 'meta'), { recursive: true });
  for (const c of prod.manifest.categories) {
    const qs = questions.filter((q) => q.category === c.id).map(({ category, ...q }) => q);
    await writeFile(path.join(OUT, 'bank/questions', c.file), JSON.stringify({ category: c.id, questions: qs }, null, 1) + '\n');
  }
  await writeFile(path.join(OUT, 'bank/manifest.json'), JSON.stringify(staged.manifest, null, 1) + '\n');
  await writeFile(path.join(OUT, 'bank/gazetteer.json'), await readFile(path.join(ROOT, 'data/gazetteer.json')));

  const tierDist = (qs, sel) => { const d = Object.fromEntries(TIERS.map((t) => [t.id, 0])); for (const q of qs) for (const a of sel(q)) d[a.pop != null ? tierFor(a.pop).id : a.estimate.tier]++; return d; };
  const perQuestion = {};
  for (const q of questions) {
    const n0 = byId.get(q.id).answers.length, added = q.answers.length - n0;
    if (!added && !discovered[q.id] && !(aliasAdds.get(q.id)?.length)) continue;
    perQuestion[q.id] = { category: q.category, before: n0, after: q.answers.length, added, aliasesAdded: aliasAdds.get(q.id)?.length ?? 0,
      tiers: tierDist([q], (x) => x.answers.slice(n0)), discovered: discovered[q.id] ?? null,
      pending: pending.filter((p) => p.questionId === q.id).length };
  }
  const reasons = {};
  for (const p of pending) reasons[p.reason] = (reasons[p.reason] ?? 0) + 1;
  const sum = (k) => Object.values(discovered).reduce((s, d) => s + d[k], 0);
  const summary = {
    format: 'nadir-staging-summary/1', builtFrom: { production: prod.manifest.version, k: K, minRefs: MIN_REFS, modelVersion: model.modelVersion },
    answers: { before: prod.questions.reduce((s, q) => s + q.answers.length, 0), after: questions.reduce((s, q) => s + q.answers.length, 0) },
    candidates: { validatedByPipeline: sum('validated'), uncertainInPipeline: sum('uncertain'), rejectedByPipeline: sum('rejected'),
      added: [...additions.values()].reduce((s, l) => s + l.length, 0), pending: pending.length, pendingByReason: reasons },
    aliases: { addedToExisting: [...aliasAdds.values()].reduce((s, l) => s + l.length, 0), conflicts: reasons['alias-matcher-conflict'] ?? 0 },
    tiers: { existing: tierDist(prod.questions, (q) => q.answers), added: tierDist(questions, (q) => q.answers.slice(byId.get(q.id).answers.length)),
      addedRange: [...additions.values()].flat().reduce((m, x) => ((m[x.meta.rarity.range] = (m[x.meta.rarity.range] ?? 0) + 1), m), {}) },
    tierBasis: { rule: 'min(clamp(model, reference ± window), ceiling)', policy, ceilings: model.confidence.maxTierByLevel,
      previousNeighbourBasis: [...additions.values()].flat().reduce((m, x) => ((m[x.meta.rarity.neighbourTier] = (m[x.meta.rarity.neighbourTier] ?? 0) + 1), m), {}) },
    qc: qcApplied,
    preserved, matcherQC: { options: matcherOptions, rounds, probes: [...baseline.values()].reduce((s, l) => s + l.length, 0),
      probeCost: { ...probeCost, lostSamples: probeCost.lostSamples.length }, homonymsAllowed: homonyms.length, newAcceptances: newAccept },
    bankCheck: { errors: check.errors, warnings: check.warnings.length },
    perQuestion,
  };
  await writeFile(path.join(OUT, 'meta/summary.json'), JSON.stringify(summary, null, 1) + '\n');
  // one record per line: compact, and a rebuild reads as a per-answer diff
  const lines = (obj) => '{\n' + Object.entries(obj).map(([k, l]) => ` ${JSON.stringify(k)}: [\n` + l.map((x) => '  ' + JSON.stringify(x)).join(',\n') + '\n ]').join(',\n') + '\n}\n';
  await writeFile(path.join(OUT, 'meta/additions.json'), lines(Object.fromEntries([...additions].map(([k, l]) => [k, l.map((x) => ({ text: x.answer.text, aliases: x.answer.aliases, tier: x.answer.estimate.tier, ...x.meta }))]))));
  await writeFile(path.join(OUT, 'meta/aliases.json'), JSON.stringify(Object.fromEntries([...aliasAdds].filter(([, l]) => l.length)), null, 1) + '\n');
  await writeFile(path.join(OUT, 'meta/pending.json'), '[\n' + pending.map((x) => ' ' + JSON.stringify(x)).join(',\n') + '\n]\n');
  // what a reviewer should look at: in the bank but flagged, plus pending entries marked ambiguous
  const reviewOut = {
    inBank: [...review, ...homonyms.map((h) => ({ questionId: h.questionId, text: h.text, flag: `homonym-${h.form}`, detail: `“${h.input}” is also ${h.from === 'gazetteer' ? 'a gazetteer place' : 'an answer in ' + h.owner}` }))],
    pendingAmbiguous: pending.filter((x) => x.review === 'ambiguous'),
    lostTypos: probeCost.lostSamples,
  };
  await writeFile(path.join(OUT, 'meta/review.json'), lines(reviewOut));
  console.log(`staging bank: ${summary.answers.before} -> ${summary.answers.after} answers; ${summary.candidates.added} added, ${pending.length} pending; ${summary.aliases.addedToExisting} aliases; bank check ${check.errors.length} errors`);
  if (check.errors.length) { console.log(check.errors.slice(0, 10).join('\n')); process.exitCode = 1; }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
