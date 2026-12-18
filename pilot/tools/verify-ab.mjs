#!/usr/bin/env node
// Does the production matcher behave exactly like the pilot prototype with A + B on?
//
//   node pilot/tools/verify-ab.mjs                 production vs prototype A+B (must be 0)
//   node pilot/tools/verify-ab.mjs --vs-baseline   production vs frozen d137720 matcher
//                                                  (what A+B changed; informational, exit 0)
//
// Before A + B are implemented this lists the behaviour changes they will make (and
// exits 1). After they are implemented it must report 0 differences (exit 0).
// Inputs (~50,000, deterministic, no network): every answer and alias of every question,
// 3 single and 1 double typo per answer, the pilot's pending footballer names, and a
// spread of 300 answers of the whole bank typed into every question (known guard).
// Reads the bank and src/core/match.js only; writes nothing.
import { loadBank } from '../../tools/check-bank.mjs';
import { createMatcher } from '../../src/core/match.js';
import { createProposedMatcher } from './lib/match-proposal.mjs';
import { createMatcher as createBaseline } from './lib/match-baseline.mjs';
import { singleTypos, doubleTypos, spread } from './lib/matcher-sim.mjs';
import { loadOutsiders } from './matcher-lab.mjs';

const bank = await loadBank();
const args = { questions: bank.questions, gazetteer: bank.gazetteer };
const PROD = createMatcher(args);
const VS_BASELINE = process.argv.includes('--vs-baseline');
const AB = VS_BASELINE ? createBaseline(args) : createProposedMatcher({ ...args, options: { tokenGuard: true, neutralKnown: true } });
const OTHER = VS_BASELINE ? 'baseline d137720' : 'prototype A+B';

const sig = (r) => JSON.stringify([r.status, r.answerIndex ?? null, r.via ?? null, r.entity ?? null, r.desc ?? null, r.questions ?? null]);
const changes = new Map(); // "prod -> AB" -> count
const examples = [];
let n = 0;

function run(q, input) {
  n++;
  const p = PROD.check(q, input);
  const { why, ...a } = AB.check(q, input); // `why` is prototype-only diagnostics
  if (sig(p) === sig(a)) return;
  const k = VS_BASELINE ? `${a.status} -> ${p.status}` : `${p.status} -> ${a.status}`;
  changes.set(k, (changes.get(k) || 0) + 1);
  if (k !== 'known-wrong -> known-elsewhere' || examples.filter((e) => e.k === k).length < 3) {
    const [from, to] = VS_BASELINE ? [a, p] : [p, a];
    examples.push({ k, q: q.id, input, prod: from.matched ?? from.entity ?? '', ab: to.matched ?? to.entity ?? '' });
  }
}

for (const q of bank.questions) {
  for (const a of q.answers) {
    for (const s of [a.text, ...(a.aliases || [])]) run(q, s);
    for (const t of spread(singleTypos(a.text), 3)) run(q, t);
    for (const t of spread(doubleTypos(a.text), 1)) run(q, t);
  }
}
const futbolcu = bank.questions.find((q) => q.id === 'spor-futbolcu');
for (const { input } of (await loadOutsiders('spor-futbolcu')).inputs) run(futbolcu, input);
const everyAnswer = bank.questions.flatMap((q) => q.answers.map((a) => a.text));
for (const q of bank.questions) for (const t of spread(everyAnswer, 300)) run(q, t);

const diff = [...changes.values()].reduce((s, x) => s + x, 0);
console.log(`${n} inputs, ${diff} differ between production and ${OTHER}`);
for (const [k, c] of [...changes].sort((x, y) => y[1] - x[1])) console.log(`  ${k}: ${c}`);
for (const e of examples) console.log(`    ${e.k}  [${e.q}] "${e.input}"  ${e.prod || '·'} → ${e.ab || '·'}`);
process.exit(diff && !VS_BASELINE ? 1 : 0);
