#!/usr/bin/env node
// Before/after comparison for the recognition-data enrichment (Turkish markdown).
//
//   node rarity/enrich/compare.mjs
//
// before   rarity/out/baseline-3e46c83.json  committed engine (exp.1), pilot data only
// ablation rarity/out/noenrich.json          current engine (exp.2) without enriched data
// after    rarity/out/simulation.json        current engine with enriched data
// Writes rarity/out/zenginlestirme.md. Every number comes from those files.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { ROOT, TIERS } from '../core/engine.mjs';
import { assertWritable } from '../core/recalibration.mjs';

const OUT = path.join(ROOT, 'rarity/out');
const read = (f) => JSON.parse(readFileSync(path.join(OUT, f), 'utf8'));
// All inputs are regenerable and untracked; say how to make a missing one instead of crashing.
const HOW = {
  'rarity/out/baseline-3e46c83.json': 'git worktree add ../nadir-3e46c83 3e46c83 && cp -r pipeline/out pipeline/content ../nadir-3e46c83/pipeline/ && (cd ../nadir-3e46c83 && node rarity/cli.mjs simulate) && cp ../nadir-3e46c83/rarity/out/simulation.json rarity/out/baseline-3e46c83.json   (the untracked pipeline state is copied so both runs see the same candidates)',
  'rarity/out/simulation.json': 'node rarity/cli.mjs simulate',
  'rarity/enriched/links.json': 'NODE_USE_ENV_PROXY=1 node rarity/enrich/run.mjs link',
  'rarity/enriched/entities.json': 'NODE_USE_ENV_PROXY=1 node rarity/enrich/run.mjs facts views',
};
const missing = Object.keys(HOW).filter((f) => !existsSync(path.join(ROOT, f)));
if (missing.length) {
  console.error('compare: missing inputs (regenerable, not tracked):');
  for (const f of missing) console.error(`  ${f}\n    ${HOW[f]}`);
  process.exit(1);
}
const before = read('baseline-3e46c83.json');
const ablation = existsSync(path.join(OUT, 'noenrich.json')) ? read('noenrich.json') : null;
const after = read('simulation.json');
const links = JSON.parse(readFileSync(path.join(ROOT, 'rarity/enriched/links.json'), 'utf8'));
const ents = JSON.parse(readFileSync(path.join(ROOT, 'rarity/enriched/entities.json'), 'utf8'));

const TN = Object.fromEntries(TIERS.map((t) => [t.id, t.name]));
const key = (r) => `${r.origin}|${r.questionId}|${r.index ?? ''}|${r.text}`;
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '—');
const table = (h, rows) => [`| ${h.join(' | ')} |`, `|${h.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
const est = (r) => r?.estimate?.tier != null;
const LV = ['high', 'medium', 'low', 'insufficient'];
const LVT = { high: 'yüksek', medium: 'orta', low: 'düşük', insufficient: 'yetersiz' };
const runs = [['Önce (exp.1, pilot verisi)', before], ...(ablation ? [['Yeni motor, zenginleştirme yok', ablation]] : []), ['Sonra (yeni motor + zenginleştirme)', after]];
const groupOf = (r) => (r.origin === 'pipeline' ? `aday:${r.questionId}` : r.questionId.split('-')[0]);
const out = [];
out.push('# Tanınırlık verisi zenginleştirme: önce / sonra (otomatik)');
out.push(`Önce: model ${before.modelVersion}; sonra: model ${after.modelVersion} (${after.modelHash}). Veri tarihi ${after.asOf}. Sayfa görüntüleme penceresi ${ents.viewsWindow ? `${ents.viewsWindow.start}–${ents.viewsWindow.end}` : '—'}. \`node rarity/enrich/compare.mjs\` ile yeniden üretilir.`);

// ------------------------------------------------------------------ 1. coverage
out.push('\n## 1. Kapsam: önce ve sonra');
const cov = (res, f) => { const xs = res.results.filter(f); return [xs.length, xs.filter((r) => r.recognition).length, xs.filter(est).length]; };
const covRows = [];
for (const [label, f] of [['Banka', (r) => r.origin === 'bank'], ['Aday: spor-futbolcu', (r) => r.questionId === 'spor-futbolcu' && r.origin === 'pipeline'], ['Aday: sin-pixar', (r) => r.questionId === 'sin-pixar'], ['Aday: muz-grammy', (r) => r.questionId === 'muz-grammy']]) {
  const row = [label];
  for (const [, res] of runs) { const [n, l, e] = cov(res, f); row.push(`${l} / ${e} (${pct(e, n)})`); }
  row.splice(1, 0, cov(after, f)[0]);
  covRows.push(row);
}
out.push('Hücre: bağlı varlık / tahmin üretilen (tahmin oranı).\n');
out.push(table(['Küme', 'Cevap', ...runs.map((r) => r[0])], covRows));

out.push('\n### Kategori bazında (banka)');
const cats = [...new Set(after.results.filter((r) => r.origin === 'bank').map(groupOf))];
out.push(table(['Kategori', 'Cevap', 'Bağlı önce', 'Bağlı sonra', 'Tahmin önce', 'Tahmin sonra', 'Yüksek+orta güven sonra'], cats.map((c) => {
  const b = before.results.filter((r) => r.origin === 'bank' && groupOf(r) === c);
  const a = after.results.filter((r) => r.origin === 'bank' && groupOf(r) === c);
  return [c, a.length, b.filter((r) => r.recognition).length, a.filter((r) => r.recognition).length, b.filter(est).length, a.filter(est).length,
    a.filter((r) => ['high', 'medium'].includes(r.confidence.level)).length];
})));

// ------------------------------------------------------------------ 2. confidence
out.push('\n## 2. Güven dağılımı');
const confRows = [];
for (const [label, f] of [['Banka', (r) => r.origin === 'bank'], ['Aday: spor-futbolcu', (r) => r.questionId === 'spor-futbolcu' && r.origin === 'pipeline'], ['Aday: sin-pixar', (r) => r.questionId === 'sin-pixar'], ['Aday: muz-grammy', (r) => r.questionId === 'muz-grammy']]) {
  for (const [rl, res] of [['önce', before], ['sonra', after]]) {
    const xs = res.results.filter(f);
    confRows.push([`${label} (${rl})`, ...LV.map((l) => xs.filter((r) => r.confidence.level === l).length)]);
  }
}
out.push(table(['Küme', ...LV.map((l) => LVT[l])], confRows));
const flags = {};
for (const r of after.results) for (const fl of r.confidence.flags) flags[fl] = (flags[fl] ?? 0) + 1;
out.push(`\nSonra bayrak sayıları: ${Object.entries(flags).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}.`);

// ------------------------------------------------------------------ 3. tier changes
out.push('\n## 3. Tahmini kademe değişimleri');
const bMap = new Map(before.results.map((r) => [key(r), r]));
const both = after.results.filter((r) => est(r) && est(bMap.get(key(r))));
const d = both.map((r) => r.estimate.tier - bMap.get(key(r)).estimate.tier);
out.push(`Önce ve sonra tahmini olan ${both.length} cevap: aynı ${d.filter((x) => x === 0).length}, daha yaygın ${d.filter((x) => x < 0).length}, daha nadir ${d.filter((x) => x > 0).length} (≥2 kademe: ${d.filter((x) => Math.abs(x) >= 2).length}). Yeni tahmin: ${after.results.filter((r) => est(r) && !est(bMap.get(key(r)))).length}. Tahmini kaybolan: ${after.results.filter((r) => !est(r) && est(bMap.get(key(r)))).length}.\n`);
out.push(table(['Önce \\ Sonra', ...TIERS.map((t) => t.name)], TIERS.map((t) => [t.name, ...TIERS.map((u) => both.filter((r) => bMap.get(key(r)).estimate.tier === t.id && r.estimate.tier === u.id).length)])));
const lost = after.results.filter((r) => !est(r) && est(bMap.get(key(r))));
if (lost.length) out.push(`\nTahmini kaybolanlar (ilk 20): ${lost.slice(0, 20).map((r) => `${r.text} (${r.questionId}: ${r.confidence.flags.join(', ') || r.estimate.reason})`).join('; ')}.`);
const editorial = after.results.filter((r) => r.origin === 'bank' && est(r));
const ed = editorial.map((r) => r.estimate.tier - r.editorial.tier);
out.push(`\nSonra, tahmini olan ${editorial.length} banka cevabında editörle: aynı ${ed.filter((x) => x === 0).length} (${pct(ed.filter((x) => x === 0).length, ed.length)}), ±1 ${ed.filter((x) => Math.abs(x) <= 1).length} (${pct(ed.filter((x) => Math.abs(x) <= 1).length, ed.length)}), motor daha yaygın ${ed.filter((x) => x < 0).length}, motor daha nadir ${ed.filter((x) => x > 0).length}.`);
out.push(table(['Küme', ...TIERS.map((t) => t.name)], [
  ['Editör (tahminli banka cevapları)', ...TIERS.map((t) => editorial.filter((r) => r.editorial.tier === t.id).length)],
  ['Motor sonra', ...TIERS.map((t) => editorial.filter((r) => r.estimate.tier === t.id).length)],
]));

// ------------------------------------------------------------------ 4. linking
out.push('\n## 4. Varlık bağlama');
const L = Object.values(links.questions).flat();
const st = {}; for (const r of L) st[r.status] = (st[r.status] ?? 0) + 1;
out.push(`Banka ${L.length} cevap: ${Object.entries(st).map(([k, v]) => `${k} ${v}`).join(', ')}.`);
const withPilot = L.filter((r) => r.pilotQid !== undefined);
const same = withPilot.filter((r) => r.pilotQid && r.qid === r.pilotQid).length;
const changed = withPilot.filter((r) => r.pilotQid && r.qid && r.qid !== r.pilotQid);
const gained = withPilot.filter((r) => !r.pilotQid && r.qid);
const dropped = withPilot.filter((r) => r.pilotQid && !r.qid);
out.push(`Pilot sondalı 15 soruda (${withPilot.length} cevap): aynı varlık ${same}, farklı varlık ${changed.length}, yeni bağlanan ${gained.length}, bağı kaldırılan ${dropped.length}.`);
if (changed.length) out.push(`\nFarklı varlığa bağlananlar: ${changed.map((r) => `${r.text} ${r.pilotQid}→${r.qid} (${r.status})`).join('; ')}.`);
if (gained.length) out.push(`\nYeni bağlananlar: ${gained.map((r) => `${r.text} → ${r.qid}`).join('; ')}.`);
if (dropped.length) out.push(`\nBağı kaldırılanlar (kanıt yetmedi): ${dropped.map((r) => `${r.text} (${r.reasons[0]})`).join('; ')}.`);
const byQ = Object.entries(links.questions).map(([q, rows]) => [q, rows.length, rows.filter((r) => r.qid).length, rows.filter((r) => r.status === 'ambiguous' || r.status === 'untyped').length]).sort((a, b) => a[2] / a[1] - b[2] / b[1]);
out.push('\nEn düşük bağlanma oranlı 15 soru:\n');
out.push(table(['Soru', 'Cevap', 'Bağlı', 'Belirsiz/tipsiz'], byQ.slice(0, 15).map((r) => [r[0], r[1], `${r[2]} (${pct(r[2], r[1])})`, r[3]])));

// ------------------------------------------------------------------ 5. named cases
out.push('\n## 5. Adı geçen sorunlu bağlar');
const named = [['muz-pop', 'Tarkan'], ['muz-rock', 'Duman'], ['gun-market', 'Migros'], ['gun-giyim', 'LC Waikiki'], ['gun-gida', 'Eti']];
out.push(table(['Cevap', 'Pilot bağı', 'Yeni bağ', 'Durum', 'Önce', 'Sonra', 'Güven sonra'], named.map(([q, t]) => {
  const l = links.questions[q].find((r) => r.text === t);
  const b = before.results.find((r) => r.questionId === q && r.text === t);
  const a = after.results.find((r) => r.questionId === q && r.text === t);
  const show = (r) => (est(r) ? `${TN[r.estimate.tier]} (${r.recognition.target.index})` : 'yetersiz kanıt');
  return [t, l.pilotQid ?? 'yok', l.qid ?? 'yok', `${l.status}: ${l.reasons[0]}`, show(b), show(a), `${LVT[a.confidence.level]} ${a.confidence.score}`];
})));

// ------------------------------------------------------------------ 6. sources
out.push('\n## 6. Erişilen gerçek veri kaynakları');
const E = Object.values(ents.entities);
const vs = { tr: {}, en: {} };
for (const e of E) for (const w of ['tr', 'en']) { const s = e.views?.[w]?.status ?? (e[w + 'Title'] ? 'not-fetched' : 'no-article'); vs[w][s] = (vs[w][s] ?? 0) + 1; }
const cnt = (f) => E.filter(f).length;
out.push(table(['Kaynak', 'Ne alındı', 'Sonuç'], [
  ['Wikidata Query Service (SPARQL)', 'etiket/takma ad eşleme, tür ve bağlam, tarih, takım dönemleri, lig düzeyi, eserler, takipçi', `${E.length} varlık; Türkçe madde ${cnt((e) => e.trTitle)}, İngilizce madde ${cnt((e) => e.enTitle)}`],
  ['Wikimedia Pageviews API (tr.wikipedia)', 'günlük kullanıcı görüntüleme, 730 gün', Object.entries(vs.tr).map(([k, v]) => `${k} ${v}`).join(', ')],
  ['Wikimedia Pageviews API (en.wikipedia)', 'günlük kullanıcı görüntüleme, 730 gün', Object.entries(vs.en).map(([k, v]) => `${k} ${v}`).join(', ')],
  ['Futbolcu takım dönemleri (P54)', 'kulüp, lig düzeyi (P118→P3983), kulüp görünürlüğü, millî takım', `${cnt((e) => e.spells?.length)} varlık; son kulüp lig düzeyi bilinen ${cnt((e) => e.lastClub?.level != null)}`],
  ['Müzik yayınları (P175)', 'eser sayısı, ilk/son yıl, son 5 yıl', `${cnt((e) => e.releases)} varlık`],
  ['Oyunculuk / yönetmenlik (P161, P57)', 'yapım sayısı, ilk/son yıl, son 5 yıl', `${cnt((e) => e.productions)} varlık`],
  ['Kitaplar (P50)', 'eser sayısı ve yılları', `${cnt((e) => e.books)} varlık`],
  ['Tasvirler (P674, P1441)', 'kurgu/ekran eseri sayısı, son yıl', `${cnt((e) => e.portrayals)} varlık`],
  ['Takipçi anlık görüntüsü (P8687)', 'platform içi takipçi', `${cnt((e) => e.followers && Object.keys(e.followers).length)} varlık`],
  ['Wikidata action API (wbsearchentities)', '—', 'kullanılmadı: genel User-Agent ile 429 (rate limit); aşılmadı'],
  ['Google Trends, YouTube, müzik platformları', '—', 'bağlanmadı (ücretsiz, kararlı ve anahtarsız erişim yok)'],
]));

// ------------------------------------------------------------------ 7. examples (selected by rule, not by hand)
const tierTxt = (r) => (est(r) ? `${TN[r.estimate.tier]}${r.estimate.capped ? ' (sınırlı)' : ''}` : 'yetersiz');
const row = (r) => {
  const b = bMap.get(key(r));
  const p = r.recognition?.params ?? {};
  const v = (k) => (p[k]?.status === 'measured' ? p[k].value.toFixed(2) : '—');
  return [r.questionId, r.text, r.editorial ? TN[r.editorial.tier] : '—', b ? tierTxt(b) : '—', tierTxt(r), `${LVT[r.confidence.level]} ${r.confidence.score}`,
    `yurtiçi ${v('domesticTR')}, uluslararası ${v('international')}, güncel ${v('currentMedia')}, alan ${v('domain')}`, r.confidence.flags.join(', ') || '—'];
};
const H = ['Soru', 'Cevap', 'Editör', 'Önce', 'Sonra', 'Güven', 'Başlıca girdiler', 'Bayraklar'];
const bank = after.results.filter((r) => r.origin === 'bank');
out.push('\n## 7. İyileşen örnekler');
out.push('Seçim kuralı: önce tahmini olmayan ya da düşük/yetersiz güvenli olup şimdi yüksek güvenle tahmin edilen ve editör kademesine en çok bir kademe uzak banka cevapları; her kategoriden en yüksek güven puanlı ikisi.\n');
const improved = [];
for (const c of cats) {
  const xs = bank.filter((r) => groupOf(r) === c && r.confidence.level === 'high' && est(r) && Math.abs(r.estimate.tier - r.editorial.tier) <= 1)
    .filter((r) => { const b = bMap.get(key(r)); return !est(b) || ['low', 'insufficient'].includes(b.confidence.level); })
    .sort((a, b) => b.confidence.score - a.confidence.score || a.text.localeCompare(b.text, 'tr'));
  improved.push(...xs.slice(0, 2));
}
out.push(improved.length ? table(H, improved.map(row)) : 'Bu kurala uyan örnek yok.');
out.push('\n## 8. Adaletsiz olabilecek sonuçlar');
out.push('Seçim kuralı: orta ya da yüksek güvenle tahmin edilen ve editör kademesinden en az iki kademe uzak banka cevapları. Fark yönüne göre ayrı listelenir (her biri en büyük fark, sonra en yüksek güven; ilk 15). Editör değeri doğru kabul edilmez; bu liste insan incelemesi içindir.\n');
const far = bank.filter((r) => est(r) && ['high', 'medium'].includes(r.confidence.level) && Math.abs(r.estimate.tier - r.editorial.tier) >= 2);
const sortFar = (a, b) => Math.abs(b.estimate.tier - b.editorial.tier) - Math.abs(a.estimate.tier - a.editorial.tier) || b.confidence.score - a.confidence.score || a.text.localeCompare(b.text, 'tr');
const rarer = far.filter((r) => r.estimate.tier > r.editorial.tier).sort(sortFar);
const commoner = far.filter((r) => r.estimate.tier < r.editorial.tier).sort(sortFar);
out.push(`Motor daha nadir diyor (oyuncu editöre göre fazla puan alır): ${rarer.length} cevap.\n`);
out.push(rarer.length ? table(H, rarer.slice(0, 15).map(row)) : '—');
out.push(`\nMotor daha yaygın diyor (oyuncu editöre göre az puan alır): ${commoner.length} cevap.\n`);
out.push(commoner.length ? table(H, commoner.slice(0, 15).map(row)) : '—');
const byFlag = (fl) => bank.filter((r) => est(r) && r.confidence.flags.includes(fl));
out.push(`\nBilinen kör noktalar: legacy-youth-gap ${byFlag('legacy-youth-gap').length} cevap (aktifliği gençlik penceresinden önce bitmiş ama hâlâ çok bilinen kişiler), conflicting-signals ${byFlag('conflicting-signals').length}, presence-only-wiki ${byFlag('presence-only-wiki').length} (Türkçe madde var, okunma verisi yok).`);

writeFileSync(assertWritable(path.join(OUT, 'zenginlestirme.md')), out.join('\n') + '\n');
console.log('wrote rarity/out/zenginlestirme.md');
