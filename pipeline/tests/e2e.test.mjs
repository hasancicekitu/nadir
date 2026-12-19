// End to end, offline: three questions through the real pipeline against a fake
// Wikidata service, a shared store in a temporary directory and a small bank.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeWikidata } from './fake-wikidata.mjs';
import { createStore } from '../core/store.mjs';
import { runQuestion } from '../core/run.mjs';
import { loadProfile, checkQuestion } from '../core/config.mjs';
import { buildStaging } from '../core/export.mjs';
import { buildQueue, writeQueueCsv, readCsv, decisionsFromRows, queueRow } from '../core/review.mjs';
import { makeDecision } from '../core/decisions.mjs';
import { parseArgs } from '../cli.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const T1 = '2026-12-19', T2 = '2026-12-20', T3 = '2026-12-21';
const FEATURE = 'Q29168811', SHORT = 'Q24862', FILM = 'Q11424', HUMAN = 'Q5', MALE = 'Q6581097', FEMALE = 'Q6581072';
const GROUP = 'Q215380', MUSICIAN = 'Q639669', DTV = 'Q844580';
const realConfig = (id) => JSON.parse(readFileSync(path.join(here, '..', 'questions', `${id}.json`), 'utf8'));

function db() {
  const film = (tr, en, released, seconds, extra = {}) => ({ tr, trwiki: tr, en, enwiki: en, classes: [FEATURE], claims: { P577: [`${released}T00:00:00Z`] }, quantities: { P2047: [seconds] }, sitelinks: 40, ...extra });
  const person = (tr, sex, extra = {}) => ({ tr, trwiki: tr, en: tr, classes: [HUMAN], claims: { P21: [sex], P569: ['1971-09-01T00:00:00Z'] }, sitelinks: 30, ...extra });
  const musician = (en, claims = {}) => ({ en, enwiki: en, classes: [HUMAN], claims: { P21: [MALE], P106: [MUSICIAN], ...claims }, sitelinks: 20 });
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
      Q15: person('Mevlüt Deneme', MALE, { aliases: { tr: ['Mevlüde Denemi', 'Mevlüd Deneme'], en: [] } }),
      Q8: film(null, 'Buzz Lightyear of Star Command: The Adventure Begins', '2000-08-08', 4200, { claims: { P577: ['2000-08-08T00:00:00Z'], P437: ['Q723685', DTV] } }),
      Q16: film('Oyuncak Hikâyesi 2', 'Toy Story 2', '1999-11-24', 5520, { claims: { P577: ['1999-11-24T00:00:00Z'], P437: [DTV], P2142: ['497366869'] } }),
      // Grammy: musicians and a group
      Q40: { en: 'TLC', enwiki: 'TLC (group)', classes: [GROUP], aliases: { tr: ['Diggin on you', 'T Boz Chilli Left Eye'], en: [] }, sitelinks: 60 },
      Q41: musician('Frank Testo'), Q42: musician('Old Legend'), Q43: musician('Honor Only'),
      Q44: musician('Latin Star'), Q45: musician('Band Member', { P463: ['Q40'] }), Q46: musician('Real Winner'),
    },
    subclass: { [FEATURE]: [FEATURE, FILM], [SHORT]: [SHORT, FILM], [HUMAN]: [HUMAN], [GROUP]: [GROUP], [MUSICIAN]: [MUSICIAN] },
    partOf: { Q41254: ['Q900', 'Q935843'], Q921469: ['Q960'] }, // a competitive category, an honorary award; a Latin Grammy category
    works: [{ work: 'Q50', label: "Diggin' on You", p: 'P175', item: 'Q40' }],
    givenNames: { Mevlüde: ['Q11879590'], Mevlut: ['Q12308941'] },
    statements: [
      { item: 'Q1', p: 'P272', v: 'Q127552' }, { item: 'Q2', p: 'P272', v: 'Q127552' }, { item: 'Q3', p: 'P272', v: 'Q127552' },
      { item: 'Q4', p: 'P272', v: 'Q127552' }, { item: 'Q6', p: 'P272', v: 'Q127552' }, { item: 'Q7', p: 'P272', v: 'Q127552' },
      { item: 'Q10', p: 'P54', v: 'Q483856', qualifiers: { P1350: 112 } }, { item: 'Q11', p: 'P54', v: 'Q483856', qualifiers: { P1350: 2 } },
      { item: 'Q12', p: 'P54', v: 'Q483856', qualifiers: { P1350: 4 } }, { item: 'Q13', p: 'P54', v: 'Q483856', qualifiers: { P1350: 0 } },
      { item: 'Q15', p: 'P54', v: 'Q483856', qualifiers: { P1350: 3 } }, { item: 'Q8', p: 'P272', v: 'Q127552' }, { item: 'Q16', p: 'P272', v: 'Q127552' },
      { item: 'Q40', p: 'P166', v: 'Q900' }, { item: 'Q46', p: 'P166', v: 'Q900' }, { item: 'Q41', p: 'P1411', v: 'Q900' },
      { item: 'Q43', p: 'P166', v: 'Q935843' }, { item: 'Q44', p: 'P166', v: 'Q960' },
    ],
    categories: {
      'en.wikipedia.org|Category:Pixar animated films': { pages: [{ title: 'Toy Story', item: 'Q9' }, { title: 'Cars (film)', item: 'Q6' }, { title: 'Cars (2011 film)', item: 'Q7' }, { title: 'Coco 2', item: 'Q3' }, { title: 'Loving Dory' }, { title: 'Buzz Lightyear of Star Command: The Adventure Begins', item: 'Q8' }, { title: 'Toy Story 2', item: 'Q16' }], subcats: [] },
      'tr.wikipedia.org|Kategori:Futbolcular': { pages: [{ title: 'Hakan Şükür', item: 'Q10' }, { title: 'Lefter Küçükandonyadis', item: 'Q11' }, { title: 'Kategori Oyuncu', item: 'Q14' }, { title: 'Mevlüt Deneme', item: 'Q15' }], subcats: [] },
      'en.wikipedia.org|Category:Grammy Award winners': {
        pages: ['Q40', 'Q41', 'Q43', 'Q44', 'Q45'].map((item) => ({ title: item, item })),
        subcats: ['Category:Grammy Lifetime Achievement Award winners', 'Category:Grammy Award–winning albums'],
      },
      'en.wikipedia.org|Category:Grammy Lifetime Achievement Award winners': { pages: [{ title: 'Old Legend', item: 'Q42' }], subcats: [] },
      'en.wikipedia.org|Category:Grammy Award–winning albums': { pages: [{ title: 'Some Album', item: 'Q99' }], subcats: [] },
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
  rules: realConfig('sin-pixar').rules, // the real direct-to-video rule
});
const GRAMQ = checkQuestion(realConfig('muz-grammy'));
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
  const profiles = { film: await loadProfile('film'), person: await loadProfile('person'), 'musical-artist': await loadProfile('musical-artist') };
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
    // both sources list it, but it went straight to video (quality check 2026-12-19)
    assert.equal(r.get('wd:Q8').validity.status, 'rejected');
    assert.equal(r.get('wd:Q8').validity.hardFails[0].key, 'rule:theatrical');
    assert.equal(r.get('wd:Q16').validity.status, 'validated'); // also "direct-to-video", but has a box office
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
    assert.deepEqual(staging.additions.map((a) => a.text).sort(), ['Cars', 'Oyuncak Hikâyesi', 'Oyuncak Hikâyesi 2']);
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
    // a corrupted alias with a woman's given name is held; the spelling variant stays
    assert.deepEqual(staging.additions.map((a) => [a.text, a.aliases]), [['Mevlüt Deneme', ['Mevlüd Deneme']]]);
    assert.deepEqual(r.get('wd:Q15').aliasesHeld.map((a) => [a.text, a.check]), [['Mevlüde Denemi', 'given-name-sex']]);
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
    assert.deepEqual(staging.additions.map((a) => a.text), ['Cars', 'Oyuncak Hikâyesi 2']);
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

test('Grammy: only a competitive-award statement validates; category-only candidates wait for verification and are promoted later', async () => {
  const { dir, data, run, store } = await setup();
  try {
    const first = await run(GRAMQ, T1);
    const r = byId(first);
    // verified competitive winners
    for (const id of ['wd:Q40', 'wd:Q46']) {
      assert.equal(r.get(id).validity.status, 'validated', id);
      assert.deepEqual(r.get(id).verification.by, ['wd-grammy']);
    }
    // the song title is not an alias of the group
    assert.deepEqual(r.get('wd:Q40').aliasesHeld.map((a) => [a.text, a.check]), [['Diggin on you', 'work-title']]);
    assert.ok(!r.get('wd:Q40').aliases.some((a) => a.text === 'Diggin on you'));
    // everything the category alone found is kept as uncertain, pending, with the reason told apart
    const note = (id) => r.get(id).flags.filter((f) => f.level === 'note').map((f) => f.key).filter((k) => k !== 'alias-held');
    const expect = { 'wd:Q41': ['nominee-only'], 'wd:Q42': ['honorary-only'], 'wd:Q43': ['honorary-only'], 'wd:Q44': ['latin-grammy-only'], 'wd:Q45': ['band-credit-only'] };
    for (const [id, keys] of Object.entries(expect)) {
      assert.equal(r.get(id).validity.status, 'uncertain', id);
      assert.equal(r.get(id).verification.status, 'pending', id);
      assert.equal(r.get(id).validity.review[0].key, 'unverified', id);
      assert.deepEqual(note(id), keys, id);
    }
    assert.ok(!r.has('wd:Q99'), 'albums subcategory excluded');
    const { byStatus, ...verif } = first.stats.verification;
    assert.deepEqual(verif, { verified: 2, pending: 5, notRequired: 0, newlyVerified: 0 });
    assert.deepEqual(byStatus, { 'verified/validated': 2, 'pending/uncertain': 5 });
    // all of them are in the review queue, after anything that needs a human for another reason
    const queue = buildQueue(first.records);
    assert.deepEqual(queue.map((q) => q.record.entityId).sort(), Object.keys(expect).sort());
    assert.match(queueRow(queue[0]).verification, /pending/);
    const staging = buildStaging({ question: GRAMQ, membership: await store.loadMembership('muz-grammy'), bank: BANK, today: T1 });
    assert.deepEqual(staging.additions.map((a) => a.meta.entityId).sort(), ['wd:Q40', 'wd:Q46']);
    assert.ok(staging.additions.every((a) => a.meta.verification === 'verified' && a.pop === null));

    // an editor approves one by hand; Wikidata later records a win for another
    await store.appendDecisions('muz-grammy', [makeDecision({ questionId: 'muz-grammy', entityId: 'wd:Q42', action: 'approve', by: 'editör', at: T1, basis: r.get('wd:Q42').basis })]);
    data.statements.push({ item: 'Q41', p: 'P166', v: 'Q900' });
    const second = await run(GRAMQ, T2);
    const r2 = byId(second);
    assert.equal(r2.get('wd:Q41').validity.status, 'validated');
    assert.equal(r2.get('wd:Q41').previousStatus, 'uncertain');
    assert.equal(r2.get('wd:Q41').verification.since, T2);
    assert.equal(second.stats.verification.newlyVerified, 1);
    assert.equal(r2.get('wd:Q42').reviewState, 'approved'); // the decision is kept
    assert.ok(!r2.get('wd:Q42').flags.some((f) => f.key === 'decision-stale'));
    assert.deepEqual([...r2.keys()].sort(), [...r.keys()].sort()); // stable ids
    const staging2 = buildStaging({ question: GRAMQ, membership: await store.loadMembership('muz-grammy'), bank: BANK, today: T2 });
    assert.deepEqual(staging2.additions.map((a) => a.meta.entityId).sort(), ['wd:Q40', 'wd:Q41', 'wd:Q42', 'wd:Q46']);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('cli argument parsing', () => {
  const o = parseArgs(['decide', 'sin-pixar', 'wd:Q4', 'approve', '--by=editör', '--add-alias=A', '--add-alias=B', '--offline']);
  assert.deepEqual(o.ids, ['sin-pixar', 'wd:Q4', 'approve']);
  assert.deepEqual(o.flags['add-alias'], ['A', 'B']);
  assert.equal(o.flags.offline, true);
});
