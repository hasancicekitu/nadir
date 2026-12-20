# Nadir product decisions log

Product decisions made by the project owner, newest first. A decision recorded here overrides earlier recommendations in `pilot/out/*.md`. Changing a decision needs a new dated entry here, not an edit to an old one.

## 2026-12-20: gameplay content mix 35 / 35 / 30 (Task 6A)

| # | Decision | Replaces or affects |
| --- | --- | --- |
| D8 | **Gameplay content mix: 35% Turkish-focused, 35% international, 30% everyday-life and association-based questions, measured across gameplay rounds** (not by the number of questions in the database). | **Replaces D2** (55% Turkish / 45% international). The round scheduler that enforces it is Task 7; it is not implemented yet. Every new question carries `contentScope` (`turkey` / `international` / `everyday`) and the other distribution metadata so the scheduler can use them. |
| D9 | **Identity restated.** Nadir is a Turkish-language social rarity-trivia game for friends: competition, creativity, unexpected answers, discovery and replayability. It must not feel like an academic exam. | Refines D1. Question wording stays short and natural; eligibility rules stay clear and defensible. |
| D10 | **Task split.** Task 6A adds international knowledge and popular-culture questions; Task 6B adds everyday-life and association-based questions. | Sequencing only. |

## 2026-12-18: product-oriented calibration plan approved in principle, with adjustments

Source: `pilot/out/product-calibration-plan.md`, approved in principle with the seven adjustments below.

| # | Decision | Replaces or affects |
| --- | --- | --- |
| D1 | **Identity.** Nadir is first of all a fun, social, Turkish-language rarity-trivia game played with friends. | Every content decision. The guiding question stays: "Would this question and its answers make people want to play, compete, discuss and play another round with their friends?" |
| D2 | **Turkish / international mix: 55% Turkish / 45% international, measured across gameplay rounds** (not by bank size). A 50/50 split may be tried later. | Replaces the recommended 70/30 in plan §2.1. `product-plan.mjs` and `product-calibration-tables.md` still show 30%; they were not regenerated. |
| D3 | **Keep the distinctive Turkish topics:** Turkish football, music, Yeşilçam, Ottoman history, literature and other distinctive cultural topics. **Significantly expand** international popular culture, sports, gaming, internet culture and everyday life. | Category targets in plan §2.1 need revisiting under D2. Rough arithmetic, an assumption only: if Turkish culture (12%) and history (8%) stay Turkish, the other 80% of rounds must average about 56% international. |
| D4 | **Sequencing.** Avoid consecutive questions from the same category wherever possible. | A game-sequencing rule. Not implemented. |
| D5 | **Survey is optional.** The professional 750-participant survey is an optional future research initiative. It must not become a prerequisite for further development. | `calibration-plan.md`, `field-survey-spec.md` and plan §4–§7 are kept for that initiative and are on hold. |
| D6 | **Next priority:** the reusable automated content pipeline using Wikidata, Wikipedia and appropriate domain-specific sources. | `pilot/out/content-pipeline-architecture.md` is the starting design. |
| D7 | **Rarity principles kept:** anchored values, youth recognition, media visibility and question-specific parameters. | See `rarity-model-proposal.md` (v1) and `rarity-model-proposal-v2.md`. Model not implemented. |

### Also in force (decided earlier)

- **Anchored principle.** Adding answers never changes existing values or tiers automatically. Changes happen only through a versioned recalibration with a diff report and approval.
- **Importance is separate from recognition.** Importance never feeds scoring.
- **No auto-acceptance.** Candidates never enter the bank automatically; every addition or removal needs approval.
- **Football scope.** The footballer question is limited to players who represented the Turkish senior men's national team.
- **Debatable history.** Debatable history candidates are set aside, not resolved. This includes the national figures of post-Ottoman states (13 parked names, plan §5).
- **Pilot network rules.**
  - No Wikimedia Pageviews API requests.
  - A generic User-Agent is used.
  - `NADIR_PILOT_UA` must be set by the owner and is never invented.
- **Matcher changes.** The A+B matcher and the 16 spor aliases are approved and committed (`092d8d3`).
