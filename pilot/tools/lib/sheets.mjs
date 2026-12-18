// CSV sheets for humans: review decisions and recall ratings. Re-running the pipeline
// merges into an existing sheet and never overwrites what a person has typed.

import { readFile, writeFile } from 'node:fs/promises';

export function csvEscape(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(columns, rows) {
  return [columns.join(','), ...rows.map((r) => columns.map((c) => csvEscape(r[c])).join(','))].join('\n') + '\n';
}

export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') q = false;
      else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  if (!rows.length) return [];
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

export async function readCsv(file) {
  try { return parseCsv(await readFile(file, 'utf8')); } catch { return []; }
}

/**
 * Write `rows` keyed by `key`, keeping the human-owned columns from the old file.
 * Rows that disappeared from the pipeline but carry human input are kept, marked.
 */
export async function mergeWrite(file, columns, rows, { key, humanColumns }) {
  const old = new Map((await readCsv(file)).map((r) => [r[key], r]));
  const out = rows.map((r) => {
    const prev = old.get(r[key]);
    const merged = { ...r };
    if (prev) for (const h of humanColumns) if (prev[h]) merged[h] = prev[h];
    return merged;
  });
  const present = new Set(rows.map((r) => r[key]));
  for (const [k, prev] of old) {
    if (!present.has(k) && humanColumns.some((h) => prev[h])) out.push({ ...prev, note: 'no longer produced by the pipeline' });
  }
  await writeFile(file, toCsv(columns, out));
  return out;
}

/** Deterministic shuffle by id, so raters do not see candidates in signal order. */
export function stableShuffle(items, idOf, salt = 'nadir-pilot') {
  const h = (s) => { let x = 2166136261; for (const ch of salt + s) { x ^= ch.codePointAt(0); x = Math.imul(x, 16777619) >>> 0; } return x; };
  return items.slice().sort((a, b) => h(idOf(a)) - h(idOf(b)));
}
