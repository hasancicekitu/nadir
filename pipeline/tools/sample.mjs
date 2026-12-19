#!/usr/bin/env node
// Reproducible random sample of staged (automatically validated or approved) candidates,
// for a human quality check. Same seed + same staging output = same sample.
//
//   node pipeline/tools/sample.mjs [--seed=nadir-qc-1] [--n=muz-grammy:60,spor-futbolcu:30,sin-pixar:32]
//
// Prints each sampled candidate with the evidence a checker needs (sources, Wikipedia
// titles, key facts). Reads pipeline/out/staging and pipeline/content (run the pipeline first).

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { seededRng, shuffleWith } from '../../pilot/tools/lib/field-forms.mjs';
import { PIPELINE_DIR } from '../core/config.mjs';
import { createStore } from '../core/store.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const seed = args.seed || 'nadir-qc-1';
const sizes = Object.fromEntries((args.n || 'muz-grammy:60,spor-futbolcu:30,sin-pixar:32').split(',').map((x) => x.split(':')).map(([k, v]) => [k, Number(v)]));

const store = createStore(path.join(PIPELINE_DIR, 'content'));
const entities = await store.loadEntities();
const fact = (e, k) => e?.facts?.[k]?.value;

for (const [id, n] of Object.entries(sizes)) {
  const staging = JSON.parse(await readFile(path.join(PIPELINE_DIR, 'out', 'staging', `${id}.json`), 'utf8'));
  const pool = staging.additions.slice().sort((a, b) => a.meta.entityId.localeCompare(b.meta.entityId));
  const sample = shuffleWith(seededRng(`${seed}:${id}`), pool).slice(0, n);
  console.log(`\n## ${id}: ${sample.length} of ${pool.length} staged (seed ${seed})\n`);
  sample.forEach((a, i) => {
    const e = entities.get(a.meta.entityId);
    const bits = [
      `sources ${a.meta.evidence.map((x) => x.source).join('+')}`,
      e?.titles?.enwiki ? `en: ${e.titles.enwiki}` : null,
      e?.titles?.trwiki ? `tr: ${e.titles.trwiki}` : null,
      fact(e, 'occupationKinds') ? `occ ${fact(e, 'occupationKinds').join('/')}` : null,
      e?.kinds ? `kinds ${e.kinds.join('/')}` : null,
      fact(e, 'born') ? `b. ${fact(e, 'born')}` : null,
      fact(e, 'released') ? `released ${fact(e, 'released')}` : null,
      fact(e, 'durationMin') ? `${Math.round(fact(e, 'durationMin'))} min` : null,
    ].filter(Boolean);
    console.log(`${String(i + 1).padStart(2)}. ${a.text}${a.aliases.length ? ` (${a.aliases.join(', ')})` : ''} · ${a.meta.entityId} · ${bits.join(' · ')}`);
  });
}
