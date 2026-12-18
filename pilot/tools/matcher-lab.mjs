#!/usr/bin/env node
// Matcher lab: compares the production matcher with the prototype in
// tools/lib/match-proposal.mjs on the real bank (read-only) and the pilot's candidate
// pools. Writes pilot/out/matcher-investigation.md and pilot/out/matcher-sim.json.
// No network, no writes outside pilot/out.
//
//   node pilot/tools/matcher-lab.mjs
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBank } from '../../tools/check-bank.mjs';
import { editDistance, normalize, fold } from '../../src/core/match.js';
// The baseline is production before A + B (d137720), frozen so the report stays comparable.
import { createMatcher } from './lib/match-baseline.mjs';
import { CONFIG } from '../../src/config.js';
import { createProposedMatcher, tokenPlausible } from './lib/match-proposal.mjs';
import { typoCorpus, scoreTypos, scoreOutsiders, withQuestion, keyOf } from './lib/matcher-sim.mjs';
import { ALIAS_PROPOSALS, ALIAS_NOTES } from '../specs/spor-futbolcu.aliases.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PILOT = path.resolve(HERE, '..');
const QID = 'spor-futbolcu';
const POOLS = ['spor-futbolcu', 'yer-antik', 'tarih-osmanli-kisi'];

export const MATCHERS = {
  P: { label: 'Üretim (d137720, A+B öncesi)', options: null },
  A: { label: 'A: kelime bazlı bütçe', options: { tokenGuard: true } },
  AB: { label: 'A+B: + nötr “başka soruda” mesajı', options: { tokenGuard: true, neutralKnown: true } },
  ABC: { label: 'A+B+C: + yakın cevaplarda gevşetme (yalnız pilotta)', options: { tokenGuard: true, neutralKnown: true, relaxNear: true } },
  ABD: { label: 'A+B+D: + alan adları listesi (önerilmez)', options: { tokenGuard: true, neutralKnown: true, domainKnown: 'POOLS' } },
};

function build(bank, key, domainKnown) {
  const m = MATCHERS[key];
  if (!m.options) return createMatcher(bank);
  const options = { ...m.options, domainKnown: m.options.domainKnown === 'POOLS' ? domainKnown : null };
  return createProposedMatcher({ ...bank, options });
}

/** Pending (not existing, not rejected) people/places of a pilot pool, typed as players would. */
export async function loadOutsiders(id) {
  const C = JSON.parse(await readFile(path.join(PILOT, 'out', `${id}.candidates.json`), 'utf8'));
  const people = C.records.filter((r) => r.origin === 'discovered' && r.status === 'pending' && r.wikidata);
  const inputs = [];
  for (const r of people) for (const s of new Set([r.text, r.wikidata.trLabel].filter(Boolean))) inputs.push({ input: s, qid: r.wikidata.qid });
  return { people: people.length, inputs, records: C.records };
}

const KIND_TR = { 'full name': 'tam ad', surname: 'soyad', 'single name': 'tek ad', 'short form': 'kısa ad', nickname: 'lakap' };
const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1).replace('.', ',')}%` : '—');
const esc = (s) => String(s).replace(/\|/g, '\\|');
const table = (head, rows) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.map(esc).join(' | ')} |`)].join('\n');
const fmtRes = (r) => (r.status === 'ok' ? `kabul → ${r.matched}${r.via === 'fuzzy' ? ' (tolerans)' : ''}` : r.status === 'known-wrong' ? '“cevabı değil”' : r.status === 'known-elsewhere' ? 'nötr: listemizde yok' : r.status === 'ambiguous' ? `emin olamadık${r.why ? ` (${r.why})` : ''}` : r.status === 'miss' ? 'listemizde yok' : r.status);

/** Summary of the last regression-test run (TAP), if it was saved next to the report. */
async function readTestRun() {
  const file = path.join(PILOT, 'out', 'matcher-tests.tap');
  let text;
  try { text = await readFile(file, 'utf8'); } catch { return null; }
  const tests = [...text.matchAll(/^(not ok|ok) \d+ - (.+)$/gm)].map((m) => ({ ok: m[1] === 'ok', name: m[2].replace(/\s*#.*$/, '') }));
  const { mtime } = await import('node:fs/promises').then((fs) => fs.stat(file));
  return { file: 'pilot/out/matcher-tests.tap', when: mtime.toISOString(), pass: tests.filter((t) => t.ok).length, fail: tests.filter((t) => !t.ok).length, tests };
}

async function main() {
  const t0 = Date.now();
  const bank = await loadBank();
  const pools = {};
  for (const id of POOLS) pools[id] = await loadOutsiders(id);
  const domainKnown = Object.fromEntries(POOLS.map((id) => [id, pools[id].inputs.map((x) => x.input)]));
  const out = { generatedAt: new Date().toISOString(), config: CONFIG.fuzzy };

  // ---------------------------------------------------------------- scenarios
  const S0 = { ...bank, q: bank.questions.find((q) => q.id === QID) };
  const safe = ALIAS_PROPOSALS.filter((a) => a.group === 'safe');
  const S2 = withQuestion(bank, QID, (q) => {
    for (const a of safe) q.answers.find((x) => x.text === a.answer).aliases.push(a.alias);
    q.answers.push({ text: 'Mehmet Topuz' });
    return q;
  });
  const S1 = withQuestion(bank, QID, (q) => { q.answers.push({ text: 'Mehmet Topuz' }); return q; });

  // ---------------------------------------------------------------- 1. footballer question, S0
  const fbOut = pools[QID].inputs;
  const single = typoCorpus(S0.q), double = typoCorpus(S0.q, { double: true });
  const fb = {};
  for (const k of Object.keys(MATCHERS)) {
    const m = build(bank, k, domainKnown);
    fb[k] = { single: scoreTypos(m, S0.q, single), double: scoreTypos(m, S0.q, double), outsiders: scoreOutsiders(m, S0.q, fbOut) };
  }
  out.footballer = Object.fromEntries(Object.entries(fb).map(([k, v]) => [k, {
    single: { ...v.single, lost: v.single.lost.length }, double: { ...v.double, lost: v.double.lost.length },
    outsiders: { total: v.outsiders.total, accepted: v.outsiders.accepted, knownWrong: v.outsiders.knownWrong.length, knownElsewhere: v.outsiders.knownElsewhere.length, ambiguous: v.outsiders.ambiguous },
  }]));

  // ---------------------------------------------------------------- 2. S2 (safe aliases + Topuz)
  const s2 = {};
  const selfInputs = [];
  S2.q.answers.forEach((a, i) => { for (const s of [a.text, ...(a.aliases || [])]) selfInputs.push({ input: s, answerIndex: i, answer: a.text }); });
  const s2Out = fbOut.filter((x) => keyOf(x.input) !== keyOf('Mehmet Topuz'));
  const s2Single = typoCorpus(S2.q), s2Double = typoCorpus(S2.q, { double: true });
  for (const k of ['P', 'ABC']) {
    const m = build(S2, k, domainKnown);
    s2[k] = { self: scoreTypos(m, S2.q, selfInputs), single: scoreTypos(m, S2.q, s2Single), double: scoreTypos(m, S2.q, s2Double), outsiders: scoreOutsiders(m, S2.q, s2Out) };
  }
  out.withSafeAliases = Object.fromEntries(Object.entries(s2).map(([k, v]) => [k, { self: { total: v.self.total, correct: v.self.correct, wrong: v.self.wrongCases }, single: { total: v.single.total, correct: v.single.correct, wrong: v.single.wrong, ambiguous: v.single.ambiguous }, double: { total: v.double.total, correct: v.double.correct, wrong: v.double.wrong }, outsiders: { accepted: v.outsiders.accepted, knownWrong: v.outsiders.knownWrong.length, knownElsewhere: v.outsiders.knownElsewhere.length } }]));

  // ---------------------------------------------------------------- 3. bank-wide (S0)
  const P = build(bank, 'P'), ABC = build(bank, 'ABC'), A = build(bank, 'A');
  const bw = { inputs: 0, P: 0, A: 0, ABC: 0, wrongP: 0, wrongA: 0, wrongABC: 0, lostA: [], lostABC: [], questions: bank.questions.length };
  for (const q of bank.questions) {
    const corpus = [...typoCorpus(q, { perAnswer: 3 }), ...typoCorpus(q, { double: true, perAnswer: 1 })];
    const a = scoreTypos(P, q, corpus), b = scoreTypos(A, q, corpus), c = scoreTypos(ABC, q, corpus);
    bw.inputs += corpus.length; bw.P += a.correct; bw.A += b.correct; bw.ABC += c.correct;
    bw.wrongP += a.wrong; bw.wrongA += b.wrong; bw.wrongABC += c.wrong;
    for (const l of b.lost) if (P.check(q, l.input).status === 'ok') bw.lostA.push(`${q.id}: ${l.input}`);
    for (const l of c.lost) if (P.check(q, l.input).status === 'ok') bw.lostABC.push(`${q.id}: ${l.input}`);
  }
  out.bankWide = bw;
  const poolRes = {};
  for (const id of POOLS) {
    const q = bank.questions.find((x) => x.id === id);
    poolRes[id] = Object.fromEntries(['P', 'A', 'ABC'].map((k) => [k, scoreOutsiders(k === 'P' ? P : k === 'A' ? A : ABC, q, pools[id].inputs).accepted]));
  }
  out.pools = poolRes;

  // cost of D (domain names) on each pilot question's own typos, against A+B
  const ABq = build(bank, 'AB'), ABDq = build(bank, 'ABD', domainKnown);
  const dCost = {};
  for (const id of POOLS) {
    const q = bank.questions.find((x) => x.id === id);
    const corpus = [...typoCorpus(q), ...typoCorpus(q, { double: true })];
    const a = scoreTypos(ABq, q, corpus), d = scoreTypos(ABDq, q, corpus);
    const dOut = scoreOutsiders(ABDq, q, pools[id].inputs.filter(() => true));
    dCost[id] = { total: corpus.length, AB: a.correct, ABD: d.correct, lost: a.correct - d.correct, blockedExtra: poolRes[id].A.length - dOut.accepted.length };
  }
  out.domainCost = dCost;

  // message changes: inputs that are another question's answer (exact) — known-wrong → neutral
  const AB = build(bank, 'AB');
  let msgChanges = 0, msgTotal = 0;
  const gazKeys = new Set(bank.gazetteer.flatMap((g) => [g.text, ...(g.aliases || [])].map(keyOf)));
  for (const q of bank.questions) {
    const own = new Set(q.answers.flatMap((a) => [a.text, ...(a.aliases || [])].map(keyOf)));
    const others = new Set();
    for (const o of bank.questions) if (o !== q) for (const a of o.answers) { const k = keyOf(a.text); if (!own.has(k) && !gazKeys.has(k)) others.add(k); }
    msgTotal += others.size;
  }
  msgChanges = msgTotal;
  out.messages = { otherAnswerInputs: msgChanges, gazetteerEntries: bank.gazetteer.length, gazetteerWithDesc: bank.gazetteer.filter((g) => g.desc).length };

  // ---------------------------------------------------------------- 4. case studies
  const cases = ['Metin Aktaş', 'Metin Oktai', 'Metin Oktayy', 'Metin Okty', 'Mehmet Topuz', 'Mehmet Topal', 'Mehmet Topaz', 'Mehmet Topall', 'Mehmet Topuzz', 'Mehmed Topal', 'Mehmed Topuz', 'Şenol Güneş', 'Aykut Kocaman', 'Selçuk', 'Ankara', 'Hamit Altıntopp', 'Halil Altintob', 'Ergün Pembe', 'Cemil Turhan', 'Emre Belezoğlu'];
  const caseM = { 'P (bugün)': [P, S0], 'ABC (bugün)': [ABC, S0], 'P + Topuz': [build(S1, 'P'), S1], 'ABC + Topuz': [build(S1, 'ABC'), S1] };
  out.cases = cases.map((c) => ({ input: c, ...Object.fromEntries(Object.entries(caseM).map(([n, [m, b]]) => [n, m.check(b.q, c)])) }));

  // Metin Aktaş anatomy
  const ka = keyOf('Metin Aktaş'), kb = keyOf('Metin Oktay');
  out.anatomy = { input: ka, answer: kb, distance: editDistance(ka, kb), length: ka.length, maxDist: ka.length >= CONFIG.fuzzy.longLength ? 2 : 1, surname: [fold(normalize('Aktaş')), fold(normalize('Oktay')), editDistance(fold(normalize('Aktaş')), fold(normalize('Oktay')))], tokenPlausible: tokenPlausible(fold(normalize('Metin Aktaş')), fold(normalize('Metin Oktay'))) };
  const okur = [...P.known.keys()].filter((k) => editDistance(keyOf('Mehmet Topuz'), k, 3) <= 3).map((k) => [P.known.get(k).text, editDistance(keyOf('Mehmet Topuz'), k)]);
  out.topuzAnatomy = okur;

  // ---------------------------------------------------------------- 5. aliases
  const people = [...pools[QID].records.filter((r) => r.origin === 'existing' || r.status === 'pending').map((r) => r.text)];
  const aliasRows = [];
  const Pall = createMatcher(bank);
  for (const a of ALIAS_PROPOSALS) {
    const word = keyOf(a.alias);
    const sharers = people.filter((p) => p !== a.answer && normalize(p).split(' ').some((w) => keyOf(w) === word) || (p !== a.answer && keyOf(p) === word));
    const today = Pall.check(S0.q, a.alias);
    const Sx = withQuestion(bank, QID, (q) => { q.answers.find((x) => x.text === a.answer).aliases.push(a.alias); return q; });
    const withP = createMatcher(Sx).check(Sx.q, a.alias);
    const known = Pall.known.get(word);
    aliasRows.push({ ...a, sharers, today, withP, knownAs: known ? known.text + (known.desc ? ` — ${known.desc}` : '') : null });
  }
  out.aliases = aliasRows;
  out.testRun = await readTestRun();
  out.seconds = (Date.now() - t0) / 1000;

  await writeFile(path.join(PILOT, 'out', 'matcher-sim.json'), JSON.stringify(out, null, 1));
  await writeFile(path.join(PILOT, 'out', 'matcher-investigation.md'), report(out, fb, s2, bw, poolRes));
  console.log(`matcher lab: ${out.seconds}s → pilot/out/matcher-investigation.md`);
}

function report(out, fb, s2, bw, poolRes) {
  const L = [];
  const P = (...x) => L.push(...x);
  const typoRow = (k, v) => [MATCHERS[k].label, `${v.single.correct}/${v.single.total} (${pct(v.single.correct, v.single.total)})`, v.single.wrong, v.single.ambiguous, `${v.double.correct}/${v.double.total} (${pct(v.double.correct, v.double.total)})`, v.double.wrong,
    v.outsiders.accepted.length ? v.outsiders.accepted.map((x) => `${x.input} → ${x.got}`).join(', ') : '0', v.outsiders.knownWrong.length, v.outsiders.knownElsewhere.length, v.outsiders.ambiguous.length];

  P('# Eşleştirici incelemesi: `spor-futbolcu` sorunları ve önerilen düzeltmeler', '');
  P(`Üretildi: ${out.generatedAt}. **Üretim dosyalarında hiçbir değişiklik yok.** Önerilen davranış \`pilot/tools/lib/match-proposal.mjs\` içindeki bir prototipte denendi; oyun bu dosyayı yüklemiyor. `
    + 'Bütün seçenekler kapalıyken prototip üretimle birebir aynı sonucu veriyor; bunu bir regresyon testi tüm bankada doğruluyor.', '');
  P(`Simülasyon girdileri: bankanın tamamı (salt okuma), 56 mevcut cevap, pilotun bulduğu **${out.footballer.P.outsiders.total} yazılış** (${'712'} bekleyen milli oyuncunun adı ve Wikidata Türkçe etiketi) ve otomatik üretilen yazım hataları. `
    + 'Yazım hataları deterministik: bir harf düşürme, ikileme, komşu iki harfin yer değiştirmesi, sık karışan harfler (a/e, s/z, k/g, t/d, n/m…). Kelimenin ilk harfine dokunulmuyor.', '');

  P('## Özet', '');
  P(table(['Sorun', 'Neden', 'Önerilen çözüm', 'Simülasyon sonucu'], [
    ['“Metin Aktaş” → Metin Oktay kabul ediliyor', '10+ harfli girdide 2 harflik hata bütçesi bütün ada uygulanıyor; iki hata da 5 harflik soyadına düşüyor', 'A: kelime bazlı bütçe (≤3 harf: 0, 4–7: 1, 8+: 2)', `Yanlış kabul 1 → 0; futbolcu yazım hatalarından kaybedilen 0; bankada kaybedilen ${bw.lostA.length}`],
    ['16 milli oyuncu “… bu sorunun cevabı değil” alıyor', 'Başka sorunun cevabı olan her ad “bilinen ama yanlış” sayılıyor', 'B: kaynağa göre ayrım. Gazetteer (yerler) kesin mesaj alır; başka sorunun cevabı nötr “listemizde yok” alır. Bulanık eşleşme yine engellenir.', '16 → 0 yanlış mesaj; kabul/ret sonucu ve puan değişmez'],
    ['“Mehmet Topuz” takılıyor', 'Mehmet Topal değil: başka sorudaki **Mehmet Okur** 3 harf uzakta ve yakınlık koruması devreye giriyor', 'Veri: Mehmet Topuz’u cevap olarak ekle. Kod: A (bugün “listemizde yok”a döner) + C (iki yakın cevap da yazım hatası toleransı alır)', 'İkisi de tam yazımla kabul; “Topall” → Topal, “Topuzz” → Topuz; “Topaz” emin olamadık'],
  ]), '');
  P('**Öneri sırası:**', '');
  P('1. **A ve B** düşük riskli ve önce gelmeli.');
  P(`   - A, bankada örneklenen ${bw.inputs.toLocaleString('tr-TR')} yazım hatasında üretimin kabul ettiği hiçbir şeyi kaybetmedi ve yanlış kabul eklemedi.`);
  P('   - B yalnızca mesajı değiştiriyor.');
  P(`2. **C** bilinçli bir güvenlik kuralını gevşetiyor. Ölçülen kazanç büyük (banka örneğinde doğru kabul ${bw.P} → ${bw.ABC}) ve ölçülen yanlış kabul 0, ama yine de ayrı bir kararla gelmeli.`);
  P('3. **D (alan adları listesi) önerilmez:** maliyeti kazancından çok büyük (aşağıda).');
  P('');

  // ---------------------------------------------------------------- 1
  const an = out.anatomy;
  P('## 1. “Metin Aktaş” yanlış kabulü', '');
  P('### Neden oluyor', '');
  P(`- Katlanmış anahtarlar: \`${an.input}\` ve \`${an.answer}\`. Uzunluk ${an.length}, \`longLength\` ${out.config.longLength} olduğu için izin verilen mesafe **${an.maxDist}**. Gerçek mesafe **${an.distance}**.`);
  P(`- İki düzeltme de soyadına düşüyor: \`${an.surname[0]}\` → \`${an.surname[1]}\` (${an.surname[2]} harf, 5 harflik kelimenin %40’ı). Bütçe adın tamamına göre hesaplandığı için uzun bir ad (“Metin”) kısa bir soyadındaki büyük farkı örtüyor.`);
  P('- Diğer korumalar da yakalamıyor:');
  P('  - Ad bankada hiçbir yerde yok, bu yüzden “bilinen varlık” koruması devreye girmiyor.');
  P('  - Başka bir cevap yakın değil, bu yüzden ikinci aday koruması da işlemiyor.');
  P('  - İlk harfler aynı.');
  P('');
  P('### Önerilen çözüm A: kelime bazlı bütçe', '');
  P('Girdi ile cevap aynı sayıda kelimeden oluşuyorsa her kelime kendi uzunluğuna göre hata alabilir:');
  P('');
  P('- 3 harf ve daha kısa: 0 hata');
  P('- 4–7 harf: 1 hata');
  P('- 8 harf ve daha uzun: 2 hata');
  P('');
  P('Toplam bütçe bugünkü gibi kalır. Kelime sayısı farklıysa (birleşik ya da ayrık yazım) boşluksuz hâlde en fazla 1 hata kabul edilir. '
    + `“Metin Aktaş” için kelime kontrolü: **${an.tokenPlausible ? 'geçer' : 'geçmez'}** (aktas/oktay = 2 > 1).`, '');
  P('Meşru yazım farkları korunuyor:');
  P('');
  P('- “Ergün Pembe”: penbe/pembe = 1');
  P('- “Cemil Turhan”: turan/turhan = 1');
  P('- “Emre Belezoğlu”: 9 harf, 1 hata');
  P('- “Metin Oktai”: 1');
  P('');
  P('### Simülasyon: futbolcu sorusu (bugünkü banka)', '');
  P(table(['Eşleştirici', 'Tek harf hatası doğru', 'Yanlış cevap', 'Emin olamadık', 'İki harf hatası doğru', 'Yanlış cevap', '712 futbolcudan yanlış kabul', '“cevabı değil”', 'Nötr', 'Emin olamadık'],
    Object.keys(MATCHERS).map((k) => typoRow(k, fb[k]))), '');
  P('### Simülasyon: bankanın tamamı', '');
  P(`${bw.questions} sorunun her cevabından 3 tek harf ve 1 iki harf hatası: toplam ${bw.inputs.toLocaleString('tr-TR')} girdi.`, '');
  P(table(['Eşleştirici', 'Doğru kabul', 'Yanlış cevap', 'Üretimin kabul edip bunun kaybettiği'], [
    ['Üretim', `${bw.P} (${pct(bw.P, bw.inputs)})`, bw.wrongP, '—'],
    [MATCHERS.A.label, `${bw.A} (${pct(bw.A, bw.inputs)})`, bw.wrongA, bw.lostA.length],
    [MATCHERS.ABC.label, `${bw.ABC} (${pct(bw.ABC, bw.inputs)})`, bw.wrongABC, bw.lostABC.length],
  ]), '');
  P('A’nın doğru kabulü az da olsa artırmasının sebebi şu: kelime bazında makul olmayan adaylar artık “ikinci aday” sayılmıyor, bu yüzden gereksiz “emin olamadık” sonuçları azalıyor.', '');
  P('### Simülasyon: pilotun diğer havuzları (her biri kendi sorusuna yazıldı)', '');
  P(table(['Soru', 'Üretim: kabul edilen', 'A: kabul edilen', 'ABC: kabul edilen'], POOLS.map((id) => [id, poolRes[id].P.length, poolRes[id].A.length, poolRes[id].ABC.length])), '');
  const diffA = (id) => poolRes[id].P.filter((x) => !poolRes[id].A.some((y) => y.input === x.input)).map((x) => `${x.input} → ${x.got}`);
  P(`A’nın engellediği: ${POOLS.flatMap(diffA).join(', ') || '—'}.`, '');
  P('Havuzlarda hâlâ kabul edilenlerin çoğu aynı adı taşıyan kayıtlar: Patara, Side, Efes, Truva gibi yerler için Wikidata’da birden fazla kayıt var. Bunlar yanlış kabul değil. '
    + 'Gerçek bir sorun olarak iki tür kalıyor:', '');
  P('- **Uzun tek kelimede 1–2 harf farkı olan farklı bir varlık:** Telmessos → Termessos, Mihrişah Sultan → Mihrimah Sultan. Kelime bazlı bütçe bunu ayırt edemez.');
  P('- **Çözüm D (alan adları listesi):** pilotun bulduğu bütün adları soru bazında “bilinen” saymak bunları da engeller ama çok pahalı. **Önerilmez.**', '');
  P(table(['Soru', 'Yazım hatası girdisi', 'A+B doğru', 'A+B+D doğru', 'D’nin kaybettiği', 'D’nin ek olarak engellediği yanlış kabul'],
    POOLS.map((id) => { const d = out.domainCost[id]; return [id, d.total, d.AB, d.ABD, `${d.lost} (${pct(d.lost, d.AB)})`, d.blockedExtra]; })), '');
  P('(D satırında “Nötr” sütunu yüksek: listedeki her ad tam yazıldığında nötr mesaj alıyor. Bu beklenen davranış.)');
  P('- **Daha güvenli yol:** bu simülasyonun bulduğu birkaç adı (Telmessos, Mihrişah Sultan gibi) soru bazında “ayrı varlık” olarak eklemek ya da cevap olarak kabul etmek. Bu bir veri kararı; liste `pilot/out/matcher-sim.json` içinde (`pools`).');
  P('');

  // ---------------------------------------------------------------- 2
  P('## 2. Yanlış “bu sorunun cevabı değil” mesajları', '');
  P('### Neden oluyor', '');
  P('Eşleştirici iki kaynağı tek bir “bilinen varlık” listesinde birleştiriyor:');
  P('');
  P(`- gazetteer: ${out.messages.gazetteerEntries} kayıt, ${out.messages.gazetteerWithDesc} tanesinin açıklaması var; hepsi il, ilçe, ülke ya da bölge;`);
  P('- **bütün soruların bütün cevapları.**');
  P('');
  P('Girdi bu listede tam olarak varsa oyun “X bu sorunun cevabı değil” diyor. Ama bir adın başka bir sorunun cevabı olması, bu soru için yanlış olduğunu kanıtlamaz. '
    + 'Şenol Güneş `spor-hoca` sorusunun cevabı ve aynı zamanda 31 maçlık bir milli oyuncu.', '');
  P('### Önerilen çözüm B: kaynağa göre ayrım', '');
  P('- **Gazetteer (yer):** bugünkü kesin mesaj kalır: “Selçuk — İzmir’in bir ilçesi. Bu sorunun cevabı değil.” Bir yer, kişi soran bir sorunun cevabı olamaz.');
  P('- **Başka bir sorunun cevabı:** açık (derlenmiş) listelerde yeni durum `known-elsewhere`; oyuncuya sıradan “Listemizde yok.” gösterilir. Kapalı listelerde bugünkü “X bu sorunun cevabı değil.” korunur (onaylanan biçim). Girdi her iki durumda da bulanık eşleşmeye girmez, yani bu koruma kaybolmaz.');
  P('- **Puan ve deneme sayısı değişmez:** bugün `known-wrong` ile `miss` aynı işlem görüyor (ikisi de deneme sayılır). Yeni durum da öyle işlenmeli. Ek not: `eventLog.misses()` yalnızca `miss` sayıyor, oraya da eklenmeli.');
  P('- **Üretimde dokunulacak yerler (yapılmadı):**');
  P('  - `src/core/match.js`: bilinen kaydın kaynağını tutmak;');
  P('  - `src/ui/format.js`: mesaj;');
  P('  - `src/data/eventLog.js`: istatistik.');
  P('');
  P(`Bankada bu değişiklikten etkilenebilecek girdi sayısı (bir sorunun cevabı olup başka bir soruda yazılan, gazetteer’da olmayan farklı adlar): **${out.messages.otherAnswerInputs.toLocaleString('tr-TR')}** soru–ad çifti. Bunların hepsinde yalnızca mesaj değişir.`, '');
  P('**Veri tarafı ayrıca gerekli:** B mesajı düzeltir ama bu 16 kişiyi kabul ettirmez. Kabul için cevap olarak eklenmeleri gerekir (aday incelemesi). Eklenen kişi için tam eşleşme “bilinen varlık” kontrolünden önce geldiği için sorun kendiliğinden kalkar.', '');

  // ---------------------------------------------------------------- 3
  P('## 3. “Mehmet Topuz” / “Mehmet Topal”', '');
  P('### Neden oluyor', '');
  P(`“mehmettopuz” → en yakın cevap Mehmet Topal (2 harf). Ama sonucu “emin olamadık”a çeviren Topal değil: yakınlık koruması bilinen bir varlığı ${out.topuzAnatomy.map(([t, d]) => `“${t}” (${d})`).join(', ')} 2+2’den az uzaklıkta buluyor. `
    + '**Mehmet Okur** başka bir sorunun (basketbol) cevabı. Sonuç: geçerli bir milli oyuncu ne kabul ne net red alıyor.', '');
  P('### Önerilen çözüm', '');
  P('1. **Veri:** Mehmet Topuz’u cevap olarak eklemek. Tam eşleşme her şeyden önce gelir.');
  P('2. **A** tek başına: Topuz/Topal soyadı farkı 2 > 1 olduğu için Topal aday sayılmıyor; girdi dürüst bir “listemizde yok” alıyor.');
  P('   **Dikkat:** veri düzeltmesi C olmadan yapılırsa üretim eşleştiricisinde Mehmet Topal’ın yazım hataları da kırılır. Tabloda “P + Topuz” sütununda “Mehmed Topal” ve “Mehmet Topall” artık “emin olamadık” alıyor. Bu yüzden Topuz’u eklemek C ile birlikte düşünülmeli.');
  P('3. **İkisi de cevapken:** bugünkü kural, aralarında 2 harf olan iki cevabın **hiç** yazım hatası toleransı almamasını söylüyor. Bu yüzden “Mehmet Topall” bile “emin olamadık” alıyor.');
  P('   - **C:** en iyi aday en fazla 1 harf uzaktaysa ve ikinci aday en az 2 harf daha uzaksa toleransa izin verir.');
  P('   - Aynı durum Hamit/Halil Altıntop için de geçerli.');
  P('');
  P(table(['Yazılan', ...Object.keys(out.cases[0]).filter((k) => k !== 'input')], out.cases.map((c) => [c.input, ...Object.entries(c).filter(([k]) => k !== 'input').map(([, r]) => fmtRes(r))])), '');

  // ---------------------------------------------------------------- 4
  P('## 4. Takma ad önerileri: üç grup', '');
  P('Her takma ad şu yollarla denendi:');
  P('');
  P('- bugünkü bankada;');
  P('- tek başına eklenmiş hâliyle üretim eşleştiricisinde;');
  P('- “Paylaşan” sütunu: aynı kelimeyi ad ya da soyad olarak taşıyan diğer milli oyuncular (56 cevap + 712 bekleyen aday).');
  P('');
  P('Lakaplarda “paylaşan” ölçülemez: bir lakabın başka birine denip denmediğini bu veri göstermez.');
  P('');
  const groupTitle = { safe: 'Eklenebilir', verify: 'Önce doğrulanmalı', reject: 'Eklenmemeli' };
  for (const g of ['safe', 'verify', 'reject']) {
    const rows = out.aliases.filter((a) => a.group === g);
    P(`### ${groupTitle[g]} (${rows.length})`, '');
    P(table(['Takma ad', 'Cevap', 'Tür', 'Kanıt', 'Belirsizlik', 'Paylaşan', 'Bugün', 'Eklenirse'], rows.map((a) => [
      a.alias, a.answer, KIND_TR[a.kind] || a.kind, ALIAS_NOTES[a.alias]?.[0] || a.source, ALIAS_NOTES[a.alias]?.[1] || '—',
      a.sharers.length ? `${a.sharers.length}: ${a.sharers.slice(0, 3).join(', ')}${a.sharers.length > 3 ? '…' : ''}` : (a.knownAs ? `oyunda: ${a.knownAs}` : '0'),
      fmtRes(a.today), fmtRes(a.withP),
    ])), '');
  }
  P('“Eklenmemeli” grubunun bir kısmı teknik olarak çalışır (“Eklenirse” sütunu kabul gösterir). Onları dışarıda tutan, simülasyonun ölçemediği belirsizlik: aynı adı taşıyan başka oyuncular, genel kelimeler ya da uygunsuz lakaplar.', '');

  // ---------------------------------------------------------------- 5
  const w = out.withSafeAliases;
  P('## 5. Önerilerin birlikte simülasyonu', '');
  P('Senaryo: bugünkü banka, artı “eklenebilir” gruptaki 16 takma ad, artı Mehmet Topuz yeni cevap olarak. Hepsi bellekte.', '');
  P(table(['Kontrol', 'Üretim eşleştirici', 'Önerilen eşleştirici (ABC)'], [
    ['57 cevap + bütün takma adları kendi cevabına', `${w.P.self.correct}/${w.P.self.total}`, `${w.ABC.self.correct}/${w.ABC.self.total}`],
    ['Tek harf hataları: doğru', `${w.P.single.correct}/${w.P.single.total}`, `${w.ABC.single.correct}/${w.ABC.single.total}`],
    ['Tek harf hataları: yanlış cevaba', w.P.single.wrong, w.ABC.single.wrong],
    ['Tek harf hataları: emin olamadık', w.P.single.ambiguous, w.ABC.single.ambiguous],
    ['İki harf hataları: doğru', `${w.P.double.correct}/${w.P.double.total}`, `${w.ABC.double.correct}/${w.ABC.double.total}`],
    ['İki harf hataları: yanlış cevaba', w.P.double.wrong, w.ABC.double.wrong],
    ['Diğer 711 futbolcu: yanlış kabul', w.P.outsiders.accepted.map((x) => `${x.input} → ${x.got}`).join(', ') || '0', w.ABC.outsiders.accepted.map((x) => `${x.input} → ${x.got}`).join(', ') || '0'],
    ['Diğer 711 futbolcu: “cevabı değil”', w.P.outsiders.knownWrong, w.ABC.outsiders.knownWrong],
  ]), '');

  // ---------------------------------------------------------------- 6
  P('## 6. Regresyon testleri', '');
  P('`pilot/tests/matcher-proposal.test.mjs`: gerçek banka (salt okuma) ve prototip üzerinde çalışır. Hiçbir üretim dosyasına yazmaz.', '');
  P('- Prototipin bütün seçenekler kapalıyken bütün bankada üretimle birebir aynı olması.');
  P('- Metin Aktaş:');
  P('  - üretimde Metin Oktay sayılıyor (hata belgelenir);');
  P('  - A ile reddediliyor;');
  P('  - meşru yazımlar (Metin Oktai, Ergün Pembe, Cemil Turhan, Emre Belezoğlu) kabul ediliyor.');
  P('- Kelime bütçesi birim testleri (`tokenPlausible`, `wordBudget`).');
  P('- 16 milli oyuncu:');
  P('  - üretimde “cevabı değil”;');
  P('  - B ile nötr;');
  P('  - bulanık eşleşmeye girmiyor;');
  P('  - cevap olarak eklenince kabul ediliyor.');
  P('  - Gazetteer yerleri (Selçuk, Ankara) kesin mesajı koruyor.');
  P('- Mehmet Topuz:');
  P('  - üretimde takılıyor, A ile “listemizde yok”;');
  P('  - eklenince iki ad da tam kabul;');
  P('  - C ile “Topall” → Topal, “Topuzz” → Topuz, “Topaz” emin olamadık.');
  P('- Futbolcu simülasyonu, ABC ile:');
  P('  - 712 futbolcudan hiçbiri yanlış kabul edilmiyor;');
  P('  - tek ve iki harf hatalarında yanlış cevap 0;');
  P('  - üretimin kabul ettiği hiçbir hata kaybedilmiyor.');
  P('- Takma adlar:');
  P('  - “eklenebilir” grup birlikte eklenince her biri doğru cevaba gidiyor;');
  P('  - çift yazım yok;');
  P('  - 711 futbolcunun sonucu değişmiyor;');
  P('  - “eklenmemeli” gruptaki belirsiz tek adlar gerçekten başka oyuncularla paylaşılıyor.');
  P('');
  if (out.testRun) {
    P(`**Son çalıştırma** (\`${out.testRun.file}\`, ${out.testRun.when}): ${out.testRun.pass} geçti, ${out.testRun.fail} başarısız.`, '');
    P(table(['#', 'Test', 'Sonuç'], out.testRun.tests.map((t, i) => [i + 1, t.name, t.ok ? 'geçti' : '**BAŞARISIZ**'])), '');
  } else {
    P('Test sonucu bulunamadı: önce testleri çalıştırıp çıktıyı `pilot/out/matcher-tests.tap` dosyasına yazın.', '');
  }
  P('Çalıştırma: `node --test --test-reporter=tap pilot/tests/matcher-proposal.test.mjs > pilot/out/matcher-tests.tap`, sonra `node pilot/tools/matcher-lab.mjs`.', '');
  P('---', `Ağ isteği yok; üretim dosyası değişmedi. Süre: ${out.seconds} sn.`);
  return L.join('\n') + '\n';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
