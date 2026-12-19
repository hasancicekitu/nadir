#!/usr/bin/env node
// Builds the expanded STAGING answer bank (Nadir V0.2) next to the production bank.
// Production data/ is only read, never written.
//
//   node tools/stage-bank.mjs [--out=staging] [--k=7] [--min-refs=5]
//
// Inputs (all local, no network):
//   data/                          production bank (copied unchanged)
//   pipeline/out/staging/*.json    validated pipeline additions per bank question
//   pipeline/content/memberships   existing answers' linked entities (alias proposals)
//   rarity/snapshot/bank-signals.json, rarity/enriched/, rarity/config/model.json
//                                  recognition evidence for existing and new answers
//
// Output:
//   staging/bank/                  a bank in the data/ layout the game loads (?dev&bank=staging)
//   staging/meta/additions.json    provenance and rarity basis of every new answer
//   staging/meta/aliases.json      aliases added to existing answers, with their checks
//   staging/meta/pending.json      candidates kept out, with the reason
//   staging/meta/summary.json      counts, before/after distributions, matcher QC
//
// Rules:
//   * existing answers keep text, aliases order, pop and index (append-only); closed
//     questions are copied untouched;
//   * a new answer has no percentage: { pop: null, estimate: { tier, basis } }. The tier is
//     the median editorial tier of the k existing answers of the same question whose
//     recognition index is closest to the candidate's (rarity engine, experimental);
//   * no estimate without evidence: insufficient confidence, no recognition index or fewer
//     than min-refs reference answers -> pending (never "rare by default");
//   * no new answer or alias may change how the real matcher treats an existing spelling or
//     its typos, in any question: offenders go to pending and the check is repeated.
import { mkdir, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBank, checkBank } from './check-bank.mjs';
import { createMatcher, editDistance, fold, normalize } from '../src/core/match.js';
import { tierFor } from '../src/core/scoring.js';
import { TIERS } from '../src/config.js';
import { loadModel, assess, assessWithSignals } from '../rarity/core/engine.mjs';
import { defaultProviders } from '../rarity/providers/index.mjs';
import { readSnapshot } from '../rarity/runtime/build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const readJson = async (p) => JSON.parse(await readFile(p, 'utf8'));
const compact = (s) => s.replace(/\s+/g, '');

// ---------------------------------------------------------------- typo probes
/** Deterministic misspellings of a spelling: drop, swap, double, substitute. */
export function typoProbes(s) {
  const t = normalize(s);
  if (t.length < 4) return [];
  const m = Math.floor(t.length / 2);
  const sub = { a: 'e', e: 'a', i: 'ı', ı: 'i', o: 'u', u: 'o', ö: 'o', ü: 'u', ş: 's', ç: 'c', ğ: 'g', r: 'l', l: 'r', n: 'm', m: 'n', k: 'g', t: 'd', d: 't' };
  const out = new Set();
  out.add(t.slice(0, m) + t.slice(m + 1)); // drop
  if (t[m] !== t[m + 1] && t[m + 1]) out.add(t.slice(0, m) + t[m + 1] + t[m] + t.slice(m + 2)); // swap
  out.add(t.slice(0, m) + t[m] + t.slice(m)); // double
  const j = [...t].findIndex((c, i) => i >= 2 && sub[c]);
  if (j >= 0) out.add(t.slice(0, j) + sub[t[j]] + t.slice(j + 1)); // substitute
  out.add(t.slice(0, -1)); // truncated end
  out.delete(t);
  return [...out].filter((x) => compact(x).length >= 3);
}

const same = (a, b) => a.status === b.status && a.answerIndex === b.answerIndex;
// existing spelling or its typo: only a loss of an existing acceptance (or a changed target) is a regression
const regressed = (before, after) => before.status === 'ok' && !(after.status === 'ok' && after.answerIndex === before.answerIndex);

/** Every probe the QC runs for the existing answers of one question (spellings and typos). */
function probesOf(q, upto) {
  const out = [];
  q.answers.slice(0, upto).forEach((a, i) => {
    for (const s of [a.text, ...(a.aliases || [])]) {
      out.push({ input: s, answer: i, kind: 'spelling' });
      for (const t of typoProbes(s)) out.push({ input: t, answer: i, kind: 'typo' });
    }
  });
  return out;
}

// ---------------------------------------------------------------- alias proposals for existing answers
const BAD_ALIAS = /(diskografi|filmografi|listesi|ödülleri|kariyeri|\(|\)|https?:|[0-9]{4})/i;
function aliasCandidates(rec, existingSpellings) {
  const display = rec.bank.text;
  const dTokens = fold(normalize(display)).split(' ').filter(Boolean);
  const out = [];
  for (const a of rec.proposed?.aliases ?? []) {
    const t = a.text?.trim();
    if (!t || BAD_ALIAS.test(t) || t.length < 3) continue;
    const ft = fold(normalize(t));
    if (existingSpellings.has(compact(ft))) continue;
    const toks = ft.split(' ').filter(Boolean);
    // a person alias must keep the surname (full names, not nicknames); others must share a word
    // or be a spacing/hyphen variant of the display
    const spacing = compact(ft) === compact(fold(normalize(display)).replace(/-/g, ''));
    const ok = rec.type === 'person'
      ? toks.includes(dTokens[dTokens.length - 1]) && toks.length >= 2
      : spacing || toks.some((x) => x.length >= 3 && dTokens.includes(x));
    if (ok) out.push({ text: t, from: a.from });
  }
  return out;
}

// ---------------------------------------------------------------- main
async function main() {
  const OUT = path.resolve(ROOT, arg('out', 'staging'));
  const K = Number(arg('k', 7)), MIN_REFS = Number(arg('min-refs', 5));
  if (path.resolve(OUT) === path.join(ROOT, 'data')) throw new Error('refusing to write into the production bank');

  const prod = await loadBank(path.join(ROOT, 'data'));
  const byId = new Map(prod.questions.map((q) => [q.id, q]));
  const model = loadModel();
  const providers = defaultProviders(ROOT, { enrich: true });
  const snap = readSnapshot(path.join(ROOT, 'rarity/snapshot/bank-signals.json'));

  // recognition index of every existing answer (the same frozen inputs as the runtime dataset)
  const refs = new Map(); // qid -> [{ index, text, tier, rec }]
  for (const { item, signals } of snap.items) {
    const r = assessWithSignals(item, signals, model);
    const rec = r.recognition?.target?.index;
    if (rec == null || r.confidence.level === 'insufficient') continue;
    if (!refs.has(item.questionId)) refs.set(item.questionId, []);
    refs.get(item.questionId).push({ index: item.index, text: item.text, tier: tierFor(item.pop).id, rec });
  }

  // Wikidata identity of existing answers (whole-bank linker; confident links only)
  const linksFile = path.join(ROOT, 'rarity/enriched/links.json');
  const linkOf = new Map(); // `${qid}#${index}` -> 'wd:Q…'
  if (existsSync(linksFile)) for (const [qid, rows] of Object.entries((await readJson(linksFile)).questions)) {
    for (const r of rows) if (r.qid && ['linked', 'prominent'].includes(r.status)) linkOf.set(`${qid}#${r.index}`, `wd:${r.qid}`);
  }
  // the categories in which each linked entity is already an answer: someone the bank already
  // knows as a sultan or a singer is not an obvious "poet" / "Yeşilçam actor" answer
  const categoriesOf = new Map();
  for (const q of prod.questions) q.answers.forEach((_, i) => {
    const e = linkOf.get(`${q.id}#${i}`);
    if (e) categoriesOf.set(e, new Set([...(categoriesOf.get(e) ?? []), q.category]));
  });
  // every input the production game already knows as a specific thing: gazetteer entries and
  // existing answers (with their identity where linked)
  const knownInputs = [
    ...prod.gazetteer.flatMap((g) => [g.text, ...(g.aliases || [])].map((input) => ({ input, from: 'gazetteer', entity: null, owner: null }))),
    ...prod.questions.flatMap((q) => q.answers.flatMap((a, i) => [a.text, ...(a.aliases || [])].map((input) => ({ input, from: 'answer', entity: linkOf.get(`${q.id}#${i}`) ?? null, owner: q.id })))),
  ];

  // ------------------------------------------------ candidates from the pipeline
  const stageDir = path.join(ROOT, 'pipeline/out/staging');
  const pending = [], additions = new Map(), discovered = {};
  for (const f of (await readdir(stageDir)).filter((x) => x.endsWith('.json')).sort()) {
    const s = await readJson(path.join(stageDir, f));
    const q = byId.get(s.bankQuestionId);
    if (!q) continue; // a pipeline question that is not in the bank (demo questions)
    const excl = s.excluded ?? {};
    discovered[q.id] = { validated: s.additions.length, uncertain: excl.uncertain ?? 0, rejected: (excl.rejected ?? 0) + (excl.editorRejected ?? 0), deferred: excl.deferred ?? 0 };
    // pipeline-uncertain candidates stay pending as they are (from the review export)
    const rv = path.join(ROOT, 'pipeline/out/review', `${s.questionId}.json`);
    if (existsSync(rv)) for (const r of await readJson(rv)) if (r.status === 'uncertain') pending.push({ questionId: q.id, text: r.display, entityId: r.entityId, reason: 'pipeline-uncertain', detail: r.issues });
    // people only: a film and the novel it adapts are different works with the same name
    const qcfg = path.join(ROOT, 'pipeline/questions', `${s.questionId}.json`);
    const aboutPeople = existsSync(qcfg) && ['person', 'musical-artist'].includes((await readJson(qcfg)).profile);
    if (q.setType === 'closed') { for (const a of s.additions) pending.push({ questionId: q.id, text: a.text, entityId: a.meta.entityId, reason: 'closed-question' }); continue; }

    for (const a of s.additions) {
      const item = { origin: 'pipeline', category: q.category, questionId: q.id, text: a.text, pop: null, entityId: a.meta.entityId,
        qid: a.meta.entityId?.startsWith('wd:') ? a.meta.entityId.slice(3) : null, visibility: a.meta.visibility ?? null,
        validity: { status: a.meta.status, source: 'pipeline' } };
      const r = assess(item, providers, model);
      const base = { questionId: q.id, text: a.text, entityId: a.meta.entityId };
      const rec = r.recognition?.target?.index;
      const elsewhere = !aboutPeople ? [] : [...(categoriesOf.get(a.meta.entityId) ?? [])].filter((c) => c !== q.category);
      if (elsewhere.length) { pending.push({ ...base, reason: 'known-for-other-category', detail: `already an answer in: ${elsewhere.join(', ')}` }); continue; }
      if (r.estimate.tier == null || rec == null) { pending.push({ ...base, reason: 'insufficient-evidence', detail: `confidence ${r.confidence.level}` }); continue; }
      const pool = refs.get(q.id) ?? [];
      if (pool.length < MIN_REFS) { pending.push({ ...base, reason: 'too-few-reference-answers', detail: `${pool.length} < ${MIN_REFS}` }); continue; }
      const near = pool.map((p) => ({ ...p, d: Math.abs(p.rec - rec) })).sort((x, y) => x.d - y.d || x.index - y.index).slice(0, K);
      const tiers = near.map((n) => n.tier).sort((x, y) => x - y);
      const tier = tiers[Math.floor((tiers.length - 1) / 2)]; // lower median: the commoner side on a tie
      const recs = pool.map((p) => p.rec);
      const range = rec > Math.max(...recs) ? 'above-references' : rec < Math.min(...recs) ? 'below-references' : 'within-references';
      if (!additions.has(q.id)) additions.set(q.id, []);
      additions.get(q.id).push({
        answer: { text: a.text, aliases: a.aliases ?? [], pop: null, estimate: { tier, basis: 'recognition-neighbours' } },
        meta: { entityId: a.meta.entityId, status: a.meta.status, confidence: a.meta.confidence, evidence: a.meta.evidence.map((e) => e.source),
          visibility: a.meta.visibility, rarity: { tier, recognitionIndex: rec, modelConfidence: r.confidence.level, rawModelTier: r.estimate.tier, range,
            neighbours: near.map((n) => [n.text, n.tier, Math.round(n.rec * 10) / 10]) } },
      });
    }
  }

  // ------------------------------------------------ alias proposals for existing answers
  const aliasAdds = new Map(); // qid -> [{ index, text, from }]
  const memDir = path.join(ROOT, 'pipeline/content/memberships');
  for (const q of prod.questions) {
    const file = path.join(memDir, `${q.id}.jsonl`);
    if (q.setType === 'closed' || !existsSync(file)) continue;
    const lines = (await readFile(file, 'utf8')).split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
    const spellings = new Set(q.answers.flatMap((a) => [a.text, ...(a.aliases || [])]).map((s) => compact(fold(normalize(s)))));
    for (const rec of lines) {
      if (rec.origin !== 'existing' || !rec.bank || !rec.entityId?.startsWith('wd:')) continue;
      if (rec.validity?.status !== 'validated' || (rec.link?.alternatives?.length ?? 0) > 0) continue; // only unambiguous, source-backed links
      const a = q.answers[rec.bank.index];
      if (!a || a.text !== rec.bank.text) continue;
      for (const c of aliasCandidates(rec, spellings)) {
        if (!aliasAdds.has(q.id)) aliasAdds.set(q.id, []);
        aliasAdds.get(q.id).push({ index: rec.bank.index, text: c.text, from: c.from, entityId: rec.entityId });
        spellings.add(compact(fold(normalize(c.text))));
      }
    }
  }

  // ------------------------------------------------ assemble + matcher QC, repeated until clean
  const prodMatcher = createMatcher({ questions: prod.questions, gazetteer: prod.gazetteer });
  const baseline = new Map(); // qid -> probes with production results
  for (const q of prod.questions) baseline.set(q.id, probesOf(q, q.answers.length).map((p) => ({ ...p, before: prodMatcher.check(q, p.input) })));

  const assemble = () => prod.questions.map((q) => {
    const extra = additions.get(q.id) ?? [];
    const al = aliasAdds.get(q.id) ?? [];
    if (!extra.length && !al.length) return q;
    const answers = q.answers.map((a, i) => {
      const add = al.filter((x) => x.index === i).map((x) => x.text);
      return add.length ? { ...a, aliases: [...(a.aliases || []), ...add] } : a;
    });
    return { ...q, answers: [...answers, ...extra.map((x) => x.answer)] };
  });

  const rounds = [];
  let questions, matcher;
  for (let round = 1; round <= 6; round++) {
    questions = assemble();
    matcher = createMatcher({ questions, gazetteer: prod.gazetteer });
    const removeAnswer = new Map(), removeAlias = new Set();
    const qMap = new Map(questions.map((q) => [q.id, q]));
    // 1. new answers must reach themselves (no duplicate identity with an existing spelling)
    for (const q of questions) {
      const n0 = byId.get(q.id).answers.length;
      for (let i = n0; i < q.answers.length; i++) {
        for (const s of [q.answers[i].text, ...(q.answers[i].aliases || [])]) {
          const r = matcher.check(q, s);
          if (!(r.status === 'ok' && r.answerIndex === i)) removeAnswer.set(`${q.id}\u0000${q.answers[i].text}`, { reason: r.status === 'ok' && r.answerIndex < n0 ? 'duplicate-of-existing' : 'self-match-failed', detail: `${s} -> ${r.status}${r.matched ? ' ' + r.matched : ''}` });
        }
      }
    }
    // 2. every existing spelling and typo keeps its production result in every question
    let regressions = 0;
    const regressionSamples = [];
    for (const q of questions) {
      const n0 = byId.get(q.id).answers.length;
      const idx = matcher.indexOf(q);
      for (const p of baseline.get(q.id)) {
        const after = matcher.check(q, p.input);
        if (!regressed(p.before, after)) continue;
        regressions++;
        if (regressionSamples.length < 40) regressionSamples.push({ questionId: q.id, input: p.input, kind: p.kind, before: p.before.matched, after: after.status + (after.matched ? ' ' + after.matched : '') });
        // culprits: new answers / added aliases close to the probe or to the answer it belongs to
        const pk = compact(fold(normalize(p.input)));
        const ownKeys = idx.fuzzyKeys.filter((f) => f.answer === p.answer).map((f) => f.key);
        for (const fk of idx.fuzzyKeys) {
          const close = editDistance(pk, fk.key, 3) <= 3 || ownKeys.some((k) => editDistance(k, fk.key, 2) <= 2);
          if (!close) continue;
          if (fk.answer >= n0) removeAnswer.set(`${q.id}\u0000${q.answers[fk.answer].text}`, { reason: 'matcher-conflict', detail: `${p.kind} “${p.input}” (${p.before.matched}) -> ${after.status}` });
        }
        for (const x of aliasAdds.get(q.id) ?? []) {
          const xk = compact(fold(normalize(x.text)));
          if (editDistance(pk, xk, 3) <= 3 || ownKeys.some((k) => editDistance(k, xk, 2) <= 2)) removeAlias.add(`${q.id}\u0000${x.index}\u0000${x.text}`);
        }
        // a new answer of ANOTHER question equal to (or near) this probe: the cross-question known list
        if (after.status === 'known-elsewhere' || after.status === 'ambiguous') {
          for (const [oid, list] of additions) {
            if (oid === q.id && after.status !== 'known-elsewhere') continue;
            for (const x of list) {
              const xk = compact(fold(normalize(x.answer.text)));
              if (editDistance(pk, xk, 2) <= 2) removeAnswer.set(`${oid}\u0000${x.answer.text}`, { reason: 'matcher-conflict', detail: `${q.id}: ${p.kind} “${p.input}” (${p.before.matched}) -> ${after.status}` });
            }
          }
        }
      }
    }
    // 3. an input the game knows as something else (a gazetteer place, another question's answer)
    //    may become a correct answer only if it is the same Wikidata entity
    const dropNewAlias = [];
    let collisions = 0, sameEntity = 0;
    for (const q of questions) {
      const n0 = byId.get(q.id).answers.length, list = additions.get(q.id) ?? [], al = aliasAdds.get(q.id) ?? [];
      if (!list.length && !al.length) continue;
      const pq = byId.get(q.id);
      for (const k of knownInputs) {
        if (k.owner === q.id) continue;
        const after = matcher.check(q, k.input);
        if (after.status !== 'ok') continue;
        const before = prodMatcher.check(pq, k.input);
        if (before.status === 'ok' && before.answerIndex === after.answerIndex) continue;
        const ent = after.answerIndex >= n0 ? list[after.answerIndex - n0]?.meta.entityId : linkOf.get(`${q.id}#${after.answerIndex}`);
        if (k.entity && ent && k.entity === ent) { sameEntity++; continue; }
        collisions++;
        // which spelling of the answer took the input?
        const target = q.answers[after.answerIndex];
        const took = [target.text, ...(target.aliases || [])].find((sp) => {
          const solo = { ...q, answers: [{ text: sp, aliases: [] }] };
          return createMatcher({ questions: [solo] }).check(solo, k.input).status === 'ok';
        });
        const detail = `“${k.input}” (${k.from}${k.owner ? ' ' + k.owner : ''}) -> ${target.text}`;
        if (after.answerIndex < n0) {
          if (al.some((x) => x.index === after.answerIndex && x.text === took)) removeAlias.add(`${q.id}\u0000${after.answerIndex}\u0000${took}`);
        } else if (took && took !== target.text) dropNewAlias.push({ qid: q.id, text: target.text, alias: took, detail });
        else removeAnswer.set(`${q.id}\u0000${target.text}`, { reason: 'known-entity-collision', detail });
      }
    }
    for (const d of dropNewAlias) {
      const x = (additions.get(d.qid) ?? []).find((y) => y.answer.text === d.text);
      if (!x || !x.answer.aliases.includes(d.alias)) continue;
      x.answer.aliases = x.answer.aliases.filter((a) => a !== d.alias);
      pending.push({ questionId: d.qid, text: d.alias, reason: 'alias-known-entity-collision', detail: `alias of new answer ${d.text}: ${d.detail}` });
    }
    rounds.push({ round, regressions, collisions, sameEntity, droppedNewAliases: dropNewAlias.length, removedAnswers: removeAnswer.size, removedAliases: removeAlias.size, samples: regressionSamples.slice(0, 15) });
    console.log(`round ${round}: ${regressions} regressions, ${collisions} known-entity collisions (${sameEntity} same entity); remove ${removeAnswer.size} answers, ${removeAlias.size} aliases, ${dropNewAlias.length} new-answer aliases`);
    if (!removeAnswer.size && !removeAlias.size && !dropNewAlias.length) {
      if (regressions || collisions) throw new Error(`${regressions} regressions / ${collisions} collisions without an identifiable culprit`);
      break;
    }
    for (const [key, why] of removeAnswer) {
      const [qid, text] = key.split('\u0000');
      const list = additions.get(qid) ?? [];
      const i = list.findIndex((x) => x.answer.text === text);
      if (i >= 0) { pending.push({ questionId: qid, text, entityId: list[i].meta.entityId, ...why }); list.splice(i, 1); }
    }
    for (const key of removeAlias) {
      const [qid, index, text] = key.split('\u0000');
      aliasAdds.set(qid, (aliasAdds.get(qid) ?? []).filter((x) => !(String(x.index) === index && x.text === text)));
      pending.push({ questionId: qid, text, reason: 'alias-matcher-conflict', detail: `alias for answer #${index}` });
    }
    if (round === 6) throw new Error('matcher QC did not converge');
  }

  // ------------------------------------------------ invariants: existing answers untouched
  const preserved = { answers: 0, changed: [] };
  for (const q of questions) {
    const p = byId.get(q.id);
    p.answers.forEach((a, i) => {
      const b = q.answers[i];
      preserved.answers++;
      if (b.text !== a.text || b.pop !== a.pop || JSON.stringify((b.aliases || []).slice(0, (a.aliases || []).length)) !== JSON.stringify(a.aliases || [])) preserved.changed.push(`${q.id}#${i}`);
    });
    if (p.setType === 'closed' && q.answers.length !== p.answers.length) preserved.changed.push(`${q.id}: closed list changed`);
  }
  if (preserved.changed.length) throw new Error(`existing answers changed: ${preserved.changed.slice(0, 5).join(', ')}`);

  // false-acceptance probe: other questions' answers and the gazetteer, tried against every
  // expanded question; a new acceptance must be an exact/folded hit on a new answer (same name)
  const newAccept = { exactOnNew: 0, fuzzyOnNew: 0, onExisting: 0, samples: [] };
  const others = [...prod.gazetteer.flatMap((g) => [g.text]), ...prod.questions.flatMap((q) => q.answers.map((a) => a.text))];
  for (const q of questions) {
    if (!(additions.get(q.id)?.length) && !(aliasAdds.get(q.id)?.length)) continue;
    const pq = byId.get(q.id), n0 = pq.answers.length;
    for (const input of others) {
      const before = prodMatcher.check(pq, input), after = matcher.check(q, input);
      if (same(before, after) || after.status !== 'ok') continue;
      if (after.answerIndex >= n0) after.via === 'fuzzy' ? newAccept.fuzzyOnNew++ : newAccept.exactOnNew++;
      else newAccept.onExisting++;
      if (newAccept.samples.length < 30) newAccept.samples.push({ questionId: q.id, input, before: before.status, after: `${after.via} ${after.matched}` });
    }
  }

  // ------------------------------------------------ write
  const staged = { manifest: { ...prod.manifest, version: `${prod.manifest.version}-staging`, staging: true,
    note: prod.manifest.note + ' Staging: yeni cevaplar yüzde taşımaz, kanıta dayalı kademe tahmini taşır.' }, questions, gazetteer: prod.gazetteer };
  const check = checkBank(staged);
  await rm(path.join(OUT, 'bank'), { recursive: true, force: true });
  await mkdir(path.join(OUT, 'bank/questions'), { recursive: true });
  await mkdir(path.join(OUT, 'meta'), { recursive: true });
  for (const c of prod.manifest.categories) {
    const qs = questions.filter((q) => q.category === c.id).map(({ category, ...q }) => q);
    await writeFile(path.join(OUT, 'bank/questions', c.file), JSON.stringify({ category: c.id, questions: qs }, null, 1) + '\n');
  }
  await writeFile(path.join(OUT, 'bank/manifest.json'), JSON.stringify(staged.manifest, null, 1) + '\n');
  await writeFile(path.join(OUT, 'bank/gazetteer.json'), await readFile(path.join(ROOT, 'data/gazetteer.json')));

  const tierDist = (qs, sel) => { const d = Object.fromEntries(TIERS.map((t) => [t.id, 0])); for (const q of qs) for (const a of sel(q)) d[a.pop != null ? tierFor(a.pop).id : a.estimate.tier]++; return d; };
  const perQuestion = {};
  for (const q of questions) {
    const n0 = byId.get(q.id).answers.length, added = q.answers.length - n0;
    if (!added && !discovered[q.id] && !(aliasAdds.get(q.id)?.length)) continue;
    perQuestion[q.id] = { category: q.category, before: n0, after: q.answers.length, added, aliasesAdded: aliasAdds.get(q.id)?.length ?? 0,
      tiers: tierDist([q], (x) => x.answers.slice(n0)), discovered: discovered[q.id] ?? null,
      pending: pending.filter((p) => p.questionId === q.id).length };
  }
  const reasons = {};
  for (const p of pending) reasons[p.reason] = (reasons[p.reason] ?? 0) + 1;
  const sum = (k) => Object.values(discovered).reduce((s, d) => s + d[k], 0);
  const summary = {
    format: 'nadir-staging-summary/1', builtFrom: { production: prod.manifest.version, k: K, minRefs: MIN_REFS, modelVersion: model.modelVersion },
    answers: { before: prod.questions.reduce((s, q) => s + q.answers.length, 0), after: questions.reduce((s, q) => s + q.answers.length, 0) },
    candidates: { validatedByPipeline: sum('validated'), uncertainInPipeline: sum('uncertain'), rejectedByPipeline: sum('rejected'),
      added: [...additions.values()].reduce((s, l) => s + l.length, 0), pending: pending.length, pendingByReason: reasons },
    aliases: { addedToExisting: [...aliasAdds.values()].reduce((s, l) => s + l.length, 0), conflicts: reasons['alias-matcher-conflict'] ?? 0 },
    tiers: { existing: tierDist(prod.questions, (q) => q.answers), added: tierDist(questions, (q) => q.answers.slice(byId.get(q.id).answers.length)),
      addedRange: [...additions.values()].flat().reduce((m, x) => ((m[x.meta.rarity.range] = (m[x.meta.rarity.range] ?? 0) + 1), m), {}) },
    preserved, matcherQC: { rounds, probes: [...baseline.values()].reduce((s, l) => s + l.length, 0), newAcceptances: newAccept },
    bankCheck: { errors: check.errors, warnings: check.warnings.length },
    perQuestion,
  };
  await writeFile(path.join(OUT, 'meta/summary.json'), JSON.stringify(summary, null, 1) + '\n');
  // one record per line: compact, and a rebuild reads as a per-answer diff
  const lines = (obj) => '{\n' + Object.entries(obj).map(([k, l]) => ` ${JSON.stringify(k)}: [\n` + l.map((x) => '  ' + JSON.stringify(x)).join(',\n') + '\n ]').join(',\n') + '\n}\n';
  await writeFile(path.join(OUT, 'meta/additions.json'), lines(Object.fromEntries([...additions].map(([k, l]) => [k, l.map((x) => ({ text: x.answer.text, aliases: x.answer.aliases, tier: x.answer.estimate.tier, ...x.meta }))]))));
  await writeFile(path.join(OUT, 'meta/aliases.json'), JSON.stringify(Object.fromEntries([...aliasAdds].filter(([, l]) => l.length)), null, 1) + '\n');
  await writeFile(path.join(OUT, 'meta/pending.json'), '[\n' + pending.map((x) => ' ' + JSON.stringify(x)).join(',\n') + '\n]\n');
  console.log(`staging bank: ${summary.answers.before} -> ${summary.answers.after} answers; ${summary.candidates.added} added, ${pending.length} pending; ${summary.aliases.addedToExisting} aliases; bank check ${check.errors.length} errors`);
  if (check.errors.length) { console.log(check.errors.slice(0, 10).join('\n')); process.exitCode = 1; }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
