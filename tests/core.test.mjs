import test from 'node:test';
import assert from 'node:assert/strict';
import { tierFor, depthFor, rankFor, tierRangeLabel } from '../src/core/scoring.js';
import { createDeck } from '../src/core/selector.js';
import { createGame } from '../src/core/engine.js';
import { createMatcher } from '../src/core/match.js';
import { mulberry32 } from '../src/core/rng.js';
import { EstimateProvider, PlayerStatsProvider } from '../src/data/popularity.js';
import { createEventLog } from '../src/data/eventLog.js';
import { TIERS, CONFIG } from '../src/config.js';

test('tier boundaries', () => {
  const name = (p) => tierFor(p).name;
  assert.equal(name(45), 'Yüzey');
  assert.equal(name(20), 'Yüzey');
  assert.equal(name(19.99), 'Resif');
  assert.equal(name(10), 'Resif');
  assert.equal(name(9.99), 'Alacakaranlık');
  assert.equal(name(5), 'Alacakaranlık');
  assert.equal(name(4.99), 'Gece Yarısı');
  assert.equal(name(2), 'Gece Yarısı');
  assert.equal(name(1.99), 'Abis');
  assert.equal(name(0.5), 'Abis');
  assert.equal(name(0.49), 'Hadal');
  assert.equal(name(0.01), 'Hadal');
  assert.equal(TIERS.length, 6);
  assert.deepEqual(TIERS.map((t) => t.points), [10, 20, 35, 55, 80, 100]);
});

test('depth grows as popularity falls and stays inside the tier band', () => {
  let last = -1;
  for (const p of [60, 30, 20, 15, 10, 7, 5, 3, 2, 1, 0.5, 0.3, 0.1, 0.05]) {
    const d = depthFor(p);
    assert.ok(d >= last, `depth for ${p} (${d}) should be >= ${last}`);
    const t = tierFor(p);
    assert.ok(d >= t.depthFrom && d <= t.depthTo);
    last = d;
  }
});

test('range labels and ranks', () => {
  assert.equal(tierRangeLabel(TIERS[3]), '%2–5');
  assert.equal(tierRangeLabel(TIERS[0]), '%20 ve üstü');
  assert.equal(tierRangeLabel(TIERS[5]), '%0,5 altı');
  assert.equal(rankFor(0).title, 'Yüzey Yüzücüsü');
  assert.equal(rankFor(85).title, 'Hadal Efsanesi');
});

// ---- synthetic bank for selector/engine --------------------------------------
const CATS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
const PATTERNS = ['p1', 'p2', 'p3', null];
const bank = [];
for (const c of CATS) {
  for (let i = 0; i < 11; i++) {
    bank.push({
      id: `${c}${i}`, category: c, pattern: PATTERNS[i % 4] ? `${c}-${PATTERNS[i % 4]}` : null, prompt: `${c}${i}`,
      answers: [
        { text: 'Yaygın', aliases: [], pop: 40 },
        { text: 'Orta', aliases: [], pop: 12 },
        { text: 'Nadirce', aliases: [], pop: 3 },
        { text: 'Efsanevi', aliases: [], pop: 0.2 },
      ],
    });
  }
}

test('classic: 7 distinct categories in 1000 seeded games', () => {
  for (let s = 1; s <= 1000; s++) {
    const deck = createDeck({ questions: bank, mode: 'classic', rand: mulberry32(s) });
    const qs = [];
    let q;
    while ((q = deck.next())) qs.push(q);
    assert.equal(qs.length, 7);
    assert.equal(new Set(qs.map((x) => x.category)).size, 7);
    assert.equal(new Set(qs.map((x) => x.id)).size, 7);
  }
});

test('classic: no repeats across games in one session while unseen questions remain', () => {
  const seen = new Set();
  const all = [];
  for (let g = 0; g < 10; g++) {
    const deck = createDeck({ questions: bank, mode: 'classic', rand: mulberry32(g + 7), seen });
    let q;
    while ((q = deck.next())) all.push(q.id);
  }
  // 70 questions over 10 categories of 11: no repeats at all.
  assert.equal(new Set(all).size, all.length);
});

test('endless: whole bank before any repeat, balanced, cooldowns respected', () => {
  for (let s = 1; s <= 50; s++) {
    const deck = createDeck({ questions: bank, mode: 'endless', rand: mulberry32(s) });
    const qs = Array.from({ length: bank.length }, () => deck.next());
    assert.equal(new Set(qs.map((q) => q.id)).size, bank.length, 'no repeats before exhausting the bank');
    for (let i = 1; i < qs.length; i++) {
      assert.notEqual(qs[i].category, qs[i - 1].category, 'same category twice in a row');
    }
    // Balance: after every 10 draws each category has been played the same number of times ±1.
    for (let n = 10; n <= 100; n += 10) {
      const counts = CATS.map((c) => qs.slice(0, n).filter((q) => q.category === c).length);
      assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `imbalance after ${n}: ${counts}`);
    }
    // Pattern cooldown.
    for (let i = 0; i < qs.length - 20; i++) {
      const p = qs[i].pattern;
      if (!p) continue;
      for (let k = 1; k <= CONFIG.patternCooldown; k++) assert.notEqual(qs[i + k].pattern, p);
    }
    // After the bank is exhausted, play continues.
    assert.ok(deck.next());
  }
});

function newGame(mode, seed = 3) {
  const matcher = createMatcher({ questions: bank });
  const deck = createDeck({ questions: bank, mode, rand: mulberry32(seed) });
  return createGame({ mode, deck, matcher, provider: new EstimateProvider(), seed });
}

test('engine: classic flow, scoring and timeouts', () => {
  const g = newGame('classic');
  let t = 0;
  g.start(t);
  const plan = ['Yaygın', 'Orta', 'Nadirce', 'Efsanevi', null, 'yaygin', 'EFSANEVI'];
  const expected = [10, 20, 55, 100, 0, 10, 100];
  for (let i = 0; i < 7; i++) {
    assert.equal(g.state.phase, 'question');
    if (plan[i] === null) {
      assert.equal(g.tick(t + 24_999), null);
      const r = g.tick(t + 25_000);
      assert.equal(r.result, 'timeout');
    } else {
      assert.equal(g.submit('zzzzzz', t + 1000).kind, 'miss');
      assert.equal(g.submit('ZZZZZZ', t + 1500).kind, 'repeat');
      const res = g.submit(plan[i], t + 2000);
      assert.equal(res.kind, 'correct');
      assert.equal(res.round.points, expected[i]);
      assert.equal(res.round.attempts, 2);
    }
    assert.equal(g.state.phase, 'feedback');
    t += 30_000;
    g.next(t);
  }
  assert.equal(g.state.phase, 'over');
  const s = g.summary();
  assert.equal(s.score, expected.reduce((a, b) => a + b));
  assert.equal(s.correct, 6);
  assert.equal(s.timeouts, 1);
  assert.equal(s.deepest.answer.text, 'Efsanevi');
  assert.equal(s.rounds[0].rarityRank, 4);
  assert.equal(s.rounds[3].rarityRank, 1);
});

test('engine: submissions after time is up are refused and end the round', () => {
  const g = newGame('classic');
  g.start(0);
  const r = g.submit('Efsanevi', 25_001);
  assert.equal(r.kind, 'locked');
  assert.equal(g.state.rounds[0].result, 'timeout');
  assert.equal(g.state.score, 0);
});

test('engine: endless ends after 3 lost lives, correct answers keep lives', () => {
  const g = newGame('endless');
  let t = 0;
  g.start(t);
  let rounds = 0;
  for (;;) {
    if (rounds % 2 === 0) g.submit('Orta', t + 500);
    else g.tick(t + 25_000);
    rounds++;
    t += 30_000;
    if (!g.next(t)) break;
    assert.ok(rounds < 50);
  }
  assert.equal(g.state.lives, 0);
  assert.equal(g.summary().timeouts, 3);
  assert.equal(rounds, 6);
});

test('engine: logs attempt and round events with the future API shape', () => {
  const events = [];
  const matcher = createMatcher({ questions: bank });
  const deck = createDeck({ questions: bank, mode: 'classic', rand: mulberry32(1) });
  const g = createGame({ mode: 'classic', deck, matcher, provider: new EstimateProvider(), seed: 1, log: { log: (e) => events.push(e) } });
  g.start(0);
  g.submit('yokboyle', 100);
  g.submit('Orta', 200);
  assert.deepEqual(events.map((e) => e.type), ['attempt', 'attempt', 'round']);
  assert.equal(events[0].status, 'miss');
  assert.equal(events[2].answer, 'Orta');
  assert.equal(events[2].seed, 1);
});

test('player stats provider only claims "players" with enough samples', () => {
  const q = bank[0];
  const p = new PlayerStatsProvider({ stats: new Map([[q.id, { total: 50, counts: new Map([['Orta', 10]]) }]]) });
  assert.equal(p.get(q, 1).source, 'estimate');
  assert.equal(p.get(q, 1).pct, 12);
  const p2 = new PlayerStatsProvider({ stats: new Map([[q.id, { total: 1000, counts: new Map([['Orta', 30]]) }]]) });
  assert.deepEqual(p2.get(q, 1), { pct: 3, source: 'players', sampleSize: 1000 });
});

test('engine: an answer of another question is a neutral, counted, logged attempt', () => {
  const ans = (text) => ({ text, aliases: [], pop: 10 });
  const q = { id: 'kq', category: 'k', prompt: 'k', setType: 'curated', answers: [ans('Hakan Şükür'), ans('Metin Oktay')] };
  const other = { id: 'kh', category: 'k', prompt: 'h', setType: 'curated', answers: [ans('Şenol Güneş')] };
  const matcher = createMatcher({ questions: [q, other] });
  const deck = { length: 1, next: (() => { let done = false; return () => (done ? null : ((done = true), q)); })() };
  const log = createEventLog();
  const g = createGame({ mode: 'classic', deck, matcher, provider: new EstimateProvider(), seed: 1, log });
  g.start(0);
  const r = g.submit('Şenol Güneş', 100);
  assert.equal(r.kind, 'known-elsewhere');
  assert.equal(r.entity, 'Şenol Güneş');
  assert.equal(g.submit('senol gunes', 200).kind, 'repeat');
  assert.equal(g.state.current.attempts.length, 1);
  assert.equal(log.all()[0].status, 'known-elsewhere');
  // It may be a missing answer of a curated list, so it is offered as one.
  assert.deepEqual(log.misses().map((e) => e.input), ['Şenol Güneş']);
});
