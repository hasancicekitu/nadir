// Versioned, reviewable recalibration of editorial values.
//
// The bank file is the baseline and is never written. A recalibration is an immutable
// proposal file (rc-NNNN.json, content-hashed) listing explicit from -> to changes. Applying
// it appends its id to registry.json; rolling back removes it. Effective values are the
// baseline with the applied proposals replayed in order. Nothing here can write outside
// the calibration directory, and nothing is applied without an explicit `apply` call.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { TIERS, tierFor } from './engine.mjs';

const RARITY_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const LEVEL_RANK = { insufficient: 0, low: 1, medium: 2, high: 3 };

export const keyOf = (it) => `${it.questionId}#${it.index}#${it.text}`;

// Writes are allowed only inside rarity/ (or an explicitly given test directory under the OS temp dir).
// The one exception is the generated runtime dataset directory data/rarity/, and only when the
// caller asks for it (build-runtime); the answer bank and everything else under data/ stay read-only.
export const RUNTIME_DIR = path.resolve(RARITY_ROOT, '..', 'data', 'rarity');
export function assertWritable(file, { allowTemp = false, allowRuntime = false } = {}) {
  const abs = path.resolve(file);
  const inside = (dir) => abs === dir || abs.startsWith(dir + path.sep);
  if (inside(RARITY_ROOT)) return abs;
  if (allowRuntime && inside(RUNTIME_DIR)) return abs;
  if (allowTemp && (inside(path.resolve(process.env.TMPDIR || '/tmp')) || inside('/tmp'))) return abs;
  throw new Error(`refusing to write outside rarity/: ${abs}`);
}
const writeJson = (file, obj, opt) => { writeFileSync(assertWritable(file, opt), JSON.stringify(obj, null, 2) + '\n'); };
const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));
const hashOf = (obj) => createHash('sha256').update(JSON.stringify(obj)).digest('hex').slice(0, 16);

export function baselineOf(bankItems) {
  return new Map(bankItems.filter((it) => it.origin === 'bank').map((it) => [keyOf(it), it.pop]));
}

export function loadRegistry(dir) {
  const f = path.join(dir, 'registry.json');
  return existsSync(f) ? readJson(f) : { format: 'nadir-recalibration-registry/1', applied: [], history: [] };
}
function saveRegistry(dir, reg, opt) { mkdirSync(assertWritable(dir, opt), { recursive: true }); writeJson(path.join(dir, 'registry.json'), reg, opt); }

export function loadProposal(dir, version) {
  const f = path.join(dir, `${version}.json`);
  if (!existsSync(f)) throw new Error(`no such recalibration: ${version}`);
  const p = readJson(f);
  const { hash, ...body } = p;
  if (hashOf(body) !== hash) throw new Error(`recalibration ${version} was modified after it was written (hash mismatch)`);
  return p;
}

// Minimal move: the value inside the target tier closest to the old value.
export function valueInTier(oldPop, tierId) {
  const t = TIERS.find((x) => x.id === tierId);
  const lo = t.min ?? 0, hi = t.max ?? Infinity;
  let v = oldPop < lo ? lo : oldPop >= hi ? +(hi - 0.01).toFixed(2) : oldPop;
  if (tierFor(v).id !== tierId) v = +((lo + Math.min(hi, lo + 10)) / 2).toFixed(2);
  return v;
}

export function effectiveValues(baseline, dir) {
  const eff = new Map([...baseline].map(([k, pop]) => [k, { pop, source: 'editorial' }]));
  for (const v of loadRegistry(dir).applied) {
    for (const c of loadProposal(dir, v).changes) eff.set(c.key, { pop: c.to.pop, source: v });
  }
  return eff;
}

// ---------------------------------------------------------------- proposals
// From engine estimates: only confident, large disagreements; a review list, never automatic.
export function proposeFromEngine(assessments, model) {
  const { minLevel, minTierGap } = model.recalibration.engineProposal;
  return assessments
    .filter((a) => a.origin === 'bank' && a.editorial && a.estimate?.tier && LEVEL_RANK[a.confidence.level] >= LEVEL_RANK[minLevel]
      && Math.abs(a.estimate.tier - a.editorial.tier) >= minTierGap)
    .map((a) => {
      const to = valueInTier(a.editorial.pop, a.estimate.tier);
      return { key: keyOf(a), questionId: a.questionId, text: a.text,
        from: { pop: a.editorial.pop, tier: a.editorial.tier }, to: { pop: to, tier: tierFor(to).id },
        reason: `engine ${model.modelVersion}: index ${a.recognition.target.index}, confidence ${a.confidence.level}` };
    });
}

// From measured player data: the observed share's 95% interval must sit inside a different tier.
export function proposeFromObserved(assessments, model) {
  const { minRounds } = model.recalibration.observedProposal;
  const out = [];
  for (const a of assessments) {
    const o = a.observed;
    if (a.origin !== 'bank' || !a.editorial || o?.status !== 'measured' || o.rounds < minRounds) continue;
    const tLo = tierFor(o.ci[1]).id, tHi = tierFor(o.ci[0]).id; // interval bounds -> tiers
    if (tLo !== tHi || tLo === a.editorial.tier) continue;
    out.push({ key: keyOf(a), questionId: a.questionId, text: a.text,
      from: { pop: a.editorial.pop, tier: a.editorial.tier }, to: { pop: o.pct, tier: tierFor(o.pct).id },
      reason: `observed ${o.count}/${o.rounds} rounds, 95% CI ${o.ci[0]}-${o.ci[1]}%` });
  }
  return out;
}

export function writeProposal(dir, { source, rationale, changes, model, createdAt }, opt) {
  mkdirSync(assertWritable(dir, opt), { recursive: true });
  const n = readdirSync(dir).filter((f) => /^rc-\d{4}\.json$/.test(f)).length + 1;
  const version = `rc-${String(n).padStart(4, '0')}`;
  const body = { format: 'nadir-recalibration/1', version, source, rationale, createdAt: createdAt ?? new Date().toISOString(),
    modelVersion: model?.modelVersion ?? null, modelHash: model?.hash ?? null, changes };
  writeJson(path.join(dir, `${version}.json`), { ...body, hash: hashOf(body) }, opt);
  return version;
}

export function applyProposal(dir, version, baseline, { at, ...opt } = {}) {
  const reg = loadRegistry(dir);
  if (reg.applied.includes(version)) throw new Error(`${version} is already applied`);
  const p = loadProposal(dir, version);
  const eff = effectiveValues(baseline, dir);
  const stale = p.changes.filter((c) => !eff.has(c.key) || eff.get(c.key).pop !== c.from.pop);
  if (stale.length) throw new Error(`${version} is stale: ${stale.length} change(s) no longer match current values (e.g. ${stale[0].key})`);
  reg.applied.push(version);
  reg.history.push({ action: 'apply', version, at: at ?? new Date().toISOString(), changes: p.changes.length });
  saveRegistry(dir, reg, opt);
  return reg;
}

// Roll back the last applied recalibration, or everything applied after (and including) `version`.
export function rollback(dir, version = null, { at, ...opt } = {}) {
  const reg = loadRegistry(dir);
  if (!reg.applied.length) throw new Error('nothing to roll back');
  const idx = version ? reg.applied.indexOf(version) : reg.applied.length - 1;
  if (idx < 0) throw new Error(`${version} is not applied`);
  const removed = reg.applied.splice(idx);
  for (const v of [...removed].reverse()) reg.history.push({ action: 'rollback', version: v, at: at ?? new Date().toISOString() });
  saveRegistry(dir, reg, opt);
  return { registry: reg, removed };
}

export function diffText(dir, version) {
  const p = loadProposal(dir, version);
  const name = (id) => TIERS.find((t) => t.id === id)?.name;
  const lines = [`${p.version}  source=${p.source}  model=${p.modelVersion}  changes=${p.changes.length}`, p.rationale ?? ''];
  for (const c of p.changes) lines.push(`  ${c.questionId}  ${c.text}: ${c.from.pop}% (${name(c.from.tier)}) -> ${c.to.pop}% (${name(c.to.tier)})  [${c.reason}]`);
  return lines.join('\n');
}
