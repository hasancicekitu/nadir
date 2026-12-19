// Shared entity records. One record per entity across every question; each value
// carries where it came from and when. Missing values stay null (never "rare").

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Entity type from the kinds an item reaches (first matching profile type wins). */
export function typeFor(profile, kinds) {
  for (const t of profile.types || []) if ((kinds || []).includes(t.kind)) return t.type;
  return profile.defaultType || 'other';
}

/**
 * Record from a Wikidata description.
 * @param {object} d        describe() output for one item
 * @param {object} derived  { kinds: string[]|null, closures: { [as]: string[]|null } }
 */
export function fromWikidata(d, profile, derived) {
  const facts = {};
  for (const [name, value] of Object.entries(d.facts)) facts[name] = { value, source: 'wikidata', retrievedAt: d.retrievedAt };
  for (const [name, value] of Object.entries(derived.closures || {})) facts[name] = { value, source: 'wikidata:P279*', retrievedAt: d.retrievedAt };
  return {
    id: `wd:${d.qid}`,
    qid: d.qid,
    type: typeFor(profile, derived.kinds),
    status: 'active',
    labels: d.labels,
    titles: d.titles,
    aliases: d.aliases,
    classes: d.classes,
    kinds: derived.kinds,
    facts,
    signals: { sitelinks: { value: d.sitelinks, source: 'wikidata', retrievedAt: d.retrievedAt } },
    provenance: { wikidata: { rev: d.rev, modified: d.modified, retrievedAt: d.retrievedAt } },
  };
}

/** Record for an entity with no Wikidata item (editorial id). */
export function editorial(id, { type, name, aliases = [], facts = {}, source, retrievedAt }) {
  const f = {};
  for (const [k, v] of Object.entries(facts)) f[k] = { value: v, source, retrievedAt };
  return {
    id, qid: null, type, status: 'active',
    labels: { tr: name, en: null }, titles: { trwiki: null, enwiki: null }, aliases: { tr: aliases, en: [] },
    classes: [], kinds: null, facts: f,
    signals: { sitelinks: { value: null, source: null, retrievedAt } },
    provenance: { [source]: { retrievedAt } },
  };
}

const TRACKED = ['type', 'labels', 'titles', 'aliases', 'kinds'];

/**
 * Merge a fresh observation into the stored record. The stored record's history
 * (firstSeen, questions) is kept; values are refreshed with their new dates.
 * @returns {{ record, changes: {field, from, to}[] }}
 */
export function mergeEntity(prev, next, { today, questionId }) {
  const changes = [];
  if (prev) {
    for (const k of TRACKED) if (!same(prev[k], next[k])) changes.push({ field: k, from: prev[k], to: next[k] });
    for (const [k, v] of Object.entries(next.facts)) {
      if (prev.facts?.[k] && !same(prev.facts[k].value, v.value)) changes.push({ field: `facts.${k}`, from: prev.facts[k].value, to: v.value });
    }
    const a = prev.signals?.sitelinks?.value, b = next.signals?.sitelinks?.value;
    if (a !== b && a != null && b != null) changes.push({ field: 'signals.sitelinks', from: a, to: b });
  }
  const questions = [...new Set([...(prev?.questions || []), questionId].filter(Boolean))].sort();
  const record = {
    ...next,
    // facts known before and not observed now (another profile asked for them) are kept
    facts: { ...(prev?.facts || {}), ...next.facts },
    provenance: { ...(prev?.provenance || {}), ...next.provenance },
    editorialNames: next.editorialNames ?? prev?.editorialNames,
    questions,
    firstSeen: prev?.firstSeen || today,
    lastVerified: today,
  };
  if (record.editorialNames === undefined) delete record.editorialNames;
  return { record, changes };
}

/** A stored entity the sources no longer describe (deleted or merged item): keep it, mark it. */
export function markMissing(prev, { today, mergedInto = null }) {
  return { ...prev, status: mergedInto ? 'merged' : 'missing', mergedInto: mergedInto || undefined, missingSince: prev.missingSince || today };
}
