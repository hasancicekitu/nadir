// Experimental rarity (Nadir V0.2, behind a feature flag; Classic stays the default).
//
// A compact, versioned dataset built offline from the rarity engine
// (`npm run build:rarity` → data/rarity/experimental.json) gives each bank answer a model
// TIER, never a percentage. This provider turns it into game stats with a confidence-aware
// fallback to the editorial values:
//
//   high confidence            → model tier, held within ±2 tiers of the editorial tier
//   medium confidence          → model tier, held within ±1 tier of the editorial tier (flagged)
//   low / insufficient         → editorial value (unchanged)
//   ambiguous or untyped link  → editorial value: an uncertain entity never touches scoring
//   no entry / answer changed  → editorial value
//
// The clamps are a temporary safety rail against large swings while nothing is measured. They
// do NOT make the editorial value ground truth: editorial values are themselves unmeasured
// estimates under review. The raw (unclamped) model tier is kept in every stat (`model.rawTier`)
// and in the dataset for comparison and future recalibration.
//
// Recognition is not rarity. The model estimates whether a young player RECOGNISES a name. The
// game's tier is about how often players actually GIVE that answer, which also depends on
// spontaneous recall and on how many recognisable alternatives the question has (all 81
// provinces are recognised, yet most are rarely named). These three quantities stay separate;
// only gameplay answer frequency (PlayerStatsProvider) can calibrate the last one.
//
// Every answer is scored on its own (anchored): adding answers to a question cannot change
// the stats of existing ones, and nothing is computed from the rest of the pool.

import { TIERS } from '../config.js';
import { tierFor, depthFor, tierEstimateStat, hasTierEstimate } from '../core/scoring.js';

export const DATASET_FORMAT = 'nadir-rarity-runtime/1';

/** Stable 32-bit FNV-1a of the answer text (NFC): ties a dataset entry to the exact answer. */
export function answerKey(text) {
  let h = 0x811c9dc5;
  for (const ch of String(text).normalize('NFC')) {
    const c = ch.codePointAt(0);
    h ^= c & 0xff; h = Math.imul(h, 0x01000193);
    if (c > 0xff) { h ^= c >>> 8; h = Math.imul(h, 0x01000193); }
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export const CONFIDENCE = { h: 'high', m: 'medium', l: 'low', i: 'insufficient' };
export const LINK = { l: 'linked', p: 'prominent', a: 'ambiguous', u: 'untyped', n: 'unlinked' };

// Reversible: override per key with RARITY.policy in src/config.js ({ high: 'model' } restores
// the unclamped high-confidence behaviour).
export const DEFAULT_POLICY = {
  high: 'clamp2',           // 'model' | 'clampN' (±N tiers of editorial) | 'editorial'
  medium: 'clamp1',         // flagged for comparison
  low: 'editorial',
  insufficient: 'editorial',
  uncertainLinks: ['ambiguous', 'untyped'], // never influence scoring
};

/** Check a dataset object before use; returns a list of problems (empty = usable). */
export function validateDataset(d) {
  const errs = [];
  if (!d || d.format !== DATASET_FORMAT) errs.push(`format is not ${DATASET_FORMAT}`);
  if (!d?.datasetVersion) errs.push('datasetVersion missing');
  if (!d?.questions || typeof d.questions !== 'object') errs.push('questions missing');
  return errs;
}

/**
 * Decide how one answer is scored. Pure; used by the provider and by the comparison report.
 * entry: [key, tier|null, conf, link, depth|null] or undefined; editorialTier: 1..6.
 * Returns { use: 'model'|'editorial', tier, depth|null, reason }.
 */
export function decide(entry, text, editorialTier, policy = DEFAULT_POLICY) {
  if (!entry) return { use: 'editorial', reason: 'no-estimate' };
  const [key, tier, c, l, depth] = entry;
  if (key !== answerKey(text)) return { use: 'editorial', reason: 'answer-changed' };
  const link = LINK[l];
  if (policy.uncertainLinks.includes(link)) return { use: 'editorial', reason: `link-${link}` };
  const conf = CONFIDENCE[c];
  if (tier == null || conf === 'insufficient') return { use: 'editorial', reason: 'insufficient' };
  const rule = policy[conf];
  if (rule === 'model') return { use: 'model', tier, depth, reason: `${conf}-model` };
  const clamp = /^clamp(\d)$/.exec(rule ?? '');
  if (clamp) {
    const k = Number(clamp[1]);
    const t = Math.min(Math.max(tier, editorialTier - k), editorialTier + k);
    return t === tier ? { use: 'model', tier, depth, reason: `${conf}-model` } : { use: 'model', tier: t, depth: null, reason: `${conf}-clamped` };
  }
  return { use: 'editorial', reason: `${conf}-confidence` };
}

const bandMiddle = (tier) => Math.round((tier.depthFrom + tier.depthTo) / 2);

export class ExperimentalProvider {
  constructor({ dataset, policy = DEFAULT_POLICY, tiers = TIERS }) {
    const errs = validateDataset(dataset);
    if (errs.length) throw new Error(`experimental rarity dataset unusable: ${errs.join('; ')}`);
    this.dataset = dataset;
    this.policy = policy;
    this.tiers = tiers;
    this.version = dataset.datasetVersion;
  }

  source() {
    return 'estimate';
  }

  /** Stats for one answer. Model-scored answers carry a tier and no percentage. */
  get(question, answerIndex) {
    const a = question.answers[answerIndex];
    const entry = this.dataset.questions[question.id]?.[answerIndex];
    // an answer added later has a tier estimate instead of an editorial percentage
    const tierOnly = hasTierEstimate(a) ? tierEstimateStat(a, this.tiers) : null;
    const editorial = tierOnly ? this.tiers.find((t) => t.id === tierOnly.tierId) : tierFor(a.pop, this.tiers);
    const d = decide(entry, a.text, editorial.id, this.policy);
    // rawTier: the model's own estimate before any policy (null = no estimate), kept for comparison
    const model = { datasetVersion: this.version, use: d.use, reason: d.reason, confidence: entry ? CONFIDENCE[entry[2]] : null, rawTier: entry ? entry[1] : null };
    if (d.use === 'editorial') {
      // the editorial estimate (or the added answer's tier estimate), labelled exactly as in Classic
      if (tierOnly) return { ...tierOnly, rarity: tierOnly.depth, model };
      return { pct: a.pop, source: 'estimate', sampleSize: null, rarity: depthFor(a.pop, this.tiers), model };
    }
    const tier = this.tiers.find((t) => t.id === d.tier);
    const depth = d.depth ?? bandMiddle(tier);
    return { pct: null, source: 'model', sampleSize: null, tierId: tier.id, depth, rarity: depth, model };
  }
}

/**
 * Which answer bank the session loads. Production unless, on a local host with ?dev, the URL
 * asks for the staging bank (?dev&bank=staging): an expanded bank under review, never served
 * to players.
 */
export function resolveBank(rarityConfig, { search = '', hostname = '' } = {}) {
  const { dev } = resolveRarityMode(rarityConfig, { search, hostname });
  const staging = dev && new URLSearchParams(search).get('bank') === 'staging';
  return staging ? { name: 'staging', baseUrl: rarityConfig.stagingBank ?? './staging/bank/' } : { name: 'production', baseUrl: './data/' };
}

/** Which scoring the session uses. Dev switch only with ?dev on a local host. */
export function resolveRarityMode(rarityConfig, { search = '', hostname = '' } = {}) {
  const params = new URLSearchParams(search);
  const local = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/.test(hostname) || hostname.endsWith('.local');
  const dev = !!rarityConfig.devSwitch && local && params.has('dev');
  let mode = rarityConfig.mode === 'experimental' ? 'experimental' : 'classic';
  const asked = params.get('rarity');
  if (dev && (asked === 'classic' || asked === 'experimental')) mode = asked;
  return { mode, dev };
}
