#!/usr/bin/env node
// Builds data/manifest.json and data/questions/*.json from tools/bank-src/*.mjs.
//
// Authoring format (one module per category, default export):
//   { id, name, icon, order, questions: [{ id, prompt, setType, pattern, answers: `...`, notes?, s?, ... }] }
//
// `answers` is a string of items separated by ";" or newlines, listed from the answer
// we estimate most players would give to the one we estimate fewest would give:
//     İstanbul | İst =140 ; Ankara ; İzmir
//   - "|" separates aliases, the first spelling is canonical
//   - "=N" optionally overrides the item's raw weight (the top item's default is 100)
// Raw weights default to a Zipf curve over the order: 100 / (rank ^ s).
// Weights are then scaled to percentages that sum to 100.
//
// THESE ARE EDITORIAL ESTIMATES, NOT SURVEY DATA. Every question is written with
// popSource: "estimate", and the UI labels every number accordingly.
//
// ANCHORED VALUES. The Zipf curve depends on the list's length and on each item's position,
// so appending one answer would silently re-scale every other answer's pop (and possibly its
// tier and points). tools/bank-src/pop-lock.json freezes the published pop of every existing
// answer (question id + answer text). When the lock is present:
//   - an answer in the lock keeps its locked pop, whatever the list around it looks like;
//   - a new answer must carry an explicit value: "~T4" (a tier estimate, pop null) or "%2.5"
//     (an explicit pop); a curve-derived value is refused;
//   - nothing is re-normalised.
//   node tools/build-bank.mjs                 build into data/ (respects the lock)
//   node tools/build-bank.mjs --out=DIR       build into another directory
//   node tools/build-bank.mjs --write-lock    (re)write the lock from the current data/ bank

import { readdir, writeFile, mkdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'tools', 'bank-src');
const defaultOut = path.join(root, 'data');

// Steeper curves for mid-sized sets: in a 30-item list the last items should be
// answers fewer than 1 in 200 players would give (Hadal), as in real recall data.
function defaultExponent(n) {
  if (n <= 12) return 1.35;
  if (n <= 45) return 1.3;
  return 1.15;
}

export function parseAnswers(str) {
  return str
    .split(/[;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((item) => {
      let weight = null, tier = null, pct = null;
      const m = item.match(/\s*=\s*([\d.]+)\s*$/);
      if (m) {
        weight = Number(m[1]);
        item = item.slice(0, m.index);
      }
      const t = item.match(/\s*~T([1-6])\s*$/);
      if (t) { tier = Number(t[1]); item = item.slice(0, t.index); }
      const p = item.match(/\s*%([\d.]+)\s*$/);
      if (p) { pct = Number(p[1]); item = item.slice(0, p.index); }
      const [text, ...aliases] = item.split('|').map((s) => s.trim()).filter(Boolean);
      return { text, aliases, weight, tier, pct };
    });
}

/** Lock: { questions: { [qid]: { [answerText]: pop } } } */
export function lockFromBank(questions) {
  const out = {};
  for (const q of [...questions].sort((a, b) => (a.id < b.id ? -1 : 1))) out[q.id] = Object.fromEntries(q.answers.filter((a) => a.pop != null).map((a) => [a.text, a.pop]));
  return { format: 'nadir-pop-lock/1', note: 'Published editorial pop of every existing answer. Frozen so that adding answers never re-scales existing ones. Regenerate only on purpose: node tools/build-bank.mjs --write-lock', questions: out };
}

export function toPercentages(items, s) {
  const raw = items.map((it, i) => (it.weight ?? 100 / Math.pow(i + 1, s)));
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((w) => Math.max(0.01, Math.floor((10000 * w) / sum) / 100));
}

export function buildQuestion(q, lock = null) {
  const items = parseAnswers(q.answers);
  const pcts = toPercentages(items, q.s ?? defaultExponent(items.length));
  const notes = q.notes || {};
  const locked = lock?.questions?.[q.id] ?? null;
  const answers = items.map((it, i) => {
    let pop = pcts[i], estimate = null;
    if (locked && Object.hasOwn(locked, it.text)) pop = locked[it.text];
    else if (it.tier) { pop = null; estimate = { tier: it.tier, basis: 'editorial-tier' }; }
    else if (it.pct != null) pop = it.pct;
    else if (locked) throw new Error(`${q.id}: new answer "${it.text}" needs an explicit value (~T1..~T6 or %N); the curve would depend on the list length`);
    const a = { text: it.text, aliases: it.aliases, pop };
    if (estimate) a.estimate = estimate;
    if (notes[it.text]) a.note = notes[it.text];
    return a;
  });
  for (const k of Object.keys(notes)) {
    if (!items.some((it) => it.text === k)) throw new Error(`${q.id}: note for unknown answer "${k}"`);
  }
  const out = {
    id: q.id,
    prompt: q.prompt,
    setType: q.setType,
    pattern: q.pattern || null,
    popSource: 'estimate',
  };
  for (const k of ['info', 'suffixes', 'ignoreWords', 'ordinals', 'hints']) if (q[k] !== undefined) out[k] = q[k];
  out.answers = answers;
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const outArg = args.find((a) => a.startsWith('--out='));
  const outDir = outArg ? path.resolve(outArg.slice(6)) : defaultOut;
  const lockFile = path.join(srcDir, 'pop-lock.json');
  if (args.includes('--write-lock')) {
    const { loadBank } = await import('./check-bank.mjs');
    const bank = await loadBank();
    await writeFile(lockFile, JSON.stringify(lockFromBank(bank.questions), null, 1) + '\n');
    console.log(`wrote ${path.relative(root, lockFile)} (${bank.questions.length} questions)`);
    return;
  }
  const lock = existsSync(lockFile) ? JSON.parse(await readFile(lockFile, 'utf8')) : null;
  const files = (await readdir(srcDir)).filter((f) => f.endsWith('.mjs') && f !== 'gazetteer.mjs').sort();
  const cats = [];
  await mkdir(path.join(outDir, 'questions'), { recursive: true });
  for (const f of files) {
    const mod = (await import(pathToFileURL(path.join(srcDir, f)))).default;
    const questions = mod.questions.map((q) => buildQuestion(q, lock));
    const file = `${mod.id}.json`;
    await writeFile(path.join(outDir, 'questions', file), JSON.stringify({ category: mod.id, questions }, null, 1) + '\n');
    cats.push({ id: mod.id, name: mod.name, icon: mod.icon, order: mod.order ?? 99, file, count: questions.length });
  }
  cats.sort((a, b) => a.order - b.order);
  const manifest = {
    version: 1,
    popSource: 'estimate',
    note: 'Popülerlik değerleri editör tahminidir; gerçek oyuncu verisi değildir.',
    categories: cats.map(({ order, ...c }) => c),
  };
  await writeFile(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');

  const gaz = (await import(pathToFileURL(path.join(srcDir, 'gazetteer.mjs')))).default;
  await writeFile(path.join(outDir, 'gazetteer.json'), JSON.stringify({ entries: gaz }, null, 1) + '\n');

  const total = cats.reduce((s, c) => s + c.count, 0);
  console.log(`Built ${total} questions in ${cats.length} categories, ${gaz.length} gazetteer entries${lock ? ' (pop lock applied)' : ''} -> ${path.relative(root, outDir) || '.'}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
