# Nadir rarity engine v0.2 (experimental)

An isolated, read-only prototype. It does not change the game, the UI or `data/`, and it
publishes nothing. Turkish comparison report: [`RAPOR.md`](RAPOR.md).

```bash
node rarity/cli.mjs simulate          # bank + pipeline candidates -> rarity/out/{simulation.json,karsilastirma.md}
node rarity/cli.mjs assess spor-futbolcu Arda Güler
node --test rarity/tests/*.test.mjs   # 23 offline tests
```

The simulation needs `pilot/out/recognition-features.json` and `pilot/out/portrayal-probe.json`
(both tracked). Pipeline candidates come from `pipeline/out/staging/` and the entity store
`pipeline/content/entities/`. Both are regenerable and gitignored: run the pipeline first, or the
simulation covers the bank only. Same inputs give byte-identical outputs: the reference date is
`asOf` in the config, not the clock.

## Design

| Rule | How it is enforced |
|---|---|
| Independent assessment per answer | `assessWithSignals(item, signals, model)` is pure. Every transform is absolute: log scales between frozen reference points, decays from `asOf`. No percentile, rank, pool size or list position. |
| Expansion, order and batch do not matter | Follows from the above. Tested with +5/+20/+100/+1000 answers, 5 shuffles and batch sizes 1/7/100/all. |
| Missing data is not zero | A parameter with no source is `missing`. Its weight is left out of the point estimate, lowers `coverage` and widens `[lower, upper]` (missing at 0 or at 1). Future providers (pageviews, Trends, YouTube, music platforms) answer `unavailable`. |
| No proxy dominates | Several parameters derive from one raw fact (the activity span feeds four). No input family may hold more than `aggregation.maxFamilyShare` (0.4) of the measured weight. |
| Low confidence gets no top rewards | The tier comes from a conservative index, `index + (upper - index) * (1 - confidence)`. It is then capped: low confidence at most Gece Yarısı, medium at most Abis, insufficient gets no estimate. |
| Concepts stay apart | The output has separate fields: `validity`, `recognition.target` / `recognition.general`, `recall` (not measured), `observed` (player data only), `estimate`, `editorial`, `confidence`. |
| Editorial values preserved | `editorial` is copied from the bank. `effective` = baseline plus applied recalibrations, and none is applied. Scoring uses the production `TIERS` table unchanged. |
| Deliberate recalibration | `propose engine\|observed` writes an immutable, hashed `calibrations/rc-NNNN.json`. `apply` and `rollback` only edit `calibrations/registry.json`. Stale or tampered proposals are refused. Writes outside `rarity/` are refused. |
| Player-data calibration without surveys | Drop `observed/<question>.json` (`{"rounds": N, "counts": {"answer": k}}`). The engine reports the share with a Wilson 95% interval. `propose observed` suggests a change only when there are ≥200 rounds and the interval sits wholly inside another tier. |

## Parameters

There are nine parameters, each scored 0..1, and the weights are set per profile in `config/model.json`. Every one is an experimental proxy:

| Parameter | Current source |
|---|---|
| youthTR | Recency-weighted overlap of public activity with 2012–2026. Films: release year. Historical figures: last screen portrayal. |
| domesticTR | Whether a Turkish Wikipedia article exists. A presence signal only, capped at 0.6. |
| international | Number of Wikipedia language editions (log, 3 → 150). |
| currentMedia | Years since last activity (τ = 3). A club-only open spell counts 0.6 of a national-team or head-coach role. |
| longTerm | Years in public view (20 years counts as full). Brands: years since founding. |
| socialVideo | Best follower count within one platform (log, per-platform reference). An account with no count scores 0.3 and is flagged. |
| internetPop | Screen portrayals (historical figures only). Trends and YouTube are not wired in. |
| recency | Years since last activity (τ = 12). |
| domain | Caps (sport), dated works (actors and musicians), box office (films). |

Profiles: footballer, athlete, coach, classic-actor, current-actor, comedian, musician,
musician-intl, historical, brand, film, unprofiled. Questions map to profiles in
`questionProfiles`.

Index → tier thresholds are `[75, 60, 45, 30, 15]`. They are uncalibrated and can be overridden
per profile or per question, and a per-question entry should come only from reviewed player data.

## Files

```
config/model.json      coefficients, transforms, thresholds, confidence rules (modelVersion, hashed)
config/examples.json   names displayed in the report (no expected values)
providers/index.mjs    pilot features, pipeline entities, portrayal, future stubs, observed play
core/signals.mjs       provider results -> one signal bundle with sources
core/parameters.mjs    nine parameters, activity span, flags
core/engine.mjs        aggregation, family cap, confidence, conservative tier, output record
core/recalibration.mjs proposals, apply, rollback, effective values, write guard
core/stability.mjs     expansion / order / batch checks, coefficient sensitivity
core/report.mjs        Turkish comparison tables
cli.mjs                commands
tests/                 engine.test.mjs, calibration.test.mjs, enrich.test.mjs, runtime.test.mjs
enrich/                recognition data enrichment: linking, Wikidata facts, Pageviews (see enrich/README.md)
runtime/snapshot.mjs   frozen engine inputs for the bank (snapshot/bank-signals.json, tracked)
runtime/build.mjs      snapshot + model -> data/rarity/experimental.json (offline, deterministic)
runtime/calibrate.mjs  Classic vs Experimental on the bank, threshold and policy sensitivity
config/calibration-examples.json  answers named in the calibration report (selection only)
ZENGINLESTIRME.md      Task 3 enrichment report (Turkish)
KALIBRASYON.md         Task 4 Classic vs Experimental comparison (Turkish)
```

## Enriched data

`node rarity/cli.mjs simulate` uses `rarity/enriched/{links,entities}.json` when present
(`--no-enrich` turns it off). Those files and the HTTP cache are regenerable and not tracked;
rebuild them with `rarity/enrich/run.mjs` (see `enrich/README.md`, including how to resume
Pageviews collection).

## Game integration (V0.2, behind a flag)

The game can score with this engine through a reversible flag; Classic (editorial values) is
the default and is unchanged.

```
rarity/enriched/ (untracked) --snapshot--> rarity/snapshot/bank-signals.json (tracked)
  --build-runtime--> data/rarity/experimental.json (tracked, ~100 KB) --fetch--> ExperimentalProvider
```

- `node rarity/cli.mjs snapshot` freezes the signal bundle the engine reads for every bank
  answer. Needs the enrichment outputs; run it after an enrichment refresh or a bank change.
- `npm run build:rarity` (`build-runtime`) rebuilds the runtime dataset from the snapshot and
  `config/model.json` only: no network, no enrichment files, same bytes every time.
  `npm run check:rarity` fails if the tracked dataset is stale. This is the only command allowed
  to write outside `rarity/`, and only to `data/rarity/`.
- The dataset holds, per answer: text key (FNV-1a), model tier or null, confidence, link kind and
  a depth in metres. It holds no percentage: the recognition index is not a player share.
- Fallback policy, confidence handling and the dev switch: `src/data/experimentalRarity.js`
  and `RARITY` in `src/config.js`.
  Default policy: high confidence within ±2 tiers of editorial, medium within ±1, low and
  insufficient keep editorial; ambiguous/untyped links never score. The clamps are a temporary
  safety rail, not a claim that editorial values are right; the raw model tier stays in the
  dataset and in every stat (`model.rawTier`). Revert with `RARITY.policy = { high: 'model' }`.
- Recognition, spontaneous recall and gameplay answer frequency are different quantities. This
  engine estimates only the first; the game's tiers describe the last (all 81 provinces are
  recognised, most are rarely named). See KALIBRASYON.md section 9. Dev view: `http://localhost:8080/?dev&rarity=experimental`.
- `node rarity/cli.mjs calibrate` writes `out/kalibrasyon.json`; findings in `KALIBRASYON.md`.

After a model change: bump `modelVersion`, then `npm run build:rarity` (the dataset version
changes with it). After adding bank answers: until the snapshot and dataset are rebuilt, new
answers score with their editorial value and existing answers are untouched.
