// Single place to tune the game. Everything here is data, no logic.

/**
 * Rarity tiers, ordered from most common (surface) to rarest (trench).
 * A tier matches when  min <= pct < max  (pct = estimated % of players).
 * `depthFrom`/`depthTo` are the metres shown on the depth gauge for that zone.
 */
export const TIERS = [
  { id: 1, key: 'yuzey',  name: 'Yüzey',          min: 20,  max: Infinity, points: 10,  depthFrom: 0,    depthTo: 30,    emoji: '🫧', color: '#d6f3f7' },
  { id: 2, key: 'resif',  name: 'Resif',          min: 10,  max: 20,       points: 20,  depthFrom: 30,   depthTo: 200,   emoji: '🐠', color: '#3fe0c5' },
  { id: 3, key: 'alaca',  name: 'Alacakaranlık',  min: 5,   max: 10,       points: 35,  depthFrom: 200,  depthTo: 1000,  emoji: '🪼', color: '#4fa8ff' },
  { id: 4, key: 'gece',   name: 'Gece Yarısı',    min: 2,   max: 5,        points: 55,  depthFrom: 1000, depthTo: 4000,  emoji: '🦑', color: '#9b7bff' },
  { id: 5, key: 'abis',   name: 'Abis',           min: 0.5, max: 2,        points: 80,  depthFrom: 4000, depthTo: 6000,  emoji: '🐙', color: '#ff5fd2' },
  { id: 6, key: 'hadal',  name: 'Hadal',          min: 0,   max: 0.5,      points: 100, depthFrom: 6000, depthTo: 11000, emoji: '🌟', color: '#ffe6a3' },
];

/** Rank titles by average points per question (timeouts count as 0). */
export const RANKS = [
  { minAvg: 0,  title: 'Yüzey Yüzücüsü', line: 'Kalabalıkla aynı dalgada yüzdün.' },
  { minAvg: 15, title: 'Şnorkelci',      line: 'Başını suya soktun, fena değil.' },
  { minAvg: 28, title: 'Dalgıç',         line: 'Sürünün altına inmeye başladın.' },
  { minAvg: 42, title: 'Derin Dalgıç',   line: 'Çoğu kişinin aklına gelmeyenleri buldun.' },
  { minAvg: 60, title: 'Abis Kâşifi',    line: 'Işığın ulaşmadığı yerlerdesin.' },
  { minAvg: 80, title: 'Hadal Efsanesi', line: 'Okyanusun dibini gördün. Nadirin nadiri.' },
];

export const CONFIG = {
  roundSeconds: 25,
  warnSeconds: 5,
  announceAt: [10, 5],
  classicLength: 7,
  endlessLives: 3,
  /** Wrong tries allowed per question. Infinity = keep trying until time runs out. */
  maxAttempts: Infinity,
  /** Endless: a pattern tag may not recur within this many questions. */
  patternCooldown: 4,
  fuzzy: {
    minLength: 6,      // shorter inputs must match exactly (after folding)
    longLength: 10,    // from this length, distance 2 is allowed
    gap: 2,            // runner-up must be at least this much further than the best
    relaxNear: false,  // true: near answers still take a 1-edit typo (Fix C; staging bank only)
    guardScope: 'all', // 'category': only same-category answers (and the gazetteer) make a typo ambiguous (staging bank only)
    oneCharExact: false, // true: a one-letter input is matched when an answer has exactly that one-letter spelling ("X"); never fuzzy (staging bank only)
  },
};

/**
 * Rarity scoring (Nadir V0.2). 'classic' = editorial values (default, unchanged).
 * 'experimental' = the recognition model's tiers from a local, versioned dataset built
 * offline by `npm run build:rarity`; no API is called during play. Answers the model is not
 * confident about keep their editorial value (see src/data/experimentalRarity.js).
 * devSwitch: on localhost only, `?dev&rarity=experimental|classic` switches the mode and shows
 * both scorings side by side. Players never see the switch.
 */
export const RARITY = {
  mode: 'classic',
  dataset: './data/rarity/experimental.json',
  devSwitch: true,
  /** Expanded bank under review; loaded only with ?dev&bank=staging on a local host. */
  stagingBank: './staging/bank/',
  /**
   * Overrides of DEFAULT_POLICY in src/data/experimentalRarity.js (high: clamp2, medium: clamp1,
   * low/insufficient: editorial). Example: { high: 'model' } removes the high-confidence clamp.
   */
  policy: {},
};
