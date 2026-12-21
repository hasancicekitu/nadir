#!/usr/bin/env node
// Task 6B: measured lexical signal for the everyday concept registry.
//
// Reads a Turkish word-frequency list (one "word count" pair per line) and writes, for every
// single-word concept of pipeline/everyday/registry, how often its canonical name occurs as a
// whole word. This is the only measured input of everyday rarity and it is deliberately weak:
// scoring.json caps its effect at a few points (never a whole tier on its own).
//
//   node pipeline/tools/everyday-lexical.mjs [--freq=pipeline/cache/everyday/tr_50k.txt]
//
// Source used: hermitdave/FrequencyWords, content/2018/tr/tr_50k.txt (OpenSubtitles 2018,
// Turkish; code MIT, word lists CC BY-SA 4.0). The list is cached under pipeline/cache (not
// committed); only the small derived file pipeline/everyday/signals/lexical-tr.json is kept.
//
// Limits, stated in the output too:
//  - subtitles are conversational, so household words are well covered but brand-like or
//    regional words are not;
//  - only the base form is counted ("tabak", not "tabağı"), so counts are lower bounds;
//  - multi-word concepts ("Diş fırçası") and words outside the top 50,000 get count null, which
//    means UNMEASURED and contributes 0, never "rare".

import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRegistry } from '../../tools/everyday.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const freqFile = path.resolve(ROOT, arg('freq', 'pipeline/cache/everyday/tr_50k.txt'));
const regDir = path.join(ROOT, 'pipeline/everyday/registry');
const out = path.join(ROOT, 'pipeline/everyday/signals/lexical-tr.json');

const lower = (s) => s.toLocaleLowerCase('tr-TR');
const freq = new Map();
for (const line of readFileSync(freqFile, 'utf8').split('\n')) {
  const m = line.trim().match(/^(\S+)\s+(\d+)$/);
  if (m) freq.set(m[1], Number(m[2]));
}
const reg = parseRegistry(readdirSync(regDir).filter((f) => f.endsWith('.txt')).sort()
  .map((f) => ({ name: f, text: readFileSync(path.join(regDir, f), 'utf8') })));
if (reg.errors.length) { console.error(reg.errors.join('\n')); process.exit(1); }

const concepts = {};
let measured = 0, multi = 0, absent = 0;
for (const [id, c] of [...reg.concepts].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
  const w = lower(c.name.trim());
  if (/\s/.test(w)) { multi++; continue; }
  const n = freq.get(w);
  if (n == null) { absent++; concepts[id] = { word: w, count: null }; continue; }
  measured++;
  concepts[id] = { word: w, count: n };
}
const doc = {
  source: {
    name: 'hermitdave/FrequencyWords, content/2018/tr/tr_50k.txt',
    corpus: 'OpenSubtitles 2018 (Turkish subtitles)',
    license: 'word lists CC BY-SA 4.0; code MIT',
    url: 'https://github.com/hermitdave/FrequencyWords',
    entries: freq.size,
  },
  method: 'Whole-word count of the lowercased canonical name of single-word concepts. Base form only; multi-word concepts are not measured; a word outside the list has count null (unmeasured, contributes 0).',
  stats: { concepts: reg.concepts.size, measured, absent, multiWordNotMeasured: multi },
  concepts,
};
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(doc, null, 1) + '\n');
console.log(`lexical: ${measured} measured, ${absent} single-word not in list, ${multi} multi-word -> ${path.relative(ROOT, out)}`);
