// Maps the game flow to playtest events (beta). Pure: takes the engine's state and results,
// calls analytics.track. No DOM.
//
// Calibration rules (staging/RAPOR-8.md §4):
// - Displayed rounds are the denominator: every question on screen gets exactly one question_shown,
//   and ends in exactly one answer_accepted or question_timeout, or stays open (skipped) if the
//   game is left.
// - Only COUNTED attempts become events: an empty input and a repeat of the same text in the same
//   round are not attempts (the engine does not count them either), so nothing is inflated.
// - The attempt number tells first attempts from later ones.
// - An accepted answer is stored as its canonical id (answerKey of the bank text), never as typed.
//   Rejected attempts keep only the reason, never the text.

import { answerKey } from './experimentalRarity.js';

export const REJECT_REASONS = new Set(['miss', 'known-wrong', 'known-elsewhere', 'ambiguous', 'hint']);

export function createPlaytest({ analytics, meta = {}, makeId }) {
  let g = null; // { gid, mode, length, once: Set }

  const track = (type, fields) => (g ? analytics.track(type, g.gid, fields) : null);
  const once = (key) => {
    if (!g || g.once.has(key)) return false;
    g.once.add(key);
    return true;
  };
  const qFields = (q) => ({ qid: q.id });

  return {
    get gid() { return g?.gid ?? null; },
    get active() { return !!g && !g.ended; },

    gameStarted({ mode, length, replay = false }) {
      g = { gid: makeId(), mode, length: mode === 'classic' ? length : null, once: new Set(), ended: false };
      if (replay) track('replay_started', { mode, length: g.length });
      track('game_started', { mode, length: g.length, replay: !!replay });
      return g.gid;
    },

    /** state.current.question is on screen; round = its 1-based position. */
    questionShown(state) {
      const round = state.rounds.length + 1;
      if (!once(`shown:${round}`)) return;
      const q = state.current.question;
      const m = meta[q.id] ?? {};
      track('question_shown', { round, ...qFields(q), cat: q.category, scope: m.scope ?? null, kind: m.kind ?? null });
    },

    /** After game.submit(): a rejected, counted attempt (accepted ones are reported by roundEnded). */
    attempt(res, state) {
      if (!REJECT_REASONS.has(res.kind) || !state.current) return;
      const c = state.current;
      const n = c.attempts.length;
      const last = c.attempts[n - 1];
      // the round may already be over (an attempt that used the last try ends it)
      const round = res.round ? state.rounds.length : state.rounds.length + 1;
      if (!last || !once(`attempt:${round}:${n}`)) return;
      track('answer_rejected', { round, ...qFields(c.question), attempt: n, reason: res.kind, ms: Math.max(0, Math.round(last.at)) });
    },

    /** Every finished round, whatever ended it (accepted, time out). */
    roundEnded(r, state) {
      const round = state.rounds.indexOf(r) + 1 || state.rounds.length;
      if (!once(`end:${round}`)) return;
      const q = r.question;
      if (r.result === 'correct') {
        track('answer_accepted', {
          round, ...qFields(q), attempt: Math.max(1, r.attempts), aid: answerKey(r.answer.text), via: r.via,
          tier: r.tier.id, points: r.points, src: r.source === 'players' ? 'players' : r.source, ms: Math.max(0, Math.round(r.ms)),
        });
      } else {
        track('question_timeout', { round, ...qFields(q), attempts: r.attempts });
      }
    },

    gameCompleted(summary) {
      if (!g || !once('completed')) return;
      g.ended = true;
      track('game_completed', { rounds: summary.rounds.length, score: summary.score, correct: summary.correct, timeouts: summary.timeouts });
    },

    /** The player left: quit button ('quit') or page closed ('closed'). open = a question was on screen. */
    gameAbandoned(state, end) {
      if (!g || g.ended || !once('abandoned')) return;
      g.ended = true;
      track('game_abandoned', { rounds: state.rounds.length, open: state.phase === 'question', end });
    },

    feedbackSent(round, qid, fb) {
      track('feedback_submitted', { round, qid, fb });
    },
  };
}
