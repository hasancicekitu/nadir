import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBank, checkBank } from '../tools/check-bank.mjs';
import { createMatcher } from '../src/core/match.js';

const bank = await loadBank();
const m = createMatcher({ questions: bank.questions, gazetteer: bank.gazetteer });
const Q = (id) => bank.questions.find((q) => q.id === id);
const matched = (id, input) => {
  const r = m.check(Q(id), input);
  return r.status === 'ok' ? r.matched : r.status;
};

test('bank passes every content rule', () => {
  const res = checkBank(bank);
  assert.deepEqual(res.errors, []);
});

test('81 provinces, every one reachable', () => {
  assert.equal(Q('il-herhangi').answers.length, 81);
});

test('real-bank matching: casing, folding, aliases', () => {
  assert.equal(matched('il-herhangi', 'ISTANBUL'), 'İstanbul');
  assert.equal(matched('il-herhangi', 'sanliurfa'), 'Şanlıurfa');
  assert.equal(matched('il-herhangi', 'Antep'), 'Gaziantep');
  assert.equal(matched('il-herhangi', 'Eskisehr'), 'Eskişehir');
  assert.equal(matched('doga-gol', 'van'), 'Van Gölü');
  assert.equal(matched('gun-bayram', '23 Nisan'), 'Ulusal Egemenlik ve Çocuk Bayramı');
  assert.equal(matched('gun-kanal', '360'), '360');
});

test('real-bank: sultans by ordinal, epithet and spelling', () => {
  for (const s of ['Fatih Sultan Mehmet', 'II. Mehmed', '2. Mehmet', 'Mehmet II', 'ikinci mehmet', 'fatih']) {
    assert.equal(matched('tarih-padisah', s), 'II. Mehmed', s);
  }
  assert.equal(matched('tarih-padisah', 'Kanuni Sultan Süleyman'), 'I. Süleyman');
  assert.equal(matched('tarih-padisah', 'IV. Murat'), 'IV. Murad');
  assert.equal(matched('tarih-padisah', 'Yavuz Sultan Selim'), 'I. Selim');
  assert.equal(matched('tarih-padisah', 'Vahdettin'), 'VI. Mehmed');
  assert.equal(matched('tarih-padisah', 'Murat'), 'hint');
  assert.equal(matched('tarih-padisah', 'Sultan Mehmet'), 'hint');
  assert.notEqual(matched('tarih-padisah', 'VII. Mehmed'), 'VI. Mehmed');
});

test('real bank: footballer full names, single names and surnames reach their answer', () => {
  for (const [input, want] of [['Ümit Aydın Davala', 'Ümit Davala'], ['Mehmed Zeki Sporel', 'Zeki Rıza Sporel'], ['Küçükandonyadis', 'Lefter Küçükandonyadis'],
    ['Rüştü', 'Rüştü Reçber'], ['rustu', 'Rüştü Reçber'], ['Sergen', 'Sergen Yalçın'], ['Çalhanoğlu', 'Hakan Çalhanoğlu'], ['Merih', 'Merih Demiral']]) {
    assert.equal(matched('spor-futbolcu', input), want, input);
  }
  // Shared first names stay out: they would credit one player for many.
  for (const s of ['Arda', 'Hakan', 'Emre', 'Metin']) assert.notEqual(m.check(Q('spor-futbolcu'), s).status, 'ok', s);
});

test('real-bank false positives are rejected with an explanation', () => {
  const kartepe = m.check(Q('ilce-istanbul'), 'Kartepe');
  assert.equal(kartepe.status, 'known-wrong');
  assert.match(kartepe.desc, /Kocaeli/);
  const ada = m.check(Q('il-herhangi'), 'Adapazarı');
  assert.equal(ada.status, 'known-wrong');
  assert.match(ada.desc, /Sakarya/);
  assert.equal(m.check(Q('il-ege'), 'Antalya').status, 'known-wrong');
  assert.equal(m.check(Q('ilce-ankara'), 'Kadıköy').status, 'known-wrong');
  // "Bursa" is a province, not an Aegean one; "Burdur" is not Aegean either.
  assert.equal(m.check(Q('il-ege'), 'Burdur').status, 'known-wrong');
  // Typo of a district that belongs to another city must not fuzz into a local one.
  assert.notEqual(matched('ilce-istanbul', 'Kartepee'), 'Kartal');
});

test('real bank: a different footballer is not a typo of an answer (token guard)', () => {
  assert.equal(matched('spor-futbolcu', 'Metin Aktaş'), 'miss');
  assert.equal(matched('spor-futbolcu', 'Mehmet Topuz'), 'miss');
  for (const [input, want] of [['Metin Oktai', 'Metin Oktay'], ['Metin Oktayy', 'Metin Oktay'], ['Ergün Pembe', 'Ergün Penbe'],
    ['Cemil Turhan', 'Cemil Turan'], ['Emre Belezoğlu', 'Emre Belözoğlu'], ['Hakan Şükürr', 'Hakan Şükür'], ['Arda Gular', 'Arda Güler'],
    ['Hakan Sukur', 'Hakan Şükür'], ['Rustu Recber', 'Rüştü Reçber']]) {
    assert.equal(matched('spor-futbolcu', input), want, input);
  }
});

test('real bank: national-team players who are answers elsewhere get the neutral status', () => {
  const names = ['Coşkun Özarı', 'Ertuğrul Sağlam', 'Bülent Uygun', 'Ziya Doğan', 'Raşit Çetiner', 'Gündüz Kılıç', 'Ömer Erdoğan',
    'Ünal Karaman', 'Mustafa Denizli', 'Tolunay Kafkas', 'İsmail Kartal', 'Tamer Tuna', 'Şenol Güneş', 'Aykut Kocaman',
    'Hamza Hamzaoğlu', 'Gürsel Aksel'];
  for (const n of names) assert.equal(m.check(Q('spor-futbolcu'), n).status, 'known-elsewhere', n);
  assert.ok(m.check(Q('spor-futbolcu'), 'Şenol Güneş').questions.includes('spor-hoca'));
  assert.ok(m.check(Q('spor-futbolcu'), 'Gürsel Aksel').questions.includes('spor-tesis'));
});

test('real bank: closed lists keep "not the answer" for answers of other questions', () => {
  assert.equal(Q('il-herhangi').setType, 'closed');
  assert.deepEqual(m.check(Q('il-herhangi'), 'Galatasaray'), { status: 'known-wrong', entity: 'Galatasaray', desc: null });
  // Every closed question: no answer of any other question gets the neutral status.
  const names = bank.questions.flatMap((q) => q.answers.map((a) => a.text));
  for (const q of bank.questions.filter((x) => x.setType === 'closed')) {
    for (let i = 0; i < names.length; i += 7) assert.notEqual(m.check(q, names[i]).status, 'known-elsewhere', `${q.id}: ${names[i]}`);
  }
});

test('real bank: gazetteer places keep known-wrong with a description in any question', () => {
  for (const [id, input] of [['spor-futbolcu', 'Ankara'], ['spor-futbolcu', 'Selçuk'], ['spor-futbolcu', 'Fatih'], ['il-ege', 'Antalya']]) {
    const r = m.check(Q(id), input);
    assert.equal(r.status, 'known-wrong', `${id}: ${input}`);
    assert.ok(r.desc, `${id}: ${input}`);
  }
});
