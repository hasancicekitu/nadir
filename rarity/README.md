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
tests/                 engine.test.mjs, calibration.test.mjs, enrich.test.mjs
enrich/                recognition data enrichment: linking, Wikidata facts, Pageviews (see enrich/README.md)
ZENGINLESTIRME.md      Task 3 enrichment report (Turkish)
```

## Enriched data

`node rarity/cli.mjs simulate` uses `rarity/enriched/{links,entities}.json` when present
(`--no-enrich` turns it off). Those files and the HTTP cache are regenerable and not tracked;
rebuild them with `rarity/enrich/run.mjs` (see `enrich/README.md`, including how to resume
Pageviews collection).
