// Turkish comparison report (markdown) built from simulation results. Every number in it
// comes from the engine output; nothing is typed in by hand.

import { TIERS } from './engine.mjs';
import { PARAMS } from './parameters.mjs';

const TN = Object.fromEntries(TIERS.map((t) => [t.id, t.name]));
const tn = (id) => (id ? TN[id] : '—');
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '—');
const f1 = (x) => (x == null ? '—' : (Math.round(x * 10) / 10).toString());
const LV = { high: 'yüksek', medium: 'orta', low: 'düşük', insufficient: 'yetersiz' };
const PN = { youthTR: 'Genç', domesticTR: 'TR', international: 'Ulusl.', currentMedia: 'Güncel', longTerm: 'Uzun dön.', socialVideo: 'Sosyal', internetPop: 'İnternet/pop', recency: 'Yakınlık', domain: 'Alan' };
const FLAG = {
  'conflicting-signals': 'çelişen sinyaller', 'narrow-evidence': 'dar kanıt', 'legacy-youth-gap': 'efsane/genç vekil kör nokta',
  'open-spell-suspect': 'kapanmamış kulüp kaydı şüphesi', 'derived-start': 'başlangıç doğumdan türetildi', 'stale-social': 'eski takipçi verisi',
  'presence-only-social': 'yalnız hesap varlığı', 'ambiguous-link': 'belirsiz eşleşme', unlinked: 'eşleşme yok',
};
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

function ranks(xs) { const o = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = new Array(xs.length); let i = 0; while (i < o.length) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2; i = j + 1; } return r; }
export function spearman(a, b) {
  const n = a.length; if (n < 3) return null;
  const ra = ranks(a), rb = ranks(b), ma = ra.reduce((x, y) => x + y, 0) / n, mb = rb.reduce((x, y) => x + y, 0) / n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) { num += (ra[i] - ma) * (rb[i] - mb); da += (ra[i] - ma) ** 2; db += (rb[i] - mb) ** 2; }
  return da && db ? Math.round((100 * num) / Math.sqrt(da * db)) / 100 : null;
}
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };

export function buildReport({ results, model, stability, sensitivity, examples, engineProposals, registry }) {
  const bank = results.filter((r) => r.origin === 'bank');
  const pipe = results.filter((r) => r.origin === 'pipeline');
  const est = (r) => r.estimate?.tier != null;
  const out = [];
  out.push(`# Nadir v0.2 nadirlik motoru: karşılaştırma tablosu (otomatik)`);
  out.push(`Model ${model.modelVersion} (hash ${model.hash}), veri tarihi ${model.asOf}. Tüm katsayılar ve eşikler **deneysel**; oyuncu verisiyle kalibre edilmedi. Bu dosya \`node rarity/cli.mjs simulate\` ile yeniden üretilir.`);

  // ---------------------------------------------------------------- coverage overview
  out.push(`\n## 1. Kapsam`);
  const cats = [...new Set(bank.map((r) => r.questionId.split('-')[0]))];
  const byCat = cats.map((c) => {
    const xs = bank.filter((r) => r.questionId.split('-')[0] === c);
    return [c, xs.length, xs.filter((r) => r.recognition).length, xs.filter(est).length];
  });
  out.push(table(['Banka ön eki', 'Cevap', 'Varlığa bağlı', 'Tahmin üretilen'], byCat.map((r) => [r[0], r[1], r[2], r[3]])));
  out.push(`\nBanka: ${bank.length} cevap, ${bank.filter((r) => r.recognition).length} tanesi Wikidata varlığına bağlı (pilot sondası, 15 soru), ${bank.filter(est).length} tanesine tahmin üretildi. Bağlı olmayan ${bank.filter((r) => !r.recognition).length} cevap (iller, yerler, nesneler, yemekler, doğa…) için **yetersiz kanıt**: motor değer uydurmaz, editör değeri geçerli kalır.`);
  out.push(`Pipeline adayları: ${pipe.length} (yayımlanmamış), ${pipe.filter(est).length} tanesine tahmin üretildi.`);

  // ---------------------------------------------------------------- per question comparison
  out.push(`\n## 2. Mevcut ve önerilen kademeler (soru bazında)`);
  out.push(`Aynı/±1/fark/ρ yalnızca editör değeri olan banka cevaplarında hesaplanır. "Aynı" = tahmini kademe editör kademesiyle aynı; "±1" = en çok bir kademe fark. Ortanca fark < 0: motor cevabı editörden **daha yaygın** görüyor. ρ = tanınırlık endeksi ile editör yüzdesi arasındaki Spearman sıra korelasyonu (sıra uyumu; düzeyden bağımsız).`);
  const qids = [...new Set(results.filter((r) => model.questionProfiles[r.questionId]).map((r) => r.questionId))];
  const qrows = qids.map((q) => {
    const xs = results.filter((r) => r.questionId === q);
    const e = xs.filter(est);
    const withEd = e.filter((r) => r.editorial);
    const d = withEd.map((r) => r.estimate.tier - r.editorial.tier);
    const rho = spearman(withEd.map((r) => r.recognition.target.index), withEd.map((r) => r.editorial.pop));
    return [q, model.questionProfiles[q], xs.filter((r) => r.origin === 'bank').length, xs.filter((r) => r.origin === 'pipeline').length, e.length,
      withEd.length ? pct(d.filter((x) => x === 0).length, withEd.length) : '—',
      withEd.length ? pct(d.filter((x) => Math.abs(x) <= 1).length, withEd.length) : '—',
      withEd.length ? median(d) : '—', rho ?? '—'];
  });
  out.push(table(['Soru', 'Profil', 'Banka', 'Aday', 'Tahmin', 'Aynı', '±1', 'Ortanca fark', 'ρ'], qrows));
  const allEd = bank.filter((r) => est(r));
  const pts = (rs, f) => rs.reduce((a, r) => a + f(r), 0);
  out.push(`\nTahmin üretilen ${allEd.length} banka cevabında ortalama puan: editör ${f1(pts(allEd, (r) => r.editorial.points) / (allEd.length || 1))}, motor ${f1(pts(allEd, (r) => r.estimate.points) / (allEd.length || 1))} (puan tablosu değişmedi: ${TIERS.map((t) => `${t.name} ${t.points}`).join(', ')}).`);

  // ---------------------------------------------------------------- examples
  out.push(`\n## 3. Örnek cevaplar`);
  out.push(`Endeks 0-100 (hedef kitle tanınırlığı, deneysel). [alt-üst] = eksik parametreler 0 ya da 1 olsaydı. Katkılar endeks puanıdır.`);
  for (const g of examples.groups) {
    const rows = g.items.map(([q, text]) => {
      const r = results.find((x) => x.questionId === q && x.text === text);
      if (!r) return [text, q, '—', '—', '—', '—', 'bankada/adaylarda yok', ''];
      if (!r.recognition) return [text, q, r.editorial ? `${tn(r.editorial.tier)} (${r.editorial.pop}%)` : 'yayımlanmamış', '—', '**yetersiz kanıt**', LV[r.confidence.level], r.confidence.flags.map((x) => FLAG[x] ?? x).join(', '), ''];
      const t = r.recognition.target;
      const top = Object.entries(t.contributions).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${PN[k]} ${f1(v)}`).join(', ');
      return [text, q, r.editorial ? `${tn(r.editorial.tier)} (${r.editorial.pop}%)` : 'yayımlanmamış', `${f1(t.index)} [${f1(t.lower)}-${f1(t.upper)}]`,
        r.estimate.tier ? `${tn(r.estimate.tier)}${r.estimate.capped ? ' (tavan)' : ''}` : '**yetersiz kanıt**', `${LV[r.confidence.level]} ${r.confidence.score}`,
        [...r.confidence.flags.map((x) => FLAG[x] ?? x), ...r.confidence.missing.map((x) => `eksik: ${PN[x]}`)].join(', '), top];
    });
    out.push(`\n**${g.label}**\n`);
    out.push(table(['Cevap', 'Soru', 'Editör', 'Endeks', 'Tahmin', 'Güven', 'Bayraklar / eksik', 'En büyük katkılar'], rows));
  }

  // ---------------------------------------------------------------- contributions
  out.push(`\n## 4. Parametre katkıları (profil bazında ortalama endeks puanı)`);
  const profiles = [...new Set(results.filter((r) => r.recognition).map((r) => r.profile))];
  out.push(table(['Profil', 'n', ...PARAMS.map((k) => PN[k])], profiles.map((p) => {
    const xs = results.filter((r) => r.profile === p && r.recognition && r.recognition.target.index != null);
    return [p, xs.length, ...PARAMS.map((k) => (model.profiles[p].target[k] ? f1(xs.reduce((a, r) => a + (r.recognition.target.contributions[k] ?? 0), 0) / (xs.length || 1)) : '·'))];
  })));

  // ---------------------------------------------------------------- coverage of parameters
  out.push(`\n## 5. Sinyal kapsamı ve eksik sinyaller (ölçülen parametre oranı)`);
  out.push(`"·" = profilde ağırlığı yok. Eksik parametre **sıfır sayılmaz**: ağırlığı ölçülen parametrelere dağıtılır, eksik ağırlık güveni düşürür ve [alt-üst] aralığını genişletir.`);
  out.push(table(['Profil', 'n', ...PARAMS.map((k) => PN[k])], profiles.map((p) => {
    const xs = results.filter((r) => r.profile === p && r.recognition);
    return [p, xs.length, ...PARAMS.map((k) => (model.profiles[p].target[k] ? pct(xs.filter((r) => r.recognition.params[k].status === 'measured').length, xs.length) : '·'))];
  })));
  out.push(`\nHiç bağlanmamış kaynaklar (her cevapta "yok"): Wikimedia sayfa görüntüleme (proje kararıyla kapalı), Google Trends, YouTube istatistikleri, müzik platformları. İnternet/pop parametresi yalnızca tarihî kişilerde ekran uyarlaması sondasından ölçülebiliyor.`);

  // ---------------------------------------------------------------- confidence
  out.push(`\n## 6. Güven dağılımı`);
  const lv = ['high', 'medium', 'low', 'insufficient'];
  const groups = [['Banka (bağlı)', bank.filter((r) => r.recognition)], ...['spor-futbolcu', 'sin-pixar', 'muz-grammy'].map((q) => [`Aday: ${q}`, pipe.filter((r) => r.questionId === q)])];
  out.push(table(['Grup', 'n', ...lv.map((l) => LV[l])], groups.map(([n, xs]) => [n, xs.length, ...lv.map((l) => xs.filter((r) => r.confidence.level === l).length)])));
  const flagCount = {};
  for (const r of results.filter((x) => x.recognition)) for (const fl of r.confidence.flags) flagCount[fl] = (flagCount[fl] ?? 0) + 1;
  out.push(`\nBayrak sayıları: ${Object.entries(flagCount).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${FLAG[k] ?? k} ${v}`).join(', ')}.`);
  out.push(`Düşük güven tavanı: düşük güvenli tahmin en fazla ${TN[model.confidence.maxTierByLevel.low]}, orta güvenli en fazla ${TN[model.confidence.maxTierByLevel.medium]} olabilir; kademe her zaman ihtiyatlı endeksten (eksik ağırlık kadar yukarı kaydırılmış) seçilir. Tavana takılan tahmin: ${results.filter((r) => r.estimate?.capped).length}.`);

  // ---------------------------------------------------------------- tier distribution
  out.push(`\n## 7. Kademe dağılımı`);
  const dist = (xs, f) => TIERS.map((t) => xs.filter((r) => f(r) === t.id).length);
  const be = bank.filter(est);
  out.push(table(['Küme', ...TIERS.map((t) => t.name), 'Tahmin yok'], [
    ['Banka (tahminli cevaplar), editör', ...dist(be, (r) => r.editorial.tier), '—'],
    ['Banka (tahminli cevaplar), motor', ...dist(be, (r) => r.estimate.tier), '—'],
    ...['spor-futbolcu', 'sin-pixar', 'muz-grammy'].map((q) => { const xs = pipe.filter((r) => r.questionId === q); return [`Aday ${q}, motor`, ...dist(xs, (r) => r.estimate?.tier), xs.filter((r) => !est(r)).length]; }),
  ]));
  out.push(`\nToplamlar %100'e normalize edilmez; her cevap bağımsız değerlendirilir.`);

  // ---------------------------------------------------------------- disagreements
  out.push(`\n## 8. Editör değerleriyle büyük ayrışmalar (≥3 kademe, güven orta/yüksek)`);
  const big = bank.filter((r) => est(r) && ['high', 'medium'].includes(r.confidence.level) && Math.abs(r.estimate.tier - r.editorial.tier) >= 3)
    .sort((a, b) => Math.abs(b.estimate.tier - b.editorial.tier) - Math.abs(a.estimate.tier - a.editorial.tier) || a.questionId.localeCompare(b.questionId));
  out.push(`Toplam ${big.length}: motor daha yaygın görüyor ${big.filter((r) => r.estimate.tier < r.editorial.tier).length}, motor daha nadir görüyor ${big.filter((r) => r.estimate.tier > r.editorial.tier).length}.\n`);
  out.push(table(['Cevap', 'Soru', 'Editör', 'Motor', 'Endeks', 'Güven', 'Bayraklar'], big.slice(0, 40).map((r) => [r.text, r.questionId, `${tn(r.editorial.tier)} ${r.editorial.pop}%`, tn(r.estimate.tier), f1(r.recognition.target.index), LV[r.confidence.level], r.confidence.flags.map((x) => FLAG[x] ?? x).join(', ')])));
  if (big.length > 40) out.push(`\n(+${big.length - 40} satır \`rarity/out/simulation.json\` içinde)`);

  // ---------------------------------------------------------------- stability
  out.push(`\n## 9. Kararlılık testleri`);
  out.push(`Temel küme: ${stability.items} bağlı banka cevabı. Değişen = sonucu (endeks, parametreler, güven, kademe) değişen mevcut cevap sayısı.`);
  out.push(table(['Test', 'Değişen'], [
    ...stability.expansion.map((e) => [`+${e.added} cevap eklendi`, e.changed]),
    ...stability.order.map((e) => [`Sıra karıştırma (tohum ${e.seed})`, e.changed]),
    ...stability.batch.map((e) => [`Parti boyu ${e.size}`, e.changed]),
  ]));
  out.push(`\nKatsayı duyarlılığı (kararlılık şartı değil; deneysel katsayıların ne kadar önemli olduğunu gösterir): ağırlıklar ±%50 rastgele (${sensitivity.weightDraws} çekiliş) → tahminlerin ${pct(Math.round(sensitivity.weightTierChangeShare * 1000), 1000)}'inde kademe değişti. Eşikler ±${sensitivity.thresholdShift} puan → ${sensitivity.thresholdUp} / ${sensitivity.thresholdDown} tahmin (toplam ${sensitivity.estimated}) kademe değiştirdi.`);

  // ---------------------------------------------------------------- unfair examples
  out.push(`\n## 10. Haksız olabilecek örnekler (kural tabanlı tarama)`);
  const generous = bank.filter((r) => est(r) && r.editorial.tier >= 5 && r.estimate.tier <= 2 && r.confidence.level !== 'low');
  out.push(`**a) Editör çok nadir (Abis/Hadal), motor yaygın (Yüzey/Resif) görüyor:** kolay cevaba yüksek puan riski. ${generous.length} cevap: ${generous.slice(0, 25).map((r) => `${r.text} (${r.questionId}, ${r.editorial.pop}%)`).join('; ')}${generous.length > 25 ? '…' : ''}.`);
  const harsh = bank.filter((r) => est(r) && r.editorial.tier <= 2 && r.estimate.tier >= 4);
  out.push(`\n**b) Editör yaygın, motor nadir görüyor:** motorun kör noktası olabilir. ${harsh.length} cevap: ${harsh.slice(0, 25).map((r) => `${r.text} (${r.questionId}; ${r.confidence.flags.map((x) => FLAG[x] ?? x).join(', ') || 'bayrak yok'})`).join('; ')}.`);
  const legacy = results.filter((r) => r.confidence.flags.includes('legacy-youth-gap'));
  out.push(`\n**c) Efsane/genç vekil kör noktası** (etkinliği 2012 öncesi bitmiş ama geniş belgelenmiş; genç pencere vekili sıfır): ${legacy.length} cevap, örn. ${legacy.slice(0, 15).map((r) => r.text).join(', ')}.`);
  const open = results.filter((r) => r.confidence.flags.includes('open-spell-suspect'));
  out.push(`\n**d) Kapanmamış kulüp kaydı şüphesi** (yaşına göre emekli olması beklenen ama Wikidata'da açık dönem): ${open.length}, örn. ${open.slice(0, 12).map((r) => r.text).join(', ')}.`);
  const noData = results.filter((r) => model.questionProfiles[r.questionId] && !est(r));
  out.push(`\n**e) Veri olmadığı için tahmin üretilemeyen** profilli cevaplar: ${noData.length} (Grammy adaylarının tamamı dahil). Bunlara motor nadirlik ödülü vermez; editör/oyuncu verisi gerekir.`);

  // ---------------------------------------------------------------- experimental vs measured
  out.push(`\n## 11. Deneysel tahmin ve ölçülmüş oyuncu verisi`);
  const obs = results.filter((r) => r.observed?.status === 'measured');
  out.push(table(['Nicelik', 'Kaynak', 'Durum'], [
    ['Tanınırlık endeksi (hedef / genel)', 'Wikidata, Türkçe Vikipedi varlığı, takipçi anlık görüntüsü, ekran uyarlaması', 'deneysel tahmin'],
    ['Tahmini nadirlik kademesi', 'endeks + deneysel eşikler + güven tavanı', 'deneysel tahmin, yayımlanmaz'],
    ['Kendiliğinden hatırlama (recall)', '—', 'ölçülmedi'],
    ['Oyunda gözlenen cevap sıklığı', '`rarity/observed/<soru>.json`', `${obs.length} cevapta ölçüm var`],
    ['Editör yüzdesi (pop)', 'banka', 'mevcut değer, korunuyor'],
  ]));
  out.push(`\nYeniden kalibrasyon: uygulanmış sürüm ${registry.applied.length ? registry.applied.join(', ') : 'yok'}. Motor önerisi önizlemesi (güven yüksek, ≥${model.recalibration.engineProposal.minTierGap} kademe fark): ${engineProposals.length} değişiklik; uygulanmadı, \`propose\` ile yazılıp insan onayıyla \`apply\` edilebilir.`);
  return out.join('\n') + '\n';
}
