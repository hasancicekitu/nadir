// Content store (JSON in git-friendly files, one record per line, sorted by id).
//   entities/<type>.jsonl         shared entity records (all questions)
//   memberships/<question>.jsonl  first line: header; then one candidate per line
//   decisions/<question>.jsonl    append-only editorial decisions (never rewritten)

import { appendFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const readLines = async (file) => {
  try { return (await readFile(file, 'utf8')).split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l)); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
};
const byId = (a, b) => (a.key || a.id || a.entityId).localeCompare(b.key || b.id || b.entityId);

export function createStore(root) {
  const dir = (d) => path.join(root, d);
  return {
    root,
    async loadEntities() {
      const out = new Map();
      let files = [];
      try { files = (await readdir(dir('entities'))).filter((f) => f.endsWith('.jsonl')); } catch { /* empty store */ }
      for (const f of files.sort()) for (const r of await readLines(path.join(dir('entities'), f))) out.set(r.id, r);
      return out;
    },
    async saveEntities(map) {
      await mkdir(dir('entities'), { recursive: true });
      const byType = new Map();
      for (const r of map.values()) {
        if (!byType.has(r.type)) byType.set(r.type, []);
        byType.get(r.type).push(r);
      }
      const existing = new Set((await readdir(dir('entities'))).filter((f) => f.endsWith('.jsonl')));
      for (const [type, list] of byType) {
        await writeFile(path.join(dir('entities'), `${type}.jsonl`), list.sort(byId).map((r) => JSON.stringify(r)).join('\n') + '\n');
        existing.delete(`${type}.jsonl`);
      }
      // a type file whose records all moved to another type is emptied, not deleted
      for (const f of existing) await writeFile(path.join(dir('entities'), f), '');
    },
    async loadMembership(questionId) {
      const lines = await readLines(path.join(dir('memberships'), `${questionId}.jsonl`));
      if (!lines.length) return null;
      const [header, ...candidates] = lines;
      return { ...header, candidates };
    },
    async saveMembership(questionId, { candidates, ...header }) {
      await mkdir(dir('memberships'), { recursive: true });
      const body = [JSON.stringify(header), ...candidates.slice().sort(byId).map((c) => JSON.stringify(c))].join('\n') + '\n';
      await writeFile(path.join(dir('memberships'), `${questionId}.jsonl`), body);
    },
    async readDecisions(questionId) {
      return readLines(path.join(dir('decisions'), `${questionId}.jsonl`));
    },
    /** Append only. A decision whose id is already logged is skipped. */
    async appendDecisions(questionId, decisions) {
      const known = new Set((await this.readDecisions(questionId)).map((d) => d.id));
      const fresh = decisions.filter((d) => !known.has(d.id));
      if (!fresh.length) return [];
      await mkdir(dir('decisions'), { recursive: true });
      await appendFile(path.join(dir('decisions'), `${questionId}.jsonl`), fresh.map((d) => JSON.stringify(d)).join('\n') + '\n');
      return fresh;
    },
  };
}
