// Balanced planned-missingness design for the calibration panel (pure functions, no I/O).
//
// Each domain's rotated items are dealt into B sub-blocks. A survey form takes K of the B
// sub-blocks of every domain, and the forms run through ALL C(B, K) combinations once, so:
//   - every rotated item appears in exactly K/B of the forms (equal exposure);
//   - every pair of sub-blocks within a domain appears together in the same number of forms;
//   - anchor items appear in every form.
// Participants are assigned to forms by balanced randomisation inside each quota cell, so
// every item is seen by the same share of every age band.

import { createHash } from 'node:crypto';

/** Deterministic PRNG seeded from a string (group id + base seed): one stream per group. */
export function seededRng(label) {
  let s = parseInt(createHash('sha256').update(String(label)).digest('hex').slice(0, 8), 16) % 2147483647 || 1;
  return () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
}
export function shuffleWith(rng, a) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** All K-subsets of {0..B-1} in lexicographic order. */
export function combinations(B, K) {
  const out = [];
  const rec = (start, acc) => {
    if (acc.length === K) { out.push([...acc]); return; }
    for (let i = start; i < B; i++) rec(i + 1, [...acc, i]);
  };
  rec(0, []);
  return out;
}

/**
 * Deal items into B sub-blocks. `items` must already be in stratification order (e.g. foils,
 * then existing answers by tier, then candidates by stratum): consecutive items go to different
 * sub-blocks, so every sub-block gets a similar mix and sizes differ by at most one.
 */
export function dealSubBlocks(items, B, start = 0) {
  const blocks = Array.from({ length: B }, () => []);
  items.forEach((it, i) => blocks[(start + i) % B].push(it));
  return blocks;
}

/**
 * @param {{ id: string, blocks: any[][], anchors?: any[] }[]} domains
 * @param {number} B sub-blocks per domain
 * @param {number} K sub-blocks of each domain per form
 * @returns {{ form: number, domains: { id: string, subBlocks: number[], items: any[] }[] }[]}
 * Domain d uses combination (f + shift*d) mod C in form f, so the combinations of different
 * domains are rotated against each other instead of always travelling together.
 */
export function buildForms(domains, B, K, shift = 3) {
  const combos = combinations(B, K), C = combos.length;
  const forms = [];
  for (let f = 0; f < C; f++) {
    forms.push({
      form: f + 1,
      domains: domains.map((d, di) => {
        const sb = combos[(f + shift * di) % C];
        return { id: d.id, subBlocks: sb.map((x) => x + 1), items: [...(d.anchors || []), ...sb.flatMap((x) => d.blocks[x])] };
      }),
    });
  }
  return forms;
}

/** Share of forms that contain each item id. */
export function exposure(forms, idOf = (x) => x.id) {
  const n = new Map();
  for (const f of forms) for (const d of f.domains) for (const it of d.items) n.set(idOf(it), (n.get(idOf(it)) || 0) + 1);
  return new Map([...n].map(([k, v]) => [k, v / forms.length]));
}

/** Wilson score interval (95%) for p observed on n views; returns [low, high] as proportions. */
export function wilson(p, n, z = 1.96) {
  if (!n) return [0, 1];
  const d = 1 + (z * z) / n, c = p + (z * z) / (2 * n);
  const r = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (c - r) / d), Math.min(1, (c + r) / d)];
}

/** Effective sample size after weighting: n / deff (Kish). */
export const effectiveN = (n, deff) => n / deff;

/**
 * Minutes per participant. All inputs are assumptions to be measured in the soft launch.
 * @param {object} a
 */
export function minutes(a) {
  const sec = a.consentSec + a.recallPrompts * a.recallSec + a.domainIntros * a.introSec
    + a.recognitionItems * a.itemSec + a.verifications * a.verifySec + a.profileSec;
  return sec / 60;
}
