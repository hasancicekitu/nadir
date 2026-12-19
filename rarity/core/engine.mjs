// Nadir rarity engine v0.2 (experimental).
//
// assess(item) is a pure function of (item's own signals, frozen model config). No pool,
// rank, list position or batch enters it, so adding answers never moves existing results.
// The concepts the product keeps apart stay in separate fields of the result:
//   validity            whether the answer is accepted (carried from bank / pipeline)
//   recognition.target  estimated recognition in the target audience (0-100, experimental)
//   recognition.general estimated general recognition (0-100, experimental)
//   recall              unprompted recall: not measured
//   observed            measured answer frequency among players (only when data exists)
//   estimate            estimated rarity tier derived from recognition (experimental)
//   editorial           the existing editorial value, untouched
//   confidence          how much of the estimate rests on evidence

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gatherSignals } from './signals.mjs';
import { computeParameters, PARAMS } from './parameters.mjs';
import { round } from './transforms.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../..');
const { TIERS } = await import(pathToFileURL(path.join(ROOT, 'src/config.js')).href);
const { tierFor } = await import(pathToFileURL(path.join(ROOT, 'src/core/scoring.js')).href);
export { TIERS, tierFor };

export function loadModel(file = path.join(ROOT, 'rarity/config/model.json')) {
  const text = readFileSync(file, 'utf8');
  const model = JSON.parse(text);
  model.hash = createHash('sha256').update(text).digest('hex').slice(0, 12);
  return model;
}

// General-audience weights: the target profile with the youth-specific parameters damped
// and the long-horizon ones raised. Used for the separate `recognition.general` figure only.
const GENERAL_SHIFT = { youthTR: 0.4, socialVideo: 0.6, currentMedia: 0.7, longTerm: 1.6, international: 1.3, domesticTR: 1.3, recency: 1.2, domain: 1.2, internetPop: 1 };

// Several parameters can derive from one raw fact (the activity span feeds youth, current,
// long-term and recency). No single input family may hold more than `maxShare` of the
// measured weight; the excess is removed, so correlated proxies cannot dominate.
export function capFamilies(params, weights, maxShare) {
  if (!(maxShare < 1)) return weights;
  const w = { ...weights };
  for (let iter = 0; iter < 5; iter++) {
    const measured = PARAMS.filter((k) => (w[k] ?? 0) > 0 && params[k].status === 'measured');
    const got = measured.reduce((a, k) => a + w[k], 0);
    const fam = {};
    for (const k of measured) fam[params[k].family] = (fam[params[k].family] ?? 0) + w[k];
    const over = Object.entries(fam).filter(([, v]) => v > maxShare * got + 1e-9);
    if (!over.length || Object.keys(fam).length < 2) break;
    for (const [f, v] of over) {
      const rest = got - v, target = (maxShare * rest) / (1 - maxShare);
      for (const k of measured) if (params[k].family === f) w[k] *= target / v;
    }
  }
  return w;
}

function aggregate(params, weights0, maxShare = 1) {
  // coverage: share of the profile's own weight that is measured (before any family cap)
  let total0 = 0, got0 = 0;
  for (const k of PARAMS) {
    const w = weights0[k] ?? 0;
    if (!(w > 0)) continue;
    total0 += w;
    if (params[k].status === 'measured') got0 += w;
  }
  if (!total0) return null;
  const coverage = got0 / total0;
  // point estimate: measured parameters, family-capped weights, renormalised
  const weights = capFamilies(params, weights0, maxShare);
  let got = 0, num = 0;
  for (const k of PARAMS) if ((weights[k] ?? 0) > 0 && params[k].status === 'measured') { got += weights[k]; num += weights[k] * params[k].value; }
  const index = got ? (100 * num) / got : null;
  const contrib = {};
  for (const k of PARAMS) if ((weights[k] ?? 0) > 0 && params[k].status === 'measured') contrib[k] = round((100 * weights[k] * params[k].value) / got, 2);
  return {
    index,
    lower: index == null ? 0 : index * coverage,                         // missing parameters at 0
    upper: index == null ? 100 : index * coverage + 100 * (1 - coverage), // missing parameters at 1
    coverage,
    contributions: contrib,                                             // index points per parameter
  };
}

function confidenceOf(params, weights, flags, agg, model, item) {
  const C = model.confidence;
  const all = new Set(flags);
  if (item.ambiguous) all.add('ambiguous-link');
  const measured = PARAMS.filter((k) => (weights[k] ?? 0) > 0 && params[k].status === 'measured');
  if (measured.length >= 2) {
    // weighted standard deviation of the measured parameters: strong disagreement between
    // signals (e.g. famous abroad, absent at home) lowers confidence
    const W = measured.reduce((a, k) => a + weights[k], 0);
    const mean = measured.reduce((a, k) => a + weights[k] * params[k].value, 0) / W;
    const sd = Math.sqrt(measured.reduce((a, k) => a + weights[k] * (params[k].value - mean) ** 2, 0) / W);
    if (sd >= C.conflictSd) all.add('conflicting-signals');
  }
  // A figure whose public activity ended before the youth window but who is still widely
  // documented: the youth proxy (activity overlap) cannot see legacy fame. Known blind spot.
  const yv = params.youthTR, iv = params.international, dv = params.domain;
  if (yv.status === 'measured' && yv.value < 0.1 && ((iv.value ?? 0) >= 0.5 || (dv.value ?? 0) >= 0.7)) all.add('legacy-youth-gap');
  const families = new Set(measured.map((k) => params[k].family));
  if (families.size < C.minInputFamilies) all.add('narrow-evidence');
  // every measured input comes from Wikipedia/Wikidata readership or presence: one ecosystem,
  // however many parameters it feeds
  if (families.size && C.wikiOnlyFamilies && [...families].every((f) => C.wikiOnlyFamilies.includes(f))) all.add('wiki-only-evidence');
  let score = agg ? agg.coverage : 0;
  for (const fl of all) score *= C.penalties[fl] ?? 1;
  const level = score >= C.levels.high ? 'high' : score >= C.levels.medium ? 'medium' : score >= C.levels.low ? 'low' : 'insufficient';
  const missing = PARAMS.filter((k) => (weights[k] ?? 0) > 0 && params[k].status === 'missing');
  return { score: round(score, 3), level, coverage: agg ? round(agg.coverage, 3) : 0, families: [...families].sort(), missing, flags: [...all].sort() };
}

export function tierFromIndex(index, thresholds) {
  // thresholds: lower bounds of tiers 1..5; below the last is tier 6
  for (let i = 0; i < thresholds.length; i++) if (index >= thresholds[i]) return i + 1;
  return thresholds.length + 1;
}

export function profileFor(item, model) {
  const key = item.profile ?? model.questionProfiles[item.questionId] ?? 'unprofiled';
  return { key, profile: model.profiles[key] ?? model.profiles.unprofiled };
}

export function assessWithSignals(item, signals, model, observed = null) {
  const { key, profile } = profileFor(item, model);
  const tierById = Object.fromEntries(TIERS.map((t) => [t.id, t]));
  const editorial = item.pop != null ? { pop: item.pop, tier: tierFor(item.pop).id, points: tierFor(item.pop).points } : null;
  const base = {
    questionId: item.questionId, index: item.index ?? null, text: item.text, entityId: item.entityId ?? (signals.qid ? `wd:${signals.qid}` : null),
    origin: item.origin, profile: key, modelVersion: model.modelVersion, modelHash: model.hash,
    validity: item.validity ?? null, editorial,
    recall: { status: 'not-measured' },
    observed: observedOf(observed, model),
  };
  if (!signals.linked) {
    return { ...base, recognition: null, estimate: { tier: null, reason: 'unlinked' },
      confidence: { score: 0, level: 'insufficient', coverage: 0, families: [], missing: PARAMS, flags: ['unlinked'] } };
  }
  const { params, span, flags } = computeParameters(signals, profile, model);
  const maxShare = model.aggregation?.maxFamilyShare ?? 1;
  const target = aggregate(params, profile.target, maxShare);
  const gw = Object.fromEntries(PARAMS.map((k) => [k, (profile.target[k] ?? 0) * (GENERAL_SHIFT[k] ?? 1)]));
  const general = aggregate(params, gw, maxShare);
  const confidence = confidenceOf(params, profile.target, flags, target, model, item);

  let estimate;
  if (confidence.level === 'insufficient' || target?.index == null) {
    estimate = { tier: null, reason: 'insufficient-evidence' };
  } else {
    const T = model.tiers.indexThresholds;
    const th = T[item.questionId] ?? T[key] ?? T.default;
    const conservative = target.index + (target.upper - target.index) * (1 - confidence.score);
    const raw = tierFromIndex(conservative, th);
    const cap = model.confidence.maxTierByLevel[confidence.level] ?? 6;
    const t = Math.min(raw, cap);
    estimate = { tier: t, tierName: tierById[t].name, points: tierById[t].points, uncappedTier: tierFromIndex(target.index, th), conservativeIndex: round(conservative, 2), capped: t < raw, capReason: t < raw ? `confidence ${confidence.level} -> max tier ${cap}` : null, basis: 'recognition-index (experimental)' };
  }
  return {
    ...base,
    recognition: {
      target: { index: round(target.index, 2), lower: round(target.lower, 2), upper: round(target.upper, 2), contributions: target.contributions },
      general: { index: round(general.index, 2), lower: round(general.lower, 2), upper: round(general.upper, 2) },
      params: Object.fromEntries(PARAMS.map((k) => [k, { ...params[k], value: round(params[k].value, 4), weight: profile.target[k] ?? 0 }])),
      span: { start: span.start, end: span.end, active: span.active },
      sources: signals.sources,
    },
    estimate,
    confidence,
  };
}

// Measured answer frequency with a Wilson interval; null when there is no player data.
export function observedOf(o, model) {
  if (!o || o.status !== 'measured') return { status: 'not-measured' };
  const n = o.data.rounds, k = o.data.count, z = model.recalibration.observedProposal.z;
  if (!(n > 0)) return { status: 'not-measured' };
  const p = k / n, d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return { status: 'measured', rounds: n, count: k, pct: round(100 * p, 3), ci: [round(100 * Math.max(0, c - h), 3), round(100 * Math.min(1, c + h), 3)] };
}

export function assess(item, providers, model) {
  const { signals, observed } = gatherSignals(item, providers);
  return assessWithSignals(item, signals, model, observed);
}

// Independent per item: the map is only for convenience. Order and batch do not matter.
export const assessAll = (items, providers, model) => items.map((it) => assess(it, providers, model));
