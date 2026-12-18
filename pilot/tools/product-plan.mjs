#!/usr/bin/env node
// Product-oriented calibration plan: numbers behind pilot/out/product-calibration-plan.md.
// READ-ONLY research tool (offline: reads the bank and pilot/out/field-spec.json).
//
//   1. Bank composition by product category (share of questions and answers today).
//   2. Disposition of every name in the current 239-name stage-1 set:
//      retained / reduced (later stage or gameplay data) / set aside (debatable history) /
//      category budget moved to new entertainment blocks.
//   3. The revised stage-1 survey: block budgets, balanced allocation (same 5x2 block design),
//      rotated free recall (each person answers 6 of 10 prompts), time and precision per name.
// Nothing is added to or removed from the bank. Outputs:
//   pilot/out/product-calibration.json, pilot/out/product-calibration-tables.md
//
// Usage: node pilot/tools/product-plan.mjs

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBank } from '../../tools/check-bank.mjs';
import { dealSubBlocks, buildForms, exposure, wilson, minutes } from './lib/field-forms.mjs';

const PILOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = (f) => path.join(PILOT, 'out', f);

// ------------------------------------------------------------------ 1. product categories
// Every bank question mapped to one product category (decision, see the plan §2).
const CATS = [
  { id: 'spor', name: 'Futbol ve diğer sporlar' },
  { id: 'muzik', name: 'Türk ve yabancı müzik' },
  { id: 'ekran', name: 'Türk ve yabancı sinema/dizi/TV' },
  { id: 'internet', name: 'İnternet kültürü, sosyal medya ve oyun' },
  { id: 'marka', name: 'Markalar ve gündelik ürünler' },
  { id: 'yemek', name: 'Yemek ve gündelik kültür' },
  { id: 'kultur', name: 'Türk kültürü ve nostalji (Yeşilçam, unutulmaz karakterler, edebiyat, yerler ve doğa)' },
  { id: 'tarih', name: 'Tarih ve tarihî kişiler' },
];
const MAP = {
  spor: /^spor-/,
  muzik: /^muz-/,
  ekran: /^sin-(dizi|film|oyuncu|program|komedyen|cizgi|yonetmen)$/,
  marka: /^gun-(giyim|gida|market|otomobil|banka|kanal|gazete)$/,
  yemek: /^(mutfak-|gun-(bayram|gelenek|elsanati))/,
  kultur: /^(sin-(yesilcam|sunal|karakter)|edb-|doga-|il-|ilce-|yer-|gun-(universite|bilim))/,
  tarih: /^tarih-/,
};
// Within "kultur", the school-like geography lists are reported separately.
const GEO = /^(doga-|il-|ilce-|yer-)/;
// Recommended game mix (share of rounds served), a product recommendation to validate in gameplay.
const TARGET = { spor: 16, muzik: 15, ekran: 15, internet: 14, marka: 10, yemek: 10, kultur: 12, tarih: 8 };
const INTL_TARGET = 30; // % of rounds with an international (non-Turkey-only) question, recommendation

const bank = await loadBank();
const catOf = (id) => Object.entries(MAP).find(([, re]) => re.test(id))?.[0] || 'diger';
const comp = Object.fromEntries([...CATS.map((c) => c.id), 'diger'].map((c) => [c, { questions: 0, answers: 0, geo: 0, closed: 0 }]));
for (const q of bank.questions) {
  const c = comp[catOf(q.id)];
  c.questions++; c.answers += q.answers.length;
  if (GEO.test(q.id)) c.geo++;
  if (q.closed) c.closed++;
}
const totalQ = bank.questions.length;
// Questions whose answers are foreign people, works, teams or brands (reviewed by hand: none today).
// A few prompts are generic rather than Turkish (a flower, a legume), but their answers are not foreign culture.
const INTERNATIONAL = [];
const GENERIC = ['doga-cicek', 'mutfak-bakliyat', 'mutfak-corba'];
const international = bank.questions.filter((q) => INTERNATIONAL.includes(q.id));

// ------------------------------------------------------------------ 2. disposition of the current 239 names
const spec = JSON.parse(readFileSync(out('field-spec.json'), 'utf8'));
const RETAIN = {
  'futbol-tr': ['Hakan Şükür', 'Arda Güler', 'Arda Turan', 'Hakan Çalhanoğlu', 'Kenan Yıldız', 'Metin Oktay', 'Burak Yılmaz', 'Tanju Çolak', 'Ferdi Kadıoğlu', 'Okan Buruk',
    'Yaşar Mumcuoğlu', 'Metin Kurt', 'Turgut Doğan Şahin', 'Servet Çetin', 'Sabri Sarıoğlu', 'Ozan Kabak', 'Rasih Mesci', 'Köksal Berkman'],
  'sinema-guncel': ['Kıvanç Tatlıtuğ', 'Beren Saat', 'Haluk Bilginer', 'Çağatay Ulusoy', 'Fahriye Evcen', 'Barış Arduç',
    'Isabella Damla Güvenilir', 'Serra Arıtürk', 'Furkan Andıç', 'Özge Gürel', 'Atakan Özyosun', 'Nihan Töker'],
  muzik: ['Tarkan', 'Ceza', 'Sezen Aksu', 'Sagopa Kajmer', 'Hadise', 'Ezhel', 'Şanışer', 'Hande Yener', 'Zeynep Bastık', 'Kolera', 'Kalben', 'Mode XL',
    'Kamufle', 'Saian', 'Yasemin Mori', 'Simge Sağın', 'Mustafa Ceceli', 'İrem Derici', 'Jülide Kolivar', 'Kubilay Dindar'],
  tarih: ['Mustafa Kemal', 'Mimar Sinan', 'Evliya Çelebi', 'Hürrem Sultan', 'Turgut Reis', 'Nurbanu Sultan', 'Nene Hatun', 'Çerkez Ethem',
    'Enver Paşa', 'Lala Mustafa Paşa', 'Naîmâ', 'Tacettin Paşa'],
  yesilcam: ['Kemal Sunal', 'Türkan Şoray', 'Cüneyt Arkın', 'Şener Şen', 'Öztürk Serengil', 'Nebahat Çehre', 'Çolpan İlhan', 'Leman Çıdamlı', 'Mürüvvet Sayıner'],
  internet: ['Jahrein', 'Pqueen', 'Ece Mumay', 'Deniz Bağdaş', 'Tolunay Ören', 'Emre Uçar', 'Aytuğ Ergen', 'Saygın Yalçın', 'Barkın Özyurt', 'Selen Bayoğlu'],
  gundelik: ['Ülker', 'BİM', 'Eti', 'A101', 'Torku', 'Pınar', 'Macrocenter', 'Dimes', 'Tansaş', 'Banvit', 'Tazemar', 'Nefista'],
};
// History candidates that are debatable or of low interest for players: parked, not decided.
const SET_ASIDE = new Set(['Hekim İsmail Paşa', 'Mazhar Müfit Kansu', 'Ebubekir Efendi', 'Mehmet Hayri Tarhan', 'Yenaki Mavrokordato', 'Kostaki Musurus Paşa',
  'Muhyî-i Gülşenî', 'Koca Mehmed Nizâmüddin Paşa', 'Tevfik Rüştü Aras', 'Şivekar Sultan', 'Tepedelenli Ali Paşa', 'Said Nursî', 'Sabatay Sevi']);
const disp = spec.items.map((i) => {
  const keep = (RETAIN[i.domain] || []).includes(i.text);
  const status = keep ? 'tut' : SET_ASIDE.has(i.text) ? 'ertele' : 'azalt';
  const why = keep ? 'ürün bloğunda tutuldu'
    : status === 'ertele' ? 'tartışmalı ya da oyuncu için düşük ilgi: kenara alındı, karar verilmedi'
      : i.kind === 'foil' ? 'blok küçüldü; blokta daha az uydurma ad yeterli'
        : i.kind === 'existing' ? 'kademe başına 1–2 ad yeterli; bu cevap oyun verisiyle izlenecek'
          : 'aday sayısı katman başına 1–2’ye indi; bütçe yeni eğlence bloklarına aktarıldı';
  return { id: i.id, domain: i.domain, kind: i.kind, text: i.text, tier: i.tierName, stratum: i.stratum, status, why };
});
const missing = Object.entries(RETAIN).flatMap(([d, names]) => names.filter((n) => !spec.items.some((i) => i.domain === d && i.text === n)).map((n) => `${d}: ${n}`));
if (missing.length) throw new Error(`retain list names not in field-spec.json: ${missing.join(', ')}`);

// ------------------------------------------------------------------ 3. revised stage-1 survey
// Block budgets: E = existing bank answers, C = new candidates (survey stimuli only), F = foils.
const BLOCKS = [
  { id: 'spor', name: 'Futbol ve diğer sporlar', anchors: 1, parts: [
    { label: 'Türk futbolu (mevcut + aday)', E: 10, C: 6, F: 2, source: 'mevcut 1. aşama setinden tutulanlar' },
    { label: 'Diğer Türk sporları (voleybol, olimpiyat, NBA)', E: 6, C: 0, F: 0, source: 'banka: spor-voleybol, spor-olimpiyat, spor-nba; kademe başına dağıtılır' },
    { label: 'Yabancı futbolcular ve sporcular', E: 0, C: 10, F: 2, source: 'Wikidata uluslararası sporcu havuzu (8.226 kişi, calibration-design.mjs); katmanlı çekiliş' }] },
  { id: 'muzik', name: 'Türk ve yabancı müzik', anchors: 1, parts: [
    { label: 'Türk pop ve rap', E: 12, C: 6, F: 2, source: 'mevcut setten tutulanlar' },
    { label: 'Yabancı pop, rap ve gruplar', E: 0, C: 10, F: 2, source: 'yeni Wikidata havuzu (Türk olmayan şarkıcı/rapçi/grup, 1970 sonrası aktif); katmanlı çekiliş' }] },
  { id: 'ekran', name: 'Türk ve yabancı sinema, dizi, TV', anchors: 1, parts: [
    { label: 'Türk oyuncular', E: 6, C: 4, F: 2, source: 'mevcut setten tutulanlar' },
    { label: 'Türk dizileri', E: 6, C: 0, F: 0, source: 'banka: sin-dizi; kademe başına dağıtılır' },
    { label: 'Yabancı oyuncular, diziler ve filmler', E: 0, C: 12, F: 2, source: 'yeni Wikidata havuzu; katmanlı çekiliş' }] },
  { id: 'internet', name: 'İnternet, sosyal medya ve oyun', anchors: 0, parts: [
    { label: 'Türk içerik üreticileri ve yayıncılar', E: 0, C: 8, F: 2, source: 'mevcut setten tutulanlar; soft launch serbest hatırlamasından en çok 4 ad eklenebilir (kural §5.4)' },
    { label: 'Yabancı içerik üreticileri', E: 0, C: 4, F: 0, source: 'yeni Wikidata havuzu' },
    { label: 'Video oyunları', E: 0, C: 12, F: 2, source: 'yeni Wikidata havuzu (video oyunu, sitelink katmanlı); uydurma oyun adları elle' }] },
  { id: 'marka', name: 'Markalar ve gündelik ürünler', anchors: 1, parts: [
    { label: 'Türk gıda ve market markaları', E: 10, C: 0, F: 2, source: 'mevcut setten tutulanlar' },
    { label: 'Giyim ve otomobil', E: 4, C: 0, F: 0, source: 'banka: gun-giyim, gun-otomobil' },
    { label: 'Yabancı markalar', E: 0, C: 2, F: 0, source: 'elle seçilecek, Türkiye’de satılan' }] },
  { id: 'yemek', name: 'Yemek ve gündelik kültür', anchors: 1, parts: [
    { label: 'Sokak lezzetleri ve tatlılar (baş ve kuyruk)', E: 10, C: 0, F: 0, source: 'banka: mutfak-sokak, mutfak-tatli; kademe başına dağıtılır' }] },
  { id: 'kultur', name: 'Türk kültürü: Yeşilçam ve unutulmaz karakterler', anchors: 1, parts: [
    { label: 'Yeşilçam', E: 6, C: 2, F: 1, source: 'mevcut setten tutulanlar' },
    { label: 'Türk dizi ve film karakterleri', E: 4, C: 0, F: 0, source: 'banka: sin-karakter' }] },
  { id: 'tarih', name: 'Tarihî kişiler (küçük blok)', anchors: 1, parts: [
    { label: 'Osmanlı ve Kurtuluş, açıkça ilgili adlar', E: 8, C: 3, F: 1, source: 'mevcut setten tutulanlar; tartışmalı adaylar kenara alındı' }] },
];
const RECALL = [
  { id: 'R1', prompt: 'Türk milli takımında oynamış bir futbolcu söyle.', source: 'spor-futbolcu' },
  { id: 'R2', prompt: 'Yabancı bir futbolcu söyle.', source: 'yeni' },
  { id: 'R3', prompt: 'Bir Türk pop şarkıcısı söyle.', source: 'muz-pop' },
  { id: 'R4', prompt: 'Yabancı bir şarkıcı ya da grup söyle.', source: 'yeni' },
  { id: 'R5', prompt: 'Türk dizi ya da filmlerinden bir karakter söyle.', source: 'sin-karakter' },
  { id: 'R6', prompt: 'Yabancı bir dizi söyle.', source: 'yeni' },
  { id: 'R7', prompt: 'Bir Türk YouTuber’ı, yayıncı ya da sosyal medya fenomeni söyle.', source: 'yeni' },
  { id: 'R8', prompt: 'Bir video oyunu söyle.', source: 'yeni' },
  { id: 'R9', prompt: 'Bir sokak lezzeti söyle.', source: 'mutfak-sokak' },
  { id: 'R10', prompt: 'Padişah olmayan ünlü bir Osmanlı söyle.', source: 'tarih-osmanli-kisi' },
];
const RECALL_PER_PERSON = 6; // cyclic design: participant in rotation r gets prompts r..r+5 (mod 10): each prompt 60%

const B = 5, K = 2;
const domains = BLOCKS.map((b) => {
  const items = [];
  for (const p of b.parts) for (const kind of ['F', 'E', 'C']) for (let i = 0; i < p[kind]; i++) items.push({ id: `${b.id}-${p.label}-${kind}${i}`, kind, part: p.label });
  const anchors = items.filter((x) => x.kind === 'E').slice(0, b.anchors).map((x) => ({ ...x, anchor: true }));
  const rot = items.filter((x) => !anchors.some((a) => a.id === x.id));
  return { id: b.id, anchors, blocks: dealSubBlocks(rot, B), total: items.length };
});
const forms = buildForms(domains, B, K);
const ex = exposure(forms);
const SCEN = { '18-20': 175, '21-24': 425, '25-34': 150 };
const DEFF = 1.3;
const core = SCEN['18-20'] + SCEN['21-24'];
const hw = (p, n) => { const [l, h] = wilson(p, n / DEFF); return +(50 * (h - l)).toFixed(1); };
const T = { consentSec: 90, recallSec: 40, introSec: 5, itemSec: 3.5, verifySec: 7, profileSec: 100 };
const PRODUCT_SEC = 75; // category preference + two sample-question ratings (§6.2)
const VERIFY_CAP = 5;
const formStats = forms.map((f) => {
  const n = f.domains.reduce((s, d) => s + d.items.length, 0) + 2; // + 2 attention checks
  const foils = f.domains.reduce((s, d) => s + d.items.filter((i) => i.kind === 'F').length, 0);
  const sec = minutes({ ...T, recallPrompts: RECALL_PER_PERSON, domainIntros: domains.length, recognitionItems: n, verifications: VERIFY_CAP }) * 60 + PRODUCT_SEC;
  const lo = minutes({ ...T, consentSec: 60, recallSec: 30, itemSec: 2.8, verifySec: 6, profileSec: 80, recallPrompts: RECALL_PER_PERSON, domainIntros: domains.length, recognitionItems: n, verifications: VERIFY_CAP }) * 60 + 50;
  const hi = minutes({ ...T, consentSec: 120, recallSec: 55, itemSec: 4.5, verifySec: 9, profileSec: 130, recallPrompts: RECALL_PER_PERSON, domainIntros: domains.length, recognitionItems: n, verifications: VERIFY_CAP }) * 60 + 100;
  return { form: f.form, items: n, foils, minutes: { alt: +(lo / 60).toFixed(1), merkez: +(sec / 60).toFixed(1), ust: +(hi / 60).toFixed(1) } };
});
const totalNames = domains.reduce((s, d) => s + d.total, 0);
const shares = Object.fromEntries(BLOCKS.map((b, i) => [b.id, +(100 * domains[i].total / totalNames).toFixed(1)]));
const intlNames = BLOCKS.flatMap((b) => b.parts).filter((p) => /Yabancı|Video/.test(p.label)).reduce((s, p) => s + p.E + p.C + p.F, 0);
const recallShare = RECALL_PER_PERSON / RECALL.length;
const precision = {
  rotated: { views: Math.round(core * K / B), ci50: hw(0.5, core * K / B), ci20: hw(0.2, core * K / B), ci5: hw(0.05, core * K / B) },
  anchor: { views: core, ci50: hw(0.5, core), ci20: hw(0.2, core), ci5: hw(0.05, core) },
  recall: { views: Math.round(core * recallShare), ...Object.fromEntries([0.3, 0.1, 0.05, 0.02].map((p) => { const [l, h] = wilson(p, (core * recallShare) / DEFF); return [`p${p * 100}`, `${(100 * l).toFixed(1)}–${(100 * h).toFixed(1)}`]; })) },
  recallOld: Object.fromEntries([0.1].map((p) => { const [l, h] = wilson(p, core / DEFF); return [`p${p * 100}`, `${(100 * l).toFixed(1)}–${(100 * h).toFixed(1)}`]; })),
};

const result = {
  generatedAt: new Date().toISOString(),
  bank: { questions: totalQ, composition: comp, internationalQuestions: international.map((q) => q.id) },
  target: TARGET, intlTarget: INTL_TARGET,
  disposition: disp,
  dispositionCounts: disp.reduce((a, d) => { a[d.status] = (a[d.status] || 0) + 1; return a; }, {}),
  revised: { blocks: BLOCKS, totalNames, shares, intlNames, recall: RECALL, recallPerPerson: RECALL_PER_PERSON, formStats, exposure: [...new Set(ex.values())], precision, scenario: SCEN, deff: DEFF },
};
writeFileSync(out('product-calibration.json'), JSON.stringify(result, null, 1) + '\n');

// ------------------------------------------------------------------ markdown
const md = [];
const tbl = (h, rows) => { md.push('| ' + h.join(' | ') + ' |', '| ' + h.map(() => '---').join(' | ') + ' |'); for (const r of rows) md.push('| ' + r.join(' | ') + ' |'); md.push(''); };
md.push('# Ürün odaklı kalibrasyon: tablolar', '', `Üretildi: ${result.generatedAt.slice(0, 10)} — \`node pilot/tools/product-plan.mjs\` (çevrimdışı). Plan: \`product-calibration-plan.md\`.`, '');
md.push('## 1. Bankanın bugünkü kategori dağılımı ve önerilen oyun karışımı', '');
tbl(['Kategori', 'Soru', 'Pay (soru)', 'Cevap', 'Önerilen tur payı'], [...CATS.map((c) => [c.name, comp[c.id].questions, `%${(100 * comp[c.id].questions / totalQ).toFixed(0)}`, comp[c.id].answers, `%${TARGET[c.id]}`]),
  ['Diğer', comp.diger.questions, `%${(100 * comp.diger.questions / totalQ).toFixed(0)}`, comp.diger.answers, '—']]);
md.push(`- Türk kültürü kategorisindeki ${comp.kultur.questions} sorunun ${comp.kultur.geo}’i coğrafya ve doğa listesidir (il, ilçe, dağ, göl, nehir…).`,
  `- Yabancı kişi, eser, takım ya da marka soran soru: **${international.length}** (elle incelendi). Türkiye’ye özgü olmayan genel sorular yalnız ${GENERIC.length}: ${GENERIC.join(', ')}. Önerilen hedef: turların ~%${INTL_TARGET}’unda yabancı/küresel içerik.`, '');
md.push('## 2. Mevcut 239 adlık setin durumu', '');
const dc = result.dispositionCounts;
md.push(`Tut: **${dc.tut || 0}**, azalt: **${dc.azalt || 0}**, ertele (tarih, tartışmalı): **${dc.ertele || 0}**.`, '');
const doms = [...new Set(disp.map((d) => d.domain))];
tbl(['Alan', 'Toplam', 'Tut', 'Azalt', 'Ertele'], doms.map((d) => { const x = disp.filter((i) => i.domain === d); return [d, x.length, x.filter((i) => i.status === 'tut').length, x.filter((i) => i.status === 'azalt').length, x.filter((i) => i.status === 'ertele').length]; }));
for (const d of doms) {
  md.push(`### ${d}`, '');
  for (const s of ['tut', 'azalt', 'ertele']) {
    const x = disp.filter((i) => i.domain === d && i.status === s);
    if (x.length) md.push(`- **${s}** (${x.length}): ${x.map((i) => `${i.text}${i.kind === 'foil' ? ' (uydurma)' : i.kind === 'candidate' ? ' (aday)' : ''}`).join(', ')}`);
  }
  md.push('');
}
md.push('## 3. Önerilen 1. aşama anketi', '');
tbl(['Blok', 'Bölüm', 'Mevcut', 'Yeni aday', 'Uydurma', 'Kaynak'], BLOCKS.flatMap((b) => b.parts.map((p, i) => [i ? '' : `**${b.name}**`, p.label, p.E, p.C, p.F, p.source])));
tbl(['Blok', 'Ad', 'Pay', 'Çapa'], BLOCKS.map((b, i) => [b.name, domains[i].total, `%${shares[b.id]}`, b.anchors]));
md.push(`Toplam **${totalNames}** ad; yabancı/küresel içerik **${intlNames}** ad (%${(100 * intlNames / totalNames).toFixed(0)}). Döner adların gösterim payı: ${result.revised.exposure.map((e) => `%${Math.round(e * 100)}`).join(', ')}.`, '');
md.push('### Serbest hatırlama (10 soru, kişi başına 6, döngüsel dengeli)', '');
tbl(['Kod', 'Soru', 'Kaynak'], RECALL.map((r) => [r.id, r.prompt, r.source]));
md.push('### Form başına madde ve süre', '');
tbl(['Form', 'Tanıma maddesi (dikkat dahil)', 'Uydurma', 'Süre dk (alt / merkez / üst)'], formStats.map((f) => [f.form, f.items, f.foils, `${f.minutes.alt} / ${f.minutes.merkez} / ${f.minutes.ust}`]));
md.push('### Kesinlik (18–24, n=600, tasarım etkisi 1,3; ± puan, %95 Wilson)', '');
tbl(['Madde', 'Gören', 'p=%50', 'p=%20', 'p=%5'], [['döner ad', precision.rotated.views, precision.rotated.ci50, precision.rotated.ci20, precision.rotated.ci5], ['çapa', precision.anchor.views, precision.anchor.ci50, precision.anchor.ci20, precision.anchor.ci5]]);
md.push(`Serbest hatırlama: her soruyu çekirdekten ~${precision.recall.views} kişi yanıtlar. Pay %10 için aralık %${precision.recall.p10} (herkes yanıtlasaydı %${precision.recallOld.p10}); %30 için %${precision.recall.p30}; %2 için %${precision.recall.p2}.`, '');
writeFileSync(out('product-calibration-tables.md'), md.join('\n'));
process.stderr.write(`wrote product-calibration.json and product-calibration-tables.md: ${totalNames} names, ${JSON.stringify(dc)}, forms ${Math.min(...formStats.map((f) => f.items))}-${Math.max(...formStats.map((f) => f.items))} items, ${Math.min(...formStats.map((f) => f.minutes.merkez))}-${Math.max(...formStats.map((f) => f.minutes.merkez))} min\n`);
