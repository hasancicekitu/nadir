// Link existing bank answers to entities, reusing the pilot linker (exact key, then
// alias, then one-letter difference), over records of the question's own sources.

import { linkExisting } from '../../pilot/tools/lib/link.mjs';
import { isWd, qidOf, wdId } from './ids.mjs';

const view = (e) => ({
  trTitle: e.titles?.trwiki ?? null, trLabel: e.labels?.tr ?? null, aliases: e.aliases?.tr || [],
  enLabel: e.labels?.en ?? null, sitelinks: e.signals?.sitelinks?.value ?? 0,
});

/** @returns [{ answerIndex, text, entityId|null, via, alternatives: entityId[] }] */
export function linkBankAnswers(q, records) {
  const pool = new Map(records.filter((e) => isWd(e.id)).map((e) => [qidOf(e.id), view(e)]));
  return linkExisting(q, pool).map((l) => ({
    answerIndex: l.answerIndex, text: l.text, entityId: l.qid ? wdId(l.qid) : null, via: l.via, alternatives: l.alternatives.map(wdId),
  }));
}
