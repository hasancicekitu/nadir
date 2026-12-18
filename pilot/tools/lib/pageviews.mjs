// Turkish Wikipedia page views (Wikimedia REST API), as ONE indirect signal.
// Monthly human ("user") views of the exact article title. Views that land on a
// redirect are not counted under the target title: a known undercount.

const BASE = 'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/tr.wikipedia/all-access/user';

const pad = (n) => String(n).padStart(2, '0');

/** The last `months` complete calendar months before `today`, as YYYYMMDD bounds. */
export function monthWindow(today, months = 24) {
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0)); // last day of previous month
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - months + 1, 1));
  const f = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
  return { start: f(start), end: f(end), months };
}

export function articleUrl(title, win) {
  const t = encodeURIComponent(title.replace(/ /g, '_'));
  return `${BASE}/${t}/monthly/${win.start}/${win.end}`;
}

/**
 * Robust summary of monthly views. Months missing from the response count as 0
 * (the API omits months without data).
 */
export function summarize(monthly, months) {
  const xs = monthly.slice();
  while (xs.length < months) xs.push(0);
  const sorted = xs.slice().sort((a, b) => a - b);
  const median = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  const total = xs.reduce((s, x) => s + x, 0);
  const max = sorted[sorted.length - 1] || 0;
  return {
    months,
    median,
    mean: total / months,
    max,
    // How much one month dominates: high values mean a news spike (death, new series).
    // null when the median is 0 (ratio undefined).
    peakRatio: median > 0 ? Math.round((100 * max) / median) / 100 : null,
  };
}

export async function fetchMonthly(client, title, win) {
  const res = await client.get(articleUrl(title, win));
  if (res.status === 404) return { found: false, monthly: [] };
  if (res.status !== 200) throw new Error(`pageviews ${res.status} for ${title}`);
  const items = JSON.parse(res.text).items || [];
  return { found: true, monthly: items.map((i) => i.views) };
}
