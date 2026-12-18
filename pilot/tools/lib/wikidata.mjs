// Wikidata Query Service helpers: SPARQL, Turkish Wikipedia category walks (through the
// query service's MediaWiki API bridge), and batched entity descriptions.

const ENDPOINT = 'https://query.wikidata.org/sparql';
const ENTITY = 'http://www.wikidata.org/entity/';

const XSD_NUMBERS = new Set([
  'http://www.w3.org/2001/XMLSchema#integer', 'http://www.w3.org/2001/XMLSchema#decimal',
  'http://www.w3.org/2001/XMLSchema#double', 'http://www.w3.org/2001/XMLSchema#float',
]);

/** One SPARQL binding -> plain value: QIDs for entities, numbers for numeric literals. */
export function plainValue(b) {
  if (!b) return null;
  if (b.type === 'uri') return b.value.startsWith(ENTITY) ? b.value.slice(ENTITY.length) : b.value;
  if (b.datatype && XSD_NUMBERS.has(b.datatype)) return Number(b.value);
  return b.value;
}

export function parseResults(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  return data.results.bindings.map((row) => {
    const o = {};
    for (const [k, v] of Object.entries(row)) o[k] = plainValue(v);
    return o;
  });
}

export async function sparql(client, query) {
  const body = new URLSearchParams({ query }).toString();
  const res = await client.post(ENDPOINT, body, {
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/sparql-results+json' },
    cacheStatuses: [200],
  });
  if (res.status !== 200) throw new Error(`SPARQL ${res.status}: ${res.text.slice(0, 300)}`);
  return parseResults(res.text);
}

const esc = (s) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

// The bridge drops every row when an OPTIONAL output is missing, so pages (which we
// need with their item) and subcategories (which often have no item) are separate queries.
// `withLength` also asks for the article's size in bytes (Turkish Wikipedia page info).
function categoryQuery(category, type, { withLength = false } = {}) {
  const page = type === 'page';
  const item = page ? '\n    ?item wikibase:apiOutputItem mwapi:item .' : '';
  const len = page && withLength ? '\n    ?len wikibase:apiOutput "@length" .' : '';
  const prop = page && withLength ? '; mwapi:prop "info|pageprops"' : '';
  return `SELECT ?title${page ? ' ?item' : ''}${len ? ' ?len' : ''} WHERE {
  SERVICE wikibase:mwapi {
    bd:serviceParam wikibase:endpoint "tr.wikipedia.org"; wikibase:api "Generator";
      mwapi:generator "categorymembers"; mwapi:gcmtitle "${esc(category)}"; mwapi:gcmlimit "max"; mwapi:gcmtype "${type}"${prop} .
    ?title wikibase:apiOutput mwapi:title .${item}${len}
  }
}`;
}

/**
 * Pages in a Turkish Wikipedia category and its subcategories down to `depth`.
 * @returns Map<qid, { title, category, depth, length? }> (shallowest occurrence wins)
 */
export async function categoryMembers(client, root, depth = 0, { withLength = false } = {}) {
  const out = new Map();
  const seenCats = new Set([root]);
  let frontier = [root];
  for (let d = 0; d <= depth && frontier.length; d++) {
    const next = [];
    for (const cat of frontier) {
      for (const r of await sparql(client, categoryQuery(cat, 'page', { withLength }))) {
        if (!r.item || out.has(r.item)) continue;
        const m = { title: r.title, category: cat, depth: d };
        if (withLength) m.length = Number(r.len) || null;
        out.set(r.item, m);
      }
      if (d < depth) {
        for (const r of await sparql(client, categoryQuery(cat, 'subcat'))) {
          if (!seenCats.has(r.title)) { seenCats.add(r.title); next.push(r.title); }
        }
      }
    }
    frontier = next;
  }
  return out;
}

const chunk = (xs, n) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const values = (qids) => qids.map((q) => `wd:${q}`).join(' ');

/**
 * Facts the pilot needs for each entity, in a few small queries per batch (no cross products).
 * @returns Map<qid, { trLabel, enLabel, trTitle, sitelinks, aliases[], classes[], countries[], sex, born, died }>
 */
export async function describe(client, qids, { batch = 150 } = {}) {
  const out = new Map(qids.map((q) => [q, { trLabel: null, enLabel: null, trTitle: null, sitelinks: 0, aliases: [], classes: [], countries: [], sex: null, born: null, died: null }]));
  for (const part of chunk([...new Set(qids)], batch)) {
    const V = values(part);
    const scalar = await sparql(client, `SELECT ?item ?trLabel ?enLabel ?trTitle ?sitelinks ?sex (MIN(YEAR(?b)) AS ?born) (MIN(YEAR(?d)) AS ?died) WHERE {
  VALUES ?item { ${V} }
  OPTIONAL { ?item wikibase:sitelinks ?sitelinks }
  OPTIONAL { ?item rdfs:label ?trLabel FILTER(lang(?trLabel) = "tr") }
  OPTIONAL { ?item rdfs:label ?enLabel FILTER(lang(?enLabel) = "en") }
  OPTIONAL { ?a schema:about ?item; schema:isPartOf <https://tr.wikipedia.org/>; schema:name ?trTitle }
  OPTIONAL { ?item wdt:P21 ?sex }
  OPTIONAL { ?item wdt:P569 ?b }
  OPTIONAL { ?item wdt:P570 ?d }
} GROUP BY ?item ?trLabel ?enLabel ?trTitle ?sitelinks ?sex`);
    for (const r of scalar) {
      const o = out.get(r.item);
      if (!o) continue;
      o.trLabel ??= r.trLabel ?? null; o.enLabel ??= r.enLabel ?? null; o.trTitle ??= r.trTitle ?? null;
      o.sitelinks = r.sitelinks ?? o.sitelinks; o.sex ??= r.sex ?? null;
      o.born ??= Number.isFinite(r.born) ? r.born : null; o.died ??= Number.isFinite(r.died) ? r.died : null;
    }
    const multi = await sparql(client, `SELECT ?item ?kind ?v WHERE {
  VALUES ?item { ${V} }
  { ?item skos:altLabel ?v FILTER(lang(?v) = "tr") BIND("alias" AS ?kind) }
  UNION { ?item wdt:P31 ?v BIND("class" AS ?kind) }
  UNION { ?item wdt:P17 ?v BIND("country" AS ?kind) }
  UNION { ?item wdt:P27 ?v BIND("country" AS ?kind) }
}`);
    for (const r of multi) {
      const o = out.get(r.item);
      if (!o) continue;
      const list = r.kind === 'alias' ? o.aliases : r.kind === 'class' ? o.classes : o.countries;
      if (!list.includes(r.v)) list.push(r.v);
    }
  }
  return out;
}

/** Labels (tr, else en) for a set of QIDs, e.g. classes, for readable reports. */
export async function labels(client, qids, { batch = 300 } = {}) {
  const out = {};
  for (const part of chunk([...new Set(qids)], batch)) {
    const rows = await sparql(client, `SELECT ?item ?l ?lang WHERE {
  VALUES ?item { ${values(part)} }
  ?item rdfs:label ?l . BIND(lang(?l) AS ?lang) FILTER(?lang IN ("tr", "en"))
}`);
    for (const r of rows) if (!out[r.item] || r.lang === 'tr') out[r.item] = r.l;
  }
  return out;
}
