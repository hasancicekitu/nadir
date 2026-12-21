// Developer-only rarity inspection (localhost with ?dev). Pure HTML strings, no DOM.
// Shows the Classic and Experimental scoring of the same answer side by side.

import { TIERS } from '../config.js';
import { tierFor, formatPct } from '../core/scoring.js';
import { esc, confidenceLabel } from './format.js';

const REASON_TR = {
  'high-model': 'model (yüksek güven, ±2 içinde)',
  'high-clamped': 'model, editöre ±2 kademeye sınırlandı',
  'medium-model': 'model (orta güven, ±1 içinde)',
  'medium-clamped': 'model, editöre ±1 kademeye sınırlandı',
  'medium-confidence': 'editör (orta güven)',
  'low-confidence': 'editör (düşük güven)',
  insufficient: 'editör (kanıt yetersiz)',
  'link-ambiguous': 'editör (belirsiz varlık eşleşmesi)',
  'link-untyped': 'editör (türü doğrulanmamış eşleşme)',
  'no-estimate': 'Klasik değer (deneysel veri setinde yok)',
  'answer-changed': 'editör (cevap metni değişmiş)',
};

/** Both scorings of one answer. experimental may be null (dataset not loaded). */
export function compareAnswer(question, answerIndex, { classic, experimental }, tiers = TIERS) {
  const c = classic.get(question, answerIndex);
  const ct = c.tierId != null ? tiers.find((t) => t.id === c.tierId) : tierFor(c.pct, tiers);
  const out = { classic: { tier: ct, points: ct.points, pct: c.pct }, experimental: null };
  if (experimental) {
    const e = experimental.get(question, answerIndex);
    const et = e.tierId != null ? tiers.find((t) => t.id === e.tierId) : tierFor(e.pct, tiers);
    const raw = e.model.rawTier != null ? tiers.find((t) => t.id === e.model.rawTier) : null;
    out.experimental = { tier: et, points: et.points, use: e.model.use, reason: e.model.reason, confidence: e.model.confidence, raw };
  }
  return out;
}

export function devCompareHTML(round, providers, mode) {
  if (round.result !== 'correct') return '';
  const x = compareAnswer(round.question, round.answerIndex, providers);
  const e = x.experimental;
  const row = (label, active, tier, pts, extra) =>
    `<tr class="${active ? 'on' : ''}"><th>${label}</th><td data-tier="${tier.id}">${esc(tier.name)}</td><td>${pts}</td><td>${extra}</td></tr>`;
  return `<aside class="dev-cmp panel" aria-label="Geliştirici karşılaştırması">
    <h3>Geliştirici · puanlama karşılaştırması</h3>
    <table>
      ${row('Klasik', mode === 'classic', x.classic.tier, x.classic.points, x.classic.pct == null ? 'tahmini kademe (yeni cevap)' : `editör ${esc(formatPct(x.classic.pct))}`)}
      ${e ? row('Deneysel', mode === 'experimental', e.tier, e.points, `${esc(REASON_TR[e.reason] ?? e.reason)} · güven ${esc(confidenceLabel(e.confidence))}`) : '<tr><th>Deneysel</th><td colspan="3">veri seti yüklenmedi</td></tr>'}
    </table>
    ${e ? `<p>Fark: ${e.points - x.classic.points >= 0 ? '+' : ''}${e.points - x.classic.points} puan · ham model (politikasız): ${e.raw ? `${esc(e.raw.name)} (${e.raw.points})` : 'tahmin yok'}</p>` : ''}
  </aside>`;
}

export function devTotalsHTML(summary, providers, mode) {
  let classic = 0, experimental = 0, modelUsed = 0;
  for (const r of summary.rounds) {
    if (r.result !== 'correct') continue;
    const x = compareAnswer(r.question, r.answerIndex, providers);
    classic += x.classic.points;
    if (x.experimental) { experimental += x.experimental.points; if (x.experimental.use === 'model') modelUsed++; }
  }
  return `<aside class="dev-cmp panel" aria-label="Geliştirici karşılaştırması">
    <h3>Geliştirici · aynı cevaplarla iki puanlama</h3>
    <table>
      <tr class="${mode === 'classic' ? 'on' : ''}"><th>Klasik</th><td>${classic} puan</td></tr>
      <tr class="${mode === 'experimental' ? 'on' : ''}"><th>Deneysel</th><td>${providers.experimental ? `${experimental} puan · ${modelUsed}/${summary.correct} cevap modelle` : 'veri seti yüklenmedi'}</td></tr>
    </table>
  </aside>`;
}

export function devBadgeHTML(mode, datasetVersion, bank = 'production', selection = null) {
  const other = mode === 'classic' ? 'experimental' : 'classic';
  const keep = bank === 'staging' ? '&amp;bank=staging' : '';
  const sel = selection ? ` · Seçim: <b>${selection.mode === 'balanced' ? 'dengeli' : 'eski'}</b>${selection.includeIneligible ? ' (rotasyon dışı dahil)' : ''}` : '';
  return `<span>Puanlama: <b>${mode === 'classic' ? 'Klasik' : 'Deneysel'}</b>${datasetVersion ? ` · ${esc(datasetVersion)}` : ''}${bank === 'staging' ? ' · <b>Banka: staging</b>' : ''}${sel}</span>
    <a href="?dev&amp;rarity=${other}${keep}">${other === 'classic' ? 'Klasiğe geç' : 'Deneysele geç'}</a>
    <a href="?dev&amp;rarity=${mode}${bank === 'staging' ? '' : '&amp;bank=staging'}">${bank === 'staging' ? 'Üretim bankası' : 'Staging bankası'}</a>`;
}

const SCOPE_TR = { turkey: 'Türkiye', international: 'Uluslararası', everyday: 'Gündelik' };
const ROLE_TR = { opening: 'açılış', middle: 'orta', closing: 'kapanış' };
const RELAX_TR = { 'related-adjacent': 'yakın konu art arda', 'narrow-limit': 'dar konu / havuz sınırı', 'topic-limit': 'konu sınırı',
  adjacent: 'aynı kategori/konu art arda', recent: 'son 30 turda görüldü', scope: 'planlanan kapsam', unique: 'oturumda tekrar' };

/** Why this question was selected (developer view only). */
export function devSelectionHTML(d) {
  if (!d) return '';
  const age = d.recentAge == null ? 'son 100 turda yok' : `${d.recentAge} tur önce`;
  const relaxed = d.relaxed.length ? d.relaxed.map((r) => RELAX_TR[r] ?? r).join(', ') : 'yok';
  return `<aside class="panel dev-cmp dev-sel" aria-label="Seçim tanısı (geliştirici)">
    <h3>Seçim · ${d.slot}. soru (${esc(ROLE_TR[d.role] ?? d.role)})</h3>
    <dl>
      <dt>Kapsam</dt><dd>${esc(SCOPE_TR[d.scope] ?? d.scope)}${d.plannedScope && d.plannedScope !== d.scope ? ` (planlanan: ${esc(SCOPE_TR[d.plannedScope])})` : ''}</dd>
      <dt>Kategori · konu</dt><dd>${esc(d.category)} · ${esc(d.topic)} / ${esc(d.subcategory)}${d.related?.length ? ` · ilişkili: ${esc(d.related.join(', '))}` : ''}</dd>
      <dt>Erişim · uzmanlık · yaratıcılık</dt><dd>${d.access} · ${d.specialist} · ${d.creative}</dd>
      <dt>Geçmiş</dt><dd>${esc(age)} · toplam ${d.timesSeen} kez</dd>
      <dt>Seçim</dt><dd>${d.candidates} aday · ağırlık ${d.weight} · olasılık %${(d.share * 100).toFixed(1)}</dd>
      <dt>Gevşetilen kısıt</dt><dd>${esc(relaxed)}</dd>
      ${d.rotationOverride ? '<dt>Rotasyon</dt><dd>rotasyon dışı soru (geliştirici testi)</dd>' : ''}
    </dl>
  </aside>`;
}
