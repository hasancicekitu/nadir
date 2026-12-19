# Quality check: staged candidates (2026-12-19)

A limited random check of what the pipeline **automatically validated** and staged. A high validation count says nothing about accuracy by itself, so this file measures it.

## Method

- **Reproduce:**

  ```bash
  node pipeline/tools/sample.mjs --seed=nadir-qc-1 --n=muz-grammy:60,spor-futbolcu:30,sin-pixar:32
  ```

  The tool sorts the staged additions by entity id, shuffles them with a seeded RNG (one stream per question) and takes the first n. The data comes from the run of 2026-12-19.
- **Sample sizes:**

  | Question | Sample | Staged | Note |
  |---|---|---|---|
  | Grammy | 60 | 3,092 | oversampled on purpose |
  | Footballer | 30 | 507 | |
  | Pixar | 32 | 32 | the whole list (a census) |

- **How each candidate was judged:**
  - **Verified:** a source confirms the specific claim. This is either a Wikidata P166 Grammy statement, or, for Grammy, an English Wikipedia search snippet that says "won … Grammy" (read through the Wikidata Query Service bridge).
  - **Judged correct:** it agrees with well-established public facts, but nothing was checked against a source here. Wikipedia articles cannot be opened directly from this environment, so these are the checker's judgement, not a verification.
  - **Likely incorrect:** a judgement as well, not a verification.
  - **Uncertain:** the checker cannot confirm the claim, or the claim depends on an editorial definition.

Nothing in this check changed any candidate, rule or weight. All findings below are for an editor to decide.

## Results

| Question | Sample | Verified | Judged correct | Likely incorrect | Uncertain |
|---|---|---|---|---|---|
| muz-grammy | 60 | 17 | 25 | 1 | 17 |
| spor-futbolcu | 30 | 26 (caps ≥ 1 on Wikidata, plus the tr category) | 4 | 0 | 0 |
| sin-pixar | 32 (census) | 31 | 0 | **1** | 0 |

### Grammy winners: the weak spot

The source mix matters more than the total:

| Sources of the validated candidates | Validated | Sampled | Verified or judged correct | Likely incorrect | Uncertain |
|---|---|---|---|---|---|
| Wikidata P166 Grammy + en category | 793 | 14 | 14 | 0 | 0 |
| Wikidata P166 + tr article (no en category) | 23 | 0 | n/a | n/a | n/a |
| en category only | **2,276** | 46 | 28 | 1 | 17 |

In the en-category-only group, 18 of 46 (39%; 95% Wilson interval about 26–54%) could not be confirmed or look wrong. That group is 74% of everything staged for Grammy.

The enwiki weight (0.8) was set after a check of the most visible names. That check was biased towards famous artists. **This sample does not support validating on the English category alone.**

**Likely incorrect (1):**
- **Frank Bello**, bassist of Anthrax. As far as the checker knows, Anthrax was nominated for Grammys but never won one. He seems to be in the category through the band.

**Uncertain (17), by kind:**
- **Band member credited with the band's award:**
  - James Woolley (Nine Inch Nails keyboardist; the 1993 award went to the act);
  - Kimberly Perry (The Band Perry; a win is not confirmed);
  - David Hodges (left Evanescence before its wins).
- **Classical or opera soloists on a winning recording:**
  - Peter Hofmann and Ivo Žídek (the award normally goes to the conductor, producer and engineers).
- **Cast member of a winning cast album:**
  - Reid Shelton (*Annie*).
- **Possibly a Latin Grammy, which is a different award:**
  - Zeca Baleiro (Brazilian MPB).
- **Producer, engineer or restoration specialist:** the award may be real, but these are not "singer, musician or group" in the sense of the prompt:
  - Andy Wallace (mixing engineer);
  - Keith Harris (producer);
  - Chris Thomas (producer);
  - Samuel Dixon (producer/songwriter);
  - Jamie Howarth (his restoration company holds the Grammys).
- **Not confirmed either way:**
  - Alfred Newman, DJ Dirty Harry, Craig Krampf, Maurice "Mobetta" Brown, Crystal Nicole.

**Scope beyond Grammy accuracy:** 7 of the 60 are mainly producers or engineers. Two of them are verified or judged Grammy winners (Russ Titelman, Tommy LiPuma), and five are already counted as uncertain above. Whether producers count for this question is a product decision.

**Lifetime Achievement and Legend awards:** 30 validated candidates come only from the English "Lifetime Achievement" or "Legend" subcategories. Whether an honorary award counts as "Grammy kazanmış" is an editorial decision, not a data question.

**Aliases:**
- **TLC** carries the alias "Diggin on you", which is a song title, not a name for the group. It should be removed.
- Misspelling aliases such as "Alanis morrisette" are harmless.

### Turkish senior men's national team footballers

- All 30 sampled players were found by both sources: a Wikidata P54 senior-team statement and the Turkish category. The sample spans players born from 1906 to 2005.
- 26 have caps ≥ 1 recorded on Wikidata, which serves as verification. The other 4 (Mevlüt Erdinç, Arif Peçenek, Olcay Şahan, Muhammet Demir) are well-known internationals with no caps qualifier. They are judged correct.
- **Incorrect inclusions: none found.**
- **Alias:** Mevlüt Erdinç carries "Mevlüde Erdiniç", which looks like a corrupted, female-form spelling. It should be removed.

### Pixar feature films (census)

- **All 31 Pixar features released by 2026-12-19 are staged.** This runs from *Toy Story* (1995) to *Toy Story 5* and *Hoppers* (2026). Recall is 31/31.
- **Incorrect inclusion (1):** *Buzz Lightyear of Star Command: The Adventure Begins* (2000) is a direct-to-video film by Disney Television Animation, not a Pixar feature. Both sources list it, Wikidata P272 and the English Pixar category, so no rule here can catch it. It needs an editor reject.
- **Release dates:** *Monsters, Inc.* and *A Bug's Life* have year-only dates (stored as 01-01). This is harmless for the "released before today" rule.
- **Aliases:** "Monsters" (for *Monsters, Inc.*) is a loose alias, because a player may mean *Monsters University*. It is worth a review. The matcher dry run found no collisions.

## What this means

1. **Footballer and Pixar:** automatic validation is close to accurate. One wrong Pixar title, one bad alias in each.
2. **Grammy:** automatic validation is **not** reliable enough for the 2,276 candidates found only by the English category.

**Proposal for an editor to decide.** Nothing has been changed:
- lower the English-category weight below the 0.8 threshold, so those candidates go to review unless Wikidata or the Turkish article supports them;
- or keep 0.8 and add review rules for band membership, producers and engineers, and the honorary subcategories.

Either change would move roughly 2,000 candidates into review. That is a product decision about review effort against coverage. **Decided:** move them to review and verify by evidence (see the follow-up below).

3. **Everything staged stays `published: false`.** No candidate has a rarity value, and nothing reaches the game without an editor.

## Follow-up: what changed after this check

These changes are implemented in the pipeline; no candidate was researched by hand.

**Evidence-based validation** (`core/evidence.mjs`):
- Sources now have roles: verify, discovery or context.
- Award questions (`award-*`) validate only on verifying evidence. For Grammy that is a Wikidata P166 statement for a **competitive** Grammy category.
- The English category still discovers candidates and adds confidence (its weight drops from 0.8 to 0.5), but it cannot validate.

**All 2,276 category-only Grammy candidates** are now `uncertain` with verification `pending`. None was deleted or rejected. They sit in the review queue, after the items that need a human for another reason, and are re-checked on every run. A verifying source that covers one later promotes it automatically.

**Grammy evidence classes:**
- **Competitive winners:** P166 on a Grammy category. Honorary awards are excluded (Lifetime Achievement Q935843, Legend Q1542347, Trustees Q5593916, Technical Q17011048), and so are Latin Grammy categories (anything reaching Q921469).
- **Honorary recipients:** a discovery source. They are kept as candidates with the note `honorary-only`, and so are entries from the English Lifetime Achievement and Legend subcategories.
- **Nominees:** P1411, a context source, giving the note `nominee-only`.
- **Latin Grammy winners:** a context source, giving the note `latin-grammy-only`. Zeca Baleiro, uncertain in the sample, now carries it.
- **Band members:** `band-credit-only` when a group the person belongs to (P463) holds a verified award but the person does not.

**Pixar:**
- *Buzz Lightyear of Star Command: The Adventure Begins* is now rejected by the rule `theatrical`: distribution direct-to-video (P437 = Q844580) and no box office (P2142).
- The box-office condition matters. *Toy Story 2* and *Monsters University* are also marked direct-to-video on Wikidata but have box-office figures, so they are unaffected.

**Alias quality** (`core/aliases.mjs`, reusable and switched on per profile):
- **work-title** holds "Diggin on you" (TLC). Self-titled albums do not count.
- **given-name-sex** holds "Mevlüde Erdiniç" (Mevlüt Erdinç). It applies only to a respelled own given name, not to honorifics such as "Dame".
- **unrelated-name** holds names with nothing in common with the person's names. Birth names, pseudonyms and nicknames recorded on Wikidata count as the person's names.
- **ambiguous-fragment** holds "Monsters" (*Monsters, Inc.* vs *Monsters University*).
- Held aliases stay on the record for an editor and are not given to the matcher.

### Counts before and after (same data, run of 2026-12-19)

| Question | Validated | Uncertain | Rejected | Staged | Aliases held |
|---|---|---|---|---|---|
| muz-grammy | 3,092 → **692** | 279 → **2,679** | 629 → 629 | 3,092 → **692** | 19 |
| sin-pixar | 32 → **31** | 7 → **6** | 68 → **70** | 32 → **31** | 1 |
| spor-futbolcu | 507 → 507 | 208 → 208 | 2 → 2 | 507 → 507 | 2 |

Ids are stable: every candidate key is unchanged, and none was dropped.

**Grammy transitions:**
- 2,458 went from validated to uncertain:
  - 2,276 were category-only;
  - 182 had only an honorary Grammy on Wikidata (the old query counted honorary awards as wins).
- 58 went from uncertain to validated. They have a competitive P166 statement but no English category; the Wikidata-only weight rose from 0.7 to 0.8.
- 634 stayed validated.

**The 60-name Grammy sample now:**
- 13 validated (verified);
- 47 pending, among them every case this check found likely incorrect or uncertain.

**Known false negative:** Stevie Wonder is now pending. His Wikidata item records only the Lifetime Achievement award (P166), none of his competitive Grammys. Strict verification is working as designed, but Wikidata's award coverage is incomplete.
- Winner statements on award items (P1346) were checked as a second verifier. Only 102 winners are recorded across 3 award items, too sparse to help.
- The next scalable step is a second verifying source: for example an editorial list built from the official winners' database, added with `role: verify`.
