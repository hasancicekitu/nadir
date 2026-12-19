// Frozen engine inputs for the bank. The runtime rarity dataset must be rebuildable from a
// clean checkout with no network, so the exact signal bundle the engine consumes for each
// bank answer is stored here (tracked), trimmed to the fields the engine reads.
//
// Refresh (needs the untracked enrichment outputs, see rarity/enrich/README.md):
//   node rarity/cli.mjs snapshot
// Everything downstream (node rarity/cli.mjs build-runtime) reads only this file.
import { createHash } from 'node:crypto';
import { gatherSignals } from '../core/signals.mjs';
import { loadBankItems } from '../core/items.mjs';
import { defaultProviders } from '../providers/index.mjs';

export const SNAPSHOT_FORMAT = 'nadir-rarity-snapshot/1';
const VIEW_FIELDS = ['status', 'title', 'median90', 'median365', 'median730', 'spikeRatio', 'top7Share365'];
const ITEM_FIELDS = ['origin', 'category', 'questionId', 'index', 'text', 'pop', 'qid', 'ambiguous'];

function trimSignals(s) {
  const out = {};
  for (const [k, v] of Object.entries(s)) {
    if (k === 'sources' || v === undefined) continue; // provenance is not an engine input
    if (k === 'views') {
      out.views = Object.fromEntries(Object.entries(v).map(([w, x]) => [w, Object.fromEntries(VIEW_FIELDS.filter((f) => x[f] !== undefined).map((f) => [f, x[f]]))]));
    } else out[k] = v;
  }
  return out;
}

export function buildSnapshot(root, { asOf }) {
  const providers = defaultProviders(root, { enrich: true });
  if (!providers.enriched.available) throw new Error('snapshot: rarity/enriched/ is missing; run rarity/enrich/run.mjs first');
  const items = loadBankItems(root, { enrich: true }).map((item) => {
    const { signals } = gatherSignals(item, providers);
    return { item: Object.fromEntries(ITEM_FIELDS.map((f) => [f, item[f] ?? null])), link: item.link?.status ?? null, signals: trimSignals(signals) };
  });
  const snap = { format: SNAPSHOT_FORMAT, asOf, items };
  return { ...snap, hash: snapshotHash(snap) };
}

export function snapshotHash({ format, asOf, items }) {
  return createHash('sha256').update(JSON.stringify({ format, asOf, items })).digest('hex').slice(0, 16);
}

/** One answer per line, so a refresh reads as a per-answer diff. */
export function serializeSnapshot(snap) {
  const lines = snap.items.map((x) => '  ' + JSON.stringify(x)).join(',\n');
  return `{\n "format": ${JSON.stringify(snap.format)},\n "asOf": ${JSON.stringify(snap.asOf)},\n "hash": ${JSON.stringify(snap.hash)},\n "items": [\n${lines}\n ]\n}\n`;
}
