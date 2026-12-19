// Profiles and question configs (declarative JSON). A new question is a config file:
// a profile (what kind of entity), sources (where candidates come from, how much
// each one proves), rules (who is eligible) and a name policy.

import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADAPTERS } from '../sources/index.mjs';
import { checkRule } from './rules.mjs';
import { DEFAULT_POLICY } from './names.mjs';
import { ROLES, EVIDENCE_KIND } from './evidence.mjs';

export const PIPELINE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (f) => JSON.parse(await readFile(f, 'utf8'));

export async function loadProfile(id, dir = path.join(PIPELINE_DIR, 'profiles')) {
  const p = await readJson(path.join(dir, `${id}.json`));
  if (p.id !== id) throw new Error(`profile file ${id}.json has id ${p.id}`);
  for (const r of p.rules || []) checkRule(r);
  return p;
}

export function checkQuestion(c) {
  const errs = [];
  for (const k of ['id', 'prompt', 'profile', 'category', 'origin', 'setType']) if (!c[k]) errs.push(`missing ${k}`);
  if (c.origin && !['tr', 'intl'].includes(c.origin)) errs.push(`origin must be tr or intl`);
  if (c.setType && !['closed', 'curated'].includes(c.setType)) errs.push('setType must be closed or curated');
  if (!Array.isArray(c.sources) || !c.sources.length) errs.push('sources[] required');
  const ids = new Set();
  for (const s of c.sources || []) {
    if (!s.id || ids.has(s.id)) errs.push(`source id missing or repeated: ${s.id}`);
    ids.add(s.id);
    if (!ADAPTERS[s.adapter]) errs.push(`source ${s.id}: unknown adapter ${s.adapter}`);
    if (s.role && !ROLES.has(s.role)) errs.push(`source ${s.id}: role must be ${[...ROLES].join(', ')}`);
    if (s.kind && !Object.values(EVIDENCE_KIND).includes(s.kind)) errs.push(`source ${s.id}: unknown evidence kind ${s.kind}`);
    if (s.role === 'context') { if (s.weight) errs.push(`source ${s.id}: a context source carries no weight`); }
    else if (!(s.weight >= 0 && s.weight <= 1)) errs.push(`source ${s.id}: weight must be 0..1`);
    if (s.flag && !s.flag.key) errs.push(`source ${s.id}: flag needs a key`);
    for (const [cat, t] of Object.entries(s.tags || {})) if (!t?.key) errs.push(`source ${s.id}: tag for ${cat} needs a key`);
  }
  if (!(c.sources || []).some((s) => s.role !== 'context')) errs.push('at least one source must discover candidates (role verify or discovery)');
  for (const k of Object.keys(c.evidence || {})) if (!['requireVerification', 'verifyKinds', 'requirement'].includes(k)) errs.push(`evidence.${k}: unknown key`);
  for (const r of c.related || []) if (!r.path || !r.key) errs.push('related[] entries need path and key');
  for (const r of c.rules || []) { try { checkRule(r); } catch (e) { errs.push(e.message); } }
  for (const k of Object.keys(c.names || {})) if (!(k in DEFAULT_POLICY)) errs.push(`names.${k}: unknown policy key`);
  if (errs.length) throw new Error(`question ${c.id || '?'}: ${errs.join('; ')}`);
  return c;
}

export async function loadQuestion(id, dir = path.join(PIPELINE_DIR, 'questions')) {
  const c = checkQuestion(await readJson(path.join(dir, `${id}.json`)));
  if (c.id !== id) throw new Error(`question file ${id}.json has id ${c.id}`);
  return c;
}

export async function listQuestions(dir = path.join(PIPELINE_DIR, 'questions')) {
  return (await readdir(dir)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
}

/** Name policy: defaults < profile < question. Rules: profile rules then question rules. */
export function resolve(question, profile) {
  return {
    names: { ...DEFAULT_POLICY, ...(profile.names || {}), ...(question.names || {}) },
    rules: [...(profile.rules || []), ...(question.rules || [])],
  };
}
