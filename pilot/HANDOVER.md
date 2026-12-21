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

**Task 7 status (2026-12-21):** final verification done; committed to `claude/wizardly-knuth-4sml24` as a staging development checkpoint. Production defaults are unchanged. See `staging/RAPOR-7.md`.

- Balanced question selection behind a flag:
  - `SELECTION.mode` stays `'legacy'` in production;
  - `stagingMode: 'balanced'` applies with `?dev&bank=staging`;
  - dev overrides are `?dev&selection=legacy|balanced` and `?dev&rotation=all`.
- **Classification:**
  - `pipeline/selection/questions.txt` is the hand-reviewed source. One row per question: scope (everyday rows `everyday/<kind>`), topic, subcategory, related, pool, access, specialist, creative, rotation.
  - `tools/build-selection.mjs` validates it against the bank and writes `staging/bank/selection.json`; `tools/stage-bank.mjs` calls it.
  - Scopes: turkey 111, international 50 (45 in rotation), everyday 70. The 5 rotation exclusions are the ones listed in 6A.1.
  - Everyday kinds:
    - `association`: 50, exactly the 6B batch `everyday-v1`; the builder enforces this in both directions;
    - `factual`: 4;
    - `brand`: 16 (brands, currencies, digital platforms).
  - International questions are never relabelled as everyday.
- **Engine** (`src/core/selection.js`, pure):
  - Content mix 35/35/30 uses systematic randomized rounding. For 7 questions this gives exactly 3/2/2 45%, 2/3/2 45%, 2/2/3 10%. Scope order is random.
  - **Nested everyday split:** `SELECTION.everydayMix = { association: 0.25, other: 0.05 }` and `minAssociation: 1`, both configurable. Measured before the split, association was about 22% of rounds and 94% of 7-question games had one. After it, association is 25.0% of rounds, other everyday 5.0%, and 100% of games of every length have an association question.
  - Soft constraints relax in a fixed order: related-adjacent, narrow-limit, topic-limit, adjacent, recent, kind, scope, unique. Rotation eligibility is hard.
  - Opening and closing use pacing weights (approved strengthened closing). Endless uses rolling 7-round blocks.
- **Memory:** `src/data/history.js`, localStorage `nadir.history`. It keeps the last 100 question ids plus counts and is written only when a question is displayed. Broken storage falls back to memory.
- **UI:** Classic length picker 5 / 7 / 10 / 15 (default 7) under the mode buttons, staging only. Progress, results, max score, replay, share text and help adapt to the length.
- **Font fix:** the latin-ext font subsets (ş, ğ, İ) are now preloaded in `index.html`. Before, they lazy-loaded at the first Turkish glyph and failed when the page was offline. Production now shows 0 console errors offline.
- **Simulation:** `node tools/simulate-selection.mjs` (seed 7) writes `staging/meta/selection-sim.json`. It covers 10,000 games per length, Endless, mixed, long Endless and abandoned games.
  - Scope shares are within 0.15 pp of 35/35/30.
  - No relaxations, no repeat within 30 rounds, no same-topic neighbours, no never-shown question.
  - The structural limit, accepted temporarily by the owner: 45 international questions give about 40% repeats within 100 rounds for that scope.
- **Owner decisions (approved):**
  - lengths 5/7/10/15 with default 7, and the strengthened closing;
  - provisional access and creativity metadata;
  - current sports, history and geography limits, and the 5 exclusions;
  - the international share stays 35%, and no new questions were added.
- **Checks:**
  - `npm test` 176/176, pilot 49/49, pipeline 35/35, rarity 50/50;
  - both bank checks OK; Classic fingerprint `c43132ef1dd7116e`;
  - 231 questions and 30,796 answers unchanged, and `data/` unchanged;
  - a clean worktree at e47ed73 plus these changes passes everything;
  - browser suite: 0 problems.
- **Open for Task 8:**
  - production adoption: when `mode` becomes `balanced`, and with which bank. The production bank alone has no international questions, and `build-selection` needs a subset option for it;
  - more international questions;
  - reviewing `everydayMix` and the pacing weights with player data.

**Task 8 status (2026-12-21):** the V0.2 shareable beta is implemented and tested locally. It is **not committed, not pushed and not deployed**; it waits for owner review. See `staging/RAPOR-8.md` (Turkish) and `beta/README.md`.

- **Separate, reversible build.** `node tools/build-beta.mjs` writes `beta/dist/` (gitignored): 67 files, the only ones shipped.
  - Contents: the staging bank (231 questions, 226 in rotation, question `meta` stripped, content-hashed folder), the Task 7 balanced selection, and the experimental scoring policy with editorial fallback.
  - A stamped `src/build-info.js` turns the beta profile on (`src/data/profile.js`). The repository copy stays `BUILD = null`, so the repo root is still production: 111 questions, legacy selection, classic scoring, no network.
  - The beta reads no URL parameters. Dev views are only dynamically imported, and the build refuses to ship them.
- **UX:** "NADİR V0.2 BETA" eyebrow, consent card, privacy dialog, game-link share, opt-in "include my answer" in the shared result, loading and retry states, and per-round feedback. Classic lengths 5/7/10/15 with default 7, and Endless. No redesign.
- **Analytics:**
  - Opt-in only; a random participant code per device (`nadir.consent`).
  - Events are batched from a persisted outbox (`nadir.outbox`); the event list and fields are in RAPOR-8 §3.
  - The canonical answer id is `answerKey` (FNV-1a, 8 hex). No typed text is sent automatically, and no IP or device data is stored.
- **Backend:** Cloudflare Pages Functions + D1 (`beta/functions`, `beta/server`, `beta/schema.sql`).
  - Strict per-event field whitelist; idempotent inserts plus a semantic unique index.
  - Daily caps per session, per question and global; an in-memory IP burst limit; JSON 503 on storage failure.
  - Owner endpoints `/api/admin/*` need the secret `ADMIN_TOKEN` (otherwise 404).
  - Calibration views `v_rounds`, `v_question_stats` and `v_answer_stats` use displayed rounds as the denominator and separate first and final answers.
- **Feedback:** "Bu cevap kabul edilmeliydi." on rejected attempts and "Bu cevabın puanı adil değil." with a direction on accepted ones. Players see what will be sent before sending; reports are deduplicated and rate-limited, and nothing is auto-applied.
- **Checks:**
  - `npm test` 204/204, pilot 49/49, pipeline 35/35, rarity 50/50; both bank checks OK;
  - fingerprints unchanged: Classic `c43132ef1dd7116e`, staging experimental `aa2f9960f1806d54`;
  - browser suite on the real build: 8 scenarios, 0 problems;
  - the Functions run under wrangler/workerd with a local D1;
  - a clean worktree passes.
  - Performance: 609 KB first load; first playable question 0.4 s on desktop, 3.4 s on mid mobile, 9.9 s on weak mobile; warm reload 26 KB.
- **Owner actions before sharing:**
  - Cloudflare account and Pages project (root `beta`, build `node ../tools/build-beta.mjs`, output `dist`);
  - D1 `nadir-beta` bound as `DB`, with `schema.sql` applied; the `ADMIN_TOKEN` secret;
  - fill in `BETA.contact` in `src/config.js`;
  - a KVKK and cross-border transfer review. Preview deployments are public, and link-only access is not authentication.
- **Task 9 (not started):** use the views and export after enough data (suggested: 2–3 weeks, about 30+ displayed rounds per question). Account for consent and friend-group selection bias, incomplete sessions and uneven exposure from the selection engine. No automatic rarity, score or tier changes.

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
