// Source adapter registry. A new data source is one module with
//   discover(client, sourceConfig, { today, baseDir }) -> Observation[]
// where Observation = { qid|null, title?, wiki?, names?, facts, retrievedAt }.
// Register it here and refer to it by name from a question config ("adapter": "…").

import * as wikidata from './wikidata.mjs';
import * as wikipedia from './wikipedia.mjs';
import * as editorial from './editorial.mjs';

export const ADAPTERS = { wikidata, wikipedia, editorial };

export function adapterFor(name) {
  const a = ADAPTERS[name];
  if (!a) throw new Error(`unknown source adapter "${name}" (known: ${Object.keys(ADAPTERS).join(', ')})`);
  return a;
}
