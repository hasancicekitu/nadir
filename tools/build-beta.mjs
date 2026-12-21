#!/usr/bin/env node
// Build the shareable beta (Task 8, Nadir V0.2) into beta/dist: ONLY the files needed to play.
//
//   node tools/build-beta.mjs [--out=beta/dist] [--app=0.2.0-beta.1] [--list]
//
// What goes in: index.html (beta profile, noindex, preloads), css/, fonts/, the JavaScript
// modules reachable from src/main.js (developer views excluded), the staging bank under a
// content-hashed folder, the experimental rarity dataset, robots.txt, _headers, 404.html.
// What stays out: research, pipeline outputs, reports, review queues, staging/meta, the
// production bank, tests, tools, the backend source, anything not reachable from the game.
//
// The bank is not changed: answers, values and tiers are copied as they are. Two size-only
// transformations: JSON is written without indentation, and each question's editorial `meta`
// block (sources, verification notes; never read by the game) is left out. Every build verifies
// that every answer of every question is byte-for-byte the same as in staging/bank.

import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join, relative, resolve, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const OUT = resolve(ROOT, args.out ?? 'beta/dist');
const APP = String(args.app ?? '0.2.0-beta.1');
const BANK = join(ROOT, 'staging/bank');
const DATASET = join(ROOT, 'data/rarity/experimental.json');

// Expected content (Task 8 brief): fail the build if the bank is not the approved one.
export const EXPECT = { questions: 231, answers: 30796, eligible: 226 };
// Never shipped, even if something starts importing them.
const NEVER = [/^src\/ui\/dev\.js$/, /^staging\/meta\//, /^pipeline\//, /^pilot\//, /^rarity\//, /RAPOR/i, /\.md$/];

const sha = (buf, n = 12) => createHash('sha256').update(buf).digest('hex').slice(0, n);
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const fail = (msg) => { console.error(`build-beta: ${msg}`); process.exit(1); };

function answerKey(text) { // same as src/data/experimentalRarity.js
  let h = 0x811c9dc5;
  for (const ch of String(text).normalize('NFC')) {
    const c = ch.codePointAt(0);
    h ^= c & 0xff; h = Math.imul(h, 0x01000193);
    if (c > 0xff) { h ^= c >>> 8; h = Math.imul(h, 0x01000193); }
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Read the staging bank and check it is the approved content. */
export function loadBank(dir = BANK) {
  const manifest = readJson(join(dir, 'manifest.json'));
  const files = manifest.categories.map((c) => ({ file: c.file, data: readJson(join(dir, 'questions', c.file)) }));
  const selection = readJson(join(dir, 'selection.json'));
  const gazetteer = readJson(join(dir, 'gazetteer.json'));
  const questions = files.flatMap((f) => f.data.questions);
  const answers = questions.reduce((s, q) => s + q.answers.length, 0);
  const eligible = Object.values(selection.questions).filter((m) => m.rotation?.eligible).length;
  const problems = [];
  if (questions.length !== EXPECT.questions) problems.push(`${questions.length} questions, expected ${EXPECT.questions}`);
  if (answers !== EXPECT.answers) problems.push(`${answers} answers, expected ${EXPECT.answers}`);
  if (eligible !== EXPECT.eligible) problems.push(`${eligible} rotation-eligible, expected ${EXPECT.eligible}`);
  for (const q of questions) {
    if (!selection.questions[q.id]) problems.push(`${q.id}: no selection metadata`);
    const keys = new Map();
    for (const a of q.answers) {
      const k = answerKey(a.text);
      if (keys.has(k) && keys.get(k) !== a.text) problems.push(`${q.id}: canonical answer id collision ${k} (${keys.get(k)} / ${a.text})`);
      keys.set(k, a.text);
    }
  }
  return { manifest, files, selection, gazetteer, questions, answers, eligible, problems };
}

/** Bank files as shipped: same data, no indentation, question `meta` left out. */
export function shippedQuestionFile(data) {
  return { ...data, questions: data.questions.map(({ meta, ...q }) => q) };
}

/**
 * JavaScript modules reachable from an entry (static and dynamic imports). A module on the NEVER
 * list may only be reached by a dynamic import (the developer views, loaded on localhost ?dev
 * only): it is then left out. Reached by a static import, it is an error.
 */
export function moduleGraph(entry = 'src/main.js', root = ROOT) {
  const seen = new Set();
  const skipped = new Set();
  const walk = (rel, dynamic) => {
    if (NEVER.some((r) => r.test(rel))) {
      if (!dynamic) fail(`${rel} must not ship but is statically imported`);
      skipped.add(rel);
      return;
    }
    if (seen.has(rel)) return;
    seen.add(rel);
    const src = readFileSync(join(root, rel), 'utf8');
    const re = /(?:import|export)\s[^'"]*?from\s*['"](\.{1,2}\/[^'"]+)['"]|import\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g;
    for (const m of src.matchAll(re)) walk(posix.normalize(posix.join(posix.dirname(rel), m[1] ?? m[2])), !!m[2]);
  };
  walk(entry, false);
  return Object.assign([...seen], { skipped: [...skipped] });
}

let OUTDIR = OUT;
function write(rel, content) {
  const p = join(OUTDIR, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, content);
  return p;
}

function headersFile() {
  const csp = ["default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "font-src 'self'",
    "connect-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'"].join('; ');
  return `# Cloudflare Pages response headers for the Nadir V0.2 beta (generated by tools/build-beta.mjs).
# Every page: not indexed, no referrer, no third-party anything.
/*
  X-Robots-Tag: noindex, nofollow, noarchive
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()
  Content-Security-Policy: ${csp}

# Content-hashed folders never change: cache for a year.
/bank/*
  Cache-Control: public, max-age=31536000, immutable
/rarity/*
  Cache-Control: public, max-age=31536000, immutable
/fonts/*
  Cache-Control: public, max-age=2592000
`;
}

function gitCommit() {
  try { return execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return null; }
}

export function build({ out = OUT, app = APP } = {}) {
  OUTDIR = out;
  const bank = loadBank();
  if (bank.problems.length) fail(`staging bank not as approved:\n  ${bank.problems.join('\n  ')}`);
  const dataset = readFileSync(DATASET);
  const ds = JSON.parse(dataset);
  if (ds.format !== 'nadir-rarity-runtime/1' || !ds.datasetVersion) fail('experimental rarity dataset unusable');

  // Content hash of the bank as served (and of its source, for traceability).
  const shipped = {
    'manifest.json': JSON.stringify(bank.manifest),
    'gazetteer.json': JSON.stringify(bank.gazetteer),
    'selection.json': JSON.stringify(bank.selection),
    ...Object.fromEntries(bank.files.map((f) => [`questions/${f.file}`, JSON.stringify(shippedQuestionFile(f.data))])),
  };
  const bankHash = sha(Object.keys(shipped).sort().map((k) => `${k}\n${shipped[k]}`).join('\n'));
  const rarityHash = sha(dataset);
  const bankDir = `bank/${bankHash}/`;
  const rarityFile = `rarity/${rarityHash}.json`;

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  // Modules: everything main.js reaches, except the build stamp (generated) and dev views.
  const modules = moduleGraph();
  for (const m of modules) if (m !== 'src/build-info.js') write(m, readFileSync(join(ROOT, m)));
  const buildInfo = {
    profile: 'beta', app, bank: `staging-${bankHash}`, bankUrl: `./${bankDir}`, rarityUrl: `./${rarityFile}`,
    rarityVersion: ds.datasetVersion, builtAt: new Date().toISOString().slice(0, 10), commit: gitCommit(),
  };
  write('src/build-info.js', `// Generated by tools/build-beta.mjs. Do not edit.\nexport const BUILD = ${JSON.stringify(buildInfo, null, 2)};\n`);

  for (const [rel, text] of Object.entries(shipped)) write(bankDir + rel, text);
  write(rarityFile, dataset);

  for (const f of readdirSync(join(ROOT, 'css'))) if (f.endsWith('.css')) write(`css/${f}`, readFileSync(join(ROOT, 'css', f)));
  for (const f of readdirSync(join(ROOT, 'fonts'))) if (/\.(woff2|txt)$/.test(f)) write(`fonts/${f}`, readFileSync(join(ROOT, 'fonts', f)));
  for (const f of readdirSync(join(ROOT, 'beta/static'))) copyFileSync(join(ROOT, 'beta/static', f), join(out, f));
  write('_headers', headersFile());

  // index.html: beta title, noindex, beta stylesheet, module and data preloads, old-browser note.
  let html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const rep = (from, to) => { if (!html.includes(from)) fail(`index.html: "${from}" not found`); html = html.replace(from, to); };
  rep('<title>Nadir</title>', '<title>Nadir · V0.2 Beta</title>\n<meta name="robots" content="noindex, nofollow, noarchive">\n<meta name="referrer" content="no-referrer">');
  rep('<link rel="stylesheet" href="css/screens.css">', '<link rel="stylesheet" href="css/screens.css">\n<link rel="stylesheet" href="css/beta.css">');
  const preloads = [
    ...modules.filter((m) => m !== 'src/main.js').map((m) => `<link rel="modulepreload" href="${m}">`),
    ...['manifest.json', 'selection.json', 'gazetteer.json', ...bank.files.map((f) => `questions/${f.file}`)]
      .map((f) => `<link rel="preload" href="${bankDir}${f}" as="fetch" type="application/json" crossorigin>`),
    `<link rel="preload" href="${rarityFile}" as="fetch" type="application/json" crossorigin>`,
  ];
  rep('<script type="module" src="src/main.js"></script>', `${preloads.join('\n')}\n<script type="module" src="src/main.js"></script>\n<script nomodule src="nomodule.js"></script>`);
  write('index.html', html);

  // Report: every shipped file with its size.
  const list = [];
  const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else list.push({ path: relative(out, p).split('\\').join('/'), bytes: statSync(p).size }); } };
  walk(out);
  list.sort((a, b) => a.path.localeCompare(b.path));
  return { out, build: buildInfo, files: list, totalBytes: list.reduce((s, f) => s + f.bytes, 0), questions: bank.questions.length, answers: bank.answers, eligible: bank.eligible };
}

/** --check: the shipped bank has exactly the staging answers (and only `meta` dropped). */
export function verify(out = OUT) {
  const info = readFileSync(join(out, 'src/build-info.js'), 'utf8');
  const bankUrl = /"bankUrl": "\.\/([^"]+)"/.exec(info)?.[1];
  if (!bankUrl) fail('build-info.js has no bankUrl');
  const src = loadBank();
  const problems = [];
  for (const f of src.files) {
    const shipped = readJson(join(out, bankUrl, 'questions', f.file));
    if (JSON.stringify(shipped) !== JSON.stringify(shippedQuestionFile(f.data))) problems.push(`${f.file} differs`);
    for (const [i, q] of shipped.questions.entries()) {
      if (JSON.stringify(q.answers) !== JSON.stringify(f.data.questions[i].answers)) problems.push(`${q.id}: answers differ`);
    }
  }
  for (const f of ['manifest.json', 'gazetteer.json', 'selection.json']) {
    if (JSON.stringify(readJson(join(out, bankUrl, f))) !== JSON.stringify(readJson(join(BANK, f)))) problems.push(`${f} differs`);
  }
  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = build();
  const problems = verify();
  if (problems.length) fail(`shipped bank differs from staging:\n  ${problems.join('\n  ')}`);
  const top = (re) => r.files.filter((f) => re.test(f.path)).reduce((s, f) => s + f.bytes, 0);
  console.log(`Beta built: ${relative(ROOT, r.out)}  (app ${r.build.app}, bank ${r.build.bank}, rarity ${r.build.rarityVersion})`);
  console.log(`  ${r.questions} questions, ${r.answers} answers, ${r.eligible} in rotation; answers identical to staging/bank`);
  console.log(`  ${r.files.length} files, ${(r.totalBytes / 1024).toFixed(0)} KB raw: bank ${(top(/^bank\//) / 1024).toFixed(0)} KB, rarity ${(top(/^rarity\//) / 1024).toFixed(0)} KB, js ${(top(/\.js$/) / 1024).toFixed(0)} KB, css ${(top(/\.css$/) / 1024).toFixed(0)} KB, fonts ${(top(/^fonts\//) / 1024).toFixed(0)} KB`);
  if (args.list) for (const f of r.files) console.log(`  ${String(f.bytes).padStart(9)}  ${f.path}`);
}
