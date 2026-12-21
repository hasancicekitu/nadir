// Results screen: score count-up, rank, dive log, deepest answer, tier bars, stats, round list.

import { TIERS } from '../../config.js';
import { esc, statHTML, tierBadge, fmtSeconds, diveLogPoints, shareText } from '../format.js';

const ZONE_FILL = ['rgb(64 160 190 / .30)', 'rgb(40 120 160 / .26)', 'rgb(20 80 130 / .28)', 'rgb(12 46 90 / .38)', 'rgb(8 24 54 / .52)', 'rgb(4 10 26 / .75)'];

function drawDiveLog(svg, rounds) {
  const w = Math.max(svg.clientWidth, 260);
  const h = svg.clientHeight || 240;
  const pad = { l: 104, r: 14, t: 14, b: 22 };
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const ih = h - pad.t - pad.b;
  let out = '';
  TIERS.forEach((t, i) => {
    const y = pad.t + (i / TIERS.length) * ih;
    out += `<rect x="0" y="${y}" width="${w}" height="${ih / TIERS.length}" fill="${ZONE_FILL[i]}"/>`;
    out += `<line class="grid" x1="0" x2="${w}" y1="${y}" y2="${y}"/>`;
    out += `<text class="zone-l" x="8" y="${y + 15}" style="fill:${t.color}">${esc(t.name)}</text>`;
  });
  const pts = diveLogPoints(rounds, w, h, pad);
  if (pts.length) {
    const d = `M${pad.l - 6} ${pad.t} ` + pts.map((p) => `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    out += `<path class="path" d="${d}"/>`;
    pts.forEach((p, i) => {
      out += p.timeout
        ? `<circle cx="${p.x}" cy="${p.y}" r="5" style="fill:#010810;stroke:var(--danger);stroke-width:1.5"/>`
        : `<circle cx="${p.x}" cy="${p.y}" r="6" style="fill:var(--t${p.tier});filter:drop-shadow(0 0 6px var(--t${p.tier}))"/>`;
      if (pts.length <= 20) out += `<text x="${p.x}" y="${h - 6}" text-anchor="middle" style="fill:var(--ink-3);font:600 11px var(--sans)">${i + 1}</text>`;
    });
  }
  svg.innerHTML = out;
}

export function createResultsScreen({ onAgain, onHome, onShare = null }) {
  const $ = (id) => document.getElementById(id);
  let summary = null;
  let ro = null;

  $('btn-again').addEventListener('click', () => onAgain(summary.mode));
  $('btn-home').addEventListener('click', onHome);
  $('btn-share').addEventListener('click', async () => {
    if (onShare) return onShare(summary); // beta: no answers unless the player asks, plus the game link
    const text = shareText(summary);
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch { /* fall through */ }
    if (!ok) {
      const ta = Object.assign(document.createElement('textarea'), { value: text });
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
    }
    $('res-copied').textContent = ok ? 'Sonuç panoya kopyalandı.' : 'Kopyalanamadı.';
  });

  return {
    show(s, { reduced }) {
      summary = s;
      const n = s.rounds.length;
      $('res-mode').textContent = s.mode === 'classic' ? (s.length && s.length !== 7 ? `Klasik dalış · ${n} soru` : 'Klasik dalış') : `Sonsuz dalış · ${n} soru`;
      $('res-max').textContent = ` / ${s.maxScore}`;
      $('res-rank').textContent = s.rank.title;
      $('res-rank').classList.remove('in');
      $('res-line').textContent = s.rank.line;
      $('res-copied').textContent = '';

      // Score count-up, then the rank title fades in.
      const out = $('res-score');
      if (reduced || !s.score) {
        out.textContent = s.score;
        requestAnimationFrame(() => $('res-rank').classList.add('in'));
      } else {
        const t0 = performance.now(), dur = 1200;
        const step = (t) => {
          const k = Math.min((t - t0) / dur, 1);
          out.textContent = Math.round(s.score * (1 - (1 - k) ** 3));
          if (k < 1) requestAnimationFrame(step);
          else $('res-rank').classList.add('in');
        };
        out.textContent = '0';
        requestAnimationFrame(step);
      }

      // Dive log, redrawn on resize.
      const svg = $('res-dive');
      if (ro) ro.disconnect();
      ro = new ResizeObserver(() => drawDiveLog(svg, s.rounds));
      ro.observe(svg);
      drawDiveLog(svg, s.rounds);

      // Deepest answer.
      const d = s.deepest;
      $('res-deep').innerHTML = d
        ? `<h3>En derin cevabın</h3>${tierBadge(d.tier)}<p class="ans">${esc(d.answer.text)}</p>
           <p class="dq">${esc(d.question.prompt)}</p>
           <p class="dq">${d.pct == null ? 'Tahmin' : 'Popülerlik'} ${statHTML(d)} · ${d.total} cevap arasında en nadir ${d.rarityRank}.</p>`
        : `<h3>En derin cevabın</h3><p class="dq">Bu dalışta doğru cevap yok. Bir dahakine en az bir cevap yakala.</p>`;

      // Tier bars (and timeouts).
      const max = Math.max(1, ...TIERS.map((t) => s.tierCounts.get(t.id) || 0), s.timeouts);
      const row = (label, count, attr) =>
        `<div ${attr}><span>${label}</span><span class="track"><span class="fill" style="width:${(100 * count) / max}%"></span></span><em>${count}</em></div>`;
      $('res-tiers').innerHTML = TIERS.slice().reverse()
        .map((t) => row(esc(t.name), s.tierCounts.get(t.id) || 0, `data-tier="${t.id}"`)).join('')
        + row('Süre doldu', s.timeouts, 'style="--tc: var(--danger)"');

      $('res-stats').innerHTML = `
        <div class="panel"><b>${s.correct}/${n}</b><span>doğru</span></div>
        <div class="panel"><b>${fmtSeconds(s.avgMs)}</b><span>ortalama süre</span></div>
        <div class="panel"><b>${fmtSeconds(s.totalMs)}</b><span>toplam süre · eşitlikte az olan kazanır</span></div>`;

      $('res-rounds').innerHTML = s.rounds.map((r) => `
        <li>
          <span class="rq">${esc(r.question.prompt)}</span>
          ${r.result === 'correct' ? `<span class="ra">${esc(r.answer.text)}</span>` : '<span class="ra none">Süre doldu</span>'}
          <span class="rp">${r.tier ? tierBadge(r.tier) : ''}<b>${r.points}</b></span>
        </li>`).join('');
    },
    hide() { if (ro) { ro.disconnect(); ro = null; } },
  };
}
