// Shared HTTP for enrichment: the pilot's polite, disk-cached client (generic User-Agent,
// Retry-After honoured, no contact details invented). Every response is cached under
// rarity/cache/http, so re-runs and `--offline` runs never ask the servers again.
import path from 'node:path';
import { createClient } from '../../pilot/tools/lib/http.mjs';
import { sparql as pilotSparql } from '../../pilot/tools/lib/wikidata.mjs';
import { ROOT } from '../core/engine.mjs';

export const CACHE_DIR = path.join(ROOT, 'rarity/cache/http');

// Every network request gets a hard time limit; a timed-out or dropped connection is retried a
// bounded number of times with backoff, then fails loudly (it is never recorded as data).
// A 429/503 also pauses every other request to that host until its Retry-After has passed, so
// parallel workers do not keep knocking while one of them is told to wait.
export function guardedFetch({ timeoutMs = 90000, attempts = 3, log = () => {}, fetchImpl = globalThis.fetch, sleepImpl } = {}) {
  const pause = sleepImpl ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const pausedUntil = new Map();
  const fetchFn = async (url, opts = {}) => {
    const host = new URL(url).host;
    for (let i = 1; ; i++) {
      for (let w; (w = (pausedUntil.get(host) ?? 0) - Date.now()) > 0;) await pause(w);
      try {
        const res = await fetchImpl(url, { ...opts, signal: AbortSignal.timeout(timeoutMs) });
        if (res.status === 429 || res.status === 503) {
          const ra = Number(res.headers?.get?.('retry-after'));
          const until = Date.now() + 1000 * (Number.isFinite(ra) && ra > 0 ? ra : 10);
          if (until > (pausedUntil.get(host) ?? 0)) pausedUntil.set(host, until);
          fetchFn.limited = (fetchFn.limited ?? 0) + 1;
        }
        return res;
      } catch (err) {
        const why = err?.name === 'TimeoutError' ? `no answer in ${timeoutMs / 1000}s` : String(err?.cause?.code ?? err?.message ?? err);
        if (i >= attempts) throw new Error(`request failed after ${attempts} attempts (${why}): ${String(url).slice(0, 120)}`);
        log(`  ${why}; retry ${i}/${attempts - 1} in ${5 * i}s`);
        await pause(5000 * i);
      }
    }
  };
  return fetchFn;
}

export function makeClient({ offline = false, log = () => {}, timeoutMs = 90000, intervals = {} } = {}) {
  const fetchImpl = guardedFetch({ timeoutMs, log });
  const client = createClient({
    cacheDir: CACHE_DIR, offline, log, fetchImpl,
    // query.wikidata.org: one query every 1.5 s. wikimedia.org (Pageviews REST API, documented
    // limit 100 req/s): we stay far below at ~10 req/s.
    minIntervalMs: { 'query.wikidata.org': 1500, 'wikimedia.org': 100, ...intervals },
    maxRetries: 5, maxWaitSec: 120,
    // The action API (www.wikidata.org/w/api.php) throttles generic agents; it is not used.
    blockedHosts: ['www.wikidata.org'],
  });
  return Object.assign(client, { limited: () => fetchImpl.limited ?? 0, log });
}

// Query-service 5xx answers (gateway time-outs, overload) are usually transient: retry the same
// query a bounded number of times with growing pauses, then fail loudly. Failed answers are not
// cached, so a retry really asks again; successful ones are cached as usual.
export async function sparql(client, query, { attempts = 3, pauseMs = 20000, sleepImpl } = {}) {
  const pause = sleepImpl ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  for (let i = 1; ; i++) {
    try {
      return await pilotSparql(client, query);
    } catch (err) {
      const code = Number(String(err?.message).match(/^SPARQL (\d{3})/)?.[1]);
      if (!(code >= 500 && code <= 504) || i >= attempts) throw err;
      client.log?.(`  SPARQL ${code}; retry ${i}/${attempts - 1} in ${(pauseMs * i) / 1000}s`);
      await pause(pauseMs * i);
    }
  }
}
export const esc = (s) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
export const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
