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
