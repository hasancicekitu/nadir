// Gathers raw signals for one answer from the providers and normalises them into one
// bundle. Each field records where it came from. A field absent from every provider is
// left undefined: "not recorded" is not "zero".

import { yearOf } from './transforms.mjs';

const pick = (...xs) => xs.find((x) => x != null) ?? null;

export function gatherSignals(item, providers) {
  const qid = item.qid ?? (item.entityId?.startsWith('wd:') ? item.entityId.slice(3) : null);
  const lookups = [];
  const P = providers.pilot.lookup({ qid });
  lookups.push(P);
  const E = providers.pipeline.lookup({ entityId: item.entityId, qid });
  lookups.push(E);
  const R = providers.portrayal.lookup({ questionId: item.questionId, text: item.text });
  lookups.push(R);
  for (const fp of providers.future) lookups.push(fp.lookup(item));
  const O = providers.observed.lookup(item);

  const f = P.status === 'measured' ? P.data : null;
  const e = E.status === 'measured' ? E.data : null;
  const ef = (k) => e?.facts?.[k]?.value ?? null;
  const src = {};
  const set = (k, v, from) => { if (v != null) src[k] = from; return v; };

  const s = { qid, linked: !!(f || e) };
  s.sitelinks = set('sitelinks', pick(f?.sitelinks, e?.signals?.sitelinks?.value), f?.sitelinks != null ? 'pilot-features' : 'pipeline-entities');
  // Turkish Wikipedia article: known present / known absent only when the item is a Wikidata
  // item we looked at (its sitelink list was read). Category-only records stay unknown.
  if (f) s.trwiki = set('trwiki', !!f.trTitle, 'pilot-features');
  else if (e && e.qid) s.trwiki = set('trwiki', !!e.titles?.trwiki, 'pipeline-entities');
  else if (item.visibility && typeof item.visibility.trwiki === 'boolean' && qid) s.trwiki = set('trwiki', item.visibility.trwiki, 'pipeline-staging');
  s.born = set('born', pick(f?.born, yearOf(ef('born'))), f?.born != null ? 'pilot-features' : 'pipeline-entities');
  s.died = set('died', pick(f?.died, yearOf(ef('died'))), f?.died != null ? 'pilot-features' : 'pipeline-entities');
  if (f) {
    for (const k of ['ntStart', 'ntEnd', 'ntOpen', 'openSpells', 'openCoach', 'lastTeamStart', 'lastTeamEnd', 'lastCoachStart', 'lastCoachEnd',
      'workStart', 'workEnd', 'firstWork', 'lastWork', 'works', 'caps', 'goals', 'founded']) {
      if (f[k] != null) s[k] = set(k, f[k], 'pilot-features');
    }
    s.followers = f.followers && Object.keys(f.followers).length ? set('followers', f.followers, 'pilot-features') : undefined;
    const acc = ['instagram', 'twitter', 'youtube', 'tiktok', 'spotify'].filter((k) => f[k]);
    s.accounts = acc;
  }
  if (e) {
    const rel = yearOf(ef('released'));
    if (rel != null) s.released = set('released', rel, 'pipeline-entities');
    if (ef('boxOffice') != null) s.boxOffice = set('boxOffice', ef('boxOffice'), 'pipeline-entities');
    if (s.founded == null && yearOf(ef('inception')) != null) s.founded = set('founded', yearOf(ef('inception')), 'pipeline-entities');
  }
  if (R.status === 'measured') s.portrayal = set('portrayal', R.data, 'portrayal');
  s.sources = src;
  return { signals: s, lookups, observed: O };
}
