// Stable entity identifiers. An id names an entity, never a question or a position in a list.
//   wd:Q…              a Wikidata item (preferred)
//   ed:<type>/<slug>   an editorial entity with no Wikidata item (slug from its name)

import { normalize, fold } from '../../src/core/match.js';

export const wdId = (qid) => `wd:${qid}`;
export const isWd = (id) => typeof id === 'string' && /^wd:Q\d+$/.test(id);
export const qidOf = (id) => (isWd(id) ? id.slice(3) : null);

/** Turkish-aware slug: "Kayıp Balık Nemo" -> "kayip-balik-nemo". */
export function slugify(s) {
  return fold(normalize(s)).replace(/[^a-z0-9 ]/g, '').trim().replace(/\s+/g, '-');
}

export function edId(type, name) {
  const slug = slugify(name);
  if (!slug) throw new Error(`cannot build an editorial id from "${name}"`);
  return `ed:${type}/${slug}`;
}

export const isEd = (id) => typeof id === 'string' && /^ed:[a-z-]+\/[a-z0-9-]+$/.test(id);
export const isEntityId = (id) => isWd(id) || isEd(id);
