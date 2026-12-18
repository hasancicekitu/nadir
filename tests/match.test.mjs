import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatcher, normalize, fold, editDistance } from '../src/core/match.js';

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
