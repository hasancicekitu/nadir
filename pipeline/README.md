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
  "rules": [
    { "id": "theatrical", "rule": "isa", "path": "facts.distribution", "none": ["Q844580"],
      "when": { "path": "facts.boxOffice", "absent": true }, "onFail": "reject", "onMissing": "ignore" }
  ]
}
```

- **profile**: what kind of entity the answer is. It sets the facts to fetch, the kinds (subclass roots), the base rules and the name policy. Profiles live in `profiles/`: `person`, `film`, `musical-artist`, `place`, `organization`, `work`, `dish` and `event`.
- **sources**: where candidates come from and how much each one proves (`weight`). `weightWhen` raises a weight when a source fact holds, for example `caps ≥ 1`. `support` adds small weights for corroborating facts. Each source has a **role** (`verify`, `discovery` or `context`): see *Evidence and verification* below.
- **evidence** (optional): `{ requireVerification, verifyKinds, requirement }`, overriding the pattern's evidence policy.
- **related** (optional): `[{ path, key, detail }]`. An unverified candidate whose related entity (for example `facts.memberOf`, the band) is verified gets a note, for example `band-credit-only`.
- **rules**: question-specific eligibility, added to the profile's rules. Rule types:
  - `isa` (any / none)
  - `equals`
  - `min` / `max`
  - `before` (a date, `"today"` allowed)
  - `present`
  - `pattern` (a regular expression on a text such as `names.display`; Turkish casing is handled, so `enstitü` matches `ENSTİTÜ`)

  Each rule has an optional `when` condition (`includes`, `equals` or `absent: true`). `onFail` and `onMissing` say what a failure or a gap means: `reject`, `review`, `note` or `ignore`.
- **names**: overrides of the name policy:
  - display order (Turkish Wikipedia title, Turkish label, English…);
  - alias sources;
  - single-word aliases;
  - "The …" variants;
  - `&` → `ve` / `and`;
  - subtitle variants;
  - `aliasChecks`: which alias-quality checks run (see *Alias quality* below).
- `origin` (`tr` / `intl`) tags the question's content origin. The round mix is now 35% Turkish / 35% international / 30% everyday (decision D8, `pilot/product-decisions.md`); bank questions carry it as `meta.contentScope`. The round scheduler (Task 7) enforces the mix; this pipeline does not.
- `bankQuestionId` links an existing bank question. Its answers are linked to entities and reported, never changed.

Wikidata sources also take two discovery filters, applied in the query itself:
- `minSitelinks: N`: only items with at least N Wikipedia/Wikimedia sitelinks (for very large pools);
- `requireArticle: "trwiki"` (or `"enwiki"`): only items with an article on that Wikipedia.

Avoid a `P279*` path on a `P106` (occupation) statement: it times out on the query service. List the occupation values instead (`values: [...]`).

Code is only needed for a new **rule type** (`core/rules.mjs`), a new **source** (`sources/`) or a new **entity kind** (a profile JSON).

## Batch expansion (many bank questions at once)

`batches/<name>.mjs` lists bank questions with their profile, sources and rules in a few lines each. `tools/gen-batch.mjs` turns it into `questions/<id>.json`, copying prompt, setType and pattern from the bank (so a config cannot drift from the question it expands):

```bash
node pipeline/tools/gen-batch.mjs expansion-v1 --force        # (re)write the 33 configs
NODE_USE_ENV_PROXY=1 node pipeline/cli.mjs run $(node -e "import('./pipeline/batches/expansion-v1.mjs').then(m=>console.log(m.default.questions.map(q=>q.id).join(' ')))")
```

- Without `--force`, a config that was edited by hand is kept.
- `run` isolates failures: one question whose query fails (a timeout) is reported and the batch goes on; the exit code is 1 and the failed ids are listed at the end.
- Rules with `onFail: "review"` are the main tool against systematic errors seen in a batch: a candidate that breaks them is kept **uncertain** (review queue), never silently accepted or deleted. `expansion-v1` uses them for people known mainly for something else, writers with another modern citizenship, faculties and military schools in the university question, peninsulas and airports typed as islands, and later generations in the Yeşilçam question.

The pipeline itself never writes the bank. `tools/stage-bank.mjs` turns its staging output into a playable staging bank (see `staging/RAPOR.md`).

## Source adapters

An adapter is a module with `discover(client, sourceConfig, { today, baseDir }) → Observation[]`, registered in `sources/index.mjs`.

| Adapter | What it reads | Notes |
| --- | --- | --- |
| `wikidata` | Declarative statement matches: property; value, `values` or `via` path; `exclude` / `excludeVia`; qualifiers; captured values | Also `describe`, subclass closures, redirects, type-constrained lookup by name, works by an entity, given-name sexes |
| `wikipedia` | Category members on `trwiki` / `enwiki`, with depth, excluded subcategories and `tags` per subcategory (for example honorary-award branches) | Only titles and item ids are stored; article text never is (CC BY-SA) |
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
- `validated`: confidence ≥ 0.8, verifying evidence where the question requires it, and nothing asks for a human;
- `uncertain`: goes to the review queue (never deleted);
- `rejected`: a rule said so.

## Evidence and verification

Each source has a role:

| Role | Finds candidates | Adds confidence | Can validate |
| --- | --- | --- | --- |
| `verify` | yes | yes | yes |
| `discovery` | yes | yes | no |
| `context` | no (annotates candidates found by others) | no | no |

- **Default roles:** without an explicit `role`, the evidence policy of the question's `pattern` (`core/evidence.mjs`) decides. For award questions (`award-*`), only statements (Wikidata) and editorial lists verify. A Wikipedia category is enough to **find** an award winner but not to **validate** one. Other patterns accept categories as evidence.
- **Pending verification:** when a question requires verification and a candidate has none, its `verification` is `pending`. It stays `uncertain` whatever its confidence, goes to the review queue (sorted after the items that need a human for another reason), and is re-checked on every run.
- **Automatic promotion:** when a verifying source covers a pending candidate later (a new Wikidata statement, or a new verifier source added to the config), the candidate is promoted with no human step. `verification.since` and `previousStatus` record the change.
- **Notes on unverified candidates:** non-verifying sources can carry a `flag`, and category branches can carry `tags`. Both explain an unverified candidate. For Grammy these are `nominee-only`, `honorary-only`, `latin-grammy-only` and `band-credit-only`.

## Alias quality

Every proposed alias passes `core/aliases.mjs`. A failing alias is **held**: it stays on the record (`aliasesHeld`, review column `held_aliases`), is not given to the matcher, and an editor can add it back with `add_aliases`. Bank aliases are never touched.

| Check | Holds | Example |
| --- | --- | --- |
| `work-title` | the title of a work credited to the entity (performer / composer / lyricist); self-titled works do not count | TLC: “Diggin on you” |
| `given-name-sex` | a respelled given name that Wikidata records only for the other sex | Mevlüt Erdinç: “Mevlüde Erdiniç” |
| `unrelated-name` | a person alias sharing no name with the person's names, birth name, pseudonyms or nicknames on Wikidata | Pardison Fontaine: “Klay Thompson” |
| `ambiguous-fragment` | a shortened own name that also fits another candidate of the question | Monsters, Inc.: “Monsters” (Monsters University) |

Profiles switch checks on with `names.aliasChecks`. `fragments` is on by default; `person` and `musical-artist` add the person checks, and `musical-artist` adds `workProps`.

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
  core/                   ids, names, aliases, entity, rules, evidence, validate, dedupe, decisions, review, store, link, run, export, report, config
  sources/                wikidata, wikipedia, editorial adapters (+ registry)
  profiles/               person, film, musical-artist, place, organization, work, dish, event
  batches/                batch definitions (expansion-v1: 33 bank questions)
  questions/              one config per question (spor-futbolcu, sin-pixar, muz-grammy, + generated by gen-batch)
  tests/                  offline unit, quality-regression and end-to-end tests (fake Wikidata)
  tools/sample.mjs        reproducible random sample for a human quality check
  tools/gen-batch.mjs     batch definition -> questions/<id>.json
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
