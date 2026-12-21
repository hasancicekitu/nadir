#!/usr/bin/env node
// Local, production-like server for the beta build (Task 8). Serves beta/dist the way Cloudflare
// Pages does (brotli/gzip compression, the _headers rules, 404.html) and runs the same API
// handlers as the Pages Functions, on a local SQLite file instead of D1.
//
//   node tools/build-beta.mjs && node tools/serve-beta.mjs [--port=8788] [--db=beta/local.sqlite|:memory:]
//        [--api=on|off|fail] [--latency=0]
//
//   --api=off   no backend at all (/api/* answers 404, as a static-only host would)
//   --api=fail  backend errors (/api/* answers 503)
// Owner endpoints need NADIR_ADMIN_TOKEN in the environment (32+ characters).
// Local testing only: no TLS, binds to 127.0.0.1.

import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { join, resolve, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, gzipSync, constants } from 'node:zlib';
import { handleCollect as rawCollect, handleFeedback as rawFeedback, handleAdmin as rawAdmin, json, safely } from '../beta/server/handler.js';

const [handleCollect, handleFeedback, handleAdmin] = [rawCollect, rawFeedback, rawAdmin].map(safely); // as in beta/functions
import { D1Sqlite } from '../beta/server/d1-sqlite.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
};
const COMPRESS = new Set(['.html', '.js', '.css', '.json', '.txt', '.svg']);

/** Parse a Cloudflare Pages _headers file into [{ pattern: RegExp, headers: [[k, v]] }]. */
export function parseHeaders(text) {
  const rules = [];
  let cur = null;
  for (const line of text.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      const pat = line.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
      cur = { pattern: new RegExp(`^${pat}$`), headers: [] };
      rules.push(cur);
    } else if (cur) {
      const i = line.indexOf(':');
      cur.headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
    }
  }
  return rules;
}

export function createBetaServer({ dist = join(ROOT, 'beta/dist'), db = ':memory:', api = 'on', latency = 0, env = {} } = {}) {
  const store = api === 'on' ? new D1Sqlite(db).applySchema(join(ROOT, 'beta/schema.sql')) : null;
  const rules = existsSync(join(dist, '_headers')) ? parseHeaders(readFileSync(join(dist, '_headers'), 'utf8')) : [];
  const cache = new Map();
  const fullEnv = { DB: store, ...env };

  function asset(path) {
    let p = join(dist, decodeURIComponent(path));
    if (!p.startsWith(dist)) return null;
    if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
    if (!existsSync(p) || /\/_headers$/.test(p)) return null;
    if (!cache.has(p)) {
      const raw = readFileSync(p);
      const ext = extname(p);
      const c = COMPRESS.has(ext);
      cache.set(p, {
        raw, type: TYPES[ext] ?? 'application/octet-stream', ext,
        etag: `"${createHash('sha1').update(raw).digest('hex').slice(0, 20)}"`,
        br: c ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }) : null,
        gz: c ? gzipSync(raw, { level: 9 }) : null,
      });
    }
    return cache.get(p);
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (latency) await new Promise((r) => setTimeout(r, latency));

    if (url.pathname.startsWith('/api/')) {
      if (api === 'off') { res.writeHead(404, { 'content-type': 'text/html' }); return res.end('not found'); }
      if (api === 'fail') { res.writeHead(503, { 'content-type': 'application/json' }); return res.end('{"ok":false}'); }
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = Buffer.concat(chunks);
      const request = new Request(url, {
        method: req.method,
        headers: { ...req.headers, 'cf-connecting-ip': req.socket.remoteAddress ?? '' },
        body: ['GET', 'HEAD'].includes(req.method) ? undefined : body,
      });
      let response;
      if (url.pathname === '/api/collect') response = await handleCollect(request, fullEnv);
      else if (url.pathname === '/api/feedback') response = await handleFeedback(request, fullEnv);
      else if (url.pathname.startsWith('/api/admin/')) response = await handleAdmin(request, fullEnv, url.pathname.slice('/api/admin/'.length));
      else response = json(404, { ok: false, error: 'not-found' });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      return res.end(Buffer.from(await response.arrayBuffer()));
    }

    let a = asset(url.pathname);
    let status = 200;
    if (!a) { a = asset('/404.html'); status = 404; }
    const headers = { 'content-type': a.type, vary: 'accept-encoding', 'cache-control': 'public, max-age=0, must-revalidate' };
    for (const r of rules) if (r.pattern.test(url.pathname)) for (const [k, v] of r.headers) headers[k.toLowerCase()] = v;
    // revalidation as on Cloudflare Pages: ETag + 304, so a reload re-sends headers only
    headers.etag = a.etag;
    if (status === 200 && String(req.headers['if-none-match'] ?? '').split(/\s*,\s*/).includes(a.etag)) {
      res.writeHead(304, headers);
      return res.end();
    }
    const ae = String(req.headers['accept-encoding'] ?? '');
    let body = a.raw;
    if (a.br && /\bbr\b/.test(ae)) { body = a.br; headers['content-encoding'] = 'br'; } else if (a.gz && /\bgzip\b/.test(ae)) { body = a.gz; headers['content-encoding'] = 'gzip'; }
    headers['content-length'] = body.length;
    res.writeHead(status, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  });
  return { server, store };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
  const port = Number(args.port ?? 8788);
  const { server } = createBetaServer({
    db: args.db ?? join(ROOT, 'beta/local.sqlite'), api: args.api ?? 'on', latency: Number(args.latency ?? 0),
    env: { ADMIN_TOKEN: process.env.NADIR_ADMIN_TOKEN ?? '' },
  });
  server.listen(port, '127.0.0.1', () => console.log(`Nadir beta: http://localhost:${port}/  (api: ${args.api ?? 'on'})`));
}
