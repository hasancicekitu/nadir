// Unit tests: ids, names, rules, validation, duplicates, decisions, review rows, query building.
import test from 'node:test';
import assert from 'node:assert/strict';
import { edId, isEd, isWd, qidOf, slugify, wdId } from '../core/ids.mjs';
import { isLatinName, spellings } from '../core/names.mjs';
import { evaluateRules, checkRule } from '../core/rules.mjs';
import { evidenceFor, validate } from '../core/validate.mjs';
import { homonymsElsewhere, nearNames, possibleDuplicates, resolveNames, sharedEntities, gameIndex } from '../core/dedupe.mjs';
import { applyDecision, fingerprint, latestByEntity, makeDecision } from '../core/decisions.mjs';
import { decisionsFromRows, buildQueue, queueRow } from '../core/review.mjs';
import { mergeEntity, markMissing, typeFor } from '../core/entity.mjs';
import { checkQuestion } from '../core/config.mjs';
import { discoveryQuery, pathExpr } from '../sources/wikidata.mjs';
import { categoryQuery } from '../sources/wikipedia.mjs';

const TODAY = '2026-12-19';

test('ids: wikidata and editorial ids are stable and Turkish-aware', () => {
  assert.equal(wdId('Q42'), 'wd:Q42');
  assert.equal(qidOf('wd:Q42'), 'Q42');
  assert.equal(qidOf('ed:food/x'), null);
  assert.equal(slugify('Kayıp Balık Nemo'), 'kayip-balik-nemo');
  assert.equal(edId('food', 'Çiğ Köfte'), 'ed:food/cig-kofte');
  assert.ok(isEd(edId('work', 'Loving Dory')) && isWd('wd:Q1') && !isWd('Q1'));
  assert.throws(() => edId('work', '!!!'));
});

test('names: Turkish display first, international aliases, game-equivalent spellings dropped', () => {
  const film = { labels: { tr: 'Oyuncak Hikayesi', en: 'Toy Story' }, titles: { trwiki: 'Oyuncak Hikâyesi (film)', enwiki: 'Toy Story' }, aliases: { tr: [], en: ['Toy Story 1'] } };
  const s = spellings(film, { aliases: ['tr', 'en', 'enwiki', 'en-aliases'], singleTokenAliases: 'allow' });
  assert.equal(s.display, 'Oyuncak Hikâyesi');
  assert.equal(s.displayFrom, 'trwiki');
  // "Oyuncak Hikayesi" folds to the display's key: not an extra alias
  assert.deepEqual(s.aliases.map((a) => a.text), ['Toy Story', 'Toy Story 1']);
});

test('names: articles, ampersands, subtitles, non-Latin and single tokens', () => {
  const band = { labels: { tr: null, en: 'The Beatles' }, titles: {}, aliases: { tr: [], en: ['ビートルズ', 'Fab Four', 'Beatles'] } };
  const s = spellings(band, { display: ['tr', 'en'], aliases: ['en-aliases'], dropLeadingArticle: true, singleTokenAliases: 'drop' });
  assert.equal(s.display, 'The Beatles');
  assert.deepEqual(s.aliases.map((a) => a.text), ['Beatles', 'Fab Four']);
  assert.ok(s.dropped.some((d) => d.reason === 'non-latin'));
  const duo = spellings({ labels: { en: 'Simon & Garfunkel' }, titles: {}, aliases: {} }, { display: ['en'], aliases: [], ampersandVariants: true });
  assert.deepEqual(duo.aliases.map((a) => a.text), ['Simon ve Garfunkel', 'Simon and Garfunkel']);
  const sub = spellings({ labels: { tr: 'Elemental: Doğanın Güçleri' }, titles: {}, aliases: {} }, { display: ['tr'], aliases: [], subtitleVariant: true, singleTokenAliases: 'allow' });
  assert.deepEqual(sub.aliases.map((a) => a.text), ['Elemental']);
  const p = spellings({ labels: { tr: 'Lefter Küçükandonyadis' }, titles: {}, aliases: { tr: ['Lefter'] } }, { display: ['tr'], aliases: ['tr-aliases'], singleTokenAliases: 'drop' });
  assert.deepEqual(p.aliases, []);
  assert.ok(isLatinName('Beyoncé') && isLatinName('Şanışer') && !isLatinName('BTS 방탄소년단') && !isLatinName('123'));
  assert.equal(spellings({ labels: { tr: 'Пётр' }, titles: {}, aliases: {} }, { display: ['tr'] }).display, null);
});

test('rules: outcomes, effects and conditions', () => {
  const rules = [
    { id: 'human', rule: 'isa', any: ['human'], onFail: 'reject', onMissing: 'review' },
    { id: 'male', rule: 'equals', path: 'facts.sex', value: 'M', onFail: 'reject', onMissing: 'review' },
    { id: 'caps', rule: 'min', path: 'source.wd.caps', min: 1, onFail: 'reject', onMissing: 'ignore' },
    { id: 'old', rule: 'max', path: 'facts.born', max: 1885, onFail: 'note' },
    { id: 'released', rule: 'before', path: 'facts.released', date: 'today', onFail: 'reject' },
    { id: 'sings', rule: 'isa', path: 'occ', any: ['singer'], when: { path: 'kinds', includes: 'human' }, onFail: 'review' },
  ];
  rules.forEach(checkRule);
  const r = evaluateRules(rules, { kinds: ['human'], facts: { sex: 'M', born: 1990, released: '2027-01-01' }, source: {}, occ: ['actor'] }, { today: TODAY });
  const by = Object.fromEntries(r.map((x) => [x.id, x]));
  assert.equal(by.human.outcome, 'pass');
  assert.equal(by.male.outcome, 'pass');
  assert.deepEqual([by.caps.outcome, by.caps.effect], ['missing', null]);
  assert.deepEqual([by.old.outcome, by.old.effect], ['fail', 'note']);
  assert.deepEqual([by.released.outcome, by.released.effect], ['fail', 'reject']);
  assert.deepEqual([by.sings.outcome, by.sings.effect], ['fail', 'review']);
  const group = evaluateRules([rules[5]], { kinds: ['group'], occ: null }, { today: TODAY });
  assert.equal(group[0].outcome, 'skipped');
  const gap = evaluateRules([rules[1]], { facts: { sex: null } }, { today: TODAY });
  assert.deepEqual([gap[0].outcome, gap[0].effect], ['missing', 'review']);
  assert.throws(() => checkRule({ id: 'x', rule: 'regex', path: 'a' }));
  assert.throws(() => checkRule({ id: 'x', rule: 'min', path: 'a', onFail: 'delete' }));
});

test('validation: weights, conditional weights, support, statuses; missing data is not evidence', () => {
  const config = {
    sources: [
      { id: 'wd', weight: 0.35, weightWhen: [{ path: 'caps', min: 1, weight: 0.6 }] },
      { id: 'cat', weight: 0.45 },
    ],
    support: [{ path: 'titles.trwiki', weight: 0.05 }],
  };
  const both = evidenceFor(config, { sources: { wd: { facts: { caps: 12 } }, cat: { facts: {} } } }, { titles: { trwiki: 'X' } });
  assert.deepEqual(both.map((e) => e.weight), [0.6, 0.45, 0.05]);
  assert.equal(validate({ evidence: both, ruleResults: [] }).status, 'validated');
  const one = evidenceFor(config, { sources: { wd: { facts: { caps: null } } } }, { titles: {} });
  const v = validate({ evidence: one, ruleResults: [] });
  assert.deepEqual([v.status, v.confidence, v.level], ['uncertain', 0.35, 'low']);
  const flagged = validate({ evidence: both, ruleResults: [], flags: [{ key: 'same-name', level: 'review' }] });
  assert.equal(flagged.status, 'uncertain');
  const rejected = validate({ evidence: both, ruleResults: [{ id: 'male', effect: 'reject', detail: 'F' }] });
  assert.equal(rejected.status, 'rejected');
  assert.equal(validate({ evidence: both, ruleResults: [], maxStatus: 'uncertain' }).status, 'uncertain');
  assert.equal(validate({ evidence: both, ruleResults: [], flags: [{ key: 'homonym-elsewhere', level: 'note' }] }).status, 'validated');
});

const rec = (entityId, display, extra = {}) => ({
  entityId, key: entityId, display, aliases: [], flags: [], origin: 'discovered',
  validity: { status: 'validated', confidence: 0.9, hardFails: [], review: [] }, visibility: { sitelinks: 10 }, evidence: [], rules: [], ...extra,
});

test('duplicates: existing answers win spelling clashes; aliases owned elsewhere are dropped', () => {
  const existing = rec('wd:Q1', 'Arda Turan', { origin: 'existing', bank: { index: 0, text: 'Arda Turan' } });
  const twin = rec('wd:Q2', 'Arda Turan', { visibility: { sitelinks: 99 } });
  const other = rec('wd:Q3', 'Hakan Şükür', { aliases: [{ text: 'Arda Turan' }, { text: 'Kral Hakan' }] });
  const weakTwin = rec('wd:Q4', 'Hakan Şükür', { validity: { status: 'uncertain', confidence: 0.5, hardFails: [], review: [] } });
  const { conflicts, droppedAliases } = resolveNames({}, [twin, other, existing, weakTwin]);
  assert.deepEqual(conflicts.map((c) => [c.entityId, c.type]), [['wd:Q2', 'same-name-as-existing'], ['wd:Q4', 'same-name']]);
  assert.deepEqual(other.aliases.map((a) => a.text), ['Kral Hakan']);
  assert.equal(droppedAliases[0].alias, 'Arda Turan');
  assert.ok(twin.flags.some((f) => f.key === 'same-name-as-existing' && f.level === 'review'));
});

test('duplicates: near names, possible duplicate entities, homonyms elsewhere, shared entities', () => {
  const a = rec('wd:Q10', 'Müjdat Yetkiner'), b = rec('wd:Q11', 'Müzdat Yetkiner', { visibility: { sitelinks: 2 } }), c = rec('wd:Q12', 'Toy Story'), d = rec('wd:Q13', 'Toy Story 2');
  const near = nearNames({}, [a, b, c, d]);
  assert.equal(near.length, 2);
  const entities = new Map([
    ['wd:Q10', { facts: { born: { value: 1938 } } }], ['wd:Q11', { facts: { born: { value: 1938 } } }],
    ['wd:Q12', { facts: { released: { value: '1995-11-22' } } }], ['wd:Q13', { facts: { released: { value: '1999-11-24' } } }],
  ]);
  const dup = possibleDuplicates(near, entities, [a, b, c, d]);
  assert.deepEqual(dup.map((x) => [x.keep, x.review]), [['wd:Q10', 'wd:Q11']]);
  assert.ok(b.flags.some((f) => f.key === 'possible-duplicate'));
  const bank = { questions: [{ id: 'spor-hoca', answers: [{ text: 'Toy Story', aliases: [] }] }], gazetteer: [{ text: 'Bolu', desc: 'il' }] };
  const h = homonymsElsewhere(gameIndex(bank, 'x'), [c, rec('wd:Q14', 'Bolu')]);
  assert.equal(h.length, 2);
  assert.equal(c.flags.find((f) => f.key === 'homonym-elsewhere').level, 'note');
  const e1 = rec('wd:Q20', 'A', { origin: 'existing', bank: { text: 'A' } }), e2 = rec('wd:Q20', 'B', { origin: 'existing', bank: { text: 'B' } });
  assert.equal(sharedEntities([e1, e2]).length, 1);
});

test('decisions: validated, latest wins, overrides apply, stale basis is flagged', () => {
  assert.throws(() => makeDecision({ questionId: 'q', entityId: 'wd:Q1', action: 'delete', by: 'x', at: TODAY }));
  assert.throws(() => makeDecision({ questionId: 'q', entityId: 'wd:Q1', action: 'approve', at: TODAY }));
  const r = rec('wd:Q1', 'Ratatuy', { aliases: [{ text: 'Ratatouille' }], sources: { a: {} } });
  r.basis = fingerprint(r);
  const d1 = makeDecision({ questionId: 'q', entityId: 'wd:Q1', action: 'reject', by: 'editör', at: '2026-12-18', basis: r.basis });
  const d2 = makeDecision({ questionId: 'q', entityId: 'wd:Q1', action: 'approve', display: 'Ratatuy', addAliases: ['Ratatui'], by: 'editör', at: TODAY, basis: r.basis });
  const latest = latestByEntity([d1, d2]);
  applyDecision(r, latest.get('wd:Q1'));
  assert.equal(r.reviewState, 'approved');
  assert.deepEqual(r.aliases.map((a) => a.text), ['Ratatouille', 'Ratatui']);
  assert.ok(!r.flags.some((f) => f.key === 'decision-stale'));
  const changed = rec('wd:Q1', 'Ratatuy', { aliases: [{ text: 'Ratatouille' }], sources: { a: {}, b: {} } });
  changed.basis = fingerprint(changed);
  applyDecision(changed, d2);
  assert.ok(changed.flags.some((f) => f.key === 'decision-stale' && f.level === 'review'));
  assert.equal(changed.reviewState, 'approved'); // still applied, only flagged
});

test('review sheet rows become decisions; repeats and unknown words are skipped', () => {
  const existing = [makeDecision({ questionId: 'q', entityId: 'wd:Q2', action: 'reject', by: 'a', at: '2026-12-18' })];
  const rows = [
    { entityId: 'wd:Q1', decision: 'Onay', note: 'tamam', reviewer: 'b' },
    { entityId: 'wd:Q2', decision: 'ret', reviewer: 'a' },
    { entityId: 'wd:Q3', decision: 'belki' },
    { entityId: 'wd:Q4', decision: '' },
    { entityId: 'wd:Q5', decision: 'reject', reason: 'pilot sheet column' },
  ];
  const { decisions, skipped } = decisionsFromRows(rows, { questionId: 'q', existing, today: TODAY, defaultReviewer: 'editör' });
  assert.deepEqual(decisions.map((d) => [d.entityId, d.action, d.by]), [['wd:Q1', 'approve', 'b'], ['wd:Q5', 'reject', 'editör']]);
  assert.equal(decisions[1].note, 'pilot sheet column');
  assert.deepEqual(skipped.map((s) => s.entityId), ['wd:Q3']);
});

test('review queue: existing problems first, then conflicts, then by visibility; nulls last', () => {
  const u = (id, sl, extra = {}) => rec(id, id, { validity: { status: 'uncertain', confidence: 0.5, hardFails: [], review: [] }, visibility: { sitelinks: sl }, ...extra });
  const q = buildQueue([
    u('wd:Q1', null), u('wd:Q2', 40), rec('wd:Q3', 'ok'),
    u('wd:Q4', 5, { flags: [{ key: 'same-name', level: 'review' }] }),
    rec('wd:Q5', 'old', { origin: 'existing', bank: { text: 'old' }, flags: [{ key: 'existing-not-in-sources', level: 'review' }] }),
  ]);
  assert.deepEqual(q.map((x) => x.record.entityId), ['wd:Q5', 'wd:Q4', 'wd:Q2', 'wd:Q1']);
  assert.equal(queueRow(q[0]).status, 'existing');
});

test('entities: merge keeps history and reports changes; missing and merged items are kept', () => {
  const base = { id: 'wd:Q1', type: 'person', labels: { tr: 'A' }, titles: {}, aliases: {}, kinds: ['human'], facts: { born: { value: 1990 } }, signals: { sitelinks: { value: 5 } }, provenance: { wikidata: {} } };
  const first = mergeEntity(null, base, { today: '2026-12-18', questionId: 'q1' }).record;
  const next = { ...base, labels: { tr: 'B' }, facts: { born: { value: 1991 } } };
  const { record, changes } = mergeEntity(first, next, { today: TODAY, questionId: 'q2' });
  assert.deepEqual(record.questions, ['q1', 'q2']);
  assert.equal(record.firstSeen, '2026-12-18');
  assert.deepEqual(changes.map((c) => c.field), ['labels', 'facts.born']);
  assert.equal(markMissing(record, { today: TODAY, mergedInto: 'wd:Q2' }).status, 'merged');
  assert.equal(typeFor({ types: [{ kind: 'group', type: 'group' }], defaultType: 'other' }, ['group']), 'group');
});

test('config: questions are validated before any request', () => {
  const ok = { id: 'x', prompt: 'p', profile: 'film', category: 'sinema', origin: 'intl', setType: 'closed', sources: [{ id: 's', adapter: 'wikidata', weight: 0.5 }] };
  assert.equal(checkQuestion(ok), ok);
  assert.throws(() => checkQuestion({ ...ok, origin: 'us' }), /origin/);
  assert.throws(() => checkQuestion({ ...ok, sources: [{ id: 's', adapter: 'imdb', weight: 0.5 }] }), /unknown adapter/);
  assert.throws(() => checkQuestion({ ...ok, names: { colour: 'red' } }), /unknown policy key/);
});

test('wikidata adapter: declarative discovery queries; property paths are whitelisted', () => {
  const q = discoveryQuery({ id: 's', match: [{ p: 'P54', v: 'Q483856', qualifiers: { caps: { p: 'P1350', agg: 'max' } } }] });
  assert.match(q, /\?item p:P54 \?s0 \. \?s0 ps:P54 wd:Q483856/);
  assert.match(q, /OPTIONAL \{ \?s0 pq:P1350 \?q_caps \}/);
  assert.match(q, /MAX\(\?q_caps\) AS \?caps/);
  assert.match(q, /DeprecatedRank/);
  const g = discoveryQuery({ id: 'g', match: [{ p: 'P166', via: { p: 'P361|P31|P279', v: 'Q41254' }, capture: 'awards' }] });
  assert.match(g, /\?v0 \(wdt:P361\|wdt:P31\|wdt:P279\) wd:Q41254/);
  assert.match(g, /AS \?awards/);
  assert.throws(() => pathExpr('P31} . ?x ?y ?z {'));
  assert.throws(() => discoveryQuery({ id: 'bad', match: [{ p: 'P31', v: 'Q1"' }] }));
  assert.match(categoryQuery('en.wikipedia.org', 'Category:A "b"', 'page'), /Category:A \\"b\\"/);
});

test('wikidata adapter: reverse (inverse) matches, chains, current statements and item filters', () => {
  // Champions League winners: a season item records the winner
  const ucl = discoveryQuery({ id: 'u', match: [{ reverse: 'P1346', from: [{ p: 'P3450', v: 'Q18756' }], capture: 'titles' }] });
  assert.match(ucl, /\?x0 p:P1346 \?s0 \. \?s0 ps:P1346 \?item/);
  assert.match(ucl, /\?x0 p:P3450 \?s0_0 \. \?s0_0 ps:P3450 wd:Q18756/);
  assert.match(ucl, /GROUP_CONCAT\(DISTINCT STRAFTER\(STR\(\?x0\), "entity\/"\); separator=" "\) AS \?titles/);
  // two-step chain: country <-P17- team <-P1923- tournament
  const wc = discoveryQuery({ id: 'w', match: [{ reverse: 'P17', from: [{ reverse: 'P1923', from: [{ p: 'P3450', v: 'Q19317' }] }] }] });
  assert.match(wc, /\?x0 p:P17 \?s0 \. \?s0 ps:P17 \?item/);
  assert.match(wc, /\?x0_0 p:P1923 \?s0_0 \. \?s0_0 ps:P1923 \?x0 /);
  assert.match(wc, /\?x0_0 p:P3450 \?s0_0_0 \. \?s0_0_0 ps:P3450 wd:Q19317/);
  // current capitals only; not dissolved; not a kind of pasta; a quantity threshold; a forward path
  const cap = discoveryQuery({ id: 'c', match: [{ reverse: 'P36', current: true, from: [{ p: 'P30', v: 'Q46' }] }, { p: 'P31|P279', via: { p: 'P279*', v: 'Q515' } }],
    notMatch: [{ p: 'P576' }, { p: 'P279*', v: 'Q178' }], minQuantity: { p: 'P1174', min: 1000000 } });
  assert.match(cap, /FILTER NOT EXISTS \{ \?s0 pq:P582 \[\] \}/);
  assert.match(cap, /FILTER NOT EXISTS \{ \?item \(wdt:P576\) \[\] \. \}/);
  assert.match(cap, /FILTER NOT EXISTS \{ \?item \(wdt:P279\*\) wd:Q178 \. \}/);
  assert.match(cap, /\?item wdt:P1174 \?mq FILTER\(\?mq >= 1000000\)/);
  assert.match(cap, /\?item \(wdt:P31\|wdt:P279\) \?v1 \./);
  assert.throws(() => discoveryQuery({ id: 'r', match: [{ reverse: 'P1346' }] }), /needs from/);
  assert.throws(() => discoveryQuery({ id: 'r', match: [{ reverse: 'P1346', p: 'P31', from: [{ p: 'P31', v: 'Q5' }] }] }), /takes from/);
  assert.throws(() => discoveryQuery({ id: 'r', match: [{ p: 'P31|P279', v: 'Q5', qualifiers: { a: { p: 'P580' } } }] }), /single property/);
  assert.throws(() => discoveryQuery({ id: 'r', match: [{ p: 'P31', v: 'Q5' }], notMatch: [{ p: 'P31} ?x', v: 'Q1' }] }));
  // the forward query shape is unchanged (existing configs keep their cached queries)
  assert.equal(discoveryQuery({ id: 's', match: [{ p: 'P31', v: 'Q5' }] }),
    'SELECT ?item WHERE {\n  ?item p:P31 ?s0 . ?s0 ps:P31 wd:Q5 . ?s0 wikibase:rank ?r0 FILTER(?r0 != wikibase:DeprecatedRank)\n} GROUP BY ?item');
});

test('wikidata adapter: captures and qualifiers inside reverse chains become observation facts', async () => {
  const { discover } = await import('../sources/wikidata.mjs');
  const client = { post: async () => ({ status: 200, text: JSON.stringify({ head: { vars: ['item', 'titles'] }, results: { bindings: [
    { item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q8682' }, titles: { type: 'literal', value: 'Q3 Q1 Q2' } }] } }) }),
    get: async () => ({ status: 200, text: '{}' }) };
  const obs = await discover(client, { id: 'u', match: [{ reverse: 'P1346', from: [{ p: 'P3450', v: 'Q18756' }], capture: 'titles' }] }, { today: '2026-12-20' });
  assert.equal(obs[0].qid, 'Q8682');
  assert.deepEqual(obs[0].facts.titles, ['Q1', 'Q2', 'Q3']);
});
