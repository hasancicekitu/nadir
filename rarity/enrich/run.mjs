#!/usr/bin/env node
// Recognition data enrichment (read-only toward the game, the bank and the pipeline).
//
//   NODE_USE_ENV_PROXY=1 node rarity/enrich/run.mjs [link] [facts] [views] [--offline] [--only=p1,p2] [--fresh] [--budget-min=10] [--workers=1] [--interval-ms=2000]
//
// link   whole-bank entity linking        -> rarity/enriched/links.json
// facts  Wikidata facts and category signals for every linked entity and pipeline
//        candidate                          -> rarity/enriched/entities.json
// views  Wikimedia Pageviews (tr/en Wikipedia, daily, last 24 months)
//                                           -> merged into rarity/enriched/entities.json
// With no step named, all three run in order. Every HTTP response is cached in
// rarity/cache/http; --offline serves from that cache only.

import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { ROOT, loadModel } from '../core/engine.mjs';
import { assertWritable } from '../core/recalibration.mjs';
import { makeClient } from './http.mjs';
import { linkQuestion } from './link.mjs';

const OUT = path.join(ROOT, 'rarity/enriched');
const args = process.argv.slice(2);
const offline = args.includes('--offline');
const steps = args.filter((a) => !a.startsWith('--'));
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? null; // re-link some questions, keep the rest
const want = (s) => !steps.length || steps.includes(s);
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const write = (name, obj) => { mkdirSync(assertWritable(OUT), { recursive: true }); writeFileSync(assertWritable(path.join(OUT, name)), JSON.stringify(obj, null, 1) + '\n'); };
const log = (...a) => console.error(...a);

function bankQuestions() {
  const m = readJson(path.join(ROOT, 'data/manifest.json'));
  return m.categories.flatMap((c) => readJson(path.join(ROOT, 'data/questions', c.file)).questions);
}

// Checkpoint: links.partial.json is rewritten after every question, stamped with a hash of the
// linker code and rules. A re-run with the same code resumes after the last finished question;
// a code change starts over (the HTTP cache still serves every request already made).
const CHECKPOINT = 'links.partial.json';
const linkerHash = () => createHash('sha256').update(['link.mjs', 'link-spec.mjs'].map((f) => readFileSync(path.join(ROOT, 'rarity/enrich', f), 'utf8')).join('\0')).digest('hex').slice(0, 12);

async function stepLink(client) {
  const pilot = readJson(path.join(ROOT, 'pilot/out/recognition-features.json')).questions;
  const questions = bankQuestions();
  const prev = only && existsSync(path.join(OUT, 'links.json')) ? readJson(path.join(OUT, 'links.json')) : null;
  const hash = linkerHash();
  const cp = existsSync(path.join(OUT, CHECKPOINT)) ? readJson(path.join(OUT, CHECKPOINT)) : null;
  const resume = cp && cp.linker === hash && JSON.stringify(cp.only) === JSON.stringify(only) && !args.includes('--fresh') ? cp : null;
  if (resume) log(`resuming from checkpoint: ${Object.keys(resume.questions).length} questions already linked`);
  const out = { format: 'nadir-links/1', asOf: loadModel().asOf, linker: hash, questions: {} };
  for (const q of questions) {
    if (prev && !only.some((o) => q.id.startsWith(o))) { out.questions[q.id] = prev.questions[q.id]; continue; }
    if (resume?.questions[q.id]) { out.questions[q.id] = resume.questions[q.id]; continue; }
    const t0 = Date.now();
    const res = await linkQuestion(client, q);
    out.questions[q.id] = res.map((r, index) => {
      const p = pilot[q.id]?.answers.find((x) => x.index === index && x.text === q.answers[index].text);
      return { index, text: q.answers[index].text, ...r, pilotQid: p ? p.qid ?? null : undefined };
    });
    const cnt = {}; for (const r of res) cnt[r.status] = (cnt[r.status] ?? 0) + 1;
    log(`${q.id.padEnd(22)} ${JSON.stringify(cnt)} ${((Date.now() - t0) / 1000).toFixed(1)}s  [${Object.keys(out.questions).length}/${questions.length}] http ${JSON.stringify(client.stats)}`);
    write(CHECKPOINT, { ...out, only });
  }
  write('links.json', out);
  rmSync(path.join(OUT, CHECKPOINT), { force: true });
  log(`links: ${Object.values(out.questions).flat().filter((r) => r.qid).length} of ${Object.values(out.questions).flat().length} answers linked; http ${JSON.stringify(client.stats)}`);
}

const client = makeClient({ offline, log });
if (want('link')) await stepLink(client);
if (want('facts')) { const { stepFacts } = await import('./facts.mjs'); await stepFacts(client, { write, readJson, log, OUT, fresh: args.includes('--fresh') }); }
const num = (name, d) => Number(args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? d);
if (want('views')) {
  const { stepViews } = await import('./pageviews.mjs');
  // the Pageviews API throttles generic agents hard: one worker, one request per 2 s, bounded time
  // Default pace for the generic agent: one request per 2 s. With an identified agent
  // (NADIR_PILOT_UA set by the project owner) a faster pace can be chosen with --interval-ms.
  const viewsClient = offline ? client : makeClient({ log, intervals: { 'wikimedia.org': num('interval-ms', 2000) } });
  await stepViews(viewsClient, { write, readJson, log, OUT, budgetMin: offline ? 0 : num('budget-min', 10), workers: num('workers', 1), cacheOnly: makeClient({ offline: true }) });
}
if (!existsSync(OUT)) log('nothing written');
