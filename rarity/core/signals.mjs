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
  const X = providers.enriched ? providers.enriched.lookup({ qid }) : { provider: 'enriched', status: 'unavailable' };
  lookups.push(X);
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

  // Question context (staging new questions only, tools/stage-new.mjs): recorded Wikidata counts
  // the question's own kind makes meaningful (external catalogues, seasons won, ...), and
  // follower counts recorded on Wikidata. Production items never carry it.
  if (item.context?.components && Object.keys(item.context.components).length) s.context = set('context', item.context, 'question-context');
  if (item.context?.followers && !s.followers) s.followers = set('followers', item.context.followers, 'question-context');

  // Enriched data (rarity/enrich): current Wikidata facts, category signals, page views.
  // Enriched values win where both exist (same source, newer read); the pilot fills gaps.
  const x = X.status === 'measured' ? X.data : null;
  if (x) {
    s.linked = true;
    const put = (k, v) => { if (v != null) { s[k] = v; src[k] = 'enriched'; } };
    put('sitelinks', x.sitelinks);
    // a Turkish article is known present or known absent only for a Wikidata item we read
    s.trwiki = x.trTitle != null; src.trwiki = 'enriched';
    s.enwiki = x.enTitle != null;
    for (const k of ['born', 'died', 'ntStart', 'ntEnd', 'ntOpen', 'caps', 'openSpells', 'lastTeamStart', 'lastTeamEnd',
      'lastCoachStart', 'lastCoachEnd', 'openCoach', 'boxOffice', 'awards', 'lastClub', 'maxClubSitelinks', 'topLevelSpells',
      'releases', 'productions', 'books', 'inception', 'dissolved', 'published', 'startTime', 'endTime']) put(k, x[k]);
    if (x.inception != null && s.founded == null) put('founded', x.inception);
    if (x.published != null && s.released == null) put('released', x.published);
    if (x.followers && Object.keys(x.followers).length) put('followers', { ...(s.followers ?? {}), ...x.followers });
    if (x.accounts?.length) s.accounts = [...new Set([...(s.accounts ?? []), ...x.accounts])];
    // works give an activity span where Wikidata has no explicit one (Grammy artists, writers)
    const w = x.releases ?? x.productions ?? x.books;
    if (w?.first != null && s.workStart == null && s.firstWork == null) put('firstWork', w.first);
    if (w?.last != null && (s.lastWork == null || w.last > s.lastWork)) put('lastWork', w.last);
    if (w?.count != null && (s.works == null || w.count > s.works)) put('works', w.count);
    if (x.portrayals) put('portrayals', x.portrayals);
    if (x.views) put('views', x.views);
  }
  s.sources = src;
  return { signals: s, lookups, observed: O };
}
