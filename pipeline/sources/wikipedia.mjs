// Wikipedia source adapter: category membership on any Wikipedia, read through the
// Wikidata Query Service MediaWiki API bridge. Nothing is requested from wikipedia.org
// directly; the query service returns each page with its Wikidata item (if any).
// Article text is never stored (CC BY-SA): only titles and item ids.

import { sparql } from '../../pilot/tools/lib/wikidata.mjs';

export const WIKIS = { trwiki: 'tr.wikipedia.org', enwiki: 'en.wikipedia.org' };
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

export function categoryQuery(host, category, type) {
  const page = type === 'page';
  return `SELECT ?title${page ? ' ?item' : ''} WHERE {
  SERVICE wikibase:mwapi {
    bd:serviceParam wikibase:endpoint "${host}"; wikibase:api "Generator";
      mwapi:generator "categorymembers"; mwapi:gcmtitle "${esc(category)}"; mwapi:gcmlimit "max"; mwapi:gcmtype "${type}" .
    ?title wikibase:apiOutput mwapi:title .${page ? '\n    ?item wikibase:apiOutputItem mwapi:item .' : ''}
  }
}`;
}

/**
 * Pages of a category and its subcategories down to `depth` (shallowest wins).
 * src: { wiki: 'trwiki'|'enwiki', category, depth?, excludeSubcategories?: string[] }
 * @returns observations [{ qid|null, title, facts: { category, depth }, retrievedAt }]
 */
export async function discover(client, src, { today }) {
  const host = WIKIS[src.wiki];
  if (!host) throw new Error(`${src.id}: unknown wiki ${src.wiki} (known: ${Object.keys(WIKIS).join(', ')})`);
  const exclude = new Set(src.excludeSubcategories || []);
  const seenCats = new Set([src.category]);
  const seenTitles = new Set();
  const out = [];
  let frontier = [src.category];
  for (let d = 0; d <= (src.depth || 0) && frontier.length; d++) {
    const next = [];
    for (const cat of frontier) {
      for (const r of await sparql(client, categoryQuery(host, cat, 'page'))) {
        if (!r.title || seenTitles.has(r.title)) continue;
        seenTitles.add(r.title);
        const qid = /^Q\d+$/.test(r.item || '') ? r.item : null;
        out.push({ qid, title: r.title, wiki: src.wiki, facts: { category: cat, depth: d }, retrievedAt: today });
      }
      if (d < (src.depth || 0)) {
        for (const r of await sparql(client, categoryQuery(host, cat, 'subcat'))) {
          if (!seenCats.has(r.title) && !exclude.has(r.title)) { seenCats.add(r.title); next.push(r.title); }
        }
      }
    }
    frontier = next;
  }
  return out;
}
