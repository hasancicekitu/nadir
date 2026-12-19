// Names and spellings: which text a player sees and which spellings the matcher accepts.
// Keys come from the game's own normalisation (src/core/match.js through the pilot's
// nameKeys), so "the same spelling" means exactly what it means in play.

import { nameKeys, stripQualifier } from '../../pilot/tools/lib/link.mjs';

const LETTER = /\p{L}/u;
const NON_LATIN_LETTER = /(?![\p{Script=Latin}])\p{L}/u;

export const DEFAULT_POLICY = {
  display: ['trwiki', 'tr', 'enwiki', 'en'],
  aliases: ['tr-aliases'],
  singleTokenAliases: 'drop', // drop | allow
  dropLeadingArticle: false,  // "The Beatles" -> also "Beatles"
  ampersandVariants: false,   // "Simon & Garfunkel" -> also "Simon ve Garfunkel", "Simon and Garfunkel"
  subtitleVariant: false,     // "Elemental: Doğanın Güçleri" -> also "Elemental"
  maxWords: 6,
  maxLength: 60,
  aliasChecks: null,          // alias quality checks (core/aliases.mjs): { fragments, personNames, givenNameSex, workProps }
};

/** Latin-script text with at least one letter (the game's keyboard is Turkish/Latin). */
export function isLatinName(s) {
  return typeof s === 'string' && LETTER.test(s) && !NON_LATIN_LETTER.test(s);
}

export function namesFrom(entity, key) {
  const t = entity.titles || {}, l = entity.labels || {}, a = entity.aliases || {};
  switch (key) {
    case 'trwiki': return [stripQualifier(t.trwiki)].filter(Boolean);
    case 'tr': return [stripQualifier(l.tr)].filter(Boolean);
    case 'enwiki': return [stripQualifier(t.enwiki)].filter(Boolean);
    case 'en': return [stripQualifier(l.en)].filter(Boolean);
    case 'tr-aliases': return a.tr || [];
    case 'en-aliases': return a.en || [];
    case 'editorial': return entity.editorialNames || [];
    default: throw new Error(`unknown name source ${key}`);
  }
}

function usable(name, policy, { display = false } = {}) {
  if (!isLatinName(name)) return 'non-latin';
  if (/[()[\]{}]/.test(name)) return 'qualifier';
  if (name.length < 2 || name.length > policy.maxLength) return 'length';
  if (!display && name.trim().split(/\s+/).length > policy.maxWords) return 'too-many-words';
  return null;
}

function variants(name, policy) {
  const out = [];
  if (policy.dropLeadingArticle) {
    const m = /^the\s+(.+)$/i.exec(name);
    if (m) out.push(m[1]);
  }
  if (policy.ampersandVariants && /\s&\s/.test(name)) out.push(name.replace(/\s&\s/g, ' ve '), name.replace(/\s&\s/g, ' and '));
  if (policy.subtitleVariant && /:\s/.test(name)) out.push(name.split(/:\s/)[0]);
  return out;
}

/**
 * @param {object} entity  entity record (labels, titles, aliases, editorialNames)
 * @param {object} policy  name policy (DEFAULT_POLICY + profile + question overrides)
 * @param {object} rules   question rules for keys (suffixes, ignoreWords, ordinals)
 * @returns {{ display, displayFrom, aliases: {text, from}[], dropped: {text, from, reason}[] }}
 */
export function spellings(entity, policy = DEFAULT_POLICY, rules = {}) {
  const p = { ...DEFAULT_POLICY, ...policy };
  let display = null, displayFrom = null;
  for (const key of p.display) {
    const hit = namesFrom(entity, key).find((n) => !usable(n, p, { display: true }));
    if (hit) { display = hit.trim(); displayFrom = key; break; }
  }
  const aliases = [], dropped = [];
  if (!display) return { display, displayFrom, aliases, dropped };
  const seen = new Set(nameKeys(rules, display));
  const tryAdd = (text, from, { variant = false } = {}) => {
    const t = String(text).trim();
    const why = usable(t, p);
    if (why) { dropped.push({ text: t, from, reason: why }); return; }
    const ks = nameKeys(rules, t);
    if (!ks.length || ks.every((k) => seen.has(k))) return; // same spelling to the matcher
    // a variant of a longer name ("The Beatles" -> "Beatles") is not a bare given name
    if (p.singleTokenAliases === 'drop' && !variant && !/\s/.test(t)) { dropped.push({ text: t, from, reason: 'single-token' }); return; }
    ks.forEach((k) => seen.add(k));
    aliases.push({ text: t, from });
  };
  for (const v of variants(display, p)) tryAdd(v, `${displayFrom}:variant`, { variant: true });
  for (const key of p.aliases) {
    for (const n of namesFrom(entity, key)) {
      tryAdd(n, key);
      for (const v of variants(n, p)) tryAdd(v, `${key}:variant`, { variant: true });
    }
  }
  return { display, displayFrom, aliases, dropped };
}

export { nameKeys, stripQualifier };
