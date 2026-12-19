// End to end, offline: three questions through the real pipeline against a fake
// Wikidata service, a shared store in a temporary directory and a small bank.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeWikidata } from './fake-wikidata.mjs';
import { createStore } from '../core/store.mjs';
import { runQuestion } from '../core/run.mjs';
import { loadProfile, checkQuestion } from '../core/config.mjs';
import { buildStaging } from '../core/export.mjs';
import { buildQueue, writeQueueCsv, readCsv, decisionsFromRows } from '../core/review.mjs';
import { makeDecision } from '../core/decisions.mjs';
import { parseArgs } from '../cli.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const T1 = '2026-12-19', T2 = '2026-12-20', T3 = '2026-12-21';
const FEATURE = 'Q29168811', SHORT = 'Q24862', FILM = 'Q11424', HUMAN = 'Q5', MALE = 'Q6581097', FEMALE = 'Q6581072';

function db() {
  const film = (tr, en, released, seconds, extra = {}) => ({ tr, trwiki: tr, en, enwiki: en, classes: [FEATURE], claims: { P577: [`${released}T00:00:00Z`] }, quantities: { P2047: [seconds] }, sitelinks: 40, ...extra });
  const person = (tr, sex, extra = {}) => ({ tr, trwiki: tr, en: tr, classes: [HUMAN], claims: { P21: [sex], P569: ['1971-09-01T00:00:00Z'] }, sitelinks: 30, ...extra });
  return {
    items: {
      Q1: film('Oyuncak Hikayesi', 'Toy Story', '1995-11-22', 4860, { trwiki: 'Oyuncak Hikâyesi', sitelinks: 90 }),
      Q2: { ...film(null, 'Luxo Jr.', '1986-08-17', 120), classes: [SHORT] },
      Q3: film(null, 'Coco 2', '2029-11-21', 6000),
      Q4: film('Uçaklar', 'Planes', '2013-08-09', 5520),
      Q6: film(null, 'Cars', '2006-06-09', 7000, { sitelinks: 70 }),
      Q7: film(null, 'Cars', '2011-01-01', 5000, { sitelinks: 3 }),
      Q10: person('Hakan Şükür', MALE, { sitelinks: 50 }),
      Q11: person('Lefter Küçükandonyadis', MALE, { aliases: { tr: ['Lefter'], en: [] } }),
      Q12: person('Aylin Test', FEMALE),
      Q13: person('Sıfır Maç', MALE),
      Q14: person('Kategori Oyuncu', MALE, { sitelinks: 2 }),
    },
    subclass: { [FEATURE]: [FEATURE, FILM], [SHORT]: [SHORT, FILM], [HUMAN]: [HUMAN] },
    statements: [
      { item: 'Q1', p: 'P272', v: 'Q127552' }, { item: 'Q2', p: 'P272', v: 'Q127552' }, { item: 'Q3', p: 'P272', v: 'Q127552' },
      { item: 'Q4', p: 'P272', v: 'Q127552' }, { item: 'Q6', p: 'P272', v: 'Q127552' }, { item: 'Q7', p: 'P272', v: 'Q127552' },
      { item: 'Q10', p: 'P54', v: 'Q483856', qualifiers: { P1350: 112 } }, { item: 'Q11', p: 'P54', v: 'Q483856', qualifiers: { P1350: 2 } },
      { item: 'Q12', p: 'P54', v: 'Q483856', qualifiers: { P1350: 4 } }, { item: 'Q13', p: 'P54', v: 'Q483856', qualifiers: { P1350: 0 } },
    ],
    categories: {
      'en.wikipedia.org|Category:Pixar animated films': { pages: [{ title: 'Toy Story', item: 'Q9' }, { title: 'Cars (film)', item: 'Q6' }, { title: 'Cars (2011 film)', item: 'Q7' }, { title: 'Coco 2', item: 'Q3' }, { title: 'Loving Dory' }], subcats: [] },
      'tr.wikipedia.org|Kategori:Futbolcular': { pages: [{ title: 'Hakan Şükür', item: 'Q10' }, { title: 'Lefter Küçükandonyadis', item: 'Q11' }, { title: 'Kategori Oyuncu', item: 'Q14' }], subcats: [] },
    },
    redirects: { Q9: 'Q1' },
  };
}

const FILMQ = checkQuestion({
  id: 'test-pixar', prompt: 'Bir Pixar filmi söyle.', category: 'sinema', origin: 'intl', setType: 'closed', profile: 'film',
  sources: [
    { id: 'wd', adapter: 'wikidata', weight: 0.4, match: [{ p: 'P272', v: 'Q127552' }] },
    { id: 'enwiki', adapter: 'wikipedia', weight: 0.5, wiki: 'enwiki', category: 'Category:Pixar animated films' },
  ],
});
const FUTQ = checkQuestion({
  id: 'test-fut', bankQuestionId: 'test-fut', prompt: 'Bir milli futbolcu söyle.', category: 'spor', origin: 'tr', setType: 'curated', profile: 'person',
  sources: [
    { id: 'wd', adapter: 'wikidata', weight: 0.35, weightWhen: [{ path: 'caps', min: 1, weight: 0.6 }], match: [{ p: 'P54', v: 'Q483856', qualifiers: { caps: { p: 'P1350', agg: 'max', type: 'number' } } }] },
    { id: 'cat', adapter: 'wikipedia', weight: 0.45, wiki: 'trwiki', category: 'Kategori:Futbolcular' },
  ],
  rules: [
    { id: 'men-only', rule: 'equals', path: 'facts.sex', value: MALE, onFail: 'reject', onMissing: 'review' },
    { id: 'has-cap', rule: 'min', path: 'source.wd.caps', min: 1, onFail: 'reject', onMissing: 'ignore' },
  ],
});
const LEGQ = checkQuestion({
  id: 'test-legend', prompt: 'Bir efsane söyle.', category: 'spor', origin: 'tr', setType: 'curated', profile: 'person',
  sources: [{ id: 'list', adapter: 'editorial', weight: 0.9, file: 'tests/fixtures/legends.json' }],
});
const BANK = {
  questions: [
    { id: 'test-fut', prompt: 'Bir milli futbolcu söyle.', setType: 'curated', pattern: 'footballer', popSource: 'estimate', answers: [{ text: 'Hakan Şükür', aliases: [], pop: 30 }, { text: 'Lefter', aliases: [], pop: 4 }] },
    { id: 'other', prompt: 'x', setType: 'curated', answers: [{ text: 'Uçaklar', aliases: [], pop: 10 }] },
  ],
  gazetteer: [],
};

async function setup() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'nadir-pipeline-'));
  const profiles = { film: await loadProfile('film'), person: await loadProfile('person') };
  const data = db();
  const client = fakeWikidata(data);
  const store = createStore(dir);
  const run = (question, today) => runQuestion({ question, profile: profiles[question.profile], client, bank: BANK, store, today, baseDir: path.resolve(here, '..') });
  return { dir, data, client, store, run };
}
const byId = (res) => new Map(res.records.map((r) => [r.key, r]));

test('films: discovery, redirects, editorial ids, rules, conflicts, staging', async () => {
  const { dir, run, store } = await setup();
  try {
    const res = await run(FILMQ, T1);
    const r = byId(res);
    assert.deepEqual(res.stats.redirected, [{ from: 'wd:Q9', to: 'wd:Q1' }]);
    assert.equal(r.get('wd:Q1').validity.status, 'validated'); // wd + enwiki (via the redirect) = 0.9
    assert.equal(r.get('wd:Q1').display, 'Oyuncak Hikâyesi');
    assert.deepEqual(r.get('wd:Q1').aliases.map((a) => a.text), ['Toy Story']);
    assert.equal(r.get('wd:Q2').validity.status, 'rejected'); // short
    assert.equal(r.get('wd:Q3').validity.status, 'rejected'); // not released yet
    assert.equal(r.get('wd:Q4').validity.status, 'uncertain'); // one source only
    assert.ok(r.has('ed:work/loving-dory'));
    assert.equal(r.get('ed:work/loving-dory').validity.status, 'uncertain');
    // two different films both called "Cars": the less supported one waits for a human
    assert.equal(r.get('wd:Q6').validity.status, 'validated');
    assert.ok(r.get('wd:Q7').flags.some((f) => f.key === 'same-name'));
    assert.equal(r.get('wd:Q7').validity.status, 'uncertain');
    // a name used by another question is only a note
    assert.ok(r.get('wd:Q4').flags.some((f) => f.key === 'homonym-elsewhere' && f.level === 'note'));
    // no rarity, recognition stays empty, visibility is a separate signal
    assert.deepEqual(r.get('wd:Q1').rarity, { status: 'unassigned' });
    assert.equal(r.get('wd:Q1').recognition, null);
    assert.equal(r.get('wd:Q1').visibility.sitelinks, 90);

    const staging = buildStaging({ question: FILMQ, membership: await store.loadMembership('test-pixar'), bank: BANK, today: T1 });
    assert.deepEqual(staging.additions.map((a) => a.text).sort(), ['Cars', 'Oyuncak Hikâyesi']);
    assert.ok(staging.additions.every((a) => a.pop === null));
    assert.equal(staging.published, false);
    assert.equal(staging.question.setType, 'closed');
    assert.ok(staging.checks.ok, JSON.stringify(staging.checks));
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('footballers: existing answers linked and untouched; women and zero caps rejected; anchored staging', async () => {
  const { dir, run, store } = await setup();
  try {
    const res = await run(FUTQ, T1);
    const r = byId(res);
    assert.equal(res.links.find((l) => l.text === 'Lefter').entityId, 'wd:Q11'); // through the Turkish alias
    const lefter = r.get('wd:Q11');
    assert.equal(lefter.origin, 'existing');
    assert.equal(lefter.display, 'Lefter'); // bank text, never replaced
    assert.deepEqual(lefter.rarity, { status: 'anchored', pop: 4 });
    assert.equal(lefter.proposed.display, 'Lefter Küçükandonyadis'); // only a suggestion
    assert.equal(r.get('wd:Q12').validity.status, 'rejected');
    assert.equal(r.get('wd:Q12').validity.hardFails[0].key, 'rule:men-only');
    assert.equal(r.get('wd:Q13').validity.status, 'rejected');
    assert.equal(r.get('wd:Q14').validity.status, 'uncertain'); // category only: 0.45 (+0.0 support)
    const staging = buildStaging({ question: FUTQ, membership: await store.loadMembership('test-fut'), bank: BANK, today: T1 });
    assert.deepEqual(staging.question.answers, BANK.questions[0].answers);
    assert.ok(staging.checks.anchored.unchanged && staging.checks.anchored.tiersUnchanged);
    assert.equal(staging.additions.length, 0);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('shared entity records across questions; editorial adapter', async () => {
  const { dir, run, store } = await setup();
  try {
    await run(FUTQ, T1);
    const res = await run(LEGQ, T1);
    assert.equal(res.stats.sharedWithOtherQuestions, 1);
    const ents = await store.loadEntities();
    assert.deepEqual(ents.get('wd:Q10').questions, ['test-fut', 'test-legend']);
    assert.ok(ents.has('ed:person/metin-oktay'));
    const metin = byId(res).get('ed:person/metin-oktay');
    assert.equal(metin.display, 'Metin Oktay');
    assert.ok(metin.flags.some((f) => f.key === 'no-wikidata-item'));
    // editorial entries have no class data: the human rule cannot pass on its own
    assert.equal(metin.validity.status, 'uncertain');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('incremental runs keep decisions, dates and dropped candidates; decisions are append-only', async () => {
  const { dir, data, run, store } = await setup();
  try {
    const first = await run(FILMQ, T1);
    const planes = byId(first).get('wd:Q4');
    await store.appendDecisions('test-pixar', [
      makeDecision({ questionId: 'test-pixar', entityId: 'wd:Q4', action: 'reject', by: 'editör', at: T1, basis: planes.basis, note: 'DisneyToon, not Pixar' }),
      makeDecision({ questionId: 'test-pixar', entityId: 'wd:Q7', action: 'defer', by: 'editör', at: T1 }),
    ]);
    const logBefore = await readFile(path.join(dir, 'decisions', 'test-pixar.jsonl'), 'utf8');
    const second = await run(FILMQ, T2);
    const r2 = byId(second);
    assert.equal(r2.get('wd:Q4').reviewState, 'rejected');
    assert.equal(r2.get('wd:Q4').firstSeen, T1);
    assert.equal(r2.get('wd:Q4').lastSeen, T2);
    assert.equal(r2.get('wd:Q7').reviewState, 'deferred');
    assert.equal(second.stats.decisionsApplied, 2);
    assert.equal(await readFile(path.join(dir, 'decisions', 'test-pixar.jsonl'), 'utf8'), logBefore);
    // appending the same decision again adds nothing
    const again = await store.appendDecisions('test-pixar', (await store.readDecisions('test-pixar')).slice(0, 1));
    assert.equal(again.length, 0);

    // Toy Story leaves every source: kept, flagged, still validated history in previousStatus
    data.statements = data.statements.filter((s) => s.item !== 'Q1');
    data.categories['en.wikipedia.org|Category:Pixar animated films'].pages = data.categories['en.wikipedia.org|Category:Pixar animated films'].pages.filter((p) => p.item !== 'Q9');
    data.items.Q6.sitelinks = 75; // a changed fact is reported
    const third = await run(FILMQ, T3);
    const toy = byId(third).get('wd:Q1');
    assert.ok(toy, 'dropped candidate is kept');
    assert.ok(toy.flags.some((f) => f.key === 'source-dropped'));
    assert.equal(toy.validity.status, 'uncertain');
    assert.equal(toy.firstSeen, T1);
    assert.equal(third.stats.carried, 1);
    assert.ok(third.stats.entityChanges.some((c) => c.id === 'wd:Q6' && c.changes.some((x) => x.field === 'signals.sitelinks')));
    const staging = buildStaging({ question: FILMQ, membership: await store.loadMembership('test-pixar'), bank: BANK, today: T3 });
    assert.deepEqual(staging.additions.map((a) => a.text), ['Cars']);
    assert.equal(staging.excluded.editorRejected, 1);
    assert.equal(staging.excluded.deferred, 1);
    const m = await store.loadMembership('test-pixar');
    assert.deepEqual(m.runs.map((x) => x.at), [T1, T2, T3]);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('approved decisions with overrides reach staging; review sheet keeps human columns', async () => {
  const { dir, run, store } = await setup();
  try {
    const first = await run(FILMQ, T1);
    const csv = path.join(dir, 'review.csv');
    await writeQueueCsv(csv, buildQueue(first.records));
    const rows = await readCsv(csv);
    const row = rows.find((x) => x.entityId === 'wd:Q7');
    assert.ok(row, 'conflicted film is in the queue');
    // a reviewer fills two rows, then the pipeline rewrites the sheet
    const { writeFile } = await import('node:fs/promises');
    const { toCsv } = await import('../../pilot/tools/lib/sheets.mjs');
    const { QUEUE_COLUMNS } = await import('../core/review.mjs');
    for (const x of rows) {
      if (x.entityId === 'wd:Q7') Object.assign(x, { decision: 'onay', display_override: 'Arabalar (2011)', reviewer: 'editör' });
      if (x.entityId === 'wd:Q4') Object.assign(x, { decision: 'kabul', add_aliases: 'Planes 1', reviewer: 'editör' });
    }
    await writeFile(csv, toCsv(QUEUE_COLUMNS, rows));
    await writeQueueCsv(csv, buildQueue(first.records));
    const kept = await readCsv(csv);
    assert.equal(kept.find((x) => x.entityId === 'wd:Q7').decision, 'onay');
    const records = new Map(first.records.map((r) => [r.entityId, r]));
    const { decisions } = decisionsFromRows(kept, { questionId: 'test-pixar', existing: [], records, today: T1, defaultReviewer: 'x' });
    await store.appendDecisions('test-pixar', decisions);
    await run(FILMQ, T2);
    const staging = buildStaging({ question: FILMQ, membership: await store.loadMembership('test-pixar'), bank: BANK, today: T2 });
    const texts = staging.additions.map((a) => a.text);
    assert.ok(texts.includes('Arabalar (2011)') || texts.includes('Arabalar 2011'), texts.join(', '));
    const planes = staging.additions.find((a) => a.meta.entityId === 'wd:Q4');
    assert.ok(planes.meta.editorApproved);
    assert.ok(planes.aliases.includes('Planes 1'));
    assert.ok(staging.checks.ok, JSON.stringify(staging.checks.matcher));
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('cli argument parsing', () => {
  const o = parseArgs(['decide', 'sin-pixar', 'wd:Q4', 'approve', '--by=editör', '--add-alias=A', '--add-alias=B', '--offline']);
  assert.deepEqual(o.ids, ['sin-pixar', 'wd:Q4', 'approve']);
  assert.deepEqual(o.flags['add-alias'], ['A', 'B']);
  assert.equal(o.flags.offline, true);
});
