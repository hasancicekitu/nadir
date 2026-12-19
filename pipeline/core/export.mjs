// Staging export: validated candidates in the game's own question shape, kept apart
// from the bank. Nothing here is published:
//   - existing answers are copied unchanged (anchored values: same pop, same tier)
//   - additions carry pop: null (rarity is assigned later, never here)
//   - every spelling goes through the game's real matcher (dry run, in memory)

import { dryRun } from '../../pilot/tools/lib/collisions.mjs';
import { tierFor } from '../../src/core/scoring.js';

export const STAGING_FORMAT = 'nadir-staging/1';

/** Which candidates go to staging: auto-validated or editor-approved, never editor-rejected or deferred. */
export function exportable(r) {
  if (r.origin === 'existing' || !r.display) return false;
  if (r.reviewState === 'rejected' || r.reviewState === 'deferred') return false;
  if (r.reviewState === 'approved') return true;
  if (r.flags.some((f) => f.level === 'review')) return false;
  return r.validity.status === 'validated';
}

const BANK_FIELDS = ['id', 'prompt', 'setType', 'pattern', 'popSource', 'suffixes', 'ignoreWords', 'ordinals', 'hints', 'info'];

export function buildStaging({ question, membership, bank, today }) {
  const bankQ = question.bankQuestionId ? bank.questions.find((q) => q.id === question.bankQuestionId) : null;
  const base = {};
  if (bankQ) {
    for (const k of BANK_FIELDS) if (k in bankQ) base[k] = structuredClone(bankQ[k]);
  } else {
    Object.assign(base, { id: question.id, prompt: question.prompt, setType: question.setType, pattern: question.pattern || null, popSource: 'estimate' });
    for (const k of ['suffixes', 'ignoreWords', 'ordinals']) if (question[k]) base[k] = question[k];
  }
  base.answers = bankQ ? structuredClone(bankQ.answers) : [];

  const candidates = membership.candidates;
  const additions = candidates.filter(exportable)
    .sort((a, b) => a.display.localeCompare(b.display, 'tr'))
    .map((r) => ({
      text: r.display,
      aliases: r.aliases.map((a) => a.text),
      pop: null,
      meta: {
        entityId: r.entityId,
        status: r.validity.status,
        confidence: r.validity.confidence,
        editorApproved: r.reviewState === 'approved',
        decision: r.decision?.id || null,
        evidence: r.evidence.filter((e) => !e.key.startsWith('support:')).map((e) => ({ source: e.key, role: e.role || 'verify', retrievedAt: e.retrievedAt })),
        verification: r.verification?.status || null,
        visibility: r.visibility,
        firstSeen: r.firstSeen, lastSeen: r.lastSeen,
      },
    }));

  const answersForCheck = [...base.answers.map((a) => ({ text: a.text, aliases: a.aliases || [] })), ...additions.map((a) => ({ text: a.text, aliases: a.aliases }))];
  const checkBank = bankQ ? bank : { ...bank, questions: [...bank.questions, { ...base, category: question.category }] };
  const dr = dryRun(checkBank, base.id, answersForCheck);

  const unchanged = !bankQ || JSON.stringify(base.answers) === JSON.stringify(bankQ.answers);
  const tiersUnchanged = !bankQ || base.answers.every((a, i) => tierFor(a.pop).id === tierFor(bankQ.answers[i].pop).id);
  const noPop = additions.every((a) => a.pop === null);
  const excluded = { uncertain: 0, rejected: 0, editorRejected: 0, deferred: 0, needsReview: 0 };
  for (const r of candidates) {
    if (r.origin === 'existing' || exportable(r)) continue;
    if (r.reviewState === 'rejected') excluded.editorRejected++;
    else if (r.reviewState === 'deferred') excluded.deferred++;
    else if (r.validity.status === 'rejected') excluded.rejected++;
    else if (r.validity.status === 'uncertain') excluded.uncertain++;
    else excluded.needsReview++;
  }
  const ok = unchanged && tiersUnchanged && noPop && !dr.duplicates.length && !dr.selfFails.length;
  return {
    format: STAGING_FORMAT,
    generatedAt: today,
    questionId: question.id,
    bankQuestionId: question.bankQuestionId || null,
    category: question.category,
    origin: question.origin,
    published: false,
    note: 'Staging only. Additions have no rarity (pop: null) and are not in the game. Moving them into data/ needs editor approval and a rarity assignment.',
    question: base,
    additions,
    excluded,
    checks: {
      ok,
      anchored: { existingAnswers: base.answers.length, unchanged, tiersUnchanged, additionsWithoutPop: noPop },
      matcher: {
        answers: dr.answers, spellings: dr.spellings, duplicates: dr.duplicates, selfFails: dr.selfFails,
        nearPairs: dr.nearPairs, fuzzyDisabledAnswers: dr.fuzzyDisabledAnswers, otherKnown: dr.otherKnown.length,
      },
    },
  };
}
