import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { TIERS } from '../src/config.js';
import { createMatcher } from '../src/core/match.js';
import { createGame } from '../src/core/engine.js';
import { EstimateProvider, PlayerStatsProvider } from '../src/data/popularity.js';
import {
  esc, pctHTML, gaugePos, attemptMessage, feedbackHTML, revealLists, diveLogPoints, shareText, fmtSeconds,
} from '../src/ui/format.js';

const bankQuestions = JSON.parse(readFileSync(new URL('../data/questions/iller.json', import.meta.url))).questions
  .map((q) => ({ ...q, category: 'iller' }));
const provinces = bankQuestions.find((q) => q.id === 'il-herhangi');

function playOne(q, input) {
  const matcher = createMatcher({ questions: [q] });
  const deck = { length: 1, next: (() => { let done = false; return () => (done ? null : ((done = true), q)); })() };
  const game = createGame({ mode: 'classic', deck, matcher, provider: new EstimateProvider() });
  game.start(0);
  if (input === null) return game.tick(30_000);
  return game.submit(input, 4_000).round;
}

/** Count percentages and their source chips in an HTML string. */
function pctAndChips(html) {
  const pcts = (html.match(/class="pct"/g) || []).length;
  const chips = (html.match(/class="est( players)?"/g) || []).length;
  return { pcts, chips };
}

test('pctHTML always carries the estimate chip', () => {
  assert.match(pctHTML(3.4), /%3,4<\/span><span class="est"[^>]*>tahmini<\/span>/);
  assert.match(pctHTML(12, 'players', 1240), /oyuncu verisi · n = 1\.240/);
  assert.doesNotMatch(pctHTML(12, 'players', 1240), /tahmini/);
});

test('feedback: every percentage has a source chip (correct, fuzzy and timeout rounds)', () => {
  for (const input of ['İstanbul', 'Eskisehr', 'Hakkari', null]) {
    const round = playOne(provinces, input);
    assert.ok(round, `round for ${input}`);
    const html = feedbackHTML(round, { provider: new EstimateProvider() });
    const { pcts, chips } = pctAndChips(html);
    assert.ok(pcts >= 6, 'reveal lists show percentages');
    assert.equal(chips, pcts, `${input}: ${pcts} percentages, ${chips} chips`);
    assert.doesNotMatch(html, /class="est players"|>oyuncu verisi/, 'estimates are never labelled as player data');
  }
});

test('feedback explains the tier: estimate → range → tier → points', () => {
  const round = playOne(provinces, 'Hakkari');
  const html = feedbackHTML(round, { provider: new EstimateProvider() });
  assert.equal(round.result, 'correct');
  assert.ok(html.includes(`→ ${round.tier.name}`));
  assert.ok(html.includes(`+${round.tier.points} puan`));
  assert.ok(html.includes(`${round.total} geçerli cevap arasında en nadir ${round.rarityRank}. cevap`));
});

test('feedback shows what a fuzzy match was accepted as', () => {
  const round = playOne(provinces, 'Eskisehr');
  assert.equal(round.via, 'fuzzy');
  const html = feedbackHTML(round, { provider: new EstimateProvider() });
  assert.ok(html.includes('“Eskisehr” → Eskişehir olarak kabul edildi.'));
});

test('feedback for a timeout shows lives in Endless and 0 points', () => {
  const round = playOne(provinces, null);
  assert.equal(round.result, 'timeout');
  const html = feedbackHTML(round, { provider: new EstimateProvider(), lives: 2, mode: 'endless' });
  assert.match(html, /Süre doldu/);
  assert.match(html, /0 puan <small>2 can kaldı<\/small>/);
});

test('player stats are labelled as such, and only above the sample threshold', () => {
  const stats = new Map([[provinces.id, { total: 500, counts: new Map([['İstanbul', 100]]) }]]);
  const p = new PlayerStatsProvider({ stats });
  const html = revealLists(provinces, p).common.map((r) => pctHTML(r.pct, r.source, r.sampleSize)).join('');
  assert.match(html, /oyuncu verisi · n = 500/);
  const few = new PlayerStatsProvider({ stats: new Map([[provinces.id, { total: 50, counts: new Map() }]]) });
  assert.equal(few.get(provinces, 0).source, 'estimate');
});

test('esc neutralises markup in answers and inputs', () => {
  assert.equal(esc('<img src=x onerror=1>"\''), '&lt;img src=x onerror=1&gt;&quot;&#39;');
  const round = playOne(provinces, 'Eskisehr');
  const evil = { ...round, input: '<b>x</b>' };
  assert.ok(!feedbackHTML(evil, { provider: new EstimateProvider() }).includes('<b>x</b>'));
});

test('attempt messages', () => {
  const closed = { setType: 'closed' };
  const curated = { setType: 'curated' };
  assert.equal(attemptMessage({ kind: 'miss' }, closed).text, 'Bu listede yok.');
  assert.equal(attemptMessage({ kind: 'miss' }, curated).text, 'Listemizde yok.');
  assert.equal(attemptMessage({ kind: 'known-wrong', entity: 'Kartepe', desc: 'Kocaeli’nin ilçesi' }, closed).text,
    'Kartepe — Kocaeli’nin ilçesi. Bu sorunun cevabı değil.');
  // An answer of another question in an open list: the same neutral words as a miss, no entity.
  assert.deepEqual(attemptMessage({ kind: 'known-elsewhere', entity: 'Şenol Güneş', questions: ['spor-hoca'] }, curated),
    { text: 'Listemizde yok.', tone: 'bad' });
  // Closed lists still get known-wrong from the matcher; its wording is unchanged.
  assert.equal(attemptMessage({ kind: 'known-wrong', entity: 'Galatasaray', desc: null }, closed).text, 'Galatasaray bu sorunun cevabı değil.');
  assert.equal(attemptMessage({ kind: 'hint', hint: 'Numarasını da yaz.' }, closed).tone, 'hint');
  assert.equal(attemptMessage({ kind: 'repeat' }, closed).text, 'Bunu zaten denedin.');
  assert.equal(attemptMessage({ kind: 'ignored' }, closed).text, '');
});

test('gauge position: zone edges and monotonic', () => {
  assert.equal(gaugePos(0), 0);
  assert.equal(gaugePos(11000), 1);
  for (const t of TIERS) {
    const mid = (t.depthFrom + t.depthTo) / 2;
    const p = gaugePos(mid);
    assert.ok(p > (t.id - 1) / 6 && p < t.id / 6, `${t.name} mid-depth inside its zone`);
  }
  let prev = -1;
  for (let m = 0; m <= 11000; m += 50) { const p = gaugePos(m); assert.ok(p >= prev); prev = p; }
});

test('dive log points: x spread, timeouts at the surface', () => {
  const rounds = [
    { result: 'correct', depth: 15, tier: TIERS[0] },
    { result: 'timeout', depth: 0, tier: null },
    { result: 'correct', depth: 9000, tier: TIERS[5] },
  ];
  const pad = { l: 10, r: 10, t: 10, b: 10 };
  const pts = diveLogPoints(rounds, 220, 120, pad);
  assert.deepEqual(pts.map((p) => p.x), [10, 110, 210]);
  assert.equal(pts[1].y, 10);
  assert.ok(pts[1].timeout);
  assert.ok(pts[2].y > pts[0].y);
  assert.equal(diveLogPoints([rounds[0]], 220, 120, pad)[0].x, 110);
});

test('share text: tier row, score and rank, no percentages', () => {
  const txt = shareText({
    mode: 'classic', score: 135, rank: { title: 'Dalgıç' },
    rounds: [{ tier: TIERS[5] }, { tier: null }, { tier: TIERS[1] }],
    deepest: { answer: { text: 'Hakkari' }, tier: TIERS[5] },
  });
  assert.equal(txt, 'Nadir — Klasik\n🌟⬛🐠\n135 puan · Dalgıç\nEn derin cevabım: Hakkari (Hadal)');
  assert.doesNotMatch(txt, /%/);
});

test('fmtSeconds', () => {
  assert.equal(fmtSeconds(4300), '4,3 sn');
  assert.equal(fmtSeconds(25000), '25 sn');
});
