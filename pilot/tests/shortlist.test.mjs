// Review shortlist: doubts, ordering, sections and the "mentioned elsewhere" signal.
// Synthetic data only, no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { doubtsOf, scoreRecord, buildShortlist, LIMITS } from '../tools/lib/shortlist.mjs';
import { mentionIndex, mentionsOf } from '../tools/lib/familiarity.mjs';

const rec = (over = {}) => ({
  entityId: `wd:Q${Math.floor(Math.random() * 1e9)}`,
  text: 'Aday',
  aliases: [],
  origin: 'discovered',
  status: 'pending',
  inProposal: true,
  existing: null,
  conflict: null,
  signals: { sitelinks: 10 },
  wikidata: { trTitle: 'Aday', trLabel: 'Aday', born: null, died: null },
  ...over,
  validity: { confidence: 0.9, band: 'high', flags: [], hardFails: [], evidence: [], ...(over.validity || {}) },
});

const spec = { shortlist: { domainScore: () => 0, domainReasons: () => [] } };
const ctx = { maxLogLength: Math.log10(1 + 100000), maxLogSitelinks: Math.log10(1 + 100), max: () => 1 };

test('doubts: flags, name clash, weak evidence, missing article and name check are all reported', () => {
  const r = rec({
    text: 'Valide Sultan',
    conflict: { withText: 'Başka' },
    wikidata: { trTitle: "Valide Sultan (I. Mustafa'nın annesi)", trLabel: 'Halime Sultan' },
    validity: { band: 'low', flags: [{ key: 'weak-class', detail: 'x' }] },
  });
  assert.deepEqual(doubtsOf(r).map((d) => d.key), ['weak-class', 'same-name', 'weak-evidence', 'name-check']);
  assert.deepEqual(doubtsOf(rec({ wikidata: { trTitle: null, trLabel: 'Aday' } })).map((d) => d.key), ['no-trwiki']);
});

test('name check ignores qualifiers and diacritics, and never fires for existing answers', () => {
  assert.equal(doubtsOf(rec({ text: 'Ziyâ Paşa', wikidata: { trTitle: 'Ziyâ Paşa', trLabel: 'Ziya Paşa' } })).length, 0);
  assert.equal(doubtsOf(rec({ text: 'Magnesia', wikidata: { trTitle: 'Magnesia (Aydın)', trLabel: 'Magnesia (Aydın)' } })).length, 0);
  const existing = rec({ origin: 'existing', existing: { rank: 3 }, text: 'Truva', wikidata: { trTitle: 'Troya', trLabel: 'Troya' } });
  assert.equal(doubtsOf(existing).length, 0);
});

test('Turkish signals outweigh international fame in the review priority', () => {
  const famousAbroad = rec({ signals: { sitelinks: 100 } });
  const knownInTurkish = rec({ signals: { sitelinks: 3 } });
  const a = scoreRecord(spec, famousAbroad, { length: 0, categories: [] }, {}, [], ctx);
  const b = scoreRecord(spec, knownInTurkish, { length: 50000, categories: [{ category: 'Kategori:X', depth: 0 }] }, {}, [], ctx);
  assert.ok(b.priority > a.priority, `${b.priority} > ${a.priority}`);
});

test('hard doubts lower relevance; soft doubts (name check, no article) do not', () => {
  const plain = scoreRecord(spec, rec(), {}, {}, [], ctx);
  const soft = scoreRecord(spec, rec({ text: 'Ad', wikidata: { trTitle: 'Ad', trLabel: 'Başka Ad' } }), {}, {}, [], ctx);
  const hard = scoreRecord(spec, rec({ validity: { flags: [{ key: 'prehistoric', detail: 'x' }] } }), {}, {}, [], ctx);
  assert.equal(soft.relevance, plain.relevance);
  assert.ok(hard.relevance < plain.relevance);
});

test('shortlist sections: existing issues first, uncertain kept visible, limits respected, nothing accepted', () => {
  const row = (r, priority, turkish = 0.5) => ({ r, score: { doubts: doubtsOf(r), priority, turkish } });
  const rows = [
    row(rec({ origin: 'existing', existing: { rank: 2 }, validity: { band: 'low' } }), 0.1),
    row(rec({ origin: 'existing', existing: { rank: 1 } }), 0.9), // no doubt: not listed
    row(rec({ status: 'auto-rejected', validity: { band: 'reject', hardFails: [{ key: 'human', detail: 'x' }] } }), 0.99),
    row(rec({ validity: { flags: [{ key: 'prehistoric', detail: 'x' }] } }), 0.2, 0.9),
    row(rec({ validity: { band: 'low' } }), 0.2, 0.95),
    ...Array.from({ length: 10 }, (_, i) => row(rec({ text: `S${i}` }), 0.5 + i / 100)),
  ];
  const list = buildShortlist(rows, { total: 8, uncertainQuota: 2 });
  assert.equal(list.length, 8);
  assert.deepEqual(list.map((x) => x.section), ['existing-issue', 'strong', 'strong', 'strong', 'strong', 'strong', 'uncertain', 'uncertain']);
  assert.equal(list[1].r.text, 'S9', 'strong rows by priority');
  assert.equal(list[6].r.validity.band, 'high', 'flagged edge case before weak evidence');
  assert.ok(!list.some((x) => x.r.status === 'auto-rejected'));
  assert.ok(list.every((x) => x.r.status !== 'accepted' || x.r.review));
  assert.equal(LIMITS.total, 100);
});

test('uncertain rows fill the room when strong candidates run short', () => {
  const rows = Array.from({ length: 6 }, (_, i) => ({ r: rec({ validity: { band: 'low' } }), score: { doubts: [{ key: 'weak-evidence' }], priority: i, turkish: i } }));
  const list = buildShortlist(rows, { total: 5, uncertainQuota: 2 });
  assert.equal(list.length, 5);
  assert.ok(list.every((x) => x.section === 'uncertain'));
});

test('mentions: whole names only, folded; partial words do not count', () => {
  const bank = { questions: [
    { id: 'edb-romanci', answers: [{ text: 'Latife Tekin' }] },
    { id: 'edb-divan', answers: [{ text: 'Nef’i', aliases: ['Nefi'] }] },
    { id: 'yer-cami', answers: [{ text: 'Rüstem Paşa Camii' }] },
    { id: 'self', answers: [{ text: 'Tekin' }] },
  ] };
  const idx = mentionIndex(bank, 'self');
  assert.deepEqual(mentionsOf(idx, ['Tekin']), []);
  assert.deepEqual(mentionsOf(idx, ['Rüstem Paşa']), []);
  assert.deepEqual(mentionsOf(idx, ["Nef'î"]), [{ questionId: 'edb-divan', text: 'Nef’i' }]);
  assert.deepEqual(mentionsOf(idx, ['LATİFE TEKİN', null, '']), [{ questionId: 'edb-romanci', text: 'Latife Tekin' }]);
});
