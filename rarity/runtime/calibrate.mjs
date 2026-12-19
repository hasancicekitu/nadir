// Calibration comparison: Classic (editorial) vs Experimental (model + fallback policy) on the
// real bank, from the tracked snapshot only (offline, deterministic).
//
//   node rarity/cli.mjs calibrate   → rarity/out/kalibrasyon.json (numbers behind KALIBRASYON.md)
//
// Two kinds of average are kept apart:
//   uniform  – mean over answers, every answer counted once. Describes the answer LIST, not play.
//   expected – what a player scores if they name answers in proportion to the editorial share
//              (pop, normalised per question), averaged over questions. A proxy for real choice
//              frequencies, which we do not have; it is NOT a measurement.
import { assessWithSignals, TIERS, tierFor } from '../core/engine.mjs';
import { answerKey, decide, DEFAULT_POLICY } from '../../src/data/experimentalRarity.js';

const PTS = Object.fromEntries(TIERS.map((t) => [t.id, t.points]));
const round = (x, d = 1) => (x == null || Number.isNaN(x) ? null : Math.round(x * 10 ** d) / 10 ** d);
const CONF = { high: 'h', medium: 'm', low: 'l', insufficient: 'i' };
const LINK = { linked: 'l', prominent: 'p', ambiguous: 'a', untyped: 'u' };

function median(xs) {
  if (!xs.length) return null;
  const s = xs.slice().sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const dist = (tiers) => TIERS.map((t) => tiers.filter((x) => x === t.id).length);

/** Assess every snapshot answer with a model (thresholds may be shifted) and apply a policy. */
export function scoreBank(snap, model, { policy = DEFAULT_POLICY, shift = 0 } = {}) {
  const m = shift ? shiftModel(model, shift) : model;
  return snap.items.map(({ item, link, signals }) => {
    const r = assessWithSignals(item, signals, m);
    const ed = tierFor(item.pop).id;
    const entry = [answerKey(item.text), r.estimate.tier ?? null, CONF[r.confidence.level], LINK[link] ?? 'n', null];
    const d = decide(entry, item.text, ed, policy);
    const exp = d.use === 'model' ? d.tier : ed;
    return {
      q: item.questionId, i: item.index, text: item.text, cat: item.category, pop: item.pop, link,
      editorial: ed, model: r.estimate.tier ?? null, uncapped: r.estimate.uncappedTier ?? null, conf: r.confidence.level,
      index: r.recognition?.target.index ?? null, flags: r.confidence.flags,
      experimental: exp, use: d.use, reason: d.reason,
    };
  });
}

function shiftModel(model, shift) {
  const T = model.tiers.indexThresholds;
  const shifted = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v.map((x) => x + shift)]));
  return { ...model, tiers: { ...model.tiers, indexThresholds: shifted } };
}

/** Points summary for one scoring ('editorial' | 'experimental' | 'model'). */
function pointsOf(rows, key) {
  const use = rows.filter((r) => r[key] != null);
  const pts = use.map((r) => PTS[r[key]]);
  // expected per question: share-weighted (editorial pop as the choice-frequency proxy)
  const byQ = new Map();
  for (const r of use) (byQ.get(r.q) ?? byQ.set(r.q, []).get(r.q)).push(r);
  const perQ = [...byQ.values()].map((rs) => {
    const w = rs.reduce((s, r) => s + r.pop, 0);
    return w > 0 ? rs.reduce((s, r) => s + r.pop * PTS[r[key]], 0) / w : null;
  }).filter((x) => x != null);
  // a stronger player: only answers the player could plausibly know are named, weighted by share,
  // but the top three most common answers are skipped (players hunting for rare answers)
  const perQRare = [...byQ.values()].map((rs) => {
    const rest = rs.slice().sort((a, b) => b.pop - a.pop).slice(3);
    const w = rest.reduce((s, r) => s + r.pop, 0);
    return w > 0 ? rest.reduce((s, r) => s + r.pop * PTS[r[key]], 0) / w : null;
  }).filter((x) => x != null);
  return {
    n: use.length, dist: dist(use.map((r) => r[key])),
    uniformMean: round(mean(pts)), uniformMedian: median(pts),
    expectedMean: round(mean(perQ)), expectedMedian: round(median(perQ)),
    expectedSkipTop3: round(mean(perQRare)),
  };
}

function compareRows(rows) {
  const diff = rows.map((r) => r.experimental - r.editorial);
  return {
    same: diff.filter((d) => d === 0).length,
    within1: diff.filter((d) => Math.abs(d) <= 1).length,
    rarer: diff.filter((d) => d > 0).length,
    commoner: diff.filter((d) => d < 0).length,
  };
}

export function calibrate(snap, model) {
  const rows = scoreBank(snap, model);
  const modelRows = rows.filter((r) => r.use === 'model');

  const reasons = {};
  for (const r of rows) reasons[r.reason] = (reasons[r.reason] ?? 0) + 1;

  const cats = [...new Set(rows.map((r) => r.cat))].sort();
  const byCategory = cats.map((c) => {
    const rs = rows.filter((r) => r.cat === c);
    return {
      category: c, answers: rs.length, modelUsed: rs.filter((r) => r.use === 'model').length,
      classic: pointsOf(rs, 'editorial'), experimental: pointsOf(rs, 'experimental'),
      rawModel: pointsOf(rs, 'model'),
    };
  });

  // biggest disagreements where the model actually scores (effective) and in the raw model
  const pick = (r) => ({ q: r.q, text: r.text, pop: r.pop, editorial: r.editorial, model: r.model, experimental: r.experimental, conf: r.conf, reason: r.reason, link: r.link, index: r.index, flags: r.flags });
  const rawGap = rows.filter((r) => r.model != null).map((r) => ({ r, d: r.model - r.editorial }));
  const disagreements = {
    rawModelMuchCommoner: rawGap.filter((x) => x.d <= -3).length,
    rawModelMuchRarer: rawGap.filter((x) => x.d >= 3).length,
    rawRarerExamples: rawGap.filter((x) => x.d >= 2).sort((a, b) => b.d - a.d || b.r.pop - a.r.pop).slice(0, 25).map((x) => pick(x.r)),
    rawCommonerExamples: rawGap.filter((x) => x.d <= -4).sort((a, b) => a.d - b.d || a.r.pop - b.r.pop).slice(0, 25).map((x) => pick(x.r)),
  };
  // potentially unfair rewards under the effective experimental scoring
  const unfair = {
    // more points than Classic for an answer editors judged common (>= 10%)
    overReward: modelRows.filter((r) => r.experimental > r.editorial && r.pop >= 10).map(pick),
    // fewer points than Classic for an answer editors judged rare (< 2%), by 2+ tiers
    underReward: modelRows.filter((r) => r.editorial - r.experimental >= 2 && r.pop < 2).map(pick),
    // prominent (not exact) entity links that still score with the model
    prominentScored: modelRows.filter((r) => r.link === 'prominent').map(pick),
  };

  const sensitivity = [-10, -5, 0, 5, 10].map((shift) => {
    const rs = shift ? scoreBank(snap, model, { shift }) : rows;
    return { shift, thresholds: model.tiers.indexThresholds.default.map((x) => x + shift), rawModel: pointsOf(rs, 'model'), experimental: pointsOf(rs, 'experimental'), modelUsed: rs.filter((r) => r.use === 'model').length, ...compareRows(rs.filter((r) => r.use === 'model')) };
  });
  const policies = {
    'high=clamp2, medium=clamp1 (varsayılan)': DEFAULT_POLICY,
    'high=model, medium=clamp1 (önceki)': { ...DEFAULT_POLICY, high: 'model' },
    'medium=model': { ...DEFAULT_POLICY, medium: 'model' },
    'medium=editorial (yalnız yüksek güven)': { ...DEFAULT_POLICY, medium: 'editorial' },
    'prominent bağlar hariç': { ...DEFAULT_POLICY, uncertainLinks: [...DEFAULT_POLICY.uncertainLinks, 'prominent'] },
    'high=clamp1, medium=clamp1': { ...DEFAULT_POLICY, high: 'clamp1' },
    'low=model (önerilmez)': { ...DEFAULT_POLICY, medium: 'model', low: 'model' },
  };
  const policySensitivity = Object.entries(policies).map(([name, policy]) => {
    const rs = scoreBank(snap, model, { policy });
    return { policy: name, modelUsed: rs.filter((r) => r.use === 'model').length, experimental: pointsOf(rs, 'experimental'), ...compareRows(rs) };
  });

  return {
    modelVersion: model.modelVersion, modelHash: model.hash, snapshotHash: snap.hash,
    answers: rows.length, questions: new Set(rows.map((r) => r.q)).size,
    classic: pointsOf(rows, 'editorial'),
    classicOnModelled: pointsOf(rows.filter((r) => r.model != null), 'editorial'),
    rawModel: pointsOf(rows, 'model'),
    experimental: pointsOf(rows, 'experimental'),
    experimentalVsClassic: compareRows(rows),
    modelScoredVsClassic: compareRows(modelRows),
    reasons, byCategory, disagreements, unfair, sensitivity, policySensitivity,
    rows,
  };
}

/** The rows for named answers, for the report's examples. */
export function examples(cal, list) {
  return list.map(([q, text]) => cal.rows.find((r) => r.q === q && r.text === text) ?? { q, text, missing: true });
}
