# Recalibrations

Versioned overlays on the editorial baseline (`data/` is never written).

- `rc-NNNN.json`: an immutable proposal (source, rationale, model version, explicit `from -> to` changes, content hash). Written by `node rarity/cli.mjs propose engine|observed`.
- `registry.json`: which proposals are applied, in order, plus an apply/rollback history. Written only by `apply` and `rollback`.

None is applied. Apply only after a person has reviewed `node rarity/cli.mjs diff rc-NNNN`.
