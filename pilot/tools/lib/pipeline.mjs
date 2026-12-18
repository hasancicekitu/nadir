// One pilot question, end to end: discover -> link -> describe -> assess -> signals ->
// dry run. Produces candidate records (see pilot/SCHEMA.md). Accepts nothing.

import { sparql, categoryMembers, describe, labels } from './wikidata.mjs';
import { fetchMonthly, monthWindow, summarize } from './pageviews.mjs';
import { RateLimited, OfflineMiss, BlockedHost } from './http.mjs';
import { linkExisting, proposeNames } from './link.mjs';
import { assessValidity } from './confidence.mjs';
import { composite, spearman } from './signals.mjs';
import { dryRun } from './collisions.mjs';
import { resolveNameConflicts } from './conflicts.mjs';
import { tierFor } from '../../../src/core/scoring.js';

const HUMAN = 'Q5';
const FEMALE = 'Q6581072';

/** Gather every source of a spec into one pool: qid -> { sources: { [id]: facts }, names }. */
export async function discover(client, spec, log = () => {}) {
  const pool = new Map();
  const touch = (qid) => {
    if (!pool.has(qid)) pool.set(qid, { qid, sources: {}, trLabel: null, trTitle: null, sitelinks: 0 });
    return pool.get(qid);
  };
  const counts = {};
  for (const src of spec.sources) {
    if (src.kind === 'sparql') {
      const rows = await sparql(client, src.query);
      const seen = new Set();
      for (const r of rows) {
        if (!r.item || !/^Q\d+$/.test(r.item)) continue;
        const c = touch(r.item);
        seen.add(r.item);
        c.trLabel ??= r.trLabel ?? null;
        c.trTitle ??= r.trTitle ?? null;
        c.sitelinks = Math.max(c.sitelinks, r.sitelinks || 0);
        const facts = {};
        for (const [k, type] of Object.entries(src.facts || {})) facts[k] = r[k] === undefined ? null : type === 'number' ? Number(r[k]) : r[k];
        c.sources[src.id] = { ...(c.sources[src.id] || {}), ...facts };
      }
      counts[src.id] = seen.size;
    } else if (src.kind === 'category') {
      const members = await categoryMembers(client, src.category, src.depth || 0);
      for (const [qid, m] of members) {
        const c = touch(qid);
        c.trTitle ??= m.title;
        c.sources[src.id] = { category: m.category, depth: m.depth };
      }
      counts[src.id] = members.size;
    }
    log(`  source ${src.id}: ${counts[src.id]} entities`);
  }
  // Sources marked linkOnly (e.g. "is a padişah") never create candidates on their own.
  const linkOnly = new Set(spec.sources.filter((s) => s.linkOnly).map((s) => s.id));
  return { pool, counts, linkOnly };
}

/** Existing answers whose name appears nowhere in the pool: try their spellings as labels/aliases anywhere. */
async function lookupByName(client, q, unlinked) {
  if (!unlinked.length) return new Map();
  const spellings = new Map();
  for (const u of unlinked) {
    const a = q.answers[u.answerIndex];
    for (const s of [a.text, ...(a.aliases || [])]) spellings.set(s, u.answerIndex);
  }
  const esc = (s) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const rows = await sparql(client, `SELECT ?name ?item ?sitelinks WHERE {
  VALUES ?name { ${[...spellings.keys()].map((s) => `"${esc(s)}"@tr`).join(' ')} }
  ?item rdfs:label|skos:altLabel ?name ; wikibase:sitelinks ?sitelinks .
}`);
  const out = new Map(); // answerIndex -> [{ qid, sitelinks }]
  for (const r of rows) {
    const i = spellings.get(r.name);
    if (!out.has(i)) out.set(i, []);
    out.get(i).push({ qid: r.item, sitelinks: r.sitelinks || 0 });
  }
  return out;
}

/**
 * @param {object} o
 * @param {object} o.client  http client
 * @param {object} o.spec
 * @param {object} o.bank    loadBank() result
 * @param {Date}   o.today
 * @param {object} [o.review] entityId -> { decision, reason, reviewer }
 * @param {number} [o.pageviewLimit]  max articles to fetch views for (existing answers first); 0 = disabled
 */
export async function runQuestion({ client, spec, bank, today, review = new Map(), pageviewLimit = 0, log = () => {} }) {
  const q = bank.questions.find((x) => x.id === spec.questionId);
  if (!q) throw new Error(`question ${spec.questionId} not in bank`);
  if (q.prompt !== spec.prompt) throw new Error(`${q.id}: spec prompt differs from bank prompt`);

  // 1. Discover.
  const { pool, counts, linkOnly } = await discover(client, spec, log);
  const proposed = [...pool.values()].filter((c) => Object.keys(c.sources).some((s) => !linkOnly.has(s)) && spec.discoveryFilter(c));
  log(`  pool ${pool.size}, after discovery filter ${proposed.length}`);

  // 2. Link existing answers (against the whole pool, not just the filtered part).
  let links = linkExisting(q, pool, { manualLinks: spec.manualLinks });
  const outside = new Map(); // answerIndex -> qid found in Wikidata but outside every source
  const unlinked = links.filter((l) => !l.qid);
  const byName = await lookupByName(client, q, unlinked);
  for (const l of unlinked) {
    const hits = (byName.get(l.answerIndex) || []).sort((a, b) => b.sitelinks - a.sitelinks);
    const inPool = hits.find((h) => pool.has(h.qid));
    if (inPool) Object.assign(l, { qid: inPool.qid, via: 'alias' });
    else if (hits.length) outside.set(l.answerIndex, hits.map((h) => h.qid));
  }

  // 3. Describe every entity we will show.
  const linkedQids = links.filter((l) => l.qid).map((l) => l.qid);
  const ids = [...new Set([...proposed.map((c) => c.qid), ...linkedQids])];
  log(`  describing ${ids.length} entities`);
  const facts = await describe(client, ids);
  // Labels for classes and countries, for flags and reports (one shared map).
  const classLabels = await labels(client, [...new Set([...facts.values()].flatMap((f) => [...f.classes, ...f.countries]))]);

  // 4. Records.
  const existingByQid = new Map();
  for (const l of links) if (l.qid && !existingByQid.has(l.qid)) existingByQid.set(l.qid, l);
  const records = [];
  const make = (qid, existingLink) => {
    const f = facts.get(qid) || {};
    const p = pool.get(qid) || { sources: {} };
    const c = {
      qid, sources: p.sources, sitelinks: f.sitelinks ?? p.sitelinks ?? 0,
      trLabel: f.trLabel ?? p.trLabel, enLabel: f.enLabel, trTitle: f.trTitle ?? p.trTitle,
      aliases: f.aliases || [], classes: f.classes || [], classLabels, countries: f.countries || [],
      isHuman: (f.classes || []).includes(HUMAN), isFemale: f.sex === FEMALE, born: f.born, died: f.died,
    };
    const names = proposeNames(q, c);
    const validity = assessValidity(spec, c);
    if (!existingLink && !names.text) {
      // Nothing a player could type: no Turkish or English label at all.
      validity.hardFails.push({ key: 'no-name', detail: 'Türkçe ya da İngilizce adı yok' });
      validity.band = 'reject';
    }
    const a = existingLink ? q.answers[existingLink.answerIndex] : null;
    return {
      entityId: `wd:${qid}`,
      text: a ? a.text : names.text,
      aliases: a ? a.aliases : names.aliases,
      aliasProposals: a ? names.aliases.filter((x) => x !== a.text && !a.aliases.includes(x)) : [],
      origin: a ? 'existing' : 'discovered',
      existing: a ? { rank: existingLink.answerIndex + 1, pop: a.pop, tier: tierFor(a.pop).name, linkedVia: existingLink.via, alternatives: existingLink.alternatives } : null,
      status: null,
      validity,
      wikidata: {
        qid, trLabel: c.trLabel, enLabel: c.enLabel, trTitle: c.trTitle, sitelinks: c.sitelinks,
        classes: c.classes.map((x) => classLabels[x] || x), born: c.born, died: c.died,
        sources: Object.keys(c.sources),
      },
      signals: { sitelinks: c.sitelinks, trArticle: Boolean(c.trTitle), pageviews: null },
      signalScore: null,
      recall: { estimate: null, low: null, high: null, method: null, note: 'awaiting calibration against human ratings' },
      share: null,
      rarity: { score: null, tier: null, locked: false },
      review: null,
    };
  };
  for (const qid of ids) records.push(make(qid, existingByQid.get(qid)));
  // Existing answers without any entity keep an editorial id.
  for (const l of links) {
    if (l.qid) continue;
    const a = q.answers[l.answerIndex];
    records.push({
      entityId: `ed:${q.id}:${l.answerIndex + 1}`, text: a.text, aliases: a.aliases, aliasProposals: [], origin: 'existing',
      existing: { rank: l.answerIndex + 1, pop: a.pop, tier: tierFor(a.pop).name, linkedVia: null, alternatives: [], wikidataOutsidePool: outside.get(l.answerIndex) || [] },
      status: null, validity: { confidence: null, band: 'editor', evidence: [{ key: 'editor', weight: 0, detail: 'Mevcut banka cevabı; Wikidata eşleşmesi yok' }], hardFails: [], flags: [] },
      wikidata: null, signals: { sitelinks: 0, trArticle: false, pageviews: null }, signalScore: null,
      recall: { estimate: null, low: null, high: null, method: null, note: 'awaiting calibration against human ratings' },
      share: null, rarity: { score: null, tier: null, locked: false }, review: null,
    });
  }
  // Two existing answers linked to one entity is itself a finding.
  const sharedLinks = [...new Set(linkedQids.filter((x, i) => linkedQids.indexOf(x) !== i))];

  // 5. Status: existing answers stay; hard fails auto-reject; the rest wait for a human.
  for (const r of records) {
    const d = review.get(r.entityId);
    if (d && d.decision) r.review = { decision: d.decision, reason: d.reason || '', reviewer: d.reviewer || '' };
    if (r.origin === 'existing') r.status = 'existing';
    else if (r.validity.band === 'reject') r.status = 'auto-rejected';
    else if (r.review?.decision === 'accept') r.status = 'accepted';
    else if (r.review?.decision === 'reject') r.status = 'rejected';
    else r.status = 'pending';
  }

  // 6. Page views (only when explicitly enabled): existing answers first, then by sitelinks.
  const win = monthWindow(today, 24);
  let fetched = 0, stoppedBy = pageviewLimit > 0 ? null : 'disabled';
  if (pageviewLimit > 0) {
    const wanted = records.filter((r) => r.wikidata?.trTitle && r.status !== 'auto-rejected')
      .sort((a, b) => (b.origin === 'existing') - (a.origin === 'existing') || b.signals.sitelinks - a.signals.sitelinks);
    for (const r of wanted) {
      if (fetched >= pageviewLimit) { stoppedBy = 'limit'; break; }
      try {
        const pv = await fetchMonthly(client, r.wikidata.trTitle, win);
        r.signals.pageviews = { ...summarize(pv.monthly, win.months), window: `${win.start}-${win.end}`, found: pv.found };
        fetched++;
      } catch (e) {
        if (e instanceof RateLimited || e instanceof OfflineMiss || e instanceof BlockedHost) { stoppedBy = e.name; break; }
        throw e;
      }
    }
    // No Turkish article means no Turkish page views: a real zero, not missing data.
    for (const r of records) if (!r.signals.pageviews && r.wikidata && !r.wikidata.trTitle) r.signals.pageviews = { months: win.months, median: 0, mean: 0, max: 0, peakRatio: null, window: `${win.start}-${win.end}`, found: false };
  }
  const pvMissing = records.filter((r) => r.wikidata && !r.signals.pageviews && r.status !== 'auto-rejected').length;
  log(`  page views ${stoppedBy === 'disabled' ? 'disabled (no requests made)' : `fetched ${fetched}${stoppedBy ? ` (stopped: ${stoppedBy})` : ''}`}, missing ${pvMissing}`);

  // 7. Uncalibrated signal ordering over everything still in play.
  const inPlay = records.filter((r) => !['auto-rejected', 'rejected'].includes(r.status) && r.wikidata);
  composite(inPlay);
  const ex = records.filter((r) => r.origin === 'existing' && r.signalScore);
  const rho = spearman(ex.map((r) => r.existing.rank), ex.map((r) => r.signalScore.rank));

  // 8. Proposal = existing answers + every non-rejected high/medium candidate, after
  //    name conflicts are resolved (see conflicts.mjs). Then a dry run through the matcher.
  const proposalIn = records.filter((r) => r.status === 'existing' || r.status === 'accepted' || (r.status === 'pending' && ['high', 'medium'].includes(r.validity.band)));
  const conflicts = resolveNameConflicts(q, proposalIn);
  for (const r of records) r.inProposal = false;
  for (const r of conflicts.kept) r.inProposal = true;
  const existingOrder = conflicts.kept.filter((r) => r.origin === 'existing').sort((a, b) => a.existing.rank - b.existing.rank);
  const fresh = conflicts.kept.filter((r) => r.origin !== 'existing');
  const dry = dryRun(bank, q.id, [...existingOrder, ...fresh].map((r) => ({ text: r.text, aliases: r.aliases })));

  return {
    question: { id: q.id, prompt: q.prompt, currentAnswers: q.answers.length },
    counts: { sources: counts, pool: pool.size, afterFilter: proposed.length },
    links: links.map((l) => ({ ...l, outsidePool: outside.get(l.answerIndex) || [] })),
    sharedLinks,
    records,
    pageviews: { window: `${win.start}-${win.end}`, fetched, missing: pvMissing, stoppedBy },
    spearmanEditorialVsSignal: rho,
    conflicts: {
      excluded: conflicts.excluded.map((r) => ({ entityId: r.entityId, text: r.text, with: r.conflict.with, withText: r.conflict.withText })),
      droppedAliases: conflicts.droppedAliases,
    },
    dryRun: dry,
  };
}
