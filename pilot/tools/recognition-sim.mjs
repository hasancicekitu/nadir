#!/usr/bin/env node
// Target-audience recognition model: analysis of pilot/out/recognition-features.json.
// READ-ONLY and offline. Changes nothing in the bank; values below are research
// estimates, never written anywhere but pilot/out/.
//
//   node pilot/tools/recognition-sim.mjs
//
// Writes pilot/out/recognition-sim.json and pilot/out/recognition-tables.md.
//
// Dimensions (each scaled 0..1 within the question, by percentile among its linked answers):
//   L  long-term exposure    log sitelinks, Turkish Wikipedia article size
//   C  current visibility    recency of last activity, Turkish Wikipedia edits in 12 months
//   G  generational overlap  recency-weighted years active inside the target audience's window (2012-2026)
//   S  social/video          latest follower snapshot (Wikidata P8687), account presence
//   M  domain media          caps (footballers), dated works (actors, musicians)
//   V  viral/internet        no open source reachable here: always missing, weight reported
// A missing input is never read as zero: its weight is spread over the inputs present.

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PILOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(PILOT, '..');
const { TIERS } = await import(pathToFileURL(path.join(ROOT, 'src/config.js')).href);
const { tierFor } = await import(pathToFileURL(path.join(ROOT, 'src/core/scoring.js')).href);
const tier = (p) => tierFor(p).id;
const TN = Object.fromEntries(TIERS.map((t) => [t.id, t.name]));
const data = JSON.parse(readFileSync(path.join(PILOT, 'out', 'recognition-features.json'), 'utf8'));
const F = data.features;

const YEAR = 2026;
const YOUTH = [2012, 2026];   // years the 14-25 cohort (born 2001-2012) has been watching, aged ~8+
const ADULT = [1980, 2026];   // a general-public window, for contrast
const DIMS = ['L', 'C', 'G', 'S', 'M', 'V'];

// Weight profiles: EXPERIMENTAL PRIORS, to be fitted on panel / player data (proposal §5).
export const YOUTH_WEIGHTS = {
  footballer:      { L: 0.20, C: 0.25, G: 0.25, S: 0.15, M: 0.10, V: 0.05 },
  athlete:         { L: 0.15, C: 0.25, G: 0.25, S: 0.20, M: 0.10, V: 0.05 },
  coach:           { L: 0.30, C: 0.30, G: 0.20, S: 0.05, M: 0.10, V: 0.05 },
  'classic-actor': { L: 0.45, C: 0.10, G: 0.05, S: 0.05, M: 0.25, V: 0.10 },
  'current-actor': { L: 0.15, C: 0.30, G: 0.20, S: 0.25, M: 0.05, V: 0.05 },
  comedian:        { L: 0.10, C: 0.25, G: 0.20, S: 0.30, M: 0.05, V: 0.10 },
  musician:        { L: 0.10, C: 0.30, G: 0.20, S: 0.30, M: 0.05, V: 0.05 },
  historical:      { L: 0.50, C: 0.20, G: 0.00, S: 0.00, M: 0.20, V: 0.10 },
  internet:        { L: 0.05, C: 0.30, G: 0.10, S: 0.40, M: 0.00, V: 0.15 },
  brand:           { L: 0.20, C: 0.25, G: 0.00, S: 0.30, M: 0.15, V: 0.10 },
};
export const GENERAL_WEIGHTS = { L: 0.45, C: 0.15, G: 0.15, S: 0.10, M: 0.15, V: 0.00 };

// ------------------------------------------------------------------ helpers
const sum = (a) => a.reduce((x, y) => x + y, 0);
const median = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const quant = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
function pctRank(values) { // value -> percentile 0..1 (ties averaged); nulls stay null
  const xs = values.filter((v) => v != null).sort((a, b) => a - b);
  return values.map((v) => {
    if (v == null || xs.length < 2) return v == null ? null : 0.5;
    let lo = 0, hi = 0; for (const x of xs) { if (x < v) lo++; if (x <= v) hi++; }
    return ((lo + hi) / 2 - 0.5) / (xs.length - 1);
  });
}
function pctAgainst(ref, v) { // percentile of v inside a frozen reference sample (anchors)
  if (v == null || !ref.length) return null;
  let lo = 0, hi = 0; for (const x of ref) { if (x < v) lo++; if (x <= v) hi++; }
  return Math.min(1, Math.max(0, (lo + hi) / 2 / ref.length));
}
function ranks(xs) { const o = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = new Array(xs.length); let i = 0; while (i < o.length) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2; i = j + 1; } return r; }
function spearman(a, b) { const ra = ranks(a), rb = ranks(b), n = a.length; const ma = sum(ra) / n, mb = sum(rb) / n; let num = 0, da = 0, db = 0; for (let i = 0; i < n; i++) { num += (ra[i] - ma) * (rb[i] - mb); da += (ra[i] - ma) ** 2; db += (rb[i] - mb) ** 2; } return da && db ? +(num / Math.sqrt(da * db)).toFixed(2) : null; }
const overlap = (s, e, [a, b]) => (s == null || e == null ? null : Math.max(0, Math.min(e, b) - Math.max(s, a) + 1));
// Recency-weighted overlap: each year of activity inside the window counts exp(-(YEAR-y)/TAU),
// so five recent years weigh more than eight years a decade ago. 0..1.
const TAU = 6;
function weightedOverlap(s, e, [a, b]) {
  if (s == null || e == null) return null;
  let num = 0, den = 0;
  for (let y = a; y <= b; y++) { const w = Math.exp(-(YEAR - y) / TAU); den += w; if (y >= s && y <= e) num += w; }
  return num / den;
}
const PLATFORMS = ['instagram', 'x', 'youtube', 'tiktok'];
const maxFollowers = (f) => { const v = Object.values(f.followers || {}).map((x) => x.n).filter((n) => n > 0); return v.length ? Math.max(...v) : null; };
const latestSnapshot = (f) => { const v = Object.values(f.followers || {}).map((x) => x.at).filter(Boolean).sort(); return v.length ? v[v.length - 1] : null; };
const hasAccount = (f) => !!(f.instagram || f.twitter || f.tiktok || f.youtube);
let seed = 20261218; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

// Activity span: what "active" means depends on the entity type.
function span(f, type) {
  const alive = f.died == null;
  if (type === 'historical') return { start: f.born ?? null, end: f.died ?? null, active: false };
  if (type === 'brand') return { start: f.founded ?? null, end: YEAR, active: true };
  if (type === 'footballer' || type === 'athlete' || type === 'coach') {
    const start = f.ntStart ?? f.workStart ?? f.firstWork ?? (f.born ? f.born + 18 : null);
    // a coaching spell counts as public activity too (Wikidata P6087); punditry is not in Wikidata
    const open = alive && (f.ntOpen > 0 || f.openSpells > 0 || f.openCoach > 0);
    const end = open ? YEAR : Math.max(f.ntEnd ?? 0, f.lastTeamEnd ?? 0, f.lastTeamStart ?? 0, f.workEnd ?? 0, f.lastCoachEnd ?? 0, f.lastCoachStart ?? 0) || null;
    return { start, end, active: open || (end != null && end >= YEAR - 1) };
  }
  const start = f.workStart ?? f.firstWork ?? (f.born ? f.born + 20 : null);
  let end = f.workEnd ?? f.lastWork ?? null;
  if (f.died) end = Math.min(end ?? f.died, f.died);
  return { start, end, active: alive && end != null && end >= YEAR - 3 };
}

// Raw inputs for one item. `wdOnly` drops the Turkish Wikipedia inputs (candidates have none).
function rawInputs(f, type, { wdOnly = false } = {}) {
  const sp = span(f, type);
  const last = sp.active ? YEAR : sp.end;
  const fol = maxFollowers(f);
  return {
    sitelinks: Math.log(1 + (f.sitelinks || 0)),
    trLength: wdOnly || f.trLength == null ? null : Math.log(1 + f.trLength),
    recency: type === 'historical' ? null : last == null ? null : Math.exp(-(YEAR - last) / 5),
    edits: wdOnly || f.trEdits12m == null ? null : Math.log(1 + f.trEdits12m),
    youthOverlap: type === 'historical' || type === 'brand' ? null : weightedOverlap(sp.start, sp.active ? YEAR : sp.end, YOUTH),
    adultOverlap: type === 'historical' || type === 'brand' ? null : overlap(sp.start, sp.active ? YEAR : sp.end, ADULT),
    followers: null, // filled per platform by socialScores (snapshots from different platforms are not comparable)
    fol: Object.fromEntries(PLATFORMS.map((pf) => [pf, f.followers?.[pf]?.n > 0 ? Math.log(1 + f.followers[pf].n) : null])),
    account: type === 'historical' || f.died ? null : hasAccount(f) ? 1 : 0,
    domain: type === 'footballer' ? (f.caps ?? null) : ['historical', 'brand'].includes(type) ? null : (f.works ?? null),
    span: sp,
  };
}
// Social input: percentile within ONE platform, only where that platform has at least
// MIN_SNAP snapshots in the question; the best per-platform percentile is kept.
const MIN_SNAP = 6;
function socialScores(raws) {
  for (const pf of PLATFORMS) {
    const vals = raws.map((r) => r.fol[pf]);
    if (vals.filter((v) => v != null).length < MIN_SNAP) continue;
    const p = pctRank(vals);
    raws.forEach((r, i) => { if (p[i] != null) r.followers = Math.max(r.followers ?? 0, p[i]); });
  }
}
// Dimension scores from percentile-scaled inputs (pick: input -> percentile 0..1).
function dims(p, r, type) {
  const avg = (xs) => { const v = xs.filter((x) => x != null); return v.length ? sum(v) / v.length : null; };
  const G = r.youthOverlap;
  const S = r.followers != null ? r.followers : r.account == null ? null : r.account ? 0.5 : 0.1;
  return {
    L: avg([p.sitelinks, p.trLength]),
    C: avg([r.recency, p.edits]),
    G,
    Gadult: r.adultOverlap == null ? null : Math.min(1, r.adultOverlap / (ADULT[1] - ADULT[0] + 1)),
    S,
    M: p.domain,
    V: null,
  };
}
function index(d, w, { general = false } = {}) {
  let num = 0, den = 0, missing = 0;
  for (const k of DIMS) {
    const x = k === 'G' && general ? d.Gadult : d[k];
    if (!w[k]) continue;
    if (x == null) { missing += w[k]; continue; }
    num += w[k] * x; den += w[k];
  }
  return { value: den ? num / den : null, missingWeight: +missing.toFixed(2) };
}

// ------------------------------------------------------------------ per question
const out = { generatedAt: new Date().toISOString(), youthWindow: YOUTH, weights: { youth: YOUTH_WEIGHTS, general: GENERAL_WEIGHTS }, coverage: [], questions: {} };
const INPUTS = ['sitelinks', 'trLength', 'edits', 'domain'];
for (const [qid, Q] of Object.entries(data.questions)) {
  const type = Q.type;
  const linked = Q.answers.filter((a) => a.qid && F[a.qid]);
  // coverage of each source for this question
  const fs = linked.map((a) => F[a.qid]);
  const cnt = (fn) => fs.filter(fn).length;
  out.coverage.push({
    question: qid, type, answers: Q.answers.length, linked: linked.length, ambiguous: Q.answers.filter((a) => a.matches > 1).length,
    trArticle: cnt((f) => f.trTitle), trEdits: cnt((f) => f.trEdits12m != null), instagram: cnt((f) => f.instagram), x: cnt((f) => f.twitter),
    tiktok: cnt((f) => f.tiktok), youtube: cnt((f) => f.youtube), spotify: cnt((f) => f.spotify), followerSnapshot: cnt((f) => maxFollowers(f) != null),
    snapshotMedianYear: median(fs.map((f) => latestSnapshot(f)).filter(Boolean).map((d) => +d.slice(0, 4))),
    caps: cnt((f) => f.caps != null), works: cnt((f) => f.works != null),
  });
  if (linked.length < 5 || type === 'brand') continue;
  const raws = linked.map((a) => rawInputs(F[a.qid], type));
  socialScores(raws);
  const pcts = Object.fromEntries(INPUTS.map((k) => [k, pctRank(raws.map((r) => r[k]))]));
  const rows = linked.map((a, i) => {
    const p = Object.fromEntries(INPUTS.map((k) => [k, pcts[k][i]]));
    const d = dims(p, raws[i], type);
    const y = index(d, YOUTH_WEIGHTS[type]);
    const g = index(d, GENERAL_WEIGHTS, { general: true });
    return { index: a.index, text: a.text, qid: a.qid, pop: a.pop, tier: tier(a.pop), dims: d, youth: y.value, general: g.value, missingYouth: y.missingWeight, raw: raws[i], f: F[a.qid] };
  });
  // ranks: 1 = most recognised / most common
  const rk = (key) => { const order = [...rows].sort((a, b) => b[key] - a[key] || a.index - b.index); const m = new Map(order.map((r, i) => [r, i + 1])); return rows.map((r) => m.get(r)); };
  const rEd = rk('pop'), rY = rk('youth'), rG = rk('general');
  rows.forEach((r, i) => { r.rankEditorial = rEd[i]; r.rankYouth = rY[i]; r.rankGeneral = rG[i]; });
  // recalibration PREVIEW: existing values reassigned by a blended order (quantile mapping).
  // Never applied; it is what a reviewed, versioned recalibration would put in front of a person.
  const preview = (alpha) => {
    const key = rows.map((r) => alpha * Math.log(r.rankEditorial) + (1 - alpha) * Math.log(r.rankYouth) + r.rankEditorial * 1e-6);
    const order = rows.map((_, i) => i).sort((a, b) => key[a] - key[b]);
    const values = rows.map((r) => r.pop).sort((a, b) => b - a);
    const nv = new Array(rows.length); order.forEach((i, k) => { nv[i] = values[k]; });
    const changed = rows.filter((r, i) => tier(nv[i]) !== r.tier).length;
    return { alpha, values: nv, changed };
  };
  const prevs = [0.5, 0.0].map(preview);
  rows.forEach((r, i) => { r.preview50 = prevs[0].values[i]; r.preview0 = prevs[1].values[i]; });
  // weight sensitivity: random ±50% perturbations of the youth profile
  const base = rows.map((r) => r.youth);
  const rhos = [];
  for (let t = 0; t < 200; t++) {
    const w = Object.fromEntries(Object.entries(YOUTH_WEIGHTS[type]).map(([k, v]) => [k, v * (0.5 + rnd())]));
    rhos.push(spearman(base, rows.map((r) => index(r.dims, w).value)));
  }
  out.questions[qid] = {
    type, linked: rows.length, answers: Q.answers.length,
    spearman: { editorialVsYouth: spearman(rows.map((r) => r.pop), rows.map((r) => r.youth)), editorialVsGeneral: spearman(rows.map((r) => r.pop), rows.map((r) => r.general)), youthVsGeneral: spearman(rows.map((r) => r.youth), rows.map((r) => r.general)) },
    weightSensitivity: { medianRho: median(rhos), p05Rho: quant(rhos, 0.05) },
    previewTierChanges: { blend50: prevs[0].changed, youthOnly: prevs[1].changed },
    rows,
  };
}

// ------------------------------------------------------------------ Hakan Şükür vs Arda Güler
const fut = out.questions['spor-futbolcu'];
const pick = (name) => fut.rows.find((r) => r.text === name);
const duel = ['Hakan Şükür', 'Arda Güler', 'Kenan Yıldız', 'Hakan Çalhanoğlu', 'Rüştü Reçber', 'Lefter Küçükandonyadis', 'Metin Oktay'].map(pick).filter(Boolean);
// how often does Arda Güler outrank Hakan Şükür for young players across perturbed weights?
let ardaWins = 0;
const H = pick('Hakan Şükür'), A = pick('Arda Güler');
for (let t = 0; t < 1000; t++) {
  const w = Object.fromEntries(Object.entries(YOUTH_WEIGHTS.footballer).map(([k, v]) => [k, v * (0.5 + rnd())]));
  if (index(A.dims, w).value > index(H.dims, w).value) ardaWins++;
}

// ------------------------------------------------------------------ candidates (spor-futbolcu), anchored scale
// The scale is defined by the anchors (bank answers) and frozen: a candidate's percentile is
// taken against the anchors' raw values, so scoring candidates never moves an anchor.
const anchorsRaw = fut.rows.map((r) => rawInputs(r.f, 'footballer', { wdOnly: true }));
const refs = Object.fromEntries(INPUTS.map((k) => [k, anchorsRaw.map((r) => r[k]).filter((v) => v != null)]));
const wdYouth = (raw) => {
  const p = Object.fromEntries(INPUTS.map((k) => [k, pctAgainst(refs[k], raw[k])]));
  return index(dims(p, raw, 'footballer'), YOUTH_WEIGHTS.footballer).value;
};
const anchorY = anchorsRaw.map(wdYouth);
// calibration: ln(pop) = a + b * youthIndex on the anchors
const xs = anchorY, ys = fut.rows.map((r) => Math.log(r.pop));
const mx = sum(xs) / xs.length, my = sum(ys) / ys.length;
const b = sum(xs.map((x, i) => (x - mx) * (ys[i] - my))) / sum(xs.map((x) => (x - mx) ** 2));
const a = my - b * mx;
const anchorPopsAsc = fut.rows.map((r) => r.pop).sort((x, y) => x - y);
const cands = (data.candidates['spor-futbolcu'] || []).filter((c) => F[c.qid]).map((c) => {
  const raw = rawInputs(F[c.qid], 'footballer', { wdOnly: true });
  const y = wdYouth(raw);
  // Fitted estimate (reported: it fails when anchors and signal disagree) and the estimate used
  // below: quantile mapping, i.e. the anchor value at the candidate's youth percentile among anchors.
  const q = pctAgainst(anchorY, y);
  return { text: c.text, band: c.band, youth: y, fitted: Math.exp(a + b * y), est: quant(anchorPopsAsc, q), youthPct: q, active: raw.span.active, caps: F[c.qid].caps ?? null, sitelinks: F[c.qid].sitelinks };
});
const anchorPops = fut.rows.map((r) => r.pop);
const CAPS = { median: median(anchorPops), p75: quant(anchorPops, 0.75), 'gece(2%)': 2, none: Infinity };
const BUDGETS = [2, 5, 10, 20, Infinity];
const grid = [];
for (const [capName, cap] of Object.entries(CAPS)) for (const U of BUDGETS) {
  const auto = cands.filter((c) => c.est <= cap);
  const review = cands.length - auto.length;
  const s = sum(auto.map((c) => c.est));
  const d = s > U ? U / s : 1;
  const t = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  for (const c of auto) t[tier(Math.max(0.01, c.est * d))]++;
  grid.push({ cap: capName, capValue: Number.isFinite(cap) ? +cap.toFixed(2) : null, U: Number.isFinite(U) ? U : null, auto: auto.length, review, discount: +d.toFixed(3), sumAdded: +Math.min(s, U).toFixed(1), tiers: t });
}
const anchorsUnchanged = fut.rows.every((r, i) => r.pop === anchorPops[i]);

out.duel = { rows: duel.map((r) => ({ text: r.text, pop: r.pop, tier: TN[r.tier], rankEditorial: r.rankEditorial, rankYouth: r.rankYouth, rankGeneral: r.rankGeneral, youth: +r.youth.toFixed(3), general: +r.general.toFixed(3), dims: Object.fromEntries(Object.entries(r.dims).map(([k, v]) => [k, v == null ? null : +v.toFixed(2)])), sitelinks: r.f.sitelinks, trLength: r.f.trLength, trEdits12m: r.f.trEdits12m, caps: r.f.caps, ntSpan: [r.f.ntStart, r.f.ntOpen ? 'açık' : r.f.ntEnd], followers: r.f.followers, preview50: r.preview50, preview0: r.preview0 })), ardaOverHakanShare: ardaWins / 1000 };
const fittedSpread = { min: +Math.min(...cands.map((c) => c.fitted)).toFixed(2), max: +Math.max(...cands.map((c) => c.fitted)).toFixed(2) };
out.candidates = { question: 'spor-futbolcu', n: cands.length, fittedSpread, activeShare: +(cands.filter((c) => c.active).length / cands.length).toFixed(2), calibration: { a: +a.toFixed(3), b: +b.toFixed(3), spearmanAnchors: spearman(xs, ys) }, grid, topByYouth: [...cands].sort((x, y) => y.youth - x.youth).slice(0, 15).map((c) => ({ ...c, youth: +c.youth.toFixed(3), est: +c.est.toFixed(2), fitted: +c.fitted.toFixed(2) })), anchorsUnchanged };
for (const q of Object.values(out.questions)) for (const r of q.rows) { delete r.f; delete r.raw; }

// ------------------------------------------------------------------ tables
const md = [];
const T = (h, rows) => { md.push('| ' + h.join(' | ') + ' |', '| ' + h.map(() => '---').join(' | ') + ' |'); for (const r of rows) md.push('| ' + r.map((x) => (x == null ? '—' : x)).join(' | ') + ' |'); md.push(''); };
const f2 = (x) => (x == null ? '—' : x.toFixed(2));
md.push('# Hedef kitle tanınırlığı: ölçüm ve simülasyon tabloları', '',
  `Üretildi: ${out.generatedAt.slice(0, 10)} — \`node pilot/tools/recognition-sim.mjs\` (çevrimdışı; girdi \`pilot/out/recognition-features.json\`, yoklama ${data.probedAt.slice(0, 10)}).`, '',
  'Salt okuma. Bankada hiçbir değer değişmedi. “Önizleme” sütunları yalnız, onaylanmış bir yeniden kalibrasyonun bir insana sunacağı öneriyi gösterir; uygulanmadı.', '',
  `Gençlik penceresi: ${YOUTH[0]}–${YOUTH[1]} (2001–2012 doğumluların yaklaşık 8 yaşından beri izlediği yıllar). Ağırlıklar deneysel öncüllerdir.`, '');
md.push('## 1. Kaynak kapsamı (bağlanan cevaplar içinde)', '');
T(['Soru', 'Tür', 'Cevap', 'Bağlı', 'Belirsiz', 'trwiki madde', '12 ay düzenleme', 'Instagram', 'X', 'TikTok', 'YouTube', 'Spotify', 'Takipçi anlık görüntüsü', 'Görüntü medyan yılı', 'Milli maç', 'Tarihli eser'],
  out.coverage.map((c) => [c.question, c.type, c.answers, c.linked, c.ambiguous, c.trArticle, c.trEdits, c.instagram, c.x, c.tiktok, c.youtube, c.spotify, c.followerSnapshot, c.snapshotMedianYear, c.caps, c.works]));
md.push('## 2. Editör sırası, genel tanınırlık ve gençlik tanınırlığı (Spearman)', '');
T(['Soru', 'Tür', 'Bağlı', 'Editör ~ gençlik', 'Editör ~ genel', 'Gençlik ~ genel', 'Ağırlık ±%50: medyan ρ', 'p05 ρ', 'Önizleme kademe değişimi (%50 karışım)', '(yalnız gençlik)'],
  Object.entries(out.questions).map(([id, q]) => [id, q.type, `${q.linked}/${q.answers}`, q.spearman.editorialVsYouth, q.spearman.editorialVsGeneral, q.spearman.youthVsGeneral, q.weightSensitivity.medianRho, q.weightSensitivity.p05Rho, q.previewTierChanges.blend50, q.previewTierChanges.youthOnly]));
md.push('## 3. Hakan Şükür ve Arda Güler (spor-futbolcu)', '');
T(['Cevap', 'Bugün %', 'Kademe', 'Editör sırası', 'Genel sıra', 'Gençlik sırası', 'L', 'C', 'G', 'S', 'M', 'Sitelink', 'trwiki bayt', '12 ay düzenleme', 'Milli maç', 'Milli dönem', 'Önizleme %50', 'Önizleme gençlik'],
  out.duel.rows.map((r) => [r.text, r.pop, r.tier, r.rankEditorial, r.rankGeneral, r.rankYouth, r.dims.L, r.dims.C, r.dims.G, r.dims.S, r.dims.M, r.sitelinks, r.trLength, r.trEdits12m, r.caps, r.ntSpan.join('–'), r.preview50, r.preview0]));
md.push(`Ağırlıklar ±%50 rastgele oynatıldığında (1.000 çekiliş) Arda Güler’in gençlik endeksi Hakan Şükür’ü geçme oranı: **${(out.duel.ardaOverHakanShare * 100).toFixed(0)}%**.`, '');
for (const [id, q] of Object.entries(out.questions)) {
  const rows = q.rows;
  const up = [...rows].sort((x, y) => (y.rankEditorial - y.rankYouth) - (x.rankEditorial - x.rankYouth)).slice(0, 6);
  const down = [...rows].sort((x, y) => (y.rankYouth - y.rankEditorial) - (x.rankYouth - x.rankEditorial)).slice(0, 6);
  md.push(`## Soru: ${id} (${q.type})`, '');
  md.push('Gençlik endeksinin editörden **daha yukarı** koyduğu cevaplar:', '');
  T(['Cevap', 'Bugün %', 'Kademe', 'Editör sırası', 'Gençlik sırası', 'Genel sıra', 'L', 'C', 'G', 'S', 'M', 'Önizleme %50'], up.map((r) => [r.text, r.pop, TN[r.tier], r.rankEditorial, r.rankYouth, r.rankGeneral, f2(r.dims.L), f2(r.dims.C), f2(r.dims.G), f2(r.dims.S), f2(r.dims.M), r.preview50]));
  md.push('Gençlik endeksinin editörden **daha aşağı** koyduğu cevaplar:', '');
  T(['Cevap', 'Bugün %', 'Kademe', 'Editör sırası', 'Gençlik sırası', 'Genel sıra', 'L', 'C', 'G', 'S', 'M', 'Önizleme %50'], down.map((r) => [r.text, r.pop, TN[r.tier], r.rankEditorial, r.rankYouth, r.rankGeneral, f2(r.dims.L), f2(r.dims.C), f2(r.dims.G), f2(r.dims.S), f2(r.dims.M), r.preview50]));
}
md.push('## Tarihsel ya da kültürel önemi yüksek, gençlikte görünürlüğü düşük cevaplar', '',
  'Ölçüt: sorunun içinde genel tanınırlık sırası ilk üçte birde, gençlik sırası alt yarıda (yalnız editör sırası ve kanıt karşılaştırması; hiçbir değer değişmedi).', '');
const deep = [];
for (const [id, q] of Object.entries(out.questions)) {
  if (q.type === 'historical') continue; // only L is measurable there, so youth == general
  const n = q.rows.length;
  for (const r of q.rows) if (r.rankGeneral <= n / 3 && r.rankYouth > n / 2) deep.push([id, r.text, r.pop, TN[r.tier], r.rankEditorial, r.rankGeneral, r.rankYouth, n, r.preview50]);
}
out.deepCulture = deep.map((d) => ({ question: d[0], text: d[1], pop: d[2], tier: d[3], rankEditorial: d[4], rankGeneral: d[5], rankYouth: d[6], n: d[7], preview50: d[8] }));
T(['Soru', 'Cevap', 'Bugün %', 'Kademe', 'Editör sırası', 'Genel sıra', 'Gençlik sırası', 'Bağlı n', 'Önizleme %50'], deep);
md.push('## Adaylar: kuyruk bütçesi (U) × inceleme sınırı duyarlılığı (spor-futbolcu, doğrulanmamış pilot havuzu)', '');
md.push(`Ölçek çapalardan (bankadaki ${fut.rows.length} cevap) alınır ve donar: adayın yüzdeliği çapaların ham değerlerine göre hesaplanır. Çapalar değişmedi: ${out.candidates.anchorsUnchanged ? 'evet (0 değişiklik)' : 'HAYIR'}.`, '',
  `**Uydurulan kalibrasyon başarısız:** ln(pop) = ${out.candidates.calibration.a} + ${out.candidates.calibration.b}·gençlik; çapalarda Spearman ${out.candidates.calibration.spearmanAnchors}. Bütün adaylar %${out.candidates.fittedSpread.min}–%${out.candidates.fittedSpread.max} aralığına düşüyor. Editör değerleri ile gençlik sinyali uyuşmadığında, sinyal editör çapalarına göre kalibre edilemez; bağımsız kanıt (panel ya da oyuncu verisi) gerekir.`, '',
  `Aşağıdaki ızgara bu yüzden uydurma yerine **dilim eşlemesi** kullanır: adayın gençlik yüzdeliği çapalar içinde neyse, çapaların aynı yüzdelikteki değeri. Adayların %${Math.round(out.candidates.activeShare * 100)}’i Wikidata’ya göre “aktif” görünüyor; bitiş tarihi eksik kariyerler yüzünden bu oran şişkin.`, '');
T(['İnceleme sınırı', 'Sınır %', 'U %', 'Otomatik', 'İncelemeye', 'İndirim', 'Σ eklenen', 'Kademeler (Yüzey…Hadal)'], grid.map((g) => [g.cap, g.capValue ?? '∞', g.U ?? '∞', g.auto, g.review, g.discount, g.sumAdded, [1, 2, 3, 4, 5, 6].map((t) => g.tiers[t]).join(' / ')]));
md.push('Gençlik endeksi en yüksek 15 aday (bankada değil; kabul edilmedi):', '');
T(['Aday', 'Bant', 'Aktif (Wikidata)', 'Milli maç', 'Sitelink', 'Gençlik endeksi', 'Çapa yüzdeliği', 'Dilim tahmini %', 'Uydurma tahmin %'], out.candidates.topByYouth.map((c) => [c.text, c.band, c.active ? 'evet' : 'hayır', c.caps, c.sitelinks, c.youth, c.youthPct.toFixed(2), c.est, c.fitted]));
writeFileSync(path.join(PILOT, 'out', 'recognition-tables.md'), md.join('\n'));
writeFileSync(path.join(PILOT, 'out', 'recognition-sim.json'), JSON.stringify(out, null, 1) + '\n');
console.log('wrote pilot/out/recognition-sim.json and pilot/out/recognition-tables.md');
