// Balanced, non-repeating question selection.
//
// Classic: N questions from N different categories.
// Endless: least-played category first, never the same category twice in a row,
// no pattern tag reused within `patternCooldown` questions, and no question repeats
// until the whole bank has been seen.

import { CONFIG } from '../config.js';
import { shuffle, pick } from './rng.js';

function groupByCategory(questions) {
  const m = new Map();
  for (const q of questions) {
    if (!m.has(q.category)) m.set(q.category, []);
    m.get(q.category).push(q);
  }
  return m;
}

/**
 * @param {object} o
 * @param {object[]} o.questions
 * @param {'classic'|'endless'} o.mode
 * @param {() => number} o.rand   seeded random
 * @param {Set<string>} [o.seen]  question ids seen this session (shared across games)
 */
export function createDeck({ questions, mode, rand, seen = new Set(), config = CONFIG }) {
  const byCat = groupByCategory(questions);
  const cats = [...byCat.keys()];
  const playedPerCat = new Map(cats.map((c) => [c, 0]));
  const recentPatterns = [];
  let lastCat = null;
  let drawn = 0;

  const unseenIn = (cat) => byCat.get(cat).filter((q) => !seen.has(q.id));

  function take(q) {
    seen.add(q.id);
    playedPerCat.set(q.category, playedPerCat.get(q.category) + 1);
    lastCat = q.category;
    if (q.pattern) {
      recentPatterns.push(q.pattern);
      while (recentPatterns.length > config.patternCooldown) recentPatterns.shift();
    }
    drawn++;
    return q;
  }

  // ---- Classic ------------------------------------------------------------
  let classicCats = null;
  function nextClassic() {
    if (!classicCats) classicCats = shuffle(cats, rand).slice(0, Math.min(config.classicLength, cats.length));
    if (drawn >= classicCats.length) return null;
    const cat = classicCats[drawn];
    let pool = unseenIn(cat);
    if (!pool.length) {
      for (const q of byCat.get(cat)) seen.delete(q.id); // category exhausted this session
      pool = byCat.get(cat);
    }
    const fresh = pool.filter((q) => !q.pattern || !recentPatterns.includes(q.pattern));
    return take(pick(fresh.length ? fresh : pool, rand));
  }

  // ---- Endless ------------------------------------------------------------
  function nextEndless() {
    if (!questions.some((q) => !seen.has(q.id))) {
      for (const q of questions) seen.delete(q.id); // whole bank seen: start a new cycle
    }
    const withUnseen = cats.filter((c) => unseenIn(c).length > 0);
    // Order candidate categories: fewest played first, random among ties, last one excluded.
    const ordered = shuffle(withUnseen, rand).sort((a, b) => playedPerCat.get(a) - playedPerCat.get(b));
    const notLast = ordered.filter((c) => c !== lastCat);
    const catOrder = notLast.length ? notLast : ordered;

    for (const cat of catOrder) {
      const pool = unseenIn(cat).filter((q) => !q.pattern || !recentPatterns.includes(q.pattern));
      if (pool.length) return take(pick(pool, rand));
    }
    // Pattern cooldown could not be met: relax it rather than repeat a question.
    return take(pick(unseenIn(catOrder[0]), rand));
  }

  return {
    next: mode === 'classic' ? nextClassic : nextEndless,
    get length() { return mode === 'classic' ? Math.min(config.classicLength, cats.length) : Infinity; },
  };
}
