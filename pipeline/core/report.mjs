// Run reports (Markdown): what each source found, what was validated, what waits for
// a human, duplicates and conflicts, data coverage, and the staging checks.

const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : '—');
const row = (cells) => `| ${cells.join(' | ')} |`;
const top = (map, n = 8) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);

export function questionReport(result, staging) {
  const { question: q, records, counts, sourceStats, stats, dedupe, links } = result;
  const disc = records.filter((r) => r.origin === 'discovered');
  const L = [];
  L.push(`# ${q.id}: ${q.prompt}`, '');
  L.push(`Profile \`${result.profile.id}\` · category ${q.category} · origin ${q.origin === 'tr' ? 'Turkish' : 'international'} · ${q.setType}${q.bankQuestionId ? ` · bank question \`${q.bankQuestionId}\`` : ' · new question (not in the bank)'}`, '');
  L.push('## Sources', '', row(['Source', 'Adapter', 'Role', 'Observations', 'Without Wikidata item']), row(['---', '---', '---', '---', '---']));
  for (const [id, s] of Object.entries(sourceStats)) L.push(row([id, s.adapter, s.role === 'context' ? `context (${s.matched} on candidates)` : s.role || 'verify', s.observations, s.withoutItem]));
  L.push('', `Distinct entities discovered: **${stats.discovered}**, of which ${stats.multiSource} found by more than one source (merged by id).`, '');

  L.push('## Candidates', '', row(['Status', 'Count']), row(['---', '---']));
  if (q.bankQuestionId) L.push(row(['Existing bank answers (unchanged)', counts.existing]));
  L.push(row(['Automatically validated', counts.validated]), row(['Uncertain (review queue)', counts.uncertain]), row(['Automatically rejected', counts.rejected]));
  if (counts.approved || counts.editorRejected || counts.deferred) L.push(row(['Editor decisions: approved / rejected / deferred', `${counts.approved} / ${counts.editorRejected} / ${counts.deferred}`]));
  L.push('');
  const rej = new Map(), rev = new Map();
  for (const r of disc) {
    for (const h of r.validity.hardFails) rej.set(h.key, (rej.get(h.key) || 0) + 1);
    if (r.validity.status === 'uncertain') for (const f of r.validity.review.length ? r.validity.review : [{ key: `low-confidence (${r.validity.confidence})` }]) rev.set(f.key, (rev.get(f.key) || 0) + 1);
  }
  if (rej.size) L.push('Rejection reasons: ' + top(rej).map(([k, n]) => `${k} ${n}`).join(', ') + '.', '');
  if (rev.size) L.push('Why uncertain: ' + top(rev).map(([k, n]) => `${k} ${n}`).join(', ') + '.', '');

  const v = stats.verification;
  if (v && (v.verified || v.pending)) {
    L.push('## Verification', '', `Only verifying evidence can validate (${q.evidence?.requirement || 'see the evidence policy'}).`, '');
    const b = (k) => v.byStatus?.[k] || 0;
    L.push(`- Verified by an independent source: ${v.verified} (validated ${b('verified/validated')}, uncertain for another reason ${b('verified/uncertain')}, rejected by a rule ${b('verified/rejected')})${v.newlyVerified ? `; ${v.newlyVerified} newly verified this run, promoted automatically` : ''}`);
    L.push(`- Pending verification: ${v.pending} (kept as uncertain, in the review queue and re-checked every run: ${b('pending/uncertain')}; rejected by a rule anyway: ${b('pending/rejected')})`);
    const notes = new Map();
    for (const r of disc) if (r.verification?.status === 'pending') for (const f of r.flags) if (f.level === 'note' && !['homonym-elsewhere', 'no-wikidata-item', 'alias-held'].includes(f.key)) notes.set(f.key, (notes.get(f.key) || 0) + 1);
    if (notes.size) L.push(`- What the context sources say about pending candidates: ${top(notes).map(([k, n]) => `${k} ${n}`).join(', ')}`);
    L.push('');
  }
  if (stats.aliasesHeld?.length) {
    const by = new Map();
    for (const h of stats.aliasesHeld) by.set(h.check, (by.get(h.check) || 0) + 1);
    L.push('## Aliases held by quality checks', '', `${stats.aliasesHeld.length} aliases held (kept on the record, not accepted by the matcher; an editor can add them back): ${top(by).map(([k, n]) => `${k} ${n}`).join(', ')}.`, '');
    for (const h of stats.aliasesHeld.slice(0, 12)) L.push(`- ${h.display}: “${h.alias}” (${h.check}; ${h.detail})`);
    L.push('');
  }

  if (links.length) {
    const via = new Map();
    for (const l of links) via.set(l.via, (via.get(l.via) || 0) + 1);
    L.push('## Existing answers linked to entities', '', top(via).map(([k, n]) => `${k} ${n}`).join(', ') + '.', '');
    const issues = records.filter((r) => r.origin === 'existing' && r.flags.some((f) => f.level === 'review'));
    if (issues.length) {
      L.push(`Existing answers for review (never changed automatically): ${issues.length}`, '');
      for (const r of issues.slice(0, 15)) L.push(`- ${r.bank.text} (${r.entityId}): ${r.flags.filter((f) => f.level === 'review').map((f) => f.key).join(', ')}`);
      L.push('');
    }
  }

  L.push('## Duplicates and conflicts', '');
  L.push(`- Found by several sources and merged: ${stats.multiSource}`);
  L.push(`- Merged Wikidata items (redirects): ${stats.redirected.length}${stats.redirected.length ? ` (${stats.redirected.slice(0, 5).map((r) => `${r.from}→${r.to}`).join(', ')})` : ''}`);
  L.push(`- Existing answers sharing one entity: ${dedupe.shared.length}`);
  L.push(`- Same spelling as another candidate: ${dedupe.conflicts.length}${dedupe.conflicts.length ? ` (e.g. ${dedupe.conflicts.slice(0, 5).map((c) => `${c.display} [${c.entityId} vs ${c.with}]`).join('; ')})` : ''}`);
  L.push(`- Aliases dropped because another answer owns them: ${dedupe.droppedAliases.length}${dedupe.droppedAliases.length ? ` (e.g. ${dedupe.droppedAliases.slice(0, 4).map((d) => `“${d.alias}” from ${d.display}, owned by ${d.ownerDisplay}`).join('; ')})` : ''}`);
  L.push(`- Near spellings (one edit; fuzzy matching is disabled between them): ${dedupe.near.length}${dedupe.near.length ? ` (e.g. ${dedupe.near.slice(0, 4).map((p) => `${p.a} ~ ${p.b} [${p.keys.join(' ~ ')}]`).join('; ')})` : ''}`);
  L.push(`- Possible duplicate entities (near spelling and same year; weaker one sent to review): ${dedupe.duplicates.length}${dedupe.duplicates.length ? ` (${dedupe.duplicates.slice(0, 4).map((d) => `${d.a} ~ ${d.b}, same ${d.shared}`).join('; ')})` : ''}`);
  L.push(`- Names also used elsewhere in the game: ${dedupe.homonyms.length}${dedupe.homonyms.length ? ` (e.g. ${dedupe.homonyms.slice(0, 4).map((h) => `${h.display} → ${h.elsewhere[0].questionId}`).join('; ')})` : ''}`);
  L.push(`- Source pages without a Wikidata item (editorial ids): ${stats.noItem.length}${stats.noItem.length ? ` (${stats.noItem.slice(0, 4).map((x) => x.title).join('; ')})` : ''}`);
  L.push('');

  const withDisplay = disc.filter((r) => r.display).length;
  L.push('## Data coverage (discovered candidates)', '', row(['Field', 'Coverage']), row(['---', '---']));
  L.push(row(['Turkish label', pct(disc.filter((r) => r.labels?.tr).length, disc.length)]));
  L.push(row(['Turkish Wikipedia article', pct(disc.filter((r) => r.visibility.trwiki).length, disc.length)]));
  L.push(row(['English Wikipedia article', pct(disc.filter((r) => r.visibility.enwiki).length, disc.length)]));
  L.push(row(['Usable display name', pct(withDisplay, disc.length)]));
  L.push(row(['Visibility signal (sitelinks) known', pct(disc.filter((r) => r.visibility.sitelinks !== null).length, disc.length)]));
  const missingRule = new Map();
  for (const r of disc) for (const x of r.rules) if (x.outcome === 'missing') missingRule.set(x.id, (missingRule.get(x.id) || 0) + 1);
  for (const [k, n] of top(missingRule)) L.push(row([`Rule “${k}”: data missing`, `${n} (${pct(n, disc.length)})`]));
  L.push('', 'Missing data never counts as rarity: visibility stays `null` and no rarity value is assigned.', '');

  L.push('## Shared entity store', '', `New entity records: ${stats.newEntities}; already known from other questions: ${stats.sharedWithOtherQuestions}; changed since the last run: ${stats.entityChanges.length}; items no longer returned by Wikidata: ${stats.missingItems.length}; candidates kept from earlier runs although no source returns them now: ${stats.carried}.`, '');
  L.push(`Decisions in the log: ${stats.decisionsLogged}; applied this run: ${stats.decisionsApplied}.`, '');

  const sample = (status, n) => disc.filter((r) => r.validity.status === status && r.display)
    .sort((a, b) => (b.visibility.sitelinks ?? -1) - (a.visibility.sitelinks ?? -1)).slice(0, n);
  const fmt = (r) => `${r.display}${r.aliases.length ? ` (${r.aliases.slice(0, 3).map((a) => a.text).join(', ')})` : ''}`;
  L.push('## Examples (most visible first; visibility is a review aid, not rarity)', '');
  L.push(`- Validated: ${sample('validated', 15).map(fmt).join('; ') || '—'}`);
  L.push(`- Uncertain: ${sample('uncertain', 10).map((r) => `${fmt(r)} [${(r.validity.review[0]?.key) || `confidence ${r.validity.confidence}`}]`).join('; ') || '—'}`);
  L.push(`- Rejected: ${sample('rejected', 10).map((r) => `${r.display} [${r.validity.hardFails[0]?.key}]`).join('; ') || '—'}`);
  L.push('');

  if (staging) {
    const c = staging.checks;
    L.push('## Staging export', '');
    L.push(`- Additions staged: **${staging.additions.length}** (pop: null; not published). Excluded: ${Object.entries(staging.excluded).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}.`);
    L.push(`- Anchored values: ${c.anchored.existingAnswers} existing answers unchanged: ${c.anchored.unchanged ? 'yes' : '**NO**'}; tiers unchanged: ${c.anchored.tiersUnchanged ? 'yes' : '**NO**'}.`);
    L.push(`- Matcher dry run: ${c.matcher.answers} answers, ${c.matcher.spellings} spellings, ${c.matcher.duplicates.length} spelling collisions, ${c.matcher.selfFails.length} self-match failures, ${c.matcher.nearPairs} near pairs.`);
    L.push(`- Checks: ${c.ok ? 'passed' : '**failed**'}.`, '');
  }
  return L.join('\n');
}

export function summaryReport(results, stagings, { today }) {
  const L = [`# Content pipeline run, ${today}`, ''];
  L.push(row(['Question', 'Origin', 'Discovered', 'Existing', 'Validated', 'Uncertain', 'Rejected', 'Staged', 'Checks']));
  L.push(row(['---', '---', '---', '---', '---', '---', '---', '---', '---']));
  for (const r of results) {
    const s = stagings.get(r.question.id);
    L.push(row([`\`${r.question.id}\``, r.question.origin, r.stats.discovered, r.counts.existing, r.counts.validated, r.counts.uncertain, r.counts.rejected, s ? s.additions.length : '—', s ? (s.checks.ok ? 'ok' : 'FAILED') : '—']));
  }
  const tr = results.filter((r) => r.question.origin === 'tr').length;
  L.push('', `Questions run: ${results.length} (${tr} Turkish, ${results.length - tr} international). The 55/45 target applies to gameplay rounds; the round scheduler, not this pipeline, enforces it.`, '');
  return L.join('\n');
}
