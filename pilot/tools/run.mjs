#!/usr/bin/env node
// Nadir answer-expansion pilot. Reads the bank, queries Wikimedia (cached), writes
// reports and review sheets under pilot/. Never touches the game or its data.
//
//   NODE_USE_ENV_PROXY=1 node pilot/tools/run.mjs [questionId ...] [--offline] [--enable-pageviews=N]
//
//   --offline              use only cached responses (no network)
//   --enable-pageviews=N   fetch page views for at most N articles per question.
//                          OFF by default: without this flag the page-view host is
//                          blocked and no request is made to it.
//   NADIR_PILOT_UA         your own User-Agent with contact details (see pilot/README.md)

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadBank } from '../../tools/check-bank.mjs';
import { createClient, userAgent, DEFAULT_UA } from './lib/http.mjs';
import { runQuestion } from './lib/pipeline.mjs';
import { questionReport, summaryReport } from './lib/report.mjs';
import { mergeWrite, readCsv, stableShuffle } from './lib/sheets.mjs';

const pilotDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PILOT_QUESTIONS = ['yer-antik', 'spor-futbolcu', 'tarih-osmanli-kisi'];

const REVIEW_COLUMNS = ['entityId', 'text', 'aliases', 'origin', 'status', 'inProposal', 'band', 'confidence', 'flags', 'hardFails', 'conflictWith', 'signalRank', 'sitelinks', 'pageviewsMedian', 'trTitle', 'decision', 'reason', 'reviewer', 'note'];
const RATING_COLUMNS = ['entityId', 'text', 'hint', 'rater1', 'rater2', 'rater3', 'note'];
const RATINGS_NEW_SAMPLE = 40;

export function parseArgs(argv) {
  const opts = { ids: [], offline: false, pageviewLimit: 0 };
  for (const a of argv) {
    if (a === '--offline') opts.offline = true;
    else if (a.startsWith('--enable-pageviews=')) opts.pageviewLimit = Number(a.split('=')[1]);
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else opts.ids.push(a);
  }
  if (!(opts.pageviewLimit >= 0)) throw new Error('--enable-pageviews needs a number');
  if (!opts.ids.length) opts.ids = PILOT_QUESTIONS;
  return opts;
}

/** Stratified sample over signal rank, so raters see easy, middle and obscure candidates. */
export function stratifiedSample(records, n) {
  const sorted = records.filter((r) => r.signalScore).sort((a, b) => a.signalScore.rank - b.signalScore.rank);
  if (sorted.length <= n) return sorted;
  return Array.from({ length: n }, (_, i) => sorted[Math.floor((i * sorted.length) / n)]);
}

async function writeSheets(q, res) {
  const dir = path.join(pilotDir, 'review');
  await mkdir(dir, { recursive: true });
  const rows = res.records.filter((r) => r.origin === 'discovered').sort((a, b) => (a.signalScore?.rank ?? 1e9) - (b.signalScore?.rank ?? 1e9)).map((r) => ({
    entityId: r.entityId, text: r.text, aliases: r.aliases.join(' | '), origin: r.origin, status: r.status, inProposal: r.inProposal ? 'yes' : 'no',
    band: r.validity.band, confidence: r.validity.confidence,
    flags: [...new Set(r.validity.flags.map((f) => f.key))].join(' '), hardFails: r.validity.hardFails.map((h) => h.key).join(' '),
    conflictWith: r.conflict ? `${r.conflict.withText} (${r.conflict.with})` : '',
    signalRank: r.signalScore?.rank ?? '', sitelinks: r.signals.sitelinks, pageviewsMedian: r.signals.pageviews?.median ?? '',
    trTitle: r.wikidata?.trTitle || '', decision: '', reason: '', reviewer: '', note: '',
  }));
  await mergeWrite(path.join(dir, `${q}.review.csv`), REVIEW_COLUMNS, rows, { key: 'entityId', humanColumns: ['decision', 'reason', 'reviewer'] });

  const existing = res.records.filter((r) => r.origin === 'existing');
  const fresh = stratifiedSample(res.records.filter((r) => r.origin === 'discovered' && r.inProposal), RATINGS_NEW_SAMPLE);
  const ratingRows = stableShuffle([...existing, ...fresh], (r) => r.entityId).map((r) => ({
    entityId: r.entityId, text: r.text, hint: r.wikidata?.trTitle && r.wikidata.trTitle !== r.text ? r.wikidata.trTitle : '', rater1: '', rater2: '', rater3: '', note: '',
  }));
  await mergeWrite(path.join(dir, `${q}.ratings.csv`), RATING_COLUMNS, ratingRows, { key: 'entityId', humanColumns: ['rater1', 'rater2', 'rater3'] });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.offline && process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) {
    console.error('HTTPS_PROXY is set: run with NODE_USE_ENV_PROXY=1 so Node uses it.');
    process.exit(2);
  }
  const ua = userAgent();
  if (opts.pageviewLimit === 0) console.error('page views: disabled (wikimedia.org blocked for this run)');
  else if (ua === DEFAULT_UA) console.error(`warning: no NADIR_PILOT_UA set; sending "${DEFAULT_UA}". Wikimedia may throttle page-view requests.`);
  const client = createClient({
    cacheDir: path.join(pilotDir, 'cache'), offline: opts.offline, ua,
    minIntervalMs: { 'query.wikidata.org': 1500, 'wikimedia.org': 250 },
    blockedHosts: opts.pageviewLimit > 0 ? [] : ['wikimedia.org'],
    maxWaitSec: 90,
    log: (m) => console.error(m),
  });
  const bank = await loadBank();
  const outDir = path.join(pilotDir, 'out');
  await mkdir(outDir, { recursive: true });
  const generatedAt = new Date().toISOString();
  const results = [];
  for (const id of opts.ids) {
    console.error(`\n${id}`);
    const spec = (await import(pathToFileURL(path.join(pilotDir, 'specs', `${id}.mjs`)))).default;
    const review = new Map((await readCsv(path.join(pilotDir, 'review', `${id}.review.csv`))).map((r) => [r.entityId, r]));
    const res = await runQuestion({ client, spec, bank, today: new Date(), review, pageviewLimit: opts.pageviewLimit, log: (m) => console.error(m) });
    await writeFile(path.join(outDir, `${id}.candidates.json`), JSON.stringify({ generatedAt, ...res }, null, 1) + '\n');
    await writeFile(path.join(outDir, `${id}.report.md`), questionReport(spec, res, { generatedAt }) + '\n');
    await writeSheets(id, res);
    results.push({ spec, res });
  }
  await writeFile(path.join(outDir, 'summary.md'), summaryReport(results, { generatedAt, ua, uaIsDefault: ua === DEFAULT_UA }) + '\n');
  console.error(`\nnetwork requests ${client.stats.network}, cached ${client.stats.cached}, retries ${client.stats.retries}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
