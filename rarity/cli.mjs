#!/usr/bin/env node
// Nadir rarity engine v0.2 (experimental), read-only toward the game and the bank.
//
//   node rarity/cli.mjs simulate [--no-enrich] [--out=name]  assess bank + candidates, stability, report
//   node rarity/cli.mjs assess <question> <text> one answer, full breakdown (JSON)
//   node rarity/cli.mjs propose engine|observed  write a recalibration proposal (not applied)
//   node rarity/cli.mjs diff <rc-NNNN>           show a proposal
//   node rarity/cli.mjs apply <rc-NNNN>          apply a reviewed proposal (overlay; bank untouched)
//   node rarity/cli.mjs rollback [rc-NNNN]       undo the last (or from a given) applied proposal
//   node rarity/cli.mjs status                   applied proposals and history
//   node rarity/cli.mjs snapshot                 freeze engine inputs (needs rarity/enriched/)
//   node rarity/cli.mjs build-runtime [--check]  data/rarity/experimental.json from the snapshot (offline)
//   node rarity/cli.mjs calibrate                Classic vs Experimental on the bank → rarity/out/kalibrasyon.json
//
// Outputs go to rarity/out/, rarity/calibrations/, rarity/snapshot/ and (build-runtime only) data/rarity/.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, loadModel, assessAll, assess } from './core/engine.mjs';
import { gatherSignals } from './core/signals.mjs';
import { loadBankItems, loadPipelineItems } from './core/items.mjs';
import { defaultProviders } from './providers/index.mjs';
import { stabilityChecks, sensitivity, syntheticPrepared } from './core/stability.mjs';
import { buildReport } from './core/report.mjs';
import { buildSnapshot, serializeSnapshot } from './runtime/snapshot.mjs';
import { readSnapshot, buildRuntime, serializeRuntime } from './runtime/build.mjs';
import { calibrate, examples } from './runtime/calibrate.mjs';
import { assertWritable, keyOf, baselineOf, proposeFromEngine, proposeFromObserved, writeProposal, applyProposal, rollback, diffText, loadRegistry, effectiveValues } from './core/recalibration.mjs';

const RARITY = path.join(ROOT, 'rarity');
const OUT = path.join(RARITY, 'out');
const CAL = path.join(RARITY, 'calibrations');
const SNAPSHOT = path.join(RARITY, 'snapshot/bank-signals.json');
const RUNTIME = path.join(ROOT, 'data/rarity/experimental.json');
const [cmd, ...args] = process.argv.slice(2);

const enrich = !args.includes('--no-enrich');
const outName = args.find((a) => a.startsWith('--out='))?.slice(6) ?? 'simulation';

function load() {
  const model = loadModel();
  const providers = defaultProviders(ROOT, { enrich });
  const bank = loadBankItems(ROOT, { enrich });
  const pipeline = loadPipelineItems(ROOT);
  return { model, providers, bank, pipeline };
}

function simulate() {
  const { model, providers, bank, pipeline } = load();
  const items = [...bank, ...pipeline];
  const results = assessAll(items, providers, model);
  // effective values: editorial baseline plus applied recalibrations (none unless approved)
  const eff = effectiveValues(baselineOf(bank), CAL);
  for (const r of results) if (r.origin === 'bank') r.effective = eff.get(keyOf(r)) ?? null;

  const prep = (its) => its.map((item) => { const g = gatherSignals(item, providers); return { item, signals: g.signals, observed: g.observed }; });
  const linkedBank = prep(bank.filter((b) => b.qid));
  const extra = [...prep(pipeline), ...syntheticPrepared(1000)];
  const stability = stabilityChecks(linkedBank, extra, model);
  const sens = sensitivity(linkedBank, model);
  const engineProposals = proposeFromEngine(results, model);
  const examples = JSON.parse(readFileSync(path.join(RARITY, 'config/examples.json'), 'utf8'));
  const md = buildReport({ results, model, stability, sensitivity: sens, examples, engineProposals, registry: loadRegistry(CAL) });

  mkdirSync(assertWritable(OUT), { recursive: true });
  writeFileSync(assertWritable(path.join(OUT, `${outName}.json`)), JSON.stringify({ modelVersion: model.modelVersion, modelHash: model.hash, asOf: model.asOf, enriched: providers.enriched.available, stability, sensitivity: sens, engineProposalPreview: engineProposals, results }, null, 1) + '\n');
  writeFileSync(assertWritable(path.join(OUT, outName === 'simulation' ? 'karsilastirma.md' : `${outName}.md`)), md);
  const n = (f) => results.filter(f).length;
  console.log(`model ${model.modelVersion} (${model.hash})  assessed ${results.length}: bank ${bank.length}, pipeline ${pipeline.length}`);
  console.log(`estimates: bank ${n((r) => r.origin === 'bank' && r.estimate.tier)}, pipeline ${n((r) => r.origin === 'pipeline' && r.estimate.tier)}; insufficient evidence ${n((r) => !r.estimate.tier)}`);
  console.log(`stability: expansion ${stability.expansion.map((e) => `+${e.added}:${e.changed}`).join(' ')}  order ${stability.order.map((e) => e.changed).join('/')}  batch ${stability.batch.map((e) => e.changed).join('/')}`);
  console.log(`enriched data: ${providers.enriched.available ? 'used' : 'not used'}; wrote rarity/out/${outName}.json`);
}

function main() {
  switch (cmd) {
    case 'simulate': return simulate();
    case 'assess': {
      const { model, providers, bank, pipeline } = load();
      const [q, ...t] = args; const text = t.join(' ');
      const it = [...bank, ...pipeline].find((x) => x.questionId === q && x.text === text);
      if (!it) { console.error(`not found: ${q} / ${text}`); process.exit(1); }
      return console.log(JSON.stringify(assess(it, providers, model), null, 2));
    }
    case 'propose': {
      const { model, providers, bank } = load();
      const results = assessAll(bank, providers, model);
      const from = args[0];
      const changes = from === 'observed' ? proposeFromObserved(results, model) : from === 'engine' ? proposeFromEngine(results, model) : null;
      if (!changes) { console.error('usage: propose engine|observed'); process.exit(1); }
      if (!changes.length) return console.log('no changes meet the proposal rules; nothing written');
      const v = writeProposal(CAL, { source: from, rationale: args.slice(1).join(' ') || `${from} proposal, review before applying`, changes, model });
      return console.log(`wrote rarity/calibrations/${v}.json (${changes.length} changes, NOT applied)`);
    }
    case 'diff': return console.log(diffText(CAL, args[0]));
    case 'apply': { const { bank } = load(); applyProposal(CAL, args[0], baselineOf(bank)); return console.log(`applied ${args[0]} (overlay only; data/ untouched)`); }
    case 'rollback': { const r = rollback(CAL, args[0] ?? null); return console.log(`rolled back ${r.removed.join(', ')}`); }
    case 'status': return console.log(JSON.stringify(loadRegistry(CAL), null, 2));
    case 'snapshot': {
      const model = loadModel();
      const snap = buildSnapshot(ROOT, { asOf: model.asOf });
      mkdirSync(assertWritable(path.dirname(SNAPSHOT)), { recursive: true });
      writeFileSync(assertWritable(SNAPSHOT), serializeSnapshot(snap));
      return console.log(`wrote rarity/snapshot/bank-signals.json: ${snap.items.length} answers, hash ${snap.hash}`);
    }
    case 'calibrate': {
      const model = loadModel();
      const cal = calibrate(readSnapshot(SNAPSHOT), model);
      const ex = JSON.parse(readFileSync(path.join(RARITY, 'config/calibration-examples.json'), 'utf8'));
      cal.examples = Object.fromEntries(Object.entries(ex.groups).map(([g, list]) => [g, examples(cal, list)]));
      mkdirSync(assertWritable(OUT), { recursive: true });
      writeFileSync(assertWritable(path.join(OUT, 'kalibrasyon.json')), JSON.stringify(cal, null, 1) + '\n');
      const { rows, byCategory, disagreements, unfair, ...head } = cal;
      return console.log(JSON.stringify(head, null, 1));
    }
    case 'build-runtime': {
      const model = loadModel();
      const text = serializeRuntime(buildRuntime(readSnapshot(SNAPSHOT), model));
      const d = JSON.parse(text);
      if (args.includes('--check')) {
        let cur = null; try { cur = readFileSync(RUNTIME, 'utf8'); } catch {}
        if (cur !== text) { console.error(`data/rarity/experimental.json is stale (expected ${d.datasetVersion}); run: npm run build:rarity`); process.exit(1); }
        return console.log(`data/rarity/experimental.json up to date (${d.datasetVersion})`);
      }
      mkdirSync(assertWritable(path.dirname(RUNTIME), { allowRuntime: true }), { recursive: true });
      writeFileSync(assertWritable(RUNTIME, { allowRuntime: true }), text);
      return console.log(`wrote data/rarity/experimental.json ${d.datasetVersion}: ${d.counts.entries} answers, ${d.counts.modelTier} with a model tier, ${(text.length / 1024).toFixed(0)} KB`);
    }
    default:
      console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 17).join('\n'));
  }
}
main();
