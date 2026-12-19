// Absolute transforms: every value depends only on the input and frozen reference
// points from the model config, never on other answers in the pool.

export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const round = (x, d = 4) => (x == null ? null : Math.round(x * 10 ** d) / 10 ** d);

// log scale between two frozen reference points: lo -> 0, hi -> 1
export function logScale(x, { lo, hi }) {
  if (x == null || !(x >= 0)) return null;
  return clamp01((Math.log(1 + x) - Math.log(1 + lo)) / (Math.log(1 + hi) - Math.log(1 + lo)));
}

export const decay = (years, tau) => (years == null ? null : Math.exp(-Math.max(0, years) / tau));

// Recency-weighted share of a window [a, b] covered by an activity span [s, e]:
// each year y counts exp(-(b - y) / tau), so recent years weigh more.
export function weightedOverlap(s, e, [a, b], tau) {
  if (s == null || e == null) return null;
  let num = 0, den = 0;
  for (let y = a; y <= b; y++) {
    const w = Math.exp(-(b - y) / tau);
    den += w;
    if (y >= s && y <= e) num += w;
  }
  return num / den;
}

export const yearOf = (v) => {
  if (v == null) return null;
  if (typeof v === 'number') return v;
  const m = String(v).match(/^-?\d{1,4}/);
  return m ? Number(m[0]) : null;
};
