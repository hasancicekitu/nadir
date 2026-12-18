# Pilot data schema

Version 0 (pilot). These records live only in `pilot/out/`. The game's `data/` format is unchanged.

## Three separate popularity concepts

| Field | Meaning | Sums to 100%? | Source | Pilot status |
|---|---|---|---|---|
| `share` | Of all accepted answers to the question, the fraction that are this one | yes | player logs only | always `null` |
| `recall` | Chance a typical player could produce this answer within the time limit | no | signals fitted to human ratings; later player data | `null`, waiting for ratings |
| `rarity` | Score and tier (1–6) used for points, reviewed and lockable | — | derived from `recall` + editor | `null` |

`signalScore` is **not** any of the three. It is an uncalibrated ordering aid.

## Spec (`specs/<id>.mjs`)

```js
{
  questionId, prompt,                       // prompt must equal the bank's, or the run stops
  criteria: { include[], exclude[], nameForms[] },   // words, for reviewers
  edgeCases: [{ id, description, proposed, status: 'needs-decision' | 'proposed' }],
  sources: [
    { id, kind: 'sparql', query, facts?: { name: 'number' }, linkOnly? },  // query returns ?item (+ ?trLabel ?trTitle ?sitelinks)
    { id, kind: 'category', category, depth },                             // Turkish Wikipedia category tree
  ],
  discoveryFilter(candidate) -> boolean,    // which pool entries become candidates
  assess(candidate) -> { evidence: [{ key, weight, detail }], hardFails: [{ key, detail }], flags: [{ key, detail }] },
  maxBand?: 'medium',                       // forbid batch approval for this question
  manualLinks: { 'answer text': 'Q…' },     // editor-provided links for existing answers
}
```

## Candidate record (`out/<id>.candidates.json` → `records[]`)

```jsonc
{
  "entityId": "wd:Q47611",            // or "ed:<questionId>:<rank>" for an existing answer with no Wikidata match
  "text": "Efes",                     // display / canonical spelling (existing answers keep the bank's text)
  "aliases": ["Ephesus"],             // existing: the bank's aliases; new: proposed, conflict-free aliases
  "aliasProposals": ["Ephesos"],      // existing only: extra spellings Wikidata suggests (not applied)
  "origin": "existing" | "discovered",
  "existing": { "rank", "pop", "tier", "linkedVia": "exact|alias|near|manual|null", "alternatives": [], "wikidataOutsidePool"?: [] } | null,
  "status": "existing" | "pending" | "accepted" | "rejected" | "auto-rejected",
  "inProposal": true,                 // in the conflict-free list that was dry-run through the matcher
  "conflict"?: { "type": "same-name", "with": "wd:Q…", "withText": "…" },
  "validity": {
    "confidence": 0.95,               // sum of evidence weights, capped at 1
    "band": "high" | "medium" | "low" | "reject" | "editor",
    "capped": false,                  // true if the spec's maxBand lowered it
    "evidence":  [{ "key", "weight", "detail" }],
    "hardFails": [{ "key", "detail" }],
    "flags":     [{ "key", "detail" }]
  },
  "wikidata": { "qid", "trLabel", "enLabel", "trTitle", "sitelinks", "classes": [], "born", "died", "sources": [] } | null,
  "signals": { "sitelinks", "trArticle", "pageviews": null | { "months", "median", "mean", "max", "peakRatio", "window", "found" } },
  "signalScore": { "composite", "partial", "rank", "percentile" } | null,
  "recall": { "estimate": null, "low": null, "high": null, "method": null, "note": "…" },
  "share": null,
  "rarity": { "score": null, "tier": null, "locked": false },
  "review": { "decision", "reason", "reviewer" } | null
}
```

The file also holds the run's `counts`, `links`, `sharedLinks`, `pageviews` status, `spearmanEditorialVsSignal`, `conflicts` (`excluded`, `droppedAliases`) and `dryRun` results.

## Status rules

- Existing answers stay `existing`. The pilot reports problems with them but never changes them.
- `auto-rejected`: a hard fail (e.g. padişah, not a person, outside Turkey, no name).
- `accepted` / `rejected`: only from a human decision in `review/<id>.review.csv`.
- Everything else is `pending`.

## Review sheet (`review/<id>.review.csv`)

The pipeline fills every column except the human ones: **`decision`** (`accept` | `reject`), **`reason`** and **`reviewer`**. Re-runs keep them. A row the pipeline no longer produces is kept when it holds a decision, with a note.

## Rating sheet (`review/<id>.ratings.csv`)

All existing answers plus a stratified sample of 40 proposed new candidates, in a stable shuffled order. **`rater1`–`rater3`**: 1–5 for "would a typical player think of this answer within 25 seconds?" (1 = almost nobody, 5 = most people). These ratings are the calibration target for `recall`.
