// Name conflicts inside a proposed answer list. Two answers that a player would type
// the same way cannot both be answers: the matcher could not tell them apart. The
// pipeline never guesses which one is meant; it keeps the stronger claim in the
// proposal and sends the rest to a human with the reason.
//
// Order of strength: existing bank answers (editorial rank), then new candidates by
// sitelinks (a rough proxy for prominence; NOT a recall estimate).
//
//   same-name      the candidate's main name equals another answer's name or alias:
//                  excluded from the proposal, flagged for review (merge, rename or reject)
//   alias dropped  only an alias clashes: the alias is removed from the weaker
//                  candidate, which stays in the proposal

import { nameKeys } from './link.mjs';

const strength = (r) => (r.origin === 'existing' ? [0, r.existing.rank] : [1, -(r.signals?.sitelinks || 0)]);
const byStrength = (a, b) => {
  const x = strength(a), y = strength(b);
  return x[0] - y[0] || x[1] - y[1] || String(a.entityId).localeCompare(String(b.entityId));
};

/**
 * @param {object} q  the bank question (for suffix/ignoreWords/ordinals rules)
 * @param {object[]} records  proposal candidates (mutated: aliases, validity flags, conflict)
 * @returns {{ kept: object[], excluded: object[], droppedAliases: object[] }}
 */
export function resolveNameConflicts(q, records) {
  const owner = new Map(); // key -> record
  const kept = [], excluded = [], droppedAliases = [];
  for (const r of records.slice().sort(byStrength)) {
    const textKeys = nameKeys(q, r.text);
    const clash = textKeys.map((k) => owner.get(k)).find((o) => o && o !== r);
    if (clash && r.origin !== 'existing') {
      r.conflict = { type: 'same-name', with: clash.entityId, withText: clash.text };
      r.validity.flags.push({ key: 'same-name', detail: `“${r.text}” adı “${clash.text}” (${clash.entityId}) ile aynı yazılıyor` });
      if (r.validity.band === 'high') r.validity.band = 'medium';
      excluded.push(r);
      continue;
    }
    const aliases = [];
    for (const a of r.aliases || []) {
      const ks = nameKeys(q, a);
      const o = ks.map((k) => owner.get(k)).find((x) => x && x !== r);
      if (o && r.origin !== 'existing') droppedAliases.push({ entityId: r.entityId, text: r.text, alias: a, withEntity: o.entityId, withText: o.text });
      else aliases.push(a);
    }
    if (r.origin !== 'existing') r.aliases = aliases;
    for (const k of [...textKeys, ...aliases.flatMap((a) => nameKeys(q, a))]) if (!owner.has(k)) owner.set(k, r);
    kept.push(r);
  }
  return { kept, excluded, droppedAliases };
}
