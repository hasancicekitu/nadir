// Review shortlist: which candidates a person should look at first, and why.
//
// The review priority is an ORDER FOR REVIEWING, not a popularity estimate. It mixes
// question relevance (validity evidence, minus open doubts) with Turkish-language
// familiarity signals. International fame (number of Wikipedia language editions)
// is only a 10% tie-breaker. No tier or recall value is produced here.

import { fold } from '../../../src/core/match.js';
import { stripQualifier } from './link.mjs';

export const PRIORITY_WEIGHTS = { relevance: 0.35, turkish: 0.55, international: 0.10 };
export const TURKISH_WEIGHTS = { trLength: 0.35, trCategory: 0.25, domain: 0.25, bankMention: 0.15 };
export const LIMITS = { total: 100, uncertainQuota: 25 };

const BAND_FACTOR = { high: 1, medium: 0.85, editor: 0.8, low: 0.5, reject: 0 };
const UNCERTAIN_FLAGS_PENALTY = 0.15;
// Doubts that are shown to the reviewer but neither lower the priority nor move a
// candidate to the "uncertain" section: they concern the spelling, not the identity.
export const SOFT_DOUBTS = new Set(['no-trwiki', 'name-check']);
const isHard = (d) => !SOFT_DOUBTS.has(d.key);

const nameKey = (s) => fold(stripQualifier(s).toLocaleLowerCase('tr')).replace(/[^\p{L}\p{N}]/gu, '');

const log10p = (x) => Math.log10(1 + Math.max(0, x || 0));
const clamp = (x) => Math.max(0, Math.min(1, x));

/** Distinct doubts about a record: flags, same-name conflict, weak band, missing Turkish article. */
export function doubtsOf(r) {
  const out = [];
  const seen = new Set();
  for (const f of r.validity.flags) if (!seen.has(f.key)) { seen.add(f.key); out.push({ key: f.key, detail: f.detail }); }
  if (r.conflict && !seen.has('same-name')) out.push({ key: 'same-name', detail: `Aynı yazılan başka cevap: ${r.conflict.withText}` });
  for (const h of r.validity.hardFails) out.push({ key: h.key, detail: `Kurala aykırı: ${h.detail}` });
  if (r.validity.band === 'low') out.push({ key: 'weak-evidence', detail: 'Kanıt zayıf (düşük güven bandı)' });
  if (r.wikidata && !r.wikidata.trTitle) out.push({ key: 'no-trwiki', detail: 'Türkçe Vikipedi maddesi yok' });
  // The proposed name comes from the Turkish article title; when the Turkish label says
  // something else (e.g. title "Valide Sultan (…)", label "Halime Sultan"), a person must pick.
  const label = r.wikidata?.trLabel;
  if (r.origin !== 'existing' && label && r.text && nameKey(label) !== nameKey(r.text)) {
    out.push({ key: 'name-check', detail: `Ad kontrolü: önerilen ad “${r.text}”, Wikidata Türkçe etiketi “${label}”` });
  }
  if (r.origin === 'existing' && !r.wikidata) out.push({ key: 'no-link', detail: r.existing.wikidataOutsidePool?.length ? 'Wikidata’da var ama hiçbir kaynakta değil: kaynak kuralları kapsamıyor' : 'Wikidata’da bulunamadı' });
  return out;
}

/**
 * Score one record. `fam` = { length, categories }, `facts` = spec facts row.
 * `ctx` gives question-wide maxima for normalisation.
 */
export function scoreRecord(spec, r, fam, facts, mentions, ctx) {
  const doubts = doubtsOf(r);
  const conf = r.validity.confidence ?? 0.6; // editorial answers with no Wikidata: neutral
  const relevance = clamp(conf * (BAND_FACTOR[r.validity.band] ?? 0.5) - UNCERTAIN_FLAGS_PENALTY * doubts.filter(isHard).length);

  const parts = {};
  if (fam?.length) parts.trLength = log10p(fam.length) / ctx.maxLogLength;
  parts.trCategory = fam?.categories?.length ? Math.max(...fam.categories.map((c) => (c.depth === 0 ? 1 : c.depth === 1 ? 0.6 : 0.3))) : 0;
  const c = { born: r.wikidata?.born ?? null, died: r.wikidata?.died ?? null };
  parts.domain = clamp(spec.shortlist.domainScore(facts || {}, ctx, c));
  parts.bankMention = Math.min(1, mentions.length / 2);
  let wsum = 0, acc = 0;
  for (const [k, w] of Object.entries(TURKISH_WEIGHTS)) if (parts[k] !== undefined) { acc += w * parts[k]; wsum += w; }
  const turkish = wsum ? acc / wsum : 0;
  const international = log10p(r.signals.sitelinks) / ctx.maxLogSitelinks;
  const priority = PRIORITY_WEIGHTS.relevance * relevance + PRIORITY_WEIGHTS.turkish * turkish + PRIORITY_WEIGHTS.international * international;
  return {
    priority: Math.round(1000 * priority) / 1000,
    relevance: Math.round(1000 * relevance) / 1000,
    turkish: Math.round(1000 * turkish) / 1000,
    international: Math.round(1000 * international) / 1000,
    parts, doubts,
  };
}

const kb = (n) => `${Math.round(n / 1000)} bin karakter`;

/** Why this row deserves a reviewer's attention (Turkish, short). */
export function reasonsFor(spec, r, fam, facts, mentions, section) {
  const out = [];
  if (r.origin === 'existing') out.push(`Oyunda zaten var (editör sırası #${r.existing.rank})`);
  if (fam?.length) out.push(`Türkçe maddesi ${kb(fam.length)}`);
  const cats = [...new Set((fam?.categories || []).filter((x) => x.depth === 0).map((x) => x.category.replace(/^Kategori:/, '')))];
  if (cats.length) out.push(`Türkçe kategori: ${cats.slice(0, 3).join(', ')}`);
  out.push(...spec.shortlist.domainReasons(facts || {}, { born: r.wikidata?.born, died: r.wikidata?.died }));
  if (mentions.length) out.push(`Nadir’de başka soruda geçiyor: ${mentions.slice(0, 2).map((m) => `${m.questionId} (${m.text})`).join(', ')}`);
  if (section === 'uncertain') out.push('Kapsam ya da kimlik kararı gerekiyor');
  if (section === 'existing-issue') out.push('Mevcut cevabın geçerliliği sorgulanıyor');
  return out;
}

/** Validity evidence in a few words. */
export function evidenceFor(r) {
  return r.validity.evidence.filter((e) => e.weight >= 0.1).map((e) => e.detail);
}

/**
 * Build the shortlist.
 *  1. existing answers with validation issues (always shown)
 *  2. uncertain candidates (flags, conflicts, weak evidence): up to `uncertainQuota`, by Turkish familiarity
 *  3. strong new candidates (high/medium, in the proposal, no doubts): by review priority
 * Auto-rejected candidates are never shortlisted (they are counted in the report).
 */
export function buildShortlist(rows, { total = LIMITS.total, uncertainQuota = LIMITS.uncertainQuota } = {}) {
  const existingIssues = rows.filter((x) => x.r.origin === 'existing' && x.score.doubts.some((d) => d.key !== 'name-check'))
    .sort((a, b) => a.r.existing.rank - b.r.existing.rank).map((x) => ({ ...x, section: 'existing-issue' }));
  const pool = rows.filter((x) => x.r.origin === 'discovered' && ['pending', 'accepted'].includes(x.r.status));
  const doubtful = (x) => x.score.doubts.some(isHard) || !x.r.inProposal;
  // Uncertain picks: medium/high band first (real edge cases), weak-evidence ones only after.
  const uncertainOrder = (a, b) => (a.r.validity.band === 'low') - (b.r.validity.band === 'low') || b.score.turkish - a.score.turkish || b.score.priority - a.score.priority;
  const uncertain = pool.filter(doubtful).sort(uncertainOrder)
    .slice(0, Math.max(0, Math.min(uncertainQuota, total - existingIssues.length))).map((x) => ({ ...x, section: 'uncertain' }));
  const room = Math.max(0, total - existingIssues.length - uncertain.length);
  const strong = pool.filter((x) => !doubtful(x)).sort((a, b) => b.score.priority - a.score.priority)
    .slice(0, room).map((x) => ({ ...x, section: 'strong' }));
  // If there are too few strong candidates, give the room back to uncertain ones.
  const spare = total - existingIssues.length - uncertain.length - strong.length;
  const moreUncertain = spare > 0 ? pool.filter(doubtful).sort(uncertainOrder)
    .slice(uncertain.length, uncertain.length + spare).map((x) => ({ ...x, section: 'uncertain' })) : [];
  return [...existingIssues, ...strong, ...uncertain, ...moreUncertain];
}
