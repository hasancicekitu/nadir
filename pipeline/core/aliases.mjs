// Alias quality. Source aliases are noisy (a song title stored as a band's alias, a
// corrupted spelling with another person's given name). Every proposed alias passes
// these checks; an alias that fails is *held*: kept on the record with the reason, but
// not accepted by the matcher until an editor adds it back (decision add_aliases).
//
//   work-title          the alias is the title of a work credited to the entity
//                       (performer / composer / lyricist on Wikidata); a self-titled work
//                       ("The Beatles", the album) is not evidence against the band's name
//   unrelated-name      a person's alias shares no name token with any of the person's
//                       names, birth names, pseudonyms or nicknames recorded on Wikidata
//                       (unrecorded nicknames like "Uçan Manda" also land here: a human decides)
//   given-name-sex      the alias spells the person's given name as a different given name
//                       that Wikidata records only for the other sex ("Mevlüde" for "Mevlüt")
//   ambiguous-fragment  the alias is a shortened form of the entity's own name that also
//                       fits another candidate of the same question ("Monsters" for
//                       "Monsters, Inc." while "Monsters University" is a candidate)
//
// Policy (names.aliasChecks): { fragments, personNames, givenNameSex, workProps: [P…] }

import { editDistance, fold, normalize } from '../../src/core/match.js';
import { stripQualifier } from './names.mjs';

export const DEFAULT_ALIAS_CHECKS = { fragments: true, personNames: false, givenNameSex: false, workProps: [] };
const ARTICLES = new Set(['the', 'a', 'an']);
const JOINERS = new Set(['and', 've', 'y', 'et', 'und']);
const SEX = { Q6581097: 'male', Q6581072: 'female' };

export const tokens = (s) => fold(normalize(s)).split(' ').filter((t) => t && !ARTICLES.has(t));
const key = (s) => tokens(s).filter((t) => !JOINERS.has(t)).join(' ');
const close = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && editDistance(a, b, 1) <= 1);
const subset = (a, b) => a.every((t) => b.includes(t));

/** Every name the entity is known by (except the alias under test). */
function ownNames(record, entity) {
  return [record.display, record.bank?.text, entity?.labels?.tr, entity?.labels?.en,
    stripQualifier(entity?.titles?.trwiki), stripQualifier(entity?.titles?.enwiki)].filter(Boolean);
}
/** Other names Wikidata records for a person: birth name, pseudonyms, nicknames. */
const recordedNames = (entity) => ['birthName', 'pseudonyms', 'nicknames'].flatMap((f) => [].concat(entity?.facts?.[f]?.value || []));

/**
 * @param records   candidate records of one question (mutated: aliases, aliasesHeld, flags)
 * @param ctx       { entities: Map, policy, works: Map<qid,[{qid,label}]>, givenNames: Map<name,string[]> }
 * @returns { held: [{ entityId, display, alias, check, detail }] }
 */
export function checkAliases(records, { entities, policy, works = new Map(), givenNames = new Map() }) {
  const checks = { ...DEFAULT_ALIAS_CHECKS, ...(policy.aliasChecks || {}) };
  const live = records.filter((r) => r.validity.status !== 'rejected' || r.origin === 'existing');
  // token sets of every name of every live candidate, for the fragment check
  const nameSets = live.map((r) => ({ r, sets: [r.display, r.bank?.text, ...(r.bank?.aliases || []), ...r.aliases.map((a) => a.text)].filter(Boolean).map(tokens) }));
  const held = [];

  const verdict = (r, ent, text) => {
    const t = tokens(text);
    if (!t.length) return null;
    const all = ownNames(r, ent);
    const own = all.filter((n) => key(n) !== key(text));
    const recorded = recordedNames(ent);
    if (recorded.some((n) => key(n) === key(text))) return null; // Wikidata records this very name for it
    if (checks.workProps?.length && ent?.qid) {
      const selfTitled = new Set(all.map(key));
      const w = (works.get(ent.qid) || []).find((x) => key(x.label) === key(text) && !selfTitled.has(key(x.label)));
      if (w) return { check: 'work-title', detail: `“${text}” is the title of ${w.qid} (“${w.label}”), a work credited to it` };
    }
    const sameAsOwn = all.some((n) => key(n) === key(text)); // "Weeknd" for "The Weeknd"
    if (r.type === 'person' && checks.givenNameSex && !sameAsOwn) {
      const sex = SEX[ent?.facts?.sex?.value];
      const first = String(text).trim().split(/\s+/)[0];
      const f = tokens(first)[0];
      const ownTokens = [...own, ...recorded].flatMap(tokens);
      // given names come from real names (labels, titles, birth name), not from nicknames
      const ownFirst = [...own, ...[].concat(ent?.facts?.birthName?.value || [])].map((n) => tokens(n)[0]).filter(Boolean);
      const known = givenNames.get(first);
      // only a respelling of the person's own given name counts ("Mevlüde" for "Mevlüt"),
      // not an honorific or a nickname ("Dame …", "Mamma Afrika")
      const respelled = f && !ownTokens.includes(f) && ownFirst.some((g) => editDistance(f, g, 3) <= 2);
      if (sex && known && respelled && !known.includes(sex) && !known.includes('unisex')) {
        return { check: 'given-name-sex', detail: `“${first}” is recorded only as a ${known.join('/')} given name; the person is ${sex}` };
      }
    }
    if (r.type === 'person' && checks.personNames && !sameAsOwn) {
      const ownTokens = [...own, ...recorded].flatMap(tokens);
      if (ownTokens.length && !t.some((x) => ownTokens.some((y) => close(x, y)))) {
        return { check: 'unrelated-name', detail: `no name in common with ${[...new Set(own.map((n) => n.trim()))].slice(0, 3).join(' / ')}` };
      }
    }
    if (checks.fragments) {
      const fragmentOf = own.map(tokens).find((o) => o.length > t.length && subset(t, o));
      if (fragmentOf) {
        const other = nameSets.find((x) => x.r !== r && x.r.entityId !== r.entityId && x.sets.some((s) => subset(t, s)));
        if (other) return { check: 'ambiguous-fragment', detail: `shortened from “${fragmentOf.join(' ')}”, but also fits “${other.r.display}” (${other.r.entityId})` };
      }
    }
    return null;
  };

  for (const r of records) {
    if (r.validity.status === 'rejected' && r.origin !== 'existing') continue;
    const ent = entities.get(r.entityId);
    const target = r.origin === 'existing' ? r.proposed : r; // bank aliases are never touched
    if (!target?.aliases?.length) continue;
    const kept = [], out = [];
    for (const a of target.aliases) {
      const v = verdict(r, ent, a.text);
      if (v) out.push({ ...a, ...v }); else kept.push(a);
    }
    if (!out.length) continue;
    target.aliases = kept;
    target.aliasesHeld = out;
    r.flags.push({ key: 'alias-held', level: 'note', detail: out.map((a) => `“${a.text}” (${a.check})`).join(', ') });
    for (const a of out) held.push({ entityId: r.entityId, display: r.display, alias: a.text, check: a.check, detail: a.detail });
  }
  return { held };
}

/** Which data the checks need: work titles for entities with aliases, first tokens of person aliases. */
export function aliasLookups(records, entities, policy) {
  const checks = { ...DEFAULT_ALIAS_CHECKS, ...(policy.aliasChecks || {}) };
  const withAliases = records.filter((r) => (r.origin === 'existing' ? r.proposed?.aliases : r.aliases)?.length);
  const qids = checks.workProps?.length ? withAliases.map((r) => entities.get(r.entityId)?.qid).filter(Boolean) : [];
  const firstNames = checks.givenNameSex
    ? withAliases.filter((r) => r.type === 'person').flatMap((r) => (r.origin === 'existing' ? r.proposed.aliases : r.aliases).map((a) => String(a.text).trim().split(/\s+/)[0]))
    : [];
  return { qids: [...new Set(qids)], firstNames: [...new Set(firstNames)].filter((n) => n.length > 1) };
}
