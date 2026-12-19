// Validity of a candidate as an answer to the question ("is it correct?").
// Kept apart from visibility ("is it well known?"), recognition (survey / gameplay)
// and rarity (anchored values, not assigned here).
//
//   rejected   a rule with onFail/onMissing "reject" fired
//   validated  confidence ≥ 0.8, verifying evidence where the question requires it
//              (core/evidence.mjs), and nothing asks for a human
//   uncertain  everything else: goes to the review queue (never deleted)
//
// Bands reuse the pilot's thresholds (pilot/tools/lib/confidence.mjs).

import { band, BANDS } from '../../pilot/tools/lib/confidence.mjs';
import { get } from './rules.mjs';
import { evidencePolicy, roleOf } from './evidence.mjs';

const round2 = (x) => Math.round(x * 100) / 100;

function when(cond, facts) {
  const v = get(facts, cond.path);
  if ('min' in cond) return Number(v) >= cond.min;
  if ('equals' in cond) return v === cond.equals;
  return v !== undefined && v !== null && !(Array.isArray(v) && !v.length);
}

/** Evidence from the sources that returned the candidate, plus supporting facts. */
export function evidenceFor(config, entry, view) {
  const ev = [];
  const policy = evidencePolicy(config);
  for (const src of config.sources) {
    const hit = entry.sources[src.id];
    const role = roleOf(src, policy);
    if (!hit || role === 'context') continue;
    let weight = src.weight;
    for (const w of src.weightWhen || []) if (when(w, hit.facts || {})) { weight = w.weight; break; }
    ev.push({ key: src.id, weight, role, detail: src.claim || src.id, retrievedAt: hit.retrievedAt });
  }
  for (const s of config.support || []) {
    if (when({ path: s.path }, view)) ev.push({ key: `support:${s.path}`, weight: s.weight, detail: s.detail || s.path });
  }
  return ev;
}

export function validate({ evidence, ruleResults, flags = [], maxStatus = null, verification = null }) {
  const confidence = round2(Math.min(1, evidence.reduce((s, e) => s + e.weight, 0)));
  const hardFails = ruleResults.filter((r) => r.effect === 'reject');
  const review = [
    ...(verification?.status === 'pending'
      ? [{ key: 'unverified', detail: `${verification.requirement || 'doğrulayıcı kaynak gerekli'}; yalnızca ${verification.discoveredBy.join(' + ') || 'keşif kaynağı'}` }] : []),
    ...ruleResults.filter((r) => r.effect === 'review').map((r) => ({ key: `rule:${r.id}`, detail: r.detail })),
    ...flags.filter((f) => f.level === 'review'),
  ];
  const b = band(confidence, { hardFails, flags: review });
  let status = b === 'reject' ? 'rejected' : b === 'high' ? 'validated' : 'uncertain';
  if (status === 'validated' && maxStatus === 'uncertain') status = 'uncertain';
  const level = confidence >= BANDS.high ? 'high' : confidence >= BANDS.medium ? 'medium' : 'low';
  return { status, confidence, level, hardFails: hardFails.map((r) => ({ key: `rule:${r.id}`, detail: r.detail })), review };
}
