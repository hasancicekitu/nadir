// Signal providers. Each provider looks an entity up and returns a SignalResult:
//   { provider, status: 'measured' | 'not-found' | 'unavailable', data, retrievedAt, note }
// 'unavailable' means the source is not reachable or not allowed (it says nothing about
// recognition). 'not-found' means the source was consulted and has no record. Neither is
// ever turned into a zero downstream: the parameter stays missing.

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));

// ---------------------------------------------------------------- pilot recognition features
// pilot/out/recognition-features.json: Wikidata + Turkish Wikipedia title probe, keyed by QID.
export function pilotFeaturesProvider(root) {
  const file = path.join(root, 'pilot/out/recognition-features.json');
  const data = existsSync(file) ? readJson(file) : null;
  const retrievedAt = data?.probedAt ?? null;
  return {
    name: 'pilot-features',
    raw: data,
    lookup({ qid }) {
      if (!data) return { provider: 'pilot-features', status: 'unavailable', note: 'file missing' };
      const f = qid && data.features[qid];
      if (!f) return { provider: 'pilot-features', status: 'not-found' };
      return { provider: 'pilot-features', status: 'measured', retrievedAt, data: f };
    },
  };
}

// ---------------------------------------------------------------- pipeline entity store
// pipeline/content/entities/*.jsonl (regenerable). Sitelinks, Wikipedia titles, life and
// release dates, box office.
export function pipelineEntitiesProvider(root) {
  const dir = path.join(root, 'pipeline/content/entities');
  const byId = new Map();
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.jsonl'))) {
      for (const line of readFileSync(path.join(dir, f), 'utf8').split('\n')) {
        if (!line.trim()) continue;
        const e = JSON.parse(line);
        byId.set(e.id, e);
        if (e.qid) byId.set(`wd:${e.qid}`, e);
      }
    }
  }
  return {
    name: 'pipeline-entities',
    size: byId.size,
    lookup({ entityId, qid }) {
      if (!byId.size) return { provider: 'pipeline-entities', status: 'unavailable', note: 'entity store not built' };
      const e = byId.get(entityId) ?? (qid ? byId.get(`wd:${qid}`) : null);
      if (!e) return { provider: 'pipeline-entities', status: 'not-found' };
      return { provider: 'pipeline-entities', status: 'measured', retrievedAt: e.lastVerified ?? null, data: e };
    },
  };
}

// ---------------------------------------------------------------- portrayal probe
// pilot/out/portrayal-probe.json: screen portrayals of historical figures (films, series).
export function portrayalProvider(root) {
  const file = path.join(root, 'pilot/out/portrayal-probe.json');
  const data = existsSync(file) ? readJson(file) : null;
  return {
    name: 'portrayal',
    lookup({ questionId, text }) {
      if (!data) return { provider: 'portrayal', status: 'unavailable' };
      const list = data[questionId];
      if (!list) return { provider: 'portrayal', status: 'not-found', note: 'question not probed' };
      const row = list.find((r) => r.text === text);
      if (!row) return { provider: 'portrayal', status: 'not-found' };
      return { provider: 'portrayal', status: 'measured', retrievedAt: data.probedAt, data: row };
    },
  };
}

// ---------------------------------------------------------------- future providers (stubs)
// Declared so that the engine, config and reports already carry the slot. They answer
// 'unavailable' until someone implements them with an allowed, free source.
export const FUTURE_PROVIDERS = {
  googleTrends: 'Google Trends: no free, stable API wired in',
  youtube: 'YouTube channel/video statistics: no key, not wired in',
  musicPlatforms: 'Spotify / Apple Music / Deezer listeners: not wired in',
};
export function futureProvider(name) {
  return {
    name,
    lookup() { return { provider: name, status: 'unavailable', note: FUTURE_PROVIDERS[name] }; },
  };
}

// ---------------------------------------------------------------- observed gameplay
// rarity/observed/<questionId>.json: { "rounds": N, "counts": { "<answer text>": k } }
// Measured answer frequency among Nadir players. Kept apart from every estimate.
export function observedPlayProvider(dir) {
  const cache = new Map();
  const load = (q) => {
    if (!cache.has(q)) {
      const f = path.join(dir, `${q}.json`);
      cache.set(q, existsSync(f) ? readJson(f) : null);
    }
    return cache.get(q);
  };
  return {
    name: 'observed-play',
    lookup({ questionId, text }) {
      const d = load(questionId);
      if (!d) return { provider: 'observed-play', status: 'unavailable', note: 'no player data yet' };
      const k = d.counts?.[text] ?? 0;
      return { provider: 'observed-play', status: 'measured', data: { rounds: d.rounds, count: k }, retrievedAt: d.collectedAt ?? null };
    },
  };
}

// ---------------------------------------------------------------- enrichment (Task 3)
// rarity/enriched/{links,entities}.json written by rarity/enrich/run.mjs: whole-bank entity
// links, Wikidata facts, category signals and Wikimedia Pageviews summaries.
export function enrichedProvider(root, { enabled = true } = {}) {
  const dir = path.join(root, 'rarity/enriched');
  const ents = enabled && existsSync(path.join(dir, 'entities.json')) ? readJson(path.join(dir, 'entities.json')) : null;
  const links = enabled && existsSync(path.join(dir, 'links.json')) ? readJson(path.join(dir, 'links.json')) : null;
  return {
    name: 'enriched',
    available: !!ents,
    links,
    viewsWindow: ents?.viewsWindow ?? null,
    lookup({ qid }) {
      if (!ents) return { provider: 'enriched', status: 'unavailable', note: 'run rarity/enrich/run.mjs' };
      const e = qid && ents.entities[qid];
      if (!e) return { provider: 'enriched', status: 'not-found' };
      return { provider: 'enriched', status: 'measured', retrievedAt: ents.asOf, data: e };
    },
  };
}

export function defaultProviders(root, { enrich = true } = {}) {
  return {
    enriched: enrichedProvider(root, { enabled: enrich }),
    pilot: pilotFeaturesProvider(root),
    pipeline: pipelineEntitiesProvider(root),
    portrayal: portrayalProvider(root),
    future: Object.keys(FUTURE_PROVIDERS).map(futureProvider),
    observed: observedPlayProvider(path.join(root, 'rarity/observed')),
  };
}
