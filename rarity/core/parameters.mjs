// The nine recognition parameters. Each is an absolute 0..1 value computed from one
// answer's own signals and the frozen model config; never from other answers.
//
// Returns { [param]: { value, status, inputs, family } } where status is
//   'measured'  value present
//   'missing'   the profile wants it, no source has it (never read as zero)
//   'n/a'       the profile gives it no weight
// and `family` names the raw input family the value derives from, so confidence can see
// when several parameters lean on the same fact.

import { clamp01, decay, logScale, weightedOverlap } from './transforms.mjs';

export const PARAMS = ['youthTR', 'domesticTR', 'international', 'currentMedia', 'longTerm', 'socialVideo', 'internetPop', 'recency', 'domain'];
const PLATFORM_KEY = { x: 'x', instagram: 'instagram', youtube: 'youtube', tiktok: 'tiktok', facebook: 'facebook' };

// Activity span: what "active in public" means depends on the profile's activity kind.
export function activitySpan(s, profile, model) {
  const Y = Number(model.asOf.slice(0, 4));
  const T = model.transforms;
  const flags = [];
  const alive = s.died == null;
  switch (profile.activity) {
    case 'sport': {
      let start = s.ntStart ?? s.workStart ?? null;
      if (start == null && s.born != null) { start = s.born + (T.derivedStartOffset.athlete ?? 18); flags.push('derived-start'); }
      let open = alive && ((s.ntOpen ?? 0) > 0 || (s.openSpells ?? 0) > 0 || (s.openCoach ?? 0) > 0);
      // An open club/national-team spell for someone well past playing age, with no open
      // coaching spell, is usually an unclosed Wikidata statement, not current activity.
      if (open && !(s.openCoach > 0) && s.born != null && Y - s.born >= T.openSpellSuspectAge) { open = false; flags.push('open-spell-suspect'); }
      const ends = [s.ntEnd, s.lastTeamEnd, s.lastTeamStart, s.workEnd, s.lastCoachEnd, s.lastCoachStart].filter((x) => x != null);
      const end = open ? Y : ends.length ? Math.max(...ends) : null;
      return { start, end, active: open || (end != null && end >= Y - 1), flags };
    }
    case 'work': {
      let start = s.workStart ?? s.firstWork ?? null;
      if (start == null && s.born != null) { start = s.born + (T.derivedStartOffset.default ?? 20); flags.push('derived-start'); }
      let end = s.workEnd ?? s.lastWork ?? null;
      if (s.died != null) end = Math.min(end ?? s.died, s.died);
      const active = alive && end != null && end >= Y - 3;
      // A living person's last LISTED work is only a lower bound on activity: Wikidata works
      // lists are incomplete, so "nothing recorded since" is unknown, not inactivity. Only an
      // explicit career end (workEnd) or death closes the span.
      const endUnknown = !active && alive && s.workEnd == null && end != null;
      if (endUnknown) flags.push('activity-end-unknown');
      return { start, end: active ? Y : end, active, endUnknown, flags };
    }
    case 'life': return { start: s.born ?? null, end: s.died ?? null, active: false, flags };
    case 'founded': {
      // organisations and brands: existence span (inception -> dissolution or today)
      const start = s.founded ?? s.inception ?? null;
      const end = s.dissolved ?? (start != null ? Y : null);
      return { start, end, active: start != null && s.dissolved == null, flags };
    }
    case 'release': return { start: s.released ?? s.startTime ?? null, end: s.released ?? s.startTime ?? null, active: false, flags };
    case 'series': {
      // TV series and programmes: on air from start to end; no end recorded = still on air
      // only if it started recently (otherwise the end is just missing in Wikidata)
      const start = s.startTime ?? s.released ?? null;
      let end = s.endTime ?? null;
      if (end == null && start != null && start >= Y - 3) end = Y;
      if (end == null && start != null) flags.push('open-run-unknown-end');
      return { start, end: end ?? start, active: end === Y, flags };
    }
    default: return { start: null, end: null, active: false, flags };
  }
}

function social(s, model) {
  const T = model.transforms.socialVideo;
  const Y = Number(model.asOf.slice(0, 4));
  const flags = [];
  let best = null, at = null, platform = null;
  for (const [pf, snap] of Object.entries(s.followers ?? {})) {
    const ref = T[PLATFORM_KEY[pf]];
    if (!ref || !(snap?.n > 0)) continue;
    const v = logScale(snap.n, ref);
    if (best == null || v > best) { best = v; at = snap.at; platform = pf; }
  }
  if (best != null) {
    const age = at ? Y - Number(at.slice(0, 4)) : null;
    if (age == null || age > T.staleAfterYears) flags.push('stale-social');
    return { value: best, inputs: { platform, at }, flags };
  }
  if (s.accounts?.length) return { value: T.presenceOnly, inputs: { accounts: s.accounts }, flags: ['presence-only-social'] };
  return { value: null, flags };
}

export function computeParameters(s, profile, model) {
  const T = model.transforms;
  const Y = Number(model.asOf.slice(0, 4));
  const w = profile.target;
  const span = activitySpan(s, profile, model);
  const flags = [...span.flags];
  const out = {};
  const put = (k, value, family, inputs = {}) => {
    if (!(w[k] > 0)) { out[k] = { value: null, status: 'n/a', family: null, inputs: {} }; return; }
    out[k] = value == null ? { value: null, status: 'missing', family: null, inputs }
      : { value: clamp01(value), status: 'measured', family, inputs };
  };
  const kind = profile.activity;
  const { youthWindow, youthTau } = model.audience;
  const lastActive = span.active ? Y : span.end;

  // page-view summaries (rarity/enrich/pageviews.mjs); a missing article or failed request is
  // unknown, never zero
  // An article whose title carries a disambiguator ("Davul (çalgı)") is mostly reached through
  // redirects, whose views Pageviews counts under the redirect title: its own count is only a
  // lower bound, so it is not used as a level (unknown, flagged).
  const usable = (v) => v?.status === 'measured' && !/ \(.+\)$/.test(v.title ?? '');
  for (const v of [s.views?.tr, s.views?.en]) if (v?.status === 'measured' && !usable(v)) flags.push('views-redirect-undercount');
  const tv = usable(s.views?.tr) ? s.views.tr : null;
  const ev = usable(s.views?.en) ? s.views.en : null;
  const PV = T.pageviews;
  for (const v of [tv, ev]) if (v && v.spikeRatio >= PV.spike.ratio && v.top7Share365 >= PV.spike.top7Share) flags.push('viral-spike');

  // youth Turkish-speaking recognition (proxy: public activity inside the youth window)
  let youth = null;
  if (kind === 'sport' || kind === 'work') youth = weightedOverlap(span.start, span.active ? Y : span.end, youthWindow, youthTau);
  else if ((kind === 'release' || kind === 'series') && span.start != null) {
    const runEnd = kind === 'series' ? span.end : Math.min(Y, span.start + 4);
    youth = weightedOverlap(span.start, runEnd, [youthWindow[0] - 6, youthWindow[1]], youthTau);
  } else if (kind === 'life') {
    const last = Math.max(s.portrayal?.last ?? -Infinity, s.portrayals?.last ?? -Infinity);
    if (Number.isFinite(last)) youth = last >= youthWindow[0] ? 1 : 0.3;
  }
  put('youthTR', youth, 'activity', { start: span.start, end: span.end, active: span.active });

  // domestic visibility in Turkey: sustained Turkish Wikipedia readership (12-month median of
  // daily views). Article present but views not measured: weak presence value, flagged.
  // No Turkish article: unknown (not zero).
  if (tv) put('domesticTR', logScale(tv.median365, PV.trSustained), 'trViews', { trMedian365: tv.median365, title: tv.title });
  else if (s.trwiki === true) { put('domesticTR', T.domesticTR.present, 'trwiki', { trwiki: true }); if (w.domesticTR > 0) flags.push('presence-only-wiki'); }
  else put('domesticTR', null, 'trViews', { trwiki: s.trwiki ?? null });

  // international recognition: language editions, and sustained English Wikipedia readership
  const intl = [logScale(s.sitelinks, T.international), ev ? logScale(ev.median365, PV.enSustained) : null].filter((v) => v != null);
  put('international', intl.length ? intl.reduce((a, b) => a + b, 0) / intl.length : null, 'international', { sitelinks: s.sitelinks, enMedian365: ev?.median365 ?? null });

  // current media visibility
  let current = null;
  if (['sport', 'work', 'release', 'series'].includes(kind)) current = lastActive == null || span.endUnknown ? null : decay(Y - lastActive, T.currentMediaTau);
  // sport: an open club spell is weaker evidence of media visibility than a current national
  // team or head-coach role, and weaker still below the top division
  if (kind === 'sport' && current != null && span.active && !(s.ntOpen > 0) && !(s.openCoach > 0)) {
    const lvl = s.lastClub?.open ? s.lastClub.level : null;
    current *= lvl === 1 ? T.sportClub.topLevel : lvl != null && lvl > 1 ? T.sportClub.lowerLevel : T.sportClub.unknownLevel;
  }
  put('currentMedia', current, 'activity', { lastActive, club: s.lastClub ?? null });

  // long-term media exposure: years in public view
  let lt = null;
  if ((kind === 'sport' || kind === 'work') && span.start != null && lastActive != null) lt = (lastActive - span.start + 1) / T.longTermFullYears;
  else if (kind === 'founded' && span.start != null) lt = ((span.end ?? Y) - span.start) / T.brandLongTermFullYears;
  else if ((kind === 'release' || kind === 'series') && span.start != null) lt = (Y - span.start) / T.filmLongTermFullYears;
  put('longTerm', lt == null ? null : Math.max(0, lt), 'activity', { start: span.start, lastActive });

  // social media and online video
  const so = social(s, model);
  flags.push(...so.flags);
  put('socialVideo', so.value, 'followers', so.inputs ?? {});

  // internet and pop-culture relevance: recent online attention (Turkish + English Wikipedia,
  // 90-day median of daily views; medians ignore short viral peaks). Historical figures with
  // no views fall back to screen portrayals. Trends/YouTube are not wired in.
  if (tv || ev) put('internetPop', logScale((tv?.median90 ?? 0) + (ev?.median90 ?? 0), PV.recent), 'recentViews', { trMedian90: tv?.median90 ?? null, enMedian90: ev?.median90 ?? null });
  else if (s.portrayal?.screen > 0) put('internetPop', T.portrayal.first + T.portrayal.perExtra * (s.portrayal.screen - 1), 'portrayal', { screen: s.portrayal.screen });
  else put('internetPop', null, 'recentViews', {});

  // recency and sustained relevance (longer horizon than current media)
  let rec = null;
  if (['sport', 'work', 'release', 'series'].includes(kind) && lastActive != null) rec = decay(Y - lastActive, T.recencyTau);
  else if (kind === 'life') {
    const last = Math.max(s.portrayal?.last ?? -Infinity, s.portrayals?.last ?? -Infinity);
    if (Number.isFinite(last)) rec = decay(Y - last, T.recencyTau);
  }
  put('recency', rec, 'activity', { lastActive });

  // domain-specific signal (each component on a frozen absolute scale; mean of those present)
  const D = T.domain;
  const comp = {};
  switch (profile.domain) {
    case 'caps':
      if (s.caps != null) comp.caps = logScale(s.caps, D.caps);
      if (s.maxClubSitelinks != null) comp.clubExposure = logScale(s.maxClubSitelinks, D.clubSitelinks);
      break;
    case 'works':
      if (s.works != null) comp.works = logScale(s.works, D.works);
      if (s.releases?.recent5 != null) comp.recentReleases = logScale(s.releases.recent5, D.recentWorks);
      else if (s.productions?.recent5 != null) comp.recentProductions = logScale(s.productions.recent5, D.recentWorks);
      break;
    case 'boxOffice':
      if (s.boxOffice != null) comp.boxOffice = logScale(s.boxOffice, D.boxOffice);
      if (s.awards != null && s.awards > 0) comp.awards = logScale(s.awards, D.awards);
      break;
    case 'books':
      if (s.books?.count != null) comp.books = logScale(s.books.count, D.works);
      break;
    case 'portrayals': {
      const n = Math.max(s.portrayals?.count ?? 0, s.portrayal?.screen ?? 0);
      if (s.portrayals || s.portrayal) comp.portrayals = n > 0 ? logScale(n, D.portrayals) : null;
      if (comp.portrayals == null) delete comp.portrayals; // no recorded portrayal: unknown, not zero
      break;
    }
    case 'context':
      // question-context components: each { value, scale } on its own frozen absolute scale;
      // a component with no recorded value is unknown, not zero
      for (const [k, c] of Object.entries(s.context?.components ?? {})) if (c?.value != null && c.scale) comp[k] = logScale(c.value, c.scale);
      break;
    default: break;
  }
  const cv = Object.values(comp);
  put('domain', cv.length ? cv.reduce((a, b) => a + b, 0) / cv.length : null, 'domain', comp);

  return { params: out, span, flags };
}
