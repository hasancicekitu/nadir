import { TIERS, RANKS } from '../config.js';

/** Tier for an estimated popularity percentage. */
export function tierFor(pct, tiers = TIERS) {
  for (const t of tiers) {
    if (pct >= t.min && pct < t.max) return t;
  }
  return pct >= tiers[0].min ? tiers[0] : tiers[tiers.length - 1];
}

/**
 * Depth in metres for a percentage: interpolated inside the tier's depth band
 * on a log scale, so small differences among rare answers stay visible.
 */
export function depthFor(pct, tiers = TIERS) {
  const t = tierFor(pct, tiers);
  const hi = Number.isFinite(t.max) ? t.max : 60;   // treat 60% as "fully surfaced"
  const lo = t.min > 0 ? t.min : 0.05;
  const p = Math.min(Math.max(pct, lo), hi);
  const f = (Math.log(hi) - Math.log(p)) / (Math.log(hi) - Math.log(lo)); // 0 at top of zone, 1 at bottom
  return Math.round(t.depthFrom + f * (t.depthTo - t.depthFrom));
}

/**
 * Ordering key, higher = rarer. Classic providers give only a percentage (key = -pct, so the
 * order is exactly "lower % is rarer"); the experimental provider gives `rarity` (metres)
 * because its model-scored answers have a tier and no percentage.
 */
export const rarityKey = (stat) => stat.rarity ?? (stat.pct != null ? -stat.pct : stat.orderKey);

/**
 * Stats for an answer that has a tier estimate and no percentage (an answer added after the
 * editorial values were frozen). Depth is the middle of the tier's band. `orderKey` only places
 * the answer among percentage-ranked answers for ordering (on the same scale as -pct, at the
 * tier's geometric centre); it is never shown and is not a player share.
 */
export function tierEstimateStat(answer, tiers = TIERS) {
  const t = tiers.find((x) => x.id === answer.estimate.tier);
  const hi = Number.isFinite(t.max) ? t.max : 60;
  const lo = t.min > 0 ? t.min : 0.05;
  return {
    pct: null, source: 'tier-estimate', sampleSize: null, tierId: t.id,
    depth: Math.round((t.depthFrom + t.depthTo) / 2), orderKey: -Math.sqrt(hi * lo),
  };
}

/** True when an answer is scored by a tier estimate rather than an editorial percentage. */
export const hasTierEstimate = (a) => a.pop == null && !!a.estimate?.tier;

export function rankFor(avgPoints, ranks = RANKS) {
  let r = ranks[0];
  for (const x of ranks) if (avgPoints >= x.minAvg) r = x;
  return r;
}

/** Human explanation of why a pct landed in its tier, e.g. "%2–5". */
export function tierRangeLabel(t) {
  const f = (n) => String(n).replace('.', ',');
  if (!Number.isFinite(t.max)) return `%${f(t.min)} ve üstü`;
  if (t.min === 0) return `%${f(t.max)} altı`;
  return `%${f(t.min)}–${f(t.max)}`;
}

export function formatPct(pct) {
  if (pct < 0.1) return '%0,1 altı';
  const digits = pct < 10 ? 1 : 0;
  return '%' + pct.toFixed(digits).replace('.', ',');
}
