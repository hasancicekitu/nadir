#!/usr/bin/env node
// Question-context signals for NEW staging questions (Task 6A.1).
//
// Targeted Wikidata Query Service reads for the answers of the questions that
// tools/bank-src/new-question-rarity.json configures. No Wikipedia API and no page views:
// Turkish Wikipedia answers this generic User-Agent with HTTP 429, and a page-view collection
// is out of scope. Every value is a recorded Wikidata fact or count, read as of the run date:
//   sitelinks     language editions (already in the memberships; re-read for one date)
//   identifiers   external-identifier statements: how many outside catalogues/databases
//                 describe the entity (sports DBs, library authorities, fan wikis, ...)
//   seasonsWon    competition seasons/editions naming the entity as winner (P1346 on an item
//                 with P3450 "sports season of league or competition")
//   appearances   works the entity appears in (P1441 on it, or P674 "characters" on the work)
//   awards        award statements (P166) on the entity
//   followers     social-media follower counts recorded on Wikidata (P8687) with date and
//                 platform qualifier
// A count the query does not return is 0 recorded statements: tools/stage-new.mjs decides
// whether a zero is evidence (it is not, for counts: Wikidata coverage is incomplete).
//
//   NODE_USE_ENV_PROXY=1 node pipeline/tools/context-signals.mjs [questionId ...] [--offline]
// Output: pipeline/content/signals/<questionId>.json (regenerable; cached HTTP).

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '../../pilot/tools/lib/http.mjs';
import { sparql } from '../../pilot/tools/lib/wikidata.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CFG = JSON.parse(readFileSync(path.join(ROOT, 'tools/bank-src/new-question-rarity.json'), 'utf8'));
const OUT = path.join(ROOT, 'pipeline/content/signals');
const args = process.argv.slice(2);
const offline = args.includes('--offline');
const log = (m) => console.log(m);

const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const qidOf = (uri) => String(uri).replace(/^.*\//, '');

export const QUERIES = {
  basic: (V) => `SELECT ?item ?sl ?ids WHERE { VALUES ?item { ${V} } ?item wikibase:sitelinks ?sl ; wikibase:identifiers ?ids . }`,
  seasonsWon: (V) => `SELECT ?item (COUNT(DISTINCT ?s) AS ?n) WHERE { VALUES ?item { ${V} } ?s wdt:P1346 ?item ; wdt:P3450 [] . } GROUP BY ?item`,
  appearances: (V) => `SELECT ?item (COUNT(DISTINCT ?w) AS ?n) WHERE { VALUES ?item { ${V} } { ?item wdt:P1441 ?w } UNION { ?w wdt:P674 ?item } } GROUP BY ?item`,
  awards: (V) => `SELECT ?item (COUNT(DISTINCT ?st) AS ?n) WHERE { VALUES ?item { ${V} } ?item p:P166 ?st . } GROUP BY ?item`,
  followers: (V) => `SELECT ?item ?n ?at ?yt ?tw ?ig ?tt ?twitch WHERE { VALUES ?item { ${V} } ?item p:P8687 ?st . ?st ps:P8687 ?n .
  OPTIONAL { ?st pq:P585 ?at } OPTIONAL { ?st pq:P2397 ?yt } OPTIONAL { ?st pq:P6552 ?tw } OPTIONAL { ?st pq:P2003 ?ig }
  OPTIONAL { ?st pq:P7085 ?tt } OPTIONAL { ?st pq:P5797 ?twitch } }`,
};

/** The queries one question needs: basic (sitelinks, identifiers) plus its kind's counts. */
export function signalsFor(questionId, cfg = CFG) {
  const k = cfg.kinds[cfg.questions?.[questionId]];
  if (!k) return [];
  return [...new Set(['basic', ...Object.keys(k.components).filter((c) => c !== 'identifiers'), ...(k.followers ? ['followers'] : [])])];
}

async function main() {
  const batch = (await import(path.join(ROOT, 'pipeline/batches', `${CFG.batch}.mjs`))).default;
  const want = args.filter((a) => !a.startsWith('--'));
  const defs = batch.questions.filter((d) => d.status !== 'pending' && (!want.length || want.includes(d.id)));
  const client = createClient({ cacheDir: path.join(ROOT, 'pipeline/cache/http'), offline, blockedHosts: ['wikimedia.org'],
    minIntervalMs: { 'query.wikidata.org': 1000 }, log: () => {} });
  mkdirSync(OUT, { recursive: true });
  const today = new Date().toISOString().slice(0, 10);
  for (const d of defs) {
    const sigs = signalsFor(d.id);
    if (!sigs.length) continue;
    const memFile = path.join(ROOT, 'pipeline/content/memberships', `${d.id}.jsonl`);
    if (!existsSync(memFile)) { log(`${d.id}: no memberships (run the pipeline first)`); continue; }
    const qids = readFileSync(memFile, 'utf8').split('\n').slice(1).filter((l) => l.trim()).map((l) => JSON.parse(l).entityId)
      .filter((e) => e?.startsWith('wd:')).map((e) => e.slice(3));
    const ent = Object.fromEntries(qids.map((q) => [q, {}]));
    for (const s of sigs) {
      for (const part of chunk(qids, s === 'basic' ? 200 : 100)) {
        const V = part.map((q) => `wd:${q}`).join(' ');
        const rows = await sparql(client, QUERIES[s](V));
        if (s === 'basic') for (const r of rows) Object.assign(ent[qidOf(r.item)] ?? {}, { sitelinks: Number(r.sl), identifiers: Number(r.ids) });
        else if (s === 'followers') {
          for (const r of rows) {
            const pf = r.yt ? 'youtube' : r.tw ? 'x' : r.ig ? 'instagram' : r.tt ? 'tiktok' : r.twitch ? 'twitch' : null;
            if (!pf) continue;
            const e = ent[qidOf(r.item)]; if (!e) continue;
            const at = r.at ? String(r.at).slice(0, 10) : null;
            const cur = (e.followers ??= {})[pf];
            // the latest dated count per platform (an undated one only if nothing is dated)
            if (!cur || (at && (!cur.at || at > cur.at)) || (at === cur.at && Number(r.n) > cur.n)) e.followers[pf] = { n: Number(r.n), at };
          }
        } else {
          for (const q of part) ent[q][s] = 0;
          for (const r of rows) ent[qidOf(r.item)][s] = Number(r.n);
        }
      }
    }
    writeFileSync(path.join(OUT, `${d.id}.json`), JSON.stringify({ format: 'nadir-context-signals/1', questionId: d.id, retrievedAt: today,
      source: 'query.wikidata.org', signals: sigs, entities: ent }) + '\n');
    log(`${d.id}: ${qids.length} entities, ${sigs.join(', ')}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
