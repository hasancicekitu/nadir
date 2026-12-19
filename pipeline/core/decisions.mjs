// Editorial decisions: an append-only log per question (content/decisions/<id>.jsonl).
// The pipeline only reads it. New decisions are appended; nothing is ever rewritten.
// The latest decision for an entity wins; older ones stay as history.
//
// { id, questionId, entityId, action: approve|reject|defer|reset,
//   display?, addAliases?, removeAliases?, note?, by, at, basis? }
// basis: fingerprint of what the reviewer saw. If the evidence later changes, the
// decision still applies but the candidate is flagged "decision-stale" for a second look.

import { createHash } from 'node:crypto';

export const ACTIONS = new Set(['approve', 'reject', 'defer', 'reset']);

export function fingerprint(record) {
  const basis = {
    display: record.proposed?.display ?? record.display,
    aliases: (record.proposed?.aliases ?? record.aliases).map((a) => a.text ?? a).sort(),
    sources: Object.keys(record.sources || {}).sort(),
    rules: (record.rules || []).filter((r) => r.outcome !== 'pass' && r.outcome !== 'skipped').map((r) => `${r.id}:${r.outcome}`).sort(),
  };
  return createHash('sha256').update(JSON.stringify(basis)).digest('hex').slice(0, 12);
}

export function makeDecision({ questionId, entityId, action, display, addAliases, removeAliases, note, by, at, basis }) {
  if (!ACTIONS.has(action)) throw new Error(`unknown decision action "${action}" (use ${[...ACTIONS].join(', ')})`);
  if (!questionId || !entityId) throw new Error('decision needs questionId and entityId');
  if (!by) throw new Error('decision needs a reviewer (by)');
  if (!/^\d{4}-\d\d-\d\d$/.test(at || '')) throw new Error('decision needs a date (at: YYYY-MM-DD)');
  const d = { questionId, entityId, action };
  if (display) d.display = display;
  if (addAliases?.length) d.addAliases = addAliases;
  if (removeAliases?.length) d.removeAliases = removeAliases;
  if (note) d.note = note;
  d.by = by; d.at = at;
  if (basis) d.basis = basis;
  d.id = `d-${at}-${createHash('sha256').update(JSON.stringify(d)).digest('hex').slice(0, 8)}`;
  return d;
}

export function latestByEntity(decisions) {
  const out = new Map();
  for (const d of decisions) out.set(d.entityId, d); // file order is time order
  return out;
}

/** Apply the latest decision to a candidate record (mutates). */
export function applyDecision(record, d) {
  if (!d) return record;
  record.decision = { id: d.id, action: d.action, by: d.by, at: d.at, note: d.note || null };
  record.reviewState = d.action === 'reset' ? null : d.action === 'approve' ? 'approved' : d.action === 'reject' ? 'rejected' : 'deferred';
  if (record.origin !== 'existing') {
    if (d.display) record.display = d.display;
    if (d.removeAliases?.length) record.aliases = record.aliases.filter((a) => !d.removeAliases.includes(a.text));
    for (const t of d.addAliases || []) if (!record.aliases.some((a) => a.text === t)) record.aliases.push({ text: t, from: `decision:${d.id}` });
  }
  if (d.basis && d.basis !== (record.basis ?? fingerprint(record))) {
    record.flags.push({ key: 'decision-stale', level: 'review', detail: `evidence changed since ${d.id} (${d.at})` });
  }
  return record;
}
