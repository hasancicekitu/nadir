// A tiny in-memory stand-in for the Wikidata Query Service, answering the query shapes
// the pipeline sends (discovery, describe, closures, redirects, name lookup, category
// members through the MediaWiki bridge). Tests run offline with it.

const ENT = 'http://www.wikidata.org/entity/';
const uri = (q) => ({ type: 'uri', value: ENT + q });
const lit = (v) => ({ type: 'literal', value: String(v) });
const int = (n) => ({ type: 'literal', datatype: 'http://www.w3.org/2001/XMLSchema#integer', value: String(n) });
const valuesOf = (q, v) => {
  const m = new RegExp(`VALUES \\?${v} \\{([^}]*)\\}`).exec(q);
  return m ? [...m[1].matchAll(/wd:(Q\d+)/g)].map((x) => x[1]) : [];
};

/**
 * db = {
 *   items: { Q1: { tr, en, trwiki, enwiki, sitelinks, classes: [], aliases: { tr: [], en: [] }, claims: { P21: ['Q6581097'], P577: ['2001-01-01T00:00:00Z'] }, quantities: { P2047: [5400] } } },
 *   statements: [{ item, p, v, qualifiers: { P1350: 3 } }],
 *   partOf: { Q41254: ['Q900'] },   // values reachable through a "via" path
 *   categories: { 'en.wikipedia.org|Category:X': { pages: [{ title, item }], subcats: [] } },
 *   subclass: { Q11424: ['Q11424'] }, // value -> classes it reaches (itself included)
 *   redirects: { Q9: 'Q1' },
 *   works: [{ work: 'Q50', label: "Diggin' on You", p: 'P175', item: 'Q40' }],
 *   givenNames: { Mevlüde: ['Q11879590'] },  // name -> given-name classes
 * }
 */
export function fakeWikidata(db) {
  const calls = [];
  const answer = (q) => {
    let m;
    if ((m = /wikibase:endpoint "([^"]+)".*mwapi:gcmtitle "([^"]+)".*mwapi:gcmtype "(\w+)"/s.exec(q))) {
      const c = db.categories?.[`${m[1]}|${m[2]}`] || { pages: [], subcats: [] };
      return m[3] === 'page' ? c.pages.map((p) => ({ title: lit(p.title), ...(p.item ? { item: uri(p.item) } : {}) })) : c.subcats.map((t) => ({ title: lit(t) }));
    }
    if (/\?gn rdfs:label \?name/.test(q)) {
      const names = [...new Set([...q.matchAll(/"((?:[^"\\]|\\.)*)"@tr/g)].map((x) => x[1]))];
      const classes = new Set(valuesOf(q, 'cls'));
      return names.flatMap((n) => (db.givenNames?.[n] || []).filter((c) => classes.has(c)).map((c) => ({ name: lit(n), cls: uri(c) })));
    }
    if (/\?work \(?wdt:/.test(q) || /\?work wdt:P\d+(\|wdt:P\d+)* \?item/.test(q)) {
      const items = new Set(valuesOf(q, 'item'));
      const props = new Set([...q.matchAll(/wdt:(P\d+)/g)].map((x) => x[1]));
      return (db.works || []).filter((w) => items.has(w.item) && props.has(w.p)).map((w) => ({ item: uri(w.item), work: uri(w.work), label: lit(w.label) }));
    }
    if (/owl:sameAs/.test(q)) return valuesOf(q, 'old').filter((x) => db.redirects?.[x]).map((x) => ({ old: uri(x), new: uri(db.redirects[x]) }));
    if (/MAX\(\?trL\)/.test(q)) {
      return valuesOf(q, 'item').filter((x) => db.items[x]).map((x) => {
        const it = db.items[x];
        const row = { item: uri(x), sitelinks: int(it.sitelinks ?? 0), rev: int(1000), modified: lit('2026-12-01T00:00:00Z') };
        if (it.tr) row.trLabel = lit(it.tr);
        if (it.en) row.enLabel = lit(it.en);
        if (it.trwiki) row.trTitle = lit(it.trwiki);
        if (it.enwiki) row.enTitle = lit(it.enwiki);
        return row;
      });
    }
    if (/BIND\("classes" AS \?kind\)/.test(q)) {
      const facts = [...q.matchAll(/wdt:(P\d+) \?v BIND\("fact:(\w+)"/g)].map((x) => ({ p: x[1], name: x[2], q: false }));
      facts.push(...[...q.matchAll(/psn:(P\d+)\/wikibase:quantityAmount \?v BIND\("fact:(\w+)"/g)].map((x) => ({ p: x[1], name: x[2], q: true })));
      const rows = [];
      for (const x of valuesOf(q, 'item')) {
        const it = db.items[x];
        if (!it) continue;
        for (const a of it.aliases?.tr || []) rows.push({ item: uri(x), kind: lit('alias:tr'), v: lit(a) });
        for (const a of it.aliases?.en || []) rows.push({ item: uri(x), kind: lit('alias:en'), v: lit(a) });
        for (const c of it.classes || []) rows.push({ item: uri(x), kind: lit('classes'), v: uri(c) });
        for (const f of facts) {
          const vals = f.q ? it.quantities?.[f.p] || [] : it.claims?.[f.p] || [];
          for (const v of vals) rows.push({ item: uri(x), kind: lit(`fact:${f.name}`), v: /^Q\d+$/.test(v) ? uri(v) : lit(v) });
        }
      }
      return rows;
    }
    if (/\?v wdt:P279\* \?root/.test(q)) {
      const roots = new Set(valuesOf(q, 'root'));
      return valuesOf(q, 'v').flatMap((v) => (db.subclass?.[v] || [v]).filter((r) => roots.has(r)).map((r) => ({ v: uri(v), root: uri(r) })));
    }
    if (/rdfs:label\|skos:altLabel \?name/.test(q)) {
      const names = [...q.matchAll(/"((?:[^"\\]|\\.)*)"@(tr|en)/g)].map((x) => x[1]);
      const rows = [];
      for (const n of new Set(names)) for (const [x, it] of Object.entries(db.items)) {
        if ([it.tr, it.en, ...(it.aliases?.tr || []), ...(it.aliases?.en || [])].includes(n)) rows.push({ name: lit(n), item: uri(x), sitelinks: int(it.sitelinks ?? 0) });
      }
      return rows;
    }
    // Discovery: ?item p:P ?s0 . ?s0 ps:P (wd:Q | ?v0) ...
    const ms = [...q.matchAll(/\?item p:(P\d+) \?s(\d+) \. \?s\d+ ps:P\d+ (wd:(Q\d+)|\?v\d+)/g)];
    if (ms.length) {
      const quals = [...q.matchAll(/pq:(P\d+) \?q_(\w+)/g)].map((x) => ({ p: x[1], name: x[2] }));
      const via = /\n  \?v0 \([^)]*\) wd:(Q\d+) \./.exec(q);
      const valuesList = valuesOf(q, 'v0');
      const notIn = /FILTER\(\?v0 NOT IN \(([^)]*)\)\)/.exec(q);
      const excluded = new Set(notIn ? [...notIn[1].matchAll(/wd:(Q\d+)/g)].map((x) => x[1]) : []);
      for (const m of q.matchAll(/FILTER NOT EXISTS \{ \?v0 \([^)]*\) wd:(Q\d+) \. \}/g)) for (const x of db.partOf?.[m[1]] || []) excluded.add(x);
      const capture = /AS \?(\w+)\)\nWHERE|GROUP_CONCAT\(DISTINCT STRAFTER\(STR\(\?v0\), "entity\/"\); separator=" "\) AS \?(\w+)/.exec(q);
      const [first] = ms;
      const p = first[1], v = first[4];
      const allowed = via ? new Set(db.partOf?.[via[1]] || []) : null;
      const by = new Map();
      for (const s of db.statements || []) {
        if (s.p !== p) continue;
        if (v && s.v !== v) continue;
        if (allowed && !allowed.has(s.v)) continue;
        if (valuesList.length && !valuesList.includes(s.v)) continue;
        if (excluded.has(s.v)) continue;
        if (!by.has(s.item)) by.set(s.item, { item: uri(s.item), caps: [], vals: [] });
        const r = by.get(s.item);
        r.vals.push(s.v);
        for (const ql of quals) if (s.qualifiers?.[ql.p] !== undefined) (r[ql.name] ||= []).push(s.qualifiers[ql.p]);
      }
      return [...by.values()].map((r) => {
        const row = { item: r.item };
        for (const ql of quals) if (r[ql.name]?.length) row[ql.name] = int(Math.max(...r[ql.name]));
        if (capture?.[2]) row[capture[2]] = lit([...new Set(r.vals)].join(' '));
        return row;
      });
    }
    throw new Error(`fake wikidata: unrecognised query\n${q}`);
  };
  return {
    calls,
    stats: { network: 0, cached: 0, retries: 0 },
    async post(url, body) {
      const q = new URLSearchParams(body).get('query');
      calls.push(q);
      return { status: 200, text: JSON.stringify({ results: { bindings: answer(q) } }), cached: false };
    },
    async get() { throw new Error('fake wikidata: GET not supported'); },
  };
}
