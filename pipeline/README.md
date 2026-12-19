# Nadir content pipeline (v0.2, development)

A reusable, offline content pipeline. It discovers answer candidates from Wikidata, Wikipedia and other sources. It validates them against declarative rules, sends uncertain cases to a human, keeps editorial decisions across runs, and exports validated candidates to a game-compatible **staging** format.

The pipeline never writes to the game. It only reads `data/` (the bank) and imports the game's matcher read-only, so "the same spelling" means exactly what it means in play. Nothing reaches players unless an editor promotes it, and promotion is not built yet. The game makes no external requests: the pipeline runs on an editor's machine or in a scheduled job.

## Run it

```bash
NODE_USE_ENV_PROXY=1 node pipeline/cli.mjs run
```

```bash
NODE_USE_ENV_PROXY=1 node pipeline/cli.mjs run sin-pixar --offline
```

```bash
node pipeline/cli.mjs list
```

```bash
node --test pipeline/tests/*.test.mjs
```

- `run` with no ids runs every question under `questions/`. `--offline` serves only from the cache.
- `list` shows the configured questions.
- The tests are offline: they use a fake Wikidata service. They need neither the cache nor any generated output.

### What is in git and what is regenerated

| Path | In git | How to recreate it |
|---|---|---|
| `core/`, `sources/`, `profiles/`, `questions/`, `tests/`, `tools/`, `cli.mjs` | yes | (source) |
| `content/decisions/` | **yes**: the editorial record, which cannot be regenerated | (none) |
| `content/entities/`, `content/memberships/` | no | `run` |
| `out/` (reports, staging, summary), `review/` (review sheets) | no | `run` (staging also via `export`) |
| `cache/` | no | `run` without `--offline` (about 100 Wikidata Query Service requests) |

A filled-in review sheet in `review/` is **not** in git. Run `import-review` so its decisions land in `content/decisions/`; only that file survives a fresh checkout.

### Quality check

```bash
node pipeline/tools/sample.mjs --seed=nadir-qc-1
```

This draws a reproducible random sample of staged candidates (same seed and same staging output give the same sample) and prints the evidence a checker needs. The latest findings are in `QUALITY-CHECK.md`.

Network: the Wikidata Query Service only. Wikipedia categories are read through its MediaWiki bridge, so nothing is requested from wikipedia.org directly. The HTTP client is the pilot's: cached, throttled, `wikimedia.org` blocked (no page views). The User-Agent is the generic `NadirPilot/0.1 (research script)` unless you set `NADIR_PILOT_UA` yourself.

## Add a question (no code)

Write `questions/<id>.json`. Here is the whole Pixar question:

```json
{
  "id": "sin-pixar",
  "prompt": "Bir Pixar uzun metrajlı animasyon filmi söyle.",
  "category": "sinema", "origin": "intl", "setType": "closed", "pattern": "studio-film",
  "profile": "film",
  "sources": [
    { "id": "wd-pixar", "adapter": "wikidata", "weight": 0.4, "match": [{ "p": "P272", "v": "Q127552" }] },
    { "id": "enwiki-category", "adapter": "wikipedia", "weight": 0.5, "wiki": "enwiki", "category": "Category:Pixar animated films" },
    { "id": "trwiki-category", "adapter": "wikipedia", "weight": 0.4, "wiki": "trwiki", "category": "Kategori:Pixar filmleri" }
  ],
  "rules": []
}
```

- **profile**: what kind of entity the answer is. It sets the facts to fetch, the kinds (subclass roots), the base rules and the name policy. Profiles live in `profiles/`: `person`, `film` and `musical-artist`.
- **sources**: where candidates come from and how much each one proves (`weight`). `weightWhen` raises a weight when a source fact holds, for example `caps ≥ 1`. `support` adds small weights for corroborating facts.
- **rules**: question-specific eligibility, added to the profile's rules. Rule types:
  - `isa` (any / none)
  - `equals`
  - `min` / `max`
  - `before` (a date, `"today"` allowed)
  - `present`

  Each rule has an optional `when` condition. `onFail` and `onMissing` say what a failure or a gap means: `reject`, `review`, `note` or `ignore`.
- **names**: overrides of the name policy:
  - display order (Turkish Wikipedia title, Turkish label, English…);
  - alias sources;
  - single-word aliases;
  - "The …" variants;
  - `&` → `ve` / `and`;
  - subtitle variants.
- `origin` (`tr` / `intl`) tags the question for the 55/45 round mix. The round scheduler enforces the mix; this pipeline does not.
- `bankQuestionId` links an existing bank question. Its answers are linked to entities and reported, never changed.

Code is only needed for a new **rule type** (`core/rules.mjs`), a new **source** (`sources/`) or a new **entity kind** (a profile JSON).

## Source adapters

An adapter is a module with `discover(client, sourceConfig, { today, baseDir }) → Observation[]`, registered in `sources/index.mjs`.

| Adapter | What it reads | Notes |
| --- | --- | --- |
| `wikidata` | Declarative statement matches: property, value or `via` path, qualifiers, captured values | Also `describe`, subclass closures, redirects and type-constrained lookup by name |
| `wikipedia` | Category members on `trwiki` / `enwiki`, with depth and excluded subcategories | Only titles and item ids are stored; article text never is (CC BY-SA) |
| `editorial` | A curated JSON list in the repository | For weakly covered domains (food, everyday culture) or a domain dataset converted offline (an award list, a federation roster) |

## Concepts that stay separate

| Field on a candidate | Meaning | Source |
| --- | --- | --- |
| `validity` (`status`, `confidence`, `level`) | Is this a correct answer? | Sources + rules |
| `visibility` (`sitelinks`, Wikipedia articles) | How visible is it in the media / online? | Wikidata; a review aid only |
| `recognition` | Do players know it? | `null` here; survey or gameplay later |
| `rarity` | Points | `anchored` (existing bank pop, untouched) or `unassigned` |

Missing data stays `null`. It never turns into a low visibility or a high rarity.

Validity statuses:
- `validated`: confidence ≥ 0.8 and nothing asks for a human;
- `uncertain`: goes to the review queue;
- `rejected`: a rule said so.

Editor decisions sit on top: `approved` / `rejected` / `deferred`.

## Identity, duplicates, ambiguity

- **Ids:**
  - `wd:Q…` when a Wikidata item exists;
  - otherwise `ed:<type>/<slug>`, built from the name (never from a position).
- **Shared entities:** one record per entity in `content/entities/<type>.jsonl`, shared by every question. Each fact carries its source and retrieval date. Each record lists the questions that use it.
- **Duplicates and conflicts:**
  - sources are merged by id;
  - merged Wikidata items (redirects) are followed;
  - two existing answers on one entity are flagged;
  - two candidates with one spelling: the weaker one goes to review;
  - an alias another answer owns is dropped from the weaker candidate;
  - near spellings are listed;
  - a near spelling with the same birth or release year is a possible duplicate entity and goes to review;
  - names used by other questions or by the gazetteer are noted.
- **Linking existing answers:** the pilot linker (exact, alias, then a one-letter difference), then a type-constrained name lookup. An ambiguous or near link goes to review.

## Review and decisions

1. `run` writes `review/<id>.review.csv`, sorted with existing-answer problems first, then conflicts, then by visibility. Fill in `decision`, using `approve` / `onay` / `kabul`, `reject` / `ret`, `defer` / `ertele` or `reset`. You can also fill `display_override`, `add_aliases`, `remove_aliases`, `note` and `reviewer`. Re-running never overwrites these columns.
2. Log the sheet's decisions:

   ```bash
   node pipeline/cli.mjs import-review <id> --by=NAME
   ```

   To log a single decision instead:

   ```bash
   node pipeline/cli.mjs decide <id> <entityId> approve --by=NAME
   ```

   Decisions are **appended** to `content/decisions/<id>.jsonl`, which the pipeline never rewrites.
3. The next run applies the latest decision per entity. If the evidence changed since the decision, the decision still applies, but the candidate is flagged `decision-stale` for a second look.

## Incremental runs

Every run:
- refreshes entity facts with new dates and reports changes;
- keeps `firstSeen` and `lastSeen` and the previous status;
- keeps candidates that no source returns any more, flagged `source-dropped` (never deleted);
- marks deleted or merged items `missing` / `merged`;
- keeps the last 10 run summaries.

Re-running on unchanged data changes nothing.

## Staging export

`out/staging/<id>.json` uses the format `nadir-staging/1`:
- `question` is in the bank's own shape, with existing answers copied unchanged;
- `additions` are validated or editor-approved candidates with `pop: null`, plus provenance (sources and dates, entity id, confidence, editor approval);
- `published: false`;
- `checks`:
  - anchored values: existing answers and tiers unchanged, additions without pop;
  - the game's real matcher on every spelling: no collisions, every spelling matches itself.

## Layout

```
pipeline/
  cli.mjs                 run · export · decide · import-review · list
  core/                   ids, names, entity, rules, validate, dedupe, decisions, review, store, link, run, export, report, config
  sources/                wikidata, wikipedia, editorial adapters (+ registry)
  profiles/               person, film, musical-artist
  questions/              spor-futbolcu, sin-pixar, muz-grammy
  tests/                  offline unit + end-to-end tests (fake Wikidata)
  tools/sample.mjs        reproducible random sample for a human quality check
  content/                the store: entities/, memberships/, decisions/ (decisions are the editorial record)
  review/                 review sheets (human columns preserved)
  out/                    reports/, staging/, review/ JSON, summary.md (regenerated)
  cache/                  HTTP cache (git-ignored, re-creatable)
```

Reused from the pilot:
- `pilot/tools/lib/http.mjs` (client, cache, UA, blocked hosts);
- `wikidata.mjs` (SPARQL);
- `link.mjs` (linker, name keys);
- `confidence.mjs` (bands);
- `sheets.mjs` (non-destructive CSV merge);
- `collisions.mjs` (matcher dry run).

Read-only from the game: `src/core/match.js` and `src/core/scoring.js`.
