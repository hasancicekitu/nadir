// Regression tests for the three spor-futbolcu matcher problems and the proposed fixes.
// They use the real bank (read-only) and the prototype in tools/lib/match-proposal.mjs.
// Production files are never written. Takes ~15 s (simulations over ~4,000 inputs).
// "Production" here means the frozen baseline (src/core/match.js at d137720, copied to
// tools/lib/match-baseline.mjs), so these findings stay valid after A + B ship. Whether the
// live matcher equals the A + B prototype is checked by tools/verify-ab.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBank } from '../../tools/check-bank.mjs';
import { createMatcher } from '../tools/lib/match-baseline.mjs';
import { createProposedMatcher, tokenPlausible, wordBudget } from '../tools/lib/match-proposal.mjs';
import { typoCorpus, scoreTypos, scoreOutsiders, withQuestion, keyOf, spread } from '../tools/lib/matcher-sim.mjs';
import { loadOutsiders } from '../tools/matcher-lab.mjs';
import { ALIAS_PROPOSALS } from '../specs/spor-futbolcu.aliases.mjs';

const QID = 'spor-futbolcu';
const bank = await loadBank();
const qOf = (b) => b.questions.find((q) => q.id === QID);
const Q = qOf(bank);
const P = createMatcher(bank);
const A = createProposedMatcher({ ...bank, options: { tokenGuard: true } });
const AB = createProposedMatcher({ ...bank, options: { tokenGuard: true, neutralKnown: true } });
const ABC = createProposedMatcher({ ...bank, options: { tokenGuard: true, neutralKnown: true, relaxNear: true } });
const OFF = createProposedMatcher({ ...bank, options: {} });
const { inputs: OUTSIDERS, people: PEOPLE } = await loadOutsiders(QID);

const FALSE_REJECTED = ['Coşkun Özarı', 'Ertuğrul Sağlam', 'Bülent Uygun', 'Ziya Doğan', 'Raşit Çetiner', 'Gündüz Kılıç', 'Ömer Erdoğan', 'Ünal Karaman',
  'Mustafa Denizli', 'Tolunay Kafkas', 'İsmail Kartal', 'Tamer Tuna', 'Şenol Güneş', 'Aykut Kocaman', 'Hamza Hamzaoğlu', 'Gürsel Aksel'];
const LEGIT_VARIANTS = [['Metin Oktai', 'Metin Oktay'], ['Metin Oktayy', 'Metin Oktay'], ['Ergün Pembe', 'Ergün Penbe'], ['Cemil Turhan', 'Cemil Turan'],
  ['Emre Belezoğlu', 'Emre Belözoğlu'], ['Hakan Şükürr', 'Hakan Şükür'], ['Arda Gular', 'Arda Güler'], ['Hakan Sukur', 'Hakan Şükür'], ['Rustu Recber', 'Rüştü Reçber']];

// ------------------------------------------------------------------ prototype fidelity

test('prototype with every option off behaves exactly like production (whole bank sample)', () => {
  let n = 0;
  for (const q of bank.questions) {
    const inputs = [...spread(typoCorpus(q), 25).map((c) => c.input), ...q.answers.slice(0, 5).map((a) => a.text), 'Ankara', 'Şenol Güneş', 'xyzxyz'];
    for (const s of inputs) {
      const a = P.check(q, s), b = OFF.check(q, s);
      assert.equal(b.status, a.status, `${q.id}: ${s}`);
      assert.equal(b.matched, a.matched, `${q.id}: ${s}`);
      n++;
    }
  }
  assert.ok(n > 2000, `checked ${n}`);
});

// ------------------------------------------------------------------ problem 1: Metin Aktaş

test('word budget: per-word limits', () => {
  assert.deepEqual([3, 4, 7, 8, 12].map(wordBudget), [0, 1, 1, 2, 2]);
  assert.equal(tokenPlausible('metin aktas', 'metin oktay'), false, 'two edits in a five-letter word');
  assert.equal(tokenPlausible('metin oktai', 'metin oktay'), true);
  assert.equal(tokenPlausible('ergun pembe', 'ergun penbe'), true);
  assert.equal(tokenPlausible('cemil turhan', 'cemil turan'), true);
  assert.equal(tokenPlausible('emre belezoglu', 'emre belozoglu'), true);
  assert.equal(tokenPlausible('hakansukur', 'hakan sukur'), true, 'merged words');
  assert.equal(tokenPlausible('can bratu', 'can bartu'), true, 'adjacent swap counts as one edit');
  assert.equal(tokenPlausible('cam bartu', 'can bartu'), false, 'three-letter words take no edit');
});

test('Metin Aktaş: production accepts it as Metin Oktay (documented bug)', () => {
  const r = P.check(Q, 'Metin Aktaş');
  assert.equal(r.status, 'ok');
  assert.equal(r.matched, 'Metin Oktay');
  assert.equal(r.via, 'fuzzy');
});

test('Metin Aktaş: the word budget (A) rejects it; legitimate variants are still accepted', () => {
  for (const m of [A, ABC]) {
    assert.equal(m.check(Q, 'Metin Aktaş').status, 'miss');
    for (const [input, want] of LEGIT_VARIANTS) {
      const r = m.check(Q, input);
      assert.equal(r.status, 'ok', input);
      assert.equal(r.matched, want, input);
    }
  }
});

// ------------------------------------------------------------------ problem 2: other-question answers

test('16 national-team players: production says "not an answer to this question"', () => {
  for (const n of FALSE_REJECTED) assert.equal(P.check(Q, n).status, 'known-wrong', n);
});

test('16 national-team players: B gives a neutral status that names the other question', () => {
  for (const n of FALSE_REJECTED) {
    const r = AB.check(Q, n);
    assert.equal(r.status, 'known-elsewhere', n);
    assert.ok(r.questions.length >= 1, n);
  }
  assert.ok(AB.check(Q, 'Şenol Güneş').questions.includes('spor-hoca'));
  assert.ok(AB.check(Q, 'Gürsel Aksel').questions.includes('spor-tesis'));
});

test('B keeps the definite message for gazetteer places and still blocks fuzzy matching', () => {
  for (const place of ['Selçuk', 'Ankara', 'Fatih']) {
    const r = AB.check(Q, place);
    assert.equal(r.status, 'known-wrong', place);
    assert.ok(r.desc, place);
  }
  // A one-letter typo of another question's answer must not fuzzy-match a footballer.
  assert.notEqual(AB.check(Q, 'Şenol Güneşş').status, 'ok');
});

test('adding one of them as an answer makes it accepted (exact match comes first)', () => {
  const S = withQuestion(bank, QID, (q) => { q.answers.push({ text: 'Şenol Güneş' }); return q; });
  for (const m of [createMatcher(S), createProposedMatcher({ ...S, options: { tokenGuard: true, neutralKnown: true, relaxNear: true } })]) {
    const r = m.check(S.q, 'Şenol Güneş');
    assert.equal(r.status, 'ok');
    assert.equal(r.via, 'exact');
  }
});

// ------------------------------------------------------------------ problem 3: Mehmet Topuz

test('Mehmet Topuz: production returns "ambiguous" because of Mehmet Okur (another question)', () => {
  assert.equal(P.check(Q, 'Mehmet Topuz').status, 'ambiguous');
  assert.ok(P.known.has(keyOf('Mehmet Okur')));
  assert.equal(A.check(Q, 'Mehmet Topuz').status, 'miss', 'A: an honest miss instead');
});

test('Mehmet Topuz added: both names exact; C restores typo tolerance for both; a typo between them stays ambiguous', () => {
  const S = withQuestion(bank, QID, (q) => { q.answers.push({ text: 'Mehmet Topuz' }); return q; });
  const p = createMatcher(S);
  const c = createProposedMatcher({ ...S, options: { tokenGuard: true, neutralKnown: true, relaxNear: true } });
  for (const m of [p, c]) {
    assert.equal(m.check(S.q, 'Mehmet Topuz').matched, 'Mehmet Topuz');
    assert.equal(m.check(S.q, 'Mehmet Topal').matched, 'Mehmet Topal');
  }
  // Production after the data fix alone: Topal loses its typo tolerance.
  assert.equal(p.check(S.q, 'Mehmed Topal').status, 'ambiguous');
  assert.equal(p.check(S.q, 'Mehmet Topall').status, 'ambiguous');
  // With C.
  assert.equal(c.check(S.q, 'Mehmed Topal').matched, 'Mehmet Topal');
  assert.equal(c.check(S.q, 'Mehmet Topall').matched, 'Mehmet Topal');
  assert.equal(c.check(S.q, 'Mehmet Topuzz').matched, 'Mehmet Topuz');
  assert.equal(c.check(S.q, 'Mehmet Topaz').status, 'ambiguous', 'equally close to both');
  // Hamit/Halil Altıntop benefit the same way, and never cross over.
  assert.equal(c.check(S.q, 'Hamit Altıntopp').matched, 'Hamit Altıntop');
  assert.equal(c.check(S.q, 'Halil Altintob').matched, 'Halil Altıntop');
});

// ------------------------------------------------------------------ simulations

test('simulation: the other footballers — production 1 false accept, ABC none', () => {
  assert.ok(PEOPLE >= 700, `pool has ${PEOPLE} people`);
  const p = scoreOutsiders(P, Q, OUTSIDERS), c = scoreOutsiders(ABC, Q, OUTSIDERS);
  assert.deepEqual(p.accepted.map((x) => x.input), ['Metin Aktaş']);
  assert.equal(c.accepted.length, 0, c.accepted.map((x) => `${x.input}→${x.got}`).join(', '));
  assert.equal(c.knownWrong.length, 0, 'no definite "not an answer" for a footballer');
  assert.equal(c.ambiguous.length, 0);
});

test('simulation: typos of the 56 answers — ABC never picks a wrong answer and loses nothing production accepts', () => {
  const corpus = [...typoCorpus(Q), ...typoCorpus(Q, { double: true })];
  const p = scoreTypos(P, Q, corpus), c = scoreTypos(ABC, Q, corpus);
  assert.equal(p.wrong, 0);
  assert.equal(c.wrong, 0, JSON.stringify(c.wrongCases.slice(0, 3)));
  const lost = c.lost.filter((x) => P.check(Q, x.input).status === 'ok');
  assert.deepEqual(lost, []);
  assert.ok(c.correct >= p.correct);
});

// ------------------------------------------------------------------ aliases

test('safe aliases added together: each reaches its answer, no shared spelling, outsiders unchanged', () => {
  const safe = ALIAS_PROPOSALS.filter((a) => a.group === 'safe');
  const S = withQuestion(bank, QID, (q) => { for (const a of safe) q.answers.find((x) => x.text === a.answer).aliases.push(a.alias); return q; });
  const owner = new Map();
  S.q.answers.forEach((a, i) => { for (const s of [a.text, ...a.aliases]) { const k = keyOf(s); assert.ok(!owner.has(k) || owner.get(k) === i, `shared spelling ${s}`); owner.set(k, i); } });
  for (const [m, base] of [[createMatcher(S), P], [createProposedMatcher({ ...S, options: { tokenGuard: true, neutralKnown: true, relaxNear: true } }), ABC]]) {
    for (const a of safe) assert.equal(m.check(S.q, a.alias).matched, a.answer, a.alias);
    for (const o of OUTSIDERS) {
      const before = base.check(Q, o.input), after = m.check(S.q, o.input);
      assert.equal(after.status, before.status, o.input);
      assert.equal(after.matched, before.matched, o.input);
    }
  }
});

test('rejected single names really are shared with other internationals', () => {
  const names = OUTSIDERS.map((o) => o.input).concat(Q.answers.map((a) => a.text));
  for (const a of ALIAS_PROPOSALS.filter((x) => x.group === 'reject' && x.kind === 'single name' && !['Selçuk', 'Burak'].includes(x.alias))) {
    const sharers = new Set(names.filter((n) => n !== a.answer && n.split(' ').some((w) => keyOf(w) === keyOf(a.alias))));
    assert.ok(sharers.size >= 1, `${a.alias} should be shared`);
  }
  for (const a of ALIAS_PROPOSALS.filter((x) => x.group === 'safe' && x.kind === 'single name')) {
    const sharers = names.filter((n) => n !== a.answer && n.split(' ').some((w) => keyOf(w) === keyOf(a.alias)));
    assert.deepEqual(sharers, [], `${a.alias} should be unique`);
  }
});
