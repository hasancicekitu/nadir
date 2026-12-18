#!/usr/bin/env node
// Closed-list completeness audit. Read-only: reads the bank, queries Wikidata (cached,
// throttled, through the pilot HTTP client) and writes a report to pilot/out/.
//
//   NODE_USE_ENV_PROXY=1 node pilot/tools/closed-audit.mjs [--offline]
//
// Generic: every closed question is described by one declarative entry in
// pilot/specs/closed-lists.mjs. Source members are linked to bank answers with the
// game's own matcher (the question's suffixes, ordinals and ignored words apply), so no
// question needs its own linking code. Nothing is added to the bank.
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBank } from '../../tools/check-bank.mjs';
import { createMatcher } from '../../src/core/match.js';
import { createClient } from './lib/http.mjs';
import { sparql } from './lib/wikidata.mjs';
import { CLOSED_LISTS } from '../specs/closed-lists.mjs';

const PILOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const offline = process.argv.includes('--offline');
const client = createClient({
  cacheDir: path.join(PILOT, 'cache'), offline,
  minIntervalMs: { 'query.wikidata.org': 1500 }, blockedHosts: ['wikimedia.org'],
});

const stripParen = (s) => (s ? s.replace(/\s*\(.*?\)\s*$/, '').trim() : s);
// Generic name cleanup for source labels: "Serik (ilçe)", "İbradı ilçesi", "Kemer district".
const TYPE_WORDS = /\s+(ilçesi|ili|district|province)$/i;
const variants = (name) => {
  const out = new Set([name]);
  const a = stripParen(name);
  out.add(a);
  out.add(a.replace(TYPE_WORDS, ''));
  if (a.includes(':')) out.add(a.split(':')[0].trim()); // "Hattuşa: Hitit Başkenti" -> "Hattuşa"
  return [...out].filter(Boolean);
};

/** Wrap a spec's pattern: one row per member with Turkish label, aliases, trwiki title, extra. */
function memberQuery(where) {
  return `SELECT ?item ?trLabel ?enLabel ?trTitle (GROUP_CONCAT(DISTINCT ?al; separator="|") AS ?aliases)
       (GROUP_CONCAT(DISTINCT STR(?ex); separator=", ") AS ?extra) WHERE {
  { SELECT DISTINCT ?item ?ex WHERE { ${where.replace(/\?extra\b/g, '?ex')} } }
  OPTIONAL { ?item rdfs:label ?trLabel FILTER(lang(?trLabel) = "tr") }
  OPTIONAL { ?item rdfs:label ?enLabel FILTER(lang(?enLabel) = "en") }
  OPTIONAL { ?item skos:altLabel ?al FILTER(lang(?al) = "tr") }
  OPTIONAL { ?a schema:about ?item; schema:isPartOf <https://tr.wikipedia.org/>; schema:name ?trTitle }
} GROUP BY ?item ?trLabel ?enLabel ?trTitle`;
}

export async function auditList(spec, bank, matcher) {
  const q = bank.questions.find((x) => x.id === spec.questionId);
  if (!q) throw new Error(`no question ${spec.questionId}`);
  const base = { questionId: q.id, prompt: q.prompt, info: q.info || null, bankCount: q.answers.length, expected: spec.expected ?? null, kind: spec.kind, automation: spec.automation, note: spec.note || null };
  if (spec.kind !== 'wikidata') return { ...base, why: spec.why, other: spec.other };

  let rows = await sparql(client, memberQuery(spec.where));
  if (spec.keep) rows = rows.filter(spec.keep);
  const linked = new Map(); // answerIndex -> [members]
  const unlinked = [];
  const fuzzy = [];
  for (const r of rows) {
    const raw = [r.trLabel, r.trTitle, ...(r.aliases ? r.aliases.split('|') : []), r.enLabel, ...(spec.names ? spec.names(r) : [])].filter(Boolean);
    const names = new Set(raw.flatMap(variants));
    let hit = null;
    for (const n of names) {
      const res = matcher.check(q, n);
      if (res.status === 'ok') { hit = { index: res.answerIndex, via: res.via, name: n }; if (res.via !== 'fuzzy') break; }
    }
    const m = { qid: r.item, label: r.trLabel || r.enLabel || r.item, extra: r.extra || null };
    if (!hit) { unlinked.push(m); continue; }
    if (hit.via === 'fuzzy') fuzzy.push({ ...m, answer: q.answers[hit.index].text, name: hit.name });
    if (!linked.has(hit.index)) linked.set(hit.index, []);
    linked.get(hit.index).push(m);
  }
  const bankOnly = q.answers.map((a, i) => ({ a, i })).filter(({ i }) => !linked.has(i)).map(({ a }) => a.text);
  const merged = [...linked.entries()].filter(([, ms]) => ms.length > 1).map(([i, ms]) => ({ answer: q.answers[i].text, members: ms.map((m) => m.label) }));
  return {
    ...base,
    sourceCount: rows.length,
    matched: linked.size,
    sourceOnly: unlinked,         // in the source, not in the bank: missing answers OR source noise
    bankOnly,                     // in the bank, not found in the source: source gap, naming, or extra answer
    merged,                       // several source members reached one bank answer (editorial merge or duplicates)
    fuzzyLinks: fuzzy,            // linked only through typo tolerance: check by eye
  };
}

function verdict(r) {
  if (r.kind !== 'wikidata') return 'Yapılandırılmış kaynak yok';
  const exp = r.expected;
  if (!r.sourceOnly.length && !r.bankOnly.length) return 'Kaynakla birebir aynı';
  if (r.bankOnly.length && !r.sourceOnly.length) return 'Kaynak eksik (banka daha tam)';
  if (exp && r.bankCount === exp && r.matched === exp) return 'Banka tam; kaynakta fazlalık';
  return 'Fark var: incelenmeli';
}

const AUTO_TR = { full: 'Tam', partial: 'Kısmi', none: 'Yok' };

function render(results, when) {
  const L = [];
  const P = (...x) => L.push(...x);
  P('# Kapalı listelerin tamlık denetimi', '');
  P(`Üretildi: ${when}. **Salt okuma:** bankaya cevap eklenmedi, üretim dosyası değişmedi. Kaynak: Wikidata Query Service (önbellekli); sayfa görüntüleme kullanılmadı.`, '');
  P('Yöntem:',
    '',
    '- Her kapalı soru `pilot/specs/closed-lists.mjs` içinde tek bir bildirimsel kayıtla tanımlı. Soruya özel kod yok.',
    '- Kaynağın her üyesi, oyunun kendi eşleştiricisiyle soruya yazılarak bankadaki cevaba bağlandı. Türkçe etiket, takma adlar, trwiki başlığı ve İngilizce etiket denendi. Sorunun ekleri, sıra sayıları ve yok sayılan kelimeleri de geçerli.',
    '- **Kaynakta var, bankada yok:** eksik cevap adayı *ya da* kaynağın gürültüsü (yanlış sınıflanmış öğe, kural dışı kayıt). Otomatik eklenmez.',
    '- **Bankada var, kaynakta yok:** kaynağın eksiği, ad farkı ya da bankada fazladan bir cevap.',
    '- “Otomasyon” sütunu, kaynağın bu listeyi elle araştırma olmadan ne ölçüde sürdürebileceğini söyler.', '');

  P('## Özet', '');
  P('| Soru | Belirtilen | Banka | Kaynak | Eşleşen | Kaynakta var / bankada yok | Bankada var / kaynakta yok | Durum | Otomasyon |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of results) {
    const w = r.kind === 'wikidata';
    P(`| \`${r.questionId}\` | ${r.expected ?? '—'} | ${r.bankCount} | ${w ? r.sourceCount : '—'} | ${w ? r.matched : '—'} | ${w ? r.sourceOnly.length : '—'} | ${w ? r.bankOnly.length : '—'} | ${verdict(r)} | ${AUTO_TR[r.automation]} |`);
  }
  P('');
  const by = (a) => results.filter((r) => r.automation === a).map((r) => `\`${r.questionId}\``).join(', ') || '—';
  P('## Hangi listeler otomatik sürdürülebilir?', '');
  P(`- **Tam (Wikidata listeyi tanımlıyor):** ${by('full')}`);
  P(`- **Kısmi (Wikidata + editoryal kural ya da ikinci kaynak):** ${by('partial')}`);
  P(`- **Yapılandırılmış kaynak yok (resmî liste / editör listesi / spor veritabanı):** ${by('none')}`, '');

  P('## Soru soru ayrıntı', '');
  for (const r of results) {
    P(`### \`${r.questionId}\` — ${r.prompt}`, '');
    if (r.info) P(`Soru bilgisi: ${r.info}`, '');
    P(`- Otomasyon: **${AUTO_TR[r.automation]}**. ${r.note || ''}`);
    if (r.kind !== 'wikidata') {
      P(`- Neden yapılandırılmış kaynak yok: ${r.why}`, `- Kullanılabilecek kaynak: ${r.other}`, '');
      continue;
    }
    P(`- Banka ${r.bankCount}${r.expected ? ` (soruda belirtilen ${r.expected})` : ''}, kaynak ${r.sourceCount}, eşleşen ${r.matched}. **${verdict(r)}.**`);
    const fmt = (m) => `${m.label}${m.extra ? ` (${m.extra})` : ''} [${m.qid}]`;
    if (r.sourceOnly.length) P(`- Kaynakta var, bankada yok (${r.sourceOnly.length}): ${r.sourceOnly.map(fmt).join('; ')}`);
    if (r.bankOnly.length) P(`- Bankada var, kaynakta bulunamadı (${r.bankOnly.length}): ${r.bankOnly.join('; ')}`);
    if (r.merged.length) P(`- Bir cevaba birden çok kaynak üyesi bağlandı: ${r.merged.map((m) => `${m.answer} ← ${m.members.join(', ')}`).join('; ')}`);
    if (r.fuzzyLinks.length) P(`- Yalnız yazım toleransıyla bağlananlar (gözle kontrol): ${r.fuzzyLinks.map((f) => `${f.name} → ${f.answer}`).join('; ')}`);
    P('');
  }
  return L.join('\n') + '\n';
}

async function main() {
  const bank = await loadBank();
  const matcher = createMatcher({ questions: bank.questions, gazetteer: bank.gazetteer });
  const closed = bank.questions.filter((q) => q.setType === 'closed').map((q) => q.id);
  const specIds = CLOSED_LISTS.map((s) => s.questionId);
  const missingSpec = closed.filter((id) => !specIds.includes(id));
  if (missingSpec.length) throw new Error(`closed questions without an audit entry: ${missingSpec.join(', ')}`);
  const results = [];
  for (const spec of CLOSED_LISTS) {
    process.stderr.write(`${spec.questionId} `);
    results.push(await auditList(spec, bank, matcher));
  }
  const when = new Date().toISOString();
  await writeFile(path.join(PILOT, 'out', 'closed-lists-audit.json'), JSON.stringify({ generatedAt: when, results }, null, 1) + '\n');
  await writeFile(path.join(PILOT, 'out', 'closed-lists-audit.md'), render(results, when));
  process.stderr.write(`\nclosed audit: ${results.length} lists, network ${client.stats.network}, cached ${client.stats.cached} → pilot/out/closed-lists-audit.md\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
