#!/usr/bin/env node
// Rarity-model comparison for Nadir. READ-ONLY.
//
// Imports the real bank build (tools/build-bank.mjs), the real tier table
// (src/config.js) and the real bank sources (tools/bank-src/*.mjs). It changes
// nothing in production; it writes only:
//   pilot/out/rarity-model-sim.json     (all numbers)
//   pilot/out/rarity-model-tables.md    (comparison tables)
//
// Usage: node pilot/tools/rarity-sim.mjs
//
// Models compared (see pilot/out/rarity-model-proposal.md):
//   P0  current: rank Zipf, exponent picked by list size, renormalised to 100
//   1a  fixed thresholds + frozen exponent, still renormalised to 100
//   1b  fixed thresholds + frozen weights (absolute %, never renormalised)
//   2a  fixed reference population: one global virtual list of N_REF answers
//   2b  fixed reference per question: exponent and normaliser frozen, weight by rank
//   3   normalised signal model: pop = signal / Σ signal over the question
//   R   recommended "anchored absolute frequency": 1b + calibrated estimates + Σ check
// "Synthetic" new answers are placeholders; nothing is added to the bank.

import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pilot = path.resolve(here, '..');
const root = path.resolve(pilot, '..');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const { buildQuestion, parseAnswers } = await imp('tools/build-bank.mjs');
const { TIERS } = await imp('src/config.js');
const { tierFor } = await imp('src/core/scoring.js');

// Same rule as tools/build-bank.mjs (not exported there).
function defaultExponent(n) {
  if (n <= 12) return 1.35;
  if (n <= 45) return 1.3;
  return 1.15;
}
const pctOf = (w, W) => Math.max(0.01, Math.floor((10000 * w) / W) / 100); // same rounding as the build
const round2 = (x) => Math.max(0.01, Math.floor(100 * x) / 100);
const tier = (p) => tierFor(p).id;
const sum = (a) => a.reduce((x, y) => x + y, 0);
const TIER_NAMES = Object.fromEntries(TIERS.map((t) => [t.id, t.name]));

const N_REF = 1000;
const S_REF = 1.15;
const W_REF = (() => { let w = 0; for (let r = 1; r <= N_REF; r++) w += 100 / Math.pow(r, S_REF); return w; })();

// ---------------------------------------------------------------- load the bank
const srcDir = path.join(root, 'tools', 'bank-src');
const files = readdirSync(srcDir).filter((f) => f.endsWith('.mjs') && f !== 'gazetteer.mjs').sort();
const Q = [];
let buildMismatch = 0;
for (const f of files) {
  const cat = (await import(pathToFileURL(path.join(srcDir, f)).href)).default;
  const shipped = JSON.parse(readFileSync(path.join(root, 'data', 'questions', `${cat.id}.json`), 'utf8'));
  const shippedById = new Map(shipped.questions.map((q) => [q.id, q]));
  for (const q of cat.questions) {
    const items = parseAnswers(q.answers);
    const n = items.length;
    const s = q.s ?? defaultExponent(n);
    const raw = items.map((it, i) => it.weight ?? 100 / Math.pow(i + 1, s));
    const W = sum(raw);
    const built = buildQuestion(q);
    const pop = built.answers.map((a) => a.pop);
    const sq = shippedById.get(q.id);
    if (!sq || sq.answers.some((a, i) => a.pop !== pop[i])) buildMismatch++;
    Q.push({
      cat: cat.id, id: q.id, setType: q.setType, n, s, sOverride: q.s !== undefined,
      overrides: items.filter((it) => it.weight != null).length,
      items, raw, W, pop, texts: built.answers.map((a) => a.text),
    });
  }
}

// ---------------------------------------------------------------- 1. current model
const tierCount = (pops) => { const c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }; for (const p of pops) c[tier(p)]++; return c; };
const bucketOf = (n) => (n <= 12 ? '≤12' : n <= 45 ? '13–45' : n <= 100 ? '46–100' : '>100');
const current = {
  questions: Q.length,
  bySetType: {},
  byBucket: {},
  answers: sum(Q.map((q) => q.n)),
  overrides: sum(Q.map((q) => q.overrides)),
  questionsWithOverrides: Q.filter((q) => q.overrides).length,
  exponentOverrides: Q.filter((q) => q.sOverride).map((q) => `${q.id} (s=${q.s})`),
  buildMatchesShipped: buildMismatch === 0,
  tiers: tierCount(Q.flatMap((q) => q.pop)),
  perQuestion: Q.map((q) => ({
    id: q.id, cat: q.cat, setType: q.setType, n: q.n, s: q.s, overrides: q.overrides,
    top: q.pop[0], last: q.pop[q.n - 1], sumPct: +sum(q.pop).toFixed(2),
    tiers: tierCount(q.pop),
  })),
};
for (const key of ['setType', 'bucket']) {
  const groups = {};
  for (const q of Q) {
    const g = key === 'setType' ? q.setType : bucketOf(q.n);
    (groups[g] ||= []).push(q);
  }
  current[key === 'setType' ? 'bySetType' : 'byBucket'] = Object.fromEntries(Object.entries(groups).map(([g, qs]) => [g, {
    questions: qs.length, answers: sum(qs.map((q) => q.n)),
    medianN: qs.map((q) => q.n).sort((a, b) => a - b)[Math.floor(qs.length / 2)],
    meanTop: +(sum(qs.map((q) => q.pop[0])) / qs.length).toFixed(2),
    tiers: tierCount(qs.flatMap((q) => q.pop)),
  }]));
}

// Where tier boundaries fall by rank, for a plain list (no overrides) of size n.
current.rankTable = [8, 12, 13, 30, 45, 46, 81, 150, 500, 1000].map((n) => {
  const s = defaultExponent(n);
  const raw = Array.from({ length: n }, (_, i) => 100 / Math.pow(i + 1, s));
  const W = sum(raw);
  const pops = raw.map((w) => pctOf(w, W));
  const firstRankOf = {};
  pops.forEach((p, i) => { const t = tier(p); if (!(t in firstRankOf)) firstRankOf[t] = i + 1; });
  return { n, s, top: pops[0], rank10: pops[9] ?? null, last: pops[n - 1], firstRankOfTier: firstRankOf, tiers: tierCount(pops) };
});

// ---------------------------------------------------------------- scenarios
// placement: 'tail' (all new answers below the last one), 'mixed' (20% spread
// between existing answers, 80% at the tail), 'spread' (all spread between
// existing answers: the worst case for rank-based models).
function layout(n, k, placement) {
  let ins = placement === 'mixed' ? Math.round(0.2 * k) : placement === 'spread' ? k : 0;
  if (n < 2) ins = 0;
  const after = new Array(n).fill(0);
  for (let t = 0; t < ins; t++) after[Math.min(n - 2, Math.floor(((t + 0.5) * (n - 1)) / ins))]++;
  const seq = [];
  for (let i = 0; i < n; i++) {
    seq.push({ old: i });
    for (let t = 1; t <= after[i]; t++) seq.push({ gap: i, t, c: after[i] });
  }
  for (let j = 1; j <= k - ins; j++) seq.push({ tail: j });
  return seq;
}

// Each model returns pct per seq entry (old and new, in merged order).
function rankWeights(q, seq, s) {
  return seq.map((e, r) => (e.old !== undefined && q.items[e.old].weight != null ? q.items[e.old].weight : 100 / Math.pow(r + 1, s)));
}
// Value for a new entry from neighbours, on any positive scale (`val` per old index).
function interp(q, e, val, tailVal) {
  if (e.tail !== undefined) return Math.min(val(q.n - 1), tailVal(e.tail));
  const a = Math.log(val(e.gap)), b = Math.log(val(e.gap + 1));
  return Math.exp(a + (e.t / (e.c + 1)) * (b - a));
}
const curveRaw = (q, j) => 100 / Math.pow(q.n + j, q.s); // the question's own frozen curve, continued

const MODELS = {
  P0: (q, seq) => { const s = q.sOverride ? q.s : defaultExponent(seq.length); const raw = rankWeights(q, seq, s); const W = sum(raw); return raw.map((w) => pctOf(w, W)); },
  '1a': (q, seq) => { const raw = rankWeights(q, seq, q.s); const W = sum(raw); return raw.map((w) => pctOf(w, W)); },
  '1b': (q, seq) => seq.map((e) => (e.old !== undefined ? q.pop[e.old] : round2(interp(q, e, (i) => q.pop[i], (j) => (100 * curveRaw(q, j)) / q.W)))),
  '2a': (q, seq) => {
    if (q.setType === 'closed') return MODELS['2b'](q, seq); // a closed list is its own reference population
    return rankWeights(q, seq, S_REF).map((w) => pctOf(w, W_REF));
  },
  '2b': (q, seq) => rankWeights(q, seq, q.s).map((w) => pctOf(w, q.W)),
  '3': (q, seq) => {
    const sig = seq.map((e) => (e.old !== undefined ? q.raw[e.old] : interp(q, e, (i) => q.raw[i], (j) => curveRaw(q, j))));
    const W = sum(sig);
    return sig.map((w) => pctOf(w, W));
  },
};
// R: existing values frozen exactly as 1b. A new answer gets a value from the
// question's frozen estimator (here: neighbours / the question's own frozen curve,
// standing in for the signal calibration of section 7) and then two guards:
//   - review cap: an estimate above the question's median is not auto-scored; it
//     goes to human review (counted in `review`, held at the cap for Σ);
//   - tail budget: auto-scored new answers of an open question share at most
//     U_TAIL % of rounds; the discount applies to new answers only, never to
//     existing ones. Closed lists have no budget (a finite universe; new members are
//     always reviewed by a person anyway).
const U_TAIL = 10;
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
MODELS.R = (q, seq) => {
  const cap = median(q.pop);
  let review = 0;
  const est = seq.map((e) => {
    if (e.old !== undefined) return null;
    const v = interp(q, e, (i) => q.pop[i], (j) => (100 * curveRaw(q, j)) / q.W);
    if (v > cap) { review++; return cap; }
    return v;
  });
  const sNew = sum(est.filter((v) => v != null));
  const d = q.setType === 'closed' || sNew <= U_TAIL ? 1 : U_TAIL / sNew;
  const out = seq.map((e, r) => (e.old !== undefined ? q.pop[e.old] : round2(est[r] * d)));
  out.review = review;
  return out;
};

// Baseline of each model on the unchanged bank (its "migration" result).
const baseline = {};
for (const [m, f] of Object.entries(MODELS)) baseline[m] = new Map(Q.map((q) => [q.id, f(q, layout(q.n, 0, 'tail'))]));

const migration = {};
for (const m of Object.keys(MODELS)) {
  let changed = 0, total = 0, deeper = 0;
  const byType = {};
  for (const q of Q) {
    const b = baseline[m].get(q.id);
    q.pop.forEach((p, i) => {
      total++;
      const t0 = tier(p), t1 = tier(b[i]);
      if (t0 !== t1) { changed++; if (t1 > t0) deeper++; (byType[q.setType] ||= 0); byType[q.setType]++; }
    });
  }
  migration[m] = { total, changed, deeper, shallower: changed - deeper, byType };
}

// Optional one-time "honest reserve": scale every open-question value by (100-U)/100
// so the listed answers stop claiming 100% of rounds. Reported only.
const reserve = [5, 10, 20].map((u) => {
  let changed = 0, total = 0;
  for (const q of Q.filter((x) => x.setType === 'curated')) q.pop.forEach((p) => { total++; if (tier(p) !== tier(round2((p * (100 - u)) / 100))) changed++; });
  return { reservePct: u, total, changed };
});

const KS = [5, 20, 100, 1000];
const PLACEMENTS = ['tail', 'mixed', 'spread'];
const results = [];
for (const setType of ['curated', 'closed']) {
  const qs = Q.filter((q) => q.setType === setType);
  for (const placement of PLACEMENTS) for (const k of KS) for (const m of Object.keys(MODELS)) {
    let total = 0, changed = 0, deeper = 0, moved10 = 0, qAffected = 0, maxShift = 0;
    const newTiers = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    let sumAfter = 0, sumMax = 0, over100 = 0, review = 0;
    for (const q of qs) {
      const seq = layout(q.n, k, placement);
      const out = MODELS[m](q, seq);
      review += out.review || 0;
      const base = baseline[m].get(q.id);
      let hit = false;
      seq.forEach((e, r) => {
        if (e.old === undefined) { newTiers[tier(out[r])]++; return; }
        total++;
        const p0 = base[e.old], p1 = out[r];
        const t0 = tier(p0), t1 = tier(p1);
        if (t0 !== t1) { changed++; hit = true; if (t1 > t0) deeper++; maxShift = Math.max(maxShift, Math.abs(t1 - t0)); }
        if (Math.abs(p1 - p0) / p0 > 0.1) moved10++;
      });
      if (hit) qAffected++;
      const s = sum(out);
      sumAfter += s; sumMax = Math.max(sumMax, s); if (s > 105) over100++;
    }
    results.push({
      setType, placement, k, model: m, questions: qs.length, existing: total, changed, deeper, shallower: changed - deeper,
      changedPct: +((100 * changed) / total).toFixed(1), moved10, questionsAffected: qAffected, maxShift,
      newTiers, review, meanSum: +(sumAfter / qs.length).toFixed(1), maxSum: +sumMax.toFixed(1), questionsSumOver105: over100,
    });
  }
}

// Exponent cliff: lists sitting exactly at a size boundary (12 or 45 answers).
const cliff = Q.filter((q) => !q.sOverride && (q.n === 12 || q.n === 45)).map((q) => {
  const out = MODELS.P0(q, layout(q.n, 1, 'tail'));
  const ch = q.pop.map((p, i) => ({ text: q.texts[i], before: p, after: out[i] })).filter((x) => tier(x.before) !== tier(x.after));
  return { id: q.id, n: q.n, sBefore: q.s, sAfter: defaultExponent(q.n + 1), changedByOneAnswer: ch.length, examples: ch.slice(0, 4) };
});

// Concrete answer-level examples (k = 20, mixed).
const EXAMPLE_IDS = ['spor-futbolcu', 'yer-tatil', 'il-herhangi', 'sin-yesilcam', 'tarih-padisah'];
const examples = EXAMPLE_IDS.map((id) => Q.find((q) => q.id === id)).filter(Boolean).map((q) => {
  const per = {};
  for (const k of [20, 1000]) {
    const seq = layout(q.n, k, 'mixed');
    const outs = Object.fromEntries(Object.keys(MODELS).map((m) => [m, MODELS[m](q, seq)]));
    const pos = new Map(seq.map((e, r) => [e.old, r]).filter(([o]) => o !== undefined));
    const pick = new Set([0, 1, Math.floor(q.n / 2), q.n - 2, q.n - 1]);
    // add P0 tier changes (first few)
    q.pop.forEach((p, i) => { if (pick.size < 9 && tier(p) !== tier(outs.P0[pos.get(i)])) pick.add(i); });
    per[k] = [...pick].sort((a, b) => a - b).map((i) => ({
      rank: i + 1, text: q.texts[i], now: q.pop[i],
      ...Object.fromEntries(Object.keys(MODELS).map((m) => [m, outs[m][pos.get(i)]])),
      base2a: baseline['2a'].get(q.id)[i],
    }));
  }
  return { id: q.id, setType: q.setType, n: q.n, s: q.s, perK: per };
});

// Real closed-list gaps found by the closed audit (names not added; positions = tail).
const closedGaps = [['yer-unesco', 1], ['spor-nba', 1], ['muz-eurovision', 2]].map(([id, k]) => {
  const q = Q.find((x) => x.id === id);
  if (!q) return null;
  const row = { id, n: q.n, add: k };
  for (const m of ['P0', 'R']) {
    const out = MODELS[m](q, layout(q.n, k, 'tail'));
    row[m] = q.pop.filter((p, i) => tier(p) !== tier(out[i])).length;
  }
  return row;
}).filter(Boolean);

// ---------------------------------------------------------------- calibration demo
// Fit ln(pop) = a + b·ln(1 + sitelinks) on the answers already in each pilot
// question, check it by leave-one-out, then score the discovered candidates
// (high/medium validity band) WITHOUT touching existing values.
function ols(xs, ys) {
  const n = xs.length, mx = sum(xs) / n, my = sum(ys) / n;
  let sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
  const b = sxx ? sxy / sxx : 0;
  return { a: my - b * mx, b };
}
function spearman(x, y) {
  const rk = (v) => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = new Array(v.length); o.forEach(([, i], j) => { r[i] = j; }); return r; };
  const rx = rk(x), ry = rk(y), n = x.length;
  return 1 - (6 * sum(rx.map((r, i) => (r - ry[i]) ** 2))) / (n * (n * n - 1));
}
const calibration = [];
for (const name of ['spor-futbolcu', 'yer-antik', 'tarih-osmanli-kisi']) {
  const file = path.join(pilot, 'out', `${name}.candidates.json`);
  if (!existsSync(file)) continue;
  const j = JSON.parse(readFileSync(file, 'utf8'));
  const ex = j.records.filter((r) => r.origin === 'existing' && r.existing && r.signals && r.signals.sitelinks != null);
  const xs = ex.map((r) => Math.log(1 + r.signals.sitelinks)), ys = ex.map((r) => Math.log(r.existing.pop));
  const fit = ols(xs, ys);
  let exact = 0, within1 = 0;
  for (let i = 0; i < ex.length; i++) {
    const f = ols(xs.filter((_, k) => k !== i), ys.filter((_, k) => k !== i));
    const d = Math.abs(tier(Math.exp(f.a + f.b * xs[i])) - tier(ex[i].existing.pop));
    if (d === 0) exact++; if (d <= 1) within1++;
  }
  const pops = ex.map((r) => r.existing.pop).sort((a, b) => a - b);
  const median = pops[Math.floor(pops.length / 2)];
  const cands = j.records.filter((r) => r.origin === 'discovered' && r.validity && ['high', 'medium'].includes(r.validity.band) && r.signals && r.signals.sitelinks != null);
  const nt = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  let review = 0, added = 0;
  const top = [];
  for (const r of cands) {
    const p = Math.exp(fit.a + fit.b * Math.log(1 + r.signals.sitelinks));
    if (p > median) { review++; top.push({ text: r.text, sitelinks: r.signals.sitelinks, predicted: round2(p) }); continue; }
    const v = round2(p); nt[tier(v)]++; added += v;
  }
  const q = Q.find((x) => x.id === name);
  const d = added > U_TAIL ? U_TAIL / added : 1;
  const ntb = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  for (const r of cands) {
    const p = Math.exp(fit.a + fit.b * Math.log(1 + r.signals.sitelinks));
    if (p <= median) ntb[tier(round2(p * d))]++;
  }
  calibration.push({
    budgetDiscount: +d.toFixed(3), scoredTiersWithBudget: ntb,
    id: name, existingLinked: ex.length, spearman: +spearman(xs, ys).toFixed(2), fit: { a: +fit.a.toFixed(3), b: +fit.b.toFixed(3) },
    looTierExact: +(exact / ex.length).toFixed(2), looTierWithin1: +(within1 / ex.length).toFixed(2),
    candidates: cands.length, reviewAboveMedian: review, reviewExamples: top.sort((a, b) => b.predicted - a.predicted).slice(0, 5),
    scoredTiers: nt, sumBankNow: q ? +sum(q.pop).toFixed(1) : null, sumAddedByScored: +added.toFixed(1),
  });
}

// ---------------------------------------------------------------- write
const out = { generatedAt: new Date().toISOString(), constants: { N_REF, S_REF, U_TAIL }, current, migration, reserve, results, cliff, examples, closedGaps, calibration };
writeFileSync(path.join(pilot, 'out', 'rarity-model-sim.json'), JSON.stringify(out, null, 2) + '\n');

const md = [];
const T = (h, rows) => { md.push('| ' + h.join(' | ') + ' |', '| ' + h.map(() => '---').join(' | ') + ' |'); for (const r of rows) md.push('| ' + r.join(' | ') + ' |'); md.push(''); };
const tc = (c) => [1, 2, 3, 4, 5, 6].map((t) => c[t]).join(' / ');
md.push('# Nadir nadirlik modeli: karşılaştırma tabloları', '',
  `Üretildi: ${out.generatedAt.slice(0, 10)} — \`node pilot/tools/rarity-sim.mjs\`. Salt okuma: gerçek \`buildQuestion\`, gerçek \`TIERS\`, gerçek \`tools/bank-src\`. Eklenen “yeni cevaplar” yer tutucudur; bankaya hiçbir şey eklenmedi.`, '',
  `Derleme kontrolü: bank-src → buildQuestion sonucu, \`data/questions/*.json\` ile ${buildMismatch === 0 ? 'birebir aynı' : `${buildMismatch} soruda farklı`}.`, '',
  'Kademe sırası tablolarda: Yüzey / Resif / Alacakaranlık / Gece Yarısı / Abis / Hadal.', '');
md.push('## 1. Mevcut banka', '');
T(['Grup', 'Soru', 'Cevap', 'Medyan n', 'Ort. 1. cevap %', 'Kademe dağılımı'],
  [...Object.entries(current.bySetType).map(([g, v]) => [g, v.questions, v.answers, v.medianN, v.meanTop, tc(v.tiers)]),
   ...Object.entries(current.byBucket).map(([g, v]) => [`n ${g}`, v.questions, v.answers, v.medianN, v.meanTop, tc(v.tiers)]),
   ['Toplam', current.questions, current.answers, '', '', tc(current.tiers)]]);
md.push(`\`=N\` ağırlık geçersiz kılma: ${current.overrides} cevap, ${current.questionsWithOverrides} soru. Üs geçersiz kılma: ${current.exponentOverrides.join(', ') || 'yok'}.`, '');
md.push('### Kademeyi sıra belirliyor (geçersiz kılmasız düz liste)', '');
T(['n', 's', '1. cevap %', '10. cevap %', 'son cevap %', 'Resif başlar', 'Alaca. başlar', 'Gece başlar', 'Abis başlar', 'Hadal başlar'],
  current.rankTable.map((r) => [r.n, r.s, r.top, r.rank10 ?? '—', r.last, ...[2, 3, 4, 5, 6].map((t) => r.firstRankOfTier[t] ?? '—')]));
md.push('## 2. Geçiş maliyeti (bugünkü bankaya modeli uygulayınca kademesi değişen cevap)', '');
T(['Model', 'Değişen', 'Derine', 'Yüzeye', 'Türe göre'], Object.entries(migration).map(([m, v]) => [m, `${v.changed} / ${v.total}`, v.deeper, v.shallower, JSON.stringify(v.byType)]));
md.push('İsteğe bağlı tek seferlik “dürüst rezerv” (açık uçlu sorularda tüm değerleri (100−U)/100 ile çarpmak; önerilmiyor, yalnız maliyet):', '');
T(['Rezerv U', 'Kademesi değişen'], reserve.map((r) => [`%${r.reservePct}`, `${r.changed} / ${r.total}`]));
for (const setType of ['curated', 'closed']) {
  md.push(`## 3. Büyüme: ${setType === 'curated' ? 'açık uçlu (curated) 82 soru' : 'kapalı 29 soru (varsayımsal: kapalı evren normalde büyümez)'}`, '');
  for (const placement of PLACEMENTS) {
    md.push(`### Yerleşim: ${placement === 'tail' ? 'hepsi sona' : placement === 'mixed' ? '%20 araya, %80 sona' : 'hepsi araya yayılmış (en kötü durum)'}`, '');
    const rows = results.filter((r) => r.setType === setType && r.placement === placement);
    T(['Model', ...KS.map((k) => `+${k}/soru`)],
      Object.keys(MODELS).map((m) => [m, ...KS.map((k) => { const r = rows.find((x) => x.model === m && x.k === k); return `${r.changed} (${r.changedPct}%) ↓${r.deeper} ↑${r.shallower}`; })]));
  }
}
md.push('Hücre: kademesi değişen mevcut cevap sayısı (tüm mevcut cevaplara oranı), ↓ derine kayan, ↑ yüzeye kayan.', '');
md.push('### Yeni cevapların kademe dağılımı ve Σ% (açık uçlu, %20 araya / %80 sona)', '');
T(['Model', 'k', 'Yeni cevap kademeleri', 'İncelemeye', 'Ort. Σ%', 'En yüksek Σ%', 'Σ>105 olan soru'],
  results.filter((r) => r.setType === 'curated' && r.placement === 'mixed').map((r) => [r.model, r.k, tc(r.newTiers), r.model === 'R' ? r.review : '—', r.meanSum, r.maxSum, r.questionsSumOver105]));
md.push(`R: medyan üstü tahmin incelemeye gider (Σ için medyanda tutulur); otomatik puanlanan yeni cevaplar soru başına en fazla %${U_TAIL} pay alır.`, '');
md.push('### Değeri %10’dan fazla değişen mevcut cevap (açık uçlu, %20 araya / %80 sona)', '');
T(['Model', ...KS.map((k) => `+${k}`)], Object.keys(MODELS).map((m) => [m, ...KS.map((k) => results.find((r) => r.setType === 'curated' && r.placement === 'mixed' && r.model === m && r.k === k).moved10)]));
md.push('## 4. Üs eşiği (P0): tek bir cevap eklemek', '');
T(['Soru', 'n', 's önce → sonra', 'Kademesi değişen', 'Örnek'], cliff.map((c) => [c.id, c.n, `${c.sBefore} → ${c.sAfter}`, c.changedByOneAnswer, c.examples.map((e) => `${e.text} ${e.before}→${e.after}`).join('; ')]));
md.push('## 5. Gerçek kapalı liste açıkları (kapalı liste denetiminden; yalnız sayı)', '');
T(['Soru', 'n', '+', 'P0 değişen', 'R değişen'], closedGaps.map((g) => [g.id, g.n, g.add, g.P0, g.R]));
md.push('## 6. Örnek cevaplar (%20 araya / %80 sona)', '');
for (const e of examples) for (const k of [20, 1000]) {
  md.push(`**${e.id}** (${e.setType}, n=${e.n}, s=${e.s}) — +${k}`, '');
  T(['Sıra', 'Cevap', 'Bugün', 'P0', '1a', '1b/R', '2a (geçiş)', '2a', '2b', '3'],
    e.perK[k].map((x) => [x.rank, x.text, x.now, x.P0, x['1a'], x['1b'], x.base2a, x['2a'], x['2b'], x['3']]));
}
md.push('## 7. Sinyal kalibrasyonu (pilot adayları; ln pop ~ ln(1+sitelinks))', '');
T(['Soru', 'Bağlı mevcut', 'Spearman', 'LOO kademe tam', 'LOO ±1 kademe', 'Aday', 'İncelemeye (medyan üstü)', 'Puanlanan kademeler (bütçesiz)', 'Σ eklenen (bütçesiz)', 'Bütçe indirimi', 'Puanlanan kademeler (%10 bütçe)'],
  calibration.map((c) => [c.id, c.existingLinked, c.spearman, c.looTierExact, c.looTierWithin1, c.candidates, c.reviewAboveMedian, tc(c.scoredTiers), c.sumAddedByScored, c.budgetDiscount, tc(c.scoredTiersWithBudget)]));
md.push('Adaylar pilotun doğrulanmamış havuzudur (yüksek/orta geçerlilik bandı); kabul edilmiş cevap değildir.', '');
for (const c of calibration) if (c.reviewExamples.length) md.push(`- ${c.id} incelemeye düşen ilk adaylar: ${c.reviewExamples.map((x) => `${x.text} (${x.sitelinks} sitelink → tahmin %${x.predicted})`).join(', ')}`);
md.push('');
writeFileSync(path.join(pilot, 'out', 'rarity-model-tables.md'), md.join('\n'));
console.log('build matches shipped bank:', buildMismatch === 0);
console.log('wrote pilot/out/rarity-model-sim.json and pilot/out/rarity-model-tables.md');
