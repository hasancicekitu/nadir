// Editorial source adapter: a curated JSON list kept in the repository, for domains
// Wikidata covers poorly (food, everyday culture) or for a domain-specific dataset
// converted offline (an official award list, a federation roster).
//
// File: { "source": "…", "retrievedAt": "YYYY-MM-DD", "entries": [ { "qid"?: "Q…", "name": "…", "aliases"?: [], "facts"?: {} } ] }

import { readFile } from 'node:fs/promises';
import path from 'node:path';

export async function discover(_client, src, { today, baseDir }) {
  const file = path.resolve(baseDir, src.file);
  const data = JSON.parse(await readFile(file, 'utf8'));
  if (!Array.isArray(data.entries)) throw new Error(`${src.id}: ${src.file} has no entries[]`);
  return data.entries.map((e, i) => {
    if (!e.name && !e.qid) throw new Error(`${src.id}: entry ${i} needs a name or a qid`);
    return {
      qid: /^Q\d+$/.test(e.qid || '') ? e.qid : null,
      title: e.name || null,
      names: { tr: e.name || null, aliases: e.aliases || [] },
      facts: { ...(e.facts || {}) },
      retrievedAt: data.retrievedAt || today,
      sourceLabel: data.source || src.file,
    };
  });
}
