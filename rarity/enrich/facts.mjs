// Wikidata facts and category-specific signals for every linked bank entity and every
// pipeline candidate. Each value is a raw, dated fact; nothing is scored here. A fact that
// Wikidata does not hold is simply absent (never 0).
import path from 'node:path';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ROOT, loadModel } from '../core/engine.mjs';
import { sparql, chunk } from './http.mjs';
import { specFor, TURKEY_NT } from './link-spec.mjs';

const NATIONAL_TEAM = 'Q6979593'; // national association football team (label checked)
const LINKED = new Set(['linked', 'prominent', 'ambiguous', 'untyped']);
const yr = (v) => (v == null ? null : Number(String(v).match(/^-?\d+/)?.[0] ?? NaN) || null);

// entity -> set of profiles it is assessed under (decides which category queries run)
function collectEntities({ readJson }) {
  const ents = new Map();
  const add = (qid, profile, from) => {
    if (!qid) return;
    if (!ents.has(qid)) ents.set(qid, { profiles: new Set(), from: new Set() });
    ents.get(qid).profiles.add(profile); ents.get(qid).from.add(from);
  };
  const links = readJson(path.join(ROOT, 'rarity/enriched/links.json'));
  for (const [q, rows] of Object.entries(links.questions)) {
    const profile = specFor(q)?.profile ?? 'unprofiled';
    for (const r of rows) if (r.qid && LINKED.has(r.status)) add(r.qid, profile, 'bank');
  }
  const model = loadModel();
  const dir = path.join(ROOT, 'pipeline/out/staging');
  if (existsSync(dir)) for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const s = readJson(path.join(dir, f));
    for (const a of s.additions) if (a.meta.entityId?.startsWith('wd:')) add(a.meta.entityId.slice(3), model.questionProfiles[s.questionId] ?? 'unprofiled', 'pipeline');
  }
  return ents;
}

const hasProfile = (ents, ...profiles) => [...ents].filter(([, e]) => profiles.some((p) => e.profiles.has(p))).map(([q]) => q);

async function each(client, qids, size, build, onRow, log, label) {
  const parts = chunk(qids, size);
  for (let i = 0; i < parts.length; i++) {
    const V = parts[i].map((q) => 'wd:' + q).join(' ');
    for (const r of await sparql(client, build(V))) onRow(r);
    if (parts.length > 5 && (i + 1) % 10 === 0) log(`  ${label}: ${i + 1}/${parts.length}`);
  }
}

export async function stepFacts(client, { write, readJson, log, OUT, fresh = false }) {
  const ents = collectEntities({ readJson });
  const everyone = [...ents.keys()];
  const F = new Map(everyone.map((q) => [q, { qid: q, profiles: [...ents.get(q).profiles].sort(), from: [...ents.get(q).from].sort() }]));
  // Incremental: an entity read before with the same model date, facts code and profiles keeps
  // its facts (and page views); only new or changed entities are queried.
  const version = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex').slice(0, 12);
  const asOf = loadModel().asOf;
  const prevFile = path.join(OUT, 'entities.json');
  const prev = !fresh && existsSync(prevFile) ? readJson(prevFile) : null;
  const reuse = prev && prev.asOf === asOf && prev.factsVersion === version ? prev.entities : {};
  const reused = new Set();
  for (const [q, f] of F) {
    const old = reuse[q];
    if (old && JSON.stringify(old.profiles) === JSON.stringify(f.profiles)) { F.set(q, { ...old, from: f.from }); reused.add(q); }
  }
  const all = everyone.filter((q) => !reused.has(q));
  const todo = new Set(all);
  const has = (e, ...profiles) => hasProfile(e, ...profiles).filter((q) => todo.has(q));
  const get = (q) => F.get(q);
  log(`facts: ${everyone.length} entities; ${reused.size} reused from the previous read, ${all.length} to query`);
  const asOfYear = Number(loadModel().asOf.slice(0, 4));

  // sitelinks and Wikipedia titles (a missing title means "no article", recorded as null)
  await each(client, all, 200, (V) => `SELECT ?item ?sl ?tr ?en WHERE { VALUES ?item { ${V} } ?item wikibase:sitelinks ?sl .
    OPTIONAL { ?a schema:about ?item ; schema:isPartOf <https://tr.wikipedia.org/> ; schema:name ?tr }
    OPTIONAL { ?b schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?en } }`,
  (r) => Object.assign(get(r.item) ?? {}, { sitelinks: r.sl, trTitle: r.tr ?? null, enTitle: r.en ?? null }), log, 'titles');

  // life, existence and release dates
  await each(client, all, 80, (V) => `SELECT ?item (MIN(YEAR(?b)) AS ?born) (MIN(YEAR(?d)) AS ?died) (MIN(YEAR(?i)) AS ?inception)
    (MIN(YEAR(?x)) AS ?dissolved) (MIN(YEAR(?p)) AS ?published) (MIN(YEAR(?s)) AS ?startTime) (MAX(YEAR(?e)) AS ?endTime) (MAX(?bo) AS ?boxOffice) WHERE {
    VALUES ?item { ${V} }
    OPTIONAL { ?item wdt:P569 ?b } OPTIONAL { ?item wdt:P570 ?d } OPTIONAL { ?item wdt:P571 ?i } OPTIONAL { ?item wdt:P576 ?x }
    OPTIONAL { ?item wdt:P577 ?p } OPTIONAL { ?item wdt:P580 ?s } OPTIONAL { ?item wdt:P582 ?e } OPTIONAL { ?item wdt:P2142 ?bo } } GROUP BY ?item`,
  (r) => {
    const f = get(r.item); if (!f) return;
    for (const k of ['born', 'died', 'inception', 'dissolved', 'published', 'startTime', 'endTime', 'boxOffice']) if (r[k] != null) f[k] = r[k];
  }, log, 'dates');
  // awards received: separate query (no row multiplication with dates); only a positive count is recorded
  await each(client, all, 150, (V) => `SELECT ?item (COUNT(DISTINCT ?aw) AS ?awards) WHERE { VALUES ?item { ${V} } ?item wdt:P166 ?aw } GROUP BY ?item`,
  (r) => { const f = get(r.item); if (f && r.awards > 0) f.awards = r.awards; }, log, 'awards');

  // social accounts and follower snapshots (P8687 with the platform qualifier)
  await each(client, all, 150, (V) => `SELECT ?item ?n ?t ?pf WHERE { VALUES ?item { ${V} } ?item p:P8687 ?st . ?st ps:P8687 ?n .
    OPTIONAL { ?st pq:P585 ?t }
    OPTIONAL { VALUES (?pq ?pf) { (pq:P2003 "instagram") (pq:P6552 "x") (pq:P2002 "x") (pq:P2397 "youtube") (pq:P7085 "tiktok") (pq:P2013 "facebook") } ?st ?pq ?any } }`,
  (r) => {
    const f = get(r.item); if (!f) return;
    const pf = r.pf || 'unknown';
    f.followers ??= {};
    const cur = f.followers[pf];
    if (!cur || (r.t || '') > (cur.at || '')) f.followers[pf] = { n: r.n, at: r.t ? r.t.slice(0, 10) : null };
  }, log, 'followers');
  await each(client, all, 200, (V) => `SELECT ?item ?pf WHERE { VALUES ?item { ${V} } VALUES (?p ?pf) { (wdt:P2003 "instagram") (wdt:P2002 "twitter") (wdt:P2397 "youtube") (wdt:P7085 "tiktok") (wdt:P1902 "spotify") } ?item ?p ?v . }`,
  (r) => { const f = get(r.item); if (f) { f.accounts ??= []; if (!f.accounts.includes(r.pf)) f.accounts.push(r.pf); } }, log, 'accounts');

  // footballers and coaches: every team spell, with league level and club exposure
  const sport = has(ents, 'footballer', 'coach');
  await each(client, sport, 60, (V) => `SELECT ?item ?team ?s ?e ?caps ?tsl ?nat ?level WHERE { VALUES ?item { ${V} }
    ?item p:P54 ?st . ?st ps:P54 ?team . ?team wikibase:sitelinks ?tsl .
    OPTIONAL { ?st pq:P580 ?s } OPTIONAL { ?st pq:P582 ?e } OPTIONAL { ?st pq:P1350 ?caps }
    OPTIONAL { ?team wdt:P31/wdt:P279* wd:${NATIONAL_TEAM} . BIND(1 AS ?nat) }
    OPTIONAL { ?team wdt:P118 ?league . ?league wdt:P3983 ?level } }`,
  (r) => {
    const f = get(r.item); if (!f) return;
    f.spells ??= [];
    const key = `${r.team}|${r.s ?? ''}`;
    const prev = f.spells.find((x) => x.key === key);
    const lvl = r.level != null ? Number(r.level) : null;
    if (prev) { if (lvl != null) prev.level = prev.level == null ? lvl : Math.min(prev.level, lvl); return; }
    f.spells.push({ key, team: r.team, start: yr(r.s), end: yr(r.e), caps: r.caps ?? null, teamSitelinks: r.tsl, national: !!r.nat, level: lvl });
  }, log, 'team spells');
  for (const q of sport) {
    const f = get(q); const sp = (f.spells ?? []).map(({ key, ...x }) => x); if (!sp.length) continue;
    const nt = sp.filter((x) => x.team === TURKEY_NT);
    if (nt.length) {
      f.ntStart = Math.min(...nt.map((x) => x.start ?? Infinity)); if (!Number.isFinite(f.ntStart)) delete f.ntStart;
      const ends = nt.map((x) => x.end).filter((x) => x != null); if (ends.length) f.ntEnd = Math.max(...ends);
      f.ntOpen = nt.some((x) => x.end == null && x.start != null) ? 1 : 0;
      const caps = nt.map((x) => x.caps).filter((x) => x != null); if (caps.length) f.caps = Math.max(...caps);
    }
    const clubs = sp.filter((x) => !x.national && x.start != null).sort((a, b) => b.start - a.start);
    if (clubs.length) {
      const open = clubs.filter((x) => x.end == null);
      const cur = open[0] ?? clubs[0];
      f.lastClub = { team: cur.team, start: cur.start, end: cur.end, open: cur.end == null, level: cur.level, sitelinks: cur.teamSitelinks };
      f.openSpells = open.length;
      f.lastTeamStart = clubs[0].start;
      const ce = clubs.map((x) => x.end).filter((x) => x != null); if (ce.length) f.lastTeamEnd = Math.max(...ce);
      // best club exposure ever, and seasons at top-level clubs
      f.maxClubSitelinks = Math.max(...clubs.map((x) => x.teamSitelinks ?? 0));
      f.topLevelSpells = clubs.filter((x) => x.level === 1).length;
    }
    f.spells = sp;
  }
  await each(client, sport, 100, (V) => `SELECT ?item (MAX(YEAR(?s)) AS ?lastCoachStart) (MAX(YEAR(?e)) AS ?lastCoachEnd) (COUNT(?open) AS ?openCoach) WHERE { VALUES ?item { ${V} }
    ?item p:P6087 ?st . OPTIONAL { ?st pq:P580 ?s } OPTIONAL { ?st pq:P582 ?e } OPTIONAL { ?st pq:P580 ?s2 . FILTER NOT EXISTS { ?st pq:P582 ?e2 } BIND(1 AS ?open) } } GROUP BY ?item`,
  (r) => { const f = get(r.item); if (f) for (const k of ['lastCoachStart', 'lastCoachEnd', 'openCoach']) if (r[k] != null) f[k] = r[k]; }, log, 'coaching');

  // works: releases (musicians), productions (actors, directors), books (writers)
  const works = async (qids, prop, label, extraDate = '') => each(client, qids, 60, (V) => `SELECT ?item (COUNT(DISTINCT ?w) AS ?n) (MIN(?y) AS ?first) (MAX(?y) AS ?last) (COUNT(DISTINCT ?rw) AS ?recent) WHERE { VALUES ?item { ${V} }
    ?w wdt:${prop} ?item . OPTIONAL { ?w wdt:P577 ?d } ${extraDate}
    BIND(YEAR(COALESCE(?d${extraDate ? ', ?d2' : ''})) AS ?y) BIND(IF(BOUND(?y) && ?y >= ${asOfYear - 4}, ?w, ?none) AS ?rw) } GROUP BY ?item`,
  (r) => { const f = get(r.item); if (f) f[label] = { count: r.n, first: r.first ?? null, last: r.last ?? null, recent5: r.recent }; }, log, label);
  await works(has(ents, 'musician', 'musician-intl'), 'P175', 'releases');
  await works(has(ents, 'classic-actor', 'current-actor', 'comedian'), 'P161', 'productions', 'OPTIONAL { ?w wdt:P580 ?d2 }');
  await works(has(ents, 'director'), 'P57', 'productions', 'OPTIONAL { ?w wdt:P580 ?d2 }');
  await works(has(ents, 'writer'), 'P50', 'books');

  // historical figures: screen and fiction portrayals (characters P674, present in work P1441)
  await each(client, has(ents, 'historical'), 80, (V) => `SELECT ?item (COUNT(DISTINCT ?w) AS ?n) (MAX(?y) AS ?last) WHERE { VALUES ?item { ${V} }
    { ?w wdt:P674 ?item } UNION { ?item wdt:P1441 ?w }
    OPTIONAL { ?w wdt:P577 ?d } OPTIONAL { ?w wdt:P580 ?d2 } BIND(YEAR(COALESCE(?d, ?d2)) AS ?y) } GROUP BY ?item`,
  (r) => { const f = get(r.item); if (f) f.portrayals = { count: r.n, last: r.last ?? null }; }, log, 'portrayals');

  const out = { format: 'nadir-entities/1', asOf, factsVersion: version, viewsWindow: prev?.viewsWindow,
    entities: Object.fromEntries([...F].sort((a, b) => a[0].localeCompare(b[0]))) };
  write('entities.json', out);
  log(`facts: wrote ${everyone.length} entities (${all.length} queried); http ${JSON.stringify(client.stats)}`);
}
