// Question screen: prompt, timer ring, attempts, answer bar, desktop side track.

import { CONFIG } from '../../config.js';
import { icon } from '../icons.js';
import { esc, attemptMessage, gaugePos, gaugeZonesHTML } from '../format.js';

const RING = 2 * Math.PI * 34; // timer arc circumference (r = 34 in the SVG)

export function barHTML(state, deckLength, { popLost = false } = {}) {
  const n = state.rounds.length + (state.phase === 'question' ? 1 : 0);
  if (state.mode === 'endless') {
    const lives = state.lives;
    const b = [];
    for (let i = 0; i < CONFIG.endlessLives; i++) {
      const lost = i >= lives;
      const pop = popLost && i === lives; // the bubble just lost
      b.push(`<i class="bubble${lost ? ' lost' : ''}${pop ? ' pop' : ''}"></i>`);
    }
    return `<span class="bubbles" role="img" aria-label="${lives} can">${b.join('')}</span><span>Soru ${n}</span>`;
  }
  const marks = [];
  for (let i = 0; i < deckLength; i++) {
    const cls = i < state.rounds.length ? 'done' : i === state.rounds.length && state.phase === 'question' ? 'now' : '';
    marks.push(`<i class="${cls}"></i>`);
  }
  return `<span class="progress${deckLength > 10 ? ' long' : ''}" aria-hidden="true">${marks.join('')}</span><span>${n} / ${deckLength}</span>`;
}

export function createQuestionScreen({ onSubmit, onQuit }) {
  const $ = (id) => document.getElementById(id);
  const el = {
    progress: $('q-progress'), score: $('q-score'), cat: $('q-cat'), set: $('q-set'),
    prompt: $('q-prompt'), info: $('q-info'), tries: $('q-tries'), msg: $('q-msg'),
    form: $('q-form'), input: $('q-input'), timer: $('q-timer'), track: $('q-track'),
  };
  const arc = el.timer.querySelector('.arc');
  const num = el.timer.querySelector('b');
  arc.style.strokeDasharray = `${RING}`;
  let catName = new Map();
  let lastSecond = null;

  el.form.addEventListener('submit', (e) => {
    e.preventDefault();
    onSubmit(el.input.value);
  });
  $('btn-quit').addEventListener('click', onQuit);

  return {
    setCategories(categories) { catName = new Map(categories.map((c) => [c.id, c.name])); },

    show(state, deckLength) {
      const q = state.current.question;
      el.progress.innerHTML = barHTML(state, deckLength);
      el.score.textContent = state.score;
      el.cat.innerHTML = `${icon(q.category)}<span>${esc(catName.get(q.category) || q.category)}</span>`;
      el.set.textContent = q.setType === 'closed' ? `${q.answers.length} geçerli cevap` : `${q.answers.length} cevaplık liste`;
      el.prompt.textContent = q.prompt;
      el.info.textContent = q.info || '';
      el.info.hidden = !q.info;
      el.tries.innerHTML = '';
      el.msg.textContent = '';
      el.msg.className = 'msg';
      el.input.value = '';
      el.input.disabled = false;
      lastSecond = null;
      this.time(CONFIG.roundSeconds * 1000, true);
      // Desktop side track: earlier answers as glowing dots on a mini depth column.
      el.track.innerHTML = gaugeZonesHTML()
        + state.rounds.filter((r) => r.result === 'correct')
          .map((r) => `<span class="dot-mark" data-tier="${r.tier.id}" style="top:${(gaugePos(r.depth) * 100).toFixed(2)}%"></span>`).join('');
    },

    /** Update the ring. Returns the whole second shown, for announcements. */
    time(msLeft, running) {
      const frac = msLeft / (CONFIG.roundSeconds * 1000);
      arc.style.strokeDashoffset = `${RING * (1 - frac)}`;
      const s = Math.ceil(msLeft / 1000);
      if (s !== lastSecond) {
        num.textContent = s;
        el.timer.classList.toggle('warn', s <= CONFIG.warnSeconds && msLeft > 0);
        lastSecond = s;
      }
      el.timer.classList.toggle('paused', !running);
      return s;
    },

    /** Show the outcome of a rejected attempt. */
    attempt(res, question) {
      const m = attemptMessage(res, question);
      if (res.kind === 'ignored') return;
      el.msg.textContent = m.text;
      el.msg.className = `msg ${m.tone}`;
      if (res.kind === 'miss' || res.kind === 'known-wrong' || res.kind === 'known-elsewhere') {
        const s = document.createElement('span');
        s.textContent = el.input.value.trim();
        el.tries.appendChild(s);
      }
      if (res.kind !== 'hint' && res.kind !== 'ambiguous') el.input.value = '';
      else el.input.select();
      el.form.classList.remove('shake');
      void el.form.offsetWidth; // restart the animation
      el.form.classList.add('shake');
    },

    lock() { el.input.disabled = true; },
    focus() { el.input.focus({ preventScroll: true }); },
  };
}
