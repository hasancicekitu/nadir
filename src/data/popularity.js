// Popularity providers. The game never reads `answer.pop` directly: it always asks a
// provider, and every value carries its source so the UI can label it honestly.
//
// Interface (sync, so the pure engine can use it; a network-backed provider
// should prefetch per question and serve from its cache):
//   get(question, answerIndex) -> { pct, source: 'estimate'|'players', sampleSize: number|null }
//   source(question)           -> 'estimate'|'players'

import { tierEstimateStat, hasTierEstimate } from '../core/scoring.js';

export class EstimateProvider {
  get(question, answerIndex) {
    const a = question.answers[answerIndex];
    // answers added after the editorial values were frozen carry a tier estimate, no percentage
    if (hasTierEstimate(a)) return tierEstimateStat(a);
    return { pct: a.pop, source: 'estimate', sampleSize: null };
  }
  source() {
    return 'estimate';
  }
}

/**
 * Placeholder for real player statistics, to be fed by a backend later.
 * Falls back to the estimate for any question with too few real answers,
 * so a value is only labelled "players" when it really is.
 */
export class PlayerStatsProvider {
  constructor({ stats = new Map(), minSample = 200, fallback = new EstimateProvider() } = {}) {
    this.stats = stats;           // questionId -> { total, counts: Map<answerText, n> }
    this.minSample = minSample;
    this.fallback = fallback;
  }
  source(question) {
    const s = this.stats.get(question.id);
    return s && s.total >= this.minSample ? 'players' : 'estimate';
  }
  get(question, answerIndex) {
    const s = this.stats.get(question.id);
    if (!s || s.total < this.minSample) return this.fallback.get(question, answerIndex);
    const n = s.counts.get(question.answers[answerIndex].text) || 0;
    return { pct: (100 * n) / s.total, source: 'players', sampleSize: s.total };
  }
}
