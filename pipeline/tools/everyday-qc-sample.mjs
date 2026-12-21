// Task 6B final QC: a reproducible, stratified sample of the creative and remote relations.
//
//   node pipeline/tools/everyday-qc-sample.mjs [--seed=6b-qc-1] [--decisions=staging/meta/everyday-decisions.json] [--out=...]
//
// Population: every question-concept relation with level creative or remote and editorial
// (not low) confidence, whether it is still included or was later excluded by a QC rule or an
// editorial decision (both keep the relation's level and tier in the decision log), so the
// population does not change when the sample's own verdicts are applied.
// Draw: an FNV-1a hash of `seed|questionId|conceptId` orders each stratum; the lowest hashes are
// taken. The draw does not depend on file order or on the size of other strata.
// Strata favour the riskiest relations: Hadal answers first, physical-property questions next.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const seed = args.seed ?? '6b-qc-1';
const decisionsFile = args.decisions ?? 'staging/meta/everyday-decisions.json';
const out = args.out ?? 'pipeline/everyday/qc/sample-draw.json';

export const STRATA = [
  { id: 'hadal-nesne', note: 'Hadal, fiziksel özellik soruları (hepsi)', take: Infinity, test: (r) => r.tier === 6 && r.questionId.startsWith('nesne-') },
  { id: 'hadal-diger', note: 'Hadal, diğer kategoriler', take: 30, test: (r) => r.tier === 6 && !r.questionId.startsWith('nesne-') },
  { id: 'abis-nesne', note: 'Abis, fiziksel özellik soruları', take: 25, test: (r) => r.tier === 5 && r.questionId.startsWith('nesne-') },
  { id: 'abis-ev', note: 'Abis, ev', take: 15, test: (r) => r.tier === 5 && r.questionId.startsWith('ev-') },
  { id: 'abis-mekan', note: 'Abis, mekan', take: 15, test: (r) => r.tier === 5 && r.questionId.startsWith('mekan-') },
  { id: 'abis-sosyal', note: 'Abis, sosyal', take: 15, test: (r) => r.tier === 5 && r.questionId.startsWith('sosyal-') },
];

const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };

export function population(decisions) {
  // the staged log is keyed by question id; the in-memory build list carries questionId itself
  const rows = Array.isArray(decisions) ? decisions : Object.entries(decisions).flatMap(([questionId, v]) => v.map((r) => ({ questionId, ...r })));
  return rows.filter((r) => (r.level === 'creative' || r.level === 'remote') && r.confidence === 'editorial'
    && (r.decision === 'include' || (r.decision === 'exclude' && (r.rule || r.editorial))));
}

export function draw(pop, s = seed) {
  const taken = new Set(), items = [];
  for (const st of STRATA) {
    const cand = pop.filter((r) => st.test(r) && !taken.has(r.questionId + '|' + r.conceptId))
      .map((r) => [fnv(`${s}|${r.questionId}|${r.conceptId}`), r]).sort((a, b) => a[0] - b[0] || (a[1].conceptId < b[1].conceptId ? -1 : 1));
    for (const [, r] of cand.slice(0, st.take)) {
      taken.add(r.questionId + '|' + r.conceptId);
      items.push({ stratum: st.id, questionId: r.questionId, conceptId: r.conceptId, text: r.text, level: r.level, tier: r.tier });
    }
  }
  return items;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const raw = readFileSync(decisionsFile, 'utf8');
  const pop = population(JSON.parse(raw));
  const items = draw(pop);
  const byStratum = Object.fromEntries(STRATA.map((st) => [st.id, items.filter((x) => x.stratum === st.id).length]));
  writeFileSync(out, JSON.stringify({
    format: 'nadir-everyday-qc-sample/1', seed, population: pop.length,
    populationSha256: createHash('sha256').update(JSON.stringify(pop.map((r) => [r.questionId, r.conceptId, r.level, r.tier]).sort())).digest('hex'),
    strata: STRATA.map(({ id, note, take }) => ({ id, note, take: Number.isFinite(take) ? take : 'all' })), byStratum, size: items.length, items,
  }, null, 1) + '\n');
  console.log(`population ${pop.length}, sample ${items.length}`, byStratum);
}
