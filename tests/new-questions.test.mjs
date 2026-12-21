// Task 6A: new international / popular-culture questions in the staging bank.
// Pure rules (tools/stage-new.mjs) always run; checks of the built bank are skipped when no
// staging bank with new questions has been built (node tools/stage-bank.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadBank, checkBank } from '../tools/check-bank.mjs';
import { newQuestionTier, referenceCheck, salienceOf, checkQuestionMeta, NO_EVIDENCE_TIER, NARROW_CEILING, CORROBORATED_CEILING, questionMeta, shortForms, deriveAliases,
  narrowCeiling, evidenceEcosystems, contextOf, contextModel, contextProfileKey, rotationOf, crossoverOf } from '../tools/stage-new.mjs';
import { loadModel } from '../rarity/core/engine.mjs';
import { createMatcher, matcherConfig, normalize, fold, answerKeys } from '../src/core/match.js';
import { createGame } from '../src/core/engine.js';
import { EstimateProvider } from '../src/data/popularity.js';
import { TIERS } from '../src/config.js';
import batch from '../pipeline/batches/intl-v1.mjs';

const STAGING = fileURLToPath(new URL('../staging/bank/', import.meta.url));
const prod = await loadBank();
const stage = existsSync(STAGING) ? await loadBank(STAGING) : null;
const skip = !(stage?.manifest.newQuestions) && 'no staging bank with new questions';
const P = new Map(prod.questions.map((q) => [q.id, q]));
// Task 6A questions only: the Task 6B everyday batch has its own suite (tests/everyday.test.mjs)
const NEW = stage ? stage.questions.filter((q) => !P.has(q.id) && q.meta?.batch !== 'everyday-v1') : [];
const metaFile = (f) => JSON.parse(readFileSync(new URL(`../staging/meta/${f}`, import.meta.url), 'utf8'));

// ------------------------------------------------------------------ pure rules
test('new-question tier: engine model tier, salience only makes an answer more common, never rarer', () => {
  assert.deepEqual(newQuestionTier({ modelTier: 4, confidence: 'low' }), { tier: 4, basis: 'model', salience: 0, cappedByConfidence: false });
  const s = { fact: 'titles' };
  assert.equal(newQuestionTier({ modelTier: 4, confidence: 'medium', count: 5, salience: s }).tier, 3);
  assert.equal(newQuestionTier({ modelTier: 4, confidence: 'medium', count: 1, salience: s }).tier, 4);
  assert.equal(newQuestionTier({ modelTier: 1, confidence: 'high', count: 9, salience: s }).tier, 1);
  assert.equal(salienceOf(2, s), 0);
  assert.equal(salienceOf(3, s), 1);
  assert.equal(salienceOf(10, null), 0);
  assert.equal(newQuestionTier({ modelTier: 5, uncappedTier: 6, confidence: 'medium' }).cappedByConfidence, true);
});

test('new-question tier: missing evidence never yields a high tier (curated: pending, closed: mid-scale default)', () => {
  assert.equal(newQuestionTier({ modelTier: null, confidence: 'insufficient' }), null);
  assert.equal(newQuestionTier({ modelTier: 6, confidence: 'insufficient' }), null);
  const d = newQuestionTier({ modelTier: null, confidence: 'insufficient', closed: true });
  assert.equal(d.tier, NO_EVIDENCE_TIER);
  assert.equal(d.basis, 'no-evidence-default');
  assert.ok(NO_EVIDENCE_TIER <= 3);
});

test('new-question tier: narrow (Wikipedia-only) evidence counts towards "common" only, capped at Alacakaranlık', () => {
  assert.equal(NARROW_CEILING, 3);
  assert.deepEqual(newQuestionTier({ modelTier: null, confidence: 'insufficient', narrowTier: 1 }), { tier: 1, basis: 'narrow-evidence', salience: 0, cappedByConfidence: false, ceiling: 3 });
  assert.equal(newQuestionTier({ modelTier: null, confidence: 'insufficient', narrowTier: 6 }).tier, 3);
  assert.equal(newQuestionTier({ modelTier: null, confidence: 'insufficient', narrowTier: 6 }).cappedByConfidence, true);
  assert.equal(newQuestionTier({ modelTier: null, confidence: 'insufficient', narrowTier: 5, count: 4, salience: { fact: 't' } }).tier, 2);
});

test('Task 6A.1: corroborated narrow ceiling (Gece Yarısı) only with two independent ecosystems; never Abis/Hadal', () => {
  assert.equal(CORROBORATED_CEILING, 4);
  const wiki = ['trViews', 'trwiki', 'international', 'recentViews'];
  // Wikipedia/Wikidata presence families count as ONE ecosystem, however many
  assert.equal(evidenceEcosystems(['international', 'trwiki'], wiki), 1);
  assert.equal(evidenceEcosystems(['international', 'domain'], wiki), 2);
  assert.equal(evidenceEcosystems(['domain'], wiki), 1);
  assert.equal(evidenceEcosystems([], wiki), 0);
  assert.equal(narrowCeiling(1), 3);
  assert.equal(narrowCeiling(2), 4);
  const n = (f) => newQuestionTier({ modelTier: null, confidence: 'insufficient', narrowTier: 6, narrowFamilies: f });
  assert.equal(n(1).tier, 3);
  assert.equal(n(2).tier, 4);
  assert.equal(n(5).tier, 4, 'never beyond Gece Yarısı on narrow evidence');
  // default (no families given): the Task 6A behaviour
  assert.equal(newQuestionTier({ modelTier: null, confidence: 'insufficient', narrowTier: 6 }).tier, 3);
  // missing evidence is still never rare
  assert.equal(newQuestionTier({ modelTier: null, confidence: 'insufficient', closed: true, narrowFamilies: 3 }).tier, NO_EVIDENCE_TIER);
});

test('Task 6A.1: question context is built from recorded counts only; a zero count is not evidence', () => {
  const kind = { domainWeight: 0.35, components: { identifiers: { kind: 'log', lo: 5, hi: 150 }, seasonsWon: { kind: 'log', lo: 1, hi: 60 } } };
  assert.equal(contextOf(kind, null), null);
  assert.deepEqual(contextOf(kind, { identifiers: 30, seasonsWon: 0 }), { components: { identifiers: { value: 30, scale: kind.components.identifiers } } });
  assert.equal(contextOf(kind, { identifiers: 0, seasonsWon: 0 }), null, 'zero counts are not evidence (no index drop, no confidence gain)');
  assert.equal(contextOf({ ...kind, followers: false }, { identifiers: 3, followers: { youtube: { n: 9, at: '2026-01-01' } } }).followers, undefined);
  // the file's model is untouched; the copy gets <profile>@<kind> with a domain weight
  const model = loadModel();
  const before = JSON.stringify(model.profiles);
  const cm = contextModel(model, { version: 't', kinds: { team: kind }, questions: { 'q-x': 'team' } }, [{ id: 'q-x', rarityProfile: 'organisation' }]);
  assert.equal(JSON.stringify(model.profiles), before);
  const pr = cm.profiles[contextProfileKey('organisation', 'team')];
  assert.equal(pr.domain, 'context');
  assert.equal(pr.target.domain, 0.35);
  assert.deepEqual({ ...pr.target, domain: 0 }, { ...model.profiles.organisation.target, domain: 0 });
  assert.equal(contextProfileKey('place', null), 'place');
});

test('Task 6A.1: competitive-rotation flag only for questions whose estimates stay flat', () => {
  const mk = (tiers) => tiers.map((t) => ({ estimate: { tier: t } }));
  assert.equal(rotationOf(mk([...Array(19).fill(3)])), null, 'too few answers to judge');
  assert.deepEqual(rotationOf(mk([...Array(19).fill(3), 4])), { suitable: false, reason: 'flat-estimate', dominantTier: 3, dominantShare: 0.95 });
  assert.equal(rotationOf(mk([...Array(17).fill(3), 4, 4, 1])), null);
});

test('new-question tier: independent of list position and pool size (no such inputs)', () => {
  const one = (x) => newQuestionTier({ modelTier: 5, confidence: 'medium', count: x, salience: { fact: 'n' } }).tier;
  // the same inputs give the same tier, whatever else is in the list
  const pool = [0, 1, 2, 3, 7].map(one);
  assert.deepEqual(pool, [5, 5, 5, 4, 4]);
  assert.deepEqual([7, 3, 2, 1, 0].map(one), pool.slice().reverse());
});

test('reference check: exact and unique loose matches, missing and extra entries', () => {
  const answers = [
    { text: 'Bayern Münih', names: ['Bayern Münih', 'FC Bayern Munich'] },
    { text: 'Real Madrid', names: ['Real Madrid', 'Real Madrid CF'] },
    { text: 'PSG Kadın', names: ['PSG Kadın', 'Paris Saint-Germain Féminine'] },
  ];
  const r = referenceCheck(answers, ['Bayern Munich', 'Real Madrid', 'Aston Villa']);
  assert.deepEqual(r.matched, [['Bayern Munich', 'Bayern Münih'], ['Real Madrid', 'Real Madrid']]);
  assert.deepEqual(r.missing, ['Aston Villa']);
  assert.deepEqual(r.extra, ['PSG Kadın']);
  // an ambiguous loose match is not a match
  const amb = referenceCheck([{ text: 'A', names: ['Inter Milan'] }, { text: 'B', names: ['AC Milan'] }], ['Milan']);
  assert.deepEqual(amb.missing, ['Milan']);
});

test('question metadata: schema check catches missing and inconsistent fields', () => {
  const def = { id: 'x', category: 'spor', meta: { contentScope: 'international', questionType: 'closed', timeSensitivity: { kind: 'grows', cutoff: '2026-12-20' }, lastVerified: '2026-12-20', relatedTopics: [] } };
  const q = { id: 'x', category: 'spor', setType: 'closed', meta: questionMeta(def, { status: 'reference-verified', sources: ['Wikidata: …'] }) };
  assert.deepEqual(checkQuestionMeta(q), []);
  assert.ok(checkQuestionMeta({ ...q, setType: 'curated' }).some((e) => /closed type/.test(e)));
  assert.ok(checkQuestionMeta({ ...q, meta: { ...q.meta, contentScope: 'global' } }).some((e) => /contentScope/.test(e)));
  assert.ok(checkQuestionMeta({ ...q, meta: { ...q.meta, timeSensitivity: { kind: 'grows' } } }).some((e) => /cutoff/.test(e)));
  assert.ok(checkQuestionMeta({ ...q, meta: { ...q.meta, sourceReferences: [] } }).some((e) => /sourceReferences/.test(e)));
});

test('derived aliases: short forms players type, only from names the answer has, never shared inside a question', () => {
  assert.deepEqual(shortForms('FC Barcelona', 'organization'), ['Barcelona']);
  assert.deepEqual(shortForms('Manchester United FC', 'organization'), ['Manchester United']);
  assert.deepEqual(shortForms('Tesla, Inc.', 'product'), ['Tesla']);
  assert.deepEqual(shortForms('Louvre Müzesi', 'place'), ['Louvre']);
  assert.deepEqual(shortForms('Lionel Messi', 'person'), ['Messi']);
  assert.deepEqual(shortForms('Alfredo Di Stéfano', 'person'), ['Di Stéfano']);
  assert.deepEqual(shortForms('Ross Geller', 'character'), ['Geller', 'Ross']);
  assert.deepEqual(shortForms('Emre Can', 'person'), [], 'too short to be safe');
  assert.deepEqual(shortForms('Barty Crouch Junior', 'character'), ['Crouch', 'Barty'], 'a generational suffix is not a surname');
  assert.deepEqual(shortForms('Gary Payton II', 'person'), ['Payton']);
  assert.deepEqual(shortForms('Pizza', 'dish'), []);
  assert.deepEqual(shortForms("Carl Johnson's father", 'character'), [], 'descriptive names have no short form');
  const psg = deriveAliases([{ text: 'Paris FC', aliases: [] }, { text: 'Paris Saint-Germain FC', aliases: ['Paris Saint-Germain'] }], 'organization');
  assert.deepEqual(psg.aliases[0], [], 'a short form that begins another answer’s name is ambiguous');
  assert.deepEqual(psg.ambiguous, [{ spelling: 'Paris', answers: [0, 1] }], '… and is reported for an ambiguity hint');
  const list = [
    { text: 'Albus Dumbledore', aliases: [] }, { text: 'Aberforth Dumbledore', aliases: [] },
    { text: 'Ross Geller', aliases: [] }, { text: 'Monica Geller', aliases: [] },
    { text: 'Novak Đoković', aliases: [], en: 'Novak Djokovic' }, { text: 'Ross', aliases: [] },
    { text: 'Alexandra Botez', aliases: ['Alex Botez', 'Botez'] }, { text: 'Andrea Botez', aliases: [] },
  ];
  const d = deriveAliases(list, 'character');
  assert.ok(!d.aliases[0].includes('Dumbledore') && !d.aliases[1].includes('Dumbledore'), 'a shared short form goes to nobody, whatever the tiers');
  assert.ok(!d.aliases[2].includes('Geller') && !d.aliases[3].includes('Geller'));
  assert.ok(!d.aliases[2].includes('Ross'), 'an exact name of another answer is never taken (and stays that answer)');
  assert.ok(!d.ambiguous.some((m) => m.spelling === 'Ross'), '… an exact name is not ambiguous');
  assert.ok(d.aliases[4].includes('Novak Djokovic') && d.aliases[4].includes('Djokovic'), 'English label and its short form');
  assert.deepEqual(d.drop[6], ['Botez'], 'a source alias another answer also claims as its short form is ambiguous too');
  assert.deepEqual(d.ambiguous.map((m) => m.spelling).sort(), ['Botez', 'Dumbledore', 'Geller']);
  assert.ok(d.aliases[0].includes('Albus') && d.aliases[2].length === 0 && d.aliases[3].includes('Monica'), 'unambiguous short forms are kept');
});

test('aliases: rarity never changes which answer an input resolves to (Task 6A.1)', () => {
  const base = [
    { text: 'Niko Bellic', aliases: ['Niko Belic'] }, { text: 'Roman Bellic', aliases: [] }, { text: 'Lance Vance', aliases: [] },
    { text: 'Victor Vance', aliases: [] }, { text: 'Lester Crest', aliases: [] }, { text: 'Paris FC', aliases: [] }, { text: 'Paris Saint-Germain FC', aliases: [] },
  ];
  const norm = (r, order) => ({
    aliases: Object.fromEntries(r.aliases.map((l, i) => [order[i].text, [...l].sort()])),
    drop: Object.fromEntries(r.drop.map((l, i) => [order[i].text, [...l].sort()])),
    ambiguous: r.ambiguous.map((m) => `${m.spelling}:${m.answers.map((i) => order[i].text).sort().join('|')}`).sort(),
  });
  const ref = norm(deriveAliases(base, 'character'), base);
  // tiers (any extra field) and answer order are not inputs: reversed lists with arbitrary tiers give the same aliases
  for (const tiers of [[1, 6, 2, 5, 3, 4, 1], [6, 1, 5, 2, 4, 3, 6]]) {
    const withTiers = base.map((a, i) => ({ ...a, tier: tiers[i], estimate: { tier: tiers[i] } }));
    for (const order of [withTiers, withTiers.slice().reverse()]) assert.deepEqual(norm(deriveAliases(order, 'character'), order), ref);
  }
  assert.ok(ref.ambiguous.includes('Bellic:Niko Bellic|Roman Bellic') && ref.ambiguous.includes('Vance:Lance Vance|Victor Vance'));
  assert.deepEqual(ref.aliases['Lester Crest'].sort(), ['Crest', 'Lester']);
});

test('batch: new question ids and prompts do not repeat the existing 111 questions; pending ones give a reason', () => {
  const norm = (s) => fold(normalize(s));
  const prompts = new Set(prod.questions.map((q) => norm(q.prompt)));
  const ids = new Set();
  for (const d of batch.questions) {
    assert.ok(!P.has(d.id), `${d.id} already exists`);
    assert.ok(!ids.has(d.id), `${d.id} twice`);
    ids.add(d.id);
    assert.ok(!prompts.has(norm(d.prompt)), `${d.id}: same prompt as an existing question`);
    assert.ok(['turkey', 'international', 'everyday'].includes(d.meta.contentScope), d.id);
    if (d.status === 'pending') assert.ok(d.pendingReason?.length > 20, `${d.id}: pending without a reason`);
    else assert.ok(d.rarityProfile && d.profile, `${d.id}: profiles`);
    for (const t of d.meta.relatedTopics) assert.ok(P.has(t) || batch.questions.some((x) => x.id === t) || t.endsWith('*'), `${d.id}: related ${t}`);
  }
});

// ------------------------------------------------------------------ the built staging bank
test('staging/new: every production question is still there; new questions only add', { skip }, () => {
  for (const id of P.keys()) assert.ok(stage.questions.some((q) => q.id === id), id);
  const defs = new Map(batch.questions.map((d) => [d.id, d]));
  assert.ok(NEW.length >= 50, `${NEW.length} new questions`);
  for (const q of NEW) {
    const d = defs.get(q.id);
    assert.ok(d && d.status !== 'pending', `${q.id}: not a playable batch question`);
    assert.equal(q.prompt, d.prompt);
    assert.equal(q.category, d.category);
  }
  assert.deepEqual(checkBank(stage).errors, []);
});

test('staging/new: metadata on every new question (scope, type, time, verification, sources, date, related)', { skip }, () => {
  for (const q of NEW) {
    assert.deepEqual(checkQuestionMeta(q), [], q.id);
    if (q.setType === 'closed') assert.match(q.meta.verificationStatus, /^reference-verified$/, `${q.id}: a closed list must match its reference`);
  }
  assert.equal(P.get(prod.questions[0].id).meta, undefined, 'production questions carry no new metadata');
});

test('staging/new: answers are pipeline-validated, with entity id and evidence, and a tier estimate', { skip }, () => {
  const adds = metaFile('additions.json');
  for (const q of NEW) {
    const m = adds[q.id];
    assert.equal(m.length, q.answers.length, q.id);
    q.answers.forEach((a, i) => {
      assert.equal(a.pop, null);
      assert.ok(TIERS.some((t) => t.id === a.estimate.tier), `${q.id}: ${a.text}`);
      assert.ok(['question-model', 'narrow-evidence', 'no-evidence-default'].includes(a.estimate.basis));
      const r = m.find((x) => x.text === a.text);
      assert.ok(r && r.isNew && r.entityId && r.evidence.length, `${q.id}: ${a.text} provenance`);
      assert.ok(r.status === 'validated' || (r.editorApproved && r.decision), `${q.id}: ${a.text} is validated or approved by a logged editor decision`);
      if (a.estimate.basis === 'no-evidence-default') { assert.equal(q.setType, 'closed'); assert.ok(a.estimate.tier <= 3); }
      else if (a.estimate.basis === 'narrow-evidence') {
        assert.equal(r.rarity.modelConfidence, 'insufficient');
        const ceiling = r.rarity.narrowCeiling ?? 3;
        assert.ok(ceiling === 3 || (ceiling === 4 && r.rarity.contextKind && r.rarity.ecosystems >= 2), `${q.id}: ${a.text} corroborated ceiling needs a context kind and two ecosystems`);
        assert.equal(a.estimate.tier, Math.max(1, Math.min(r.rarity.narrowTier, ceiling) - r.rarity.salience), `${q.id}: ${a.text} narrow tier`);
        assert.ok(a.estimate.tier <= 4);
      } else {
        assert.notEqual(r.rarity.modelConfidence, 'insufficient');
        assert.equal(a.estimate.tier, Math.max(1, r.rarity.rawModelTier - r.rarity.salience), `${q.id}: ${a.text} tier reproducible`);
        assert.ok(a.estimate.tier <= { high: 6, medium: 5, low: 4 }[r.rarity.modelConfidence], `${a.text}: confidence ceiling`);
      }
      void i;
    });
  }
});

test('staging/new: no duplicate answers or colliding spellings inside a new question; aliases reach their answer', { skip }, () => {
  const ms = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config: matcherConfig(stage.manifest) });
  for (const q of NEW) {
    const owner = new Map();
    for (const k of answerKeys(q)) {
      assert.ok(!(owner.has(k.key) && owner.get(k.key) !== k.answer), `${q.id}: “${k.spelling}” collides`);
      owner.set(k.key, k.answer);
    }
    q.answers.forEach((a, i) => {
      for (const sp of [a.text, ...(a.aliases || [])]) {
        const r = ms.check(q, sp);
        assert.ok(r.status === 'ok' && r.answerIndex === i, `${q.id}: “${sp}” -> ${r.status} ${r.matched ?? ''}`);
      }
    });
  }
});

test('staging/new: Turkish characters and case are normalised (İ/ı, ş, ğ, ç, ö, ü)', { skip }, () => {
  const ms = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config: matcherConfig(stage.manifest) });
  let n = 0;
  for (const q of NEW) q.answers.forEach((a, i) => {
    if (!/[İıŞşĞğÇçÖöÜü]/.test(a.text)) return;
    const ascii = a.text.replace(/İ/g, 'I').replace(/ı/g, 'i').replace(/[Şş]/g, (c) => (c === 'Ş' ? 'S' : 's')).replace(/[Ğğ]/g, (c) => (c === 'Ğ' ? 'G' : 'g'))
      .replace(/[Çç]/g, (c) => (c === 'Ç' ? 'C' : 'c')).replace(/[Öö]/g, (c) => (c === 'Ö' ? 'O' : 'o')).replace(/[Üü]/g, (c) => (c === 'Ü' ? 'U' : 'u'));
    for (const input of [ascii, a.text.toLocaleUpperCase('tr'), a.text.toLocaleLowerCase('tr')]) {
      const r = ms.check(q, input);
      assert.ok(r.status === 'ok' && r.answerIndex === i, `${q.id}: “${input}” -> ${r.status} ${r.matched ?? ''}`);
    }
    n++;
  });
  assert.ok(n > 20, `${n} answers with Turkish letters`);
});

test('staging/new: rarity is question-specific (same entity, different questions, independent tiers)', { skip }, () => {
  const adds = metaFile('additions.json');
  const byEntity = new Map();
  for (const q of NEW) for (const r of adds[q.id]) {
    if (!byEntity.has(r.entityId)) byEntity.set(r.entityId, []);
    byEntity.get(r.entityId).push({ q: q.id, tier: r.tier, profile: r.rarity.profile, salience: r.rarity.salience });
  }
  const multi = [...byEntity.values()].filter((l) => l.length > 1);
  assert.ok(multi.length > 0, 'some entities answer several new questions');
  // each assessment uses its own question's profile and salience
  assert.ok(multi.some((l) => new Set(l.map((x) => x.profile)).size > 1 || new Set(l.map((x) => x.tier)).size > 1));
});

test('staging/new: the 35/35/30 scopes are all represented; pending questions are listed with reasons', { skip }, () => {
  const s = metaFile('summary.json').newQuestions;
  for (const k of ['turkey', 'international', 'everyday']) assert.ok((s.byScope[k] ?? 0) > 0, k);
  assert.equal(s.questions, NEW.length);
  for (const p of s.pendingQuestions) assert.ok(p.reason && p.id, JSON.stringify(p));
  assert.ok(s.pendingQuestions.some((p) => p.reason === 'no-reliable-source'));
});

test('staging/new: offline gameplay on every new question (no network; scoring from the tier estimate)', { skip }, async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('network call during gameplay'); };
  try {
    assert.equal(NEW.length, 70);
    const matcher = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config: matcherConfig(stage.manifest) });
    for (const q of NEW) {
      // a common answer and the last-listed answer, each in its own one-round game
      for (const a of [q.answers[0], q.answers.at(-1)]) {
        let done = false;
        const deck = { next: () => (done ? null : (done = true, q)), length: 1 };
        const g = createGame({ mode: 'classic', deck, matcher, provider: new EstimateProvider() });
        g.start(0);
        const r = g.submit(a.text, 1500).round;
        assert.equal(r.tier.id, TIERS.find((t) => t.id === a.estimate.tier).id, `${q.id}: ${a.text}`);
        assert.ok(r.points > 0, `${q.id}: ${a.text}`);
      }
    }
  } finally { globalThis.fetch = realFetch; }
});

test('staging/new: answers players commonly type are accepted (coverage regression; fixture is never a rarity input)', { skip }, () => {
  const fx = JSON.parse(readFileSync(new URL('./fixtures/common-answers-6a.json', import.meta.url), 'utf8'));
  const ms = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config: matcherConfig(stage.manifest) });
  const byId = new Map(NEW.map((q) => [q.id, q]));
  let n = 0;
  for (const [id, list] of Object.entries(fx.accept)) {
    const q = byId.get(id);
    assert.ok(q, `${id} is a staged new question`);
    for (const s of list) { const r = ms.check(q, s); assert.equal(r.status, 'ok', `${id}: “${s}” -> ${r.status}`); n++; }
  }
  assert.ok(n >= 500, `${n} common spellings checked`);
});

test('Task 6A.1: every Task 6A gap is classified; none removed; recovered inputs reach their intended answer', { skip }, () => {
  const fx = JSON.parse(readFileSync(new URL('./fixtures/common-answers-6a.json', import.meta.url), 'utf8'));
  const count = (o) => Object.values(o).reduce((s, l) => s + l.length, 0);
  const designed = Object.values(fx.ambiguousByDesign6a1).reduce((s, o) => s + Object.keys(o).length, 0);
  assert.equal(count(fx.accept) + count(fx.knownGaps) + designed, 616, 'the same 616 probes as Task 6A');
  assert.equal(designed, 2, 'intentional ambiguity changes (Task 6A.1 refinement): reported, not hidden');
  const CLASSES = ['missing-valid-entity', 'missing-alias', 'incorrect-question-scope', 'ambiguous-input', 'incorrect-source-data', 'matcher-limitation', 'invalid-proposed-answer'];
  const cls = Object.entries(fx.classification6a1).flatMap(([q, o]) => Object.entries(o).map(([i, c]) => ({ q, i, c })));
  assert.equal(cls.length, 57);
  for (const x of cls) assert.ok(CLASSES.includes(x.c), `${x.q}: ${x.i} ${x.c}`);
  // every remaining gap is classified, and no remaining gap is a recovered one
  for (const [q, l] of Object.entries(fx.knownGaps)) for (const i of l) { assert.ok(fx.classification6a1[q]?.[i], `${q}: ${i} classified`); assert.ok(!fx.recovered6a1[q]?.[i]); }
  const ms = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config: matcherConfig(stage.manifest) });
  const byId = new Map(NEW.map((q) => [q.id, q]));
  let n = 0;
  for (const [id, o] of Object.entries(fx.recovered6a1)) for (const [input, want] of Object.entries(o)) {
    const q = byId.get(id), r = ms.check(q, input);
    assert.equal(r.status, 'ok', `${id}: “${input}”`);
    assert.equal(q.answers[r.answerIndex].text, want, `${id}: “${input}” reaches ${want}`);
    assert.ok(fx.accept[id].includes(input), `${id}: ${input} is in accept`);
    n++;
  }
  assert.equal(n, 40);
});

test('Task 6A.1: recovered spellings do not create false matches', { skip }, () => {
  const ms = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config: matcherConfig(stage.manifest) });
  const q = (id) => stage.questions.find((x) => x.id === id);
  const text = (id, s) => { const r = ms.check(q(id), s); return r.status === 'ok' ? q(id).answers[r.answerIndex].text : r.status; };
  // a single letter is only ever an exact one-letter spelling; elsewhere it stays ignored
  assert.equal(text('dij-sosyal-medya', 'x'), 'X (Twitter)');
  for (const [id, s] of [['dij-platform', 'X'], ['dij-sosyal-medya', 'Y'], ['marka-otomobil', 'X'], ['spor-ucl-kulup', 'x']]) assert.equal(text(id, s), 'ignored', `${id}: ${s}`);
  // the same word keeps its own meaning in each question
  assert.equal(text('marka-enerji-icecegi', 'Monster'), 'Monster Energy');
  assert.equal(text('marka-bilgisayar', 'Monster'), 'Monster Notebook');
  assert.equal(text('mutfak-kahve', 'Latte macchiato'), 'Latte macchiato');
  assert.equal(text('oyun-konsol', 'Atari Jaguar'), 'Atari Jaguar');
  assert.equal(text('oyun-konsol', 'Atari 7800'), 'Atari 7800');
  assert.equal(text('marka-cikolata', 'Kinder Bueno'), 'Kinder Bueno');
  assert.equal(text('mutfak-japon', 'Mochi dondurması'), 'Mochi dondurması');
  // ambiguous or out-of-scope inputs stay unaccepted
  for (const [id, s] of [['dunya-asya-ulke', 'Kore'], ['dunya-para-birimi', 'Frank'], ['dunya-para-birimi', 'Rupi'], ['marka-enerji-icecegi', 'Powerade'],
    ['marka-fast-food', 'Starbucks'], ['spor-avrupa-kulup', 'Ajax'], ['sin-netflix', 'Diriliş'], ['mutfak-italyan', 'Ravioli']]) assert.notEqual(ms.check(q(id), s).status, 'ok', `${id}: ${s}`);
  // a cross-category name stays a typo for this question only when the matcher itself would accept it
  assert.equal(text('mutfak-japon', 'Tempura'), 'Tempura');
});

test('Task 6A.1: the 17 flat questions were re-estimated with question context; the rest keep their method', { skip }, () => {
  const cfg = JSON.parse(readFileSync(new URL('../tools/bank-src/new-question-rarity.json', import.meta.url), 'utf8'));
  const adds = metaFile('additions.json');
  const s = metaFile('summary.json').newQuestions;
  assert.equal(Object.keys(cfg.questions).length, 17);
  for (const q of NEW) for (const r of adds[q.id]) {
    if (cfg.questions[q.id]) assert.equal(r.rarity.contextKind, cfg.questions[q.id], `${q.id}: ${r.text}`);
    else { assert.equal(r.rarity.contextKind, undefined, `${q.id}: ${r.text}`); assert.ok((r.rarity.narrowCeiling ?? 3) === 3); }
  }
  // the questions still flat are marked unsuitable for competitive rotation, on the question itself
  const flagged = NEW.filter((q) => q.meta.competitiveRotation).map((q) => q.id).sort();
  assert.deepEqual(s.unsuitableForRotation.map((x) => x.id).sort(), flagged);
  assert.deepEqual(flagged, s.rarityReview.map((x) => x.id).sort());
  for (const id of flagged) assert.equal(NEW.find((q) => q.id === id).meta.competitiveRotation.suitable, false);
});

test('staging/new: questions whose estimates cannot tell answers apart are flagged for review (never re-spread)', { skip }, () => {
  const s = metaFile('summary.json').newQuestions;
  const flat = NEW.filter((q) => {
    const t = {}; for (const a of q.answers) t[a.estimate.tier] = (t[a.estimate.tier] ?? 0) + 1;
    return q.answers.length >= 20 && Math.max(...Object.values(t)) / q.answers.length >= 0.9;
  }).map((q) => q.id).sort();
  assert.deepEqual(s.rarityReview.map((x) => x.id).sort(), flat);
  for (const x of s.rarityReview) assert.equal(s.perQuestion[x.id].rarityReview, 'flat-estimate');
});

test('staging bank: answer order and rarity estimates do not change how any spelling, hint or typo resolves (Task 6A.1)', { skip }, () => {
  const config = matcherConfig(stage.manifest);
  const m1 = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config });
  // the same bank with every NEW question's answers reversed and every estimate/pop moved
  const flip = (t) => (t ? 7 - t : 3);
  const moved = stage.questions.map((q) => (P.has(q.id) ? q : { ...q, answers: q.answers.slice().reverse().map((a) => ({ ...a, pop: null, estimate: { ...a.estimate, tier: flip(a.estimate?.tier) } })) }));
  const m2 = createMatcher({ questions: moved, gazetteer: stage.gazetteer, config });
  const view = (q, r) => (r.status === 'ok' ? `ok ${q.answers[r.answerIndex].text}` : r.status === 'hint' ? `hint ${r.hint}` : r.status);
  let n = 0;
  NEW.forEach((q) => {
    const q2 = moved.find((x) => x.id === q.id);
    const inputs = [...q.answers.flatMap((a) => [a.text, ...(a.aliases ?? [])]), ...Object.keys(q.hints ?? {})];
    // plus a few one-letter typos (fuzzy path) per question
    for (const a of q.answers.slice(0, 5)) if (a.text.length >= 6) inputs.push(a.text.slice(0, 2) + a.text.slice(3));
    for (const input of inputs) { assert.equal(view(q2, m2.check(q2, input)), view(q, m1.check(q, input)), `${q.id}: “${input}”`); n++; }
  });
  assert.ok(n > 15000, `${n} inputs`);
});

test('staging bank: ambiguous short forms answer with a hint and belong to no answer (Task 6A.1)', { skip }, () => {
  const config = matcherConfig(stage.manifest);
  const m = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config });
  const hints = metaFile('summary.json').newQuestions.ambiguityHints;
  assert.ok(hints.length > 0);
  for (const h of hints) {
    const q = stage.questions.find((x) => x.id === h.questionId);
    assert.ok(h.answers.length >= 2 && h.answers.every((t) => q.answers.some((a) => a.text === t)), `${h.questionId} ${h.input}`);
    assert.equal(m.check(q, h.input).status, 'hint', `${h.questionId}: “${h.input}” must not resolve to one answer`);
    for (const t of h.answers) assert.equal(m.check(q, t).status, 'ok', `${t} (full name) still matches`);
  }
  // examples whose short form was given to the "more common" answer before Task 6A.1
  const gta = stage.questions.find((q) => q.id === 'oyun-gta');
  for (const s of ['Bellic', 'Vance']) assert.equal(m.check(gta, s).status, 'hint', `oyun-gta “${s}”`);
  // existing (production) questions get no new hints
  for (const q of stage.questions) if (P.has(q.id)) assert.deepEqual(q.hints ?? null, P.get(q.id).hints ?? null, q.id);
});

test('crossover fame: flagged, never excluded, only in configured creator questions (Task 6A.1)', () => {
  const cfg = { questions: ['dij-yayinci'], groups: { music: ['Q177220'], sport: ['Q937857'] } };
  assert.deepEqual(crossoverOf(['Q57414145', 'Q177220'], cfg, 'dij-yayinci'), ['music']);
  assert.equal(crossoverOf(['Q57414145'], cfg, 'dij-yayinci'), null, 'a streamer only is not flagged');
  assert.equal(crossoverOf(['Q177220'], cfg, 'muz-grammy'), null, 'other questions are not flagged');
  assert.equal(crossoverOf(null, cfg, 'dij-yayinci'), null);
});

test('staging bank: crossover-fame answers stay in the bank with their tiers (Task 6A.1)', { skip }, () => {
  const list = metaFile('summary.json').newQuestions.crossoverFame;
  assert.ok(list.length > 0);
  for (const c of list) {
    const q = stage.questions.find((x) => x.id === c.questionId);
    const a = q.answers.find((x) => x.text === c.text);
    assert.ok(a, `${c.text} kept in ${c.questionId}`);
    assert.equal(a.estimate.tier, c.tier);
  }
});

test('aliases: a full name belongs to its owner, a shared short form to nobody (Task 6A.1)', () => {
  const ans = [{ text: 'Oyuncak Hikâyesi', aliases: [], en: 'Toy Story' }, { text: 'Oyuncak Hikâyesi 2', aliases: [], en: 'Toy Story 2' },
    { text: 'Sevimli Canavarlar', aliases: [], en: 'Monsters, Inc.' }, { text: 'Sevimli Canavarlar Üniversitesi', aliases: [], en: 'Monsters University' }];
  const r = deriveAliases(ans, 'work');
  assert.ok(r.aliases[0].includes('Toy Story'), 'the first film’s full English title is its own, not ambiguous');
  assert.ok(!r.aliases[2].includes('Monsters') && r.ambiguous.some((m) => m.spelling === 'Monsters'), '“Monsters” could be either film');
  for (const order of [ans.slice().reverse()]) {
    const r2 = deriveAliases(order, 'work');
    assert.ok(r2.aliases[3].includes('Toy Story') && r2.ambiguous.some((m) => m.spelling === 'Monsters'));
  }
});

test('Task 6A.1: probes made ambiguous by design answer with the hint, never with one of the answers', { skip }, () => {
  const fx = JSON.parse(readFileSync(new URL('./fixtures/common-answers-6a.json', import.meta.url), 'utf8'));
  const ms = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config: matcherConfig(stage.manifest) });
  for (const [id, o] of Object.entries(fx.ambiguousByDesign6a1)) {
    const q = NEW.find((x) => x.id === id);
    for (const [input, cands] of Object.entries(o)) {
      assert.equal(ms.check(q, input).status, 'hint', `${id}: “${input}”`);
      for (const c of cands) assert.equal(ms.check(q, c).status, 'ok', `${id}: “${c}” (full name) still accepted`);
    }
  }
});

test('aliases: Sr and Jr share their surname, so it goes to neither (Task 6A.1)', () => {
  const r = deriveAliases([{ text: 'Barty Crouch Sr', aliases: [], en: 'Barty Crouch' }, { text: 'Barty Crouch Junior', aliases: [], en: 'Barty Crouch Jr.' }], 'character');
  assert.ok(r.ambiguous.some((m) => m.spelling === 'Crouch'));
  assert.ok(!r.aliases[0].includes('Crouch') && !r.aliases[1].includes('Crouch'));
  assert.ok(r.aliases[0].includes('Barty Crouch'), 'Sr’s own full English label stays his');
});

test('game: an ambiguous short form keeps the round open with the hint; the full name then scores (Task 6A.1)', { skip }, () => {
  const matcher = createMatcher({ questions: stage.questions, gazetteer: stage.gazetteer, config: matcherConfig(stage.manifest) });
  const q = NEW.find((x) => x.id === 'sin-harry-potter');
  let done = false;
  const deck = { next: () => (done ? null : (done = true, q)), length: 1 };
  const g = createGame({ mode: 'classic', deck, matcher, provider: new EstimateProvider() });
  g.start(0);
  const first = g.submit('Snape', 1000);
  assert.deepEqual([first.kind, first.round], ['hint', undefined], 'a hint, and no round is decided');
  const second = g.submit('Severus Snape', 2000);
  assert.equal(second.kind, 'correct', 'the round was still open');
  assert.equal(second.round.answer.text, 'Severus Snape');
  assert.ok(second.round.points > 0);
});
