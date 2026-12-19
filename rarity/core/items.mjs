// Loads the answers to assess, read-only:
//   bank      data/questions/*.json (editorial `pop` kept as is), linked to Wikidata through
//             the pilot's recognition probe where that question was probed
//   pipeline  pipeline/out/staging/*.json additions (validated candidates, pop null, unpublished)

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));

const LINKED = new Set(['linked', 'prominent', 'ambiguous', 'untyped']);

// enrich: use rarity/enriched/links.json (whole-bank linker) when present; otherwise, and for
// the "before" comparison, only the pilot probe's links for its 15 questions.
export function loadBankItems(root, { enrich = true } = {}) {
  const manifest = readJson(path.join(root, 'data/manifest.json'));
  const feat = path.join(root, 'pilot/out/recognition-features.json');
  const probe = existsSync(feat) ? readJson(feat).questions : {};
  const lf = path.join(root, 'rarity/enriched/links.json');
  const links = enrich && existsSync(lf) ? readJson(lf).questions : null;
  const items = [];
  for (const cat of manifest.categories) {
    const file = readJson(path.join(root, 'data/questions', cat.file));
    for (const q of file.questions) {
      const probed = probe[q.id];
      q.answers.forEach((a, index) => {
        const link = probed?.answers.find((x) => x.index === index && x.text === a.text);
        const el = links?.[q.id]?.find((x) => x.index === index && x.text === a.text);
        const useEnriched = !!links;
        const qid = useEnriched ? (el && LINKED.has(el.status) ? el.qid : null) : link?.qid ?? null;
        items.push({
          origin: 'bank', category: cat.id, questionId: q.id, index, text: a.text, pop: a.pop,
          qid,
          ambiguous: useEnriched ? ['ambiguous', 'untyped'].includes(el?.status) : (link?.matches ?? 0) > 1,
          link: useEnriched ? { source: 'enriched', status: el?.status ?? 'missing', reasons: el?.reasons ?? [], pilotQid: link ? link.qid ?? null : undefined }
            : { source: link ? 'pilot' : 'none', status: link?.qid ? ((link.matches ?? 0) > 1 ? 'ambiguous' : 'linked') : 'unlinked' },
          probeMismatch: link && link.pop !== a.pop ? { probePop: link.pop } : null,
          validity: { status: 'bank', source: 'editorial' },
        });
      });
    }
  }
  return items;
}

export function loadPipelineItems(root) {
  const dir = path.join(root, 'pipeline/out/staging');
  if (!existsSync(dir)) return [];
  const items = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const s = readJson(path.join(dir, f));
    for (const a of s.additions) {
      items.push({
        origin: 'pipeline', category: s.category, questionId: s.questionId, bankQuestionId: s.bankQuestionId ?? null,
        text: a.text, pop: null, entityId: a.meta.entityId,
        qid: a.meta.entityId?.startsWith('wd:') ? a.meta.entityId.slice(3) : null,
        visibility: a.meta.visibility ?? null,
        validity: { status: a.meta.status, verification: a.meta.verification, source: 'pipeline', published: false },
      });
    }
  }
  return items;
}
