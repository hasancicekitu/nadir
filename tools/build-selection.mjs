#!/usr/bin/env node
// Question-selection metadata (Task 7): pipeline/selection/questions.txt -> <bank>/selection.json.
//
// The source is a hand-reviewed table, one line per question (see its header). This tool checks it
// against a bank and writes the runtime copy next to the bank's questions:
//   - every bank question has exactly one row, and every row names a bank question;
//   - values are in range; related tags name a known subcategory or topic (typos fail);
//   - content scope agrees with the scope already recorded in the question's meta (6A/6B);
//   - rotation: a question the bank flags as unsuitable for competitive rotation
//     (meta.competitiveRotation.suitable === false, Task 6A.1) can only be eligible with an explicit
//     "evet: <gerekçe>" override. It is never re-enabled silently.
//
//   node tools/build-selection.mjs                 # staging/bank
//   node tools/build-selection.mjs --bank=<dir> [--check]
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBank } from './check-bank.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SOURCE = path.join(ROOT, 'pipeline/selection/questions.txt');
export const SCOPES = ['turkey', 'international', 'everyday'];
/** Everyday sub-kinds (Task 7 final): the in-game everyday share is split over these. */
export const EVERYDAY_KINDS = ['association', 'factual', 'brand'];
/** The bank batch that holds the Task 6B association questions: `association` must match it exactly. */
const ASSOCIATION_BATCH = 'everyday-v1';
const COLS = ['id', 'scope', 'topic', 'subcategory', 'related', 'pool', 'access', 'specialist', 'creative', 'rotation'];

/** Parse the table. Returns { rows, errors }. */
export function parseSelection(text) {
  const rows = [], errors = [];
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const at = `questions.txt:${i + 1}`;
    const cells = line.split('|').map((s) => s.trim());
    if (cells.length !== COLS.length) { errors.push(`${at}: ${cells.length} sütun, ${COLS.length} bekleniyor`); return; }
    const r = Object.fromEntries(COLS.map((c, k) => [c, cells[k]]));
    const int = (c, lo, hi) => {
      const v = Number(r[c]);
      if (!Number.isInteger(v) || v < lo || v > hi) errors.push(`${at}: ${r.id} ${c}=${r[c]} (${lo}-${hi} olmalı)`);
      return v;
    };
    if (!/^[a-z0-9-]+$/.test(r.id)) errors.push(`${at}: geçersiz kimlik "${r.id}"`);
    const [scope, kind = null] = r.scope.split('/');
    r.scope = scope;
    if (!SCOPES.includes(r.scope)) errors.push(`${at}: ${r.id} scope=${r.scope}`);
    if (scope === 'everyday' && !EVERYDAY_KINDS.includes(kind)) errors.push(`${at}: ${r.id} gündelik soruda tür gerekli (everyday/${EVERYDAY_KINDS.join('|')})`);
    if (scope !== 'everyday' && kind) errors.push(`${at}: ${r.id} tür yalnız gündelik sorularda kullanılır`);
    for (const c of ['topic', 'subcategory']) if (!/^[a-z0-9-]+$/.test(r[c])) errors.push(`${at}: ${r.id} ${c}="${r[c]}"`);
    const related = r.related ? r.related.split(',').map((s) => s.trim()).filter(Boolean) : [];
    let rotation = { eligible: true };
    const rot = r.rotation;
    if (rot) {
      const m = /^(hayır|evet):\s*(.+)$/.exec(rot);
      if (!m) errors.push(`${at}: ${r.id} rotation="${rot}" ("hayır: gerekçe" ya da "evet: gerekçe")`);
      else rotation = m[1] === 'hayır' ? { eligible: false, reason: m[2] } : { eligible: true, override: m[2] };
    }
    rows.push({ id: r.id, at, scope: r.scope, kind, topic: r.topic, subcategory: r.subcategory, related, pool: r.pool || null,
      access: int('access', 1, 3), specialist: int('specialist', 0, 2), creative: int('creative', 1, 3), rotation });
  });
  return { rows, errors };
}

/** Check parsed rows against a bank's questions. Returns { meta, errors, summary }. */
export function validateSelection(rows, questions) {
  const errors = [];
  const byId = new Map();
  for (const r of rows) {
    if (byId.has(r.id)) errors.push(`${r.at}: ${r.id} iki kez (${byId.get(r.id).at})`);
    else byId.set(r.id, r);
  }
  const bankIds = new Set(questions.map((q) => q.id));
  for (const r of rows) if (!bankIds.has(r.id)) errors.push(`${r.at}: ${r.id} bankada yok`);
  const known = new Set(rows.flatMap((r) => [r.subcategory, r.topic]));
  for (const r of rows) for (const t of r.related) if (!known.has(t)) errors.push(`${r.at}: ${r.id} related "${t}" bilinen bir alt konu ya da konu değil`);
  const meta = {};
  for (const q of questions) {
    const r = byId.get(q.id);
    if (!r) { errors.push(`${q.id}: seçim metaverisi yok`); continue; }
    if (q.meta?.contentScope && q.meta.contentScope !== r.scope) errors.push(`${q.id}: scope ${r.scope}, soru metaverisinde ${q.meta.contentScope}`);
    // the association quota must count the real Task 6B association questions, nothing else
    const isAssoc = q.meta?.batch === ASSOCIATION_BATCH;
    if (isAssoc && r.kind !== 'association') errors.push(`${q.id}: Görev 6B çağrışım sorusu; tür everyday/association olmalı`);
    if (!isAssoc && r.kind === 'association') errors.push(`${q.id}: Görev 6B çağrışım sorusu değil; everyday/association olamaz`);
    const flagged = q.meta?.competitiveRotation?.suitable === false;
    if (flagged && r.rotation.eligible && !r.rotation.override) {
      errors.push(`${q.id}: bankada rekabetçi rotasyona uygun değil işaretli; rotasyona almak için açık "evet: gerekçe" gerekir`);
    }
    const { at, id, ...m } = r;
    meta[q.id] = { ...m, category: q.category };
  }
  const n = (f) => Object.values(meta).filter(f).length;
  const summary = {
    questions: Object.keys(meta).length,
    scope: Object.fromEntries(SCOPES.map((s) => [s, n((m) => m.scope === s)])),
    eligible: Object.fromEntries(SCOPES.map((s) => [s, n((m) => m.scope === s && m.rotation.eligible)])),
    everydayKinds: Object.fromEntries(EVERYDAY_KINDS.map((k) => [k, n((m) => m.kind === k && m.rotation.eligible)])),
    ineligible: Object.entries(meta).filter(([, m]) => !m.rotation.eligible).map(([id]) => id),
  };
  return { meta, errors, summary };
}

/** Build the runtime file for a bank directory. Returns { file, errors, summary }. */
export async function buildSelection(bankDir, { write = true, sourceFile = SOURCE } = {}) {
  const text = await readFile(sourceFile, 'utf8');
  const { rows, errors: pe } = parseSelection(text);
  const bank = await loadBank(bankDir);
  const { meta, errors: ve, summary } = validateSelection(rows, bank.questions);
  const errors = [...pe, ...ve];
  // one line per question keeps the runtime copy reviewable in a diff
  const body = Object.entries(meta).map(([id, m]) => `  ${JSON.stringify(id)}: ${JSON.stringify(m)}`).join(',\n');
  const head = { format: 'nadir-selection/1', source: 'pipeline/selection/questions.txt', sourceSha256: createHash('sha256').update(text).digest('hex').slice(0, 16), summary };
  const file = `{\n${Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')},\n  "questions": {\n${body.replace(/^ {2}/gm, '    ')}\n  }\n}\n`;
  if (write && !errors.length) await writeFile(path.join(bankDir, 'selection.json'), file);
  return { file, errors, summary };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
  const bankDir = path.resolve(ROOT, args.bank ?? 'staging/bank');
  const { errors, summary, file } = await buildSelection(bankDir, { write: !('check' in args) });
  for (const e of errors) console.error('HATA', e);
  console.log(JSON.stringify(summary));
  if (errors.length) process.exit(1);
  if ('check' in args) {
    const cur = await readFile(path.join(bankDir, 'selection.json'), 'utf8').catch(() => null);
    if (cur !== file) { console.error('selection.json kaynakla aynı değil: node tools/build-selection.mjs'); process.exit(1); }
    console.log('selection.json güncel');
  } else console.log('yazıldı:', path.relative(ROOT, path.join(bankDir, 'selection.json')));
}
