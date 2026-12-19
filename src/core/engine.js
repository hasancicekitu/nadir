// Pure game state machine. No DOM, no timers: the caller passes `now` (ms) from
// whatever clock it likes (the UI uses a pausable clock). Deterministic for a seed,
// so the same engine can later run on a server for multiplayer.
//
// phase: 'question' -> 'feedback' -> 'question' ... -> 'over'

import { CONFIG, TIERS } from '../config.js';
import { tierFor, depthFor, rankFor, rarityKey } from './scoring.js';

export function createGame({ mode, deck, matcher, provider, config = CONFIG, seed = null, log = null }) {
  const limitMs = config.roundSeconds * 1000;
  const state = {
    mode,
    seed,
    phase: 'idle',
    score: 0,
    lives: mode === 'endless' ? config.endlessLives : null,
    rounds: [],
    current: null, // { question, startedAt, attempts: [{ input, key, status, at }] }
  };

  const emit = (e) => log && log.log({ mode, seed, ...e });

  function startQuestion(now) {
    const q = deck.next();
    if (!q) { state.phase = 'over'; state.current = null; return null; }
    state.current = { question: q, startedAt: now, attempts: [], tried: new Set() };
    state.phase = 'question';
    return q;
  }

  function rarityRank(q, answerIndex) {
    // 1 = rarest answer of the question.
    const keys = q.answers.map((_, i) => rarityKey(provider.get(q, i)));
    const mine = keys[answerIndex];
    return 1 + keys.filter((k) => k > mine).length;
  }

  function finishRound(now, outcome) {
    const c = state.current;
    const q = c.question;
    const ms = Math.min(now - c.startedAt, limitMs);
    let round;
    if (outcome.kind === 'correct') {
      const stat = provider.get(q, outcome.answerIndex);
      // A provider may score by tier instead of by percentage (experimental model, pct null).
      const tier = stat.tierId != null ? (config.tiers ?? TIERS).find((t) => t.id === stat.tierId) : tierFor(stat.pct, config.tiers);
      round = {
        question: q, result: 'correct', input: outcome.input, answerIndex: outcome.answerIndex,
        answer: q.answers[outcome.answerIndex], via: outcome.via,
        pct: stat.pct, source: stat.source, sampleSize: stat.sampleSize,
        tier, points: tier.points, depth: stat.depth ?? depthFor(stat.pct),
        rarityRank: rarityRank(q, outcome.answerIndex), total: q.answers.length,
        ms, attempts: c.attempts.length,
      };
      if (stat.rarity != null) round.rarity = stat.rarity;
      if (stat.model) round.model = stat.model;
    } else {
      round = {
        question: q, result: 'timeout', input: null, answerIndex: null, answer: null, via: null,
        pct: null, source: provider.source(q), sampleSize: null,
        tier: null, points: 0, depth: 0, rarityRank: null, total: q.answers.length,
        ms: limitMs, attempts: c.attempts.length,
      };
      if (state.lives !== null) state.lives = Math.max(0, state.lives - 1);
    }
    state.score += round.points;
    state.rounds.push(round);
    state.phase = 'feedback';
    emit({ type: 'round', questionId: q.id, result: round.result, answer: round.answer?.text ?? null, ms });
    return round;
  }

  return {
    state,

    start(now) {
      state.phase = 'idle';
      return startQuestion(now);
    },

    timeLeft(now) {
      if (state.phase !== 'question') return 0;
      return Math.max(0, limitMs - (now - state.current.startedAt));
    },

    /** Returns { kind: 'ignored'|'repeat'|'miss'|'known-wrong'|'known-elsewhere'|'ambiguous'|'correct'|'locked', ... } */
    submit(input, now) {
      if (state.phase !== 'question') return { kind: 'locked' };
      if (now - state.current.startedAt >= limitMs) return { kind: 'locked', round: this.tick(now) };
      const c = state.current;
      const res = matcher.check(c.question, input);
      if (res.status === 'ignored') return { kind: 'ignored' };

      const key = matcher.attemptKey(input);
      if (res.status !== 'ok' && c.tried.has(key)) return { kind: 'repeat' };
      c.tried.add(key);
      c.attempts.push({ input, key, status: res.status, at: now - c.startedAt });
      emit({ type: 'attempt', questionId: c.question.id, input, status: res.status, matched: res.matched ?? null });

      if (res.status === 'ok') {
        const round = finishRound(now, { kind: 'correct', input, answerIndex: res.answerIndex, via: res.via });
        return { kind: 'correct', round };
      }
      if (c.attempts.length >= config.maxAttempts) {
        return { kind: res.status, ...res, round: finishRound(now, { kind: 'timeout' }) };
      }
      return { kind: res.status, ...res };
    },

    /** Call regularly; ends the round when time is up. Returns the round if it ended. */
    tick(now) {
      if (state.phase === 'question' && now - state.current.startedAt >= limitMs) {
        return finishRound(now, { kind: 'timeout' });
      }
      return null;
    },

    isOver() {
      if (state.phase === 'over') return true;
      if (state.lives === 0) return true;
      if (mode === 'classic' && state.rounds.length >= deck.length) return true;
      return false;
    },

    /** Move on from feedback. Returns the next question, or null when the game is over. */
    next(now) {
      if (state.phase !== 'feedback') return null;
      if (this.isOver()) { state.phase = 'over'; state.current = null; return null; }
      return startQuestion(now);
    },

    end() {
      state.phase = 'over';
      state.current = null;
    },

    summary() {
      const rounds = state.rounds;
      const n = rounds.length || 1;
      const correct = rounds.filter((r) => r.result === 'correct');
      const deepest = correct.reduce((best, r) => (!best || rarityKey(r) > rarityKey(best) ? r : best), null);
      const tierCounts = new Map();
      for (const r of correct) tierCounts.set(r.tier.id, (tierCounts.get(r.tier.id) || 0) + 1);
      const totalMs = rounds.reduce((s, r) => s + r.ms, 0);
      const avg = state.score / n;
      return {
        mode, seed, score: state.score, rounds, correct: correct.length,
        timeouts: rounds.length - correct.length, deepest, tierCounts,
        avgPoints: avg, rank: rankFor(avg), totalMs, avgMs: totalMs / n,
        maxScore: rounds.length * 100,
      };
    },
  };
}
