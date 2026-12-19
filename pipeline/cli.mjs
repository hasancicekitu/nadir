#!/usr/bin/env node
// Nadir content pipeline (offline tool; the game never calls it or any external API).
//
//   NODE_USE_ENV_PROXY=1 node pipeline/cli.mjs run [questionId ...] [--offline] [--today=YYYY-MM-DD]
//   node pipeline/cli.mjs export [questionId ...]
//   node pipeline/cli.mjs decide <questionId> <entityId> <approve|reject|defer|reset> --by=NAME
//        [--display=TEXT] [--add-alias=TEXT ...] [--remove-alias=TEXT ...] [--note=TEXT]
//   node pipeline/cli.mjs import-review <questionId> --by=NAME [--file=CSV]
//   node pipeline/cli.mjs list
//
// User-Agent: generic "NadirPilot/0.1 (research script)" unless NADIR_PILOT_UA is set by
// you. Wikimedia page views are never requested (wikimedia.org is blocked).

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadBank } from '../tools/check-bank.mjs';
import { createClient } from '../pilot/tools/lib/http.mjs';
import { PIPELINE_DIR, listQuestions, loadProfile, loadQuestion } from './core/config.mjs';
import { createStore } from './core/store.mjs';
import { runQuestion } from './core/run.mjs';
import { buildQueue, decisionsFromRows, queueRow, readCsv, writeQueueCsv } from './core/review.mjs';
import { buildStaging } from './core/export.mjs';
import { makeDecision } from './core/decisions.mjs';
import { questionReport, summaryReport } from './core/report.mjs';

export function parseArgs(argv) {
  const [cmd, ...rest] = argv;
  const opts = { cmd, ids: [], flags: {} };
  for (const a of rest) {
    const m = /^--([a-z-]+)(?:=(.*))?$/.exec(a);
    if (m) {
      const k = m[1], v = m[2] ?? true;
      if (k === 'add-alias' || k === 'remove-alias') (opts.flags[k] ||= []).push(v);
      else opts.flags[k] = v;
    } else opts.ids.push(a);
  }
  return opts;
}

export function paths(dir = PIPELINE_DIR) {
  return {
    content: path.join(dir, 'content'),
    cache: path.join(dir, 'cache', 'http'),
    review: path.join(dir, 'review'),
    out: path.join(dir, 'out'),
  };
}

const todayIso = () => new Date().toISOString().slice(0, 10);

async function runCmd(opts, P) {
  const today = opts.flags.today || todayIso();
  const ids = opts.ids.length ? opts.ids : await listQuestions();
  const client = createClient({
    cacheDir: P.cache, offline: !!opts.flags.offline, blockedHosts: ['wikimedia.org'],
    minIntervalMs: { 'query.wikidata.org': 1000 }, log: (m) => console.log(m),
  });
  const bank = await loadBank();
  const store = createStore(P.content);
  const results = [], stagings = new Map(), failed = [];
  for (const id of ids) {
    const question = await loadQuestion(id);
    const profile = await loadProfile(question.profile);
    console.log(`${id}: ${question.prompt}`);
    let result;
    try {
      result = await runQuestion({ question, profile, client, bank, store, today, baseDir: PIPELINE_DIR, log: (m) => console.log(m) });
    } catch (err) {
      // one failing question (e.g. a query timeout) must not block the rest of a batch
      console.log(`  FAILED: ${String(err.message).split('\n')[0].slice(0, 200)}`);
      failed.push(id);
      continue;
    }
    const queue = buildQueue(result.records);
    await mkdir(P.review, { recursive: true });
    await writeQueueCsv(path.join(P.review, `${id}.review.csv`), queue);
    const staging = buildStaging({ question, membership: await store.loadMembership(id), bank, today });
    await writeOut(P, id, staging, queue, questionReport(result, staging));
    results.push(result); stagings.set(id, staging);
    console.log(`  existing ${result.counts.existing}, validated ${result.counts.validated}, uncertain ${result.counts.uncertain}, rejected ${result.counts.rejected}; staged ${staging.additions.length}; review queue ${queue.length}; checks ${staging.checks.ok ? 'ok' : 'FAILED'}`);
  }
  await writeFile(path.join(P.out, 'summary.md'), summaryReport(results, stagings, { today }));
  console.log(`network ${client.stats.network}, cached ${client.stats.cached}, retries ${client.stats.retries}`);
  if (failed.length) { console.log(`failed questions (${failed.length}): ${failed.join(' ')}`); process.exitCode = 1; }
}

async function writeOut(P, id, staging, queue, report) {
  for (const d of ['staging', 'reports', 'review']) await mkdir(path.join(P.out, d), { recursive: true });
  await writeFile(path.join(P.out, 'staging', `${id}.json`), JSON.stringify(staging, null, 1) + '\n');
  await writeFile(path.join(P.out, 'review', `${id}.json`), JSON.stringify(queue.map(queueRow), null, 1) + '\n');
  await writeFile(path.join(P.out, 'reports', `${id}.md`), report + '\n');
}

async function exportCmd(opts, P) {
  const today = opts.flags.today || todayIso();
  const bank = await loadBank();
  const store = createStore(P.content);
  for (const id of opts.ids.length ? opts.ids : await listQuestions()) {
    const membership = await store.loadMembership(id);
    if (!membership) { console.log(`${id}: no membership yet (run it first)`); continue; }
    const staging = buildStaging({ question: await loadQuestion(id), membership, bank, today });
    await mkdir(path.join(P.out, 'staging'), { recursive: true });
    await writeFile(path.join(P.out, 'staging', `${id}.json`), JSON.stringify(staging, null, 1) + '\n');
    console.log(`${id}: staged ${staging.additions.length}; checks ${staging.checks.ok ? 'ok' : 'FAILED'}`);
  }
}

async function decideCmd(opts, P) {
  const [questionId, entityId, action] = opts.ids;
  const store = createStore(P.content);
  const membership = await store.loadMembership(questionId);
  const rec = membership?.candidates.find((c) => c.entityId === entityId);
  if (!rec) throw new Error(`${entityId} is not a candidate of ${questionId}`);
  const d = makeDecision({
    questionId, entityId, action, display: opts.flags.display, addAliases: opts.flags['add-alias'], removeAliases: opts.flags['remove-alias'],
    note: opts.flags.note, by: opts.flags.by, at: opts.flags.today || todayIso(), basis: rec.basis,
  });
  const added = await store.appendDecisions(questionId, [d]);
  console.log(added.length ? `logged ${d.id}: ${action} ${entityId} (applies on the next run)` : 'already logged');
}

async function importCmd(opts, P) {
  const [questionId] = opts.ids;
  const store = createStore(P.content);
  const membership = await store.loadMembership(questionId);
  if (!membership) throw new Error(`${questionId}: no membership yet`);
  const file = opts.flags.file || path.join(P.review, `${questionId}.review.csv`);
  const { decisions, skipped } = decisionsFromRows(await readCsv(file), {
    questionId, existing: await store.readDecisions(questionId), records: new Map(membership.candidates.map((c) => [c.entityId, c])),
    today: opts.flags.today || todayIso(), defaultReviewer: opts.flags.by,
  });
  const added = await store.appendDecisions(questionId, decisions);
  console.log(`${questionId}: ${added.length} new decisions logged from ${path.relative(process.cwd(), file)}; ${skipped.length} rows skipped`);
  for (const s of skipped) console.log(`  skipped ${s.entityId}: ${s.reason}`);
}

export async function main(argv = process.argv.slice(2), P = paths()) {
  const opts = parseArgs(argv);
  switch (opts.cmd) {
    case 'run': return runCmd(opts, P);
    case 'export': return exportCmd(opts, P);
    case 'decide': return decideCmd(opts, P);
    case 'import-review': return importCmd(opts, P);
    case 'list': for (const id of await listQuestions()) { const q = await loadQuestion(id); console.log(`${id}\t${q.origin}\t${q.profile}\t${q.prompt}`); } return;
    default: throw new Error('usage: cli.mjs run|export|decide|import-review|list (see the header of pipeline/cli.mjs)');
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
