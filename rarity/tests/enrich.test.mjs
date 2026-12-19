// Enrichment tests (offline): linker decisions on a fake SPARQL service, page-view summaries,
// and how enriched signals enter the engine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nameForms, linkQuestion } from '../enrich/link.mjs';
import { summarize, window, articleUrl } from '../enrich/pageviews.mjs';
import { specFor } from '../enrich/link-spec.mjs';
import { loadModel, assessWithSignals } from '../core/engine.mjs';

const model = loadModel();

// ---------------------------------------------------------------- fake SPARQL service
function fakeClient(world) {
  const binding = (v) => (typeof v === 'number' ? { type: 'literal', datatype: 'http://www.w3.org/2001/XMLSchema#integer', value: String(v) }
    : /^Q\d+$/.test(v) ? { type: 'uri', value: `http://www.wikidata.org/entity/${v}` }
      : /^P\d+$/.test(v) ? { type: 'uri', value: `http://www.wikidata.org/prop/direct/${v}` } : { type: 'literal', value: v });
  const reply = (rows) => ({ status: 200, text: JSON.stringify({ results: { bindings: rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, binding(v)]))) } }) });
  const qids = (q) => [...q.matchAll(/wd:(Q\d+)/g)].map((m) => m[1]);
  return {
    stats: {},
    post: async (url, body) => {
      const q = new URLSearchParams(body).get('query');
      if (q.includes('wikibase:sitelinks ?sl') && q.includes('VALUES ?name')) {
        const names = [...q.matchAll(/"((?:[^"\\]|\\.)*)"@(tr|en|mul)/g)].map((m) => m[1]);
        const kind = q.includes('skos:altLabel') ? 'alias' : 'label';
        return reply(world.labels.filter((l) => names.includes(l.name) && (l.kind ?? 'label') === kind).map((l) => ({ name: l.name, item: l.item, sl: world.items[l.item].sl })));
      }
      if (q.includes('FILTER NOT EXISTS { ?item wdt:P31')) return reply(qids(q).filter((i) => world.items[i] && !world.items[i].types.length).map((item) => ({ item })));
      if (q.includes('(wdt:P31|wdt:P279)/wdt:P279*')) {
        const ids = qids(q); const items = ids.filter((i) => world.items[i]); const cls = ids.filter((i) => !world.items[i]);
        return reply(items.flatMap((item) => world.items[item].types.filter((t) => cls.includes(t)).map((c) => ({ item, cls: c }))));
      }
      if (q.includes('?item wdt:P31 ?x')) return reply(qids(q).filter((i) => world.items[i]?.direct?.some((d) => qids(q).includes(d))).map((item) => ({ item })));
      if (q.includes('wdt:P106')) return reply(qids(q).filter((i) => world.items[i]?.occ).map((item) => ({ item, occ: world.items[item].occ })));
      if (q.includes('wdt:P131+')) return reply(qids(q).filter((i) => world.items[i]?.admin).map((item) => ({ item, al: world.items[item].admin })));
      if (q.includes('wdt:P17 wdt:P495 wdt:P27')) return reply(qids(q).filter((i) => world.items[i]?.country).map((item) => ({ item, p: 'P17', v: world.items[item].country })));
      throw new Error('unexpected query: ' + q.slice(0, 80));
    },
  };
}

test('name forms: case, apostrophe and question variants', () => {
  const f = nameForms('Van', [], ['{x} Gölü']);
  for (const x of ['Van', 'van', 'Van Gölü', 'van gölü']) assert.ok(f.has(x), x);
  assert.equal(f.get('Van'), 'text');
  assert.equal(f.get('Van Gölü'), 'variant');
  assert.ok(nameForms('İstanbul’un Tarihi Alanları').has("İstanbul'un Tarihi Alanları"));
  assert.ok(nameForms('ılgaz').has('Ilgaz'), 'Turkish dotless i capitalises correctly');
});

test('linker: wrong-type matches are rejected, context picks the right item', async () => {
  // "Eti": a neighbourhood and a Turkish food company share the label
  const world = {
    items: { Q1: { sl: 3, types: ['Q123705'], country: 'Q43' }, Q2: { sl: 12, types: ['Q4830453'], country: 'Q43' }, Q3: { sl: 40, types: ['Q4830453'], country: 'Q183' } },
    labels: [{ name: 'Eti', item: 'Q1' }, { name: 'Eti', item: 'Q2' }, { name: 'Eti', item: 'Q3' }],
  };
  const [r] = await linkQuestion(fakeClient(world), { id: 'gun-gida', answers: [{ text: 'Eti' }] });
  assert.equal(r.qid, 'Q2', 'company in Turkey, not the neighbourhood and not the more prominent foreign company');
  assert.equal(r.status, 'linked');
  assert.match(r.reasons[0], /country/);
});

test('linker: equal candidates without context stay unlinked; no match stays unlinked', async () => {
  const world = {
    items: { Q1: { sl: 5, types: ['Q4830453'] }, Q2: { sl: 6, types: ['Q4830453'] }, Q9: { sl: 1, types: ['Q5'] } },
    labels: [{ name: 'Kent', item: 'Q1' }, { name: 'Kent', item: 'Q2' }, { name: 'Yudum', item: 'Q9' }],
  };
  const res = await linkQuestion(fakeClient(world), { id: 'gun-gida', answers: [{ text: 'Kent' }, { text: 'Yudum' }, { text: 'Hiçyok' }] });
  assert.deepEqual(res.map((r) => [r.qid, r.status]), [[null, 'unlinked'], [null, 'unlinked'], [null, 'unlinked']]);
  assert.match(res[1].reasons[0], /none of an allowed type/);
  assert.match(res[2].reasons[0], /no Wikidata item/);
});

test('linker: an untyped item is taken only as the sole match, and flagged', async () => {
  const world = { items: { Q7: { sl: 0, types: [] } }, labels: [{ name: 'Mopaş', item: 'Q7' }] };
  const [r] = await linkQuestion(fakeClient(world), { id: 'gun-market', answers: [{ text: 'Mopaş' }] });
  assert.equal(r.qid, 'Q7');
  assert.equal(r.status, 'untyped');
});

test('linker: province context separates same-name districts', async () => {
  const world = {
    items: { Q10: { sl: 30, types: ['Q1147395'], country: 'Q43', admin: 'Burdur' }, Q11: { sl: 20, types: ['Q1147395'], country: 'Q43', admin: 'Antalya' } },
    labels: [{ name: 'Kemer', item: 'Q10' }, { name: 'Kemer', item: 'Q11' }],
  };
  const [r] = await linkQuestion(fakeClient(world), { id: 'ilce-antalya', answers: [{ text: 'Kemer' }] });
  assert.equal(r.qid, 'Q11');
  assert.match(r.reasons[0], /province/);
});

test('linker: a main-label match outranks an item alias; preferred classes count as context', async () => {
  // "Smyrna": a modern city carries it as an alias, the ancient city as its main label
  const world = {
    items: { Q10: { sl: 165, types: ['Q486972'], country: 'Q43' }, Q11: { sl: 30, types: ['Q839954', 'Q486972'] }, Q12: { sl: 41, types: ['Q486972'], country: 'Q30' } },
    labels: [{ name: 'Smyrna', item: 'Q10', kind: 'alias' }, { name: 'Smyrna', item: 'Q11' }, { name: 'Smyrna', item: 'Q12' }],
  };
  const [r] = await linkQuestion(fakeClient(world), { id: 'yer-antik', answers: [{ text: 'Smyrna' }] });
  assert.equal(r.qid, 'Q11', 'ancient site (preferred class, main label) over the modern city and a foreign town');
  assert.match(r.method, /^text:label$/);
});

test('linker: calendar dates and stations are never answers', async () => {
  const world = {
    // Q20 a calendar date (direct instance); Q21 the holiday, which also descends from that class;
    // Q22 "zafer" (victory), matched only through the short bank alias "Zafer"
    items: { Q20: { sl: 90, types: ['Q14795564', 'Q1190554'], direct: ['Q14795564'] }, Q21: { sl: 18, types: ['Q1445650', 'Q14795564'] },
      Q22: { sl: 120, types: ['Q1190554'] },
      Q30: { sl: 10, types: ['Q928830', 'Q41176'], country: 'Q43' }, Q31: { sl: 46, types: ['Q483110'], country: 'Q43' } },
    labels: [{ name: '30 Ağustos', item: 'Q20' }, { name: 'Zafer Bayramı', item: 'Q21' }, { name: 'Zafer', item: 'Q22' },
      { name: 'Şükrü Saracoğlu', item: 'Q30', kind: 'alias' }, { name: 'Şükrü Saracoğlu Stadyumu', item: 'Q31' }],
  };
  const [b] = await linkQuestion(fakeClient(world), { id: 'gun-bayram', answers: [{ text: 'Zafer Bayramı', aliases: ['30 Ağustos', 'Zafer'] }] });
  assert.equal(b.qid, 'Q21', 'the holiday: not the date, not the more prominent "victory" matched by a short alias');
  const [t] = await linkQuestion(fakeClient(world), { id: 'spor-tesis', answers: [{ text: 'Şükrü Saracoğlu' }] });
  assert.equal(t.qid, 'Q31', 'the stadium via the question variant, not the metro station');
});

test('every bank question has a link rule and a profile', async () => {
  const { readFileSync } = await import('node:fs');
  const m = JSON.parse(readFileSync(new URL('../../data/manifest.json', import.meta.url), 'utf8'));
  for (const c of m.categories) for (const q of JSON.parse(readFileSync(new URL(`../../data/questions/${c.file}`, import.meta.url), 'utf8')).questions) {
    assert.ok(specFor(q.id), `link rule for ${q.id}`);
    assert.ok(model.profiles[model.questionProfiles[q.id]], `profile for ${q.id}`);
  }
});

// ---------------------------------------------------------------- page views
const win = window('2026-12-18');
const series = (fn) => { const out = []; for (let t = win.start.getTime(), i = 0; t <= win.end.getTime(); t += 86400000, i++) { const d = new Date(t); const v = fn(i); if (v != null) out.push({ timestamp: `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}00`, views: v }); } return out; };

test('page views: 730-day window ending the day before asOf, exact title URL', () => {
  assert.equal(win.days, 730);
  assert.match(articleUrl('tr.wikipedia', 'Arda Güler', win), /tr\.wikipedia\/all-access\/user\/Arda_G%C3%BCler\/daily\/2024121800\/2026121700$/);
});

test('page views: sustained level is a median, a viral week does not move it', () => {
  const steady = summarize(series(() => 100), win);
  const viral = summarize(series((i) => (i >= 700 && i < 707 ? 20000 : 100)), win);
  assert.equal(steady.median365, 100);
  assert.equal(viral.median365, 100, 'median ignores the spike');
  assert.ok(viral.mean365 > 400, 'the mean does not');
  assert.ok(viral.spikeRatio >= 10 && viral.top7Share365 >= 0.25);
  const v = assessWithSignals({ questionId: 'gun-gida', text: 'x' }, { linked: true, qid: 'Q1', sources: {}, sitelinks: 20, views: { tr: { status: 'measured', ...viral } } }, model);
  const s = assessWithSignals({ questionId: 'gun-gida', text: 'x' }, { linked: true, qid: 'Q1', sources: {}, sitelinks: 20, views: { tr: { status: 'measured', ...steady } } }, model);
  assert.equal(v.recognition.params.domesticTR.value, s.recognition.params.domesticTR.value);
  assert.ok(v.confidence.flags.includes('viral-spike'));
  assert.ok(v.confidence.score < s.confidence.score);
});

test('page views: days before the article existed are ignored, omitted later days are zero', () => {
  const late = summarize(series((i) => (i >= 640 && i % 2 === 0 ? 50 : null)), win);
  assert.equal(late.observedDays, 90);
  assert.equal(late.median90, 25);
  assert.equal(summarize([], win).status, 'no-data');
});

// ---------------------------------------------------------------- engine with enriched signals
test('a missing Turkish article is unknown, not low', () => {
  const r = assessWithSignals({ questionId: 'muz-grammy', text: 'x' }, { linked: true, qid: 'Q1', sources: {}, sitelinks: 60, trwiki: false }, model);
  assert.equal(r.recognition.params.domesticTR.status, 'missing');
  assert.equal(r.recognition.params.domesticTR.value, null);
});

test('article present but views not measured: weak presence value, flagged', () => {
  const r = assessWithSignals({ questionId: 'muz-pop', text: 'x' }, { linked: true, qid: 'Q1', sources: {}, sitelinks: 20, trwiki: true }, model);
  assert.equal(r.recognition.params.domesticTR.value, model.transforms.domesticTR.present);
  assert.ok(r.confidence.flags.includes('presence-only-wiki'));
});

test('league level: an open lower-division club spell counts less than a top-division one', () => {
  const sig = (level) => ({ linked: true, qid: 'Q1', sources: {}, sitelinks: 20, born: 1995, ntStart: 2015, ntEnd: 2018, openSpells: 1, caps: 10,
    lastClub: { open: true, level, sitelinks: 30 }, maxClubSitelinks: 30 });
  const cur = (l) => assessWithSignals({ questionId: 'spor-futbolcu', text: 'x' }, sig(l), model).recognition.params.currentMedia.value;
  assert.ok(cur(1) > cur(null) && cur(null) > cur(2), `${cur(1)} ${cur(null)} ${cur(2)}`);
});

test('wiki-only evidence lowers confidence for places', () => {
  const r = assessWithSignals({ questionId: 'il-herhangi', text: 'x' }, { linked: true, qid: 'Q1', sources: {}, sitelinks: 100,
    views: { tr: { status: 'measured', median365: 2000, median90: 2100, spikeRatio: 2, top7Share365: 0.03 } } }, model);
  assert.ok(r.confidence.flags.includes('wiki-only-evidence'));
  assert.ok(r.confidence.score <= 0.85);
});

test('network guard: a hung request times out, is retried a bounded number of times, then fails', async () => {
  const { guardedFetch } = await import('../enrich/http.mjs');
  let calls = 0;
  const hang = (url, { signal }) => { calls++; return new Promise((_, rej) => signal.addEventListener('abort', () => rej(signal.reason))); };
  const f = guardedFetch({ timeoutMs: 20, attempts: 3, fetchImpl: hang, sleepImpl: async () => {} });
  const keep = setInterval(() => {}, 1000); // abort timers are unref'd; a real socket would hold the loop open
  await assert.rejects(f('https://example.invalid/x'), /failed after 3 attempts \(no answer in 0.02s\)/).finally(() => clearInterval(keep));
  assert.equal(calls, 3);
  let n = 0;
  const flaky = async () => { if (++n < 2) throw Object.assign(new Error('fetch failed'), { cause: { code: 'ECONNRESET' } }); return { status: 200 }; };
  assert.equal((await guardedFetch({ fetchImpl: flaky, sleepImpl: async () => {} })('https://example.invalid/y')).status, 200);
});

test('network guard: a 429 pauses every later request to that host for its Retry-After', async () => {
  const { guardedFetch } = await import('../enrich/http.mjs');
  const waits = [];
  let n = 0;
  const api = async () => (++n === 1 ? { status: 429, headers: new Headers({ 'retry-after': '30' }) } : { status: 200, headers: new Headers() });
  const f = guardedFetch({ fetchImpl: api, sleepImpl: async (ms) => { waits.push(ms); await new Promise((r) => setTimeout(r, 0)); throw new Error('stop'); } });
  assert.equal((await f('https://wikimedia.org/a')).status, 429);
  assert.equal(f.limited, 1);
  await assert.rejects(f('https://wikimedia.org/b'), /stop/); // second request first waits out the pause
  assert.ok(waits[0] > 29000 && waits[0] <= 30000, String(waits[0]));
  assert.equal((await f('https://example.org/c')).status, 200, 'other hosts are not paused');
});

test('SPARQL: a gateway time-out is retried a bounded number of times', async () => {
  const { sparql } = await import('../enrich/http.mjs');
  let n = 0;
  const flaky = { post: async () => (++n < 3 ? { status: 504, text: 'Gateway Time-out' } : { status: 200, text: JSON.stringify({ results: { bindings: [] } }) }) };
  assert.deepEqual(await sparql(flaky, 'SELECT * {}', { sleepImpl: async () => {} }), []);
  assert.equal(n, 3);
  n = -10;
  await assert.rejects(sparql(flaky, 'SELECT * {}', { sleepImpl: async () => {} }), /SPARQL 504/);
  const bad = { post: async () => ({ status: 400, text: 'syntax' }) };
  let calls = 0; const counted = { post: async (...a) => { calls++; return bad.post(...a); } };
  await assert.rejects(sparql(counted, 'x', { sleepImpl: async () => {} }), /SPARQL 400/);
  assert.equal(calls, 1, 'a client error is not retried');
});

test('a living artist\'s last listed work is a lower bound: current media unknown, not low', () => {
  const it = { origin: 'test', questionId: 'muz-pop', text: 'T', pop: null };
  const base = { linked: true, qid: 'QM', sources: {}, sitelinks: 60, trwiki: true, born: 1972, firstWork: 1991, lastWork: 2017, works: 39 };
  const open = assessWithSignals(it, base, model);
  assert.equal(open.recognition.params.currentMedia.status, 'missing');
  assert.ok(open.confidence.flags.includes('activity-end-unknown'));
  const ended = assessWithSignals(it, { ...base, workEnd: 2017 }, model); // an explicit career end
  assert.equal(ended.recognition.params.currentMedia.status, 'measured');
  assert.ok(ended.recognition.params.currentMedia.value < 0.3);
  const dead = assessWithSignals(it, { ...base, died: 2017 }, model);
  assert.equal(dead.recognition.params.currentMedia.status, 'measured');
});

test('linker: a bare ingredient in a dish question links to the dish, never to the ingredient', async () => {
  // Q40 lentil (food), Q41 lentil soup (dish); Q42 a generic fish (food), no fish-soup item
  const world = {
    items: { Q40: { sl: 90, types: ['Q2095'] }, Q41: { sl: 12, types: ['Q746549'], country: 'Q43' }, Q42: { sl: 150, types: ['Q2095'] },
      Q44: { sl: 5, types: ['Q746549'] } },
    labels: [{ name: 'Mercimek', item: 'Q40' }, { name: 'Mercimek çorbası', item: 'Q41' }, { name: 'Balık', item: 'Q42' }, { name: 'Ezogelin', item: 'Q44' }],
  };
  const res = await linkQuestion(fakeClient(world), { id: 'mutfak-corba', answers: [{ text: 'Mercimek' }, { text: 'Balık' }, { text: 'Ezogelin' }] });
  assert.deepEqual(res.map((r) => r.qid), ['Q41', null, 'Q44'], 'soup via the variant; the fish is not a soup; a soup known by its bare name stays');
});

test('page views of a disambiguated title are a lower bound, not used as a level', () => {
  const it = { origin: 'test', questionId: 'muz-calgi', text: 'Davul', pop: null };
  const v = (title, m) => ({ title, status: 'measured', median365: m, median90: m, median730: m, spikeRatio: 1, top7Share365: 0.02 });
  const dis = assessWithSignals(it, { linked: true, qid: 'QD', sources: {}, sitelinks: 25, trwiki: true, views: { tr: v('Davul (çalgı)', 1) } }, model);
  assert.equal(dis.recognition.params.domesticTR.family, 'trwiki', 'falls back to article presence');
  assert.ok(dis.confidence.flags.includes('views-redirect-undercount'));
  const plain = assessWithSignals(it, { linked: true, qid: 'QD', sources: {}, sitelinks: 25, trwiki: true, views: { tr: v('Davul', 1) } }, model);
  assert.equal(plain.recognition.params.domesticTR.family, 'trViews');
});
