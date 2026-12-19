// Evidence-based validation: what each source is allowed to prove.
//
// Every source has a role:
//   verify     its observation is evidence for the question's criterion itself
//              (e.g. a Wikidata P166 statement that a competitive Grammy was received)
//   discovery  it finds candidates and adds confidence, but cannot validate on its own
//              (e.g. membership in a Wikipedia category)
//   context    it never adds candidates or confidence; it annotates candidates found by
//              other sources (e.g. "nominated, no recorded win", "honorary award only")
//
// When a question requires verification, a candidate without any verify-role evidence
// stays "uncertain" with verification "pending": it is kept, goes to the review queue,
// and is re-checked automatically on every run, so a verifying source that appears
// later (a new Wikidata statement, a new verifier adapter) promotes it with no human step.
//
// Roles come from the source's "role", else from the evidence policy of the question's
// pattern: award questions accept only statements and editorial lists as verification.

export const ROLES = new Set(['verify', 'discovery', 'context']);
export const EVIDENCE_KIND = { wikidata: 'statement', wikipedia: 'category', editorial: 'editorial' };

/** Pattern defaults. First match wins; questions can override with an "evidence" block. */
export const PATTERN_POLICIES = [
  {
    pattern: /^award-/,
    requireVerification: true,
    verifyKinds: ['statement', 'editorial'],
    requirement: 'Ödülü aldığına dair doğrulayıcı kanıt (kategori üyeliği tek başına yetmez)',
  },
];
const DEFAULT_POLICY = { requireVerification: false, verifyKinds: ['statement', 'category', 'editorial'], requirement: null };

export function evidencePolicy(question) {
  const base = PATTERN_POLICIES.find((p) => p.pattern.test(question.pattern || '')) || DEFAULT_POLICY;
  const { pattern, ...rest } = base;
  return { ...DEFAULT_POLICY, ...rest, ...(question.evidence || {}) };
}

export const kindOf = (src) => src.kind || EVIDENCE_KIND[src.adapter] || 'other';

export function roleOf(src, policy) {
  if (src.role) return src.role;
  return policy.verifyKinds.includes(kindOf(src)) ? 'verify' : 'discovery';
}

/**
 * @param entry  pool entry: { sources: { [srcId]: … } }
 * @returns { status: 'verified' | 'pending' | 'not-required', by: string[], discoveredBy: string[], requirement? }
 */
export function verificationFor(question, policy, entry) {
  const by = [], discoveredBy = [];
  for (const src of question.sources) {
    if (!entry.sources[src.id]) continue;
    const role = roleOf(src, policy);
    if (role === 'verify') by.push(src.id);
    else if (role === 'discovery') discoveredBy.push(src.id);
  }
  if (!policy.requireVerification) return { status: 'not-required', by, discoveredBy };
  return { status: by.length ? 'verified' : 'pending', by, discoveredBy, requirement: policy.requirement };
}

/**
 * Notes that explain an unverified candidate: non-verifying sources with a flag that matched it, tagged
 * category branches it came from (e.g. an honorary-award subcategory).
 * @returns flags [{ key, level: 'note', detail }]
 */
export function evidenceNotes(question, entry, verification) {
  if (verification.status !== 'pending') return [];
  const out = [];
  for (const src of question.sources) {
    const hit = entry.context?.[src.id] || entry.sources[src.id];
    if (!hit) continue;
    if (src.flag && roleOf(src, evidencePolicy(question)) !== 'verify') out.push({ key: src.flag.key, level: 'note', detail: src.flag.detail || src.id });
    const tag = src.tags?.[hit.facts?.category];
    if (tag) out.push({ key: tag.key, level: 'note', detail: tag.detail || hit.facts.category });
  }
  // one note per key; when several sources say the same thing, keep every reason
  const by = new Map();
  for (const f of out) by.set(f.key, by.has(f.key) ? { ...f, detail: `${by.get(f.key).detail}; ${f.detail}` } : f);
  return [...by.values()];
}

/**
 * Related-entity notes, e.g. a band member found only by a category while the band itself
 * holds a verified award: the band's award is not the member's own.
 * related: [{ path: 'facts.memberOf', key, detail }]
 */
export function relatedNotes(question, records, factsOf) {
  const verified = new Map(records.filter((r) => r.verification?.status === 'verified').map((r) => [r.entityId, r]));
  for (const r of records) {
    if (r.verification?.status !== 'pending') continue;
    for (const rel of question.related || []) {
      const ids = [].concat(factsOf(r.entityId, rel.path) || []).map((q) => `wd:${q}`);
      const hits = ids.filter((id) => verified.has(id));
      if (hits.length) r.flags.push({ key: rel.key, level: 'note', detail: `${rel.detail || rel.key}: ${hits.map((id) => verified.get(id).display || id).join(', ')}` });
    }
  }
}
