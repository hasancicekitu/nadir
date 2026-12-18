// Polite, cached HTTP for the pilot. Every successful response is stored on disk, so a
// re-run never asks Wikimedia twice for the same thing and results stay reproducible.
//
// User-Agent: Wikimedia asks automated clients to identify themselves with contact
// details. We never invent or insert anyone's details: set NADIR_PILOT_UA yourself,
// e.g. NADIR_PILOT_UA="NadirPilot/0.1 (you@example.org)". Without it, a generic
// agent is sent and Wikimedia may throttle it heavily.

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const DEFAULT_UA = 'NadirPilot/0.1 (research script)';

export function userAgent(env = process.env) {
  return env.NADIR_PILOT_UA && env.NADIR_PILOT_UA.trim() ? env.NADIR_PILOT_UA.trim() : DEFAULT_UA;
}

export function cacheKey(method, url, body = '') {
  return createHash('sha256').update(`${method}\n${url}\n${body}`).digest('hex').slice(0, 32);
}

export class OfflineMiss extends Error {
  constructor(url) { super(`not cached (offline): ${url}`); this.name = 'OfflineMiss'; }
}
export class BlockedHost extends Error {
  constructor(url) { super(`host disabled for this run: ${url}`); this.name = 'BlockedHost'; }
}
export class RateLimited extends Error {
  constructor(url, wait) { super(`rate limited: ${url} (server asked to wait ${wait}s)`); this.name = 'RateLimited'; this.wait = wait; }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {object} o
 * @param {string} o.cacheDir
 * @param {Record<string, number>} [o.minIntervalMs]  per host, e.g. { 'query.wikidata.org': 1500 }
 * @param {number} [o.maxRetries]
 * @param {number} [o.maxWaitSec]  give up instead of waiting longer than this for one retry
 * @param {boolean} [o.offline]    serve only from cache
 * @param {string[]} [o.blockedHosts]  hosts that may not be contacted at all (not even from cache)
 */
export function createClient({
  cacheDir, minIntervalMs = {}, defaultIntervalMs = 1000, maxRetries = 4, maxWaitSec = 60,
  offline = false, blockedHosts = [], fetchImpl = globalThis.fetch, ua = userAgent(), log = () => {}, sleepImpl = sleep,
} = {}) {
  const lastAt = new Map();
  const stats = { network: 0, cached: 0, retries: 0 };

  async function throttle(host) {
    const gap = minIntervalMs[host] ?? defaultIntervalMs;
    const wait = (lastAt.get(host) || 0) + gap - Date.now();
    if (wait > 0) await sleepImpl(wait);
    lastAt.set(host, Date.now());
  }

  async function request(method, url, { body = null, headers = {}, cacheStatuses = [200, 404] } = {}) {
    if (blockedHosts.includes(new URL(url).host)) throw new BlockedHost(url);
    const key = cacheKey(method, url, body || '');
    const file = path.join(cacheDir, key.slice(0, 2), key + '.json');
    try {
      const hit = JSON.parse(await readFile(file, 'utf8'));
      stats.cached++;
      return { status: hit.status, text: hit.text, cached: true };
    } catch { /* not cached */ }
    if (offline) throw new OfflineMiss(url);

    const host = new URL(url).host;
    for (let attempt = 0; ; attempt++) {
      await throttle(host);
      stats.network++;
      const res = await fetchImpl(url, {
        method, body, headers: { 'user-agent': ua, 'api-user-agent': ua, ...headers },
      });
      if (res.status === 429 || res.status === 503) {
        const ra = Number(res.headers.get('retry-after'));
        const wait = Number.isFinite(ra) && ra > 0 ? ra : Math.min(2 ** attempt * 5, 120);
        if (attempt >= maxRetries || wait > maxWaitSec) throw new RateLimited(url, wait);
        stats.retries++;
        log(`  ${res.status} from ${host}, waiting ${wait}s (attempt ${attempt + 1}/${maxRetries})`);
        await sleepImpl(wait * 1000);
        continue;
      }
      const text = await res.text();
      if (cacheStatuses.includes(res.status)) {
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, JSON.stringify({ method, url, body, status: res.status, fetchedAt: new Date().toISOString(), text }));
      }
      return { status: res.status, text, cached: false };
    }
  }

  return {
    stats,
    blockedHosts: [...blockedHosts],
    get: (url, opts) => request('GET', url, opts),
    post: (url, body, opts = {}) => request('POST', url, { ...opts, body }),
  };
}
