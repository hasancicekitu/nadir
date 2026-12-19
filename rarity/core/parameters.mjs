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
      return { start, end: active ? Y : end, active, flags };
    }
    case 'life': return { start: s.born ?? null, end: s.died ?? null, active: false, flags };
    case 'founded': return { start: s.founded ?? null, end: s.founded != null ? Y : null, active: s.founded != null, flags };
    case 'release': return { start: s.released ?? null, end: s.released ?? null, active: false, flags };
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

  // youth Turkish-speaking recognition (proxy: public activity inside the youth window)
  let youth = null;
  if (kind === 'sport' || kind === 'work') youth = weightedOverlap(span.start, span.active ? Y : span.end, youthWindow, youthTau);
  else if (kind === 'release' && span.start != null) youth = weightedOverlap(span.start, Math.min(Y, span.start + 4), [youthWindow[0] - 6, youthWindow[1]], youthTau);
  else if (kind === 'life' && s.portrayal?.last != null) youth = s.portrayal.last >= youthWindow[0] ? 1 : 0.3;
  put('youthTR', youth, 'activity', { start: span.start, end: span.end, active: span.active });

  // domestic visibility in Turkey (Turkish Wikipedia article: weak presence signal, capped)
  put('domesticTR', s.trwiki == null ? null : s.trwiki ? T.domesticTR.present : T.domesticTR.absent, 'trwiki', { trwiki: s.trwiki });

  // international recognition (number of Wikipedia language editions)
  put('international', logScale(s.sitelinks, T.international), 'sitelinks', { sitelinks: s.sitelinks });

  // current media visibility
  let current = null;
  if (kind === 'sport' || kind === 'work' || kind === 'release') current = lastActive == null ? null : decay(Y - lastActive, T.currentMediaTau);
  // sport: an open club spell alone (any league) is weaker evidence of media visibility than
  // a current national-team or head-coach role
  if (kind === 'sport' && current != null && span.active && !(s.ntOpen > 0) && !(s.openCoach > 0)) current *= T.sportClubOnlyCurrent;
  put('currentMedia', current, 'activity', { lastActive });

  // long-term media exposure: years in public view
  let lt = null;
  if ((kind === 'sport' || kind === 'work') && span.start != null && lastActive != null) lt = (lastActive - span.start + 1) / T.longTermFullYears;
  else if (kind === 'founded' && span.start != null) lt = (Y - span.start) / T.brandLongTermFullYears;
  else if (kind === 'release' && span.start != null) lt = (Y - span.start) / T.filmLongTermFullYears;
  put('longTerm', lt == null ? null : Math.max(0, lt), 'activity', { start: span.start, lastActive });

  // social media and online video
  const so = social(s, model);
  flags.push(...so.flags);
  put('socialVideo', so.value, 'followers', so.inputs ?? {});

  // internet and pop culture: screen portrayals (historical figures); Trends/YouTube not wired
  let pop = null;
  if (s.portrayal?.screen > 0) pop = T.portrayal.first + T.portrayal.perExtra * (s.portrayal.screen - 1);
  put('internetPop', pop, 'portrayal', { screen: s.portrayal?.screen ?? null, works: s.portrayal?.works ?? null });

  // recency and sustained relevance (longer horizon than current media)
  let rec = null;
  if ((kind === 'sport' || kind === 'work' || kind === 'release') && lastActive != null) rec = decay(Y - lastActive, T.recencyTau);
  else if (kind === 'life' && s.portrayal?.last != null) rec = decay(Y - s.portrayal.last, T.recencyTau);
  put('recency', rec, 'activity', { lastActive });

  // domain-specific signal
  const dk = profile.domain;
  const dv = dk ? s[dk] : null;
  put('domain', dk && dv != null ? logScale(dv, T.domain[dk]) : null, dk ?? 'domain', { [dk ?? 'domain']: dv ?? null });

  return { params: out, span, flags };
}
