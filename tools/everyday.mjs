// Task 6B: everyday life and association questions, built from a shared concept registry.
//
//   pipeline/everyday/registry/*.txt   concepts (stable id, Turkish canonical name, synonyms,
//                                      familiarity, specificity) and reusable groups
//   pipeline/everyday/relations/*.txt  per question: which concepts (or groups) answer it, at
//                                      which association level, what is excluded and why, and
//                                      what waits for review
//   pipeline/everyday/scoring.json     the versioned rule that turns a relation into a tier
//   pipeline/everyday/signals/*.json   measured signals (lexical frequency), small and derived
//
// A concept is defined once and reused by any number of questions; its rarity is NOT a property
// of the concept but of the question-concept relation (a thermometer is a first answer when you
// are ill at home and a remote one in a hotel room). Everything here is deterministic and offline:
// a tier depends only on the relation, the concept and its own measured signal, never on the
// other answers of the question, their order or how many there are.
//
// Formats: see pipeline/everyday/README.md.

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { normalize, fold, keysOf } from '../src/core/match.js';

export const LEVELS = ['core', 'typical', 'plausible', 'creative', 'remote'];
const LEVEL_RANK = Object.fromEntries(LEVELS.map((l, i) => [l, i]));
const SECTION = new Set([...LEVELS, 'exclude', 'review', 'ambiguous']);

export const keyOf = (s) => keysOf(s).folded;
export const exactKeyOf = (s) => keysOf(s).exact;
// ids keep Turkish letters: "Maşa" and "Masa" are different concepts (kv:maşa, kv:masa)
export const slug = (s) => normalize(s).replace(/ /g, '-');

const readDir = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.txt')).sort().map((f) => ({ name: f, text: readFileSync(path.join(dir, f), 'utf8') })) : []);

/** `Name ~ syn ~ syn {fam=2 spec=3 id=x}` -> { names, props } */
function parseConceptLine(line) {
  let props = {};
  const m = line.match(/\{([^}]*)\}\s*$/);
  if (m) {
    for (const kv of m[1].trim().split(/\s+/).filter(Boolean)) {
      const [k, v] = kv.split('=');
      props[k] = /^\d+$/.test(v) ? Number(v) : v;
    }
    line = line.slice(0, m.index);
  }
  const names = line.split('~').map((s) => s.trim()).filter(Boolean);
  return { names, props };
}

/**
 * Parse every registry file. Errors (never thrown here) are returned so a test can list them all.
 * @returns {{concepts: Map<string, object>, groups: Map<string, object>, byKey: Map<string, string>, errors: string[]}}
 */
export function parseRegistry(files) {
  const concepts = new Map(), groups = new Map(), byExact = new Map(), byFolded = new Map(), errors = [], refs = [];
  // a name finds its concept by its exact spelling, or by its ASCII-folded spelling when only one
  // concept has it ("masa" is the table, "maşa" the tongs; "kasik" can only be "kaşık")
  const byKey = { get: (k) => byExact.get(exactKeyOf(k)) ?? (byFolded.get(keyOf(k))?.size === 1 ? [...byFolded.get(keyOf(k))][0] : undefined),
    // exclusions and review notes name things exactly: "Sis" (fog) must not find "Şiş" (skewer)
    exact: (k) => byExact.get(exactKeyOf(k)) };
  for (const { name: file, text } of files) {
    let group = null;
    text.split('\n').forEach((raw, i) => {
      const at = `${file}:${i + 1}`;
      const line = raw.replace(/\s+$/, '');
      if (!line.trim() || (/^\s*#/.test(line) && !line.startsWith('## '))) return;
      if (line.startsWith('## ')) {
        const [id, gname, cat, defaults = ''] = line.slice(3).split('|').map((s) => s.trim());
        if (groups.has(id)) errors.push(`${at}: group ${id} defined twice`);
        const d = parseConceptLine(`x {${defaults}}`).props;
        const [category, subcategory] = (cat ?? '').split('/');
        group = { id, name: gname, category, subcategory: subcategory ?? null, fam: d.fam ?? 2, spec: d.spec ?? 2, members: [], file };
        groups.set(id, group);
        return;
      }
      if (!group) { errors.push(`${at}: concept outside a group`); return; }
      if (line.trim().startsWith('+')) { refs.push({ group, name: line.trim().slice(1).trim(), at }); return; }
      const { names, props } = parseConceptLine(line.trim());
      if (!names.length) { errors.push(`${at}: empty concept line`); return; }
      const id = props.id ? String(props.id) : `kv:${slug(names[0])}`;
      if (concepts.has(id)) { errors.push(`${at}: concept ${id} (${names[0]}) already defined at ${concepts.get(id).at}`); return; }
      const fam = props.fam ?? group.fam, spec = props.spec ?? group.spec;
      if (![1, 2, 3].includes(fam) || ![1, 2, 3].includes(spec)) errors.push(`${at}: fam/spec must be 1..3`);
      const c = { id, name: names[0], synonyms: names.slice(1), fam, spec, home: group.id, groups: [group.id], at };
      concepts.set(id, c);
      group.members.push(id);
      for (const n of names) {
        const k = exactKeyOf(n);
        if (!k) continue;
        if (byExact.has(k) && byExact.get(k) !== id) errors.push(`${at}: “${n}” already names ${byExact.get(k)}`);
        else byExact.set(k, id);
        const f = keyOf(n);
        if (!byFolded.has(f)) byFolded.set(f, new Set());
        byFolded.get(f).add(id);
      }
    });
  }
  for (const r of refs) {
    const id = byKey.get(r.name);
    if (!id) { errors.push(`${r.at}: +${r.name} is not a concept`); continue; }
    if (r.group.members.includes(id)) { errors.push(`${r.at}: +${r.name} already in ${r.group.id}`); continue; }
    r.group.members.push(id);
    concepts.get(id).groups.push(r.group.id);
  }
  // folded twins (Masa/Maşa) may never answer the same question: the matcher could not tell them apart
  const foldedTwins = new Map();
  for (const ids of byFolded.values()) if (ids.size > 1) for (const id of ids) foldedTwins.set(id, [...ids].filter((x) => x !== id));
  return { concepts, groups, byKey, foldedTwins, errors };
}

/** `Name+ — note`, `g:group -A -B`, `Name?` -> { kind, name, except, mods, note } */
function parseItem(s) {
  let note = null;
  const dash = s.search(/\s[—–]\s/);
  if (dash >= 0) { note = s.slice(dash + 3).trim(); s = s.slice(0, dash); }
  s = s.trim();
  if (s.startsWith('g:')) {
    const parts = s.slice(2).split(/\s+-(?=\S)/);
    let gid = parts[0].trim(), mods = '';
    const mm = gid.match(/[+\-?]+$/);
    if (mm) { mods = mm[0]; gid = gid.slice(0, -mods.length); }
    return { kind: 'group', name: gid, except: parts.slice(1).map((x) => x.trim()), mods, note };
  }
  // `Fare =Mouse`: "Fare, here meaning Mouse" (resolved against the registry in resolveQuestion)
  let [head, ...ctx] = s.split(/\s+=(?=\S)/);
  let mods = '';
  const strip = (x) => { const mm = x.match(/[+\-?]+$/); if (mm) { mods += mm[0]; return x.slice(0, -mm[0].length).trim(); } return x.trim(); };
  head = strip(head);
  ctx = ctx.map(strip);
  return { kind: 'concept', name: head, except: [], mods, note, contextAliases: ctx };
}

/** Parse relation files: `@ qid` then `level: item; item` lines (indented lines continue). */
export function parseRelations(files) {
  const byQuestion = new Map(), errors = [];
  for (const { name: file, text } of files) {
    let cur = null, section = null;
    text.split('\n').forEach((raw, i) => {
      const at = `${file}:${i + 1}`;
      const line = raw.replace(/\s+$/, '');
      if (!line.trim() || /^\s*#/.test(line)) return;
      if (line.startsWith('@')) {
        const id = line.slice(1).trim();
        if (byQuestion.has(id)) errors.push(`${at}: question ${id} has two relation blocks`);
        cur = { id, items: [], file };
        byQuestion.set(id, cur);
        section = null;
        return;
      }
      if (!cur) { errors.push(`${at}: line outside a question block`); return; }
      let body = line;
      const m = line.match(/^([a-z]+):\s*(.*)$/);
      if (m && SECTION.has(m[1])) { section = m[1]; body = m[2]; }
      else if (!/^\s/.test(line)) { errors.push(`${at}: unknown section in “${line.slice(0, 30)}”`); return; }
      if (!section) { errors.push(`${at}: continuation without a section`); return; }
      for (const part of body.split(';')) if (part.trim()) cur.items.push({ section, ...parseItem(part), at });
    });
  }
  return { byQuestion, errors };
}

/**
 * Resolve one question's relation block against the registry.
 * Precedence: an explicit item beats any group; among groups the strongest level wins;
 * `exclude` removes a concept from every group of the question; a `review` concept is kept out
 * of the bank (it waits for a decision) even when a group would bring it in.
 */
export function resolveQuestion(block, reg) {
  // Authoring conflicts are resolved conservatively and reported as warnings, never silently:
  // exclude > review > the strongest explicit level > the strongest group level.
  const errors = [], warnings = [], relations = new Map(), excluded = new Map(), review = [], ambiguous = [];
  const look = (name, at) => { const id = reg.byKey.get(name); if (!id) errors.push(`${at}: ${block.id}: unknown concept “${name}”`); return id; };
  // exclusions and review first: they shape every group expansion
  for (const it of block.items) {
    if (it.section === 'exclude') {
      if (it.kind === 'group') { const g = reg.groups.get(it.name); if (!g) { errors.push(`${it.at}: unknown group ${it.name}`); continue; } for (const id of g.members) excluded.set(id, { reason: it.note ?? `g:${it.name}`, at: it.at }); }
      else {
        // an excluded name the registry does not have is still a recorded decision (a rejected candidate)
        const id = reg.byKey.exact(it.name);
        if (id) excluded.set(id, { reason: it.note, at: it.at });
        else excluded.set(`text:${it.name}`, { reason: it.note, at: it.at, textOnly: it.name });
      }
    }
    // a short form that fits several answers: the question answers it with a hint, never a guess
    if (it.section === 'ambiguous') { ambiguous.push({ text: it.name, reason: it.note, at: it.at }); continue; }
    if (it.section === 'review') {
      const id = reg.byKey.exact(it.name) ?? null;
      review.push({ text: id ? reg.concepts.get(id).name : it.name, conceptId: id, reason: it.note, at: it.at });
    }
  }
  const inReview = new Set(review.map((r) => r.conceptId).filter(Boolean));
  // explicit items
  for (const it of block.items) {
    if (!LEVELS.includes(it.section) || it.kind !== 'concept') continue;
    // `A =B` reads "A, here meaning B": B is the concept and A a spelling of it in this question;
    // when only one of them is a concept, that one is, and the other becomes the spelling
    if (it.contextAliases?.length) {
      const a = reg.byKey.get(it.name), b = reg.byKey.get(it.contextAliases[0]);
      if (b && b !== a) { it.contextAliases = [it.name, ...it.contextAliases.slice(1)]; it.name = reg.concepts.get(b).name; }
      else if (!a && !b) { errors.push(`${it.at}: ${block.id}: unknown concept “${it.name}” (=${it.contextAliases[0]})`); continue; }
    }
    // an unsure item ("Ad?") the registry does not know yet is a candidate: it waits in the review
    // queue instead of failing the build; an unknown item without "?" is an authoring error
    if (!reg.byKey.get(it.name) && it.mods.includes('?')) {
      if (excluded.has(`text:${it.name}`)) continue;
      review.push({ text: it.name, conceptId: null, reason: it.note ?? `aday (${it.section}): kavram sözlükte yok`, at: it.at, candidateLevel: it.section });
      continue;
    }
    const id = look(it.name, it.at);
    if (!id) continue;
    const nm = reg.concepts.get(id).name;
    if (excluded.has(id)) { warnings.push({ questionId: block.id, text: nm, kind: 'included-and-excluded', kept: 'exclude', at: it.at }); continue; }
    if (inReview.has(id)) { warnings.push({ questionId: block.id, text: nm, kind: 'included-and-in-review', kept: 'review', at: it.at }); continue; }
    if (relations.has(id)) {
      const prev = relations.get(id);
      if (prev.level !== it.section) warnings.push({ questionId: block.id, text: nm, kind: 'listed-at-two-levels', levels: [prev.level, it.section], kept: LEVEL_RANK[it.section] < LEVEL_RANK[prev.level] ? it.section : prev.level, at: it.at });
      if (LEVEL_RANK[it.section] < LEVEL_RANK[prev.level]) Object.assign(prev, { level: it.section, mods: it.mods, note: it.note ?? prev.note, at: it.at });
      prev.contextAliases.push(...(it.contextAliases ?? []));
      continue;
    }
    relations.set(id, { conceptId: id, level: it.section, mods: it.mods, via: 'explicit', note: it.note, at: it.at, contextAliases: it.contextAliases ?? [] });
  }
  // group items, strongest level first so the first assignment is the strongest one
  const groupItems = block.items.filter((it) => LEVELS.includes(it.section) && it.kind === 'group')
    .sort((a, b) => LEVEL_RANK[a.section] - LEVEL_RANK[b.section]);
  for (const it of groupItems) {
    const g = reg.groups.get(it.name);
    if (!g) { errors.push(`${it.at}: ${block.id}: unknown group ${it.name}`); continue; }
    const except = new Set();
    for (const e of it.except) { const id = look(e, it.at); if (id) { if (!g.members.includes(id)) errors.push(`${it.at}: ${block.id}: -${e} is not in ${g.id}`); except.add(id); } }
    for (const id of g.members) {
      if (except.has(id) || excluded.has(id) || inReview.has(id)) continue;
      const prev = relations.get(id);
      if (prev) { if (prev.via !== 'explicit' && !prev.alsoVia.includes(g.id)) prev.alsoVia.push(g.id); continue; }
      relations.set(id, { conceptId: id, level: it.section, mods: it.mods, via: `group:${g.id}`, alsoVia: [], note: null, at: it.at, contextAliases: [] });
    }
  }
  // a context alias naming the concept itself is a no-op; naming another answer of the question is an error
  for (const r of relations.values()) {
    r.contextAliases = r.contextAliases.filter((a) => {
      const other = reg.byKey.get(a);
      if (other === r.conceptId) return false;
      if (other && relations.has(other)) { errors.push(`${r.at}: ${block.id}: context alias “${a}” is also ${reg.concepts.get(other).name}, an answer here`); return false; }
      return true;
    });
  }
  for (const r of relations.values()) for (const t of reg.foldedTwins.get(r.conceptId) ?? []) {
    if (relations.has(t) && r.conceptId < t) errors.push(`${block.id}: ${reg.concepts.get(r.conceptId).name} and ${reg.concepts.get(t).name} differ only by Turkish letters`);
  }
  return { id: block.id, relations: [...relations.values()], excluded: [...excluded].map(([id, x]) => (x.textOnly ? { conceptId: null, text: x.textOnly, reason: x.reason, at: x.at } : { conceptId: id, text: reg.concepts.get(id)?.name, ...x })), review, ambiguous, errors, warnings };
}

// ------------------------------------------------------------------ scoring
/**
 * Score of one question-concept relation (0-100, higher = more expected) and its tier.
 * Editorial inputs: association level (strength, typical presence, functional relevance and
 * spontaneous recall in this context, judged together by the rubric), +/- salience marks, the
 * concept's cultural familiarity and specificity, and confidence (`?`). Measured input: the
 * concept's lexical frequency in a Turkish subtitle corpus, a small modifier that is 0 when the
 * concept was not measured — missing evidence never moves an answer towards the rare end, and a
 * low-confidence relation is pulled towards the middle instead.
 */
export function scoreRelation(rel, concept, profile, lexical) {
  const p = profile;
  const parts = { level: p.levelBase[rel.level] };
  parts.familiarity = p.familiarity[String(concept.fam)];
  parts.specificity = p.specificity[String(concept.spec)];
  const plus = (rel.mods.match(/\+/g) ?? []).length, minus = (rel.mods.match(/-/g) ?? []).length;
  parts.salience = (plus - minus) * p.salienceStep;
  const lx = lexical?.get(concept.id);
  parts.lexical = lx && lx.count != null ? Math.round(Math.max(-1, Math.min(1, (Math.log10(lx.count) - p.lexical.pivotLog10) / p.lexical.spanLog10)) * p.lexical.weight * 10) / 10 : 0;
  let score = Object.values(parts).reduce((s, v) => s + v, 0);
  const lowConfidence = rel.mods.includes('?');
  if (lowConfidence) score = score + (p.lowConfidencePull.target - score) * p.lowConfidencePull.share;
  score = Math.round(score * 10) / 10;
  const tier = p.thresholds.findIndex((t) => score >= t) + 1 || p.thresholds.length + 1;
  return { score, tier, parts, confidence: lowConfidence ? 'low' : 'editorial', evidence: parts.lexical || lx?.count != null ? 'editorial+lexical' : 'editorial' };
}

// ------------------------------------------------------------------ inflection safety
/** Inflected readings the matcher tries for `inflection: 'tr'` (must mirror src/core/match.js). */
export { inflectionCandidates } from '../src/core/match.js';

// ------------------------------------------------------------------ build
const STOP = new Set(['ile', 'için', 've', 'veya', 'gibi', 'olan']);
export const AMBIGUITY_HINT = 'Birden fazla cevaba uyuyor: tam adını yaz.';

/**
 * Load everything under `dir` (pipeline/everyday) and build the staged questions.
 * `opts.order` ('file' | 'shuffle:<seed>' | 'reverse') and `opts.keep` (0..1, deterministic
 * subset) exist only to prove that a tier never depends on answer order or pool size.
 */
export async function buildEveryday(dir, opts = {}) {
  const { QUESTIONS, CATEGORIES, LAST_VERIFIED, BATCH } = await import(path.join(dir, 'questions.mjs'));
  const profile = JSON.parse(readFileSync(path.join(dir, 'scoring.json'), 'utf8'));
  const reg = parseRegistry(readDir(path.join(dir, 'registry')));
  const rel = parseRelations(readDir(path.join(dir, 'relations')));
  const lexFile = path.join(dir, 'signals/lexical-tr.json');
  const lexRaw = existsSync(lexFile) ? JSON.parse(readFileSync(lexFile, 'utf8')) : null;
  const lexical = new Map(Object.entries(lexRaw?.concepts ?? {}));
  const errors = [...reg.errors, ...rel.errors];
  const qc = loadQc(dir, reg, QUESTIONS, errors);
  const questions = [], reviewQueue = [], decisions = [], perQuestion = {}, warnings = [];
  const known = new Set(QUESTIONS.map((q) => q.id));
  for (const id of rel.byQuestion.keys()) if (!known.has(id)) errors.push(`relations: unknown question ${id}`);

  for (const def of QUESTIONS) {
    const block = rel.byQuestion.get(def.id);
    if (!block) { errors.push(`${def.id}: no relation block`); continue; }
    const r = resolveQuestion(block, reg);
    errors.push(...r.errors);
    warnings.push(...r.warnings);
    let rels = r.relations.map((x) => ({ ...x, ...scoreRelation(x, reg.concepts.get(x.conceptId), profile, lexical) }));
    // QC: wording/scope rules and explicit editorial decisions. An excluded relation keeps its
    // level, score and tier in the decision log (what it would have been), never in the bank.
    const qcOut = [];
    rels = rels.filter((x) => {
      const hit = qc.ruleFor(def, x.conceptId);
      const ed = qc.editorial.get(`${def.id}|${x.conceptId}`);
      if (ed?.decision === 'keep') { ed.used = true; x.editorial = ed.meta; }
      if (ed?.decision === 'exclude') { ed.used = true; qcOut.push({ x, rule: undefined, editorial: ed.meta, reason: ed.meta.reason }); return false; }
      if (hit) { qcOut.push({ x, rule: hit.rule, tag: hit.tag, reason: hit.reason }); return false; }
      return true;
    });
    if (opts.keep != null && opts.keep < 1) rels = rels.filter((x) => subsetHash(`${def.id}|${x.conceptId}`) < opts.keep);
    rels = orderOf(rels, opts.order ?? 'file', def.id);
    const answers = rels.map((x) => {
      const c = reg.concepts.get(x.conceptId);
      return { text: c.name, aliases: [...c.synonyms, ...x.contextAliases], pop: null, estimate: { tier: x.tier, basis: profile.basis } };
    });
    const q = {
      id: def.id, prompt: def.prompt, category: def.category, setType: 'curated', pattern: def.pattern, popSource: 'estimate',
      inflection: 'tr', knownScope: 'category',
      meta: {
        contentScope: 'everyday', category: def.category, subcategory: def.subcategory, questionType: 'association',
        timeSensitivity: { kind: 'permanent' }, verificationStatus: 'editorial-reviewed', batch: BATCH,
        scope: def.scope,
        sourceReferences: [
          'Editör listesi: Nadir gündelik kavram sözlüğü (pipeline/everyday/registry) ve soru-kavram ilişkileri (pipeline/everyday/relations)',
          'Kademe: bağlamsal ilişki puanı (pipeline/everyday/scoring.json, sürüm ' + profile.version + '); ölçülen tek sinyal sözcük sıklığı (OpenSubtitles 2018 Türkçe, hermitdave/FrequencyWords, CC BY-SA 4.0)',
        ],
        lastVerified: LAST_VERIFIED, relatedTopics: def.relatedTopics,
        rarity: { basis: profile.basis, provisional: true, profileVersion: profile.version },
      },
      answers,
    };
    // shared words of multi-word answers ("Diş" in Diş fırçası / Diş macunu): a hint, not a guess
    const keys = new Set(answers.flatMap((a) => [a.text, ...a.aliases].map(keyOf)));
    const tokenOwners = new Map();
    answers.forEach((a, i) => {
      for (const sp of [a.text, ...a.aliases]) {
        const toks = normalize(sp).split(' ');
        if (toks.length < 2) continue;
        for (const t of toks) {
          if (t.length < 3 || STOP.has(t)) continue;
          if (!tokenOwners.has(t)) tokenOwners.set(t, new Set());
          tokenOwners.get(t).add(i);
        }
      }
    });
    const hints = {};
    for (const [t, owners] of [...tokenOwners].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      if (owners.size < 2 || keys.has(keyOf(t))) continue;
      hints[t.charAt(0).toLocaleUpperCase('tr-TR') + t.slice(1)] = AMBIGUITY_HINT;
    }
    // authored ambiguous short forms ("Kart" when leaving home): a hint, and never one that hides an answer
    for (const x of r.ambiguous) {
      if (keys.has(keyOf(x.text))) { errors.push(`${x.at}: ${def.id}: ambiguous “${x.text}” is an answer spelling here`); continue; }
      hints[x.text] = AMBIGUITY_HINT;
      decisions.push({ questionId: def.id, conceptId: undefined, text: x.text, decision: 'ambiguous', reason: x.reason ?? undefined });
    }
    if (Object.keys(hints).length) q.hints = hints;
    questions.push(q);

    const excludedIds = new Set([...r.excluded.map((x) => x.conceptId), ...qcOut.map((o) => o.x.conceptId)].filter(Boolean));
    const reviewed = r.review.map((x) => ({ ...x, ...qc.classifyReview(x, def, excludedIds) }));
    for (const x of reviewed) if (x.resolution === 'keep') reviewQueue.push({ questionId: def.id, text: x.text, conceptId: x.conceptId, reason: x.reason, risk: x.risk, rule: x.rule });
    for (const x of rels) decisions.push({ questionId: def.id, conceptId: x.conceptId, text: reg.concepts.get(x.conceptId).name, decision: 'include', level: x.level, mods: x.mods || undefined,
      contextAliases: x.contextAliases.length ? x.contextAliases : undefined,
      via: x.via, alsoVia: x.alsoVia?.length ? x.alsoVia : undefined, note: x.note ?? undefined, tier: x.tier, score: x.score, parts: x.parts, confidence: x.confidence, evidence: x.evidence,
      editorial: x.editorial });
    for (const x of r.excluded) decisions.push({ questionId: def.id, conceptId: x.conceptId, text: x.text, decision: 'exclude', reason: x.reason ?? undefined });
    for (const { x, rule, tag, editorial, reason } of qcOut) decisions.push({ questionId: def.id, conceptId: x.conceptId, text: reg.concepts.get(x.conceptId).name, decision: 'exclude',
      rule, tag, editorial, reason, level: x.level, mods: x.mods || undefined, tier: x.tier, score: x.score, confidence: x.confidence });
    for (const x of reviewed) decisions.push({ questionId: def.id, conceptId: x.conceptId ?? undefined, text: x.text, decision: x.resolution === 'keep' ? 'review' : 'review-resolved',
      resolution: x.resolution === 'keep' ? undefined : x.resolution, rule: x.rule, risk: x.risk, reason: x.reason ?? undefined });
    const tiers = Object.fromEntries([1, 2, 3, 4, 5, 6].map((t) => [t, 0]));
    for (const a of answers) tiers[a.estimate.tier]++;
    const levels = Object.fromEntries(LEVELS.map((l) => [l, rels.filter((x) => x.level === l).length]));
    perQuestion[def.id] = { category: def.category, answers: answers.length, tiers, levels, excluded: r.excluded.length + qcOut.length, qcExcluded: qcOut.length,
      review: reviewed.filter((x) => x.resolution === 'keep').length, reviewResolved: reviewed.filter((x) => x.resolution !== 'keep').length, hints: Object.keys(hints).length,
      explicit: rels.filter((x) => x.via === 'explicit').length, fromGroups: rels.filter((x) => x.via !== 'explicit').length };
  }
  for (const e of qc.editorial.values()) if (!e.used) errors.push(`editorial-decisions: ${e.meta.questionId}: “${e.meta.text}” (${e.decision}) is not a relation of the question`);
  // concept reuse across questions
  const uses = new Map();
  for (const d of decisions) if (d.decision === 'include') uses.set(d.conceptId, (uses.get(d.conceptId) ?? 0) + 1);
  const registry = {
    concepts: reg.concepts.size, groups: reg.groups.size, synonyms: [...reg.concepts.values()].reduce((s, c) => s + c.synonyms.length, 0),
    used: uses.size, unused: reg.concepts.size - uses.size, reusedIn2plus: [...uses.values()].filter((n) => n >= 2).length,
    reusedIn5plus: [...uses.values()].filter((n) => n >= 5).length, maxReuse: Math.max(0, ...uses.values()),
    lexicalMeasured: [...reg.concepts.keys()].filter((id) => lexical.get(id)?.count != null).length,
    byFam: count([...reg.concepts.values()], (c) => c.fam), bySpec: count([...reg.concepts.values()], (c) => c.spec),
  };
  return { categories: CATEGORIES, batch: BATCH, profile, questions, reviewQueue, decisions, perQuestion, registry, reg, uses, errors, warnings, lexicalSource: lexRaw?.source ?? null,
    evalRulings: qc.evalRulings, rules: qc.summary };
}

// ------------------------------------------------------------------ QC rules and editorial decisions
/**
 * `rules.json`: concept tags (by name or whole registry group) and question rules that say which
 * tags a question's wording rules out ("görebileceğin": no sounds or durations; "bir eşya": no
 * animals or people), plus review-queue rules that resolve the clear cases and give the rest a
 * risk class. `editorial-decisions.json`: explicit keep/exclude decisions with provenance and the
 * owner's rulings on frozen evaluation inputs. Names are resolved exactly: a stale name is an error.
 */
function loadQc(dir, reg, QUESTIONS, errors) {
  const read = (f) => (existsSync(path.join(dir, f)) ? JSON.parse(readFileSync(path.join(dir, f), 'utf8')) : null);
  const rules = read('rules.json') ?? { tags: {}, questionRules: [], reviewRules: [] };
  const ed = read('editorial-decisions.json') ?? { decisions: [], evalRulings: [] };
  const tagged = new Map(); // conceptId -> Set(tag)
  for (const [tag, t] of Object.entries(rules.tags ?? {})) {
    const ids = [];
    for (const n of t.concepts ?? []) { const id = reg.byKey.exact(n); if (!id) errors.push(`rules.json: tag ${tag}: unknown concept “${n}”`); else ids.push(id); }
    for (const g of t.groups ?? []) { const grp = reg.groups.get(g); if (!grp) errors.push(`rules.json: tag ${tag}: unknown group ${g}`); else ids.push(...grp.members); }
    for (const id of ids) { if (!tagged.has(id)) tagged.set(id, new Set()); tagged.get(id).add(tag); }
  }
  const qids = new Set(QUESTIONS.map((q) => q.id));
  const qRules = (rules.questionRules ?? []).map((r) => {
    for (const id of r.when?.ids ?? []) if (!qids.has(id)) errors.push(`rules.json: rule ${r.id}: unknown question ${id}`);
    for (const t of r.excludeTags ?? []) if (!rules.tags?.[t]) errors.push(`rules.json: rule ${r.id}: unknown tag ${t}`);
    return { ...r, re: r.when?.promptMatches ? new RegExp(r.when.promptMatches, 'i') : null };
  });
  const applies = (r, def) => (r.when?.ids ? r.when.ids.includes(def.id) : true) && (r.re ? r.re.test(def.prompt) : true);
  const ruleFor = (def, conceptId) => {
    const tags = tagged.get(conceptId);
    if (!tags) return null;
    for (const r of qRules) if (applies(r, def)) for (const t of r.excludeTags) if (tags.has(t)) return { rule: r.id, tag: t, reason: r.reason };
    return null;
  };
  const editorial = new Map();
  for (const d of ed.decisions ?? []) {
    if (!qids.has(d.questionId)) { errors.push(`editorial-decisions: unknown question ${d.questionId}`); continue; }
    const id = reg.byKey.exact(d.text);
    if (!id) { errors.push(`editorial-decisions: ${d.questionId}: unknown concept “${d.text}”`); continue; }
    if (!['keep', 'exclude'].includes(d.decision)) { errors.push(`editorial-decisions: ${d.questionId}: “${d.text}”: decision must be keep or exclude`); continue; }
    editorial.set(`${d.questionId}|${id}`, { decision: d.decision, meta: { questionId: d.questionId, text: d.text, decision: d.decision, reason: d.reason, by: d.by, date: d.date, source: d.source } });
  }
  // review records: a free-text note whose names are all concepts now is stale (the concept was
  // added and the question decides it); otherwise the first matching rule resolves or classifies it
  const reviewRules = (rules.reviewRules ?? []).map((r) => ({ ...r, re: r.match ? new RegExp(r.match, 'i') : null, names: new Set((r.names ?? []).map(exactKeyOf)) }));
  const classifyReview = (x, def, excludedIds) => {
    if (x.conceptId && excludedIds.has(x.conceptId)) return { resolution: 'resolved', rule: 'zaten-dislanmis', risk: 'eski not' };
    if (!x.conceptId) {
      const names = x.text.split(',').map((t) => t.trim()).filter(Boolean);
      if (names.length && names.every((n) => reg.byKey.exact(n))) return { resolution: 'resolved', rule: 'kavram-artik-var', risk: 'eski not' };
    }
    for (const r of reviewRules) {
      if (r.questions && !r.questions.includes(def.id)) continue;
      if ((r.re && r.re.test(x.reason ?? '')) || r.names.has(exactKeyOf(x.text))) return { resolution: r.resolution, rule: r.id, risk: r.risk };
    }
    return { resolution: 'keep', rule: null, risk: 'diğer' };
  };
  const summary = { tags: Object.fromEntries([...Object.keys(rules.tags ?? {})].map((t) => [t, [...tagged.values()].filter((s) => s.has(t)).length])),
    questionRules: qRules.map((r) => ({ id: r.id, questions: QUESTIONS.filter((q) => applies(r, q)).map((q) => q.id) })) };
  return { ruleFor, editorial, classifyReview, evalRulings: ed.evalRulings ?? [], summary };
}

const count = (xs, sel) => xs.reduce((m, x) => ((m[sel(x)] = (m[sel(x)] ?? 0) + 1), m), {});

/** FNV-1a -> [0,1): a deterministic subset that does not depend on order. */
function subsetHash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h / 2 ** 32;
}
function orderOf(rels, order, qid) {
  if (order === 'reverse') return rels.slice().reverse();
  if (order.startsWith('shuffle:')) return rels.map((x) => [subsetHash(`${order}|${qid}|${x.conceptId}`), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  return rels;
}
