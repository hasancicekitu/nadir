// Markdown reports for a reviewer. Every number says where it comes from.

const fmt = (n, d = 0) => (n === null || n === undefined || Number.isNaN(n) ? '—' : Number(n).toLocaleString('tr-TR', { maximumFractionDigits: d }));
const cell = (s) => String(s ?? '—').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const table = (head, rows) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');

export function countBy(xs, f) {
  const m = {};
  for (const x of xs) { const k = f(x); m[k] = (m[k] || 0) + 1; }
  return m;
}

export function questionReport(spec, res, { generatedAt, topNew = 60 } = {}) {
  const R = res.records;
  const existing = R.filter((r) => r.origin === 'existing').sort((a, b) => a.existing.rank - b.existing.rank);
  // Signal rank among the existing answers only, so it is comparable with the editorial rank.
  const exRank = new Map(existing.filter((r) => r.signalScore).sort((a, b) => a.signalScore.rank - b.signalScore.rank).map((r, i) => [r, i + 1]));
  const discovered = R.filter((r) => r.origin === 'discovered');
  const bands = countBy(discovered, (r) => r.validity.band);
  const status = countBy(discovered, (r) => r.status);
  const flagged = discovered.filter((r) => r.validity.flags.length && r.status === 'pending');
  const proposedNew = discovered.filter((r) => r.inProposal);
  const pvNote = res.pageviews.stoppedBy === 'disabled'
    ? '**Sayfa görüntüleme bu çalıştırmada kapalı; Wikimedia Pageviews API’ye hiç istek yapılmadı.** Sinyal skoru yalnızca dil sayısına (sitelinks) dayanıyor ve kalibre edilmemiştir.'
    : res.pageviews.missing ?`**Sayfa görüntüleme eksik: ${res.pageviews.missing} madde** (${res.pageviews.stoppedBy || 'limit'}). Sinyal skoru bu yüzden yalnızca dil sayısına (sitelinks) dayanıyor.` : `Sayfa görüntüleme: ${res.pageviews.window} (24 ay, yalnızca insan trafiği).`;

  const L = [];
  L.push(`# Pilot raporu: \`${res.question.id}\``, '', `> ${res.question.prompt}`, '');
  L.push(`Üretildi: ${generatedAt}. Bu rapor **hiçbir cevabı kabul etmez**; adaylar insan onayı bekler. Oyun dosyaları değişmedi.`, '');

  L.push('## Özet', '');
  L.push(table(['Ölçü', 'Değer'], [
    ['Bankadaki mevcut cevap', res.question.currentAnswers],
    ['Kaynaklarda bulunan varlık', `${res.counts.pool} (${Object.entries(res.counts.sources).map(([k, v]) => `${k}: ${v}`).join(', ')})`],
    ['Keşif filtresinden geçen', res.counts.afterFilter],
    ['Mevcut cevaplardan Wikidata’ya bağlanan', `${existing.filter((r) => r.wikidata).length} / ${existing.length}`],
    ['Yeni aday (mevcutlar hariç)', discovered.length],
    ['Yeni aday güven bantları', Object.entries(bands).map(([k, v]) => `${k} ${v}`).join(', ') || '—'],
    ['Yeni aday durumları', Object.entries(status).map(([k, v]) => `${k} ${v}`).join(', ') || '—'],
    ['Önerilen liste (mevcut + yüksek/orta yeni, ad çakışmaları ayıklanmış)', `${existing.length + proposedNew.length} (×${fmt((existing.length + proposedNew.length) / existing.length, 1)})`],
    ['Ad çakışması yüzünden öneriden çıkarılan', res.conflicts.excluded.length],
    ['Çakıştığı için düşürülen alias', res.conflicts.droppedAliases.length],
    ['Kabul edilen (insan kararı)', status.accepted || 0],
    ['Reddedilen (insan kararı)', status.rejected || 0],
    ['Editör sırası ↔ sinyal sırası (Spearman, mevcut cevaplar)', fmt(res.spearmanEditorialVsSignal, 2)],
  ]), '');
  L.push(pvNote, '');

  L.push('## Soru kuralları', '');
  L.push('**Geçerli:**', ...spec.criteria.include.map((x) => `- ${x}`), '', '**Geçersiz:**', ...spec.criteria.exclude.map((x) => `- ${x}`), '', '**Yazım:**', ...spec.criteria.nameForms.map((x) => `- ${x}`), '');
  if (spec.maxBand === 'medium') L.push('**Bu soruda hiçbir aday “yüksek” banda çıkamaz** (`maxBand: medium`): kaynak, geçerliliği toplu onay için yeterince iyi kanıtlamıyor; her aday tek tek incelenir.', '');
  L.push('**Sınır durumları:**', '', table(['Kod', 'Durum', 'Öneri', 'Karar'], spec.edgeCases.map((e) => [e.id, e.description, e.proposed, e.status === 'needs-decision' ? '**karar gerekli**' : 'önerildi'])), '');

  L.push('## Mevcut cevaplar: editör sırası ve sinyaller', '');
  L.push('Sinyal sırası kalibre edilmemiştir: hatırlanma olasılığı değil, yalnızca bir sıralama yardımcısıdır.', '');
  L.push(table(['#', 'Cevap', 'Şu anki %', 'Şu anki katman', 'Wikidata', 'Bağlantı', 'Dil', 'Aylık görüntüleme (medyan)', 'Sinyal sırası (mevcutlar içinde)', 'Sinyal sırası (tüm aday havuzu)', 'Bayrak / ret'], existing.map((r) => [
    r.existing.rank, r.text, fmt(r.existing.pop, 2), r.existing.tier,
    r.wikidata ? r.wikidata.qid : (r.existing.wikidataOutsidePool?.length ? `kaynak dışı: ${r.existing.wikidataOutsidePool.slice(0, 2).join(', ')}` : 'yok'),
    r.existing.linkedVia || '—', r.wikidata ? r.signals.sitelinks : '—', r.signals.pageviews ? fmt(r.signals.pageviews.median) : '—',
    exRank.get(r) ?? '—', r.signalScore ? r.signalScore.rank : '—',
    [...r.validity.hardFails.map((h) => `RET: ${h.detail}`), ...r.validity.flags.map((f) => f.detail)].join('; ') || '',
  ])), '');
  const nearLinks = existing.filter((r) => ['near', 'alias'].includes(r.existing.linkedVia));
  if (nearLinks.length) L.push(`Elle kontrol edilmesi gereken bağlantılar (yakın yazım ya da alias ile): ${nearLinks.map((r) => `${r.text} → ${r.wikidata.qid} (${r.wikidata.trTitle || r.wikidata.trLabel})`).join('; ')}.`, '');
  if (res.sharedLinks.length) L.push(`**Aynı varlığa bağlanan birden fazla mevcut cevap:** ${res.sharedLinks.join(', ')}.`, '');

  const exIssues = existing.filter((r) => r.validity.hardFails.length || r.validity.flags.length || !r.wikidata);
  if (exIssues.length) {
    L.push('### Mevcut cevaplarda doğrulama sorunları', '', 'Bunlar oyunda zaten var; pilot hiçbirini değiştirmez, yalnızca karar için listeler.', '');
    L.push(table(['Cevap', 'Sorun'], exIssues.map((r) => [r.text, [
      ...r.validity.hardFails.map((h) => `kurala aykırı: ${h.detail}`), ...r.validity.flags.map((f) => f.detail),
      ...(!r.wikidata ? [r.existing.wikidataOutsidePool?.length ? `Wikidata’da var (${r.existing.wikidataOutsidePool.slice(0, 3).join(', ')}) ama hiçbir kaynakta değil: kaynak kuralları onu kapsamıyor` : 'Wikidata’da bulunamadı'] : []),
    ].join('; ')])), '');
  }

  const disagreements = existing.filter((r) => exRank.has(r)).map((r) => ({ r, d: r.existing.rank - exRank.get(r) }))
    .sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 12);
  if (disagreements.length) {
    L.push('### En büyük sıra farkları (mevcut cevaplar içinde)', '', 'Pozitif fark: sinyal, editörden daha popüler görüyor. Sinyal şu an yalnızca dil sayısı olduğu için uluslararası tanınırlığı ölçer; Türkiye’de hatırlanmayı değil.', '');
    L.push(table(['Cevap', 'Editör sırası', 'Sinyal sırası', 'Fark', 'Dil sayısı'], disagreements.map(({ r, d }) => [r.text, r.existing.rank, exRank.get(r), d > 0 ? `+${d}` : d, r.signals.sitelinks])), '');
  }

  L.push(`## Yeni adaylar: sinyale göre ilk ${topNew}`, '');
  L.push('Yalnızca yüksek/orta güvenli, reddedilmemiş adaylar. “Kanıt” sütunu neden geçerli göründüğünü, “Bayrak” insan kararı gerektiren noktayı gösterir.', '');
  const top = proposedNew.filter((r) => r.signalScore).sort((a, b) => a.signalScore.rank - b.signalScore.rank).slice(0, topNew);
  L.push(table(['Sinyal sırası', 'Aday', 'Önerilen alias', 'Wikidata', 'Güven', 'Bant', 'Dil', 'Görüntüleme (medyan)', 'Kanıt', 'Bayrak'], top.map((r) => [
    r.signalScore.rank, r.text, r.aliases.join(', '), r.wikidata.qid, fmt(r.validity.confidence, 2), r.validity.band, r.signals.sitelinks,
    r.signals.pageviews ? fmt(r.signals.pageviews.median) : '—', r.validity.evidence.map((e) => e.key).join(', '), r.validity.flags.map((f) => f.key).join(', '),
  ])), '');

  const flagCounts = countBy(flagged.flatMap((r) => r.validity.flags), (f) => f.key);
  if (flagged.length) {
    L.push('## Bayraklı adaylar (tek tek incelenecek)', '', table(['Bayrak', 'Aday sayısı'], Object.entries(flagCounts)), '');
    L.push('Örnekler (sinyale göre ilk 15):', '', ...flagged.filter((r) => r.signalScore).sort((a, b) => a.signalScore.rank - b.signalScore.rank).slice(0, 15).map((r) => `- **${r.text}** (${r.wikidata.qid}): ${r.validity.flags.map((f) => f.detail).join('; ')}`), '');
  }
  if (res.conflicts.excluded.length || res.conflicts.droppedAliases.length) {
    L.push('## Ad çakışmaları', '', 'Oyuncunun aynı biçimde yazacağı iki cevap birlikte olamaz. Güçlü olan (önce mevcut cevaplar, sonra dil sayısı) öneride kalır; diğeri incelemeye gider. Çoğu, aynı yerin/kişinin iki ayrı Wikidata kaydı ya da adaşlardır.', '');
    if (res.conflicts.excluded.length) L.push(`Öneriden çıkarılan ${res.conflicts.excluded.length} aday (ilk 25):`, '', ...res.conflicts.excluded.slice(0, 25).map((x) => `- ${x.text} (${x.entityId.replace('wd:', '')}) ↔ ${x.withText} (${x.with.replace('wd:', '')})`), '');
    if (res.conflicts.droppedAliases.length) L.push(`Düşürülen ${res.conflicts.droppedAliases.length} alias (ilk 15):`, '', ...res.conflicts.droppedAliases.slice(0, 15).map((x) => `- ${x.text}: “${x.alias}” → zaten ${x.withText}`), '');
  }
  const rejected = discovered.filter((r) => r.status === 'auto-rejected');
  if (rejected.length) {
    L.push('## Kural gereği elenenler', '', table(['Neden', 'Sayı'], Object.entries(countBy(rejected.flatMap((r) => r.validity.hardFails), (h) => h.detail))), '');
  }
  const low = discovered.filter((r) => r.validity.band === 'low' && r.status === 'pending');
  if (low.length) L.push(`Düşük güvenli ${low.length} aday önerilmedi; inceleme sayfasında duruyor.`, '');

  const d = res.dryRun;
  L.push('## Eşleştirici deneme çalıştırması (yalnızca bellekte)', '');
  L.push(`Önerilen liste: ${d.answers} cevap, ${d.spellings} yazım.`, '');
  L.push(table(['Kontrol', 'Sonuç'], [
    ['İki cevaba giden aynı yazım', d.duplicates.length ? `**${d.duplicates.length}**` : '0'],
    ['Kendi cevabıyla eşleşmeyen yazım', d.selfFails.length ? `**${d.selfFails.length}**` : '0'],
    ['Yakın çiftler (bulanık eşleşme kapalı)', `${d.nearPairs} çift, ${d.fuzzyDisabledAnswers} cevap`],
    ['Başka bir bilinen yerle aynı ad', d.otherKnown.length],
    ['Eşleştirici kurulumu / soru dizini', `${fmt(d.timingMs.buildMatcher, 1)} ms / ${fmt(d.timingMs.indexQuestion, 1)} ms`],
    ['Kontrol başına süre (tam / bulanık)', `${fmt(d.timingMs.perExactCheck, 3)} ms / ${fmt(d.timingMs.perFuzzyProbe, 3)} ms`],
  ]), '');
  if (d.timingMs.indexQuestion > 250) L.push(`**Performans uyarısı:** bu boyutta bir listenin eşleştirici dizini ${fmt(d.timingMs.indexQuestion)} ms sürüyor (bu sunucuda; telefonda daha yavaş). Oyunda ilk cevap gönderiminde hissedilir bir donma olur. Entegrasyondan önce \`src/core/match.js\` içindeki yakın-çift taramasının (her cevap çifti) çözülmesi gerekir.`, '');
  if (d.duplicates.length) L.push('Çakışmalar (ilk 20):', '', ...d.duplicates.slice(0, 20).map((x) => `- “${x.spelling}”: ${x.a} ↔ ${x.b}`), '');
  if (d.selfFails.length) L.push('Kendi cevabına ulaşmayan yazımlar (ilk 20):', '', ...d.selfFails.slice(0, 20).map((x) => `- “${x.spelling}” (${x.answer}) → ${x.got}${x.matched ? ` (${x.matched})` : ''}`), '');
  if (d.otherKnown.length) L.push('Başka bir bilinen yerle aynı adı taşıyanlar (cevap önce eşleşir; bilgi amaçlı):', '', ...d.otherKnown.slice(0, 20).map((x) => `- ${x.answer}: ${x.desc}`), '');
  return L.join('\n');
}

export function summaryReport(results, { generatedAt, ua, uaIsDefault }) {
  const L = [`# Nadir cevap genişletme pilotu: özet`, '', `Üretildi: ${generatedAt}.`, ''];
  L.push('Bu klasördeki hiçbir çıktı oyuna yüklenmez. Oyun kodu, arayüz, puanlama, `data/` ve testler değişmedi.', '');
  L.push(table(['Soru', 'Mevcut', 'Yeni aday', 'Bekleyen', 'Kabul', 'Ret (insan)', 'Kural gereği elenen', 'Öneride (yüksek/orta)', 'Ad çakışması', 'Bağlanan mevcut', 'Spearman (dil sayısı)', 'Eşleştirici hatası', 'Dizin süresi'], results.map(({ res }) => {
    const disc = res.records.filter((r) => r.origin === 'discovered');
    const st = countBy(disc, (r) => r.status);
    const ex = res.records.filter((r) => r.origin === 'existing');
    return [res.question.id, res.question.currentAnswers, disc.length, st.pending || 0, st.accepted || 0, st.rejected || 0, st['auto-rejected'] || 0,
      disc.filter((r) => r.inProposal).length, res.conflicts.excluded.length, `${ex.filter((r) => r.wikidata).length}/${ex.length}`,
      fmt(res.spearmanEditorialVsSignal, 2), res.dryRun.duplicates.length + res.dryRun.selfFails.length, `${fmt(res.dryRun.timingMs.indexQuestion)} ms`];
  })), '');
  const pvOff = results.every(({ res }) => res.pageviews.stoppedBy === 'disabled');
  L.push(pvOff ? 'Sayfa görüntüleme: **kapalı**, Wikimedia Pageviews API’ye istek yapılmadı. Sinyal skorları yalnızca dil sayısına dayanır ve kalibre edilmemiştir.' : 'Sayfa görüntüleme: açık (ayrıntı soru raporlarında).', '');
  if (!pvOff) L.push(`User-Agent: ${uaIsDefault ? 'varsayılan genel ajan (iletişim bilgisi yok); Wikimedia bunu yoğun biçimde kısıtlıyor' : 'NADIR_PILOT_UA ile ayarlandı'}.`, '');
  return L.join('\n');
}
