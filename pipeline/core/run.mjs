// One question through the shared pipeline:
//   discover -> redirects -> describe (+ subclass closures) -> link existing answers
//   -> shared entity store -> names -> rules -> evidence (roles, verification)
//   -> alias quality -> validity -> decisions -> duplicates / conflicts
//   -> incremental merge -> membership + review queue
// Nothing is published: the bank is only read.

import { createHash } from 'node:crypto';
import { adapterFor } from '../sources/index.mjs';
import * as wikidata from '../sources/wikidata.mjs';
import { edId, isWd, qidOf, wdId } from './ids.mjs';
import { editorial, fromWikidata, markMissing, mergeEntity } from './entity.mjs';
import { spellings, stripQualifier } from './names.mjs';
import { evaluateRules } from './rules.mjs';
import { evidenceFor, validate } from './validate.mjs';
import { evidenceNotes, evidencePolicy, relatedNotes, roleOf, verificationFor } from './evidence.mjs';
import { aliasLookups, checkAliases } from './aliases.mjs';
import { gameIndex, homonymsElsewhere, nearNames, possibleDuplicates, resolveNames, sharedEntities } from './dedupe.mjs';
import { applyDecision, fingerprint, latestByEntity } from './decisions.mjs';
import { linkBankAnswers } from './link.mjs';
import { resolve } from './config.mjs';

const mapValues = (o, f) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, f(v)]));

/** Describe items and derive kinds / closures for a profile. Returns Map<entityId, record>. */
async function describeAll(client, qids, profile, today) {
  const out = new Map();
  if (!qids.length) return out;
  const desc = await wikidata.describe(client, qids, profile, { today });
  const classKinds = await wikidata.closures(client, [...desc.values()].flatMap((d) => d.classes), profile.kinds || {});
  const extra = {};
  for (const c of profile.closures || []) {
    extra[c.as] = await wikidata.closures(client, [...desc.values()].flatMap((d) => d.facts[c.fact] || []), c.roots);
  }
  for (const d of desc.values()) {
    const kinds = d.classes.length ? [...new Set(d.classes.flatMap((c) => classKinds.get(c) || []))].sort() : null;
    const closures = {};
    for (const c of profile.closures || []) {
      const vals = d.facts[c.fact] || [];
      closures[c.as] = vals.length ? [...new Set(vals.flatMap((v) => extra[c.as].get(v) || []))].sort() : null;
    }
    out.set(wdId(d.qid), fromWikidata(d, profile, { kinds, closures }));
  }
  return out;
}

export function configHash(question, profile) {
  return createHash('sha256').update(JSON.stringify({ question, profile })).digest('hex').slice(0, 12);
}

export async function runQuestion({ question, profile, client, bank, store, today, baseDir, log = () => {} }) {
  const { names: policy, rules } = resolve(question, profile);
  const bankQ = question.bankQuestionId ? bank.questions.find((q) => q.id === question.bankQuestionId) : null;
  if (question.bankQuestionId && !bankQ) throw new Error(`${question.id}: bank question ${question.bankQuestionId} not found`);
  if (bankQ && bankQ.prompt !== question.prompt) throw new Error(`${question.id}: prompt differs from the bank question`);
  const keyRules = { suffixes: bankQ?.suffixes ?? question.suffixes, ignoreWords: bankQ?.ignoreWords ?? question.ignoreWords, ordinals: bankQ?.ordinals ?? question.ordinals };
  const edType = profile.edType || profile.defaultType || 'other';
  const evPolicy = evidencePolicy(question);

  // 1. Discovery: every source adds observations to one pool keyed by entity id.
  //    Context sources run last and only annotate candidates the others found.
  const pool = new Map();
  const touch = (id) => {
    if (!pool.has(id)) pool.set(id, { id, sources: {}, titles: {}, editorialNames: [], context: {} });
    return pool.get(id);
  };
  const sourceStats = {}, noItem = [];
  const ordered = [...question.sources.filter((s) => roleOf(s, evPolicy) !== 'context'), ...question.sources.filter((s) => roleOf(s, evPolicy) === 'context')];
  for (const src of ordered) {
    const obs = await adapterFor(src.adapter).discover(client, src, { today, baseDir });
    if (roleOf(src, evPolicy) === 'context') {
      let matched = 0;
      for (const o of obs) {
        const e = o.qid && pool.get(wdId(o.qid));
        if (!e) continue;
        e.context[src.id] = { facts: o.facts || {}, retrievedAt: o.retrievedAt };
        matched++;
      }
      sourceStats[src.id] = { adapter: src.adapter, role: 'context', observations: obs.length, matched, withoutItem: 0 };
      log(`  ${src.id} (${src.adapter}, context): ${obs.length} observations, ${matched} on candidates`);
      continue;
    }
    let withoutItem = 0;
    for (const o of obs) {
      let id;
      if (o.qid) id = wdId(o.qid);
      else {
        const name = stripQualifier(o.title || o.names?.tr || '');
        if (!name) continue;
        id = edId(edType, name);
        withoutItem++;
        noItem.push({ source: src.id, title: o.title, entityId: id });
      }
      const e = touch(id);
      e.sources[src.id] = { facts: o.facts || {}, retrievedAt: o.retrievedAt, ...(o.title ? { title: o.title } : {}) };
      if (o.wiki && o.title) e.titles[o.wiki] = o.title;
      for (const n of [o.names?.tr, ...(o.names?.aliases || [])]) if (n && !e.editorialNames.includes(n)) e.editorialNames.push(n);
      if (o.sourceLabel) e.sourceLabel = o.sourceLabel;
    }
    sourceStats[src.id] = { adapter: src.adapter, role: roleOf(src, evPolicy), observations: obs.length, withoutItem };
    log(`  ${src.id} (${src.adapter}): ${obs.length} observations${withoutItem ? `, ${withoutItem} without a Wikidata item` : ''}`);
  }
  const discovered = pool.size;
  const multiSource = [...pool.values()].filter((e) => Object.keys(e.sources).length > 1).length;

  // 2. Merged Wikidata items (redirects), for this run's pool and the previous membership.
  const prev = await store.loadMembership(question.id);
  const prevByKey = new Map((prev?.candidates || []).map((c) => [c.key || c.entityId, c]));
  const red = await wikidata.redirects(client, [...new Set([...pool.keys(), ...[...prevByKey.values()].map((c) => c.entityId)])].filter(isWd).map(qidOf));
  const redirected = [];
  for (const [oldQ, newQ] of red) {
    const from = wdId(oldQ), to = wdId(newQ);
    redirected.push({ from, to });
    if (pool.has(from)) {
      const o = pool.get(from);
      pool.delete(from);
      const t = touch(to);
      Object.assign(t.sources, o.sources); Object.assign(t.titles, o.titles); Object.assign(t.context, o.context);
      t.mergedFrom = [...(t.mergedFrom || []), from];
    }
  }

  // 3. Describe everything the sources found.
  log(`  describing ${[...pool.keys()].filter(isWd).length} items`);
  const fresh = await describeAll(client, [...pool.keys()].filter(isWd).map(qidOf), profile, today);
  const missingItems = [...pool.keys()].filter((id) => isWd(id) && !fresh.has(id));

  // 4. Link existing bank answers (type-constrained name lookup for the ones the pool misses).
  let links = [];
  if (bankQ) {
    links = linkBankAnswers(bankQ, [...fresh.values()]);
    const unlinked = links.filter((l) => !l.entityId);
    if (unlinked.length) {
      const names = unlinked.flatMap((l) => [bankQ.answers[l.answerIndex].text, ...(bankQ.answers[l.answerIndex].aliases || [])]);
      const found = await wikidata.findByNames(client, names, profile.lookupRoots || []);
      const extra = [];
      for (const l of unlinked) {
        const a = bankQ.answers[l.answerIndex];
        const hits = [];
        for (const n of [a.text, ...(a.aliases || [])]) for (const h of found.get(n) || []) if (!hits.some((x) => x.qid === h.qid)) hits.push(h);
        hits.sort((x, y) => y.sitelinks - x.sitelinks);
        if (!hits.length) continue;
        const inPool = hits.find((h) => fresh.has(wdId(h.qid)));
        const pick = inPool || hits[0];
        Object.assign(l, { entityId: wdId(pick.qid), via: inPool ? 'name-lookup' : 'name-lookup-outside-sources', alternatives: hits.filter((h) => h !== pick).map((h) => wdId(h.qid)) });
        if (!fresh.has(l.entityId)) extra.push(pick.qid);
      }
      for (const [id, r] of await describeAll(client, extra, profile, today)) fresh.set(id, r);
    }
    for (const l of links) if (!l.entityId) Object.assign(l, { entityId: edId(edType, bankQ.answers[l.answerIndex].text), via: 'editorial-id' });
  }

  // 5. Editorial records for entities without a Wikidata item.
  for (const [id, e] of pool) if (!isWd(id)) {
    const src = Object.keys(e.sources)[0];
    fresh.set(id, editorial(id, { type: edType, name: stripQualifier(e.sources[src].title || e.editorialNames[0]), aliases: e.editorialNames.slice(1), facts: {}, source: src, retrievedAt: today }));
    if (e.titles.trwiki || e.titles.enwiki) fresh.get(id).titles = { trwiki: e.titles.trwiki || null, enwiki: e.titles.enwiki || null };
  }
  for (const l of links) if (!fresh.has(l.entityId)) fresh.set(l.entityId, editorial(l.entityId, { type: edType, name: l.text, source: 'bank', retrievedAt: today }));
  for (const [id, e] of pool) if (isWd(id) && fresh.has(id) && e.editorialNames.length) fresh.get(id).editorialNames = e.editorialNames;

  // 6. Shared entity store: refresh, keep history, mark missing and merged items.
  const stored = await store.loadEntities();
  const entityChanges = [];
  let newEntities = 0, sharedWithOtherQuestions = 0;
  for (const [id, rec] of fresh) {
    const before = stored.get(id);
    if (!before) newEntities++;
    else if ((before.questions || []).some((q) => q !== question.id)) sharedWithOtherQuestions++;
    const { record, changes } = mergeEntity(before, rec, { today, questionId: question.id });
    stored.set(id, record);
    if (changes.length && before) entityChanges.push({ id, changes });
  }
  for (const id of missingItems) if (stored.has(id)) stored.set(id, markMissing(stored.get(id), { today }));
  for (const r of redirected) if (stored.has(r.from)) stored.set(r.from, markMissing(stored.get(r.from), { today, mergedInto: r.to }));

  // 7. Candidate records.
  const decisions = await store.readDecisions(question.id);
  const latest = latestByEntity(decisions);
  const records = [];
  const linkedIds = new Map();
  for (const l of links) {
    if (!linkedIds.has(l.entityId)) linkedIds.set(l.entityId, []);
    linkedIds.get(l.entityId).push(l);
  }
  const build = (id, link) => {
    const ent = stored.get(id);
    const entry = pool.get(id) || { sources: {}, titles: {}, context: {} };
    const view = {
      kinds: ent.kinds, facts: mapValues(ent.facts, (f) => f.value), labels: ent.labels, titles: ent.titles,
      source: mapValues(entry.sources, (s) => s.facts), sources: Object.keys(entry.sources),
    };
    const names = spellings(ent, policy, keyRules);
    view.names = { display: names.display };
    const ruleResults = evaluateRules(rules, view, { today });
    const evidence = evidenceFor(question, entry, view);
    const verification = verificationFor(question, evPolicy, entry);
    const flags = [...evidenceNotes(question, entry, verification)];
    const a = link ? bankQ.answers[link.answerIndex] : null;
    if (!link && !names.display) flags.push({ key: 'no-display-name', level: 'review', detail: 'no usable Latin-script name' });
    if (ent.status !== 'active') flags.push({ key: `entity-${ent.status}`, level: 'review', detail: ent.mergedInto ? `merged into ${ent.mergedInto}` : 'not returned by Wikidata' });
    if (!isWd(id)) flags.push({ key: 'no-wikidata-item', level: 'note', detail: 'editorial id' });
    if (link) {
      if (link.via === 'near') flags.push({ key: 'link-near', level: 'review', detail: 'linked through a one-letter difference' });
      if (link.alternatives.length) flags.push({ key: 'ambiguous-link', level: 'review', detail: `also: ${link.alternatives.slice(0, 5).join(', ')}` });
      if (!Object.keys(entry.sources).length) flags.push({ key: 'existing-not-in-sources', level: 'review', detail: `no source lists this answer (${link.via})` });
    }
    const r = {
      key: id, entityId: id, type: ent.type,
      origin: link ? 'existing' : 'discovered',
      bank: link ? { index: link.answerIndex, text: a.text, aliases: a.aliases || [], pop: a.pop } : null,
      display: link ? a.text : names.display,
      aliases: link ? (a.aliases || []).map((t) => ({ text: t, from: 'bank' })) : names.aliases,
      proposed: link ? { display: names.display, aliases: names.aliases } : null,
      namesDropped: names.dropped.length,
      labels: ent.labels, titles: ent.titles,
      sources: mapValues(entry.sources, (s) => ({ retrievedAt: s.retrievedAt, facts: s.facts })),
      context: mapValues(entry.context, (s) => ({ retrievedAt: s.retrievedAt, facts: s.facts })),
      evidence, verification, rules: ruleResults.filter((x) => x.outcome !== 'pass'), flags,
      validity: validate({ evidence, ruleResults, flags, maxStatus: question.maxStatus, verification }),
      visibility: { sitelinks: ent.signals?.sitelinks?.value ?? null, trwiki: !!ent.titles?.trwiki, enwiki: !!ent.titles?.enwiki },
      recognition: null,
      rarity: link ? { status: 'anchored', pop: a.pop } : { status: 'unassigned' },
      link: link ? { via: link.via, alternatives: link.alternatives } : null,
      reviewState: null, decision: null,
    };
    r.basis = fingerprint(r);
    return r;
  };
  for (const [id, ls] of linkedIds) ls.forEach((l, i) => { const r = build(id, l); if (i) r.key = `${id}#bank${l.answerIndex}`; records.push(r); });
  for (const id of pool.keys()) if (!linkedIds.has(id) && stored.has(id)) records.push(build(id, null));

  // 7b. Related-entity notes (band credit) and alias quality, before editors' overrides.
  const factOf = (id, p) => (p.startsWith('facts.') ? stored.get(id)?.facts?.[p.slice(6)]?.value : undefined);
  relatedNotes(question, records, factOf);
  const need = aliasLookups(records, stored, policy);
  const works = await wikidata.worksBy(client, need.qids, { ...(policy.aliasChecks || {}) }.workProps || []);
  const givenNames = need.firstNames.length ? await wikidata.givenNameSexes(client, need.firstNames) : new Map();
  const { held: aliasesHeld } = checkAliases(records, { entities: stored, policy, works, givenNames });

  // 8. Decisions, then duplicates and conflicts, then final validity (flags included).
  let decisionsApplied = 0;
  for (const r of records) if (latest.has(r.entityId)) { applyDecision(r, latest.get(r.entityId)); decisionsApplied++; }
  const shared = sharedEntities(records);
  const { conflicts, droppedAliases } = resolveNames(keyRules, records);
  const near = nearNames(keyRules, records);
  const duplicates = possibleDuplicates(near, stored, records);
  const homonyms = homonymsElsewhere(gameIndex(bank, bankQ?.id), records);
  for (const r of records) {
    const ruleResults = r.rules;
    r.validity = validate({ evidence: r.evidence, ruleResults, flags: r.flags, maxStatus: question.maxStatus, verification: r.verification });
    if (r.origin === 'existing' && r.validity.hardFails.length) r.flags.push({ key: 'existing-fails-rule', level: 'review', detail: r.validity.hardFails.map((h) => h.key).join(', ') });
  }

  // 9. Incremental merge: dates, status history; candidates that disappeared are kept.
  const now = new Set(records.map((r) => r.key));
  for (const r of records) {
    const p = prevByKey.get(r.key);
    r.firstSeen = p?.firstSeen || today;
    r.lastSeen = today;
    if (p && p.validity?.status !== r.validity.status) r.previousStatus = p.validity.status;
    else if (p?.previousStatus) r.previousStatus = p.previousStatus; // keep the last change on record
    // a candidate kept for later verification that a source now verifies: promoted automatically
    if (p?.verification?.status === 'pending' && r.verification?.status === 'verified') r.verification.since = today;
    else if (p?.verification?.since && r.verification?.status === 'verified') r.verification.since = p.verification.since;
  }
  let carried = 0;
  for (const [k, p] of prevByKey) {
    if (now.has(k)) continue;
    carried++;
    const c = { ...p, flags: [...(p.flags || []).filter((f) => f.key !== 'source-dropped'), { key: 'source-dropped', level: 'review', detail: `no source has returned it since ${p.lastSeen}` }] };
    c.missingSince = p.missingSince || today;
    c.validity = { ...p.validity, status: p.validity.status === 'rejected' ? 'rejected' : 'uncertain' };
    // no source vouches for it now: nothing verifies it until one does again
    if (evPolicy.requireVerification) c.verification = { status: 'pending', by: [], discoveredBy: [], requirement: evPolicy.requirement, note: 'no source returns it' };
    c.reviewState = null; c.decision = null;
    if (latest.has(c.entityId)) applyDecision(c, latest.get(c.entityId));
    records.push(c);
  }

  // 10. Save.
  const counts = countStatuses(records);
  const runEntry = { at: today, configHash: configHash(question, profile), sources: sourceStats, counts };
  await store.saveEntities(stored);
  await store.saveMembership(question.id, {
    questionId: question.id, bankQuestionId: question.bankQuestionId || null, ruleVersion: question.ruleVersion || 1,
    lastRun: today, runs: [...(prev?.runs || []).filter((x) => x.at !== today).slice(-9), runEntry], candidates: records,
  });

  return {
    question, profile, records, counts, sourceStats, links,
    stats: {
      discovered, multiSource, noItem, redirected, missingItems, carried, newEntities, sharedWithOtherQuestions,
      entityChanges, decisionsLogged: decisions.length, decisionsApplied,
      verification: countVerification(records), aliasesHeld,
    },
    dedupe: { shared, conflicts, droppedAliases, near, duplicates, homonyms },
    entities: stored,
  };
}

/** Verification outcomes of discovered candidates; newlyVerified = pending last run, verified now. */
export function countVerification(records) {
  const c = { verified: 0, pending: 0, notRequired: 0, newlyVerified: 0, byStatus: {} };
  for (const r of records) {
    if (r.origin === 'existing') continue;
    const v = r.verification?.status;
    if (v === 'verified') { c.verified++; if (r.verification.since === r.lastSeen) c.newlyVerified++; }
    else if (v === 'pending') c.pending++;
    else c.notRequired++;
    const k = `${v || 'not-required'}/${r.validity.status}`;
    c.byStatus[k] = (c.byStatus[k] || 0) + 1;
  }
  return c;
}

export function countStatuses(records) {
  const c = { total: records.length, existing: 0, validated: 0, uncertain: 0, rejected: 0, approved: 0, editorRejected: 0, deferred: 0 };
  for (const r of records) {
    if (r.origin === 'existing') c.existing++;
    else c[r.validity.status]++;
    if (r.reviewState === 'approved') c.approved++;
    if (r.reviewState === 'rejected') c.editorRejected++;
    if (r.reviewState === 'deferred') c.deferred++;
  }
  return c;
}
