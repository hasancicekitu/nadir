# Nadir answer-expansion pilot

> **Start here:** `HANDOVER.md` (state and next steps) and `product-decisions.md` (product decisions log, newest first). The 750-participant survey material below is optional future research, not a prerequisite (decision D5).

A research pipeline that proposes new answers for three existing questions. It runs entirely inside `pilot/`; the game never loads anything from here. The game's source, UI, scoring, `data/`, build scripts and tests are untouched. The pilot only *reads* the bank and imports the matcher (`src/core/match.js`) to test proposals in memory.

**Nothing is accepted automatically.** Discovery proposes; a person decides in the review sheets.

## Pilot questions

| Domain | Question id | Prompt |
|---|---|---|
| Place | `yer-antik` | Türkiye’de bir antik kent söyle. |
| Football | `spor-futbolcu` | Türk milli takımında oynamış bir futbolcu söyle. |
| Historical person | `tarih-osmanli-kisi` | Padişah olmayan ünlü bir Osmanlı söyle. |

## Layout

```
pilot/
  specs/<id>.mjs          what a valid answer is (words for reviewers) + sources + rules (code)
  tools/run.mjs           command-line runner
  tools/shortlist.mjs     review shortlists (≤100 per question), list problems, comparison
  tools/lib/*.mjs         http (cached, throttled), wikidata, pageviews, link, confidence,
                          signals, conflicts, collisions (matcher dry run), sheets, report, pipeline,
                          familiarity (Turkish signals), shortlist (review order)
  tests/*.test.mjs        pilot tests (synthetic data, no network)
  out/<id>.report.md      human report per question
  out/<id>.candidates.json  every candidate record (see SCHEMA.md)
  out/summary.md          one table for all three questions
  out/<id>.shortlist.md   review shortlist per question
  out/current-list-problems.md  problems with the current answer lists
  out/shortlist-comparison.md   the three questions side by side + method
  review/<id>.shortlist.csv  the shortlist as a sheet (decision, reason, reviewer, note)
  review/<id>.review.csv  decisions: fill decision = accept | reject, reason, reviewer
  review/<id>.ratings.csv recall ratings 1–5 by up to three raters (for calibration)
  cache/                  raw API responses (git-ignored, re-creatable)
```

## Running

```bash
NODE_USE_ENV_PROXY=1 node pilot/tools/run.mjs
```

- One question: `node pilot/tools/run.mjs spor-futbolcu`
- From cache only (no network): add `--offline`
- `NODE_USE_ENV_PROXY=1` is only needed behind an HTTPS proxy (as in the cloud container).

Tests:

```bash
node --test pilot/tests/*.test.mjs
```

## Review shortlists

```bash
NODE_USE_ENV_PROXY=1 node pilot/tools/shortlist.mjs     # add --offline to use the cache only
```

Run it after `run.mjs`: it reads `out/<id>.candidates.json`. For each question it lists up to 100 rows:

1. **Existing answers with a doubt.** All of them are listed, whatever the quota.
2. **Strong new candidates:** pending, in the proposal, no open doubt. Sorted by review priority.
3. **Uncertain candidates:** flagged, name clashes, weak evidence. Up to 25 are kept visible, edge cases before weak ones.

The **review priority** decides only what to look at first. It is not a popularity estimate, a tier or a recall value:

- priority = 0.35 × relevance + 0.55 × Turkish signals + 0.10 × number of language editions;
- relevance = validity confidence × band factor, minus 0.15 per open doubt;
- the Turkish signals are:
  - Turkish article length,
  - membership in Turkish Wikipedia categories,
  - one domain fact (national-team caps and big clubs; UNESCO listing; Ottoman lifetime),
  - an exact-name match with an answer to another Nadir question.

Two doubts are only shown, never penalised:

- `no-trwiki`: no Turkish article.
- `name-check`: the proposed name differs from the Turkish Wikidata label, e.g. article "Valide Sultan (…)" but label "Halime Sultan".

Turkish category membership and article length come from the query service's MediaWiki bridge; no page views are used. Candidates left off a shortlist stay in `review/<id>.review.csv`.

## Network and data sources

| Source | Used for | Status |
|---|---|---|
| Wikidata Query Service (`query.wikidata.org`) | candidates, labels, aliases, classes, citizenship, caps, sitelinks | used, cached |
| Turkish Wikipedia categories | via the query service's MediaWiki bridge (`wikibase:mwapi`) | used, cached |
| Wikimedia Pageviews API (`wikimedia.org`) | monthly human views of the Turkish article | **disabled** |

Page views are **off by default**: the runner blocks `wikimedia.org` at the HTTP layer and makes no request to it. They can be enabled later with `--enable-pageviews=N` after their rate limits, User-Agent rules and data quality are reviewed. When we tested it in December 2026, the API answered generic clients with HTTP 429 after one or two requests (`retry-after` of 1–42 s). Wikimedia asks automated clients to send contact details in the User-Agent. The pilot never invents or inserts anyone's details: set `NADIR_PILOT_UA` yourself if you decide to enable it.

The client waits at least 1.5 s between query-service requests, honours `Retry-After`, and caches every successful response. Re-runs mostly read from `cache/`.

## How a candidate moves

1. **Discover:** each spec lists its sources (SPARQL queries, Turkish Wikipedia categories); their union is the pool, narrowed by the spec's `discoveryFilter`.
2. **Link:** existing bank answers are matched to pool entities with the game's own normalisation. Order: exact name, then Turkish alias, then a one-letter difference (marked "near" for checking). Answers found nowhere keep an editorial id (`ed:…`).
3. **Validate:** the spec's `assess()` returns evidence (weights), hard fails and flags. Validity bands:
   - `reject`: a hard rule failed (shown, never proposed).
   - `high`: strong evidence and no flags. May be approved in batches with spot checks.
   - `medium`: decent evidence or any flag. Reviewed one by one.
   - `low`: weak evidence. Not proposed unless a reviewer promotes it.

   A spec can cap its band at `medium` when its sources are too weak for batch approval (`tarih-osmanli-kisi` does).
4. **Conflicts:** two answers a player would type the same way cannot coexist. Existing answers win, then candidates with more sitelinks; the loser leaves the proposal with a `same-name` flag. A clashing alias is dropped from the weaker candidate.
5. **Dry run:** existing answers plus the high/medium candidates go through the real matcher, in memory only. It checks for duplicate spellings, every spelling reaching its own answer, near pairs, and timing.
6. **Signals:** an *uncalibrated* ordering aid (sitelinks only while page views are off). It is not a recall probability.
7. **Review:** decisions typed into `review/<id>.review.csv` are read back on the next run (`accept` → `accepted`, `reject` → `rejected`). Re-runs never overwrite them.

## What this pilot does not do

- It does not estimate recall yet. That needs the rating sheets filled in, and a fit of signals to those ratings.
- It does not assign tiers, change `pop`, or write to `data/`, `tools/bank-src/` or anything outside `pilot/`.
- It does not decide edge cases. The `needs-decision` items in each spec and report are for the editor.

## Matcher investigation and proposals

- `tools/matcher-lab.mjs` writes `out/matcher-investigation.md` (about 80 s, offline).
- `tests/matcher-proposal.test.mjs` holds the regression tests.
- `tools/lib/match-proposal.mjs` is the prototype, with options A/B/C/D.
- `tools/lib/match-baseline.mjs` is a frozen copy of `src/core/match.js` at d137720. Pilot comparisons stay valid after production changes.
- `tools/verify-ab.mjs` checks that the live matcher equals the A+B prototype. It exits 0 when there are no differences.
- `proposals/` holds draft patches for production. They are **not applied**; see `out/implementation-plan-AB.md`.

## Closed-list completeness audit

`NODE_USE_ENV_PROXY=1 node pilot/tools/closed-audit.mjs` (add `--offline` for cache only) checks every closed question against its source, which is declared in `specs/closed-lists.mjs`.

- Each closed question has one declarative entry: the source query, name cleanup and a note.
- Source members are linked to the bank with the game's own matcher.
- It writes `out/closed-lists-audit.md` and `.json`. `out/closed-lists-findings.md` interprets the results.
- It is read-only and adds nothing to the bank.

## Rarity-model comparison

`node pilot/tools/rarity-sim.mjs` (offline, about 1 s) compares rarity models on the real bank.

- It uses the real `buildQuestion`, `TIERS` and `tools/bank-src`. It also checks that the build still matches `data/questions/*.json`.
- It simulates adding 5, 20, 100 and 1,000 placeholder answers per question, in three placements (tail, mixed, spread).
- For each model it counts how many existing answers change tier.
- It writes `out/rarity-model-sim.json` and `out/rarity-model-tables.md`.
- `out/rarity-model-proposal.md` is the analysis and the recommendation: anchored absolute frequency.
- It is read-only. Nothing is added to the bank and no tier changes.

## Target-audience recognition and media visibility

These tools feed `out/rarity-model-proposal-v2.md`. They are read-only and change no answers or values.

- `NODE_USE_ENV_PROXY=1 node pilot/tools/recognition-probe.mjs` links people, groups and brands in 15 bank questions to Wikidata. It collects sitelinks, careers, works, caps, coaching spells, social accounts and follower snapshots. Output: `out/recognition-features.json`, cached.
  - Turkish Wikipedia inputs (article size, 12-month edits) are behind `--trwiki`. In December 2026 tr.wikipedia.org answered the generic User-Agent with HTTP 429, so set `NADIR_PILOT_UA` yourself before enabling them.
- `node pilot/tools/recognition-sim.mjs` (offline) builds the dimension scores, the per-type weight profiles, the general vs youth indices and the Hakan Şükür / Arda Güler comparison. It also produces recalibration previews (never applied) and the tail-budget × review-cap sensitivity. Output: `out/recognition-sim.json` and `out/recognition-tables.md`.
- `NODE_USE_ENV_PROXY=1 node pilot/tools/portrayal-probe.mjs` checks whether historical answers appear as characters in films, series or games on Wikidata. Output: `out/portrayal-probe.json`.

## Target-audience calibration plan

`out/calibration-plan.md` (Turkish) is the research plan for a recognition panel among Nadir's younger audience. It covers method, sample-size recommendations, bias controls, how panel results combine with gameplay frequency, the anchored principle, importance vs recognition, category priority, index validation and a first-stage recommendation. Nothing is fielded and no answers or values change.

- `NODE_USE_ENV_PROXY=1 node pilot/tools/calibration-design.mjs` draws the draft item set: existing answers with an equal quota per tier, new candidates stratified by visibility signal, and fictitious foil names. It also computes precision tables for several panel sizes and freezes SHA-256 hashes of the predictions (pre-registration). Seed 1812. Output: `out/calibration-items.json` and `out/calibration-items.md`.
  - Candidates and foils are survey stimuli, not bank additions. Every candidate and foil needs a manual check before fielding.

## Stage-1 field design (calibration panel)

`out/field-survey-spec.md` (Turkish) is the field-ready specification for the first panel stage. It covers the balanced block allocation, the duration model and fatigue measures, precision per name from the number of people who actually see it, category balance, the item-by-item review, quality control, panel composition, what to ask panel companies, the questionnaire flow and the analysis plan. Decisions, assumptions and remaining human checks are labelled. Nothing is fielded, no company is contacted, and the bank does not change.

- `NODE_USE_ENV_PROXY=1 node pilot/tools/field-design.mjs` builds the stage-1 item set from the draft. It applies automatic Wikidata checks and the manual decisions in `review/calibration-review.json`, replacing rejected names from the same stratum or tier. It deals names into 5 sub-blocks per domain and builds 10 forms, so every rotated name is seen by 40% of participants. Output: `out/field-spec.json`, `out/field-items-review.md` and `out/field-design-tables.md`.
- `lib/field-forms.mjs` holds the block and form arithmetic; `tests/field-forms.test.mjs` checks equal exposure and pair balance.

## Product-oriented calibration plan (revision 1)

Revises the stage-1 item set and category mix for Nadir as a social entertainment game
(mechanics of the field design unchanged). Offline, reads the bank and `out/field-spec.json`:

```
node pilot/tools/product-plan.mjs
```

Writes `out/product-calibration.json` and `out/product-calibration-tables.md` (bank composition by
product category, keep / reduce / set-aside disposition of the 239 names, revised 181-name survey,
forms, time and precision). The plan itself is `out/product-calibration-plan.md` (Turkish; labels
[K] product decision, [V] assumption, [Ö] recommendation to validate). Nothing is added to the bank.
