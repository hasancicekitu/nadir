// Menu screen and the two static dialogs (help, settings).

import { TIERS } from '../../config.js';
import { tierRangeLabel } from '../../core/scoring.js';
import { esc } from '../format.js';

export function createMenu({ onStart, onSettings }) {
  const $ = (id) => document.getElementById(id);
  const classic = $('btn-classic');
  const endless = $('btn-endless');
  const status = $('load-status');
  const lenPick = $('len-pick');
  const classicNote = classic.querySelector('small');
  let length = null; // null = legacy selection: the menu stays exactly as before

  classic.addEventListener('click', () => onStart('classic'));
  endless.addEventListener('click', () => onStart('endless'));
  $('btn-help').addEventListener('click', () => $('dlg-help').showModal());
  $('btn-settings').addEventListener('click', () => { onSettings?.(); $('dlg-settings').showModal(); });

  $('help-zones').innerHTML = TIERS.map((t) =>
    `<div data-tier="${t.id}"><span class="tier" data-tier="${t.id}" data-n="${t.id}">${esc(t.name)}</span><span>${esc(tierRangeLabel(t))}</span><b>${t.points} puan</b></div>`,
  ).join('');

  // Close buttons and backdrop clicks for every dialog.
  for (const d of document.querySelectorAll('dialog')) {
    d.addEventListener('click', (e) => {
      if (e.target === d || e.target.closest('[data-close]')) d.close();
    });
  }

  return {
    /** Balanced selection only: offer the Classic game lengths (Task 7). */
    enableLengths(lengths, initial) {
      length = initial;
      $('len-opts').innerHTML = lengths.map((n) =>
        `<label><input type="radio" name="len" value="${n}"${n === initial ? ' checked' : ''}><span>${n}</span></label>`).join('');
      const note = () => { classicNote.textContent = `${length} soru, karışık konular`; };
      $('len-opts').addEventListener('change', (e) => { length = Number(e.target.value); note(); });
      lenPick.hidden = false;
      note();
      $('help-modes').innerHTML = `<strong>Klasik:</strong> ${lengths.join(', ').replace(/, (\d+)$/, ' ya da $1')} soru; Türkiye, dünya ve gündelik hayat soruları karışık gelir. <strong>Sonsuz:</strong> 3 canla başlarsın; süre biterse bir can gider.`;
    },
    get length() { return length; },
    ready(nQuestions) {
      classic.disabled = false;
      endless.disabled = false;
      status.classList.remove('err');
      status.textContent = `${nQuestions} soru hazır`;
    },
    error(text) {
      status.classList.add('err');
      status.textContent = text;
    },
    focus() { classic.focus({ preventScroll: true }); },
  };
}
