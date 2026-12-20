// Wikidata source adapter: declarative discovery, entity descriptions with provenance,
// subclass closures, redirects and type-constrained lookup by name.
// Reuses the pilot's SPARQL client (cached, throttled, generic User-Agent).

import { sparql } from '../../pilot/tools/lib/wikidata.mjs';

const chunk = (xs, n) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const values = (qids) => qids.map((q) => `wd:${q}`).join(' ');
const QID = /^Q\d+$/;
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');

/** "P361|P31/P279*" -> "(wdt:P361|wdt:P31/wdt:P279*)" */
export function pathExpr(p) {
  if (!/^[P0-9|/*+]+$/.test(p)) throw new Error(`bad property path ${p}`);
  return `(${p.replace(/P\d+/g, 'wdt:$&')})`;
}

/**
 * SPARQL for a declarative discovery source.
 * match: [{ p, v? | values? | via?: { p, v }, exclude?: [Q…], excludeVia?: [{ p, v }],
 *           qualifiers?: { name: { p, agg?, type? } }, capture? }] (all must hold)
 *   v           the statement value is exactly this item
 *   values      the value is one of these items
 *   via         the value reaches v through a property path (e.g. a Grammy category -> Grammy Award)
 *   exclude     … but is none of these items (e.g. honorary awards)
 *   excludeVia  … and reaches none of these roots (e.g. Latin Grammy Awards)
 * Reverse (inverse) statements, for facts recorded on another item:
 *   { reverse: P, from: [match…], qualifiers?, capture? }
 *     some subject ?x has a P statement whose value is the item, and ?x satisfies every
 *     match in `from` (which may itself contain reverse matches). E.g. Champions League
 *     winners: { reverse: 'P1346', from: [{ p: 'P3450', v: 'Q18756' }], capture: 'seasons' }
 *     = ?x wdt:P1346 ?item . ?x wdt:P3450 wd:Q18756 (the seasons are captured: how many
 *     titles, for context only). World Cup countries chain two: country <-P17- team
 *     <-P1923- edition (P3450 = FIFA World Cup).
 * Deprecated statements are ignored; current: true also drops statements with an end time
 * (P582), e.g. a state's former capitals or currencies.
 * Optional source-level filters (reusable across questions):
 *   minSitelinks  N   only items with at least N Wikipedia/Wikimedia sitelinks
 *   requireArticle    "trwiki" | "enwiki": only items with an article on that Wikipedia
 *   notMatch      [{ p, v? }]   the item has no such statement / path (p may be a path: "P279*")
 *   minQuantity   { p, min }    a numeric statement >= min
 */
export function discoveryQuery(src) {
  if (!Array.isArray(src.match) || !src.match.length) throw new Error(`${src.id}: wikidata source needs match[]`);
  const where = [];
  const select = ['?item'];
  const qids = (xs, what) => {
    if (!Array.isArray(xs) || !xs.length || !xs.every((x) => QID.test(x))) throw new Error(`${src.id}: bad ${what}`);
    return xs.map((x) => `wd:${x}`).join(' ');
  };
  const qualifiersOf = (m, s) => {
    for (const [name, q] of Object.entries(m.qualifiers || {})) {
      if (!/^P\d+$/.test(q.p || '')) throw new Error(`${src.id}: bad qualifier ${name}`);
      where.push(`OPTIONAL { ${s} pq:${q.p} ?q_${name} }`);
      const agg = (q.agg || 'sample').toUpperCase();
      if (!['MAX', 'MIN', 'SAMPLE'].includes(agg)) throw new Error(`${src.id}: bad agg ${q.agg}`);
      select.push(`(${agg}(?q_${name}) AS ?${name})`);
    }
  };
  const capture = (name, v) => select.push(`(GROUP_CONCAT(DISTINCT STRAFTER(STR(${v}), "entity/"); separator=" ") AS ?${name})`);
  // one match on subject `subj`; `t` makes its variables unique (top level: the index)
  const clause = (subj, m, t, depth) => {
    const s = `?s${t}`;
    if (m.reverse) {
      if (!/^P\d+$/.test(m.reverse)) throw new Error(`${src.id}: bad reverse property ${m.reverse}`);
      if (m.p || m.v || m.values || m.via) throw new Error(`${src.id}: a reverse match takes from[], not p/v/values/via`);
      if (!Array.isArray(m.from) || !m.from.length) throw new Error(`${src.id}: reverse ${m.reverse} needs from[]`);
      if (depth > 3) throw new Error(`${src.id}: reverse chain too deep`);
      const x = `?x${t}`;
      where.push(`${x} p:${m.reverse} ${s} . ${s} ps:${m.reverse} ${subj} . ${s} wikibase:rank ?r${t} FILTER(?r${t} != wikibase:DeprecatedRank)`);
      if (m.current) where.push(`FILTER NOT EXISTS { ${s} pq:P582 [] }`);
      m.from.forEach((n, j) => clause(x, n, `${t}_${j}`, depth + 1));
      qualifiersOf(m, s);
      if (m.capture) capture(m.capture, x);
      return;
    }
    const v = m.v ? `wd:${m.v}` : `?v${t}`;
    if (m.v && !QID.test(m.v)) throw new Error(`${src.id}: bad value ${m.v}`);
    if (/^P\d+$/.test(m.p)) where.push(`${subj} p:${m.p} ${s} . ${s} ps:${m.p} ${v} . ${s} wikibase:rank ?r${t} FILTER(?r${t} != wikibase:DeprecatedRank)`);
    else {
      // a property path ("P31|P279", "P1056|P452"): truthy statements, no qualifiers
      if (m.qualifiers) throw new Error(`${src.id}: qualifiers need a single property, not ${m.p}`);
      where.push(`${subj} ${pathExpr(m.p || '')} ${v} .`);
    }
    if (m.current) {
      if (!/^P\d+$/.test(m.p)) throw new Error(`${src.id}: current needs a single property`);
      where.push(`FILTER NOT EXISTS { ${s} pq:P582 [] }`);
    }
    if ([m.v, m.values, m.via].filter(Boolean).length > 1) throw new Error(`${src.id}: use one of v, values or via`);
    if (m.values) where.push(`VALUES ?v${t} { ${qids(m.values, 'values')} }`);
    if (m.via) {
      if (!QID.test(m.via.v || '')) throw new Error(`${src.id}: bad via value`);
      where.push(`?v${t} ${pathExpr(m.via.p)} wd:${m.via.v} .`);
    }
    if (m.exclude) {
      if (m.v) throw new Error(`${src.id}: exclude needs values or via`);
      where.push(`FILTER(?v${t} NOT IN (${qids(m.exclude, 'exclude').split(' ').join(', ')}))`);
    }
    for (const x of m.excludeVia || []) {
      if (m.v || !QID.test(x.v || '')) throw new Error(`${src.id}: bad excludeVia`);
      where.push(`FILTER NOT EXISTS { ?v${t} ${pathExpr(x.p)} wd:${x.v} . }`);
    }
    qualifiersOf(m, s);
    if (m.capture && !m.v) capture(m.capture, `?v${t}`);
  };
  src.match.forEach((m, i) => clause('?item', m, String(i), 0));
  for (const x of src.notMatch || []) {
    // the item must NOT have this statement or path (e.g. no dissolution date; not a kind of pasta):
    // { p: 'P576' } | { p: 'P495', v: 'Q43' } | { p: 'P279*', v: 'Q178' }
    if (x.v && !QID.test(x.v)) throw new Error(`${src.id}: bad notMatch`);
    where.push(`FILTER NOT EXISTS { ?item ${pathExpr(x.p || '')} ${x.v ? `wd:${x.v}` : '[]'} . }`);
  }
  if (src.minQuantity) {
    // a numeric statement at or above a threshold (e.g. annual visitors P1174 >= 1,000,000)
    const { p, min } = src.minQuantity;
    if (!/^P\d+$/.test(p || '') || !Number.isFinite(min)) throw new Error(`${src.id}: bad minQuantity`);
    where.push(`?item wdt:${p} ?mq FILTER(?mq >= ${min})`);
  }
  if (src.minSitelinks != null) {
    if (!Number.isInteger(src.minSitelinks) || src.minSitelinks < 0) throw new Error(`${src.id}: bad minSitelinks`);
    where.push(`?item wikibase:sitelinks ?sitelinks FILTER(?sitelinks >= ${src.minSitelinks})`);
  }
  if (src.requireArticle) {
    const site = { trwiki: 'https://tr.wikipedia.org/', enwiki: 'https://en.wikipedia.org/' }[src.requireArticle];
    if (!site) throw new Error(`${src.id}: requireArticle must be trwiki or enwiki`);
    where.push(`?article schema:about ?item ; schema:isPartOf <${site}> .`);
  }
  return `SELECT ${select.join(' ')} WHERE {\n  ${where.join('\n  ')}\n} GROUP BY ?item`;
}

/** Names of the captures and qualifiers a match list (with reverse chains) produces. */
function outputsOf(matches) {
  const out = [];
  for (const m of matches) {
    for (const [name, q] of Object.entries(m.qualifiers || {})) out.push({ name, kind: 'qualifier', type: q.type });
    if (m.capture && (m.reverse || !m.v)) out.push({ name: m.capture, kind: 'capture' });
    if (m.reverse) out.push(...outputsOf(m.from || []));
  }
  return out;
}

/** Observations: one per entity, with the facts the source asserts. */
export async function discover(client, src, { today }) {
  const rows = await sparql(client, discoveryQuery(src));
  const out = [];
  for (const r of rows) {
    if (!QID.test(r.item || '')) continue;
    const facts = {};
    for (const o of outputsOf(src.match)) {
      const v = r[o.name];
      if (o.kind === 'capture') facts[o.name] = v ? String(v).split(' ').filter(Boolean).sort() : [];
      else facts[o.name] = v === undefined || v === null || v === '' ? null : o.type === 'number' ? Number(v) : v;
    }
    out.push({ qid: r.item, facts, retrievedAt: today });
  }
  return out;
}

function factValue(spec, raw) {
  if (raw === undefined || raw === null) return null;
  switch (spec.type) {
    case 'item': return QID.test(raw) ? raw : null;
    case 'date': return /^-?\d{4}-\d\d-\d\d/.test(raw) ? String(raw).slice(0, 10) : null;
    case 'year': { const y = Number(String(raw).slice(0, 4)); return Number.isFinite(y) ? y : null; }
    case 'quantity': { const n = Number(raw); return Number.isFinite(n) ? n * (spec.scale ?? 1) : null; }
    default: return String(raw);
  }
}

function aggregate(spec, list) {
  if (spec.multi) return [...new Set(list)].sort();
  if (!list.length) return null;
  const agg = spec.agg || (['date', 'year'].includes(spec.type) ? 'min' : 'first');
  const sorted = list.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return agg === 'min' ? sorted[0] : agg === 'max' ? sorted[sorted.length - 1] : sorted[0];
}

/**
 * Describe entities for a profile. Every value carries its source and retrieval date.
 * Missing values stay null: absence of data is never turned into a number.
 * @returns Map<qid, description> (only for items Wikidata returned)
 */
export async function describe(client, qids, profile, { today, batch = 150 } = {}) {
  const facts = profile.facts || [];
  for (const f of facts) if (!/^P\d+$/.test(f.p)) throw new Error(`profile ${profile.id}: bad fact property ${f.p}`);
  const out = new Map();
  for (const part of chunk([...new Set(qids)].filter((q) => QID.test(q)), batch)) {
    const V = values(part);
    const head = await sparql(client, `SELECT ?item (MAX(?trL) AS ?trLabel) (MAX(?enL) AS ?enLabel) (MAX(?trT) AS ?trTitle) (MAX(?enT) AS ?enTitle) (MAX(?sl) AS ?sitelinks) (MAX(?ver) AS ?rev) (MAX(?mod) AS ?modified) WHERE {
  VALUES ?item { ${V} }
  ?item wikibase:sitelinks ?sl .
  OPTIONAL { ?item rdfs:label ?trL FILTER(lang(?trL) = "tr") }
  OPTIONAL { ?item rdfs:label ?enL FILTER(lang(?enL) = "en") }
  OPTIONAL { ?ta schema:about ?item; schema:isPartOf <https://tr.wikipedia.org/>; schema:name ?trT }
  OPTIONAL { ?ea schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?enT }
  OPTIONAL { ?item schema:version ?ver }
  OPTIONAL { ?item schema:dateModified ?mod }
} GROUP BY ?item`);
    for (const r of head) {
      out.set(r.item, {
        qid: r.item,
        labels: { tr: r.trLabel ?? null, en: r.enLabel ?? null },
        titles: { trwiki: r.trTitle ?? null, enwiki: r.enTitle ?? null },
        aliases: { tr: [], en: [] },
        classes: [],
        facts: {},
        sitelinks: Number.isFinite(r.sitelinks) ? r.sitelinks : null,
        rev: Number.isFinite(Number(r.rev)) ? Number(r.rev) : null,
        modified: r.modified ? String(r.modified).slice(0, 10) : null,
        retrievedAt: today,
      });
    }
    const branches = [
      '{ ?item skos:altLabel ?v FILTER(lang(?v) = "tr") BIND("alias:tr" AS ?kind) }',
      '{ ?item skos:altLabel ?v FILTER(lang(?v) = "en") BIND("alias:en" AS ?kind) }',
      '{ ?item wdt:P31 ?v BIND("classes" AS ?kind) }',
      ...facts.map((f) => (f.type === 'quantity' && f.normalized
        ? `{ ?item p:${f.p}/psn:${f.p}/wikibase:quantityAmount ?v BIND("fact:${f.name}" AS ?kind) }`
        : `{ ?item wdt:${f.p} ?v BIND("fact:${f.name}" AS ?kind) }`)),
    ];
    const multi = await sparql(client, `SELECT ?item ?kind ?v WHERE {\n  VALUES ?item { ${V} }\n  ${branches.join('\n  UNION ')}\n}`);
    const raw = new Map();
    for (const r of multi) {
      const d = out.get(r.item);
      if (!d) continue;
      if (r.kind === 'alias:tr' || r.kind === 'alias:en') {
        const list = d.aliases[r.kind.slice(6)];
        if (!list.includes(r.v)) list.push(r.v);
      } else if (r.kind === 'classes') {
        if (QID.test(r.v) && !d.classes.includes(r.v)) d.classes.push(r.v);
      } else {
        const key = `${r.item}\n${r.kind.slice(5)}`;
        if (!raw.has(key)) raw.set(key, []);
        raw.get(key).push(r.v);
      }
    }
    for (const d of out.values()) {
      if (!part.includes(d.qid)) continue;
      d.aliases.tr.sort(); d.aliases.en.sort(); d.classes.sort();
      for (const f of facts) {
        const list = (raw.get(`${d.qid}\n${f.name}`) || []).map((x) => factValue(f, x)).filter((x) => x !== null);
        d.facts[f.name] = aggregate(f, list);
      }
    }
  }
  return out;
}

/**
 * Which named roots each value reaches through subclass-of (P279*), e.g. occupations -> singer.
 * @param {Record<string,string>} roots  name -> QID
 * @returns Map<valueQid, string[]> root names
 */
export async function closures(client, valueQids, roots, { batch = 200 } = {}) {
  const out = new Map();
  const rootByQid = new Map(Object.entries(roots).map(([n, q]) => [q, n]));
  if (!rootByQid.size) return out;
  for (const part of chunk([...new Set(valueQids)].filter((q) => QID.test(q)), batch)) {
    const rows = await sparql(client, `SELECT ?v ?root WHERE {
  VALUES ?v { ${values(part)} }
  VALUES ?root { ${values([...rootByQid.keys()])} }
  ?v wdt:P279* ?root .
}`);
    for (const r of rows) {
      if (!out.has(r.v)) out.set(r.v, []);
      const n = rootByQid.get(r.root);
      if (n && !out.get(r.v).includes(n)) out.get(r.v).push(n);
    }
  }
  return out;
}

/** Merged (redirected) items: old QID -> current QID. */
export async function redirects(client, qids, { batch = 300 } = {}) {
  const out = new Map();
  for (const part of chunk([...new Set(qids)].filter((q) => QID.test(q)), batch)) {
    for (const r of await sparql(client, `SELECT ?old ?new WHERE { VALUES ?old { ${values(part)} } ?old owl:sameAs ?new . }`)) {
      if (QID.test(r.new || '')) out.set(r.old, r.new);
    }
  }
  return out;
}

/**
 * Items whose Turkish or English label/alias equals one of `names`, constrained to
 * instances of the profile's lookup roots (type-constrained linking).
 * @returns Map<name, [{ qid, sitelinks }]>
 */
export async function findByNames(client, names, roots, { batch = 80 } = {}) {
  const out = new Map();
  const rootFilter = roots?.length ? `?item wdt:P31/wdt:P279* ?root . VALUES ?root { ${values(roots)} }` : '';
  for (const part of chunk([...new Set(names)].filter(Boolean), batch)) {
    const rows = await sparql(client, `SELECT DISTINCT ?name ?item ?sitelinks WHERE {
  VALUES ?name { ${part.flatMap((n) => [`"${esc(n)}"@tr`, `"${esc(n)}"@en`]).join(' ')} }
  ?item rdfs:label|skos:altLabel ?name ; wikibase:sitelinks ?sitelinks .
  ${rootFilter}
}`);
    for (const r of rows) {
      if (!QID.test(r.item || '')) continue;
      if (!out.has(r.name)) out.set(r.name, []);
      const list = out.get(r.name);
      if (!list.some((x) => x.qid === r.item)) list.push({ qid: r.item, sitelinks: r.sitelinks || 0 });
    }
  }
  return out;
}

/**
 * Titles of creative works credited to each entity (performer, composer, lyricist, …),
 * in Turkish and English. Used to keep song and album titles out of an artist's aliases.
 * @returns Map<qid, [{ qid, label }]>
 */
export async function worksBy(client, qids, props, { batch = 20 } = {}) {
  const out = new Map();
  if (!props?.length) return out;
  for (const p of props) if (!/^P\d+$/.test(p)) throw new Error(`bad work property ${p}`);
  const path = props.map((p) => `wdt:${p}`).join('|');
  for (const part of chunk([...new Set(qids)].filter((q) => QID.test(q)), batch)) {
    const rows = await sparql(client, `SELECT DISTINCT ?item ?work ?label WHERE {
  VALUES ?item { ${values(part)} }
  ?work ${path} ?item .
  ?work rdfs:label ?label FILTER(lang(?label) = "en" || lang(?label) = "tr")
}`);
    for (const r of rows) {
      if (!QID.test(r.item || '') || !r.label) continue;
      if (!out.has(r.item)) out.set(r.item, []);
      out.get(r.item).push({ qid: r.work, label: r.label });
    }
  }
  return out;
}

export const GIVEN_NAME_CLASSES = { Q12308941: 'male', Q11879590: 'female', Q3409032: 'unisex', Q202444: 'unisex' };

/**
 * Which sexes a given name is recorded for on Wikidata (male / female / unisex given-name
 * items whose Turkish, English or multilingual label is exactly the name).
 * @returns Map<name, string[]>  (names Wikidata does not know are absent)
 */
export async function givenNameSexes(client, names, { batch = 60 } = {}) {
  const out = new Map();
  const classes = Object.keys(GIVEN_NAME_CLASSES);
  for (const part of chunk([...new Set(names)].filter(Boolean), batch)) {
    const rows = await sparql(client, `SELECT DISTINCT ?name ?cls WHERE {
  VALUES ?name { ${part.flatMap((n) => ['tr', 'en', 'mul'].map((l) => `"${esc(n)}"@${l}`)).join(' ')} }
  VALUES ?cls { ${values(classes)} }
  ?gn rdfs:label ?name ; wdt:P31 ?cls .
}`);
    for (const r of rows) {
      const sex = GIVEN_NAME_CLASSES[r.cls];
      if (!sex) continue;
      if (!out.has(r.name)) out.set(r.name, []);
      if (!out.get(r.name).includes(sex)) out.get(r.name).push(sex);
    }
  }
  return out;
}
