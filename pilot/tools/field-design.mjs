#!/usr/bin/env node
// Stage-1 calibration panel: field design. READ-ONLY research tool.
//
// Starts from the draft stimulus set (pilot/out/calibration-items.json, calibration-design.mjs)
// and turns it into a field-ready design for the first stage:
//   - stage-1 domains only (Turkish football, contemporary film/TV, music, historical figures
//     incl. Kurtuluş Savaşı, Yeşilçam, internet culture, everyday brands);
//   - every name is checked: automatic Wikidata rules (gender for the men's national team,
//     era for Ottoman figures, occupation for actors, homonyms, labels with qualifiers,
//     one-word common given names) plus the manual decisions in
//     pilot/review/calibration-review.json (reject / relabel / flag / verification keys / foils);
//   - rejected draft names are replaced from the SAME signal stratum or tier, drawing in a
//     per-domain seeded order, so one replacement never reshuffles another domain;
//   - balanced planned missingness: 5 sub-blocks per domain, each form takes 2 of them,
//     10 forms = all pairs, so every rotated name is seen by exactly 40% of participants;
//     one anchor per domain is seen by everyone;
//   - per-name precision from the number of participants who actually see the name;
//   - a time model per form; frozen predictions with SHA-256 hashes.
// Nothing is added to the bank. Outputs:
//   pilot/out/field-spec.json, pilot/out/field-items-review.md, pilot/out/field-design-tables.md
//
// Usage: NODE_USE_ENV_PROXY=1 node pilot/tools/field-design.mjs [--offline]

import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadBank } from '../../tools/check-bank.mjs';
import { createClient } from './lib/http.mjs';
import { sparql } from './lib/wikidata.mjs';
import { seededRng, shuffleWith, dealSubBlocks, buildForms, exposure, wilson, minutes } from './lib/field-forms.mjs';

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
const REVIEW_FILE = path.join(PILOT, 'review', 'calibration-review.json');
const review = JSON.parse(readFileSync(REVIEW_FILE, 'utf8'));

// ------------------------------------------------------------------ design decisions
const BASE_SEED = 1812;
const B = 5, K = 2;                 // 5 sub-blocks per domain, 2 per form -> 10 forms, 40% exposure
const MALE = 'Q6581097';
const ATTENTION_CHECKS = 2;
const VERIFY_SHARE = 0.3, VERIFY_CAP = 8; // share of "biliyorum" answers that get the check question; cap per person

// Panel scenarios (research recommendation; see field-survey-spec.md). Completed, valid interviews.
const SCENARIOS = {
  alt: { '18-20': 130, '21-24': 320, '25-34': 150 },
  merkez: { '18-20': 175, '21-24': 425, '25-34': 150 },
  ust: { '18-20': 225, '21-24': 525, '25-34': 200 },
};
const DEFF = 1.3;   // assumed design effect of raking weights (to be measured)
const FA = 0.10;    // assumed foil false-alarm rate (to be measured in the soft launch)

// Time model (assumptions, to be measured in the soft launch): seconds.
const TIME = {
  alt: { consentSec: 60, recallSec: 30, introSec: 4, itemSec: 2.8, verifySec: 6, profileSec: 90 },
  merkez: { consentSec: 90, recallSec: 40, introSec: 5, itemSec: 3.5, verifySec: 7, profileSec: 120 },
  ust: { consentSec: 120, recallSec: 55, introSec: 6, itemSec: 4.5, verifySec: 9, profileSec: 150 },
};
const KNOWN_SHARE = 0.4; // assumed share of rotated names answered "biliyorum"

const STAGE1 = [
  { id: 'futbol-tr', code: 'FUT', header: 'Türkiye A Millî Futbol Takımı’nda oynamış futbolcular', recall: ['spor-futbolcu'], perStratum: 4, foils: 5, verify: 'era', anchor: 'Arda Turan', male: true },
  { id: 'sinema-guncel', code: 'SIN', header: 'Günümüz dizi ve film oyuncuları', recall: ['sin-oyuncu'], perStratum: 4, foils: 5, verify: 'work', anchor: 'Kıvanç Tatlıtuğ', actor: true },
  { id: 'muzik', code: 'MUZ', header: 'Pop ve rap müzisyenleri', recall: ['muz-pop'], perStratum: 4, foils: 5, verify: 'genre', anchor: 'Tarkan', genreRequired: true },
  { id: 'tarih', code: 'TAR', header: 'Osmanlı dönemi ve Kurtuluş Savaşı’ndan tarihî kişiler', recall: ['tarih-osmanli-kisi', 'tarih-kurtulus'], extra: [{ questionId: 'tarih-kurtulus', perTier: 2 }], perStratum: 4, foils: 5, verify: 'role', anchor: 'Mustafa Kemal', bornMax: 1885 },
  { id: 'yesilcam', code: 'YES', header: 'Yeşilçam oyuncuları', recall: ['sin-yesilcam'], perStratum: 4, foils: 5, verify: 'work', anchor: 'Kemal Sunal', actor: true },
  { id: 'internet', code: 'INT', header: 'YouTuber’lar, yayıncılar ve sosyal medya fenomenleri', recall: [{ prompt: 'Bir Türk YouTuber’ı, yayıncı ya da sosyal medya fenomeni söyle.' }], perStratum: 3, foils: 5, verify: null, internet: true },
  { id: 'gundelik', code: 'GUN', header: 'Gıda ve market markaları', recall: ['gun-gida'], perStratum: 0, foils: 5, verify: 'category', anchor: 'Ülker', brand: true },
];

const VERIFY_OPTIONS = {
  era: { question: 'Millî takımda ilk kez hangi dönemde oynadı?', options: ['1970 öncesi', '1970–1989', '1990–2009', '2010 ve sonrası'] },
  work: { question: 'Aşağıdakilerden hangisinde oynadı?', options: null }, // per item: 1 true work + 3 works of other names
  genre: { question: 'Daha çok hangi türde tanınır?', options: ['Pop', 'Rap / hip hop', 'Rock', 'Arabesk / fantezi'] },
  role: { question: 'Daha çok ne olarak tanınır?', options: ['Mimar, sanatçı, bilgin ya da yazar', 'Denizci', 'Devlet adamı ya da paşa', 'Asker ya da komutan', 'Halk kahramanı (efe, milis, kadın kahraman)', 'Saray kadını'] },
  category: { question: 'Daha çok ne ile tanınır?', options: ['Market zinciri', 'Süt ve süt ürünleri', 'Bisküvi, çikolata, atıştırmalık', 'İçecek (meyve suyu, maden suyu)', 'Yağ, et ve temel gıda'] },
};
const NOT_SURE = 'Emin değilim';

// ------------------------------------------------------------------ inputs
const bank = await loadBank();
const qById = new Map(bank.questions.map((q) => [q.id, q]));
const bankKeys = new Set();
const bankTokens = new Set();
for (const q of bank.questions) for (const a of q.answers) for (const s of [a.text, ...(a.aliases || [])]) {
  bankKeys.add(key(s));
  for (const w of key(s).split(' ')) if (w.length > 2) bankTokens.add(w);
}
// bank answers of two or more words in the same category (question-id prefix), as token lists:
// a candidate containing all of them is the same person under another spelling (Mustafa Kemal Atatürk)
const bankMultiByPrefix = new Map();
for (const q of bank.questions) {
  const pre = q.id.split('-')[0];
  if (!bankMultiByPrefix.has(pre)) bankMultiByPrefix.set(pre, []);
  for (const a of q.answers) for (const s of [a.text, ...(a.aliases || [])]) { const w = key(s).split(' '); if (w.length >= 2) bankMultiByPrefix.get(pre).push(w); }
}
const draft = readOut('calibration-items.json');
const feats = readOut('recognition-features.json');
const recog = readOut('recognition-sim.json');
const idx = new Map();
for (const [qid, q] of Object.entries(recog.questions)) for (const r of q.rows) idx.set(`${qid}|${r.text}`, r);
const qidOf = new Map();
for (const [qid, q] of Object.entries(feats.questions)) for (const a of q.answers) if (a.qid) qidOf.set(`${qid}|${a.text}`, a.qid);

// ------------------------------------------------------------------ candidate pools (same queries as calibration-design.mjs)
const HUMAN_TR = '?p wdt:P31 wd:Q5 ; wdt:P27 wd:Q43 .';
const poolQuery = (where, extra = '') => `SELECT ?p ?l (MAX(?s) AS ?sl) (MIN(YEAR(?b)) AS ?born) WHERE {
  ${where}
  ?p wikibase:sitelinks ?s . ${extra}
  OPTIONAL { ?p wdt:P569 ?b }
  ?p rdfs:label ?l FILTER(lang(?l) = 'tr')
} GROUP BY ?p ?l`;
async function wdPool(where, extra) {
  const rows = await sparql(client, poolQuery(where, extra));
  return rows.map((r) => ({ text: r.l, qid: r.p, sitelinks: r.sl, born: r.born ?? null, source: 'wikidata' }));
}
const ACT = 'VALUES ?o { wd:Q33999 wd:Q10800557 wd:Q10798782 } ?p wdt:P106 ?o .';
const fromPilot = (file) => readOut(file).records.filter((r) => r.origin === 'discovered' && ['high', 'medium'].includes(r.validity?.band) && r.wikidata?.qid)
  .map((r) => ({ text: r.text, qid: r.wikidata.qid, sitelinks: r.wikidata.sitelinks, born: r.wikidata.born ?? null, source: 'pilot' }));
const POOLS = {
  'futbol-tr': async () => fromPilot('spor-futbolcu.candidates.json'),
  yesilcam: () => wdPool(`${HUMAN_TR} ${ACT} ?p wdt:P569 ?bb . FILTER(YEAR(?bb) >= 1900 && YEAR(?bb) <= 1950)`, 'FILTER(?s >= 3)'),
  'sinema-guncel': () => wdPool(`${HUMAN_TR} ${ACT} ?p wdt:P569 ?bb . FILTER(YEAR(?bb) >= 1975)`, 'FILTER(?s >= 3)'),
  muzik: () => wdPool(`${HUMAN_TR} VALUES ?o { wd:Q177220 wd:Q2252262 wd:Q488205 } ?p wdt:P106 ?o . ?p wdt:P569 ?bb . FILTER(YEAR(?bb) >= 1975)`, 'FILTER(?s >= 3)'),
  tarih: async () => fromPilot('tarih-osmanli-kisi.candidates.json'),
  internet: () => wdPool(`${HUMAN_TR} VALUES ?o { wd:Q17125263 wd:Q2906862 wd:Q57414145 wd:Q94791573 } ?p wdt:P106 ?o .`, ''),
  gundelik: async () => [],
};
const STRATA = ['düşük', 'orta', 'yüksek', 'zirve'];
function strataOf(pool) { // identical to calibration-design.mjs: top 2% (>=10) + tertiles of the rest
  const fresh = pool.filter((c) => !bankKeys.has(key(c.text)) && c.text && !/^Q\d+$/.test(c.text));
  const sorted = [...new Map(fresh.map((c) => [c.qid, c])).values()].sort((a, b) => a.sitelinks - b.sitelinks);
  const n = sorted.length, topN = Math.min(n, Math.max(10, Math.ceil(0.02 * n)));
  const rest = sorted.slice(0, n - topN), m = rest.length;
  return { size: n, sorted, strata: [rest.slice(0, Math.floor(m / 3)), rest.slice(Math.floor(m / 3), Math.floor((2 * m) / 3)), rest.slice(Math.floor((2 * m) / 3)), sorted.slice(n - topN)] };
}

// ------------------------------------------------------------------ Wikidata checks (batched, cached)
const DET = new Map();
async function details(qids) {
  const todo = [...new Set(qids)].filter((q) => q && !DET.has(q));
  for (let i = 0; i < todo.length; i += 120) {
    const part = todo.slice(i, i + 120);
    const rows = await sparql(client, `SELECT ?p ?g ?b ?d ?nt ?dtr ?den ?occ ?gen ?sl WHERE {
  VALUES ?p { ${part.map((q) => `wd:${q}`).join(' ')} }
  OPTIONAL { ?p wikibase:sitelinks ?sl }
  OPTIONAL { ?p wdt:P21 ?g }
  OPTIONAL { ?p wdt:P569 ?bd BIND(YEAR(?bd) AS ?b) }
  OPTIONAL { ?p wdt:P570 ?dd BIND(YEAR(?dd) AS ?d) }
  OPTIONAL { ?p p:P54 ?st . ?st ps:P54 wd:Q483856 ; pq:P580 ?ns BIND(YEAR(?ns) AS ?nt) }
  OPTIONAL { ?p schema:description ?dtr FILTER(lang(?dtr) = 'tr') }
  OPTIONAL { ?p schema:description ?den FILTER(lang(?den) = 'en') }
  OPTIONAL { ?p wdt:P106 ?o . ?o rdfs:label ?occ FILTER(lang(?occ) = 'tr') }
  OPTIONAL { ?p wdt:P136 ?ge . ?ge rdfs:label ?gen FILTER(lang(?gen) = 'tr') }
}`);
    for (const q of part) DET.set(q, { gender: null, born: null, died: null, ntStart: null, descTr: null, descEn: null, occ: new Set(), genre: new Set(), sitelinks: null });
    for (const r of rows) {
      const d = DET.get(r.p); if (!d) continue;
      if (r.g) d.gender = d.gender && d.gender !== r.g ? 'mixed' : r.g;
      if (r.b != null) d.born = d.born == null ? r.b : Math.min(d.born, r.b);
      if (r.d != null) d.died = d.died == null ? r.d : Math.min(d.died, r.d);
      if (r.nt != null) d.ntStart = d.ntStart == null ? r.nt : Math.min(d.ntStart, r.nt);
      if (r.dtr) d.descTr = r.dtr; if (r.den) d.descEn = r.den;
      if (r.occ) d.occ.add(r.occ); if (r.gen) d.genre.add(r.gen);
      if (r.sl != null) d.sitelinks = r.sl;
    }
  }
}
const HOM = new Map(); // tr label -> [{ qid, sitelinks, desc }]
async function homonyms(labels) {
  const todo = [...new Set(labels)].filter((l) => l && !HOM.has(l));
  for (let i = 0; i < todo.length; i += 80) {
    const part = todo.slice(i, i + 80);
    const rows = await sparql(client, `SELECT ?l ?p ?s ?desc WHERE {
  VALUES ?l { ${part.map((l) => `"${l.replace(/"/g, '')}"@tr`).join(' ')} }
  ?p rdfs:label ?l ; wdt:P31 wd:Q5 ; wikibase:sitelinks ?s .
  OPTIONAL { ?p schema:description ?desc FILTER(lang(?desc) = 'tr') }
}`);
    for (const l of part) HOM.set(l, []);
    for (const r of rows) HOM.get(r.l)?.push({ qid: r.p, sitelinks: r.s, desc: r.desc || null });
  }
}
const GIVEN = new Map(); // label -> Set of given-name classes
async function givenNames(labels) {
  const todo = [...new Set(labels)].filter((l) => l && !GIVEN.has(l));
  if (!todo.length) return;
  const rows = await sparql(client, `SELECT ?l ?c WHERE {
  VALUES ?l { ${todo.map((l) => `"${l.replace(/"/g, '')}"@tr "${l.replace(/"/g, '')}"@en`).join(' ')} }
  VALUES ?c { wd:Q12308941 wd:Q11879590 wd:Q3409032 wd:Q202444 }
  ?n rdfs:label ?l ; wdt:P31 ?c .
}`);
  for (const l of todo) GIVEN.set(l, new Set());
  for (const r of rows) GIVEN.get(r.l)?.add(r.c);
}
const WORKS = new Map(); // actor qid -> [{ qid, label, sitelinks }]
async function works(qids) {
  const todo = [...new Set(qids)].filter((q) => q && !WORKS.has(q));
  for (let i = 0; i < todo.length; i += 60) {
    const part = todo.slice(i, i + 60);
    const rows = await sparql(client, `SELECT ?p ?w ?wl ?ws WHERE {
  VALUES ?p { ${part.map((q) => `wd:${q}`).join(' ')} }
  ?w wdt:P161 ?p ; rdfs:label ?wl ; wikibase:sitelinks ?ws . FILTER(lang(?wl) = 'tr')
}`);
    for (const q of part) WORKS.set(q, []);
    for (const r of rows) WORKS.get(r.p)?.push({ qid: r.w, label: r.wl, sitelinks: r.ws });
  }
}
async function existsAsLabel(names, humansOnly) {
  if (!names.length) return new Map();
  const rows = await sparql(client, `SELECT ?name ?p ?desc WHERE {
  VALUES ?name { ${names.flatMap((n) => [`"${n.replace(/"/g, '')}"@tr`, `"${n.replace(/"/g, '')}"@en`]).join(' ')} }
  ?p rdfs:label|skos:altLabel ?name . ${humansOnly ? '?p wdt:P31 wd:Q5 .' : ''}
  OPTIONAL { ?p schema:description ?desc FILTER(lang(?desc) = 'tr') }
}`);
  const m = new Map();
  for (const r of rows) { const k = r.name; if (!m.has(k)) m.set(k, []); m.get(k).push({ qid: r.p, desc: r.desc || null }); }
  return m;
}

// ------------------------------------------------------------------ rules
const revKey = (it) => it.qid || `text:${it.text}`;
// a manual decision may be keyed by QID or by "text:<name>"
const rev = (section, it) => review[section]?.[it.qid] ?? review[section]?.[`text:${it.text}`];
const ACTOR_OCC = /oyuncu/i;
const OTHER_OCC = /sunucu|manken|model|şarkıcı|müzisyen|besteci|şarkı yazarı|gazeteci|siyaset/i;
const POPRAP = (d, rk) => {
  if (rk?.genre) return [].concat(rk.genre);
  const g = [...(d?.genre || [])].join(' ') + ' ' + (d?.descTr || '') + ' ' + (d?.descEn || '');
  const out = [];
  if (/pop/i.test(g)) out.push('Pop');
  if (/rap|hip.?hop/i.test(g)) out.push('Rap / hip hop');
  return out.length ? out : null;
};
const INTERNET = /internet|youtuber|yayıncı|içerik üretici|influencer|fenomen|streamer|twitch|tiktok/i;
function checkItem(it, g, isCandidate) {
  const reasons = [], flags = [], notes = [];
  const d = it.qid ? DET.get(it.qid) : null;
  const manual = rev('reject', it);
  const keep = rev('keep', it);
  if (manual) reasons.push(`elle: ${manual}`);
  if (isCandidate) {
    const toks = new Set(key(it.text).split(' '));
    const pre = typeof g.recall[0] === 'string' ? g.recall[0].split('-')[0] : null;
    const twin = (bankMultiByPrefix.get(pre) || []).find((bt) => bt.every((w) => toks.has(w)));
    if (twin) reasons.push(`otomatik: bankada farklı yazımla zaten var (${twin.join(' ')})`);
    if (/[()]/.test(it.text)) reasons.push('otomatik: etikette ayırt edici parantez var (adla tek başına gösterilemez)');
    if (!/\s/.test(it.text.trim()) && GIVEN.get(it.text)?.size) reasons.push('otomatik: tek kelimelik ve yaygın bir kişi adı (kimin kastedildiği belirsiz)');
  }
  if (g.male && d && d.gender !== MALE) (isCandidate ? reasons : flags).push(`otomatik: cinsiyet kaydı erkek değil (${d.gender || 'yok'}); soru A Millî Erkek Takımı ile sınırlı`);
  if (g.bornMax && d && isCandidate) {
    if (d.born != null && d.born > g.bornMax) reasons.push(`otomatik: ${d.born} doğumlu; Osmanlı dönemi ölçütü doğum ≤ ${g.bornMax}`);
    else if (d.born == null && d.died == null) flags.push('doğum ve ölüm yılı yok: dönem elle doğrulanacak');
  }
  if (g.actor && d && isCandidate) {
    const occ = [...d.occ].join(', ');
    if (![...d.occ].some((o) => ACTOR_OCC.test(o))) reasons.push(`otomatik: meslek kaydında oyunculuk yok (${occ || '—'})`);
    else if ([...d.occ].some((o) => OTHER_OCC.test(o))) (keep ? notes : flags).push(`birincil meslek oyunculuk mu? Wikidata: ${occ}`);
  }
  if (g.genreRequired && isCandidate && !POPRAP(d, rev('keys', it))) reasons.push(`otomatik: pop ya da rap türü doğrulanamadı (Wikidata tür/açıklama: ${[...(d?.genre || [])].join(', ') || d?.descTr || d?.descEn || '—'})`);
  if (g.internet && isCandidate && !INTERNET.test(`${[...(d?.occ || [])].join(' ')} ${d?.descTr || ''} ${d?.descEn || ''}`)) reasons.push(`otomatik: internet kişiliği olduğu doğrulanamadı (Wikidata: ${d?.descTr || d?.descEn || [...(d?.occ || [])].join(', ') || '—'})`);
  const hom = (HOM.get(it.text) || []).filter((h) => h.qid !== it.qid);
  if (hom.length) {
    const own = d?.sitelinks ?? it.sitelinks ?? 0;
    const bigger = hom.filter((h) => h.sitelinks >= Math.max(5, own));
    const txt = hom.slice(0, 3).map((h) => `${h.qid} ${h.desc || ''} (${h.sitelinks})`).join('; ');
    if (bigger.length) (isCandidate ? reasons : flags).push(`otomatik: daha görünür adaşı var: ${txt}`);
    else notes.push(`adaş(lar) var, daha az görünür: ${txt}`);
  }
  if (keep) notes.push(`elle tutuldu: ${keep}`);
  if (rev('flag', it)) flags.push(`elle: ${rev('flag', it)}`);
  return { ok: reasons.length === 0, reasons, flags, notes };
}

// ------------------------------------------------------------------ selection
const draftByGroup = new Map(draft.groups.map((g) => [g.id, g]));
const domains = [];
const rejected = [];
const foilOptions = {};
const usedTokens = new Set(); // no word is shared by two foils, across all domains
for (const g of STAGE1) {
  const rng = seededRng(`${g.id}:${BASE_SEED}`);
  const dg = draftByGroup.get(g.id);
  // existing answers: the draft's tier-balanced picks (+ extra questions), manual rejects replaced from the same tier
  let existing = dg.items.filter((i) => i.kind === 'existing').map((i) => ({ ...i }));
  for (const ex of g.extra || []) {
    const q = qById.get(ex.questionId);
    const rows = q.answers.map((a, i) => {
      const k = `${ex.questionId}|${a.text}`, r = idx.get(k), wq = qidOf.get(k) || r?.qid || null;
      return { kind: 'existing', questionId: ex.questionId, index: i, text: a.text, pop: a.pop, tier: tierFor(a.pop).id, qid: wq,
        sitelinks: wq ? feats.features[wq]?.sitelinks ?? null : null, youth: r ? +r.youth.toFixed(3) : null, general: r ? +r.general.toFixed(3) : null, rankYouth: r?.rankYouth ?? null, rankGeneral: r?.rankGeneral ?? null };
    });
    for (let t = 1; t <= 6; t++) existing.push(...shuffleWith(rng, rows.filter((r) => r.tier === t)).slice(0, ex.perTier));
  }
  await details(existing.map((e) => e.qid));
  await homonyms(existing.filter((e) => e.qid).map((e) => e.text));
  const keptExisting = [];
  for (const e of existing) {
    const c = checkItem(e, g, false);
    if (c.ok) { keptExisting.push({ ...e, check: c }); continue; }
    rejected.push({ domain: g.id, kind: 'existing', text: e.text, reasons: c.reasons });
    const alts = shuffleWith(rng, qById.get(e.questionId).answers.map((a, i) => ({ a, i })).filter(({ a }) => tierFor(a.pop).id === e.tier && !existing.some((x) => x.text === a.text) && !rev('reject', { text: a.text })));
    if (alts.length) {
      const { a, i } = alts[0]; const k = `${e.questionId}|${a.text}`, r = idx.get(k), wq = qidOf.get(k) || r?.qid || null;
      keptExisting.push({ kind: 'existing', questionId: e.questionId, index: i, text: a.text, pop: a.pop, tier: e.tier, qid: wq, sitelinks: wq ? feats.features[wq]?.sitelinks ?? null : null, rankYouth: r?.rankYouth ?? null, rankGeneral: r?.rankGeneral ?? null, replaces: e.text, check: { ok: true, reasons: [], flags: [] } });
    }
  }
  // candidates: draft picks first, then a seeded order of the rest of the same stratum
  const cands = [];
  let poolSize = 0;
  if (g.perStratum) {
    const pool = await POOLS[g.id]();
    const st = strataOf(pool); poolSize = st.size;
    const draftC = dg.items.filter((i) => i.kind === 'candidate');
    for (let s = 0; s < 4; s++) {
      const inDraft = draftC.filter((c) => c.stratum === STRATA[s]);
      const rest = shuffleWith(rng, st.strata[s].filter((c) => !inDraft.some((d) => d.qid === c.qid)));
      const order = [...inDraft, ...rest];
      let taken = 0;
      for (let i = 0; i < order.length && taken < g.perStratum; i += 10) {
        const chunk = order.slice(i, i + 10);
        await details(chunk.map((c) => c.qid));
        await homonyms(chunk.map((c) => c.text));
        await givenNames(chunk.filter((c) => !/\s/.test(c.text.trim())).map((c) => c.text));
        for (const c of chunk) {
          if (taken >= g.perStratum) break;
          const it = { kind: 'candidate', stratum: STRATA[s], text: c.text, qid: c.qid, sitelinks: c.sitelinks, born: c.born, fromDraft: inDraft.some((d) => d.qid === c.qid) };
          const chk = checkItem(it, g, true);
          if (chk.ok) { cands.push({ ...it, check: chk }); taken++; } else rejected.push({ domain: g.id, kind: 'candidate', stratum: STRATA[s], text: c.text, qid: c.qid, reasons: chk.reasons, fromDraft: it.fromDraft });
        }
      }
    }
    // foil options for the reviewer: low-tertile tokens only, no bank or higher-visibility tokens
    const low = st.sorted.slice(0, Math.floor(st.sorted.length / 3)), high = st.sorted.slice(Math.floor(st.sorted.length / 3));
    const banned = new Set([...bankTokens, ...high.flatMap((c) => key(c.text).split(' '))]);
    const parts = low.map((c) => c.text.split(/\s+/)).filter((p) => p.length === 2 && p.every((w) => /^[A-ZÇĞİÖŞÜ][a-zçğıöşü]+$/.test(w) && !banned.has(key(w))));
    const firsts = [...new Set(parts.map((p) => p[0]))], lasts = [...new Set(parts.map((p) => p[1]))];
    foilOptions[g.id] = { firsts: firsts.slice(0, 60), lasts: lasts.slice(0, 60) };
  }
  // foils: chosen by the reviewer (calibration-review.json), checked mechanically here
  const foilList = (review.foils?.[g.id] || []).map((f) => (typeof f === 'string' ? { text: f } : f));
  const hits = await existsAsLabel(foilList.map((f) => f.text), !g.brand);
  const foils = [];
  for (const f of foilList) {
    const reasons = [];
    if (hits.get(f.text)?.length) reasons.push(`Wikidata’da bu adla kayıt var: ${hits.get(f.text).slice(0, 2).map((h) => `${h.qid} ${h.desc || ''}`).join('; ')}`);
    if (bankKeys.has(key(f.text))) reasons.push('bankada cevap');
    for (const w of key(f.text).split(' ')) {
      if (!g.brand && w.length > 2 && bankTokens.has(w) && !(review.foilTitles || []).map(key).includes(w)) reasons.push(`banka cevabında geçen kelime: ${w}`);
      if (usedTokens.has(w) && w.length > 2 && !(review.foilTitles || []).map(key).includes(w)) reasons.push(`başka bir uydurma adla ortak kelime: ${w}`);
    }
    if (reasons.length) { rejected.push({ domain: g.id, kind: 'foil', text: f.text, reasons }); continue; }
    if (foils.length < g.foils) { foils.push({ kind: 'foil', text: f.text, note: f.note || null, check: { ok: true, reasons: [], flags: ['yayından önce bir kişi web’de ve (markalar için) TÜRKPATENT’te arayacak'] } }); for (const w of key(f.text).split(' ')) usedTokens.add(w); }
  }
  if (foils.length < g.foils) log(`!! ${g.id}: only ${foils.length}/${g.foils} foils pass the checks`);
  domains.push({ ...g, poolSize, existing: keptExisting, candidates: cands, foils });
  log(`${g.id}: ${keptExisting.length} existing, ${cands.length} candidates (pool ${poolSize}), ${foils.length} foils; rejected so far ${rejected.filter((r) => r.domain === g.id).length}`);
}

// ------------------------------------------------------------------ verification keys
const actorQids = domains.filter((d) => d.verify === 'work').flatMap((d) => [...d.existing, ...d.candidates].map((i) => i.qid)).filter(Boolean);
await works(actorQids);
const eraBand = (y) => (y < 1970 ? 0 : y < 1990 ? 1 : y < 2010 ? 2 : 3);
function verificationFor(it, dom, rng) {
  const rk = rev('keys', it);
  const base = VERIFY_OPTIONS[dom.verify];
  if (!dom.verify || it.kind === 'foil') return dom.verify && it.kind === 'foil' ? { type: dom.verify, question: base.question, options: null, correct: [], note: 'uydurma ad: soru gösterilmez (bilmediği bir adı “biliyorum” diyen zaten aşırı beyan sayılır)' } : null;
  if (dom.verify === 'era' && rk?.era) return { type: 'era', question: base.question, options: [...base.options, NOT_SURE], correct: [].concat(rk.era), source: `elle${rk.note ? ': ' + rk.note : ''}` };
  if (dom.verify === 'era') {
    const y = (it.qid && (feats.features[it.qid]?.ntStart ?? DET.get(it.qid)?.ntStart)) ?? null;
    if (y == null) return { type: 'era', missing: 'millî takım başlangıç yılı yok' };
    const b = eraBand(y), near = [1970, 1990, 2010].some((x) => Math.abs(y - x) <= 2);
    const ok = new Set([b]); if (near) { if (b > 0 && Math.abs(y - [1970, 1990, 2010][b - 1]) <= 2) ok.add(b - 1); if (b < 3 && Math.abs(y - [1970, 1990, 2010][b]) <= 2) ok.add(b + 1); }
    return { type: 'era', question: base.question, options: [...base.options, NOT_SURE], correct: [...ok].map((i) => base.options[i]), source: `ilk millî maç yılı ${y}` };
  }
  if (dom.verify === 'genre') {
    let g = it.kind === 'candidate' ? POPRAP(it.qid ? DET.get(it.qid) : null, rk) : (rk?.genre ? [].concat(rk.genre) : null);
    if (!g && it.questionId === 'muz-pop') g = ['Pop'];
    if (!g && it.questionId === 'muz-rap') g = ['Rap / hip hop'];
    if (!g) return { type: 'genre', missing: 'tür anahtarı yok (elle girilecek)' };
    return { type: 'genre', question: base.question, options: [...base.options, NOT_SURE], correct: g, source: rk?.genre ? 'elle' : it.kind === 'candidate' ? 'Wikidata tür/açıklama' : `banka sorusu ${it.questionId}` };
  }
  if (dom.verify === 'role') {
    if (!rk?.role) return { type: 'role', missing: 'rol anahtarı yok (elle girilecek)' };
    return { type: 'role', question: base.question, options: [...base.options, NOT_SURE], correct: [].concat(rk.role), source: 'elle' };
  }
  if (dom.verify === 'category') {
    if (!rk?.category) return { type: 'category', missing: 'kategori anahtarı yok (elle girilecek)' };
    return { type: 'category', question: base.question, options: [...base.options, NOT_SURE], correct: [].concat(rk.category), source: 'elle' };
  }
  if (dom.verify === 'work') {
    const own = (WORKS.get(it.qid) || []).sort((a, b) => b.sitelinks - a.sitelinks);
    const pick = rk?.work ? own.find((w) => w.label === rk.work) || { label: rk.work } : own[0];
    if (!pick) return { type: 'work', missing: 'Wikidata’da oynadığı yapım kaydı yok' };
    const ownSet = new Set(own.map((w) => w.label));
    const others = [...dom.existing, ...dom.candidates].filter((o) => o.qid && o.qid !== it.qid)
      .map((o) => (WORKS.get(o.qid) || []).sort((a, b) => b.sitelinks - a.sitelinks)[0]).filter((w) => w && !ownSet.has(w.label));
    const distract = shuffleWith(rng, [...new Map(others.map((w) => [w.label, w])).values()]).slice(0, 3).map((w) => w.label);
    if (distract.length < 3) return { type: 'work', missing: 'yeterli çeldirici yok' };
    return { type: 'work', question: base.question, options: [...shuffleWith(rng, [pick.label, ...distract]), NOT_SURE], correct: [pick.label], source: rk?.work ? 'elle' : 'Wikidata P161 (en çok sitelink)' };
  }
  return null;
}

// ------------------------------------------------------------------ ids, sub-blocks, forms
const allItems = [];
const designDomains = [];
for (const d of domains) {
  const rng = seededRng(`${d.id}:blocks:${BASE_SEED}`);
  const relabel = (it) => rev('relabel', it)?.label || it.text;
  let n = { E: 0, C: 0, F: 0 };
  const mk = (it, kind) => {
    const k = kind[0].toUpperCase();
    n[k]++;
    const o = { id: `${d.code}-${k}${String(n[k]).padStart(2, '0')}`, domain: d.id, kind, display: relabel(it), text: it.text, qid: it.qid || null,
      questionId: it.questionId || null, tier: it.tier || null, tierName: it.tier ? TN[it.tier] : null, pop: it.pop ?? null, stratum: it.stratum || null,
      sitelinks: it.sitelinks ?? null, rankYouth: it.rankYouth ?? null, rankGeneral: it.rankGeneral ?? null, replaces: it.replaces || null,
      relabelReason: rev('relabel', it)?.reason || null, check: it.check, note: it.note || null };
    o.verification = verificationFor({ ...it, kind }, d, rng);
    allItems.push(o);
    return o;
  };
  const ex = d.existing.map((e) => mk(e, 'existing'));
  const ca = d.candidates.map((c) => mk(c, 'candidate'));
  const fo = d.foils.map((f) => mk(f, 'foil'));
  const anchors = ex.filter((e) => e.text === d.anchor);
  anchors.forEach((a) => { a.anchor = true; });
  if (d.anchor && !anchors.length) log(`!! ${d.id}: anchor ${d.anchor} not among existing picks`);
  const rot = [...fo, ...ex.filter((e) => !e.anchor).sort((a, b) => a.tier - b.tier || shuffleWith(rng, [-1, 1])[0]), ...ca.sort((a, b) => STRATA.indexOf(a.stratum) - STRATA.indexOf(b.stratum))];
  const blocks = dealSubBlocks(rot, B, Math.floor(rng() * B));
  blocks.forEach((blk, bi) => blk.forEach((it) => { it.subBlock = bi + 1; }));
  designDomains.push({ id: d.id, code: d.code, header: d.header, anchors, blocks, recall: d.recall, verify: d.verify, poolSize: d.poolSize });
}
const forms = buildForms(designDomains, B, K);
const ex = exposure(forms);
for (const it of allItems) it.exposure = ex.get(it.id) ?? 0;

// ------------------------------------------------------------------ attention checks and recall prompts
const attention = [
  { id: 'ATT-1', text: 'Bu satırda lütfen “Hiç duymadım” seçeneğini işaretleyin.', correct: 'Hiç duymadım', placement: 'ikinci alan bloğunun ortası' },
  { id: 'ATT-2', text: 'Bu satırda lütfen “Adını duydum ama kim olduğunu bilmiyorum” seçeneğini işaretleyin.', correct: 'Adını duydum', placement: 'son alan bloğunun ortası' },
];
const recallPrompts = domains.flatMap((d) => d.recall.map((r) => (typeof r === 'string' ? { domain: d.id, questionId: r, prompt: qById.get(r).prompt, newPrompt: false } : { domain: d.id, questionId: null, prompt: r.prompt, newPrompt: true })));

// ------------------------------------------------------------------ time model per form
const formStats = forms.map((f) => {
  const rot = f.domains.reduce((s, d) => s + d.items.filter((i) => !i.anchor).length, 0);
  const anchors = f.domains.reduce((s, d) => s + d.items.filter((i) => i.anchor).length, 0);
  const foils = f.domains.reduce((s, d) => s + d.items.filter((i) => i.kind === 'foil').length, 0);
  const recogItems = rot + anchors + ATTENTION_CHECKS;
  const verifs = Math.min(VERIFY_CAP, Math.round(VERIFY_SHARE * (KNOWN_SHARE * (rot - foils) + 0.95 * anchors)));
  const t = Object.fromEntries(Object.entries(TIME).map(([k, a]) => [k, +minutes({ ...a, recallPrompts: recallPrompts.length, domainIntros: designDomains.length, recognitionItems: recogItems, verifications: verifs }).toFixed(1)]));
  return { form: f.form, recognitionItems: recogItems, foils, anchors, verifications: verifs, minutes: t, perDomain: Object.fromEntries(f.domains.map((d) => [d.id, d.items.length])) };
});

// ------------------------------------------------------------------ precision per name
function precisionFor(share, scen) {
  const n = SCENARIOS[scen];
  const core = n['18-20'] + n['21-24'];
  const views = { core: Math.round(core * share), '18-20': Math.round(n['18-20'] * share), '21-24': Math.round(n['21-24'] * share), '25-34': Math.round(n['25-34'] * share) };
  const hw = (p, v) => { const ne = v / DEFF; const [l, h] = wilson(p, ne); return +(50 * (h - l)).toFixed(1); };
  const row = { share, views };
  for (const p of [0.5, 0.2, 0.05]) row[`ci${Math.round(p * 100)}`] = { core: hw(p, views.core), '18-20': hw(p, views['18-20']), '25-34': hw(p, views['25-34']) };
  // corrected recognition (H - FA)/(1 - FA): the interval widens by 1/(1 - FA)
  row.ci50corrected = +(row.ci50.core / (1 - FA)).toFixed(1);
  // smallest true recognition above the foil floor that one name can show (80% power, 5% two-sided)
  const foilViews = views.core * 5; // five foils per domain, same exposure
  row.floorMDE = +(100 * 2.8 * Math.sqrt((FA * (1 - FA)) / (views.core / DEFF) + (FA * (1 - FA)) / (foilViews / DEFF))).toFixed(1);
  // age contrast for one name, core vs 25-34
  row.ageMDE = +(100 * 2.8 * Math.sqrt(0.25 / (views.core / DEFF) + 0.25 / (views['25-34'] / DEFF))).toFixed(1);
  return row;
}
const precision = {};
for (const scen of Object.keys(SCENARIOS)) precision[scen] = { rotated: precisionFor(K / B, scen), anchor: precisionFor(1, scen) };
// recall: every participant sees every prompt
const recallCI = Object.fromEntries(Object.entries(SCENARIOS).map(([s, n]) => {
  const core = (n['18-20'] + n['21-24']) / DEFF;
  return [s, Object.fromEntries([0.3, 0.1, 0.05, 0.02, 0.005].map((p) => { const [l, h] = wilson(p, core); return [`p${p * 100}`, [+(100 * l).toFixed(2), +(100 * h).toFixed(2)]]; }))];
}));

// ------------------------------------------------------------------ output
const files = ['pilot/tools/recognition-sim.mjs', 'pilot/out/recognition-sim.json', 'pilot/out/recognition-features.json', 'pilot/tools/field-design.mjs', 'pilot/tools/lib/field-forms.mjs', 'pilot/review/calibration-review.json'];
const spec = {
  generatedAt: new Date().toISOString(), seed: BASE_SEED,
  design: { subBlocksPerDomain: B, subBlocksPerForm: K, forms: forms.length, rotatedExposure: K / B, attentionChecks: ATTENTION_CHECKS, verifyShare: VERIFY_SHARE, verifyCap: VERIFY_CAP },
  assumptions: { deff: DEFF, falseAlarm: FA, knownShare: KNOWN_SHARE, time: TIME, scenarios: SCENARIOS },
  responseOptions: ['Kim olduğunu biliyorum', 'Adını duydum ama kim olduğunu bilmiyorum', 'Hiç duymadım'],
  recallPrompts,
  domains: designDomains.map((d) => ({ id: d.id, code: d.code, header: d.header, poolSize: d.poolSize, verify: d.verify, anchors: d.anchors.map((a) => a.id), subBlocks: d.blocks.map((b) => b.map((i) => i.id)) })),
  forms: forms.map((f) => ({ form: f.form, domains: f.domains.map((d) => ({ id: d.id, subBlocks: d.subBlocks, items: d.items.map((i) => i.id) })) })),
  formStats, attention, items: allItems, rejected, precision, recallCI,
};
spec.preregistration = {
  note: 'Tahminler ve madde listesi sahadan önce donduruldu. Saha sonrası her değişiklik sapma olarak raporlanır.',
  hashes: Object.fromEntries(files.map((f) => [f, sha(readFileSync(path.join(ROOT, f)))])),
  itemsSha256: sha(JSON.stringify(allItems.map((i) => [i.id, i.display, i.qid, i.subBlock, i.verification?.correct || null]))),
};
writeFileSync(path.join(PILOT, 'out', 'field-spec.json'), JSON.stringify(spec, null, 1) + '\n');

// review markdown
const md = [];
const T = (h, rows) => { md.push('| ' + h.join(' | ') + ' |', '| ' + h.map(() => '---').join(' | ') + ' |'); for (const r of rows) md.push('| ' + r.map((x) => (x == null || x === '' ? '—' : String(x).replace(/\|/g, '/'))).join(' | ') + ' |'); md.push(''); };
const KIND = { existing: 'mevcut', candidate: 'aday', foil: 'uydurma' };
md.push('# Saha madde seti: ad ad inceleme', '',
  `Üretildi: ${spec.generatedAt.slice(0, 10)} — \`node pilot/tools/field-design.mjs\` (tohum ${BASE_SEED}). Elle kararlar: \`pilot/review/calibration-review.json\`.`, '',
  '**Salt okuma. Adaylar ve uydurma adlar anket uyaranıdır, bankaya eklenmez.**', '',
  'Durum sütunu: **hazır** = otomatik kurallar ve elle inceleme geçti; **işaretli** = sahaya çıkmadan önce bir kişinin yapacağı belirli bir kontrol var (sütunda yazılı). Reddedilen adlar en sonda, gerekçeleriyle.', '');
T(['Alan', 'Mevcut', 'Aday (havuz)', 'Uydurma', 'Çapa (herkese)', 'Döner madde', 'İşaretli'], designDomains.map((d) => {
  const its = allItems.filter((i) => i.domain === d.id);
  return [d.header, its.filter((i) => i.kind === 'existing').length, `${its.filter((i) => i.kind === 'candidate').length} (${d.poolSize || '—'})`, its.filter((i) => i.kind === 'foil').length, d.anchors.map((a) => a.display).join(', ') || '—', its.filter((i) => !i.anchor).length, its.filter((i) => i.check?.flags?.length).length];
}));
for (const d of designDomains) {
  md.push(`## ${d.header} (\`${d.id}\`)`, '');
  T(['Kimlik', 'Tür', 'Gösterilen ad', 'Soru / kademe / katman', 'Alt blok', 'Doğrulama anahtarı', 'Durum'], allItems.filter((i) => i.domain === d.id).map((i) => [
    i.id, KIND[i.kind] + (i.anchor ? ' (çapa)' : ''), i.display + (i.display !== i.text ? ` (kaynak: ${i.text})` : '') + (i.replaces ? ` (yerine: ${i.replaces})` : ''),
    i.kind === 'existing' ? `${i.questionId} / ${i.tierName} %${i.pop}` : i.kind === 'candidate' ? `${i.stratum} (${i.sitelinks} sitelink)` : '—',
    i.anchor ? 'hepsi' : i.subBlock,
    i.verification ? (i.verification.missing ? `yok: ${i.verification.missing}` : i.verification.correct?.length ? i.verification.correct.join(' / ') : '—') : '—',
    (i.check?.flags?.length ? `işaretli: ${i.check.flags.join(' · ')}` : 'hazır') + (i.check?.notes?.length ? ` (not: ${i.check.notes.join(' · ')})` : '') + (i.relabelReason ? ` (ad düzeltmesi: ${i.relabelReason})` : '')]));
}
md.push('## Reddedilen ve değiştirilen adlar', '');
T(['Alan', 'Tür', 'Ad', 'Taslakta mıydı', 'Gerekçe'], rejected.map((r) => [r.domain, KIND[r.kind] + (r.stratum ? ` (${r.stratum})` : ''), r.text, r.kind === 'candidate' ? (r.fromDraft ? 'evet' : 'hayır (yedek çekilişte elendi)') : r.kind === 'foil' ? 'öneri' : 'evet', r.reasons.join(' · ')]));
md.push('## Uydurma ad önerileri için sözcük havuzu', '', 'Yalnız düşük görünürlüklü adların sözcükleri; bankada ya da daha görünür adlarda geçen sözcükler çıkarıldı. Seçim elle yapılır ve `calibration-review.json` içine yazılır.', '');
for (const [g, o] of Object.entries(foilOptions)) md.push(`- **${g}** ilk adlar: ${o.firsts.join(', ')}`, `  - soyadlar: ${o.lasts.join(', ')}`);
md.push('');
writeFileSync(path.join(PILOT, 'out', 'field-items-review.md'), md.join('\n'));

// design tables markdown
const m2 = [];
const T2 = (h, rows) => { m2.push('| ' + h.join(' | ') + ' |', '| ' + h.map(() => '---').join(' | ') + ' |'); for (const r of rows) m2.push('| ' + r.join(' | ') + ' |'); m2.push(''); };
m2.push('# Saha tasarımı: dağıtım, süre ve kesinlik tabloları', '', `Üretildi: ${spec.generatedAt.slice(0, 10)} — \`node pilot/tools/field-design.mjs\`. Varsayımlar (soft launch’ta ölçülecek): tasarım etkisi ${DEFF}, uydurma adlarda yanlış alarm %${FA * 100}, döner adların %${KNOWN_SHARE * 100}’ine “biliyorum”.`, '');
m2.push('## Alan başına alt bloklar', '');
T2(['Alan', 'Çapa', ...Array.from({ length: B }, (_, i) => `Alt blok ${i + 1}`)], designDomains.map((d) => [d.id, d.anchors.length, ...d.blocks.map((b) => `${b.length} (${b.filter((i) => i.kind === 'foil').length} uyd.)`)]));
m2.push('## Formlar (her form bir katılımcı grubunun gördüğü set)', '');
T2(['Form', ...designDomains.map((d) => d.code), 'Tanıma maddesi', 'Uydurma', 'Doğrulama', 'Süre dk (alt / merkez / üst)'], formStats.map((f) => [f.form, ...designDomains.map((d) => `${f.perDomain[d.id]} [${forms[f.form - 1].domains.find((x) => x.id === d.id).subBlocks.join(',')}]`), f.recognitionItems, f.foils, f.verifications, `${f.minutes.alt} / ${f.minutes.merkez} / ${f.minutes.ust}`]));
m2.push('## Ad başına kesinlik (adı gerçekten gören katılımcı sayısına göre)', '', 'Yarı genişlik, %95 Wilson aralığı, ± yüzde puan; tasarım etkisi dahil.', '');
T2(['Senaryo', 'Madde türü', 'Gören (18–24 / 18–20 / 21–24 / 25–34)', 'p=%50 (18–24 / 18–20 / 25–34)', 'p=%20', 'p=%5', 'p=%50, düzeltilmiş', 'Uydurma tabanından ayrılan en küçük tanıma', 'Tek ad yaş farkı (18–24 vs 25–34)'],
  Object.entries(precision).flatMap(([s, r]) => Object.entries(r).map(([kind, x]) => [s, kind === 'rotated' ? 'döner (%40)' : 'çapa (%100)', `${x.views.core} / ${x.views['18-20']} / ${x.views['21-24']} / ${x.views['25-34']}`,
    `${x.ci50.core} / ${x.ci50['18-20']} / ${x.ci50['25-34']}`, `${x.ci20.core} / ${x.ci20['18-20']} / ${x.ci20['25-34']}`, `${x.ci5.core} / ${x.ci5['18-20']} / ${x.ci5['25-34']}`, x.ci50corrected, `+${x.floorMDE}`, x.ageMDE])));
m2.push('## Serbest hatırlama ilk cevap payı (herkes her soruyu görür; %95 Wilson aralığı, %)', '');
T2(['Senaryo', 'pay %30', '%10', '%5', '%2', '%0,5'], Object.entries(recallCI).map(([s, r]) => [s, ...Object.values(r).map(([l, h]) => `${l}–${h}`)]));
m2.push('## Ön kayıt', '');
T2(['Dosya', 'SHA-256'], Object.entries(spec.preregistration.hashes).map(([f, h]) => [f, `\`${h.slice(0, 16)}…\``]));
m2.push(`Madde listesi özeti: \`${spec.preregistration.itemsSha256.slice(0, 16)}…\``, '');
writeFileSync(path.join(PILOT, 'out', 'field-design-tables.md'), m2.join('\n'));
const flagged = allItems.filter((i) => i.check?.flags?.length).length, missingKeys = allItems.filter((i) => i.verification?.missing).length;
log(`wrote field-spec.json, field-items-review.md, field-design-tables.md: ${allItems.length} items, ${forms.length} forms, ${rejected.length} rejected, ${flagged} flagged, ${missingKeys} without a verification key`);
