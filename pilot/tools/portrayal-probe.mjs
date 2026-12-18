#!/usr/bin/env node
// Read-only probe: do historical answers appear as characters in films, series or games on Wikidata
// (P674 characters, or a character item with P1074 "fictional analog of" the person)?
// Usage: NODE_USE_ENV_PROXY=1 node pilot/tools/portrayal-probe.mjs  → pilot/out/portrayal-probe.json
import { readFileSync, writeFileSync } from 'node:fs';
import { createClient } from './lib/http.mjs';
import { sparql } from './lib/wikidata.mjs';
const c = createClient({ cacheDir: new URL('../cache', import.meta.url).pathname, minIntervalMs: { 'query.wikidata.org': 1500 }, blockedHosts: ['wikimedia.org'] });
const d = JSON.parse(readFileSync(new URL('../out/recognition-features.json', import.meta.url), 'utf8'));
const out = { probedAt: new Date().toISOString() };
for (const q of ['tarih-osmanli-kisi', 'tarih-kurtulus', 'tarih-kadin']) {
  const as = d.questions[q].answers.filter((a) => a.qid);
  const rows = await sparql(c, `SELECT ?item (COUNT(DISTINCT ?w) AS ?n) (MAX(YEAR(?dt)) AS ?last) (GROUP_CONCAT(DISTINCT ?wl; separator=" / ") AS ?works) WHERE {
  VALUES ?item { ${as.map((a) => 'wd:' + a.qid).join(' ')} }
  { ?w wdt:P674 ?item } UNION { ?ch wdt:P1074 ?item . ?w wdt:P674 ?ch } UNION { ?ch wdt:P1074 ?item . ?ch wdt:P1441 ?w }
  OPTIONAL { ?w wdt:P577 ?dt } OPTIONAL { ?w rdfs:label ?wl FILTER(lang(?wl)='tr') }
} GROUP BY ?item`);
  const m = new Map(rows.map((r) => [r.item, r]));
  out[q] = as.map((a) => ({ text: a.text, pop: a.pop, screen: m.get(a.qid)?.n || 0, last: m.get(a.qid)?.last || null, works: (m.get(a.qid)?.works || '').slice(0, 120) }));
  console.log(q, `${as.filter((a) => m.has(a.qid)).length}/${as.length} with a film, series or game portrayal on Wikidata`);
  for (const r of out[q].filter((x) => x.screen).sort((x, y) => y.screen - x.screen).slice(0, 10)) console.log('  ', r.text, r.pop, r.screen, r.last, '|', r.works);
}
writeFileSync(new URL('../out/portrayal-probe.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
