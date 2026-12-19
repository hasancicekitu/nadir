// Duplicates and ambiguous names.
//   - one entity, many sources          merged by id (counted)
//   - merged Wikidata items              redirect -> current id (counted)
//   - two existing answers, one entity   shared-entity (review)
//   - two candidates, one spelling       same-name: the weaker one waits for a human
//   - an alias that another answer owns  dropped from the weaker candidate (listed)
//   - near spellings                     listed; the matcher disables fuzzy between them
//   - a name used elsewhere in the game  homonym-elsewhere (note for the reviewer)

import { editDistance } from '../../src/core/match.js';
import { nameKeys } from './names.mjs';

const STATUS_RANK = { existing: 0, approved: 1, validated: 2, uncertain: 3, rejected: 4 };
const rankOf = (r) => (r.origin === 'existing' ? 0 : r.reviewState === 'approved' ? 1 : STATUS_RANK[r.validity.status]);

/** Stronger claims first: existing answers (bank order), approved, validated, confidence, visibility, id. */
export function byStrength(a, b) {
  return rankOf(a) - rankOf(b)
    || (a.bank?.index ?? 1e9) - (b.bank?.index ?? 1e9)
    || b.validity.confidence - a.validity.confidence
    || (b.visibility?.sitelinks ?? -1) - (a.visibility?.sitelinks ?? -1)
    || a.entityId.localeCompare(b.entityId);
}

/**
 * Resolve spelling clashes inside one question. Mutates records (aliases, flags).
 * Rejected candidates take part neither as owners nor as victims.
 */
export function resolveNames(rules, records) {
  const owner = new Map();
  const conflicts = [], droppedAliases = [];
  for (const r of records.filter((x) => x.validity.status !== 'rejected' || x.origin === 'existing').sort(byStrength)) {
    if (!r.display) continue;
    const textKeys = nameKeys(rules, r.display);
    const clash = textKeys.map((k) => owner.get(k)).find((o) => o && o !== r);
    if (clash && r.origin !== 'existing') {
      const kind = clash.origin === 'existing' ? 'same-name-as-existing' : 'same-name';
      r.flags.push({ key: kind, level: 'review', detail: `“${r.display}” is spelled like “${clash.display}” (${clash.entityId})`, with: clash.entityId });
      conflicts.push({ type: kind, entityId: r.entityId, display: r.display, with: clash.entityId, withDisplay: clash.display });
      continue;
    }
    const kept = [];
    for (const a of r.aliases) {
      const ks = nameKeys(rules, a.text);
      const o = ks.map((k) => owner.get(k)).find((x) => x && x !== r);
      if (o && r.origin !== 'existing') droppedAliases.push({ entityId: r.entityId, display: r.display, alias: a.text, owner: o.entityId, ownerDisplay: o.display });
      else kept.push(a);
    }
    if (r.origin !== 'existing') r.aliases = kept;
    for (const k of [...textKeys, ...kept.flatMap((a) => nameKeys(rules, a.text))]) if (!owner.has(k)) owner.set(k, r);
  }
  return { conflicts, droppedAliases };
}

/** Pairs of different candidates whose keys differ by one edit (length ≥ 6). */
export function nearNames(rules, records) {
  const keys = [];
  for (const r of records) {
    if (!r.display || r.validity.status === 'rejected' || r.flags.some((f) => f.key.startsWith('same-name'))) continue;
    for (const t of [r.display, ...r.aliases.map((a) => a.text)]) for (const k of nameKeys(rules, t)) keys.push({ k, r });
  }
  keys.sort((a, b) => a.k.length - b.k.length);
  const pairs = new Map();
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length && keys[j].k.length - keys[i].k.length <= 1; j++) {
      const a = keys[i], b = keys[j];
      if (a.r === b.r || a.k.length < 6) continue;
      if (editDistance(a.k, b.k, 1) <= 1) {
        const id = [a.r.entityId, b.r.entityId].sort().join(' ');
        if (!pairs.has(id)) pairs.set(id, { a: a.r.display, b: b.r.display, keys: [a.k, b.k], ids: id.split(' ') });
      }
    }
  }
  return [...pairs.values()];
}

/** Answer keys of every other question and of the gazetteer: key -> [{ questionId, text }]. */
export function gameIndex(bank, excludeQuestionId) {
  const idx = new Map();
  const add = (k, v) => { if (!k) return; if (!idx.has(k)) idx.set(k, []); idx.get(k).push(v); };
  for (const q of bank.questions) {
    if (q.id === excludeQuestionId) continue;
    for (const a of q.answers) for (const t of [a.text, ...(a.aliases || [])]) for (const k of nameKeys({}, t)) add(k, { questionId: q.id, text: a.text });
  }
  for (const g of bank.gazetteer || []) for (const k of nameKeys({}, g.text)) add(k, { questionId: 'gazetteer', text: g.text, desc: g.desc });
  return idx;
}

export function homonymsElsewhere(index, records) {
  const out = [];
  for (const r of records) {
    if (!r.display || r.validity.status === 'rejected') continue;
    const hits = new Map();
    for (const k of nameKeys({}, r.display)) for (const h of index.get(k) || []) hits.set(`${h.questionId}\n${h.text}`, h);
    if (hits.size) {
      const list = [...hits.values()];
      r.flags.push({ key: 'homonym-elsewhere', level: 'note', detail: list.map((h) => `${h.questionId}: ${h.text}`).join('; ') });
      out.push({ entityId: r.entityId, display: r.display, elsewhere: list });
    }
  }
  return out;
}

/** Existing answers linked to the same entity. */
export function sharedEntities(records) {
  const by = new Map();
  for (const r of records) if (r.origin === 'existing' && r.entityId) {
    if (!by.has(r.entityId)) by.set(r.entityId, []);
    by.get(r.entityId).push(r);
  }
  const out = [];
  for (const [id, list] of by) if (list.length > 1) {
    for (const r of list) r.flags.push({ key: 'shared-entity', level: 'review', detail: `${list.map((x) => x.bank.text).join(' / ')} → ${id}` });
    out.push({ entityId: id, answers: list.map((x) => x.bank.text) });
  }
  return out;
}

/**
 * Near-spelled pairs that also share a birth / release / founding year are probably one
 * entity with two ids (e.g. a duplicated Wikidata item). The weaker record waits for a human.
 */
export function possibleDuplicates(pairs, entities, records, factNames = ['born', 'released', 'inception']) {
  const byId = new Map(records.map((r) => [r.entityId, r]));
  const year = (v) => (v === null || v === undefined ? null : String(v).slice(0, 4));
  const out = [];
  for (const p of pairs) {
    const [a, b] = p.ids.map((id) => entities.get(id));
    const ra = byId.get(p.ids[0]), rb = byId.get(p.ids[1]);
    if (!a || !b || !ra || !rb) continue;
    const shared = factNames.find((f) => year(a.facts?.[f]?.value) !== null && year(a.facts[f].value) === year(b.facts?.[f]?.value));
    if (!shared) continue;
    const [strong, weak] = [ra, rb].sort(byStrength);
    weak.flags.push({ key: 'possible-duplicate', level: 'review', detail: `“${weak.display}” ~ “${strong.display}” (${strong.entityId}), same ${shared} ${year(a.facts[shared].value)}`, with: strong.entityId });
    out.push({ keep: strong.entityId, review: weak.entityId, a: strong.display, b: weak.display, shared });
  }
  return out;
}
