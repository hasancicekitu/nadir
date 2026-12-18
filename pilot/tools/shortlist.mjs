#!/usr/bin/env node
// Review shortlists (≤100 per question) from the pilot's candidate files.
//
//   NODE_USE_ENV_PROXY=1 node pilot/tools/shortlist.mjs [--offline]
//
// Reads pilot/out/<id>.candidates.json (run pilot/tools/run.mjs first) and the bank
// (read-only). Queries only the Wikidata Query Service (cached); the page-view host is
// blocked. Writes pilot/out/<id>.shortlist.md, pilot/review/<id>.shortlist.csv,
// pilot/out/current-list-problems.md and pilot/out/shortlist-comparison.md.
// Assigns no tiers and no recall values.

import { stripQualifier } from './lib/link.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadBank } from '../../tools/check-bank.mjs';
import { createClient } from './lib/http.mjs';
import { fetchCategoryFamiliarity, fetchFacts, mentionIndex, mentionsOf } from './lib/familiarity.mjs';
import { scoreRecord, reasonsFor, evidenceFor, buildShortlist, PRIORITY_WEIGHTS, TURKISH_WEIGHTS, LIMITS } from './lib/shortlist.mjs';
import { spearman } from './lib/signals.mjs';
import { mergeWrite } from './lib/sheets.mjs';
import { PILOT_QUESTIONS } from './run.mjs';

const pilotDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SECTION_TR = { 'existing-issue': 'Mevcut cevap, sorunlu', strong: 'Güçlü yeni aday', uncertain: 'Belirsiz, karar gerekli' };
const CSV_COLUMNS = ['order', 'section', 'text', 'trTitle', 'entityId', 'origin', 'existingRank', 'band', 'evidence', 'uncertainty', 'whyReview', 'trArticleBytes', 'trCategories', 'otherQuestions', 'sitelinks', 'reviewPriority', 'decision', 'reason', 'reviewer', 'note'];

const fmt = (n, d = 0) => (n === null || n === undefined || Number.isNaN(n) ? '—' : Number(n).toLocaleString('tr-TR', { maximumFractionDigits: d }));
const cell = (s) => String(s ?? '—').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const table = (head, rows) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');
const median = (xs) => { const s = xs.slice().sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const qidOf = (r) => (r.wikidata ? r.wikidata.qid : '—');
const statusText = (r) => (r.origin === 'existing' ? `Mevcut (#${r.existing.rank})` : 'Yeni aday');

async function analyse(client, bank, id, log) {
  const spec = (await import(pathToFileURL(path.join(pilotDir, 'specs', `${id}.mjs`)))).default;
  const data = JSON.parse(await readFile(path.join(pilotDir, 'out', `${id}.candidates.json`), 'utf8'));
  log(`\n${id}`);
  const fam = await fetchCategoryFamiliarity(client, spec.shortlist.categories, log);
  const facts = await fetchFacts(client, spec.shortlist.facts);
  const index = mentionIndex(bank, id);

  const qidKey = (r) => r.wikidata?.qid;
  const lengths = data.records.map((r) => fam.get(qidKey(r))?.length).filter(Boolean);
  const ctx = {
    maxLogLength: Math.max(1e-9, ...lengths.map((x) => Math.log10(1 + x))),
    maxLogSitelinks: Math.max(1e-9, ...data.records.map((r) => Math.log10(1 + (r.signals.sitelinks || 0)))),
    max: (k) => Math.max(1, ...[...facts.values()].map((f) => Number(f[k]) || 0)),
  };
  const rows = data.records.filter((r) => r.status !== 'auto-rejected' || r.origin === 'existing').map((r) => {
    const f = fam.get(qidKey(r));
    const fa = facts.get(qidKey(r));
    const mentions = mentionsOf(index, [r.text, r.wikidata?.trLabel, stripQualifier(r.wikidata?.trTitle || '')]);
    return { r, fam: f, facts: fa, mentions, score: scoreRecord(spec, r, f, fa, mentions, ctx) };
  });
  const shortlist = buildShortlist(rows);
  const existing = rows.filter((x) => x.r.origin === 'existing').sort((a, b) => a.r.existing.rank - b.r.existing.rank);
  const rho = (k) => spearman(existing.map((x) => x.r.existing.rank), existing.map((x) => -x.score[k]));
  const withLength = rows.filter((x) => x.fam?.length).length;
  return { spec, data, rows, shortlist, existing, rhoPriority: rho('priority'), rhoTurkish: rho('turkish'), rhoSitelinks: data.spearmanEditorialVsSignal, coverage: { withLength, total: rows.length } };
}

function shortlistRow(a, x, i) {
  const r = x.r;
  const cats = [...new Set((x.fam?.categories || []).map((c) => c.category.replace(/^Kategori:/, '')))];
  return {
    order: i + 1, section: SECTION_TR[x.section], text: r.text || '(adı yok)', trTitle: r.wikidata?.trTitle || '', entityId: r.entityId, origin: r.origin === 'existing' ? 'mevcut' : 'yeni',
    existingRank: r.origin === 'existing' ? r.existing.rank : '', band: r.validity.band,
    evidence: evidenceFor(r).join('; ') || (r.origin === 'existing' && !r.wikidata ? 'Editör listesi' : '—'),
    uncertainty: x.score.doubts.map((d) => d.detail).join('; ') || 'Belirgin bir şüphe yok',
    whyReview: reasonsFor(a.spec, r, x.fam, x.facts, x.mentions, x.section).join('; '),
    trArticleBytes: x.fam?.length ?? '', trCategories: cats.slice(0, 3).join(', '), otherQuestions: x.mentions.map((m) => m.questionId).join(' '),
    sitelinks: r.signals.sitelinks, reviewPriority: x.score.priority, decision: '', reason: '', reviewer: '', note: '',
  };
}

function shortlistMarkdown(a, generatedAt) {
  const { spec, data, shortlist, existing } = a;
  const count = (s) => shortlist.filter((x) => x.section === s).length;
  const L = [`# İnceleme listesi: \`${spec.questionId}\``, '', `> ${spec.prompt}`, ''];
  L.push(`Üretildi: ${generatedAt}. **${shortlist.length} satır**: ${count('existing-issue')} sorunlu mevcut cevap, ${count('strong')} güçlü yeni aday, ${count('uncertain')} belirsiz aday.`, '');
  L.push('Bu liste **hiçbir şeyi kabul etmez, katman ya da yüzde vermez**. Sıra yalnızca “önce neye bakılmalı” sorusunu yanıtlar. Sıra, soruyla ilgi ve Türkçe tanınırlık işaretlerine dayanır (Türkçe madde uzunluğu, Türkçe kategori, alana özgü bilgi, Nadir’in başka sorularında geçmesi). Uluslararası tanınırlık (dil sayısı) yalnızca %10 ağırlıklı bir eşitlik bozucudur. Sayfa görüntüleme kullanılmadı.', '');
  L.push(`Listede olmayan adaylar silinmedi: hepsi \`pilot/review/${spec.questionId}.review.csv\` içinde duruyor.`, '');
  for (const s of ['existing-issue', 'strong', 'uncertain']) {
    const xs = shortlist.map((x, i) => ({ x, i })).filter(({ x }) => x.section === s);
    if (!xs.length) continue;
    L.push(`## ${SECTION_TR[s]} (${xs.length})`, '');
    L.push(table(['#', 'Türkçe ad', 'Wikidata', 'Durum', 'Bant', 'Geçerlilik kanıtı', 'Ana belirsizlik', 'Neden incelenmeli'], xs.map(({ x, i }) => {
      const row = shortlistRow(a, x, i);
      const name = row.trTitle && row.trTitle !== row.text ? `${row.text}<br><sub>madde: ${row.trTitle}</sub>` : row.text;
      return [row.order, name, qidOf(x.r), statusText(x.r), row.band, row.evidence, row.uncertainty, row.whyReview];
    })), '');
  }
  L.push('## Referans: mevcut cevapların Türkçe işaretleri', '', 'Listeye dahil değil; yeni adayları kıyaslamak için. Puan değil, yalnızca işaretler.', '');
  L.push(table(['#', 'Cevap', 'Wikidata', 'Türkçe madde', 'Türkçe kategori', 'Alan bilgisi', 'Başka soruda', 'Dil sayısı'], existing.map((x) => [
    x.r.existing.rank, x.r.text, qidOf(x.r), x.fam?.length ? fmt(x.fam.length) : '—', x.fam?.categories?.length ? 'evet' : 'hayır',
    a.spec.shortlist.domainReasons(x.facts || {}, { born: x.r.wikidata?.born, died: x.r.wikidata?.died }).join('; ') || '—', x.mentions.map((m) => m.questionId).join(', ') || '—', x.r.signals.sitelinks,
  ])), '');
  return L.join('\n');
}

function problemsMarkdown(results, generatedAt) {
  const L = ['# Mevcut cevap listelerindeki en büyük sorunlar', '', `Üretildi: ${generatedAt}. Hiçbir değişiklik yapılmadı; yalnızca karar için listeleniyor. Katman ya da yüzde önerilmez.`, ''];
  for (const a of results) {
    const { spec, rows, existing } = a;
    L.push(`## \`${spec.questionId}\``, '', `> ${spec.prompt}`, '');
    // 1. Likely missing: strong new candidates whose Turkish signals reach the existing answers' median.
    const medTr = median(existing.map((x) => x.score.turkish));
    const missing = rows.filter((x) => x.r.origin === 'discovered' && x.r.inProposal && !x.score.doubts.some((d) => d.key !== 'no-trwiki') && x.score.turkish >= medTr)
      .sort((p, q) => q.score.turkish - p.score.turkish);
    L.push(`### Listede olmayan, Türkçe işaretleri güçlü adaylar (${missing.length})`, '');
    L.push(`Türkçe tanınırlık işaretleri mevcut cevapların medyanına (${fmt(medTr, 2)}) ulaşan, şüphesi olmayan yeni adaylar. Bu bir popülerlik iddiası değil; “eksik olabilir, bakılmalı” listesidir. İlk 15:`, '');
    L.push(...missing.slice(0, 15).map((x) => `- **${x.r.text}** (${x.r.wikidata.qid}): ${reasonsFor(spec, x.r, x.fam, x.facts, x.mentions, 'strong').join('; ')}`), '');
    // 2. Questionable existing answers.
    const issues = existing.filter((x) => x.score.doubts.length);
    L.push(`### Geçerliliği sorgulanan mevcut cevaplar (${issues.length})`, '');
    L.push(...(issues.length ? issues.map((x) => `- **${x.r.text}** (#${x.r.existing.rank}): ${x.score.doubts.map((d) => d.detail).join('; ')}`) : ['- Yok.']), '');
    // 3. Editorial order vs Turkish signals.
    const byTr = existing.slice().sort((p, q) => q.score.turkish - p.score.turkish);
    const trRank = new Map(byTr.map((x, i) => [x, i + 1]));
    const gaps = existing.map((x) => ({ x, d: x.r.existing.rank - trRank.get(x) })).sort((p, q) => Math.abs(q.d) - Math.abs(p.d)).slice(0, 6);
    L.push('### Editör sırası ile Türkçe işaretlerin en çok ayrıştığı mevcut cevaplar', '', 'Yalnızca sıralama sorusu; yeni katman önerilmiyor. Pozitif fark: Türkçe işaretler editörden daha güçlü.', '');
    L.push(table(['Cevap', 'Editör sırası', 'Türkçe işaret sırası', 'Fark'], gaps.map(({ x, d }) => [x.r.text, x.r.existing.rank, trRank.get(x), d > 0 ? `+${d}` : d])), '');
    // 4. Spelling gaps: aliases Wikidata knows that the bank does not accept.
    const aliasGaps = existing.filter((x) => x.r.aliasProposals?.length);
    if (aliasGaps.length) {
      L.push(`### Bankanın kabul etmediği yaygın yazımlar (${aliasGaps.length} cevapta)`, '', 'Wikidata/Vikipedi’deki Türkçe adlar; oyuncu bunları yazarsa şu an “listemizde yok” alır. İlk 10:', '');
      L.push(...aliasGaps.slice(0, 10).map((x) => `- ${x.r.text}: ${x.r.aliasProposals.slice(0, 4).join(', ')}`), '');
    }
    const open = spec.edgeCases.filter((e) => e.status === 'needs-decision');
    if (open.length) L.push('### Tanım boşlukları (karar gerekli)', '', ...open.map((e) => `- **${e.id}**: ${e.description}`), '');
  }
  return L.join('\n');
}

function comparisonMarkdown(results, generatedAt) {
  const L = ['# İnceleme listeleri: karşılaştırma', '', `Üretildi: ${generatedAt}.`, ''];
  L.push(table(['', ...results.map((a) => `\`${a.spec.questionId}\``)], [
    ['Mevcut cevap', ...results.map((a) => a.data.question.currentAnswers)],
    ['Kaynaklarda bulunan varlık', ...results.map((a) => fmt(a.data.counts.pool))],
    ['Yeni aday', ...results.map((a) => fmt(a.data.records.filter((r) => r.origin === 'discovered').length))],
    ['Kural gereği elenen', ...results.map((a) => a.data.records.filter((r) => r.status === 'auto-rejected').length)],
    ['Bekleyen (yüksek / orta / düşük)', ...results.map((a) => { const p = a.data.records.filter((r) => r.status === 'pending'); const n = (b) => p.filter((r) => r.validity.band === b).length; return `${n('high')} / ${n('medium')} / ${n('low')}`; })],
    ['Kabul / ret (insan)', ...results.map((a) => `${a.data.records.filter((r) => r.status === 'accepted').length} / ${a.data.records.filter((r) => r.status === 'rejected').length}`)],
    ['İnceleme listesi', ...results.map((a) => a.shortlist.length)],
    ['— sorunlu mevcut', ...results.map((a) => a.shortlist.filter((x) => x.section === 'existing-issue').length)],
    ['— güçlü yeni', ...results.map((a) => a.shortlist.filter((x) => x.section === 'strong').length)],
    ['— belirsiz', ...results.map((a) => a.shortlist.filter((x) => x.section === 'uncertain').length)],
    ['Ad çakışması (öneriden çıkan)', ...results.map((a) => a.data.conflicts.excluded.length)],
    ['Türkçe madde uzunluğu bilinen', ...results.map((a) => `${a.coverage.withLength} / ${a.coverage.total}`)],
    ['Editör sırası ↔ dil sayısı (Spearman)', ...results.map((a) => fmt(a.rhoSitelinks, 2))],
    ['Editör sırası ↔ Türkçe işaretler', ...results.map((a) => fmt(a.rhoTurkish, 2))],
    ['Editör sırası ↔ inceleme önceliği', ...results.map((a) => fmt(a.rhoPriority, 2))],
    ['Eşleştirici dizini (önerilen tam liste)', ...results.map((a) => `${fmt(a.data.dryRun.timingMs.indexQuestion)} ms`)],
  ]), '');
  L.push('Spearman değerleri yalnızca mevcut cevaplar üzerinde ve tutarlılık kontrolüdür; editör sırası da doğrulanmamış bir tahmindir.', '');
  L.push('## Yöntem', '');
  L.push(`- İnceleme önceliği = ${PRIORITY_WEIGHTS.relevance} × soruyla ilgi + ${PRIORITY_WEIGHTS.turkish} × Türkçe işaretler + ${PRIORITY_WEIGHTS.international} × dil sayısı.`);
  L.push('- Soruyla ilgi = geçerlilik güveni × bant çarpanı, her açık şüphe için −0,15.');
  L.push(`- Türkçe işaretler = mevcut olanların ağırlıklı ortalaması: Türkçe madde uzunluğu ${TURKISH_WEIGHTS.trLength}, Türkçe kategori ${TURKISH_WEIGHTS.trCategory}, alana özgü bilgi ${TURKISH_WEIGHTS.domain}, Nadir’in başka sorularında geçme ${TURKISH_WEIGHTS.bankMention}.`);
  L.push(`- Liste: önce sorunlu mevcut cevaplar, sonra şüphesiz yeni adaylar (önceliğe göre), sonra en fazla ${LIMITS.uncertainQuota} belirsiz aday (Türkçe işaretlere göre). Toplam en fazla ${LIMITS.total}.`);
  L.push('- Sayfa görüntüleme kullanılmadı; Wikimedia Pageviews API’ye istek yapılmadı.', '');
  return L.join('\n');
}

async function main() {
  const offline = process.argv.includes('--offline');
  if (!offline && process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) {
    console.error('HTTPS_PROXY is set: run with NODE_USE_ENV_PROXY=1 so Node uses it.');
    process.exit(2);
  }
  const client = createClient({
    cacheDir: path.join(pilotDir, 'cache'), offline, blockedHosts: ['wikimedia.org'],
    minIntervalMs: { 'query.wikidata.org': 1500 }, maxWaitSec: 90, log: (m) => console.error(m),
  });
  const bank = await loadBank();
  const generatedAt = new Date().toISOString();
  const results = [];
  for (const id of PILOT_QUESTIONS) {
    const a = await analyse(client, bank, id, (m) => console.error(m));
    results.push(a);
    await writeFile(path.join(pilotDir, 'out', `${id}.shortlist.md`), shortlistMarkdown(a, generatedAt) + '\n');
    await mkdir(path.join(pilotDir, 'review'), { recursive: true });
    await mergeWrite(path.join(pilotDir, 'review', `${id}.shortlist.csv`), CSV_COLUMNS, a.shortlist.map((x, i) => shortlistRow(a, x, i)), { key: 'entityId', humanColumns: ['decision', 'reason', 'reviewer'] });
    console.error(`  shortlist ${a.shortlist.length}`);
  }
  await writeFile(path.join(pilotDir, 'out', 'current-list-problems.md'), problemsMarkdown(results, generatedAt) + '\n');
  await writeFile(path.join(pilotDir, 'out', 'shortlist-comparison.md'), comparisonMarkdown(results, generatedAt) + '\n');
  console.error(`\nnetwork requests ${client.stats.network}, cached ${client.stats.cached}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
