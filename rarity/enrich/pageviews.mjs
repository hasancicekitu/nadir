// Wikimedia Pageviews (official REST API, read-only; access approved for this task).
// Daily human ("user" agent) views of the exact Turkish and English Wikipedia article over the
// last 730 days before asOf. Summaries are robust: medians for the sustained level, and spike
// measures kept separate so a temporary viral peak cannot pass for lasting visibility.
//
// No article -> no request, stays unknown. HTTP 404 -> recorded as not-found, stays unknown.
// Redirects are not followed: views landing on a redirect title are not counted (undercount).

import { loadModel } from '../core/engine.mjs';

const BASE = 'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article';
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
const DAY = 86400000;

export function window(asOf, days = 730) {
  const end = new Date(Date.parse(asOf + 'T00:00:00Z') - DAY);   // last complete day before asOf
  const start = new Date(end.getTime() - (days - 1) * DAY);
  return { start, end, days };
}

export function articleUrl(project, title, win) {
  const t = encodeURIComponent(title.replace(/ /g, '_'));
  return `${BASE}/${project}/all-access/user/${t}/daily/${ymd(win.start)}00/${ymd(win.end)}00`;
}

const median = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10);

// items: [{ timestamp: 'YYYYMMDD00', views }]. Days the API omits inside the article's observed
// life count as 0; days before the first observed day are outside its life and ignored.
export function summarize(items, win) {
  const byDay = new Map(items.map((it) => [it.timestamp.slice(0, 8), it.views]));
  if (!byDay.size) return { status: 'no-data' };
  const days = [];
  for (let t = win.start.getTime(); t <= win.end.getTime(); t += DAY) days.push(ymd(new Date(t)));
  const first = days.findIndex((d) => byDay.has(d));
  const series = days.slice(first).map((d) => byDay.get(d) ?? 0);
  const tail = (n) => series.slice(-n);
  const s90 = tail(90), s365 = tail(365), s730 = series;
  let peak7 = 0, peakAt = null;
  for (let i = 0; i + 7 <= series.length; i++) {
    const m = mean(series.slice(i, i + 7));
    if (m > peak7) { peak7 = m; peakAt = days[first + i]; }
  }
  const sum365 = s365.reduce((a, b) => a + b, 0);
  const top7 = [...s365].sort((a, b) => b - a).slice(0, 7).reduce((a, b) => a + b, 0);
  const med365 = median(s365);
  const monthly = {};
  days.slice(first).forEach((d, i) => { const k = d.slice(0, 6); monthly[k] = (monthly[k] ?? 0) + series[i]; });
  return {
    status: 'measured', firstDay: days[first], observedDays: series.length,
    median90: r1(median(s90)), median365: r1(med365), median730: r1(median(s730)),
    mean90: r1(mean(s90)), mean365: r1(mean(s365)), mean730: r1(mean(s730)), sum365,
    peak7: r1(peak7), peakAt,
    spikeRatio: r1(peak7 / Math.max(1, med365 ?? 0)),         // peak week vs ordinary day
    top7Share365: sum365 ? Math.round((1000 * top7) / sum365) / 1000 : null, // share of a year's views in its 7 busiest days
    monthly,
  };
}

async function fetchOne(client, project, title, win) {
  const res = await client.get(articleUrl(project, title, win), { cacheStatuses: [200, 404] });
  if (res.status === 404) return { status: 'not-found', title };
  if (res.status !== 200) return { status: 'error', http: res.status, title };
  return { title, ...summarize(JSON.parse(res.text).items ?? [], win) };
}

// Order: bank answers' Turkish articles first (the main audience signal), then their English
// articles, then pipeline candidates; within each, entities in a stable QID order.
function jobsFor(entities) {
  const jobs = [];
  for (const e of Object.values(entities)) {
    const bank = e.from?.includes('bank') ? 0 : 2;
    if (e.trTitle) jobs.push({ e, key: 'tr', project: 'tr.wikipedia', title: e.trTitle, rank: bank });
    if (e.enTitle) jobs.push({ e, key: 'en', project: 'en.wikipedia', title: e.enTitle, rank: bank + 1 });
  }
  return jobs.sort((a, b) => a.rank - b.rank || a.e.qid.localeCompare(b.e.qid, 'en', { numeric: true }) || a.key.localeCompare(b.key));
}

// budgetMin bounds the time spent asking the network. Once it is used up (or the server keeps
// refusing), every remaining article is served from the cache when it is there and otherwise
// recorded as not fetched: unknown, never zero.
export async function stepViews(client, { write, readJson, log, OUT, budgetMin = 10, workers = 1, cacheOnly }) {
  const file = `${OUT}/entities.json`;
  const data = readJson(file);
  const win = window(loadModel().asOf);
  const jobs = jobsFor(data.entities);
  log(`views: ${jobs.length} articles, window ${ymd(win.start)}-${ymd(win.end)}, network budget ${budgetMin} min, ${workers} worker(s)`);
  const deadline = Date.now() + budgetMin * 60000;
  let done = 0, i = 0, net = 0, limitedStop = false;
  const save = () => { data.viewsWindow = { start: ymd(win.start), end: ymd(win.end), agent: 'user', access: 'all-access' }; write('entities.json', data); };
  const worker = async () => {
    while (i < jobs.length) {
      const j = jobs[i++];
      j.e.views ??= {};
      const online = Date.now() < deadline && !limitedStop;
      try {
        j.e.views[j.key] = await fetchOne(online ? client : cacheOnly, j.project, j.title, win);
        if (online) net++;
      } catch (err) {
        const name = err?.name ?? '';
        if (name === 'OfflineMiss') j.e.views[j.key] = { status: 'not-fetched', title: j.title, note: online ? 'offline' : 'network budget used up' };
        else if (name === 'RateLimited') { j.e.views[j.key] = { status: 'rate-limited', title: j.title }; }
        else j.e.views[j.key] = { status: 'error', title: j.title, note: String(err?.message).slice(0, 120) };
      }
      if (++done % 100 === 0) { log(`  views ${done}/${jobs.length} (network ${net}, 429s ${client.limited?.() ?? '?'})`); save(); }
    }
  };
  await Promise.all(Array.from({ length: workers }, worker));
  save();
  const st = {}; for (const j of jobs) { const k = `${j.key}:${j.e.views[j.key].status}`; st[k] = (st[k] ?? 0) + 1; }
  log(`views: ${JSON.stringify(st)}; http ${JSON.stringify(client.stats)}; 429 responses ${client.limited?.() ?? '?'}`);
}
