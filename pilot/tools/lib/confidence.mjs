// Validity confidence: "is this a correct answer to the question?" It is kept apart
// from popularity ("would players think of it?"). The pipeline never accepts anything:
// bands only decide how a human reviews it.
//
//   reject  a hard rule failed (e.g. the person is a padişah). Listed, never proposed.
//   high    strong evidence and no flags: may be approved in batches (with spot checks).
//   medium  decent evidence, or any flag: reviewed one by one.
//   low     weak evidence: rejected unless a reviewer promotes it.

export const BANDS = { high: 0.8, medium: 0.5 };

export function band(score, { hardFails = [], flags = [] } = {}) {
  if (hardFails.length) return 'reject';
  if (score >= BANDS.high) return flags.length ? 'medium' : 'high';
  if (score >= BANDS.medium) return 'medium';
  return 'low';
}

/**
 * Run a spec's assess() and turn it into a validity record.
 * A spec may set `maxBand: 'medium'` when its sources cannot establish validity well
 * enough for batch approval: every candidate is then reviewed one by one.
 */
export function assessValidity(spec, candidate) {
  const { evidence = [], hardFails = [], flags = [] } = spec.assess(candidate) || {};
  const score = Math.min(1, Math.round(100 * evidence.reduce((s, e) => s + e.weight, 0)) / 100);
  let b = band(score, { hardFails, flags });
  const capped = spec.maxBand === 'medium' && b === 'high';
  if (capped) b = 'medium';
  return { confidence: score, band: b, capped, evidence, hardFails, flags };
}
