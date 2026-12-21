// Task 6B: run the frozen everyday evaluation set (pipeline/everyday/eval.json) against a bank.
//
// The inputs were written before the answer lists and are never edited to fit them. Expected:
//   obvious / uncommon / creative  -> accepted (status 'ok')
//   invalid                        -> rejected (anything but 'ok')
//   ambiguous                      -> not resolved to one answer (hint, miss, known-elsewhere ...)
// The game's own matcher is used with the bank's own matcher settings, so a result here is what a
// player would see. Failures are kept and reported, never dropped.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createMatcher, matcherConfig } from '../src/core/match.js';

export const EVAL_KINDS = ['obvious', 'uncommon', 'creative', 'invalid', 'ambiguous'];
const shouldAccept = (kind) => kind === 'obvious' || kind === 'uncommon' || kind === 'creative';

export function loadEval(file) {
  const text = readFileSync(file, 'utf8');
  return { sha256: createHash('sha256').update(text).digest('hex'), ...JSON.parse(text) };
}

/**
 * @param bank {{manifest, questions, gazetteer}} with questions carrying `category`
 * @param rulings owner rulings on frozen inputs (`editorial-decisions.json` → evalRulings). The
 *   frozen expectation is still what `pass` counts; a ruling is shown beside the result and
 *   counted in `passWithRulings`, so the original history stays readable.
 */
export function runEval(bank, ev, rulings = []) {
  const ruled = new Map(rulings.map((r) => [`${r.questionId}|${r.kind}|${r.input}`, r]));
  let ruledPass = 0;
  const matcher = createMatcher({ questions: bank.questions, gazetteer: bank.gazetteer ?? [], config: matcherConfig(bank.manifest) });
  const byId = new Map(bank.questions.map((q) => [q.id, q]));
  const byKind = Object.fromEntries(EVAL_KINDS.map((k) => [k, { n: 0, pass: 0 }]));
  const failures = [], results = [];
  const tierOf = (q, r) => (r.status === 'ok' ? q.answers[r.answerIndex].estimate?.tier ?? null : null);
  for (const [qid, sets] of Object.entries(ev.questions)) {
    const q = byId.get(qid);
    for (const kind of EVAL_KINDS) {
      for (const input of sets[kind] ?? []) {
        byKind[kind].n++;
        if (!q) { failures.push({ questionId: qid, kind, input, got: 'question-missing' }); continue; }
        const r = matcher.check(q, input);
        const ok = shouldAccept(kind) ? r.status === 'ok' : r.status !== 'ok';
        const got = r.status === 'ok' ? `ok ${r.via} → ${r.matched}` : r.status + (r.entity ? ` (${r.entity})` : '');
        const ruling = ruled.get(`${qid}|${kind}|${input}`);
        // a ruling of "valid" on an invalid-set input expects acceptance instead
        const okRuled = ruling ? (ruling.ruling === 'valid' ? r.status === 'ok' : r.status !== 'ok') : ok;
        if (!ok && okRuled) ruledPass++;
        results.push({ questionId: qid, kind, input, pass: ok, got, tier: tierOf(q, r), ruling: ruling ? { ruling: ruling.ruling, by: ruling.by, date: ruling.date, passes: okRuled } : undefined });
        if (ok) byKind[kind].pass++;
        else failures.push({ questionId: qid, kind, input, got, ruling: ruling ? `${ruling.ruling} (${ruling.by}, ${ruling.date})` : undefined });
      }
    }
  }
  const total = Object.values(byKind).reduce((s, k) => s + k.n, 0), pass = Object.values(byKind).reduce((s, k) => s + k.pass, 0);
  return { evalSha256: ev.sha256, total, pass, rate: Math.round((1000 * pass) / total) / 1000, rulings: ruled.size, passWithRulings: pass + ruledPass, byKind, failures, results };
}
