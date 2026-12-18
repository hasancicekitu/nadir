#!/usr/bin/env node
// Target-audience calibration: survey item design. READ-ONLY research tool.
//
// Builds a draft stimulus set for a recognition panel. Nothing here is added to the bank:
// candidate names are survey stimuli to be checked by a person before fielding.
//   - 8 entity groups (Turkish football, international sports, Yeşilçam, contemporary
//     cinema/TV, music, historical figures, internet culture, everyday culture)
//   - existing bank answers, stratified by CURRENT tier (equal quota per tier, so the
//     tail is as present as the head)
//   - new candidates, stratified by signal (three tertiles plus the top 2%; equal quota, random within)
//   - foils: invented names recombined from real first names and surnames, checked against
//     the pool, the bank and Wikidata labels (still to be checked by a person)
//   - frozen predictions (editorial value, sitelinks, youth/general index where available)
//     with SHA-256 hashes, so the visibility model can be validated against the panel later
//   - precision tables for several panel sizes
// Outputs: pilot/out/calibration-items.json, pilot/out/calibration-items.md
//
// Usage: NODE_USE_ENV_PROXY=1 node pilot/tools/calibration-design.mjs [--offline]

import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadBank } from '../../tools/check-bank.mjs';
import { createClient } from './lib/http.mjs';
import { sparql } from './lib/wikidata.mjs';

const PILOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(PILOT, '..');
const { normalize, fold } = await import(pathToFileURL(path.join(ROOT, 'src/core/match.js')).href);
const { tierFor } = await import(pathToFileURL(path.join(ROOT, 'src/core/scoring.js')).href);
const { TIERS } = await import(pathToFileURL(path.join(ROOT, 'src/config.js')).href);
const TN = Object.fromEntries(TIERS.map((t) => [t.id, t.name]));
const client = createClient({
  cacheDir: path.join(PILOT, 'cache'), offline: process.argv.includes('--offline'),
  minIntervalMs: { 'query.wikidata.org': 1500 }, blockedHosts: ['wikimedia.org'],
});
const log = (s) => process.stderr.write(s + '\n');
const key = (s) => fold(normalize(s || '')).replace(/\s+/g, ' ').trim();
const sha = (s) => createHash('sha256').update(s).digest('hex');
const readOut = (f) => JSON.parse(readFileSync(path.join(PILOT, 'out', f), 'utf8'));
let seed = 1812; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// ------------------------------------------------------------------ design parameters (research recommendations)
const PER_TIER = 4;        // existing answers per current tier per group
const PER_STRATUM = 3;     // candidates per signal stratum per group (4 strata: tertiles + top)
const FOILS = 4;           // invented names per person group
const ITEMS_PER_PERSON = 80; // recognition items shown to one participant (about 8-10 minutes)

// ------------------------------------------------------------------ bank and earlier pilot outputs
const bank = await loadBank();
const qById = new Map(bank.questions.map((q) => [q.id, q]));
const bankKeys = new Set();
for (const q of bank.questions) for (const a of q.answers) for (const s of [a.text, ...(a.aliases || [])]) bankKeys.add(key(s));
const recog = readOut('recognition-sim.json');
const feats = readOut('recognition-features.json');
const idx = new Map(); // `${questionId}|${text}` -> { youth, general, rankYouth, rankGeneral, qid }
for (const [qid, q] of Object.entries(recog.questions)) for (const r of q.rows) idx.set(`${qid}|${r.text}`, { youth: r.youth, general: r.general, rankYouth: r.rankYouth, rankGeneral: r.rankGeneral, qid: r.qid });
const qidOf = new Map(); // `${questionId}|${text}` -> qid from the recognition probe
for (const [qid, q] of Object.entries(feats.questions)) for (const a of q.answers) if (a.qid) qidOf.set(`${qid}|${a.text}`, a.qid);

// ------------------------------------------------------------------ candidate pools (Wikidata; survey stimuli only)
const HUMAN_TR = '?p wdt:P31 wd:Q5 ; wdt:P27 wd:Q43 .';
const poolQuery = (where, extra = '') => `SELECT ?p ?l (MAX(?s) AS ?sl) (MIN(YEAR(?b)) AS ?born) WHERE {
  ${where}
  ?p wikibase:sitelinks ?s . ${extra}
  OPTIONAL { ?p wdt:P569 ?b }
  ?p rdfs:label ?l FILTER(lang(?l) = 'tr')
} GROUP BY ?p ?l`;
async function wdPool(name, where, extra) {
  const rows = await sparql(client, poolQuery(where, extra));
  log(`  pool ${name}: ${rows.length}`);
  return rows.map((r) => ({ text: r.l, qid: r.p, sitelinks: r.sl, born: r.born ?? null, source: 'wikidata' }));
}
const ACT = 'VALUES ?o { wd:Q33999 wd:Q10800557 wd:Q10798782 } ?p wdt:P106 ?o .';
const POOLS = {
  'futbol-tr': async () => {
    const j = readOut('spor-futbolcu.candidates.json');
    return j.records.filter((r) => r.origin === 'discovered' && ['high', 'medium'].includes(r.validity?.band) && r.wikidata?.qid)
      .map((r) => ({ text: r.text, qid: r.wikidata.qid, sitelinks: r.wikidata.sitelinks, born: r.wikidata.born ?? null, source: 'pilot' }));
  },
  'spor-uluslararasi': () => wdPool('international athletes',
    'VALUES ?o { wd:Q937857 wd:Q3665646 wd:Q10833314 wd:Q10841764 } ?p wdt:P106 ?o ; wdt:P31 wd:Q5 . FILTER NOT EXISTS { ?p wdt:P27 wd:Q43 }',
    'FILTER(?s >= 25) ?p wdt:P569 ?bb . FILTER(YEAR(?bb) >= 1965)'),
  yesilcam: () => wdPool('Yeşilçam actors', `${HUMAN_TR} ${ACT} ?p wdt:P569 ?bb . FILTER(YEAR(?bb) >= 1900 && YEAR(?bb) <= 1950)`, 'FILTER(?s >= 3)'),
  'sinema-guncel': () => wdPool('current actors', `${HUMAN_TR} ${ACT} ?p wdt:P569 ?bb . FILTER(YEAR(?bb) >= 1975)`, 'FILTER(?s >= 3)'),
  muzik: () => wdPool('current singers and rappers', `${HUMAN_TR} VALUES ?o { wd:Q177220 wd:Q2252262 wd:Q488205 } ?p wdt:P106 ?o . ?p wdt:P569 ?bb . FILTER(YEAR(?bb) >= 1975)`, 'FILTER(?s >= 3)'),
  tarih: async () => {
    const j = readOut('tarih-osmanli-kisi.candidates.json');
    return j.records.filter((r) => r.origin === 'discovered' && ['high', 'medium'].includes(r.validity?.band) && r.wikidata?.qid)
      .map((r) => ({ text: r.text, qid: r.wikidata.qid, sitelinks: r.wikidata.sitelinks, born: r.wikidata.born ?? null, source: 'pilot' }));
  },
  internet: () => wdPool('internet personalities', `${HUMAN_TR} VALUES ?o { wd:Q17125263 wd:Q2906862 wd:Q57414145 wd:Q94791573 } ?p wdt:P106 ?o .`, ''),
  gundelik: async () => [], // no structured pool: new candidates come from the panel's own free recall
};

// ------------------------------------------------------------------ groups
// recall: the free-recall prompt (an existing bank prompt where one exists; new prompts are marked).
const GROUPS = [
  { id: 'futbol-tr', name: 'Türk futbolu', questions: ['spor-futbolcu'], recall: { questionId: 'spor-futbolcu' }, person: true, priority: 1 },
  { id: 'sinema-guncel', name: 'Güncel sinema ve dizi', questions: ['sin-oyuncu'], recall: { questionId: 'sin-oyuncu' }, person: true, priority: 1 },
  { id: 'muzik', name: 'Müzik', questions: ['muz-pop', 'muz-rap'], recall: { questionId: 'muz-pop' }, person: true, priority: 1 },
  { id: 'tarih', name: 'Tarihî kişiler', questions: ['tarih-osmanli-kisi'], recall: { questionId: 'tarih-osmanli-kisi' }, person: true, priority: 1 },
  { id: 'internet', name: 'İnternet kültürü', questions: [], recall: { prompt: 'Bir Türk YouTuber’ı, yayıncı ya da sosyal medya fenomeni söyle.', newPrompt: true }, person: true, priority: 2 },
  { id: 'gundelik', name: 'Gündelik kültür', questions: ['gun-gida', 'gun-market'], recall: { questionId: 'gun-gida' }, person: false, priority: 2 },
  { id: 'yesilcam', name: 'Yeşilçam', questions: ['sin-yesilcam'], recall: { questionId: 'sin-yesilcam' }, person: true, priority: 3 },
  { id: 'spor-uluslararasi', name: 'Uluslararası spor', questions: ['spor-nba', 'spor-olimpiyat'], recall: { prompt: 'Yabancı bir sporcu söyle (her dal).', newPrompt: true }, person: true, priority: 3 },
];

// ------------------------------------------------------------------ selection
function pickExisting(g) {
  const rows = [];
  for (const qid of g.questions) {
    const q = qById.get(qid);
    q.answers.forEach((a, i) => {
      const k = `${qid}|${a.text}`;
      const ix = idx.get(k);
      const wq = qidOf.get(k) || ix?.qid || null;
      rows.push({ kind: 'existing', questionId: qid, index: i, text: a.text, pop: a.pop, tier: tierFor(a.pop).id, qid: wq, sitelinks: wq ? feats.features[wq]?.sitelinks ?? null : null,
        youth: ix ? +ix.youth.toFixed(3) : null, general: ix ? +ix.general.toFixed(3) : null, rankYouth: ix?.rankYouth ?? null, rankGeneral: ix?.rankGeneral ?? null });
    });
  }
  const out = [];
  for (let t = 1; t <= 6; t++) out.push(...shuffle(rows.filter((r) => r.tier === t)).slice(0, PER_TIER));
  return out;
}
// Strata: the TOP of the pool (highest 2%, at least 10 names) plus three tertiles of the rest.
// Equal quota per stratum and random choice inside it: the sample spans the whole range
// instead of only the famous head (or, in a long-tailed pool, only the obscure tail).
const STRATA = ['düşük', 'orta', 'yüksek', 'zirve'];
function pickCandidates(pool) {
  const fresh = pool.filter((c) => !bankKeys.has(key(c.text)) && c.text && !/^Q\d+$/.test(c.text));
  const dedup = [...new Map(fresh.map((c) => [c.qid, c])).values()];
  const sorted = [...dedup].sort((a, b) => a.sitelinks - b.sitelinks);
  const n = sorted.length, out = [];
  const topN = Math.min(n, Math.max(10, Math.ceil(0.02 * n)));
  const rest = sorted.slice(0, n - topN), m = rest.length;
  const strata = [rest.slice(0, Math.floor(m / 3)), rest.slice(Math.floor(m / 3), Math.floor((2 * m) / 3)), rest.slice(Math.floor((2 * m) / 3)), sorted.slice(n - topN)];
  strata.forEach((st, s) => { for (const c of shuffle(st).slice(0, PER_STRATUM)) out.push({ kind: 'candidate', stratum: STRATA[s], ...c, validity: 'kişi tarafından kontrol edilecek' }); });
  return { poolSize: dedup.length, items: out };
}
// Foils: first name of one real person + surname of another, same group, built ONLY from
// low-visibility two-word names, and never reusing a word that appears in a high-visibility
// name or in any bank answer (a famous surname would be "recognised" for the wrong reason).
// Rejected if the full name equals any known name; then checked against Wikidata labels below.
const bankTokens = new Set();
for (const q of bank.questions) for (const a of q.answers) for (const sp of [a.text, ...(a.aliases || [])]) for (const w of key(sp).split(' ')) if (w.length > 2) bankTokens.add(w);
function makeFoils(pool, names, count) {
  const sorted = [...pool].sort((a, b) => a.sitelinks - b.sitelinks);
  const low = sorted.slice(0, Math.floor(sorted.length / 3)).map((c) => c.text);
  const high = sorted.slice(Math.floor(sorted.length / 3)).map((c) => c.text);
  const banned = new Set([...bankTokens, ...high.flatMap((n) => key(n).split(' '))]);
  const parts = low.map((n) => n.split(/\s+/)).filter((p) => p.length === 2 && p.every((w) => /^[A-ZÇĞİÖŞÜ][a-zçğıöşüâîû]+$/.test(w)) && p.every((w) => !banned.has(key(w))));
  const firsts = [...new Set(parts.map((p) => p[0]))], lasts = [...new Set(parts.map((p) => p[1]))];
  const known = new Set([...names, ...pool.map((c) => c.text)].map(key));
  const out = new Set();
  for (let t = 0; t < 2000 && out.size < count * 3 && firsts.length && lasts.length; t++) {
    const f = `${firsts[Math.floor(rnd() * firsts.length)]} ${lasts[Math.floor(rnd() * lasts.length)]}`;
    const [first, last] = key(f).split(' ');
    if (!known.has(key(f)) && ![...out].some((o) => { const [a, b] = key(o).split(' '); return a === first || b === last; })) out.add(f);
  }
  return [...out];
}
async function existsOnWikidata(names) {
  if (!names.length) return new Set();
  const rows = await sparql(client, `SELECT DISTINCT ?name WHERE { VALUES ?name { ${names.map((n) => `"${n.replace(/"/g, '')}"@tr`).join(' ')} } ?p rdfs:label|skos:altLabel ?name . ?p wdt:P31 wd:Q5 . }`);
  return new Set(rows.map((r) => r.name));
}

const design = { generatedAt: new Date().toISOString(), seed: 1812, parameters: { PER_TIER, PER_STRATUM, FOILS, ITEMS_PER_PERSON }, groups: [] };
for (const g of GROUPS) {
  const existing = pickExisting(g);
  const pool = await POOLS[g.id]();
  const cand = pickCandidates(pool);
  let foils = [];
  if (g.person) {
    const names = g.questions.flatMap((q) => qById.get(q).answers.map((a) => a.text));
    const raw = makeFoils(pool, names, FOILS);
    const real = await existsOnWikidata(raw);
    foils = raw.filter((f) => !real.has(f)).slice(0, FOILS).map((text) => ({ kind: 'foil', text, validity: 'uydurma ad; yayından önce kişi tarafından gerçek biri olmadığı, cinsiyet ve köken bakımından gruba uyduğu doğrulanacak' }));
  }
  const recall = g.recall.questionId ? { questionId: g.recall.questionId, prompt: qById.get(g.recall.questionId).prompt, newPrompt: false } : { prompt: g.recall.prompt, newPrompt: true };
  design.groups.push({ id: g.id, name: g.name, priority: g.priority, questions: g.questions, recall, candidatePool: cand.poolSize, items: [...existing, ...cand.items, ...foils] });
  log(`${g.id}: ${existing.length} existing, ${cand.items.length} candidates (pool ${cand.poolSize}), ${foils.length} foils`);
}

// ------------------------------------------------------------------ precision
const P = design.groups.reduce((s, g) => s + g.items.length, 0);
const se = (p, n) => Math.sqrt((p * (1 - p)) / n);
const ci = (p, n) => +(196 * se(p, n)).toFixed(1); // ±percentage points, 95%
const precision = { items: P, itemsPerPerson: ITEMS_PER_PERSON, recognition: [], recall: [], ageContrast: [] };
for (const N of [300, 450, 600, 900, 1200]) {
  const views = Math.floor((N * Math.min(ITEMS_PER_PERSON, P)) / P);
  precision.recognition.push({ coreN: N, viewsPerItem: views, ciAt50: ci(0.5, views), ciAt20: ci(0.2, views), ciAt5: ci(0.05, views) });
  precision.recall.push({ coreN: N, ciAt30: ci(0.3, N), ciAt10: ci(0.1, N), ciAt5: ci(0.05, N), ciAt2: ci(0.02, N), ciAt05: ci(0.005, N), expectedCountAt05: +(0.005 * N).toFixed(1) });
}
// recognition difference between two age bands that one item can detect (80% power, two-sided 5%), and the same pooled over 40 items
for (const [a, b] of [[300, 150], [450, 150], [600, 200], [900, 300]]) {
  const va = Math.floor((a * ITEMS_PER_PERSON) / P), vb = Math.floor((b * ITEMS_PER_PERSON) / P);
  const mde = (na, nb) => +(100 * 2.8 * Math.sqrt(0.25 / na + 0.25 / nb)).toFixed(1);
  precision.ageContrast.push({ core: a, reference: b, viewsCore: va, viewsRef: vb, perItemMDE: mde(va, vb), pooled40ItemsMDE: mde(va * 40, vb * 40) });
}
design.precision = precision;

// ------------------------------------------------------------------ pre-registration
const files = ['pilot/tools/recognition-sim.mjs', 'pilot/out/recognition-sim.json', 'pilot/out/recognition-features.json', 'pilot/tools/calibration-design.mjs'];
design.preregistration = {
  note: 'Tahminler alan çalışmasından önce donduruldu. Analiz bu dosyalarla yapılır; dosyalar değişirse sapma raporlanır.',
  hashes: Object.fromEntries(files.map((f) => [f, sha(readFileSync(path.join(ROOT, f)))])),
};
design.preregistration.itemsSha256 = sha(JSON.stringify(design.groups));
writeFileSync(path.join(PILOT, 'out', 'calibration-items.json'), JSON.stringify(design, null, 1) + '\n');

// ------------------------------------------------------------------ markdown
const md = [];
const T = (h, rows) => { md.push('| ' + h.join(' | ') + ' |', '| ' + h.map(() => '---').join(' | ') + ' |'); for (const r of rows) md.push('| ' + r.map((x) => (x == null ? '—' : x)).join(' | ') + ' |'); md.push(''); };
md.push('# Kalibrasyon paneli: taslak madde seti ve kesinlik tabloları', '',
  `Üretildi: ${design.generatedAt.slice(0, 10)} — \`node pilot/tools/calibration-design.mjs\` (tohum ${design.seed}).`, '',
  '**Salt okuma. Bu liste bir anket taslağıdır, bankaya eklenen bir şey değildir.** Aday adlar ve uydurma adlar sahaya çıkmadan önce bir kişi tarafından kontrol edilmelidir.', '',
  `Toplam ${P} madde. Tasarım: grup başına mevcut kademe başına ${PER_TIER} cevap (her kademeye eşit kota), sinyal katmanı başına ${PER_STRATUM} aday (üç üçte birlik + en üst %2 “zirve”), kişi gruplarında ${FOILS} uydurma ad. Katılımcı başına ${ITEMS_PER_PERSON} madde.`, '');
T(['Grup', 'Öncelik', 'Serbest hatırlama sorusu', 'Mevcut', 'Aday (havuz)', 'Uydurma'], design.groups.map((g) => [g.name, g.priority, `${g.recall.prompt}${g.recall.newPrompt ? ' (yeni soru, bankada yok)' : ''}`, g.items.filter((i) => i.kind === 'existing').length, `${g.items.filter((i) => i.kind === 'candidate').length} (${g.candidatePool})`, g.items.filter((i) => i.kind === 'foil').length]));
md.push('## Kesinlik: tanıma oranı (madde başına, %95 güven aralığı ±puan)', '');
T(['Çekirdek yaş n', 'Madde başına gösterim', 'p=%50', 'p=%20', 'p=%5'], precision.recognition.map((r) => [r.coreN, r.viewsPerItem, r.ciAt50, r.ciAt20, r.ciAt5]));
md.push('## Kesinlik: serbest hatırlama ilk cevap payı (soru başına bütün çekirdek katılımcılar)', '');
T(['Çekirdek n', 'pay %30', '%10', '%5', '%2', '%0,5', '%0,5’te beklenen kişi'], precision.recall.map((r) => [r.coreN, r.ciAt30, r.ciAt10, r.ciAt5, r.ciAt2, r.ciAt05, r.expectedCountAt05]));
md.push('## Yaş grupları arasında saptanabilir en küçük tanıma farkı (%80 güç, puan)', '');
T(['Çekirdek', 'Referans', 'Gösterim (çekirdek/referans)', 'Tek madde', '40 maddelik grup toplamı'], precision.ageContrast.map((r) => [r.core, r.reference, `${r.viewsCore}/${r.viewsRef}`, r.perItemMDE, r.pooled40ItemsMDE]));
md.push('## Ön kayıt (tahminler donduruldu)', '');
T(['Dosya', 'SHA-256'], Object.entries(design.preregistration.hashes).map(([f, h]) => [f, `\`${h.slice(0, 16)}…\``]));
md.push(`Madde listesi özeti: \`${design.preregistration.itemsSha256.slice(0, 16)}…\``, '');
for (const g of design.groups) {
  md.push(`## ${g.name} (\`${g.id}\`)`, '');
  T(['Tür', 'Madde', 'Soru / katman', 'Bugün %', 'Kademe', 'Sitelink', 'Gençlik sırası', 'Genel sıra'],
    g.items.map((i) => [i.kind === 'existing' ? 'mevcut' : i.kind === 'candidate' ? 'aday' : 'uydurma', i.text, i.questionId || i.stratum || '—', i.pop ?? '—', i.tier ? TN[i.tier] : '—', i.sitelinks ?? '—', i.rankYouth ?? '—', i.rankGeneral ?? '—']));
}
writeFileSync(path.join(PILOT, 'out', 'calibration-items.md'), md.join('\n'));
log(`wrote pilot/out/calibration-items.json and .md (${P} items)`);
