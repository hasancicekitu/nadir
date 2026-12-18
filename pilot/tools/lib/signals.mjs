// Popularity signals. NONE of these is a recall probability. The composite below is an
// uncalibrated ordering aid: it becomes a recall estimate only after it has been fitted
// to human ratings (see the rating sheets), and even then it is an estimate.

const log10p = (x) => Math.log10(1 + Math.max(0, x || 0));

export const COMPOSITE_WEIGHTS = { pageviews: 0.7, sitelinks: 0.3 };

/**
 * Composite in [0, 1] per candidate, scaled by the maximum inside the set.
 * Page views are used only when every candidate in the set has them; otherwise the
 * whole set falls back to sitelinks only (marked partial), so scores stay comparable.
 * A candidate with no Turkish article has page views { median: 0 }, not missing.
 */
export function composite(cands, weights = COMPOSITE_WEIGHTS) {
  const usePv = cands.length > 0 && cands.every((c) => c.signals.pageviews);
  const pvMax = Math.max(1e-9, ...cands.map((c) => log10p(c.signals.pageviews?.median)));
  const slMax = Math.max(1e-9, ...cands.map((c) => log10p(c.signals.sitelinks)));
  for (const c of cands) {
    const sl = log10p(c.signals.sitelinks) / slMax;
    const value = usePv ? weights.pageviews * (log10p(c.signals.pageviews.median) / pvMax) + weights.sitelinks * sl : sl;
    c.signalScore = { composite: Math.round(1000 * value) / 1000, partial: !usePv, percentile: null, rank: null };
  }
  const sorted = cands.slice().sort((a, b) => b.signalScore.composite - a.signalScore.composite);
  sorted.forEach((c, i) => {
    c.signalScore.rank = i + 1;
    c.signalScore.percentile = sorted.length > 1 ? Math.round(1000 * (1 - i / (sorted.length - 1))) / 10 : 100;
  });
  return cands;
}

/** Average ranks (ties share the mean rank). */
export function ranks(xs) {
  const order = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]);
  const r = new Array(xs.length);
  for (let i = 0; i < order.length;) {
    let j = i;
    while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j++;
    const mean = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[order[k][1]] = mean;
    i = j + 1;
  }
  return r;
}

/** Spearman rank correlation, or null for fewer than 3 pairs / no variance. */
export function spearman(a, b) {
  if (a.length !== b.length || a.length < 3) return null;
  const ra = ranks(a), rb = ranks(b);
  const n = a.length;
  const ma = ra.reduce((s, x) => s + x, 0) / n, mb = rb.reduce((s, x) => s + x, 0) / n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) { num += (ra[i] - ma) * (rb[i] - mb); da += (ra[i] - ma) ** 2; db += (rb[i] - mb) ** 2; }
  return da && db ? Math.round(1000 * num / Math.sqrt(da * db)) / 1000 : null;
}
