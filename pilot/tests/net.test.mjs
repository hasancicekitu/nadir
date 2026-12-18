// HTTP client, Wikidata parsing, page-view maths. No network: fetch is faked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient, BlockedHost, OfflineMiss, RateLimited, userAgent, DEFAULT_UA } from '../tools/lib/http.mjs';
import { parseResults, plainValue, categoryMembers } from '../tools/lib/wikidata.mjs';
import { monthWindow, summarize, articleUrl } from '../tools/lib/pageviews.mjs';
import { parseArgs } from '../tools/run.mjs';

const response = (status, text = '', headers = {}) => ({ status, text: async () => text, headers: { get: (k) => headers[k.toLowerCase()] ?? null } });

async function withDir(fn) {
  const dir = await mkdtemp(path.join(tmpdir(), 'nadir-pilot-test-'));
  try { return await fn(dir); } finally { await rm(dir, { recursive: true, force: true }); }
}

test('page views are off unless explicitly enabled', () => {
  assert.equal(parseArgs([]).pageviewLimit, 0);
  assert.equal(parseArgs(['yer-antik']).pageviewLimit, 0);
  assert.equal(parseArgs(['--enable-pageviews=5']).pageviewLimit, 5);
  assert.throws(() => parseArgs(['--pageviews=5']), /unknown option/);
});

test('a blocked host is never contacted, not even from cache', () => withDir(async (dir) => {
  let calls = 0;
  const c = createClient({ cacheDir: dir, blockedHosts: ['wikimedia.org'], fetchImpl: async () => { calls++; return response(200, '{}'); } });
  await assert.rejects(c.get('https://wikimedia.org/api/rest_v1/x'), BlockedHost);
  assert.equal(calls, 0);
}));

test('responses are cached; a second request does not hit the network', () => withDir(async (dir) => {
  let calls = 0;
  const c = createClient({ cacheDir: dir, defaultIntervalMs: 0, fetchImpl: async () => { calls++; return response(200, 'hello'); } });
  assert.equal((await c.get('https://example.org/a')).text, 'hello');
  const again = await c.get('https://example.org/a');
  assert.equal(again.text, 'hello');
  assert.equal(again.cached, true);
  assert.equal(calls, 1);
  const offline = createClient({ cacheDir: dir, offline: true, fetchImpl: async () => assert.fail('network used offline') });
  assert.equal((await offline.get('https://example.org/a')).text, 'hello');
  await assert.rejects(offline.get('https://example.org/b'), OfflineMiss);
}));

test('429 honours Retry-After, then gives up when the wait is too long', () => withDir(async (dir) => {
  const waits = [];
  let n = 0;
  const c = createClient({
    cacheDir: dir, defaultIntervalMs: 0, maxWaitSec: 30, sleepImpl: async (ms) => { waits.push(ms); },
    fetchImpl: async () => (++n === 1 ? response(429, '', { 'retry-after': '3' }) : response(200, 'ok')),
  });
  assert.equal((await c.get('https://example.org/x')).text, 'ok');
  assert.ok(waits.includes(3000));
  const slow = createClient({ cacheDir: dir, defaultIntervalMs: 0, maxWaitSec: 10, sleepImpl: async () => {}, fetchImpl: async () => response(429, '', { 'retry-after': '42' }) });
  await assert.rejects(slow.get('https://example.org/y'), RateLimited);
}));

test('errors other than 200/404 are not cached', () => withDir(async (dir) => {
  let n = 0;
  const c = createClient({ cacheDir: dir, defaultIntervalMs: 0, fetchImpl: async () => (++n === 1 ? response(500, 'boom') : response(200, 'fine')) });
  assert.equal((await c.get('https://example.org/z')).status, 500);
  assert.equal((await c.get('https://example.org/z')).text, 'fine');
}));

test('User-Agent comes only from NADIR_PILOT_UA, never invented', () => {
  assert.equal(userAgent({}), DEFAULT_UA);
  assert.equal(userAgent({ NADIR_PILOT_UA: '  ' }), DEFAULT_UA);
  assert.equal(userAgent({ NADIR_PILOT_UA: 'X/1 (me@example.org)' }), 'X/1 (me@example.org)');
});

test('SPARQL bindings become QIDs and numbers', () => {
  assert.equal(plainValue({ type: 'uri', value: 'http://www.wikidata.org/entity/Q43' }), 'Q43');
  assert.equal(plainValue({ type: 'literal', datatype: 'http://www.w3.org/2001/XMLSchema#integer', value: '112' }), 112);
  assert.equal(plainValue({ type: 'literal', 'xml:lang': 'tr', value: 'Efes' }), 'Efes');
  const rows = parseResults({ results: { bindings: [{ item: { type: 'uri', value: 'http://www.wikidata.org/entity/Q1' }, n: { type: 'literal', datatype: 'http://www.w3.org/2001/XMLSchema#decimal', value: '2.5' } }] } });
  assert.deepEqual(rows, [{ item: 'Q1', n: 2.5 }]);
});

test('category walk follows subcategories to the given depth; shallowest wins', async () => {
  const tree = {
    'Kategori:Kök': { pages: [['A', 'Q1'], ['B', 'Q2']], subcats: ['Kategori:Alt'] },
    'Kategori:Alt': { pages: [['B', 'Q2'], ['C', 'Q3']], subcats: ['Kategori:Derin'] },
    'Kategori:Derin': { pages: [['D', 'Q4']], subcats: [] },
  };
  const client = {
    post: async (_url, body) => {
      const q = new URLSearchParams(body).get('query');
      const cat = q.match(/gcmtitle "([^"]+)"/)[1];
      const type = q.match(/gcmtype "(\w+)"/)[1];
      const bindings = type === 'page'
        ? tree[cat].pages.map(([t, i]) => ({ title: { type: 'literal', value: t }, item: { type: 'uri', value: `http://www.wikidata.org/entity/${i}` } }))
        : tree[cat].subcats.map((t) => ({ title: { type: 'literal', value: t } }));
      return { status: 200, text: JSON.stringify({ results: { bindings } }) };
    },
  };
  const m = await categoryMembers(client, 'Kategori:Kök', 1);
  assert.deepEqual([...m.keys()].sort(), ['Q1', 'Q2', 'Q3']);
  assert.equal(m.get('Q2').depth, 0);
  assert.equal(m.get('Q3').depth, 1);
});

test('page-view window is the last 24 complete months', () => {
  assert.deepEqual(monthWindow(new Date(Date.UTC(2026, 11, 18)), 24), { start: '20241201', end: '20261130', months: 24 });
  assert.deepEqual(monthWindow(new Date(Date.UTC(2026, 0, 5)), 12), { start: '20250101', end: '20251231', months: 12 });
});

test('page-view summary: missing months count as zero; spikes show in peakRatio', () => {
  const s = summarize([10, 10, 10, 100], 4);
  assert.equal(s.median, 10);
  assert.equal(s.max, 100);
  assert.equal(s.peakRatio, 10);
  const padded = summarize([50], 3);
  assert.equal(padded.median, 0);
  assert.equal(padded.peakRatio, null);
  assert.match(articleUrl('Göbekli Tepe', { start: '20241201', end: '20261130' }), /G%C3%B6bekli_Tepe\/monthly\/20241201\/20261130$/);
});
