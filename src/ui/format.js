// Pure presentation helpers: no DOM, so they are unit-tested in Node.
// Everything that ends up in innerHTML goes through esc().

import { TIERS } from '../config.js';
import { formatPct, tierRangeLabel, rarityKey } from '../core/scoring.js';

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** A percentage ALWAYS comes with its source label. This is the only way the UI prints one. */
export function pctHTML(pct, source = 'estimate', sampleSize = null) {
  const label = source === 'players'
    ? `<span class="est players" title="Gerçek oyuncu verisi">oyuncu verisi${sampleSize ? ` · n = ${esc(sampleSize.toLocaleString('tr-TR'))}` : ''}</span>`
    : '<span class="est" title="Editör tahmini; gerçek oyuncu verisi değil">tahmini</span>';
  return `<span class="pct">${esc(formatPct(pct))}</span>${label}`;
}

const CONF_TR = { high: 'yüksek', medium: 'orta', low: 'düşük', insufficient: 'yetersiz' };
export const confidenceLabel = (c) => CONF_TR[c] ?? '—';

/**
 * A row's stat, whatever the scoring. Experimental model rows have a tier and NO percentage:
 * the recognition index is not a share of players and is never printed as one.
 * Everything else is pctHTML, unchanged.
 */
export function statHTML(row, tiers = TIERS) {
  if (row.source !== 'model' && row.source !== 'tier-estimate') return pctHTML(row.pct, row.source, row.sampleSize);
  const t = row.tier ?? tiers.find((x) => x.id === row.tierId); // a round carries its tier; a provider row its tierId
  if (row.source === 'tier-estimate') {
    return `<span class="pct model">${esc(t?.name ?? '—')}</span><span class="est model" title="Yeni eklenen cevap: kanıta dayalı kademe tahmini; oyuncu verisi değil">tahmini kademe</span>`;
  }
  return `<span class="pct model">${esc(t?.name ?? '—')}</span><span class="est model" title="Deneysel tanınırlık modeli; oyuncu yüzdesi değil">deneysel model</span>`;
}

export function tierBadge(tier) {
  if (!tier) return '<span class="tier none">—</span>';
  return `<span class="tier" data-tier="${tier.id}" data-n="${tier.id}">${esc(tier.name)}</span>`;
}

export function metres(m) {
  return `${Math.round(m).toLocaleString('tr-TR')} m`;
}

/** Turkish ordinal suffix: 1. → "1.", used as "23.’sü" style is awkward; we say "en nadir 23. cevap". */
export function ordinal(n) {
  return `${n}.`;
}

/** Position on the six-zone gauge, 0 (surface) … 1 (trench floor). Zones are equal height. */
export function gaugePos(depthM, tiers = TIERS) {
  const i = tiers.findIndex((t) => depthM >= t.depthFrom && depthM <= t.depthTo);
  const z = i < 0 ? tiers.length - 1 : i;
  const t = tiers[z];
  const f = (Math.min(Math.max(depthM, t.depthFrom), t.depthTo) - t.depthFrom) / (t.depthTo - t.depthFrom || 1);
  return (z + f) / tiers.length;
}

/** What the question screen says about a rejected attempt. */
export function attemptMessage(res, question) {
  switch (res.kind) {
    case 'miss':
    case 'known-elsewhere':
      return { text: question.setType === 'closed' ? 'Bu listede yok.' : 'Listemizde yok.', tone: 'bad' };
    case 'known-wrong':
      return { text: res.desc ? `${res.entity} — ${res.desc}. Bu sorunun cevabı değil.` : `${res.entity} bu sorunun cevabı değil.`, tone: 'bad' };
    case 'hint':
      return { text: res.hint, tone: 'hint' };
    case 'ambiguous':
      return { text: 'Emin olamadık — biraz daha net yaz.', tone: 'hint' };
    case 'repeat':
      return { text: 'Bunu zaten denedin.', tone: 'hint' };
    case 'ignored':
      return { text: '', tone: '' };
    default:
      return { text: '', tone: '' };
  }
}

/** The answers to reveal after a round: 3 most common and 3 rarest, each with its stat. */
export function revealLists(question, provider, chosenIndex = null) {
  const rows = question.answers.map((a, i) => ({ i, text: a.text, ...provider.get(question, i) }));
  // most common first; rarityKey keeps the classic order (by %) and also orders model rows
  const byPop = rows.slice().sort((a, b) => rarityKey(a) - rarityKey(b));
  const common = byPop.slice(0, 3);
  const rare = byPop.slice(-3).reverse();
  const mark = (r) => ({ ...r, me: r.i === chosenIndex });
  return { common: common.map(mark), rare: rare.map(mark), total: rows.length };
}

/** Feedback screen body (pure HTML string). */
export function feedbackHTML(round, { provider, tiers = TIERS, lives = null, mode = 'classic' } = {}) {
  const q = round.question;
  const lists = revealLists(q, provider, round.answerIndex);
  const li = (r) => `<li class="${r.me ? 'me' : ''}"><span class="t">${esc(r.text)}</span><span class="pv">${statHTML(r, tiers)}</span></li>`;

  let verdict;
  let why = '';
  let context = '';
  if (round.result === 'correct') {
    const t = round.tier;
    verdict = `
      <div class="verdict" data-tier="${t.id}">
        <p class="said">Cevabın <q>${esc(round.answer.text)}</q></p>
        <h2 class="tier-name">${esc(t.name)}</h2>
        <p class="pts">+${t.points} puan <small>${esc(metres(round.depth))} derinlik</small></p>
      </div>`;
    why = round.source === 'tier-estimate' ? `
      <dl class="steps">
        <div><dt>Tahmin</dt><dd>${statHTML(round, tiers)}</dd></div>
        <div><dt>Dayanak</dt><dd>yeni eklenen cevap · tanınırlık kanıtı → ${esc(t.name)}</dd></div>
        <div><dt>Puan</dt><dd>${t.points}</dd></div>
      </dl>` : round.source === 'model' ? `
      <dl class="steps">
        <div><dt>Tahmin</dt><dd>${statHTML(round, tiers)}</dd></div>
        <div><dt>Dayanak</dt><dd>tanınırlık modeli · güven ${esc(confidenceLabel(round.model?.confidence))} → ${esc(t.name)}</dd></div>
        <div><dt>Puan</dt><dd>${t.points}</dd></div>
      </dl>` : `
      <dl class="steps">
        <div><dt>Popülerlik</dt><dd>${pctHTML(round.pct, round.source, round.sampleSize)}</dd></div>
        <div><dt>Aralık</dt><dd>${esc(tierRangeLabel(t))} → ${esc(t.name)}</dd></div>
        <div><dt>Puan</dt><dd>${t.points}</dd></div>
      </dl>`;
    const parts = [`<p>${round.total} geçerli cevap arasında en nadir ${ordinal(round.rarityRank)} cevap.</p>`];
    if (round.via === 'fuzzy') parts.push(`<p class="fuzzy">“${esc(round.input)}” → ${esc(round.answer.text)} olarak kabul edildi.</p>`);
    if (round.answer.note) parts.push(`<p class="note">${esc(round.answer.note)}</p>`);
    context = `<div class="context">${parts.join('')}</div>`;
  } else {
    verdict = `
      <div class="verdict">
        <p class="said">${round.attempts ? `${round.attempts} deneme yaptın.` : 'Cevap gelmedi.'}</p>
        <h2 class="tier-name" style="--tc: var(--danger)">Süre doldu</h2>
        <p class="pts">0 puan${mode === 'endless' && lives !== null ? ` <small>${lives} can kaldı</small>` : ''}</p>
      </div>`;
    why = `<p class="context">${q.answers.length} geçerli cevap vardı. Aşağıda en yaygın ve en nadir olanları görüyorsun; bir dahaki sefere daha derine in.</p>`;
  }

  return `
    ${verdict}
    <div class="fb-body">
      <div class="fb-main${round.result === 'correct' ? '' : ' solo'}">
        ${round.result === 'correct' ? `<div class="gauge" id="fb-gauge">${gaugeZonesHTML(tiers, true)}</div>` : ''}
        <div class="why panel">${why}${context}</div>
      </div>
      <div class="reveal">
        <section class="panel"><h3><span>En yaygın cevaplar</span></h3><ol>${lists.common.map(li).join('')}</ol></section>
        <section class="panel"><h3><span>En nadir cevaplar</span></h3><ol>${lists.rare.map(li).join('')}</ol></section>
      </div>
    </div>`;
}

export function gaugeZonesHTML(tiers = TIERS, withRange = false) {
  return tiers
    .map((t) => `<div class="z" data-tier="${t.id}"><b>${esc(t.name)}</b>${withRange ? `<span>${esc(tierRangeLabel(t))}</span>` : ''}</div>`)
    .join('');
}

/** Dive-log geometry: points in a w×h box, x by question, y by gauge position. */
export function diveLogPoints(rounds, w, h, pad = { l: 8, r: 16, t: 12, b: 12 }) {
  const n = rounds.length;
  const iw = w - pad.l - pad.r;
  const ih = h - pad.t - pad.b;
  return rounds.map((r, i) => ({
    x: pad.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw),
    y: pad.t + (r.result === 'correct' ? gaugePos(r.depth) : 0) * ih,
    tier: r.tier ? r.tier.id : 0,
    timeout: r.result !== 'correct',
  }));
}

/**
 * Plain-text summary for the share button. Options (beta): includeAnswer false keeps every answer
 * out of the text (the deepest tier is still named); title replaces "Nadir"; url is appended.
 * Without options the text is unchanged (production).
 */
export function shareText(summary, tiers = TIERS, { includeAnswer = true, title = 'Nadir', url = null } = {}) {
  const row = summary.rounds.map((r) => (r.tier ? r.tier.emoji : '⬛')).join('');
  const mode = summary.mode === 'classic' ? (summary.length && summary.length !== 7 ? `Klasik · ${summary.length} soru` : 'Klasik') : `Sonsuz · ${summary.rounds.length} soru`;
  const deep = !summary.deepest ? ''
    : includeAnswer ? `\nEn derin cevabım: ${summary.deepest.answer.text} (${summary.deepest.tier.name})`
      : `\nEn derin cevabım: ${summary.deepest.tier.name}`;
  return `${title} — ${mode}\n${row}\n${summary.score} puan · ${summary.rank.title}${deep}${url ? `\n${url}` : ''}`;
}

export function fmtSeconds(ms) {
  const s = ms / 1000;
  return s < 10 ? s.toFixed(1).replace('.', ',') + ' sn' : Math.round(s) + ' sn';
}
