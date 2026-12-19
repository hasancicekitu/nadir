// Stability checks shared by the tests and the simulation report.

import { assessWithSignals, tierFromIndex } from './engine.mjs';
import { PARAMS } from './parameters.mjs';

export function seededRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function shuffle(rng, a) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
const keyOf = (r) => `${r.origin}|${r.questionId}|${r.index ?? ''}|${r.text}`;
const canon = (r) => JSON.stringify({ rec: r.recognition, est: r.estimate, conf: r.confidence, ed: r.editorial });

// Synthetic answers with random signals, to stress-test expansion (never written anywhere).
export function syntheticPrepared(n, seed = 7) {
  const rng = seededRng(seed);
  const profiles = ['footballer', 'musician', 'current-actor', 'historical', 'brand', 'film'];
  return Array.from({ length: n }, (_, i) => {
    const profile = profiles[i % profiles.length];
    const born = 1900 + Math.floor(rng() * 105);
    const signals = {
      linked: true, qid: `QSYN${i}`, sitelinks: Math.floor(rng() * 200), trwiki: rng() < 0.7, born,
      died: rng() < 0.2 ? born + 60 : undefined, ntStart: born + 19, ntEnd: born + 30, caps: Math.floor(rng() * 120),
      workStart: born + 20, lastWork: Math.min(2026, born + 20 + Math.floor(rng() * 50)), works: Math.floor(rng() * 90),
      founded: 1850 + Math.floor(rng() * 170), released: 1995 + Math.floor(rng() * 31), boxOffice: Math.floor(rng() * 1.2e9),
      followers: rng() < 0.5 ? { x: { n: Math.floor(rng() * 5e6), at: '2024-01-01' } } : undefined,
      accounts: rng() < 0.5 ? ['instagram'] : [], sources: {},
    };
    return { item: { origin: 'synthetic', questionId: `syn-${profile}`, profile, index: i, text: `Synthetic ${i}`, pop: null }, signals };
  });
}

const run = (prepared, model) => new Map(prepared.map(({ item, signals, observed }) => {
  const r = assessWithSignals(item, signals, model, observed);
  return [keyOf(r), canon(r)];
}));

function sameOn(a, b, keys) {
  let diff = 0;
  for (const k of keys) if (a.get(k) !== b.get(k)) diff++;
  return diff;
}

export function stabilityChecks(prepared, extra, model) {
  const base = run(prepared, model);
  const keys = [...base.keys()];
  const res = { items: keys.length };
  // expansion: add 5, 20, 100, 1000 answers (real candidates first, then synthetic)
  res.expansion = [5, 20, 100, 1000].map((n) => {
    const expanded = run([...prepared, ...extra.slice(0, n)], model);
    return { added: n, changed: sameOn(base, expanded, keys) };
  });
  // order: five seeded shuffles
  res.order = [1, 2, 3, 4, 5].map((seed) => ({ seed, changed: sameOn(base, run(shuffle(seededRng(seed), prepared), model), keys) }));
  // batch size: assess in chunks, merge
  res.batch = [1, 7, 100, prepared.length].map((size) => {
    const merged = new Map();
    for (let i = 0; i < prepared.length; i += size) for (const [k, v] of run(prepared.slice(i, i + size), model)) merged.set(k, v);
    return { size, changed: sameOn(base, merged, keys) };
  });
  return res;
}

// Sensitivity of estimated tiers to the experimental coefficients (not a stability
// requirement: shows how much the uncalibrated priors matter).
export function sensitivity(prepared, model, { draws = 100, seed = 11, thresholdShift = 5 } = {}) {
  const rng = seededRng(seed);
  const base = prepared.map(({ item, signals }) => assessWithSignals(item, signals, model));
  const idx = base.map((r, i) => (r.estimate?.tier ? i : -1)).filter((i) => i >= 0);
  let changed = 0, total = 0;
  for (let d = 0; d < draws; d++) {
    const m = structuredClone(model);
    for (const p of Object.values(m.profiles)) for (const k of PARAMS) p.target[k] = (p.target[k] ?? 0) * (0.5 + rng());
    for (const i of idx) {
      const r = assessWithSignals(prepared[i].item, prepared[i].signals, m);
      total++; if (r.estimate.tier !== base[i].estimate.tier) changed++;
    }
  }
  const shift = (delta) => {
    let c = 0;
    for (const i of idx) {
      const r = base[i];
      const th = (model.tiers.indexThresholds[r.questionId] ?? model.tiers.indexThresholds[r.profile] ?? model.tiers.indexThresholds.default).map((t) => t + delta);
      const raw = tierFromIndex(r.estimate.conservativeIndex, th);
      const t = Math.min(raw, model.confidence.maxTierByLevel[r.confidence.level] ?? 6);
      if (t !== r.estimate.tier) c++;
    }
    return c;
  };
  return { estimated: idx.length, weightDraws: draws, weightTierChangeShare: total ? changed / total : 0,
    thresholdShift, thresholdUp: shift(thresholdShift), thresholdDown: shift(-thresholdShift) };
}
