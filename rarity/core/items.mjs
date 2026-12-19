// Loads the answers to assess, read-only:
//   bank      data/questions/*.json (editorial `pop` kept as is), linked to Wikidata through
//             the pilot's recognition probe where that question was probed
//   pipeline  pipeline/out/staging/*.json additions (validated candidates, pop null, unpublished)

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));

export function loadBankItems(root) {
  const manifest = readJson(path.join(root, 'data/manifest.json'));
  const feat = path.join(root, 'pilot/out/recognition-features.json');
  const probe = existsSync(feat) ? readJson(feat).questions : {};
  const items = [];
  for (const cat of manifest.categories) {
    const file = readJson(path.join(root, 'data/questions', cat.file));
    for (const q of file.questions) {
      const probed = probe[q.id];
      q.answers.forEach((a, index) => {
        const link = probed?.answers.find((x) => x.index === index && x.text === a.text);
        items.push({
          origin: 'bank', category: cat.id, questionId: q.id, index, text: a.text, pop: a.pop,
          qid: link?.qid ?? null, ambiguous: (link?.matches ?? 0) > 1,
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
