#!/usr/bin/env node
// Writes pipeline/questions/<id>.json for every question of a batch definition
// (pipeline/batches/<batch>.mjs). Prompt, setType and pattern come from the bank, so a config
// cannot drift from the question it expands; bankQuestionId links the existing answers.
// A batch with newQuestions: true (intl-v1) defines new questions: their prompt, set type and
// pattern come from the batch, bankQuestionId is null, and the id must not be a bank question.
//   node pipeline/tools/gen-batch.mjs expansion-v1 [--force]
import { writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadBank } from '../../tools/check-bank.mjs';
import { PIPELINE_DIR, checkQuestion } from '../core/config.mjs';

const [name, ...rest] = process.argv.slice(2);
if (!name) { console.error('usage: gen-batch.mjs <batch> [--force]'); process.exit(1); }
const batch = (await import(pathToFileURL(path.join(PIPELINE_DIR, 'batches', `${name}.mjs`)))).default;
const bank = await loadBank();
let written = 0, kept = 0;
for (const b of batch.questions) {
  // a batch of NEW questions (batch.newQuestions) defines prompt, set type and pattern itself;
  // pending questions (no reliable source) and reused hand-written configs write nothing
  if (batch.newQuestions && (b.status === 'pending' || b.reuseConfig)) continue;
  const q = batch.newQuestions ? null : bank.questions.find((x) => x.id === b.id);
  if (batch.newQuestions && bank.questions.some((x) => x.id === b.id)) throw new Error(`${b.id}: already a bank question`);
  if (!batch.newQuestions && !q) throw new Error(`${b.id}: not in the bank`);
  const def = q ?? b;
  const cfg = checkQuestion({
    id: b.id, bankQuestionId: q ? b.id : null, ...(q ? {} : { newQuestion: true }), batch: batch.id, prompt: def.prompt, category: def.category, origin: b.origin ?? 'tr',
    setType: def.setType, pattern: def.pattern, profile: b.profile, ruleVersion: 1,
    sources: b.sources,
    support: [
      { path: 'titles.trwiki', weight: 0.05, detail: 'Türkçe Vikipedi maddesi var' },
      { path: 'labels.tr', weight: 0.05, detail: 'Türkçe etiket var' },
    ],
    rules: b.rules ?? [],
    ...(b.names ? { names: b.names } : {}),
  });
  const file = path.join(PIPELINE_DIR, 'questions', `${b.id}.json`);
  const text = JSON.stringify(cfg, null, 2) + '\n';
  if (existsSync(file) && !rest.includes('--force') && (await readFile(file, 'utf8')) !== text) { kept++; console.log(`kept (hand-edited): ${b.id}`); continue; }
  await writeFile(file, text); written++;
}
console.log(`${batch.id}: ${written} configs written, ${kept} kept`);
