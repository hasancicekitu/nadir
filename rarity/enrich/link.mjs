// Whole-bank entity linker. For every bank answer: exact label/alias lookup on Wikidata
// (Turkish, English and language-neutral "mul" labels; the answer text, its bank aliases,
// case forms and question-specific variants), then a type check against the question's
// allowed classes, then ranking by context (country, citizenship, occupation, province).
//
// Ranking, strongest first: context (incl. a question's preferred classes), then how the name
// matched (an item's main label > one of its aliases > a question variant), then sitelinks.
//
// Output per answer: { qid | null, status, method, candidates, reasons }
//   status  linked      one type-valid candidate best supported by context
//           prominent   several type-valid candidates with equal context; the most
//                       prominent (sitelinks >= 2x the next) was taken
//           ambiguous   several equally supported candidates; best one recorded, flagged
//           unlinked    no type-valid candidate (reason recorded)
//           no-spec     question type not covered by a link rule
// The linker never invents an item: no match means unlinked.

import { specFor, EXCLUDED_CLASSES, EXCLUDED_DIRECT } from './link-spec.mjs';
import { sparql, esc, chunk } from './http.mjs';

const trLower = (s) => s.toLocaleLowerCase('tr');
const trUpperFirst = (s) => (s ? s[0].toLocaleUpperCase('tr') + s.slice(1) : s);
const trTitle = (s) => s.split(' ').map(trUpperFirst).join(' ');
const norm = (s) => trLower(s).replace(/[’'`]/g, "'").replace(/\s+/g, ' ').trim();

export function nameForms(text, aliases = [], variants = []) {
  const bases = [text, ...aliases].filter(Boolean);
  const out = new Map(); // form -> origin ('text' | 'alias' | 'variant')
  const add = (s, origin) => {
    for (const f of [s, s.replace(/’/g, "'"), trLower(s), trUpperFirst(s), trUpperFirst(trLower(s)), trTitle(s)]) {
      const t = f.trim();
      if (t && !out.has(t)) out.set(t, origin);
    }
  };
  bases.forEach((b, i) => add(b, i === 0 ? 'text' : 'alias'));
  for (const b of bases) for (const v of variants) add(v.replace('{x}', b), 'variant');
  return out;
}

// Main labels and aliases are looked up separately (one UNION query is too slow for the
// public endpoint); each row records which one matched.
async function labelLookup(client, forms) {
  const rows = [];
  for (const part of chunk(forms, 150)) {
    const values = part.flatMap((f) => ['tr', 'en', 'mul'].map((l) => `"${esc(f)}"@${l}`)).join(' ');
    for (const [pred, kind] of [['rdfs:label', 'label'], ['skos:altLabel', 'alias']]) {
      rows.push(...(await sparql(client, `SELECT ?name ?item ?sl WHERE { VALUES ?name { ${values} } ?item ${pred} ?name . ?item wikibase:sitelinks ?sl . }`)).map((r) => ({ ...r, kind })));
    }
  }
  return rows;
}

// How the name matched, strongest first: the answer text is an item's main label (5), a bank
// alias is its main label (4), the text is one of the item's aliases (3), a bank alias is (2),
// a question variant ("{x} ili") is its main label (1) or alias (0). Bank aliases are often
// short forms ("Zafer", "Kurban"), so at equal context the answer's own text wins.
const MATCH = { 'text:label': 5, 'alias:label': 4, 'text:alias': 3, 'alias:alias': 2, 'variant:label': 1, 'variant:alias': 0 };
const MATCH_NAME = Object.fromEntries(Object.entries(MATCH).map(([k, v]) => [v, k]));
const matchStrength = (origin, kind) => MATCH[`${origin}:${kind}`];

async function directInstances(client, items, classes) {
  const out = new Set();
  for (const part of chunk(items, 150)) {
    const rows = await sparql(client, `SELECT DISTINCT ?item WHERE { VALUES ?item { ${part.map((q) => 'wd:' + q).join(' ')} } VALUES ?x { ${classes.map((q) => 'wd:' + q).join(' ')} } ?item wdt:P31 ?x . }`);
    for (const r of rows) out.add(r.item);
  }
  return out;
}

// An item is of a class when it is an instance (P31) of it or of a subclass, or when the
// item is itself a subclass (P279) of it: dishes, drinks and foods are mostly class items.
async function typeCheck(client, items, classes) {
  const ok = new Map();
  for (const part of chunk(items, 120)) {
    const rows = await sparql(client, `SELECT DISTINCT ?item ?cls WHERE { VALUES ?item { ${part.map((q) => 'wd:' + q).join(' ')} } VALUES ?cls { ${[...new Set(classes)].map((q) => 'wd:' + q).join(' ')} } ?item (wdt:P31|wdt:P279)/wdt:P279* ?cls . }`);
    for (const r of rows) { if (!ok.has(r.item)) ok.set(r.item, new Set()); ok.get(r.item).add(r.cls); }
  }
  return ok;
}

async function untypedItems(client, items) {
  const out = new Set();
  for (const part of chunk(items, 150)) {
    const rows = await sparql(client, `SELECT ?item WHERE { VALUES ?item { ${part.map((q) => 'wd:' + q).join(' ')} } FILTER NOT EXISTS { ?item wdt:P31 ?t } FILTER NOT EXISTS { ?item wdt:P279 ?u } }`);
    for (const r of rows) out.add(r.item);
  }
  return out;
}

async function contextFacts(client, items, occupations, admin) {
  const facts = new Map(items.map((q) => [q, { country: new Set(), citizenship: new Set(), adminLabels: [], occ: new Set() }]));
  for (const part of chunk(items, 120)) {
    const V = part.map((q) => 'wd:' + q).join(' ');
    const rows = await sparql(client, `SELECT ?item ?p ?v WHERE { VALUES ?item { ${V} } VALUES ?p { wdt:P17 wdt:P495 wdt:P27 } ?item ?p ?v . }`);
    for (const r of rows) {
      const f = facts.get(r.item); if (!f) continue;
      const p = r.p.split('/').pop();
      if (p === 'P17' || p === 'P495') f.country.add(r.v);
      if (p === 'P27') f.citizenship.add(r.v);
    }
    if (admin) {
      // every administrative parent up the chain (district -> province -> ...), Turkish labels
      const adm = await sparql(client, `SELECT ?item ?al WHERE { VALUES ?item { ${V} } ?item wdt:P131+ ?a . ?a rdfs:label ?al . FILTER(LANG(?al) = "tr") }`);
      for (const r of adm) facts.get(r.item)?.adminLabels.push(r.al);
    }
    if (occupations?.length) {
      const occ = await sparql(client, `SELECT ?item ?occ WHERE { VALUES ?item { ${V} } VALUES ?occ { ${occupations.map((q) => 'wd:' + q).join(' ')} } ?item wdt:P106/wdt:P279* ?occ . }`);
      for (const r of occ) facts.get(r.item)?.occ.add(r.occ);
    }
  }
  return facts;
}

function contextScore(f, ctx = {}, types = new Set(), prefer = []) {
  let s = 0; const why = [];
  if (prefer.some((c) => types.has(c))) { s++; why.push('preferred type'); }
  if (ctx.country && f.country.has(ctx.country)) { s++; why.push('country'); }
  if (ctx.citizenship && ctx.citizenship.some((c) => f.citizenship.has(c))) { s++; why.push('citizenship'); }
  if (ctx.occupations?.length && f.occ.size) { s++; why.push('occupation'); }
  if (ctx.admin && f.adminLabels.some((l) => l.startsWith(ctx.admin))) { s += 2; why.push('province'); }
  return { s, why };
}

// Link every answer of one question.
export async function linkQuestion(client, question) {
  const spec = specFor(question.id);
  if (!spec) return question.answers.map(() => ({ qid: null, status: 'no-spec', candidates: 0, reasons: ['no link rule for this question type'] }));
  const perAnswer = question.answers.map((a) => nameForms(a.text, a.aliases ?? [], spec.variants ?? []));
  const allForms = [...new Set(perAnswer.flatMap((m) => [...m.keys()]))];
  const rows = await labelLookup(client, allForms);
  const byForm = new Map();
  const sitelinks = new Map();
  for (const r of rows) {
    if (!byForm.has(r.name)) byForm.set(r.name, new Map());
    const m = byForm.get(r.name);
    if (m.get(r.item) !== 'label') m.set(r.item, r.kind); // a main-label match outranks an alias match
    sitelinks.set(r.item, r.sl);
  }
  const items = [...sitelinks.keys()];
  const exclude = [...EXCLUDED_CLASSES, ...(spec.exclude ?? [])];
  const types = await typeCheck(client, items, [...spec.classes, ...(spec.prefer ?? []), ...(spec.dish?.classes ?? []), ...exclude]);
  const direct = await directInstances(client, items, EXCLUDED_DIRECT);
  const valid = items.filter((q) => types.has(q) && !direct.has(q) && !exclude.some((x) => types.get(q).has(x)) && [...types.get(q)].some((c) => spec.classes.includes(c)));
  const untyped = await untypedItems(client, items.filter((q) => !types.has(q)));
  const facts = await contextFacts(client, [...valid, ...untyped], spec.context?.occupations, spec.context?.admin);

  return question.answers.map((a, i) => {
    const forms = perAnswer[i];
    const cand = new Map(); // item -> { origins, match, by: strongest match per origin }
    for (const [form, origin] of forms) for (const [q, kind] of byForm.get(form) ?? []) {
      if (!cand.has(q)) cand.set(q, { origins: new Set(), match: -1, by: {} });
      const c = cand.get(q);
      c.origins.add(origin); c.by[origin] = Math.max(c.by[origin] ?? -1, matchStrength(origin, kind)); c.match = Math.max(c.match, c.by[origin]);
    }
    // a bare ingredient in a dish question: text/alias matches must be dishes themselves
    const bare = spec.dish && !spec.dish.words.some((w) => trLower(a.text).includes(w));
    if (bare) for (const [q, c] of [...cand]) {
      if (spec.dish.classes.some((k) => types.get(q)?.has(k)) || untyped.has(q)) continue;
      if (!c.origins.has('variant')) { cand.delete(q); continue; }
      c.origins = new Set(['variant']); c.match = c.by.variant;
    }
    const all = [...cand.keys()];
    const ok = all.filter((q) => valid.includes(q));
    if (!all.length) return { qid: null, status: 'unlinked', candidates: 0, reasons: ['no Wikidata item has this label or alias'] };
    if (!ok.length) {
      // An item with no type statement at all can only be taken when it is the sole match
      // for the label; it is flagged as weaker evidence.
      if (all.length === 1 && untyped.has(all[0])) {
        const c = contextScore(facts.get(all[0]), spec.context);
        return { qid: all[0], status: 'untyped', candidates: 1, sitelinks: sitelinks.get(all[0]) ?? 0, method: [...cand.get(all[0]).origins].sort().join('+'),
          reasons: ['sole label match has no type statement (P31)', c.why.length ? `context: ${c.why.join(', ')}` : 'no context match'] };
      }
      return { qid: null, status: 'unlinked', candidates: all.length, reasons: [`${all.length} label match(es), none of an allowed type`] };
    }
    const ranked = ok.map((q) => {
      const c = contextScore(facts.get(q), spec.context, types.get(q), spec.prefer);
      return { q, ctx: c.s, why: c.why, match: cand.get(q).match, sl: sitelinks.get(q) ?? 0 };
    }).sort((x, y) => y.ctx - x.ctx || y.match - x.match || y.sl - x.sl || x.q.localeCompare(y.q));
    const [best, next] = ranked;
    let status = 'linked';
    if (next && next.ctx === best.ctx && next.match === best.match) status = best.sl >= 2 * Math.max(1, next.sl) ? 'prominent' : 'ambiguous';
    // equally plausible candidates and nothing in the context to choose between them: no link
    if (status === 'ambiguous' && best.ctx === 0) {
      return { qid: null, status: 'unlinked', candidates: ok.length, reasons: [`${ok.length} type-valid candidates (${ranked.slice(0, 3).map((r) => r.q).join(', ')}), no context to choose`] };
    }
    return {
      qid: best.q, status, candidates: ok.length, sitelinks: best.sl,
      method: MATCH_NAME[best.match],
      reasons: [best.why.length ? `context: ${best.why.join(', ')}` : 'no context match', ...(next ? [`runner-up ${next.q} (sitelinks ${next.sl}, ${next.ctx < best.ctx ? 'less context' : next.match < best.match ? 'weaker name match' : 'same evidence'})`] : [])],
    };
  });
}
