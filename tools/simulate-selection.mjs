#!/usr/bin/env node
// Seeded simulation of the balanced question selection (Task 7). Reproducible: same seed, same numbers.
//
//   node tools/simulate-selection.mjs [--bank=staging/bank] [--seed=7] [--players=100] [--out=staging/meta/selection-sim.json]
//
// Simulations (each simulated player keeps one persistent question memory across their games):
//   classic-N     10,000 Classic games of N questions (players × games), all completed
//   endless       continuous Endless play: sessions of random length (a player loses 3 lives)
//   endless-long  Endless sessions of 1,000 rounds each (stress: pools run out within a session)
//   mixed         consecutive games of mixed lengths and modes with persistent memory
//   abandoned     Classic games where 30% are abandoned part-way (only displayed questions recorded)
// Reported per simulation: content shares, categories, topics, exposure per question (never shown,
// most/least), adjacency, within-session duplicates, repeats within the last 30 / 100 rounds,
// constraint relaxations, opening/closing accessibility, selection time.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBank } from './check-bank.mjs';
import { createSelectionEngine, SCOPES, RELAX_ORDER, limitsFor } from '../src/core/selection.js';
import { createHistory } from '../src/data/history.js';
import { createDeck } from '../src/core/selector.js';
import { mulberry32 } from '../src/core/rng.js';
import { SELECTION } from '../src/config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const SEED = Number(args.seed ?? 7);
const PLAYERS = Number(args.players ?? 100);
const bankDir = path.resolve(ROOT, args.bank ?? 'staging/bank');
const OUT = args.out === undefined ? path.join(ROOT, 'staging/meta/selection-sim.json') : args.out === '0' ? null : path.resolve(ROOT, args.out);

const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
const rng = (...parts) => mulberry32(fnv(`${SEED}|${parts.join('|')}`));

export async function loadSelectionBank(dir = bankDir) {
  const bank = await loadBank(dir);
  const sel = JSON.parse(await readFile(path.join(dir, 'selection.json'), 'utf8'));
  return { bank, meta: sel.questions };
}

/** Collects round-level statistics for one simulation. */
function collector(meta, eligibleIds) {
  const s = {
    rounds: 0, sessions: 0, completed: 0, abandoned: 0, scope: Object.fromEntries(SCOPES.map((x) => [x, 0])), kind: {}, withAssoc: 0,
    completedScope: Object.fromEntries(SCOPES.map((x) => [x, 0])), category: {}, topic: {}, perQuestion: {},
    adj: { category: 0, topic: 0, subcategory: 0, related: 0, pairs: 0 }, dupSessions: 0, dupRounds: 0,
    rep30: 0, rep100: 0, repEligible: 0, repScope: Object.fromEntries(SCOPES.map((x) => [x, { n: 0, r100: 0 }])), nSessions: 0, cycles: 0, picks: 0, relaxedPicks: 0, relaxed: Object.fromEntries(RELAX_ORDER.map((r) => [r, 0])),
    opening: { n: 0, access: 0, a3: 0, spec2: 0, scope: Object.fromEntries(SCOPES.map((x) => [x, 0])) },
    closing: { n: 0, access: 0, a3: 0, creative: 0, c3: 0, spec2: 0 },
    allScopes: 0, limitBreaks: { sportsOver: 0, historyOver: 0, geographyOver: 0, narrowOver: 0 }, ineligibleShown: 0,
    timeMs: 0, timeOps: 0, maxScopeRun: 0, compositions: {},
  };
  for (const id of eligibleIds) s.perQuestion[id] = 0;
  return {
    s,
    /** A displayed round: the player's memory before recording tells us about repeats. */
    round(id, history, completedSession) {
      const m = meta[id];
      s.rounds++;
      s.scope[m.scope]++;
      if (m.kind) s.kind[m.kind] = (s.kind[m.kind] ?? 0) + 1;
      s.category[m.category] = (s.category[m.category] ?? 0) + 1;
      s.topic[m.topic] = (s.topic[m.topic] ?? 0) + 1;
      if (id in s.perQuestion) s.perQuestion[id]++; else s.ineligibleShown++;
      const age = history.age(id);
      if (history.size >= 30) {
        s.repEligible++; s.repScope[m.scope].n++;
        if (age != null && age <= 30) s.rep30++;
        if (age != null && age <= 100) { s.rep100++; s.repScope[m.scope].r100++; }
      }
    },
    session(ids, diags, { completed, n }) {
      s.sessions++;
      if (completed) {
        s.completed++;
        for (const id of ids) s.completedScope[meta[id].scope]++;
      } else s.abandoned++;
      const ms = ids.map((id) => meta[id]);
      for (let i = 1; i < ms.length; i++) {
        const a = ms[i - 1], b = ms[i];
        s.adj.pairs++;
        if (a.category === b.category) s.adj.category++;
        if (a.topic === b.topic) s.adj.topic++;
        if (a.subcategory === b.subcategory) s.adj.subcategory++;
        if (a.related.includes(b.subcategory) || b.related.includes(a.subcategory)) s.adj.related++;
      }
      let run = 1;
      for (let i = 1; i < ms.length; i++) { run = ms[i].scope === ms[i - 1].scope ? run + 1 : 1; s.maxScopeRun = Math.max(s.maxScopeRun, run); }
      const uniq = new Set(ids);
      if (uniq.size < ids.length) { s.dupSessions++; s.dupRounds += ids.length - uniq.size; }
      if (n && completed) {
        s.nSessions++;
        if (SCOPES.every((x) => ms.some((m) => m.scope === x))) s.allScopes++;
        if (ms.some((m) => m.kind === 'association')) s.withAssoc++;
        const lim = limitsFor(n);
        const cnt = (f, v) => ms.filter((m) => m[f] === v).length;
        if (cnt('topic', 'spor') > lim.topic.spor) s.limitBreaks.sportsOver++;
        if (cnt('topic', 'tarih') > lim.topic.tarih) s.limitBreaks.historyOver++;
        if (cnt('topic', 'cografya') > lim.topic.cografya) s.limitBreaks.geographyOver++;
        if (ms.some((m) => cnt('subcategory', m.subcategory) > lim.subcategory)) s.limitBreaks.narrowOver++;
        const comp = SCOPES.map((x) => cnt('scope', x)).join('/');
        s.compositions[comp] = (s.compositions[comp] ?? 0) + 1;
      }
      if (ms.length && completed) {
        const o = ms[0];
        s.opening.n++; s.opening.access += o.access; if (o.access === 3) s.opening.a3++; if (o.specialist === 2) s.opening.spec2++; s.opening.scope[o.scope]++;
        if (n) {
          const c = ms.at(-1);
          s.closing.n++; s.closing.access += c.access; if (c.access === 3) s.closing.a3++; s.closing.creative += c.creative; if (c.creative === 3) s.closing.c3++; if (c.specialist === 2) s.closing.spec2++;
        }
      }
      for (const d of diags) {
        s.picks++;
        if (d.cycleRestart) s.cycles++;
        if (d.relaxationLevel > 0) { s.relaxedPicks++; for (const r of d.relaxed) s.relaxed[r]++; }
      }
    },
  };
}

function summarize(s, meta, questions) {
  const pct = (a, b) => (b ? +((100 * a) / b).toFixed(2) : null);
  const byScope = Object.fromEntries(SCOPES.map((x) => [x, pct(s.scope[x], s.rounds)]));
  const completedRounds = SCOPES.reduce((a, x) => a + s.completedScope[x], 0);
  const completedShare = Object.fromEntries(SCOPES.map((x) => [x, pct(s.completedScope[x], completedRounds)]));
  const prompt = Object.fromEntries(questions.map((q) => [q.id, q.prompt]));
  const exposure = Object.entries(s.perQuestion).map(([id, n]) => ({ id, n, scope: meta[id].scope }));
  const stats = (e) => {
    const mean = e.reduce((a, b) => a + b, 0) / e.length;
    const sd = Math.sqrt(e.reduce((a, b) => a + (b - mean) ** 2, 0) / e.length);
    return { questions: e.length, perThousandMean: +((1000 * mean) / s.rounds).toFixed(2), minOverMean: +(Math.min(...e) / mean).toFixed(2), maxOverMean: +(Math.max(...e) / mean).toFixed(2), cv: +(sd / mean).toFixed(3) };
  };
  const perEverydayKind = {
    association: stats(exposure.filter((q) => meta[q.id].kind === 'association').map((q) => q.n)),
    other: stats(exposure.filter((q) => meta[q.id].scope === 'everyday' && meta[q.id].kind !== 'association').map((q) => q.n)),
  };
  const perScope = Object.fromEntries(SCOPES.map((x) => {
    const e = exposure.filter((q) => q.scope === x).map((q) => q.n);
    const mean = e.reduce((a, b) => a + b, 0) / e.length;
    const sd = Math.sqrt(e.reduce((a, b) => a + (b - mean) ** 2, 0) / e.length);
    return [x, { questions: e.length, mean: +mean.toFixed(1), min: Math.min(...e), max: Math.max(...e), maxOverMean: +(Math.max(...e) / mean).toFixed(2), minOverMean: +(Math.min(...e) / mean).toFixed(2), cv: +(sd / mean).toFixed(3) }];
  }));
  const sorted = exposure.slice().sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1));
  const top = sorted.slice(0, 10).map((q) => ({ ...q, prompt: prompt[q.id], perThousand: +((1000 * q.n) / s.rounds).toFixed(2) }));
  const bottom = sorted.slice(-10).reverse().map((q) => ({ ...q, prompt: prompt[q.id], perThousand: +((1000 * q.n) / s.rounds).toFixed(2) }));
  const cats = Object.fromEntries(Object.entries(s.category).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, pct(v, s.rounds)]));
  const topics = Object.fromEntries(Object.entries(s.topic).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, pct(v, s.rounds)]));
  return {
    sessions: s.sessions, completed: s.completed, abandoned: s.abandoned, rounds: s.rounds,
    shareAllRounds: byScope, shareCompletedSessions: completedShare,
    everydayKindPct: Object.fromEntries(['association', 'factual', 'brand'].map((k) => [k, pct(s.kind[k] ?? 0, s.rounds)])),
    gamesWithAssociationPct: pct(s.withAssoc, s.nSessions),
    deviationPp: Object.fromEntries(SCOPES.map((x) => [x, +((completedShare[x] ?? byScope[x]) - 100 * SELECTION.shares[x]).toFixed(2)])),
    compositions: s.compositions, allThreeScopes: pct(s.allScopes, s.nSessions),
    categories: cats, topics,
    exposure: { perScope, perEverydayKind, neverShown: exposure.filter((q) => q.n === 0).map((q) => q.id), ineligibleShown: s.ineligibleShown, most: top, least: bottom },
    adjacencyPct: { pairs: s.adj.pairs, sameCategory: pct(s.adj.category, s.adj.pairs), sameTopic: pct(s.adj.topic, s.adj.pairs), sameSubcategory: pct(s.adj.subcategory, s.adj.pairs), relatedTopic: pct(s.adj.related, s.adj.pairs), maxSameScopeRun: s.maxScopeRun },
    duplicates: { sessions: s.dupSessions, rounds: s.dupRounds },
    repeats: { roundsWithMemory: s.repEligible, within30Pct: pct(s.rep30, s.repEligible), within100Pct: pct(s.rep100, s.repEligible), within100ByScopePct: Object.fromEntries(SCOPES.map((x) => [x, pct(s.repScope[x].r100, s.repScope[x].n)])) },
    relaxation: { picks: s.picks, relaxedPct: pct(s.relaxedPicks, s.picks), scopeCycleRestarts: s.cycles, byConstraintPct: Object.fromEntries(Object.entries(s.relaxed).map(([k, v]) => [k, pct(v, s.picks)])) },
    limitBreaksPct: Object.fromEntries(Object.entries(s.limitBreaks).map(([k, v]) => [k, pct(v, s.nSessions)])),
    opening: s.opening.n ? { meanAccess: +(s.opening.access / s.opening.n).toFixed(2), access3Pct: pct(s.opening.a3, s.opening.n), specialist2Pct: pct(s.opening.spec2, s.opening.n), scopePct: Object.fromEntries(SCOPES.map((x) => [x, pct(s.opening.scope[x], s.opening.n)])) } : null,
    closing: s.closing.n ? { meanAccess: +(s.closing.access / s.closing.n).toFixed(2), access3Pct: pct(s.closing.a3, s.closing.n), meanCreative: +(s.closing.creative / s.closing.n).toFixed(2), creative3Pct: pct(s.closing.c3, s.closing.n), specialist2Pct: pct(s.closing.spec2, s.closing.n) } : null,
    selectionMs: { perPlan: +(s.timeMs / Math.max(1, s.timeOps)).toFixed(4), ops: s.timeOps },
  };
}

/** Classic: players × games of length n, persistent memory per player; optional abandonment. */
function simClassic(engine, meta, questions, { n, games, name, abandonRate = 0, lengths = null }) {
  const eligible = questions.filter((q) => meta[q.id]?.rotation.eligible).map((q) => q.id);
  const c = collector(meta, eligible);
  const perPlayer = Math.ceil(games / PLAYERS);
  for (let p = 0; p < PLAYERS; p++) {
    const history = createHistory({ storage: null, limit: SELECTION.memory.fade });
    for (let g = 0; g < perPlayer && c.s.sessions < games; g++) {
      const rand = rng(name, p, g);
      const len = lengths ? lengths[Math.floor(rand() * lengths.length)] : n;
      const t0 = performance.now();
      const deck = engine.deck({ mode: 'classic', length: len, rand, history });
      c.s.timeMs += performance.now() - t0; c.s.timeOps++;
      const stopAt = abandonRate && rand() < abandonRate ? 1 + Math.floor(rand() * (len - 1)) : len;
      const shown = [];
      let q;
      while (shown.length < stopAt && (q = deck.next())) { c.round(q.id, history, stopAt === len); history.record(q.id); shown.push(q.id); }
      c.session(shown, deck.diagnostics.slice(0, shown.length), { completed: stopAt === len, n: len });
      // abandoned games: the unplayed rest of the plan must not be in memory
      if (stopAt < len) for (const d of deck.diagnostics.slice(stopAt)) if (history.age(d.id) != null && !shown.includes(d.id) && history.age(d.id) <= shown.length) throw new Error('unplayed question recorded');
    }
  }
  return summarize(c.s, meta, questions);
}

/** Endless: sessions of random length (each round lost with probability p → ~3 lives). */
function simEndless(engine, meta, questions, { rounds, name, mixed = false, loseRate = 0.2, cap = 400 }) {
  const eligible = questions.filter((q) => meta[q.id]?.rotation.eligible).map((q) => q.id);
  const c = collector(meta, eligible);
  for (let p = 0; p < PLAYERS; p++) {
    const history = createHistory({ storage: null, limit: SELECTION.memory.fade });
    let played = 0, g = 0;
    while (played < rounds / PLAYERS) {
      const rand = rng(name, p, g++);
      const classic = mixed && rand() < 0.6;
      const len = classic ? SELECTION.lengths[Math.floor(rand() * 4)] : null;
      const t0 = performance.now();
      const deck = engine.deck({ mode: classic ? 'classic' : 'endless', length: len ?? undefined, rand, history });
      const shown = [];
      let lives = 3, q;
      while ((q = deck.next())) {
        c.round(q.id, history, true); history.record(q.id); shown.push(q.id);
        if (!classic && rand() < loseRate && --lives === 0) break; // 0.2 → ~15 rounds per Endless game
        if (!classic && shown.length >= cap) break;
      }
      c.s.timeMs += performance.now() - t0; c.s.timeOps += shown.length;
      played += shown.length;
      c.session(shown, deck.diagnostics.slice(0, shown.length), { completed: true, n: len });
    }
  }
  return summarize(c.s, meta, questions);
}

/** The legacy deck on the same bank, for comparison (no memory, 7 categories). */
function simLegacy(questions, meta, games) {
  const c = collector(meta, questions.map((q) => q.id));
  const hist = createHistory({ storage: null });
  for (let g = 0; g < games; g++) {
    const deck = createDeck({ questions, mode: 'classic', rand: rng('legacy', g) });
    const shown = [];
    let q;
    while ((q = deck.next())) { c.round(q.id, hist, true); hist.record(q.id); shown.push(q.id); }
    c.session(shown, [], { completed: true, n: 7 });
  }
  const r = summarize(c.s, meta, questions);
  return { shareAllRounds: r.shareAllRounds, adjacencyPct: r.adjacencyPct, ineligibleShownPerThousand: +((1000 * c.s.ineligibleShown) / c.s.rounds).toFixed(2), opening: r.opening };
}

/** Example Classic sessions: one fresh player's first `k` seven-question games. */
export function examples(engine, meta, k = 12, seedName = 'examples') {
  const history = createHistory({ storage: null, limit: SELECTION.memory.fade });
  const out = [];
  for (let g = 0; g < k; g++) {
    const deck = engine.deck({ mode: 'classic', length: 7, rand: rng(seedName, g), history });
    let q;
    while ((q = deck.next())) history.record(q.id);
    out.push({ game: g + 1, composition: deck.plan.composition, everyday: deck.plan.everyday, rounds: deck.diagnostics.map((d) => ({ id: d.id, prompt: d.prompt, scope: d.scope, kind: d.kind, category: d.category, topic: d.topic, subcategory: d.subcategory, access: d.access, specialist: d.specialist, creative: d.creative, role: d.role, relaxed: d.relaxed })) });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { bank, meta } = await loadSelectionBank();
  const engine = createSelectionEngine({ questions: bank.questions, meta });
  const t0 = performance.now();
  const result = { seed: SEED, players: PLAYERS, bank: path.relative(ROOT, bankDir), eligible: engine.eligible, eligibleByScope: engine.byScope, config: { shares: SELECTION.shares, limits: SELECTION.limits, memory: SELECTION.memory }, sims: {} };
  for (const n of SELECTION.lengths) {
    result.sims[`classic-${n}`] = simClassic(engine, meta, bank.questions, { n, games: 10000, name: `classic-${n}` });
    console.log(`classic-${n}`, JSON.stringify(result.sims[`classic-${n}`].shareCompletedSessions), JSON.stringify(result.sims[`classic-${n}`].everydayKindPct), result.sims[`classic-${n}`].gamesWithAssociationPct, JSON.stringify(result.sims[`classic-${n}`].repeats), `${(performance.now() - t0).toFixed(0)} ms`);
  }
  result.sims.endless = simEndless(engine, meta, bank.questions, { rounds: 100000, name: 'endless' });
  console.log('endless', JSON.stringify(result.sims.endless.shareAllRounds), JSON.stringify(result.sims.endless.everydayKindPct), JSON.stringify(result.sims.endless.repeats));
  result.sims['endless-long'] = simEndless(engine, meta, bank.questions, { rounds: 100000, name: 'endless-long', loseRate: 0, cap: 1000 });
  console.log('endless-long', JSON.stringify(result.sims['endless-long'].shareAllRounds), JSON.stringify(result.sims['endless-long'].relaxation));
  result.sims.mixed = simEndless(engine, meta, bank.questions, { rounds: 100000, name: 'mixed', mixed: true });
  console.log('mixed', JSON.stringify(result.sims.mixed.shareAllRounds), JSON.stringify(result.sims.mixed.everydayKindPct), JSON.stringify(result.sims.mixed.repeats));
  result.sims.abandoned = simClassic(engine, meta, bank.questions, { n: 7, games: 10000, name: 'abandoned', abandonRate: 0.3, lengths: SELECTION.lengths });
  console.log('abandoned', JSON.stringify(result.sims.abandoned.shareCompletedSessions), JSON.stringify(result.sims.abandoned.shareAllRounds));
  result.legacy = simLegacy(bank.questions, meta, 10000);
  console.log('legacy', JSON.stringify(result.legacy.shareAllRounds));
  result.examples = examples(engine, meta, 12);
  result.totalMs = +(performance.now() - t0).toFixed(0);
  if (OUT) await writeFile(OUT, JSON.stringify(result, null, 1) + '\n');
  console.log('done', result.totalMs, 'ms', OUT ? path.relative(ROOT, OUT) : '');
}
