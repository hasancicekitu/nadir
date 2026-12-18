#!/usr/bin/env node
// Recognition / media-visibility probe. READ-ONLY research tool.
//
// For a set of person, group and brand questions it links existing bank answers (and,
// for spor-futbolcu, the pilot's unreviewed candidates) to Wikidata items and collects
// measurable visibility inputs:
//   Wikidata:   sitelinks, birth/death, work period, national-team span and caps,
//               last dated work (films as cast member, releases as performer),
//               social-media account IDs and the latest follower snapshots (P8687)
//   trwiki API: article size and the number of non-bot edits in the last 12 months
// No page views: wikimedia.org stays blocked at the HTTP layer. Nothing is written to
// the bank. Output: pilot/out/recognition-features.json (+ the shared HTTP cache).
//
// Usage: NODE_USE_ENV_PROXY=1 node pilot/tools/recognition-probe.mjs [--offline] [--trwiki [--no-edits]]

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBank } from '../../tools/check-bank.mjs';
import { createClient } from './lib/http.mjs';
import { sparql } from './lib/wikidata.mjs';

const PILOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const offline = process.argv.includes('--offline');
const client = createClient({
  cacheDir: path.join(PILOT, 'cache'), offline,
  minIntervalMs: { 'query.wikidata.org': 1500, 'tr.wikipedia.org': 2500 }, blockedHosts: ['wikimedia.org'],
});
const log = (s) => process.stderr.write(s + '\n');
const NOW = '2026-12-18T00:00:00Z';     // fixed so the cache keys (and results) are reproducible
const YEAR_AGO = '2025-12-18T00:00:00Z';
const TUR_TEAM = 'Q483856';             // Türkiye millî futbol takımı (senior men's A team)

// Which bank questions, which kind of entity, and how a label match is disambiguated.
const HUMAN = '?item wdt:P31 wd:Q5 .';
const occ = (...q) => `${HUMAN} ?item wdt:P106 ?o . VALUES ?o { ${q.map((x) => 'wd:' + x).join(' ')} }`;
const MUSIC_OCC = ['Q177220', 'Q639669', 'Q2252262', 'Q488205', 'Q36834', 'Q753110', 'Q855091', 'Q386854', 'Q1259917'];
export const TARGETS = {
  'spor-futbolcu':      { type: 'footballer', link: 'pilot' },
  'spor-voleybol':      { type: 'athlete', link: occ('Q15117302') },
  'spor-hoca':          { type: 'coach', link: occ('Q628099', 'Q937857') },
  'sin-yesilcam':       { type: 'classic-actor', link: occ('Q33999', 'Q10800557', 'Q10798782', 'Q2259451') },
  'sin-oyuncu':         { type: 'current-actor', link: occ('Q33999', 'Q10800557', 'Q10798782', 'Q2259451') },
  'sin-komedyen':       { type: 'comedian', link: occ('Q245068', 'Q18545066', 'Q33999', 'Q10800557', 'Q10798782', 'Q2405480') },
  'muz-pop':            { type: 'musician', link: occ(...MUSIC_OCC) },
  'muz-rap':            { type: 'musician', link: occ(...MUSIC_OCC) },
  'muz-rock':           { type: 'musician', link: `{ ${occ(...MUSIC_OCC)} } UNION { ?item wdt:P31/wdt:P279? wd:Q215380 . }` },
  'tarih-osmanli-kisi': { type: 'historical', link: 'pilot' },
  'tarih-kurtulus':     { type: 'historical', link: `${HUMAN} ?item wdt:P569 ?b . FILTER(YEAR(?b) < 1905)` },
  'tarih-kadin':        { type: 'historical', link: HUMAN },
  'gun-gida':           { type: 'brand', link: 'FILTER NOT EXISTS { ?item wdt:P31 wd:Q5 } ?item wdt:P17 wd:Q43 .' },
  'gun-giyim':          { type: 'brand', link: 'FILTER NOT EXISTS { ?item wdt:P31 wd:Q5 } ?item wdt:P17 wd:Q43 .' },
  'gun-market':         { type: 'brand', link: 'FILTER NOT EXISTS { ?item wdt:P31 wd:Q5 } ?item wdt:P17 wd:Q43 .' },
};

const esc = (s) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

// ------------------------------------------------------------------ linking
async function linkByLabel(q, filter) {
  const spell = new Map(); // spelling -> answer index
  q.answers.forEach((a, i) => { for (const s of [a.text, ...(a.aliases || [])]) if (!spell.has(s)) spell.set(s, i); });
  const hits = new Map(); // answer index -> Map(qid -> sitelinks)
  for (const part of chunks([...spell.keys()], 80)) {
    const rows = await sparql(client, `SELECT DISTINCT ?name ?item ?sl WHERE {
  VALUES ?name { ${part.map((s) => `"${esc(s)}"@tr`).join(' ')} }
  ?item rdfs:label|skos:altLabel ?name .
  ${filter}
  ?item wikibase:sitelinks ?sl .
}`);
    for (const r of rows) {
      const i = spell.get(r.name);
      if (!hits.has(i)) hits.set(i, new Map());
      hits.get(i).set(r.item, r.sl);
    }
  }
  return q.answers.map((a, i) => {
    const m = hits.get(i);
    if (!m) return { index: i, text: a.text, qid: null, matches: 0 };
    const best = [...m.entries()].sort((x, y) => y[1] - x[1])[0][0];
    return { index: i, text: a.text, qid: best, matches: m.size };
  });
}
function linkFromPilot(q) {
  const j = JSON.parse(readFileSync(path.join(PILOT, 'out', `${q.id}.candidates.json`), 'utf8'));
  const byIndex = new Map(j.links.map((l) => [l.answerIndex, l.qid]));
  return q.answers.map((a, i) => ({ index: i, text: a.text, qid: byIndex.get(i) || null, matches: byIndex.has(i) ? 1 : 0 }));
}

// ------------------------------------------------------------------ features
async function wdFeatures(qids) {
  const out = new Map();
  for (const part of chunks(qids, 120)) {
    const V = part.map((x) => 'wd:' + x).join(' ');
    const base = await sparql(client, `SELECT ?item (MAX(?s) AS ?sitelinks) (MIN(YEAR(?b)) AS ?born) (MIN(YEAR(?d)) AS ?died)
  (MIN(YEAR(?ws)) AS ?workStart) (MAX(YEAR(?we)) AS ?workEnd) (MIN(YEAR(?inc)) AS ?founded)
  (SAMPLE(?ig) AS ?instagram) (SAMPLE(?x) AS ?twitter) (SAMPLE(?tt) AS ?tiktok) (SAMPLE(?yt) AS ?youtube) (SAMPLE(?sp) AS ?spotify)
  (SAMPLE(?trt) AS ?trTitle) WHERE {
  VALUES ?item { ${V} }
  ?item wikibase:sitelinks ?s .
  OPTIONAL { ?item wdt:P569 ?b } OPTIONAL { ?item wdt:P570 ?d }
  OPTIONAL { ?item wdt:P2031 ?ws } OPTIONAL { ?item wdt:P2032 ?we } OPTIONAL { ?item wdt:P571 ?inc }
  OPTIONAL { ?item wdt:P2003 ?ig } OPTIONAL { ?item wdt:P2002 ?x } OPTIONAL { ?item wdt:P7085 ?tt }
  OPTIONAL { ?item wdt:P2397 ?yt } OPTIONAL { ?item wdt:P1902 ?sp }
  OPTIONAL { ?a schema:about ?item ; schema:isPartOf <https://tr.wikipedia.org/> ; schema:name ?trt }
} GROUP BY ?item`);
    for (const r of base) out.set(r.item, { ...r, followers: {} });
    // latest follower snapshot per platform (P8687 with point in time)
    const fol = await sparql(client, `SELECT ?item ?n ?t ?pf WHERE {
  VALUES ?item { ${V} }
  ?item p:P8687 ?st . ?st ps:P8687 ?n .
  OPTIONAL { ?st pq:P585 ?t }
  OPTIONAL { VALUES (?pq ?pf) { (pq:P2003 "instagram") (pq:P6552 "x") (pq:P2002 "x") (pq:P2397 "youtube") (pq:P7085 "tiktok") (pq:P11892 "threads") (pq:P2013 "facebook") } ?st ?pq ?any }
}`);
    for (const r of fol) {
      const o = out.get(r.item); if (!o) continue;
      const pf = r.pf || 'unknown';
      const cur = o.followers[pf];
      if (!cur || (r.t || '') > (cur.at || '')) o.followers[pf] = { n: r.n, at: r.t ? r.t.slice(0, 10) : null };
    }
    // national team (Türkiye senior men) span and caps
    const nt = await sparql(client, `SELECT ?item (MIN(YEAR(?s)) AS ?ntStart) (MAX(YEAR(?e)) AS ?ntEnd) (MAX(?c) AS ?caps) (MAX(?g) AS ?goals) (COUNT(?open) AS ?ntOpen) WHERE {
  VALUES ?item { ${V} }
  ?item p:P54 ?st . ?st ps:P54 wd:${TUR_TEAM} .
  OPTIONAL { ?st pq:P580 ?s } OPTIONAL { ?st pq:P582 ?e } OPTIONAL { ?st pq:P1350 ?c } OPTIONAL { ?st pq:P1351 ?g }
  OPTIONAL { FILTER NOT EXISTS { ?st pq:P582 ?e2 } BIND(1 AS ?open) }
} GROUP BY ?item`);
    for (const r of nt) Object.assign(out.get(r.item) || {}, { ntStart: r.ntStart, ntEnd: r.ntEnd, caps: r.caps, goals: r.goals, ntOpen: r.ntOpen });
    // any sports team: last start/end year, and whether a spell is still open
    const teams = await sparql(client, `SELECT ?item (MAX(YEAR(?s)) AS ?lastTeamStart) (MAX(YEAR(?e)) AS ?lastTeamEnd) (COUNT(?open) AS ?openSpells) WHERE {
  VALUES ?item { ${V} }
  ?item p:P54 ?st . OPTIONAL { ?st pq:P580 ?s } OPTIONAL { ?st pq:P582 ?e }
  OPTIONAL { ?st pq:P580 ?s2 . FILTER NOT EXISTS { ?st pq:P582 ?e2 } BIND(1 AS ?open) }
} GROUP BY ?item`);
    for (const r of teams) Object.assign(out.get(r.item) || {}, { lastTeamStart: r.lastTeamStart, lastTeamEnd: r.lastTeamEnd, openSpells: r.openSpells });
    // coaching spells (head coach of a team): a retired player can stay highly visible as a coach
    const coach = await sparql(client, `SELECT ?item (MAX(YEAR(?s)) AS ?lastCoachStart) (MAX(YEAR(?e)) AS ?lastCoachEnd) (COUNT(?open) AS ?openCoach) WHERE {
  VALUES ?item { ${V} }
  ?item p:P6087 ?st . OPTIONAL { ?st pq:P580 ?s } OPTIONAL { ?st pq:P582 ?e }
  OPTIONAL { ?st pq:P580 ?s2 . FILTER NOT EXISTS { ?st pq:P582 ?e2 } BIND(1 AS ?open) }
} GROUP BY ?item`);
    for (const r of coach) Object.assign(out.get(r.item) || {}, { lastCoachStart: r.lastCoachStart, lastCoachEnd: r.lastCoachEnd, openCoach: r.openCoach });
    // dated works: films/series as cast member, releases as performer
    const works = await sparql(client, `SELECT ?item (COUNT(DISTINCT ?w) AS ?works) (MIN(YEAR(?d)) AS ?firstWork) (MAX(YEAR(?d)) AS ?lastWork) WHERE {
  VALUES ?item { ${V} }
  { ?w wdt:P161 ?item } UNION { ?w wdt:P175 ?item }
  ?w wdt:P577 ?d .
} GROUP BY ?item`);
    for (const r of works) Object.assign(out.get(r.item) || {}, { works: r.works, firstWork: r.firstWork, lastWork: r.lastWork });
    log(`  wikidata features ${out.size}/${qids.length}`);
  }
  return out;
}

const trApi = (p) => 'https://tr.wikipedia.org/w/api.php?' + new URLSearchParams({ format: 'json', formatversion: '2', action: 'query', ...p }).toString();
/** Article sizes, 50 titles per request. */
async function trLengths(titles) {
  const out = new Map();
  for (const part of chunks(titles, 50)) {
    const j = JSON.parse((await client.get(trApi({ prop: 'info', titles: part.join('|') }))).text);
    const norm = new Map((j.query?.normalized || []).map((n) => [n.to, n.from]));
    for (const pg of j.query?.pages || []) if (!pg.missing) out.set(norm.get(pg.title) || pg.title, pg.length);
  }
  return out;
}
/** Non-bot edits in the last 12 months (one request per article; MediaWiki allows no batching here). */
async function trEdits(title) {
  const j = JSON.parse((await client.get(trApi({ titles: title, prop: 'revisions', rvprop: 'timestamp|user', rvlimit: '500', rvstart: NOW, rvend: YEAR_AGO }))).text);
  const revs = (j.query?.pages?.[0]?.revisions || []).filter((r) => !/bot\b|bot$/i.test(r.user || ''));
  return { trEdits12m: revs.length, trEditors12m: new Set(revs.map((r) => r.user)).size };
}

// ------------------------------------------------------------------ main
const bank = await loadBank();
const qById = new Map(bank.questions.map((q) => [q.id, q]));
const result = { probedAt: new Date().toISOString(), window: { from: YEAR_AGO, to: NOW }, questions: {}, candidates: {} };
const allQids = new Set();
for (const [id, t] of Object.entries(TARGETS)) {
  const q = qById.get(id);
  const links = t.link === 'pilot' ? linkFromPilot(q) : await linkByLabel(q, t.link);
  result.questions[id] = { type: t.type, answers: links.map((l) => ({ ...l, pop: q.answers[l.index].pop })) };
  for (const l of links) if (l.qid) allQids.add(l.qid);
  log(`${id}: linked ${links.filter((l) => l.qid).length}/${links.length}`);
}
// spor-futbolcu candidates (unreviewed pilot pool, high/medium validity band)
const fc = JSON.parse(readFileSync(path.join(PILOT, 'out', 'spor-futbolcu.candidates.json'), 'utf8'));
const cands = fc.records.filter((r) => r.origin === 'discovered' && ['high', 'medium'].includes(r.validity?.band) && r.wikidata?.qid);
result.candidates['spor-futbolcu'] = cands.map((r) => ({ text: r.text, qid: r.wikidata.qid, band: r.validity.band }));
for (const c of cands) allQids.add(c.wikidata.qid);

const feats = await wdFeatures([...allQids]);
// trwiki only for bank answers; candidates are compared on Wikidata inputs only.
const bankQids = new Set(Object.values(result.questions).flatMap((x) => x.answers.map((a) => a.qid).filter(Boolean)));
// Off by default: in December 2026 tr.wikipedia.org answered this generic User-Agent
// with HTTP 429 on every request. Enable with --trwiki once NADIR_PILOT_UA is set by you.
const useTrwiki = process.argv.includes('--trwiki');
result.trwiki = useTrwiki ? 'on' : 'off (HTTP 429 for the generic User-Agent; see pilot/README.md)';
const titled = useTrwiki ? [...bankQids].map((q) => feats.get(q)).filter((f) => f?.trTitle) : [];
if (useTrwiki) {
  const lengths = await trLengths(titled.map((f) => f.trTitle));
  for (const f of titled) f.trLength = lengths.get(f.trTitle) ?? null;
  log(`  trwiki sizes ${lengths.size}/${titled.length}`);
}
if (useTrwiki && !process.argv.includes('--no-edits')) {
  let k = 0;
  for (const f of titled) {
    Object.assign(f, await trEdits(f.trTitle));
    if (++k % 50 === 0) log(`  trwiki edits ${k}/${titled.length}`);
  }
}
result.features = Object.fromEntries(feats);
result.stats = client.stats;
writeFileSync(path.join(PILOT, 'out', 'recognition-features.json'), JSON.stringify(result, null, 1) + '\n');
log(`done: ${feats.size} items, network ${client.stats.network}, cached ${client.stats.cached} → pilot/out/recognition-features.json`);
