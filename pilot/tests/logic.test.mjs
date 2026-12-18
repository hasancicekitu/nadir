// Linking, validity bands, signals, name conflicts, sheets and the matcher dry run.
// Synthetic data only; the real bank is read (never written) for the spec checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { linkExisting, proposeNames, stripQualifier } from '../tools/lib/link.mjs';
import { assessValidity, band } from '../tools/lib/confidence.mjs';
import { composite, ranks, spearman } from '../tools/lib/signals.mjs';
import { resolveNameConflicts } from '../tools/lib/conflicts.mjs';
import { parseCsv, toCsv, mergeWrite, stableShuffle } from '../tools/lib/sheets.mjs';
import { dryRun } from '../tools/lib/collisions.mjs';
import { loadBank } from '../../tools/check-bank.mjs';
import antik from '../specs/yer-antik.mjs';
import futbolcu from '../specs/spor-futbolcu.mjs';
import osmanli from '../specs/tarih-osmanli-kisi.mjs';

const pool = (entries) => new Map(entries.map((e) => [e.qid, { aliases: [], sitelinks: 0, ...e }]));

test('linking: exact title, Turkish alias, near spelling and manual link', () => {
  const q = { suffixes: ['antik kenti'], answers: [
    { text: 'Efes', aliases: ['Ephesus'] }, { text: 'Sokullu Mehmed Paşa', aliases: [] }, { text: 'Truva', aliases: [] }, { text: 'Bilinmez', aliases: [] },
  ] };
  const p = pool([
    { qid: 'Q1', trTitle: 'Efes Antik Kenti', sitelinks: 99 },
    { qid: 'Q2', trTitle: 'Sokullu Mehmet Paşa', sitelinks: 40 },
    { qid: 'Q3', trTitle: 'Troya', aliases: ['Truva'], sitelinks: 75 },
  ]);
  const links = linkExisting(q, p, { manualLinks: { Bilinmez: 'Q9' } });
  assert.deepEqual(links.map((l) => [l.qid, l.via]), [['Q1', 'exact'], ['Q2', 'near'], ['Q3', 'exact'], ['Q9', 'manual']]);
});

test('linking prefers the stronger name, then more sitelinks; homonyms become alternatives', () => {
  const q = { answers: [{ text: 'Side', aliases: [] }] };
  const p = pool([{ qid: 'Q10', trLabel: 'Side', sitelinks: 4 }, { qid: 'Q11', trTitle: 'Side', sitelinks: 52 }, { qid: 'Q12', enLabel: 'Side', sitelinks: 90 }]);
  const [l] = linkExisting(q, p);
  assert.equal(l.qid, 'Q11');
  assert.deepEqual(l.alternatives, ['Q10', 'Q12']);
});

test('display names drop qualifiers and aliases the matcher already folds together', () => {
  assert.equal(stripQualifier('Side (antik kent)'), 'Side');
  const n = proposeNames({ suffixes: [] }, { trTitle: 'Apollonia (Antalya)', trLabel: 'Apollonia', aliases: ['APOLLONİA', 'Apollonia Sozopolis'], enLabel: 'Apollonia' });
  assert.equal(n.text, 'Apollonia');
  assert.deepEqual(n.aliases, ['Apollonia Sozopolis']);
});

test('bands: hard fail rejects, flags block batch approval, maxBand caps a spec', () => {
  assert.equal(band(0.9), 'high');
  assert.equal(band(0.9, { flags: [{}] }), 'medium');
  assert.equal(band(0.6), 'medium');
  assert.equal(band(0.4), 'low');
  assert.equal(band(1, { hardFails: [{}] }), 'reject');
  const spec = { assess: () => ({ evidence: [{ key: 'x', weight: 0.9 }] }) };
  assert.equal(assessValidity(spec, {}).band, 'high');
  const capped = assessValidity({ ...spec, maxBand: 'medium' }, {});
  assert.equal(capped.band, 'medium');
  assert.equal(capped.capped, true);
});

test('spec rules: zero caps, padişah, other citizenship, country mismatch', () => {
  const base = { sources: {}, isHuman: true, trTitle: 'X', trLabel: 'X', countries: [], classes: [] };
  const zero = assessValidity(futbolcu, { ...base, sources: { 'wd-senior-team': { caps: 0 } } });
  assert.equal(zero.band, 'reject');
  const capped = assessValidity(futbolcu, { ...base, sources: { 'wd-senior-team': { caps: 12 }, 'trwiki-category': {} } });
  assert.equal(capped.band, 'high');
  const catOnly = assessValidity(futbolcu, { ...base, sources: { 'trwiki-category': {} } });
  assert.equal(catOnly.band, 'medium');

  const sultan = assessValidity(osmanli, { ...base, sitelinks: 50, sources: { 'wd-ottoman-subject': {}, 'wd-sultan': {} } });
  assert.equal(sultan.band, 'reject');
  const levski = assessValidity(osmanli, { ...base, sitelinks: 50, countries: ['Q12560', 'Q219'], died: 1873, sources: { 'wd-ottoman-subject': {} } });
  assert.ok(levski.flags.some((f) => f.key === 'other-citizenship'));
  const plain = assessValidity(osmanli, { ...base, sitelinks: 50, countries: ['Q12560'], died: 1600, sources: { 'wd-ottoman-subject': {} } });
  assert.equal(plain.band, 'medium', 'Ottoman candidates never reach batch approval');

  const smyrna = assessValidity(antik, { ...base, isHuman: false, countries: ['Q11772'], sources: { 'trwiki-category': { depth: 0 } } });
  assert.ok(smyrna.flags.some((f) => f.key === 'country-mismatch'));
  assert.notEqual(smyrna.band, 'reject');
  const hama = assessValidity(antik, { ...base, isHuman: false, countries: ['Q858'], sources: { 'wd-arch-site': {} } });
  assert.equal(hama.band, 'reject');
});

test('spec prompts match the bank exactly (bank read-only)', async () => {
  const bank = await loadBank();
  for (const s of [antik, futbolcu, osmanli]) {
    assert.equal(bank.questions.find((q) => q.id === s.questionId)?.prompt, s.prompt, s.questionId);
  }
});

test('ranks share ties; Spearman is 1, -1 or null', () => {
  assert.deepEqual(ranks([10, 20, 20, 30]), [1, 2.5, 2.5, 4]);
  assert.equal(spearman([1, 2, 3, 4], [10, 20, 30, 40]), 1);
  assert.equal(spearman([1, 2, 3, 4], [40, 30, 20, 10]), -1);
  assert.equal(spearman([1, 2], [1, 2]), null);
});

test('composite falls back to sitelinks for the whole set when any page views are missing', () => {
  const mk = (sl, pv) => ({ signals: { sitelinks: sl, pageviews: pv === undefined ? null : { median: pv } } });
  const partial = composite([mk(100, 5000), mk(10)]);
  assert.ok(partial.every((c) => c.signalScore.partial));
  assert.deepEqual(partial.map((c) => c.signalScore.rank), [1, 2]);
  const full = composite([mk(10, 9000), mk(100, 10)]);
  assert.ok(full.every((c) => !c.signalScore.partial));
  assert.equal(full[0].signalScore.rank, 1, 'page views weigh more than sitelinks');
});

test('name conflicts: existing answers win, same names leave the proposal, clashing aliases are dropped', () => {
  const rec = (entityId, text, aliases, origin, extra = {}) => ({ entityId, text, aliases, origin, validity: { band: 'high', flags: [] }, signals: { sitelinks: extra.sl || 0 }, existing: origin === 'existing' ? { rank: extra.rank } : null });
  const q = { answers: [] };
  const recs = [
    rec('wd:Q2', 'Patara', [], 'discovered', { sl: 90 }),
    rec('wd:Q1', 'Patara', ['Patera'], 'existing', { rank: 3 }),
    rec('wd:Q3', 'Kara Mehmed Paşa', ['Patera', 'Kara Mehmed'], 'discovered', { sl: 10 }),
  ];
  const { kept, excluded, droppedAliases } = resolveNameConflicts(q, recs);
  assert.deepEqual(kept.map((r) => r.entityId), ['wd:Q1', 'wd:Q3']);
  assert.deepEqual(excluded.map((r) => r.entityId), ['wd:Q2']);
  assert.equal(excluded[0].validity.band, 'medium');
  assert.ok(excluded[0].validity.flags.some((f) => f.key === 'same-name'));
  assert.deepEqual(droppedAliases.map((d) => d.alias), ['Patera']);
  assert.deepEqual(recs[2].aliases, ['Kara Mehmed']);
});

test('dry run catches a spelling that reaches two answers', async () => {
  const bank = await loadBank();
  const clean = dryRun(bank, 'yer-antik', [{ text: 'Efes', aliases: [] }, { text: 'Truva', aliases: [] }]);
  assert.equal(clean.duplicates.length, 0);
  assert.equal(clean.selfFails.length, 0);
  const bad = dryRun(bank, 'yer-antik', [{ text: 'Efes', aliases: ['Troya'] }, { text: 'Truva', aliases: ['Troya'] }]);
  assert.equal(bad.duplicates.length, 1);
  assert.ok(bad.timingMs.indexQuestion >= 0);
});

test('CSV round trip keeps commas, quotes and newlines', () => {
  const rows = [{ a: 'x, y', b: 'say "hi"' }, { a: 'line\nbreak', b: '' }];
  assert.deepEqual(parseCsv(toCsv(['a', 'b'], rows)), rows);
});

test('re-running never overwrites what a reviewer typed', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'nadir-pilot-sheet-'));
  try {
    const file = path.join(dir, 'r.csv');
    const cols = ['entityId', 'text', 'decision', 'reason', 'note'];
    await writeFile(file, toCsv(cols, [{ entityId: 'wd:Q1', text: 'Eski', decision: 'reject', reason: 'yanlış' }, { entityId: 'wd:Q9', text: 'Gitti', decision: 'accept' }]));
    await mergeWrite(file, cols, [{ entityId: 'wd:Q1', text: 'Yeni', decision: '', reason: '' }, { entityId: 'wd:Q2', text: 'Aday', decision: '', reason: '' }], { key: 'entityId', humanColumns: ['decision', 'reason'] });
    const out = parseCsv(await readFile(file, 'utf8'));
    assert.deepEqual(out.map((r) => [r.entityId, r.text, r.decision, r.reason]), [['wd:Q1', 'Yeni', 'reject', 'yanlış'], ['wd:Q2', 'Aday', '', ''], ['wd:Q9', 'Gitti', 'accept', '']]);
    assert.match(out[2].note, /no longer produced/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('rating sheet order is shuffled but stable', () => {
  const xs = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));
  const one = stableShuffle(xs, (x) => x.id).map((x) => x.id);
  assert.deepEqual(stableShuffle(xs.slice().reverse(), (x) => x.id).map((x) => x.id), one);
});
