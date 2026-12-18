// Feedback screen: the answer sinks down the depth gauge, then "why this tier" and the reveal.

import { TIERS } from '../../config.js';
import { feedbackHTML, gaugePos } from '../format.js';
import { barHTML } from './question.js';

export function createFeedbackScreen({ provider }) {
  const $ = (id) => document.getElementById(id);
  const body = $('fb-body');
  const bar = $('fb-progress');
  const score = $('fb-score');
  const next = $('btn-next');

  return {
    show(round, state, deckLength, { last }) {
      bar.innerHTML = barHTML(state, deckLength, { popLost: round.result !== 'correct' });
      score.textContent = state.score;
      body.innerHTML = feedbackHTML(round, { provider, tiers: TIERS, lives: state.lives, mode: state.mode });
      next.firstChild.textContent = last ? 'Sonuçları gör ' : 'Devam ';
      if (round.result !== 'correct') return;
      const gauge = $('fb-gauge');
      const marker = document.createElement('div');
      marker.className = 'marker';
      marker.dataset.tier = round.tier.id;
      gauge.appendChild(marker);
      const pos = gaugePos(round.depth);
      // Two frames: the screen must be laid out before the marker can travel.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        marker.style.transform = `translateY(${(gauge.clientHeight * pos).toFixed(1)}px)`;
      }));
    },
    focus() { next.focus({ preventScroll: true }); },
  };
}
