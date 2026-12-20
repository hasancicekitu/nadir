#!/usr/bin/env node
// Validates the built question bank (data/). Exit code 1 on any error.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { answerKeys, createMatcher, editDistance, matcherConfig } from '../src/core/match.js';
import { tierFor } from '../src/core/scoring.js';
import { TIERS } from '../src/config.js';
import { checkQuestionMeta } from './stage-new.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(root, 'data');

export const RULES = {
  minQuestions: 100,
  perCategory: [10, 13],
  minClosed: 8,
  minCurated: 20,
  maxPatternUses: 6,
  targetClosedShare: 0.6, // a goal, reported as a warning
};
// A staging bank with NEW questions (Task 6A, manifest.newQuestions) is not shaped like the
// production bank yet: categories hold more questions and a template (pattern) such as "brand"
// serves a whole new category. Everything else is checked exactly as in production.
const RULES_PROD = RULES;
export const STAGING_RULES = { ...RULES, perCategory: [5, 30], maxPatternUses: 12 };

/** dir: a bank directory in the data/ layout (default: the production bank). */
export async function loadBank(dir = DATA) {
  const readJson = async (p) => JSON.parse(await readFile(path.join(dir, p), 'utf8'));
  const manifest = await readJson('manifest.json');
  const questions = [];
  for (const c of manifest.categories) {
    const f = await readJson('questions/' + c.file);
    for (const q of f.questions) questions.push({ ...q, category: c.id });
  }
  const gazetteer = (await readJson('gazetteer.json')).entries;
  return { manifest, questions, gazetteer };
}

export function checkBank({ manifest, questions, gazetteer }) {
  const RULES = manifest.staging && manifest.newQuestions ? STAGING_RULES : RULES_PROD;
  const errors = [];
  const warnings = [];
  const info = [];
  const err = (q, m) => errors.push(`${q ? q.id + ': ' : ''}${m}`);

  if (questions.length < RULES.minQuestions) err(null, `only ${questions.length} questions (min ${RULES.minQuestions})`);
  const ids = new Set();
  for (const q of questions) {
    if (ids.has(q.id)) err(q, 'duplicate question id');
    ids.add(q.id);
  }
  for (const c of manifest.categories) {
    const n = questions.filter((q) => q.category === c.id).length;
    if (n < RULES.perCategory[0] || n > RULES.perCategory[1]) err(null, `category ${c.id} has ${n} questions (want ${RULES.perCategory.join('–')})`);
  }
  const patterns = new Map();
  for (const q of questions) if (q.pattern) patterns.set(q.pattern, (patterns.get(q.pattern) || 0) + 1);
  for (const [p, n] of patterns) if (n > RULES.maxPatternUses) err(null, `pattern "${p}" used ${n} times (max ${RULES.maxPatternUses})`);

  const tierCount = new Map(TIERS.map((t) => [t.id, 0]));
  let nearPairs = 0;
  for (const q of questions) {
    if (!['closed', 'curated'].includes(q.setType)) err(q, `bad setType ${q.setType}`);
    if (q.popSource !== 'estimate') err(q, 'popSource must be "estimate" until real stats exist');
    const min = q.setType === 'closed' ? RULES.minClosed : RULES.minCurated;
    if (q.answers.length < min) err(q, `${q.answers.length} answers, ${q.setType} sets need ≥ ${min}`);
    let sum = 0;
    for (const a of q.answers) {
      // an answer carries either an editorial pop or (added later, anchored bank) a tier estimate
      if (a.pop === null && a.estimate) {
        if (!TIERS.some((t) => t.id === a.estimate.tier)) err(q, `answer "${a.text}" has a bad tier estimate ${a.estimate.tier}`);
        else tierCount.set(a.estimate.tier, tierCount.get(a.estimate.tier) + 1);
        continue;
      }
      if (!(a.pop > 0)) err(q, `answer "${a.text}" has pop ${a.pop}`);
      sum += a.pop;
      tierCount.set(tierFor(a.pop).id, tierCount.get(tierFor(a.pop).id) + 1);
    }
    if (sum > 100.01) err(q, `pop sum ${sum.toFixed(2)} > 100`);
    // new questions (staging) carry their metadata block (Task 6A §6)
    if (q.meta) for (const e of checkQuestionMeta(q)) err(null, e);

    // No spelling may reach two different answers.
    const owner = new Map();
    for (const k of answerKeys(q)) {
      if (!k.key) { err(q, `empty key for "${k.spelling}"`); continue; }
      if (owner.has(k.key) && owner.get(k.key).answer !== k.answer) {
        err(q, `"${k.spelling}" collides with "${owner.get(k.key).spelling}" (key ${k.key})`);
      } else if (!owner.has(k.key)) owner.set(k.key, k);
    }
    for (const h of Object.keys(q.hints || {})) {
      if (owner.has(answerKeys({ answers: [{ text: h }], ...q, answers: [{ text: h, aliases: [] }] })[0].key)) err(q, `hint "${h}" shadows an answer`);
    }
    // Near pairs: fuzzy is disabled for these answers (reported only).
    const keys = [...owner.values()];
    for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
      if (keys[i].answer !== keys[j].answer && editDistance(keys[i].key, keys[j].key, 2) <= 2) nearPairs++;
    }
  }
  for (const [id, n] of tierCount) if (!n) err(null, `no answer lands in tier ${id}`);

  // Every spelling must match its own answer through the real matcher.
  // the bank's own matcher options (staging: oneCharExact etc.; production has none -> CONFIG)
  const matcher = createMatcher({ questions, gazetteer, config: matcherConfig(manifest) });
  for (const q of questions) {
    for (const k of answerKeys(q)) {
      const r = matcher.check(q, k.spelling);
      if (r.status !== 'ok' || r.answerIndex !== k.answer) err(q, `"${k.spelling}" does not match itself (${r.status})`);
    }
  }

  const closed = questions.filter((q) => q.setType === 'closed').length;
  const share = closed / questions.length;
  if (share < RULES.targetClosedShare) {
    warnings.push(`closed sets are ${(share * 100).toFixed(0)}% of the bank (goal ${RULES.targetClosedShare * 100}%); curated sets show "Listemizde yok" for unknown answers`);
  }
  const answers = questions.reduce((s, q) => s + q.answers.length, 0);
  info.push(`${questions.length} questions, ${manifest.categories.length} categories, ${answers} answers, ${gazetteer.length} gazetteer entries`);
  info.push(`closed ${closed} / curated ${questions.length - closed}; median answers per question ${median(questions.map((q) => q.answers.length))}`);
  info.push(`answers per tier: ${TIERS.map((t) => `${t.name} ${tierCount.get(t.id)}`).join(', ')}`);
  info.push(`near-duplicate answer pairs (fuzzy disabled between them): ${nearPairs}`);
  info.push(`patterns: ${[...patterns].filter(([, n]) => n > 1).map(([p, n]) => `${p}×${n}`).join(', ') || 'all unique'}`);
  return { errors, warnings, info };
}

function median(xs) {
  const s = xs.slice().sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dirArg = process.argv.find((a) => a.startsWith('--dir='));
  const res = checkBank(await loadBank(dirArg ? path.resolve(dirArg.slice(6)) : DATA));
  for (const l of res.info) console.log('·', l);
  for (const l of res.warnings) console.log('⚠', l);
  for (const l of res.errors) console.log('✗', l);
  console.log(res.errors.length ? `\n${res.errors.length} error(s)` : '\nBank OK');
  process.exit(res.errors.length ? 1 : 0);
}
