// Runtime rarity dataset for the game (Nadir V0.2, experimental mode only).
//
//   snapshot (rarity/snapshot/bank-signals.json, tracked)  +  model (rarity/config/model.json)
//     → data/rarity/experimental.json   (tracked, compact, deterministic, no timestamps)
//
// Built offline: nothing here touches the network, and the same inputs always give the same
// bytes. The game never calls an API; it only fetches this file. The dataset holds a model
// TIER per answer and never a percentage: the recognition index is not a player share.
//
//   node rarity/cli.mjs build-runtime          write the dataset
//   node rarity/cli.mjs build-runtime --check  fail if the tracked dataset is stale
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { assessWithSignals, TIERS } from '../core/engine.mjs';
import { answerKey, DATASET_FORMAT } from '../../src/data/experimentalRarity.js';
import { SNAPSHOT_FORMAT, snapshotHash } from './snapshot.mjs';

const CONF = { high: 'h', medium: 'm', low: 'l', insufficient: 'i' };
const LINK = { linked: 'l', prominent: 'p', ambiguous: 'a', untyped: 'u' }; // anything else: 'n'

export function readSnapshot(file) {
  const snap = JSON.parse(readFileSync(file, 'utf8'));
  if (snap.format !== SNAPSHOT_FORMAT) throw new Error(`snapshot format ${snap.format} != ${SNAPSHOT_FORMAT}`);
  const h = snapshotHash(snap);
  if (h !== snap.hash) throw new Error(`snapshot hash mismatch (${h} != ${snap.hash}); rebuild it with: node rarity/cli.mjs snapshot`);
  return snap;
}

/**
 * Depth (metres) for a model tier: the conservative index is placed inside the tier's index
 * band (higher index = more recognised = shallower) and mapped onto the tier's depth band.
 * Capped estimates sit below their band and land at its deep end.
 */
export function modelDepth(tierId, conservativeIndex, thresholds, tiers = TIERS) {
  const t = tiers.find((x) => x.id === tierId);
  const top = tierId === 1 ? 100 : thresholds[tierId - 2];
  const bottom = tierId > thresholds.length ? 0 : thresholds[tierId - 1];
  const f = Math.min(1, Math.max(0, (top - conservativeIndex) / (top - bottom)));
  return Math.round(t.depthFrom + f * (t.depthTo - t.depthFrom));
}

export function buildRuntime(snap, model) {
  const questions = {};
  const counts = { entries: 0, modelTier: 0, byConfidence: { h: 0, m: 0, l: 0, i: 0 }, byLink: {} };
  for (const { item, link, signals } of snap.items) {
    const r = assessWithSignals(item, signals, model);
    const T = model.tiers.indexThresholds;
    const th = T[item.questionId] ?? T[r.profile] ?? T.default;
    const tier = r.estimate.tier ?? null;
    const conf = CONF[r.confidence.level];
    const lk = LINK[link] ?? 'n';
    const depth = tier ? modelDepth(tier, r.estimate.conservativeIndex, th) : null;
    (questions[item.questionId] ??= [])[item.index] = [answerKey(item.text), tier, conf, lk, depth];
    counts.entries++; if (tier) counts.modelTier++;
    counts.byConfidence[conf]++; counts.byLink[lk] = (counts.byLink[lk] ?? 0) + 1;
  }
  for (const [q, arr] of Object.entries(questions)) {
    for (let i = 0; i < arr.length; i++) if (!arr[i]) throw new Error(`snapshot gap: ${q}#${i}`);
  }
  const sorted = Object.fromEntries(Object.keys(questions).sort().map((k) => [k, questions[k]]));
  const content = { modelVersion: model.modelVersion, modelHash: model.hash, asOf: snap.asOf, snapshotHash: snap.hash, questions: sorted };
  const contentHash = createHash('sha256').update(JSON.stringify(content)).digest('hex').slice(0, 12);
  const dataset = {
    format: DATASET_FORMAT,
    datasetVersion: `${model.modelVersion}+${contentHash}`,
    modelVersion: model.modelVersion,
    modelHash: model.hash,
    asOf: snap.asOf,
    snapshotHash: snap.hash,
    note: 'Deneysel tanınırlık modeli kademeleri; oyuncu yüzdesi değildir. Üretim: node rarity/cli.mjs build-runtime',
    fields: ['key', 'tier', 'conf', 'link', 'depth'],
    codes: { conf: { h: 'high', m: 'medium', l: 'low', i: 'insufficient' }, link: { l: 'linked', p: 'prominent', a: 'ambiguous', u: 'untyped', n: 'unlinked' } },
    counts,
    questions: sorted,
  };
  return dataset;
}

/** One question per line: small, deterministic, and readable in a diff. */
export function serializeRuntime(d) {
  const { questions, ...head } = d;
  const headJson = JSON.stringify(head, null, 1).replace(/\n}$/, '');
  const qs = Object.entries(questions).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
  return `${headJson},\n "questions": {\n${qs}\n }\n}\n`;
}
