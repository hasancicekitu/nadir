// Task 6B: everyday life and association questions (pipeline/everyday -> staging bank).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadBank, checkBank } from '../tools/check-bank.mjs';
import { buildEveryday, parseRegistry, parseRelations, resolveQuestion, scoreRelation, inflectionCandidates, AMBIGUITY_HINT } from '../tools/everyday.mjs';
import { loadEval, runEval } from '../tools/everyday-eval.mjs';
import { checkQuestionMeta } from '../tools/stage-new.mjs';
import { createMatcher, matcherConfig } from '../src/core/match.js';
import { createGame } from '../src/core/engine.js';
import { EstimateProvider } from '../src/data/popularity.js';
import { TIERS } from '../src/config.js';

const DIR = fileURLToPath(new URL('../pipeline/everyday/', import.meta.url));
const STAGING = fileURLToPath(new URL('../staging/bank/', import.meta.url));
const built = await buildEveryday(DIR);
const prod = await loadBank();
const stage = existsSync(STAGING) ? await loadBank(STAGING) : null;
const skip = !(stage?.manifest.everydayQuestions) && 'no staging bank with everyday questions';
const EV = stage ? stage.questions.filter((q) => q.meta?.batch === 'everyday-v1') : [];
const matcher = stage ? createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config: matcherConfig(stage.manifest) }) : null;
const Q = (id) => EV.find((q) => q.id === id);
const say = (id, input) => matcher.check(Q(id), input);
const tierOf = (b, qid, cid) => b.decisions.find((d) => d.questionId === qid && d.conceptId === cid && d.decision === 'include')?.tier;
const metaFile = (f) => JSON.parse(readFileSync(new URL(`../staging/meta/${f}`, import.meta.url), 'utf8'));

// ------------------------------------------------------------------ content system
test('everyday: registry and relations compile without errors; 50 questions in four categories', () => {
  assert.deepEqual(built.errors, []);
  assert.equal(built.questions.length, 50);
  const byCat = {};
  for (const q of built.questions) byCat[q.category] = (byCat[q.category] ?? 0) + 1;
  assert.deepEqual(byCat, { ev: 15, mekan: 12, nesne: 10, sosyal: 13 });
  for (const id of ['ev-buzdolabi', 'ev-yatak-odasi', 'ev-raf', 'mekan-koy', 'mekan-avm', 'mekan-torpido', 'mekan-ogrenci-canta', 'sosyal-dugun',
    'ev-elektrik', 'ev-banyo', 'mekan-otel', 'sosyal-sahil', 'sosyal-piknik', 'ev-tasinma', 'sosyal-odunc']) assert.ok(built.questions.some((q) => q.id === id), id);
});

test('everyday: every question has at least 80 valid answers and states its scope', () => {
  for (const q of built.questions) {
    assert.ok(q.answers.length >= 80, `${q.id}: ${q.answers.length}`);
    assert.ok(q.meta.scope && q.meta.scope.length > 30, q.id);
  }
});

test('everyday: concepts are defined once and reused across questions (no per-question copies)', () => {
  const r = built.registry;
  assert.ok(r.concepts > 2500 && r.used / r.concepts > 0.9, JSON.stringify(r));
  assert.ok(r.reusedIn2plus > 1000, 'most concepts answer several questions');
  assert.ok(r.reusedIn5plus > 300);
  // no concept name carries a question context ("Çöp kutusu park")
  for (const c of built.reg.concepts.values()) {
    const m = c.name.match(/^(.+) (park|avm|otel|ofis|okul|hastane|market|plaj|köy)$/i);
    assert.ok(!(m && built.reg.byKey.exact(m[1])), `${c.name}: a per-context copy of ${m?.[1]}`);
  }
  // the same concept answers in very different questions
  const where = (name) => built.decisions.filter((d) => d.decision === 'include' && d.text === name).map((d) => d.questionId);
  assert.ok(where('Termometre').includes('ev-hasta') && where('Termometre').length >= 5);
  assert.ok(where('Şemsiye').length >= 4);
});

test('everyday: folded twins (Masa / Maşa) never answer the same question', () => {
  for (const q of built.questions) {
    const ids = new Set(built.decisions.filter((d) => d.questionId === q.id && d.decision === 'include').map((d) => d.conceptId));
    for (const id of ids) for (const t of built.reg.foldedTwins.get(id) ?? []) assert.ok(!ids.has(t), `${q.id}: ${id} / ${t}`);
  }
});

test('everyday: DSL precedence — exclude beats groups and explicit items, review keeps a concept out, unknown "?" items queue', () => {
  const reg = parseRegistry([{ name: 'r.txt', text: '## g | G | ev/x | fam=2 spec=2\nElma\nArmut\nKiraz\n## h | H | ev/y\nMasa\nMaşa {fam=2}\n' }]);
  assert.deepEqual(reg.errors, []);
  const rel = parseRelations([{ name: 'q.txt', text: '@ t\ncore: Elma+\ntypical: g:g -Kiraz; Bilinmeyen?\nplausible: Armut\nexclude: Kiraz — örnek\nreview: Armut — emin değiliz\nambiguous: Meyve\n' }]);
  const r = resolveQuestion(rel.byQuestion.get('t'), reg);
  assert.deepEqual(r.errors, []);
  const ids = r.relations.map((x) => x.conceptId).sort();
  assert.deepEqual(ids, ['kv:elma']);
  assert.equal(r.relations[0].level, 'core');
  assert.ok(r.review.some((x) => x.text === 'Bilinmeyen' && x.conceptId === null));
  assert.ok(r.review.some((x) => x.conceptId === 'kv:armut'));
  assert.deepEqual(r.ambiguous.map((x) => x.text), ['Meyve']);
  // folded lookup finds a unique concept ("Elma" typed without accents), exact-only for review/exclude
  assert.equal(reg.byKey.get('kiraz'), 'kv:kiraz');
  assert.equal(reg.byKey.exact('Masa'), 'kv:masa');
  assert.notEqual(reg.byKey.exact('Masa'), reg.byKey.exact('Maşa'));
  // an unknown item without "?" is an authoring error, never a silent drop
  const bad = resolveQuestion(parseRelations([{ name: 'q.txt', text: '@ u\ncore: Yok böyle\n' }]).byQuestion.get('u'), reg);
  assert.equal(bad.errors.length, 1);
});

// ------------------------------------------------------------------ final QC (rules, editorial decisions, review queue)
const dec = (qid, text, kind) => built.decisions.find((d) => d.questionId === qid && d.text === text && (!kind || d.decision === kind));

test('everyday QC: owner-approved answers stay in, with the decision recorded on them', () => {
  for (const [qid, text] of [['ev-balkon', 'Buzdolabı'], ['nesne-yuvarlak', 'Masa'], ['nesne-ahsap', 'Cetvel']]) {
    const d = dec(qid, text, 'include');
    assert.ok(d, `${qid}: ${text}`);
    assert.equal(d.editorial?.decision, 'keep');
    assert.equal(d.editorial?.by, 'proje sahibi');
    assert.ok(d.editorial.date && d.editorial.source);
  }
  // the matching eval rulings travel with the build; the frozen eval file itself is never edited
  assert.deepEqual(built.evalRulings.map((r) => `${r.questionId}|${r.input}|${r.kind}->${r.ruling}`).sort(),
    ['ev-balkon|Buzdolabı|invalid->valid', 'nesne-ahsap|Cetvel|invalid->valid', 'nesne-yuvarlak|Masa|invalid->valid']);
});

test('everyday QC: question rules remove implausible creative answers and keep their scores in the log', () => {
  const gone = [['ev-tasinma', 'Elektrik sayacı', 'tasinma-mulk'], ['sosyal-mac', 'Ölüm sessizliği', 'gorulebilir'],
    ['nesne-pilli', 'Akü', 'pilli-pil'], ['nesne-fisli', 'Tramvay', 'fisli-priz']];
  for (const [qid, text, rule] of gone) {
    assert.equal(dec(qid, text, 'include'), undefined, `${qid}: ${text} still included`);
    const d = dec(qid, text, 'exclude');
    assert.equal(d?.rule, rule, `${qid}: ${text}`);
    assert.ok(d.level && d.tier >= 1 && Number.isFinite(d.score), 'excluded relation keeps level, tier and score');
  }
  // surprising but plausible answers the owner wants rewarded stay
  for (const [qid, text] of [['mekan-sinif', 'Sıraya yapışmış sakız'], ['mekan-torpido', 'Cam kırıcı'], ['mekan-havalimani', 'Asker uğurlaması']]) {
    assert.ok(dec(qid, text, 'include'), `${qid}: ${text} must stay playable`);
  }
  // rules are scoped: a sound is still a fine answer where sounds are asked for
  const scoped = built.rules.questionRules.flatMap((r) => r.questions);
  assert.ok(scoped.length > 0 && scoped.length < built.questions.length * 2);
});

test('everyday QC: editorial exclusions carry provenance; every decision refers to a real relation', () => {
  const ex = built.decisions.filter((d) => d.decision === 'exclude' && d.editorial);
  assert.ok(ex.length >= 12);
  for (const d of ex) assert.ok(d.editorial.by && d.editorial.date && d.editorial.reason && d.level && d.tier, `${d.questionId}: ${d.text}`);
  assert.deepEqual(built.errors, [], 'an unused or dangling editorial decision is a build error');
});

test('everyday QC: review records are resolved by reusable rules or queued with a risk class', () => {
  const resolved = built.decisions.filter((d) => d.decision === 'review-resolved');
  const queued = built.decisions.filter((d) => d.decision === 'review');
  assert.ok(resolved.length > 50);
  for (const d of resolved) assert.ok(d.resolution && d.rule && d.risk, JSON.stringify(d));
  assert.equal(queued.length, built.reviewQueue.length);
  for (const r of built.reviewQueue) assert.ok(r.risk, JSON.stringify(r));
  assert.ok(built.reviewQueue.length < 150, `review queue ${built.reviewQueue.length}`);
  assert.equal(dec('ev-raf', 'Mumya', 'review-resolved')?.rule, 'saka-kurgu');
  // a queued record never reaches the bank
  for (const r of built.reviewQueue) if (r.conceptId) assert.equal(tierOf(built, r.questionId, r.conceptId), undefined, `${r.questionId}: ${r.text}`);
});

test('everyday QC: the creative-answer sample is reproducible, order-independent and its verdicts are applied', async () => {
  const { population, draw, STRATA } = await import('../pipeline/tools/everyday-qc-sample.mjs');
  const sample = JSON.parse(readFileSync(new URL('../pipeline/everyday/qc/sample-2026-12-20.json', import.meta.url), 'utf8'));
  assert.ok(sample.items.length >= 100);
  assert.equal(STRATA.length, sample.strata.length);
  const pop = population(built.decisions);
  const a = draw(pop, 'test-seed'), b = draw([...pop].reverse(), 'test-seed');
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, draw(pop, 'other-seed'));
  for (const it of sample.items) {
    const inc = built.decisions.find((d) => d.questionId === it.questionId && d.conceptId === it.conceptId && d.decision === 'include');
    if (it.verdict === 'exclude') assert.equal(inc, undefined, `${it.questionId}: ${it.text}`);
    else assert.ok(inc, `${it.questionId}: ${it.text}`);
    if (it.verdict === 'relevel') assert.notEqual(inc.level, it.level, `${it.questionId}: ${it.text} not relevelled`);
  }
});

// ------------------------------------------------------------------ contextual rarity
const profile = JSON.parse(readFileSync(new URL('../pipeline/everyday/scoring.json', import.meta.url), 'utf8'));
const C = (fam, spec) => ({ id: 'kv:x', fam, spec });
test('everyday rarity: level drives the tier; familiarity, specificity and salience adjust it by at most a step or two', () => {
  const s = (level, mods = '', c = C(2, 2), lex) => scoreRelation({ level, mods }, c, profile, lex);
  assert.equal(s('core', '', C(3, 2)).tier, 1);
  assert.equal(s('core').tier, 2);
  assert.ok(s('typical').tier >= 3 && s('typical').tier <= 4);
  assert.ok(s('plausible').tier >= 4 && s('plausible').tier <= 5);
  assert.equal(s('creative').tier, 5);
  assert.equal(s('remote').tier, 6);
  assert.ok(s('typical', '+').score > s('typical').score && s('typical', '-').score < s('typical').score);
  // measured vs editorial parts are kept apart
  assert.deepEqual(Object.keys(s('core').parts).sort(), ['familiarity', 'level', 'lexical', 'salience', 'specificity']);
});

test('everyday rarity: missing evidence is never rarity (unmeasured lexical = 0, low confidence pulls to the middle)', () => {
  const none = scoreRelation({ level: 'typical', mods: '' }, C(2, 2), profile, new Map());
  const nul = scoreRelation({ level: 'typical', mods: '' }, C(2, 2), profile, new Map([['kv:x', { count: null }]]));
  assert.equal(none.parts.lexical, 0);
  assert.equal(nul.score, none.score);
  assert.equal(none.evidence, 'editorial');
  // the lexical signal is weak: it can never move a relation by more than its weight
  const hi = scoreRelation({ level: 'typical', mods: '' }, C(2, 2), profile, new Map([['kv:x', { count: 1e7 }]]));
  const lo = scoreRelation({ level: 'typical', mods: '' }, C(2, 2), profile, new Map([['kv:x', { count: 1 }]]));
  assert.equal(hi.score - none.score, profile.lexical.weight);
  assert.equal(none.score - lo.score, profile.lexical.weight);
  // "?" never produces an extreme tier
  for (const level of ['core', 'typical', 'plausible', 'creative', 'remote']) for (const fam of [1, 2, 3]) for (const spec of [1, 2, 3]) {
    const t = scoreRelation({ level, mods: '?' }, C(fam, spec), profile, new Map()).tier;
    assert.ok(t >= 2 && t <= 5, `${level} fam${fam} spec${spec} ?: T${t}`);
  }
});

test('everyday rarity: Hadal only for editorially remote or creative little-known relations', () => {
  for (const d of built.decisions.filter((x) => x.decision === 'include' && x.tier === 6)) assert.ok(['remote', 'creative'].includes(d.level), JSON.stringify(d));
});

test('everyday rarity: the same concept has different tiers in different questions (context, not concept popularity)', () => {
  const cases = [['kv:termometre', 'ev-hasta', 'ev-banyo'], ['kv:şemsiye', 'ev-cikarken', 'mekan-ofis'], ['kv:pil', 'ev-elektrik', 'ev-buzdolabi']];
  let differ = 0;
  for (const [cid, a, b] of cases) {
    const ta = tierOf(built, a, cid), tb = tierOf(built, b, cid);
    assert.ok(ta && tb, `${cid} in ${a}/${b}`);
    if (ta !== tb) differ++;
  }
  assert.ok(differ >= 2);
  // across the batch: many reused concepts carry more than one tier
  const tiers = new Map();
  for (const d of built.decisions) if (d.decision === 'include') tiers.set(d.conceptId, new Set([...(tiers.get(d.conceptId) ?? []), d.tier]));
  assert.ok([...tiers.values()].filter((s) => s.size > 1).length > 500);
});

test('everyday rarity: no inflation, no single-tier concentration, every tier used', () => {
  const all = Object.fromEntries(TIERS.map((t) => [t.id, 0]));
  for (const q of built.questions) {
    const t = Object.fromEntries(TIERS.map((x) => [x.id, 0]));
    for (const a of q.answers) { t[a.estimate.tier]++; all[a.estimate.tier]++; }
    const max = Math.max(...Object.values(t));
    assert.ok(max / q.answers.length <= 0.6, `${q.id}: ${JSON.stringify(t)}`);
    assert.ok(t[1] + t[2] <= 0.2 * q.answers.length, `${q.id}: common tiers inflated ${JSON.stringify(t)}`);
    assert.ok(t[1] >= 1, `${q.id}: no Yüzey answer`);
  }
  const n = Object.values(all).reduce((s, x) => s + x, 0);
  for (const t of TIERS) assert.ok(all[t.id] > 0 && all[t.id] / n < 0.4, `T${t.id}: ${all[t.id]}/${n}`);
});

test('everyday rarity: tiers do not depend on answer order or pool size (shuffled, reversed and halved builds)', async () => {
  const key = (b) => new Map(b.decisions.filter((d) => d.decision === 'include').map((d) => [`${d.questionId}|${d.conceptId}`, d.tier]));
  const base = key(built);
  for (const opts of [{ order: 'reverse' }, { order: 'shuffle:7' }, { order: 'shuffle:2026', keep: 0.5 }, { keep: 0.25 }]) {
    const b = await buildEveryday(DIR, opts);
    const k = key(b);
    if (opts.keep) assert.ok(k.size < base.size * (opts.keep + 0.1) && k.size > base.size * (opts.keep - 0.1), `${JSON.stringify(opts)}: ${k.size}`);
    else assert.equal(k.size, base.size);
    for (const [id, t] of k) assert.equal(t, base.get(id), `${JSON.stringify(opts)} ${id}`);
    // the answer order really changed
    if (opts.order) assert.notDeepEqual(b.questions[0].answers.slice(0, 5).map((a) => a.text), built.questions[0].answers.slice(0, 5).map((a) => a.text));
  }
});

// ------------------------------------------------------------------ matching
test('matcher: safe Turkish plural/possessive forms (opt-in per question)', () => {
  assert.deepEqual(inflectionCandidates('kalemler'), ['kalem']);
  assert.ok(inflectionCandidates('dis fircalari').includes('dis fircasi'));
  assert.ok(inflectionCandidates('cay kaseleri').includes('cay kasesi'));
  assert.ok(inflectionCandidates('kitap ayraclari').includes('kitap ayraci'));
  // a stem shorter than three letters is never cut ("Ekler", "Dolar")
  assert.deepEqual(inflectionCandidates('ekler'), []);
  assert.deepEqual(inflectionCandidates('dolar'), []);
  // a single word ending in -ları is not guessed (could be a name)
  assert.deepEqual(inflectionCandidates('kolları'), []);
  // a production question (no inflection field) is untouched
  const q = { id: 'p', category: 'x', setType: 'curated', answers: [{ text: 'Kalem', aliases: [] }] };
  const m = createMatcher({ questions: [q] });
  assert.equal(m.check(q, 'Kalemler').status, 'miss');
  const qi = { ...q, id: 'pi', inflection: 'tr' };
  const mi = createMatcher({ questions: [qi] });
  assert.deepEqual([mi.check(qi, 'Kalemler').status, mi.check(qi, 'Kalemler').via], ['ok', 'inflected']);
});

test('matcher: knownScope "category" keeps everyday answers out of other categories\' known-answer guard', () => {
  const film = { id: 'f', category: 'sinema', setType: 'curated', answers: [{ text: 'Masal Şatosu', aliases: [] }] };
  const ev = { id: 'e', category: 'ev', setType: 'curated', knownScope: 'category', answers: [{ text: 'Masa', aliases: [] }] };
  const ev2 = { id: 'e2', category: 'ev', setType: 'curated', knownScope: 'category', answers: [{ text: 'Kalem', aliases: [] }] };
  const m = createMatcher({ questions: [film, ev, ev2] });
  const m0 = createMatcher({ questions: [film] });
  // outside its category an everyday answer is not "known": behaviour equals a bank without it
  assert.deepEqual(m.check(film, 'Masa'), m0.check(film, 'Masa'));
  // inside the category it is known (another everyday question's answer)
  assert.equal(m.check(ev2, 'Masa').status, 'known-elsewhere');
  // an answer of an ordinary question stays known everywhere
  assert.equal(m.check(ev, 'Masal Şatosu').status, 'known-elsewhere');
});

test('staging/everyday: common, uncommon and creative inputs, synonyms, ASCII typing and plurals', { skip }, () => {
  const ok = (qid, input, text) => {
    const r = say(qid, input);
    assert.equal(r.status, 'ok', `${qid} ${input}: ${JSON.stringify(r)}`);
    if (text) assert.equal(r.matched, text, `${qid} ${input}`);
  };
  ok('ev-buzdolabi', 'Süt'); ok('ev-buzdolabi', 'yumurtalar', 'Yumurta'); ok('ev-buzdolabi', 'Insulin', 'İnsülin');
  ok('ev-banyo', 'Diş fırçaları', 'Diş fırçası'); ok('ev-banyo', 'dis macunu', 'Diş macunu'); ok('ev-banyo', 'Ördek', 'Oyuncak ördek');
  ok('mekan-ofis', 'Fare', 'Mouse'); ok('mekan-torpido', 'Ruhsat'); ok('mekan-koy', 'Fasulye', 'Taze fasulye');
  ok('sosyal-mangal', 'Şiş', 'Şiş kebap'); ok('sosyal-piknik', 'Örtü', 'Piknik örtüsü'); ok('sosyal-sahil', 'Kova', 'Kova kürek');
  ok('ev-tamir', 'Ataç', 'Ataş'); ok('ev-balkon', 'Çamaşır askısı', 'Kurutmalık');
  // a typo inside the fuzzy budget of a long answer
  ok('ev-buzdolabi', 'Tereyagi', 'Tereyağı');
});

test('staging/everyday: invalid inputs are rejected and ambiguous short forms get a hint, not a guess', { skip }, () => {
  const no = (qid, input) => assert.notEqual(say(qid, input).status, 'ok', `${qid} ${input}: ${JSON.stringify(say(qid, input))}`);
  no('ev-buzdolabi', 'Çorap'); no('ev-buzdolabi', 'Televizyon'); no('ev-raf', 'Kedi'); no('ev-tasinma', 'Komşu');
  no('sosyal-iftar', 'Alkol'); no('sosyal-oyun', 'Saklambaç'); no('sosyal-mangal', 'Pilav'); no('mekan-park', 'Uçak');
  for (const [qid, input] of [['ev-cikarken', 'Kart'], ['mekan-torpido', 'Kart'], ['mekan-pazar', 'Fasulye'], ['nesne-pilli', 'Araba'], ['sosyal-sahil', 'Krem'], ['ev-banyo', 'Diş']]) {
    const r = say(qid, input);
    assert.deepEqual(r, { status: 'hint', hint: AMBIGUITY_HINT }, `${qid} ${input}`);
  }
});

test('staging/everyday: a concept that answers another question is still valid here (no cross-question rejection)', { skip }, () => {
  // "Termometre" answers ev-hasta and mekan-hastane; "Şemsiye" answers several questions
  for (const [qid, input] of [['ev-hasta', 'Termometre'], ['mekan-hastane', 'Termometre'], ['ev-cikarken', 'Şemsiye'], ['sosyal-sahil', 'Şemsiye']]) assert.equal(say(qid, input).status, 'ok', `${qid} ${input}`);
});

test('staging/everyday: metadata, provenance and provisional rarity on every question', { skip }, () => {
  assert.equal(EV.length, 50);
  for (const q of EV) {
    assert.deepEqual(checkQuestionMeta(q), [], q.id);
    const m = q.meta;
    assert.equal(m.contentScope, 'everyday');
    assert.equal(m.questionType, 'association');
    assert.equal(m.timeSensitivity.kind, 'permanent');
    assert.ok(m.subcategory && m.verificationStatus && m.lastVerified && m.relatedTopics.length && m.sourceReferences.length >= 2, q.id);
    assert.deepEqual(m.rarity, { basis: 'everyday-context', provisional: true, profileVersion: profile.version });
    assert.equal(q.inflection, 'tr');
    for (const a of q.answers) assert.ok(a.pop === null && TIERS.some((t) => t.id === a.estimate.tier), `${q.id} ${a.text}`);
  }
  assert.deepEqual(checkBank(stage).errors, []);
  const dec = readFileSync(new URL('../staging/meta/everyday-decisions.json', import.meta.url), 'utf8');
  assert.ok(dec.includes('"decision":"exclude"') && dec.includes('"decision":"review"') && dec.includes('"parts"'));
});

test('staging/everyday: the frozen evaluation set — first run kept, current run no worse, every obvious answer accepted', { skip }, () => {
  const ev = loadEval(fileURLToPath(new URL('../pipeline/everyday/eval.json', import.meta.url)));
  assert.equal(ev.sha256, 'd97b251e0ff644769813ae71787f250dccae21f9c231f325fc8aca2f09b7f196', 'eval.json must not be edited');
  const file = metaFile('everyday-eval.json');
  assert.equal(file.evalSha256, ev.sha256);
  assert.ok(file.firstRun && file.firstRun.total === 650 && file.firstRun.failures.length > 0, 'first run (with its failures) is kept');
  const now = runEval(stage, ev);
  assert.ok(now.pass >= file.firstRun.pass, `${now.pass} < ${file.firstRun.pass}`);
  assert.equal(now.byKind.obvious.pass, now.byKind.obvious.n);
  assert.ok(now.byKind.invalid.pass / now.byKind.invalid.n >= 0.95);
  assert.equal(now.pass, file.currentRun.pass, 'meta/everyday-eval.json matches the bank');
  // owner rulings are reported next to, never instead of, the frozen expectation
  const ruled = runEval(stage, ev, built.evalRulings);
  assert.equal(ruled.pass, now.pass);
  assert.equal(ruled.passWithRulings, now.pass + 3);
  assert.equal(file.currentRun.passWithRulings, ruled.passWithRulings);
});

test('staging/everyday: offline gameplay on every everyday question with tier-estimate scoring; fast matching', { skip }, () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('network call during gameplay'); };
  try {
    for (const q of EV) {
      for (const a of [q.answers[0], q.answers.at(-1)]) {
        let done = false;
        const deck = { next: () => (done ? null : (done = true, q)), length: 1 };
        const g = createGame({ mode: 'classic', deck, matcher, provider: new EstimateProvider() });
        g.start(0);
        const r = g.submit(a.text, 1500).round;
        assert.equal(r.tier.id, a.estimate.tier, `${q.id}: ${a.text}`);
        assert.ok(r.points > 0, `${q.id}: ${a.text}`);
      }
    }
  } finally { globalThis.fetch = realFetch; }
  // performance: a check on the largest question stays well under a frame
  const big = EV.reduce((m, q) => (q.answers.length > m.answers.length ? q : m));
  matcher.check(big, 'ısınma');
  const t0 = performance.now();
  const inputs = ['Süt', 'Yumurtalar', 'Tereyagi', 'Çorap', 'Uzay gemisi', 'Diş', 'kalemler', 'buzdolabı mıknatısı'];
  for (let i = 0; i < 50; i++) for (const s of inputs) matcher.check(big, s);
  const per = (performance.now() - t0) / (50 * inputs.length);
  assert.ok(per < 5, `${per.toFixed(2)} ms per check on ${big.id} (${big.answers.length} answers)`);
});
