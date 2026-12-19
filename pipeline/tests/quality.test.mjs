// Regression tests for the quality check of 2026-12-19 (pipeline/QUALITY-CHECK.md):
// evidence roles and verification, award evidence classes, alias quality checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evidencePolicy, roleOf, verificationFor, evidenceNotes } from '../core/evidence.mjs';
import { evidenceFor, validate } from '../core/validate.mjs';
import { checkAliases, tokens } from '../core/aliases.mjs';
import { checkQuestion } from '../core/config.mjs';
import { discoveryQuery } from '../sources/wikidata.mjs';
import { evaluateRules } from '../core/rules.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const config = (id) => JSON.parse(readFileSync(path.join(here, '..', 'questions', `${id}.json`), 'utf8'));
const GRAMMY = checkQuestion(config('muz-grammy'));
const PIXAR = checkQuestion(config('sin-pixar'));
const FUT = checkQuestion(config('spor-futbolcu'));

test('evidence policy: award questions need a verifying statement; a category only discovers', () => {
  const p = evidencePolicy(GRAMMY);
  assert.equal(p.requireVerification, true);
  const role = Object.fromEntries(GRAMMY.sources.map((s) => [s.id, roleOf(s, p)]));
  assert.deepEqual(role, { 'wd-grammy': 'verify', 'enwiki-category': 'discovery', 'wd-grammy-nominee': 'context', 'wd-grammy-honorary': 'discovery', 'wd-latin-grammy': 'context' });
  // the pattern alone decides it, for any future award question
  const award = { pattern: 'award-film', sources: [{ id: 'c', adapter: 'wikipedia' }, { id: 's', adapter: 'wikidata' }] };
  assert.equal(roleOf(award.sources[0], evidencePolicy(award)), 'discovery');
  assert.equal(roleOf(award.sources[1], evidencePolicy(award)), 'verify');
  // other questions keep categories as evidence (footballers, Pixar): nothing changes for them
  assert.equal(evidencePolicy(FUT).requireVerification, false);
  assert.ok(PIXAR.sources.every((s) => roleOf(s, evidencePolicy(PIXAR)) === 'verify'));
  assert.throws(() => checkQuestion({ ...GRAMMY, sources: [{ ...GRAMMY.sources[2], weight: 0.3 }] }), /context source carries no weight|discover candidates/);
});

test('category-only Grammy candidates stay uncertain with verification pending, whatever their confidence', () => {
  const p = evidencePolicy(GRAMMY);
  const entry = { sources: { 'enwiki-category': { facts: { category: 'Category:Grammy Award winners', depth: 0 } } }, context: {} };
  const view = { titles: { trwiki: 'X' } };
  const evidence = evidenceFor(GRAMMY, entry, view);
  assert.equal(evidence.find((e) => e.key === 'enwiki-category').role, 'discovery');
  const verification = verificationFor(GRAMMY, p, entry);
  assert.equal(verification.status, 'pending');
  // even with confidence pushed to the top, a pending candidate is never validated
  const v = validate({ evidence: [...evidence, { key: 'x', weight: 1 }], ruleResults: [], verification });
  assert.equal(v.status, 'uncertain');
  assert.equal(v.review[0].key, 'unverified');
  assert.notEqual(v.status, 'rejected'); // kept, not rejected
  // a competitive P166 statement verifies, alone
  const ok = { sources: { 'wd-grammy': { facts: { awards: ['Q1'] } } }, context: {} };
  const vv = verificationFor(GRAMMY, p, ok);
  assert.deepEqual([vv.status, vv.by], ['verified', ['wd-grammy']]);
  assert.equal(validate({ evidence: evidenceFor(GRAMMY, ok, {}), ruleResults: [], verification: vv }).status, 'validated');
});

test('nominees, honorary recipients and Latin Grammy winners are told apart from competitive winners', () => {
  const p = evidencePolicy(GRAMMY);
  const notes = (sources, context) => evidenceNotes(GRAMMY, { sources, context }, verificationFor(GRAMMY, p, { sources, context })).map((f) => f.key);
  const cat = (category) => ({ 'enwiki-category': { facts: { category, depth: 1 } } });
  assert.deepEqual(notes(cat('Category:Grammy Award winners'), { 'wd-grammy-nominee': { facts: {} } }), ['nominee-only']);
  assert.deepEqual(notes(cat('Category:Grammy Lifetime Achievement Award winners'), {}), ['honorary-only']);
  assert.deepEqual(notes(cat('Category:Grammy Award winners'), { 'wd-grammy-honorary': { facts: {} } }), ['honorary-only']);
  assert.deepEqual(notes(cat('Category:Grammy Award winners'), { 'wd-latin-grammy': { facts: {} } }), ['latin-grammy-only']);
  // a verified winner who was also nominated or honoured needs no note
  assert.deepEqual(notes({ ...cat('Category:Grammy Lifetime Achievement Award winners'), 'wd-grammy': { facts: {} } }, { 'wd-grammy-nominee': { facts: {} } }), []);
});

test('the competitive-award query excludes honorary awards and Latin Grammys; nominations use P1411', () => {
  const [wd, , nominee, honorary, latin] = GRAMMY.sources;
  const q = discoveryQuery(wd);
  assert.match(q, /\?item p:P166 \?s0 \. \?s0 ps:P166 \?v0/);
  assert.match(q, /\?v0 \(wdt:P361\|wdt:P31\|wdt:P279\) wd:Q41254 \./);
  assert.match(q, /FILTER\(\?v0 NOT IN \(wd:Q935843, wd:Q1542347, wd:Q5593916, wd:Q17011048\)\)/);
  assert.match(q, /FILTER NOT EXISTS \{ \?v0 \(wdt:P361\|wdt:P31\|wdt:P279\) wd:Q921469 \. \}/);
  assert.match(discoveryQuery(nominee), /p:P1411/);
  assert.match(discoveryQuery(honorary), /VALUES \?v0 \{ wd:Q935843 wd:Q1542347 wd:Q5593916 wd:Q17011048 \}/);
  assert.match(discoveryQuery(latin), /wd:Q921469 \./);
  assert.throws(() => discoveryQuery({ id: 'x', match: [{ p: 'P166', v: 'Q1', values: ['Q2'] }] }), /one of v, values or via/);
  assert.throws(() => discoveryQuery({ id: 'x', match: [{ p: 'P166', v: 'Q1', exclude: ['Q2'] }] }), /exclude needs/);
});

test('Pixar: a direct-to-video film is rejected (Buzz Lightyear of Star Command: The Adventure Begins)', () => {
  const view = { kinds: ['film'], facts: { released: '2000-08-08', durationMin: 70, distribution: ['Q723685', 'Q844580'] } };
  const [r] = evaluateRules(PIXAR.rules, view, { today: '2026-12-19' });
  assert.deepEqual([r.id, r.outcome, r.effect], ['theatrical', 'fail', 'reject']);
  // Toy Story 2 and Monsters University are also marked direct-to-video on Wikidata, but they
  // have box-office figures: a theatrical release, so the rule does not apply
  assert.equal(evaluateRules(PIXAR.rules, { facts: { distribution: ['Q844580', 'Q723685'], boxOffice: 743559607 } }, { today: '2026-12-19' })[0].outcome, 'skipped');
  // a theatrical film, or one with no distribution data, is unaffected
  assert.equal(evaluateRules(PIXAR.rules, { facts: { distribution: ['Q723685'] } }, { today: '2026-12-19' })[0].outcome, 'pass');
  assert.equal(evaluateRules(PIXAR.rules, { facts: {} }, { today: '2026-12-19' })[0].effect, null);
});

// --- alias quality ----------------------------------------------------------------

const rec = (entityId, display, aliases, extra = {}) => ({
  entityId, key: entityId, display, type: 'person', origin: 'discovered', flags: [],
  aliases: aliases.map((text) => ({ text, from: 'tr-aliases' })), validity: { status: 'validated' }, ...extra,
});
const ent = (qid, labels, extra = {}) => [`wd:${qid}`, { qid, labels, titles: {}, facts: {}, ...extra }];
const held = (r) => (r.aliasesHeld || []).map((a) => `${a.text}:${a.check}`);
const kept = (r) => r.aliases.map((a) => a.text);

test('alias checks: a song title is not a band alias (TLC: “Diggin on you”)', () => {
  const tlc = rec('wd:Q742804', 'TLC', ['Diggin on you', 'T.L.C.'], { type: 'group' });
  const entities = new Map([ent('Q742804', { en: 'TLC' })]);
  checkAliases([tlc], {
    entities, policy: { aliasChecks: { workProps: ['P175'] } },
    works: new Map([['Q742804', [{ qid: 'Q3707579', label: "Diggin' on You" }, { qid: 'Q1', label: 'Waterfalls' }]]]),
  });
  assert.deepEqual(held(tlc), ['Diggin on you:work-title']);
  assert.deepEqual(kept(tlc), ['T.L.C.']);
  assert.ok(tlc.flags.some((f) => f.key === 'alias-held' && f.level === 'note'));
});

test('alias checks: self-titled works, recorded birth names and honorifics are not held', () => {
  const beatles = rec('wd:Q1299', 'The Beatles', ['Beatles'], { type: 'group' });
  const chong = rec('wd:Q9', 'Cheech & Chong', ['Cheech and Chong'], { type: 'group' });
  const entities = new Map([ent('Q1299', { en: 'The Beatles' }), ent('Q9', { en: 'Cheech & Chong' }),
    ent('Q10', { en: 'Fergie' }, { facts: { sex: { value: 'Q6581072' }, birthName: { value: ['Stacy Ann Ferguson'] } } }),
    ent('Q11', { en: 'Olivia Newton-John' }, { facts: { sex: { value: 'Q6581072' } } })]);
  const works = new Map([['Q1299', [{ qid: 'Q3112872', label: 'The Beatles' }]], ['Q9', [{ qid: 'Q5089255', label: 'Cheech and Chong' }]]]);
  const fergie = rec('wd:Q10', 'Fergie', ['Stacy Ferguson', 'Stacy Ann Ferguson', 'Klay Thompson']);
  const olivia = rec('wd:Q11', 'Olivia Newton-John', ['Dame Olivia Newton-John']);
  checkAliases([beatles, chong, fergie, olivia], { entities, works, givenNames: new Map([['Dame', ['male']]]),
    policy: { aliasChecks: { workProps: ['P175'], personNames: true, givenNameSex: true } } });
  assert.deepEqual(held(beatles), []); // the album is called after the band
  assert.deepEqual(held(chong), []);
  assert.deepEqual(held(fergie), ['Klay Thompson:unrelated-name']); // the birth name is recorded on Wikidata
  assert.deepEqual(held(olivia), []); // an honorific, not a respelled given name
  const weeknd = rec('wd:Q12', 'The Weeknd', ['Weeknd']);
  checkAliases([weeknd], { entities: new Map([ent('Q12', { en: 'The Weeknd' }, { facts: { birthName: { value: ['Abel Tesfaye'] } } })]), policy: { aliasChecks: { personNames: true } } });
  assert.deepEqual(held(weeknd), []); // the same name without its article
});

test('alias checks: a given name of the other sex is held (Mevlüt Erdinç: “Mevlüde Erdiniç”); spelling variants stay', () => {
  const r = rec('wd:Q440846', 'Mevlüt Erdinç', ['Mevlut Erding', 'Mevlüd Erdinç', 'Mevlüde Erdiniç']);
  const entities = new Map([ent('Q440846', { tr: 'Mevlüt Erdinç' }, { facts: { sex: { value: 'Q6581097' } } })]);
  const givenNames = new Map([['Mevlüde', ['female']], ['Mevlüt', ['male']], ['Mevlut', ['male']]]);
  checkAliases([r], { entities, policy: { aliasChecks: { givenNameSex: true, personNames: true } }, givenNames });
  assert.deepEqual(held(r), ['Mevlüde Erdiniç:given-name-sex']);
  assert.deepEqual(kept(r), ['Mevlut Erding', 'Mevlüd Erdinç']);
  // a unisex name (Deniz) is never held for sex
  const d = rec('wd:Q1', 'Deniz Barış', ['Deniz Barıs']);
  checkAliases([d], { entities: new Map([ent('Q1', { tr: 'Deniz Barış' }, { facts: { sex: { value: 'Q6581097' } } })]), policy: { aliasChecks: { givenNameSex: true } }, givenNames: new Map([['Deniz', ['female', 'unisex']]]) });
  assert.deepEqual(held(d), []);
});

test('alias checks: a person alias with no name in common is held for a human; nicknames with a shared name stay', () => {
  const r = rec('wd:Q2', 'Mehmet Özdilek', ['Şifo Mehmet', 'Ahmet Yılmaz', 'Mehmet Özdilekk']);
  checkAliases([r], { entities: new Map([ent('Q2', { tr: 'Mehmet Özdilek' })]), policy: { aliasChecks: { personNames: true } } });
  assert.deepEqual(held(r), ['Ahmet Yılmaz:unrelated-name']); // "ahmet" is two edits from "mehmet"
  assert.deepEqual(kept(r), ['Şifo Mehmet', 'Mehmet Özdilekk']);
  const s = rec('wd:Q3', 'Lütfü Aksoy', ['Lütfi aksoy', 'Cemal Kara']);
  checkAliases([s], { entities: new Map([ent('Q3', { tr: 'Lütfü Aksoy' })]), policy: { aliasChecks: { personNames: true } } });
  assert.deepEqual(held(s), ['Cemal Kara:unrelated-name']);
  assert.deepEqual(kept(s), ['Lütfi aksoy']);
  // groups are not people: no person-name check
  const g = rec('wd:Q4', 'Bon Jovi', ['Totally Different'], { type: 'group' });
  checkAliases([g], { entities: new Map([ent('Q4', { en: 'Bon Jovi' })]), policy: { aliasChecks: { personNames: true } } });
  assert.deepEqual(held(g), []);
});

test('alias checks: a shortened name that fits another candidate is held (“Monsters”); unambiguous ones stay', () => {
  const inc = rec('wd:Q187726', 'Sevimli Canavarlar', ['Monsters, Inc.', 'Monsters'], { type: 'work' });
  const uni = rec('wd:Q641362', 'Sevimli Canavarlar Üniversitesi', ['Monsters University'], { type: 'work' });
  const inc2 = rec('wd:Q213326', 'İnanılmaz Aile', ['The Incredibles', 'Incredibles'], { type: 'work' });
  const inc3 = rec('wd:Q24832112', 'İnanılmaz Aile 2', ['Incredibles 2'], { type: 'work' });
  const ele = rec('wd:Q112801489', 'Elemental: Doğanın Güçleri', ['Elemental'], { type: 'work' });
  const entities = new Map([ent('Q187726', { en: 'Monsters, Inc.' }), ent('Q641362', { en: 'Monsters University' }),
    ent('Q213326', { en: 'The Incredibles' }), ent('Q24832112', { en: 'Incredibles 2' }), ent('Q112801489', { tr: 'Elemental: Doğanın Güçleri' })]);
  checkAliases([inc, uni, inc2, inc3, ele], { entities, policy: {} });
  assert.deepEqual(held(inc), ['Monsters:ambiguous-fragment']);
  assert.deepEqual(kept(inc), ['Monsters, Inc.']);
  assert.deepEqual(held(inc2), []); // "Incredibles" is the full title without its article, not a fragment
  assert.deepEqual(held(ele), []); // nothing else is called "Elemental"
  assert.deepEqual(tokens('The Monsters, Inc.'), ['monsters', 'inc']);
});

test('alias checks never touch bank aliases of existing answers', () => {
  const r = rec('wd:Q5', 'Lefter', [], { origin: 'existing', bank: { text: 'Lefter', aliases: ['Cemal Kara'] }, proposed: { display: 'Lefter Küçükandonyadis', aliases: [{ text: 'Cemal Kara', from: 'tr-aliases' }] } });
  checkAliases([r], { entities: new Map([ent('Q5', { tr: 'Lefter Küçükandonyadis' })]), policy: { aliasChecks: { personNames: true } } });
  assert.deepEqual(r.bank.aliases, ['Cemal Kara']);
  assert.deepEqual(r.proposed.aliasesHeld.map((a) => a.check), ['unrelated-name']);
});

test('pattern rule: a name that does not fit the question waits for review; a bad regex fails at config time', async () => {
  const { checkRule } = await import('../core/rules.mjs');
  const rule = { id: 'university-name', rule: 'pattern', path: 'names.display', pattern: '(üniversite|enstitü)', onFail: 'review', onMissing: 'review' };
  const run = (display) => evaluateRules([rule], { names: { display } }, { today: '2026-12-19' })[0];
  assert.equal(run('Hacettepe Üniversitesi').outcome, 'pass');
  assert.equal(run('İZMİR YÜKSEK TEKNOLOJİ ENSTİTÜSÜ').outcome, 'pass'); // case-insensitive, Unicode
  const f = run('Sanâyi-i Nefîse Mektebi');
  assert.equal(f.outcome, 'fail');
  assert.equal(f.effect, 'review');
  assert.equal(run(null).effect, 'review');
  assert.throws(() => checkRule({ ...rule, pattern: '(' }));
});

test('discovery filters: sitelink floor and required Wikipedia article are part of the query', () => {
  const src = { id: 's', adapter: 'wikidata', role: 'verify', match: [{ p: 'P31', v: 'Q5' }], minSitelinks: 4, requireArticle: 'trwiki' };
  const q = discoveryQuery(src);
  assert.match(q, /wikibase:sitelinks \?sitelinks/);
  assert.match(q, /FILTER\(\?sitelinks >= 4\)/);
  assert.match(q, /schema:isPartOf <https:\/\/tr\.wikipedia\.org\/>/);
});
