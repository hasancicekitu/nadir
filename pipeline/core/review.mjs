// Review queue: every candidate a human has to look at, most useful first, as JSON
// and as a CSV sheet. Re-running merges into the sheet and never overwrites what a
// person typed (pilot sheets.mergeWrite). Filled rows become decisions on import.

import { mergeWrite, readCsv } from '../../pilot/tools/lib/sheets.mjs';
import { makeDecision, latestByEntity, fingerprint } from './decisions.mjs';

export const QUEUE_COLUMNS = ['priority', 'entityId', 'display', 'aliases', 'held_aliases', 'origin', 'status', 'verification', 'confidence', 'evidence', 'issues', 'sitelinks', 'trwiki', 'enwiki',
  'decision', 'display_override', 'add_aliases', 'remove_aliases', 'note', 'reviewer'];
export const HUMAN_COLUMNS = ['decision', 'display_override', 'add_aliases', 'remove_aliases', 'note', 'reviewer'];

const needsReview = (r) => {
  if (r.reviewState === 'approved' || r.reviewState === 'rejected') return r.flags.some((f) => f.key === 'decision-stale' || f.key === 'source-dropped');
  if (r.origin === 'existing') return r.flags.some((f) => f.level === 'review') || r.validity.hardFails.length > 0;
  return r.validity.status === 'uncertain' || r.flags.some((f) => f.level === 'review');
};

function group(r) {
  if (r.origin === 'existing') return 0;
  if (r.flags.some((f) => f.key === 'decision-stale')) return 1;
  if (r.flags.some((f) => f.key.startsWith('same-name'))) return 2;
  // only waiting for an independent verifying source: re-checked automatically every run
  if (r.verification?.status === 'pending' && r.validity.review.every((x) => x.key === 'unverified') && !r.validity.hardFails.length) return 4;
  return 3;
}

export function buildQueue(records) {
  return records.filter(needsReview).sort((a, b) => group(a) - group(b)
    || (b.visibility?.sitelinks ?? -1) - (a.visibility?.sitelinks ?? -1)
    || a.entityId.localeCompare(b.entityId))
    .map((r, i) => ({ priority: i + 1, record: r }));
}

export function queueRow({ priority, record: r }) {
  return {
    priority,
    entityId: r.entityId,
    display: r.display || '',
    aliases: r.aliases.map((a) => a.text).join(' | '),
    held_aliases: ((r.origin === 'existing' ? r.proposed?.aliasesHeld : r.aliasesHeld) || []).map((a) => `${a.text} [${a.check}]`).join(' | '),
    origin: r.origin,
    status: r.origin === 'existing' ? 'existing' : r.validity.status,
    verification: r.verification?.status === 'verified' ? `verified: ${r.verification.by.join(' + ')}` : r.verification?.status === 'pending' ? 'pending' : '',
    confidence: r.validity.confidence,
    evidence: r.evidence.map((e) => `${e.key} (${e.weight}${e.role && e.role !== 'verify' ? `, ${e.role}` : ''})`).join('; '),
    issues: [...r.validity.hardFails, ...r.validity.review, ...r.flags.filter((f) => f.level === 'note'),
      ...(r.validity.status === 'uncertain' && !r.validity.review.length
        ? [{ key: 'low-confidence', detail: `${r.validity.confidence} < 0.8; only ${r.evidence.filter((e) => !e.key.startsWith('support:')).map((e) => e.key).join(' + ') || 'no source'}` }] : [])]
      .map((f) => `${f.key}${f.detail ? `: ${f.detail}` : ''}`).filter((x, i, a) => a.indexOf(x) === i).join(' · '),
    sitelinks: r.visibility?.sitelinks ?? '',
    trwiki: r.titles?.trwiki || '',
    enwiki: r.titles?.enwiki || '',
  };
}

export async function writeQueueCsv(file, queue) {
  return mergeWrite(file, QUEUE_COLUMNS, queue.map(queueRow), { key: 'entityId', humanColumns: HUMAN_COLUMNS });
}

const ACTION_WORDS = {
  approve: 'approve', onay: 'approve', kabul: 'approve', evet: 'approve', yes: 'approve', accept: 'approve',
  reject: 'reject', ret: 'reject', red: 'reject', hayir: 'reject', hayır: 'reject', no: 'reject',
  defer: 'defer', ertele: 'defer', later: 'defer', reset: 'reset',
};
const list = (s) => String(s || '').split('|').map((x) => x.trim()).filter(Boolean);

/**
 * Turn filled sheet rows into new decisions. Works with this queue's columns and with
 * the pilot review sheets (entityId, decision, reason, reviewer). A row that repeats the
 * latest decision for that entity adds nothing.
 */
export function decisionsFromRows(rows, { questionId, existing = [], records = new Map(), today, defaultReviewer }) {
  const latest = latestByEntity(existing);
  const out = [], skipped = [];
  for (const row of rows) {
    const word = String(row.decision || '').trim().toLocaleLowerCase('tr-TR');
    if (!word) continue;
    const action = ACTION_WORDS[word];
    if (!action) { skipped.push({ entityId: row.entityId, reason: `unknown decision "${row.decision}"` }); continue; }
    const rec = records.get(row.entityId);
    const d = makeDecision({
      questionId, entityId: row.entityId, action,
      display: (row.display_override || '').trim() || undefined,
      addAliases: list(row.add_aliases), removeAliases: list(row.remove_aliases),
      note: (row.note || row.reason || '').trim() || undefined,
      by: (row.reviewer || '').trim() || defaultReviewer,
      at: today,
      basis: rec ? rec.basis ?? fingerprint(rec) : undefined,
    });
    const prev = latest.get(row.entityId);
    const sameAsPrev = prev && prev.action === d.action && (prev.display || '') === (d.display || '')
      && JSON.stringify(prev.addAliases || []) === JSON.stringify(d.addAliases || [])
      && JSON.stringify(prev.removeAliases || []) === JSON.stringify(d.removeAliases || []);
    if (sameAsPrev) continue;
    out.push(d);
  }
  return { decisions: out, skipped };
}

export { readCsv };
