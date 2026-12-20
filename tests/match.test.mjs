import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatcher, normalize, fold, editDistance, wordBudget, tokenPlausible, matcherConfig } from '../src/core/match.js';
import { CONFIG } from '../src/config.js';

const ans = (text, aliases = []) => ({ text, aliases, pop: 1 });

const provinces = {
  id: 't-iller', prompt: 'Bir il', suffixes: ['ili'],
  answers: [
    ans('İstanbul'), ans('Ankara'), ans('İzmir'), ans('Eskişehir'), ans('Kırklareli'), ans('Iğdır'),
    ans('Şanlıurfa', ['Urfa']), ans('Muğla'), ans('Çankırı'), ans('Kahramanmaraş', ['Maraş', 'K.Maraş']),
    ans('Afyonkarahisar', ['Afyon']), ans('Bursa'), ans('Burdur'), ans('Sivas'), ans('Sinop'),
    ans('Sakarya'), ans('Gaziantep', ['Antep']), ans('Mersin', ['İçel']), ans('Kırşehir'), ans('Kırıkkale'),
  ],
};
const neighbours = {
  id: 't-komsu', prompt: 'Komşu ülke',
  answers: [ans('Irak'), ans('İran'), ans('Gürcistan'), ans('Bulgaristan'), ans('Yunanistan'), ans('Suriye'), ans('Ermenistan'), ans('Azerbaycan')],
};
const europe = {
  id: 't-avrupa', prompt: 'Bir Avrupa ülkesi',
  answers: [ans('Avusturya'), ans('Almanya'), ans('Fransa'), ans('Hollanda'), ans('Belçika')],
};
const both = {
  id: 't-both', prompt: 'Synthetic: both Avusturya and Avustralya',
  answers: [ans('Avusturya'), ans('Avustralya'), ans('Arjantin')],
};
const istanbul = {
  id: 't-ist', prompt: 'İstanbul ilçesi',
  answers: [ans('Kartal'), ans('Kadıköy'), ans('Beylikdüzü'), ans('Beykoz'), ans('Üsküdar'), ans('Bahçelievler')],
};
const lakes = {
  id: 't-gol', prompt: 'Bir göl', suffixes: ['gölü'],
  answers: [ans('Van Gölü'), ans('Tuz Gölü'), ans('Eğirdir Gölü', ['Eğridir Gölü']), ans('Salda Gölü')],
};

const gazetteer = [
  { text: 'Kartepe', desc: "Kocaeli'nin bir ilçesi" },
  { text: 'Avustralya', desc: 'bir ülke' },
  { text: 'Adapazarı', desc: "Sakarya'nın merkez ilçesi; il adı Sakarya" },
];

const m = createMatcher({ questions: [provinces, neighbours, europe, both, istanbul, lakes], gazetteer });
const okAs = (q, input, expected) => {
  const r = m.check(q, input);
  assert.equal(r.status, 'ok', `"${input}" should be accepted, got ${JSON.stringify(r)}`);
  assert.equal(r.matched, expected);
  return r;
};
const rejected = (q, input) => {
  const r = m.check(q, input);
  assert.notEqual(r.status, 'ok', `"${input}" must be rejected but matched ${r.matched}`);
  return r;
};

test('normalize uses Turkish casing rules', () => {
  assert.equal(normalize('İSTANBUL'), 'istanbul');
  assert.equal(normalize('IĞDIR'), 'ığdır');
  assert.equal(normalize('  K.  Maraş '), 'k maraş');
  assert.equal(fold('şanlıurfa'), 'sanliurfa');
  assert.equal(fold('hünkâr'), 'hunkar');
});

test('Turkish casing variants of İstanbul all match', () => {
  for (const s of ['İSTANBUL', 'istanbul', 'ıstanbul', 'Istanbul', 'İstanbul']) okAs(provinces, s, 'İstanbul');
  okAs(provinces, 'IĞDIR', 'Iğdır');
  okAs(provinces, 'igdir', 'Iğdır');
});

test('typing without Turkish characters works', () => {
  okAs(provinces, 'Sanliurfa', 'Şanlıurfa');
  okAs(provinces, 'Mugla', 'Muğla');
  okAs(provinces, 'Cankiri', 'Çankırı');
  okAs(neighbours, 'gurcistan', 'Gürcistan');
});

test('aliases and punctuation', () => {
  okAs(provinces, 'K. Maraş', 'Kahramanmaraş');
  okAs(provinces, 'k.maras', 'Kahramanmaraş');
  okAs(provinces, 'Afyon', 'Afyonkarahisar');
  okAs(provinces, '  urfa  ', 'Şanlıurfa');
  okAs(provinces, 'Antep', 'Gaziantep');
  okAs(provinces, 'içel', 'Mersin');
  assert.equal(m.check(provinces, 'Afyon').via, 'exact');
  assert.equal(m.check(provinces, 'Sanliurfa').via, 'folded');
});

test('question suffixes are optional on both sides', () => {
  okAs(lakes, 'Van', 'Van Gölü');
  okAs(lakes, 'van golu', 'Van Gölü');
  okAs(lakes, 'Eğridir', 'Eğirdir Gölü');
  okAs(provinces, 'Ankara ili', 'Ankara');
});

test('accepted typos are reported as fuzzy', () => {
  assert.equal(okAs(provinces, 'Eskisehr', 'Eskişehir').via, 'fuzzy');
  assert.equal(okAs(provinces, 'Kirklarel', 'Kırklareli').via, 'fuzzy');
  assert.equal(okAs(istanbul, 'Bahçelievlr', 'Bahçelievler').via, 'fuzzy');
  okAs(istanbul, 'Beylikdzü', 'Beylikdüzü');
});

test('Irak and İran never stand in for each other', () => {
  okAs(neighbours, 'Irak', 'Irak');
  okAs(neighbours, 'iran', 'İran');
  okAs(neighbours, 'Iran', 'İran');
  const q = { id: 'only-iran', answers: [ans('İran'), ans('Suriye')] };
  const mm = createMatcher({ questions: [q, neighbours] });
  assert.notEqual(mm.check(q, 'Irak').status, 'ok');
});

test('Avusturya and Avustralya are kept apart', () => {
  const r = rejected(europe, 'Avustralya');
  assert.equal(r.status, 'known-wrong');
  // "Avusturalya" is 1 edit from Avustralya and 2 from Avusturya: ambiguous.
  assert.equal(rejected(both, 'Avusturalya').status, 'ambiguous');
  // Even where only Avusturya is a valid answer, the known Avustralya competes.
  assert.equal(rejected(europe, 'Avusturalya').status, 'ambiguous');
});

test('short words never fuzzy-match', () => {
  const q = { id: 'short', answers: [ans('Bursa'), ans('Sivas')] };
  const mm = createMatcher({ questions: [q] });
  assert.equal(mm.check(q, 'Burdur').status, 'miss'); // 6 letters, distance 2 → no
  assert.equal(mm.check(q, 'Sinop').status, 'miss');
  assert.equal(mm.check(q, 'Bursaa').status, 'ok');   // 6 letters, distance 1 → typo accepted
  okAs(provinces, 'Burdur', 'Burdur');
  okAs(provinces, 'Sinop', 'Sinop');
});

test('a real different entity is rejected with a hint, never fuzzed', () => {
  const r = rejected(istanbul, 'Kartepe');
  assert.equal(r.status, 'known-wrong');
  assert.match(r.desc, /Kocaeli/);
  const s = rejected(provinces, 'Adapazarı');
  assert.equal(s.status, 'known-wrong');
  assert.match(s.desc, /Sakarya/);
});

test('answers close to each other never take fuzzy matches', () => {
  // Kırşehir / Kırıkkale / Eskişehir: "Kirsehr" could be a typo of Kırşehir only, but Kırşehir is near Eskişehir? no.
  const q = { id: 'near', answers: [ans('Kartalkaya'), ans('Kartalkayo'), ans('Uludağ')] };
  const mm = createMatcher({ questions: [q] });
  assert.ok(mm.indexOf(q).near.has(0));
  assert.notEqual(mm.check(q, 'Kartalkayaa').status, 'ok');
  assert.equal(mm.check(q, 'Kartalkaya').status, 'ok'); // exact still fine
});

const sultans = {
  id: 't-padisah', ordinals: true, ignoreWords: ['sultan', 'han'],
  hints: { mehmed: 'Hangi Mehmed? Sırasıyla yaz: ör. II. Mehmed', mehmet: 'Hangi Mehmed? Sırasıyla yaz: ör. II. Mehmed' },
  answers: [ans('II. Mehmed', ['Fatih', 'Fatih Mehmed', 'Fatih Mehmet', 'II. Mehmet']), ans('III. Mehmed', ['III. Mehmet']), ans('I. Süleyman', ['Kanuni'])],
};
test('ordinals, ignored words and hints', () => {
  const mm = createMatcher({ questions: [sultans] });
  for (const s of ['II. Mehmed', '2. Mehmet', 'Mehmet II', 'ikinci mehmed', 'Fatih Sultan Mehmet', 'fatih']) {
    assert.equal(mm.check(sultans, s).matched, 'II. Mehmed', s);
  }
  assert.equal(mm.check(sultans, 'III. Mehmed').matched, 'III. Mehmed');
  assert.equal(mm.check(sultans, 'Kanuni Sultan').matched, 'I. Süleyman');
  assert.equal(mm.check(sultans, 'Mehmet').status, 'hint');
  assert.equal(mm.check(sultans, 'Sultan Mehmed').status, 'hint');
  // 2 vs 3 Mehmed differ by one character: never fuzzy.
  assert.ok(mm.indexOf(sultans).near.has(0));
});

test('first letter must match for fuzzy', () => {
  assert.notEqual(m.check(provinces, 'Askişehir').status, 'ok');
});

test('empty, one-letter and emoji-only input is ignored', () => {
  for (const s of ['', '   ', 'a', '🐟🐟', '!!', '1']) assert.equal(m.check(provinces, s).status, 'ignored', s);
});

test('editDistance handles swaps and caps', () => {
  assert.equal(editDistance('ankara', 'ankraa'), 1);
  assert.equal(editDistance('abc', 'xyz12345', 2), 3);
});

// ---- A: one slip per word (token guard) --------------------------------------------

test('word budget: short words take no edit, mid words one, long words two', () => {
  assert.deepEqual([2, 3, 4, 7, 8, 12].map(wordBudget), [0, 0, 1, 1, 2, 2]);
  assert.equal(tokenPlausible('metin aktas', 'metin oktay'), false); // both edits in one 5-letter word
  assert.equal(tokenPlausible('metn oktay', 'metin oktay'), true);
  assert.equal(tokenPlausible('metin oktai', 'metin oktay'), true);
  assert.equal(tokenPlausible('metinoktay', 'metin oktay'), true);   // merged words, 1 edit
  assert.equal(tokenPlausible('metinaktas', 'metin oktay'), false);  // merged words, 2 edits
});

const players = {
  id: 't-futbolcu', setType: 'curated',
  answers: [ans('Metin Oktay'), ans('Ergün Penbe'), ans('Emre Belözoğlu'), ans('Mehmet Topal')],
};
test('a different surname is not a typo, real typos still are', () => {
  const mm = createMatcher({ questions: [players] });
  assert.equal(mm.check(players, 'Metin Aktaş').status, 'miss');
  assert.equal(mm.check(players, 'Mehmet Topuz').status, 'miss');
  for (const [input, want] of [['Metin Oktai', 'Metin Oktay'], ['Metin Oktayy', 'Metin Oktay'], ['Metn Oktay', 'Metin Oktay'],
    ['Ergün Pembe', 'Ergün Penbe'], ['Emre Belezoğlu', 'Emre Belözoğlu'], ['Mehmet Topall', 'Mehmet Topal']]) {
    const r = mm.check(players, input);
    assert.equal(r.status, 'ok', input);
    assert.equal(r.matched, want, input);
    assert.equal(r.via, 'fuzzy', input);
  }
});

// ---- B: answers of other questions are rejected neutrally ---------------------------

test('an answer of another question is known-elsewhere, not "not the answer"', () => {
  const r = rejected(europe, 'Irak');
  assert.equal(r.status, 'known-elsewhere');
  assert.equal(r.entity, 'Irak');
  assert.deepEqual(r.questions, ['t-komsu']);
  assert.equal(r.desc, undefined);
  // A name shared by several questions lists each of them once.
  assert.deepEqual(rejected(neighbours, 'Avusturya').questions, ['t-avrupa', 't-both']);
});

test('closed lists keep "not the answer" for answers of other questions', () => {
  const closedEurope = { ...europe, id: 't-avrupa-kapali', setType: 'closed' };
  const mm = createMatcher({ questions: [closedEurope, neighbours] });
  assert.deepEqual(mm.check(closedEurope, 'Irak'), { status: 'known-wrong', entity: 'Irak', desc: null });
  const openEurope = { ...europe, id: 't-avrupa-acik', setType: 'curated' };
  const mo = createMatcher({ questions: [openEurope, neighbours] });
  assert.equal(mo.check(openEurope, 'Irak').status, 'known-elsewhere');
});

test('the gazetteer wins: a place that is also an answer keeps known-wrong and its description', () => {
  const r = rejected(europe, 'Avustralya'); // in the gazetteer and an answer of t-both
  assert.equal(r.status, 'known-wrong');
  assert.equal(r.desc, 'bir ülke');
});

test('known-elsewhere is never fuzzed into an answer of this question', () => {
  const q = { id: 't-k', answers: [ans('Kartalkaya')] };
  const other = { id: 't-o', answers: [ans('Kartalkoy')] };
  const mm = createMatcher({ questions: [q, other] });
  assert.equal(mm.check(q, 'Kartalkoy').status, 'known-elsewhere');
});

// ── relaxNear (Fix C): off by default; the staging bank turns it on through its manifest ──
const topal = { id: 't-topal', answers: [ans('Mehmet Topal'), ans('Mehmet Topuz'), ans('Arda Turan')] };
test('near answers: no typo by default; with relaxNear a 1-edit typo with a clear runner-up gap', () => {
  const off = createMatcher({ questions: [topal] });
  const on = createMatcher({ questions: [topal], config: matcherConfig({ matcher: { relaxNear: true } }) });
  for (const s of ['Mehmet Topall', 'Mehmed Topal', 'Mehmet Topuzz']) assert.equal(off.check(topal, s).status, 'ambiguous', s);
  assert.equal(on.check(topal, 'Mehmet Topall').matched, 'Mehmet Topal');
  assert.equal(on.check(topal, 'Mehmed Topal').matched, 'Mehmet Topal');
  assert.equal(on.check(topal, 'Mehmet Topuzz').matched, 'Mehmet Topuz');
  // one edit from both: still ambiguous; exact spellings always win
  assert.equal(on.check(topal, 'Mehmet Topaz').status, 'ambiguous');
  // "Topa" is word-by-word plausible only for Topal (as in production)
  assert.equal(on.check(topal, 'Mehmet Topa').matched, 'Mehmet Topal');
  assert.equal(on.check(topal, 'Mehmet Topuz').matched, 'Mehmet Topuz');
  // two-edit typos of a near answer stay refused
  assert.notEqual(on.check(topal, 'Mehmet Topalll').status, 'ok');
  const q = { id: 'near', answers: [ans('Kartalkaya'), ans('Kartalkayo'), ans('Uludağ')] };
  assert.equal(createMatcher({ questions: [q], config: matcherConfig({ matcher: { relaxNear: true } }) }).check(q, 'Kartalkayaa').status, 'ambiguous');
});

test('matcherConfig: only matcher.relaxNear is read from a manifest; production config is unchanged', () => {
  assert.equal(CONFIG.fuzzy.relaxNear, false);
  assert.equal(matcherConfig({}), CONFIG);
  assert.equal(matcherConfig({ matcher: { relaxNear: 'yes' } }), CONFIG);
  const c = matcherConfig({ matcher: { relaxNear: true, gap: 0, minLength: 1 }, fuzzy: { gap: 0 } });
  assert.deepEqual(c.fuzzy, { ...CONFIG.fuzzy, relaxNear: true });
});

test('oneCharExact (staging only): a single letter matches only an exact one-letter spelling; off by default', () => {
  const q = { id: 'sm', answers: [{ text: 'X (Twitter)', aliases: ['Twitter', 'X'] }, { text: 'Xing', aliases: [] }] };
  const other = { id: 'o', answers: [{ text: 'Xbox', aliases: [] }] };
  const off = createMatcher({ questions: [q, other] });
  assert.equal(off.check(q, 'X').status, 'ignored', 'production: single letters are ignored');
  const cfg = matcherConfig({ matcher: { oneCharExact: true } });
  assert.equal(cfg.fuzzy.oneCharExact, true);
  assert.equal(matcherConfig({ matcher: { oneCharExact: 'yes' } }), CONFIG);
  const on = createMatcher({ questions: [q, other], config: cfg });
  for (const s of ['X', 'x', ' x ']) { const r = on.check(q, s); assert.equal(r.status, 'ok', s); assert.equal(r.answerIndex, 0); }
  assert.equal(on.check(other, 'X').status, 'ignored', 'no one-letter spelling: still ignored, never fuzzy');
  assert.equal(on.check(q, 'Y').status, 'ignored');
  assert.equal(on.check(q, '1').status, 'ignored');
});

test('near set: the length-windowed computation equals the all-pairs definition (large lists)', () => {
  let seed = 7;
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);
  const letters = 'abcdefgh';
  const word = () => Array.from({ length: 3 + Math.floor(rnd() * 6) }, () => letters[Math.floor(rnd() * letters.length)]).join('');
  const q = { id: 'near-big', answers: Array.from({ length: 400 }, () => ({ text: word(), aliases: rnd() < 0.3 ? [word()] : [] })) };
  const m = createMatcher({ questions: [q] });
  const idx = m.indexOf(q);
  const brute = new Set();
  const keys = idx.fuzzyKeys;
  for (let x = 0; x < keys.length; x++) for (let y = x + 1; y < keys.length; y++) {
    if (keys[x].answer !== keys[y].answer && editDistance(keys[x].key, keys[y].key, 2) <= 2) { brute.add(keys[x].answer); brute.add(keys[y].answer); }
  }
  assert.deepEqual([...idx.near].sort((a, b) => a - b), [...brute].sort((a, b) => a - b));
  assert.ok(brute.size > 10);
});
