# Handover: next session

Written 2026-12-18 at the end of the session.

## Where things stand

- **Repo and branch:** repo `hasancicekitu/nadir`, branch `claude/wizardly-knuth-4sml24`.
  - Last pushed commit: `092d8d3`. It holds the A+B matcher, 16 spor aliases and the whole `pilot/` research pipeline.
  - No PR exists, and nothing was merged to main.
- **Docs-only commit after `092d8d3`** (approved by the owner, pushed to the same branch):
  - `pilot/product-decisions.md` (new): the decision log. Read it first.
  - `pilot/HANDOVER.md` (new): this file.
  - Status notes added to `pilot/out/product-calibration-plan.md`, `calibration-plan.md`, `field-survey-spec.md`, `content-pipeline-architecture.md` and `pilot/README.md`.
- **Production code and data:** unchanged since `092d8d3`.
- **Checks at handover:**
  - `npm test`: 55/55
  - `node tools/check-bank.mjs`: Bank OK
  - `node --test pilot/tests/*.test.mjs`: 49/49
- **Bank:** 111 questions, 3,653 answers.
  - 44% Turkish culture; 33 of those are geography and nature lists.
  - 0 internet or gaming questions.
  - 0 questions about foreign people, works, teams or brands.

## Decisions to respect (details in `product-decisions.md`)

1. Nadir is a fun, social, Turkish-language rarity-trivia game for friends.
2. Target mix is now **35% Turkish / 35% international / 30% everyday-life and association** across rounds (D8, 2026-12-20; replaces 55/45).
3. Keep Turkish football, music, Yeşilçam, Ottoman history and literature. Significantly expand international pop culture, sports, gaming, internet culture and everyday life.
4. Avoid back-to-back questions from the same category.
5. The 750-person survey is optional future research, not a prerequisite.

**Task 6A status (2026-12-20):**

- The staging bank has 181 questions and 22,374 answers, including 70 new international and pop-culture questions; see `staging/RAPOR-6A.md`.
- It was committed as a staging checkpoint. It is not approved for production.
- Next task: the rarity quality of the new questions (RAPOR-6A Ek A lists 17 flat questions; Ek B lists 57 common-answer gaps).
- After that: Task 6B (everyday-life and association questions), then Task 7 (the 35/35/30 scheduler).

**Task 6A.1 status (2026-12-20):** committed as a staging development checkpoint; not approved for production. See `staging/RAPOR-6A1.md`.

- Question-specific rarity signals were added for the 17 flat questions, all of them Wikidata counts entering the engine as the `domain` family. Five questions are still flat; they stay in staging, flagged unsuitable for competitive rotation (kept for future calibration).
- Probes: 40 of the 57 were recovered. Of the 616, 597 are accepted, 2 (Dumbledore, Snape) are ambiguous by design and get a hint, and 17 stay documented gaps.
- **Alias eligibility is independent of rarity.** A short form shared by several answers belongs to none; the question answers it with a "type the full name" hint.
- **Creator/streamer answers that are also famous elsewhere are flagged** (`crossover-fame`), never excluded.
- Next task: Task 6B (everyday-life and association questions).

**Task 6B status (2026-12-21):** final QC done; committed to `claude/wizardly-knuth-4sml24` (staging only). See `staging/RAPOR-6B.md`.

- 50 everyday questions (ev 15, mekan 12, nesne 10, sosyal 13) with 8,387 answers (84-381 per question). Staging: 231 questions, 30,796 answers. The 181 older questions (22,409 answers) are byte-identical; production `data/` and defaults are unchanged.
- Answers come from a shared concept registry and per-question relation files (`pipeline/everyday/`), compiled by `tools/everyday.mjs`. See `pipeline/everyday/README.md`.
- Final QC layer:
  - `rules.json`: reusable question rules (50 implausible relations out, e.g. Elektrik sayacı in taşınma, Ölüm sessizliği in maç) and review rules (103 review records resolved);
  - `editorial-decisions.json`: the owner kept Buzdolabı (balkon), Masa (yuvarlak), Cetvel (ahşap) plus 12 editorial exclusions; every decision has provenance.
  - A seeded, stratified sample of 115 creative/remote relations is recorded in `qc/sample-2026-12-20.json`.
- Eval: frozen set unchanged. First run 580/650; now 618/650 raw, 621/650 with the three owner rulings. The rulings are recorded next to the expectation, never instead of it.
- Rarity: contextual and provisional (profile v0.2.1). The T3 threshold moved 58 → 56 to remove a knife-edge at the typical base; no target distribution was forced. Distribution: T1 7.1, T2 2.1, T3 33.2, T4 30.7, T5 25.1, T6 1.9 %. There is no player data.
- Matcher additions are opt-in per question: `inflection: 'tr'` and `knownScope: 'category'`. Guard: 204,035 probes, 0 changes; Classic fingerprint `c43132ef1dd7116e`.
- Rebuilds:
  - The everyday questions rebuild from committed files alone.
  - The full staging bank also needs gitignored, regenerable 6A/6A.1 outputs (`pipeline/out/staging`, `pipeline/content/signals`) that are deliberately not committed.
- Open: a review queue of 101 records (by risk class), staging load cost (about 0.48 MB gzip; matcher build about 0.6 s on a 4× slowed CPU), and calibration with real player answers.
- Next task: Task 7 (not started).

6. **The next priority is the reusable automated content pipeline** (Wikidata, Wikipedia, domain-specific sources).
7. Keep the rarity principles: anchored values, youth recognition, media visibility, question-specific parameters.

## Standing rules

- Do not commit, push, merge or open a PR without the owner's explicit approval.
- No auto-acceptance of candidates. No answers added to or removed from the bank without approval.
- No Wikimedia Pageviews API.
- Use a generic User-Agent. `NADIR_PILOT_UA` is set by the owner only. The pilot HTTP client blocks `wikimedia.org`.
- Keep the owner's personal details out of every external request.
- Women's football is out of scope for the footballer question.
- Debatable history cases are parked, not resolved.

## Suggested starting point for the content pipeline (needs approval)

The design is `pilot/out/content-pipeline-architecture.md` (Turkish). Its roadmap (§12) and its open decisions (§13) are the agenda. Suggested order:

1. **Settle the open decisions in §13** before coding:
   - storage: JSON in git or a database;
   - source format and migration;
   - who reviews, and the bulk-approval threshold;
   - new categories (digital games, international sport and music) vs questions inside existing categories. `check-bank` currently expects 10–13 questions per category.
   - The rarity question in §13.3 is answered in principle by the anchored principle (D7). The method is still to choose: frozen weights or a reference length.
2. **P0, extract the reusable core.**
   - Move the HTTP, Wikidata, linking and evidence-band code from `pilot/tools/lib/` into a pipeline core.
   - Replace per-question `specs/*.mjs` with entity profiles: person, place, work, song, brand, food, game.
   - Add an equality gate: the built output must be byte-identical before and after.
3. **P0, tier-change report.** Build a tool that lists every answer whose tier would move after a bank change. This guards the anchored principle; the problem it addresses is in §1.4.
4. **P1, stable answer IDs.** Link existing answers to Wikidata IDs, constrained by entity type. About 85% have a match, but only 41% match a single item, so the type constraint matters. Kitchen and everyday items get editor IDs (`ed:`).
5. **P2, profiles for the international expansion.** International footballers and athletes, international musicians, actors, series and films, creators, and video games.
   - Each new item is a candidate for human review, never an automatic addition.
6. **Later:** implement the same-category sequencing rule (D4) and per-round mix targets (D2) in the game. This is production code and needs separate approval.

## Useful files

| File | What it is |
| --- | --- |
| `pilot/product-decisions.md` | Decision log (start here) |
| `pilot/out/content-pipeline-architecture.md` | Pipeline audit, target architecture, roadmap, open decisions |
| `pilot/out/rarity-model-proposal-v2.md` | Rarity model v2: F, R_target, R_public, importance separate, anchored; per-question discovery discount `d_q` |
| `pilot/out/product-calibration-plan.md` | Approved-in-principle product plan: category mix, stage split, metrics, gameplay testing |
| `pilot/out/closed-lists-findings.md` | Closed-list completeness audit |
| `pilot/README.md` | How to run every pilot tool |
| `pilot/tools/lib/` | Reusable pieces: http, wikidata, link, confidence, field-forms |
