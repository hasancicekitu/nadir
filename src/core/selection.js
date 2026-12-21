// Question selection engine (Task 7). Pure: no DOM, no storage, no answer processing.
//
// Inputs: the bank's questions, their selection metadata (selection.json), a seeded random source
// and a read-only view of the player's question memory. Output: a deck the game engine can draw
// from ({ next(), length }), plus developer diagnostics for every pick.
//
//   Classic: the whole session is planned up front.
//     1. Content mix: counts per scope by randomized (systematic) rounding of n × shares.
//        For 7 questions this gives exactly 3/2/2 (45%), 2/3/2 (45%), 2/2/3 (10%).
//        Everyday slots are split again (everydaySplit): association slots (the Task 6B association
//        questions) and other everyday slots, by SELECTION.everydayMix (25% + 5% of all rounds).
//     2. Order: a random permutation of those slots (no fixed sequence).
//     3. Each slot draws one question of its scope among those that pass every constraint,
//        weighted by memory and pacing. When nothing passes, constraints are relaxed one at a
//        time in a fixed order (RELAX_ORDER) and the relaxation is recorded.
//   Endless: one question at a time; scopes come in shuffled blocks of 7 (same mix), limits apply
//     to a rolling window of the last 7 rounds.
//
// Hard constraints (never relaxed): rotation eligibility. Within-session uniqueness is given up last,
// and only when the pool is too small; in long Endless runs a scope whose questions have all been
// used starts over (see refill), still subject to the 30-round memory.

import { SELECTION } from '../config.js';
import { shuffle } from './rng.js';

export const SCOPES = ['turkey', 'international', 'everyday'];

/** Soft constraints, in the order they are given up when no candidate is left. */
export const RELAX_ORDER = ['related-adjacent', 'narrow-limit', 'topic-limit', 'adjacent', 'recent', 'kind', 'scope', 'unique'];

/**
 * Scope counts for an n-question game: floor(n × share) each, and the remaining units go to scopes
 * with probability equal to their fractional part (systematic sampling with one uniform draw).
 * Expected counts are exactly n × share; every scope gets at least floor(n × share).
 */
export function composition(n, rand, shares = SELECTION.shares) {
  const exp = SCOPES.map((s) => n * shares[s]);
  const counts = exp.map(Math.floor);
  const frac = exp.map((x, i) => x - counts[i]);
  let r = n - counts.reduce((a, b) => a + b, 0);
  if (r > 0) {
    const u = rand();
    let cum = 0, k = 0;
    for (let i = 0; i < SCOPES.length && k < r; i++) {
      const lo = cum;
      cum += frac[i];
      if (u + k >= lo - 1e-9 && u + k < cum - 1e-9) { counts[i]++; k++; }
    }
    // floating-point safety: hand out anything left to the largest fractions
    for (const i of [...frac.keys()].sort((a, b) => frac[b] - frac[a])) { if (k >= r) break; if (counts[i] === Math.floor(exp[i])) { counts[i]++; k++; } }
  }
  return Object.fromEntries(SCOPES.map((s, i) => [s, counts[i]]));
}

/**
 * Everyday slots split into association slots (the Task 6B association questions) and other everyday
 * slots (factual, brands, currencies, digital platforms), by the same randomized rounding.
 * `everydayMix` gives both as shares of ALL rounds (default 0.25 + 0.05 = the 0.30 everyday share).
 * At least `minAssociation` of the everyday slots are association slots (when there are any).
 */
export function everydaySplit(e, rand, cfg = SELECTION) {
  const mix = cfg.everydayMix;
  if (!mix || e <= 0) return { association: 0, other: e };
  const f = mix.association / (mix.association + mix.other);
  const x = e * f;
  let a = Math.floor(x);
  if (rand() < x - a) a++;
  a = Math.min(e, Math.max(a, Math.min(e, cfg.minAssociation ?? 0)));
  return { association: a, other: e - a };
}

/** Slot plan for one game (or one Endless block): shuffled [{ scope, kind }]; kind only on everyday. */
function slotPlan(n, rand, cfg) {
  const comp = composition(n, rand, cfg.shares);
  const split = everydaySplit(comp.everyday, rand, cfg);
  const slots = [];
  for (const s of SCOPES) {
    if (s !== 'everyday' || !cfg.everydayMix) { for (let i = 0; i < comp[s]; i++) slots.push({ scope: s, kind: null }); continue; }
    for (let i = 0; i < split.association; i++) slots.push({ scope: s, kind: 'association' });
    for (let i = 0; i < split.other; i++) slots.push({ scope: s, kind: 'other' });
  }
  return { comp, split, slots: shuffle(slots, rand) };
}

/** Session limits for an n-question game (or an endless window of n rounds). */
export function limitsFor(n, cfg = SELECTION) {
  const scale = (v) => Math.max(1, Math.round((v * n) / 7));
  const topic = Object.fromEntries(Object.entries(cfg.limits.topic).map(([t, v]) => [t, scale(v)]));
  return {
    topic, topicDefault: scale(cfg.limits.topicDefault),
    subcategory: Math.max(cfg.limits.subcategory, Math.floor(n / 7) * cfg.limits.subcategory),
    pool: Math.max(cfg.limits.pool, Math.floor(n / 7) * cfg.limits.pool),
  };
}

/** Memory weight for a question last shown `age` rounds ago (1 = previous round; null = not in memory). */
export function memoryWeight(age, count, mem = SELECTION.memory) {
  if (age == null) return count > 0 ? 1 : mem.unseenBoost;
  if (age <= mem.strong) return mem.floor * 0.1 * (age / mem.strong); // only reachable when 'recent' is relaxed
  if (age >= mem.fade) return 1;
  return mem.floor + (1 - mem.floor) * ((age - mem.strong) / (mem.fade - mem.strong));
}

function pacingWeight(m, role, p = SELECTION.pacing) {
  const w = p[role];
  if (!w) return 1;
  let x = 1;
  if (w.access) x *= w.access[m.access];
  if (w.specialist) x *= w.specialist[m.specialist];
  if (w.creative) x *= w.creative[m.creative];
  return x;
}

/**
 * @param {object} o
 * @param {object[]} o.questions  bank questions (only id/category/prompt are read here)
 * @param {object} o.meta         selection.json → questions: { [id]: { scope, topic, subcategory, related, pool, access, specialist, creative, rotation } }
 * @param {object} [o.config]     SELECTION
 * @param {boolean} [o.includeIneligible]  developer testing only: draw rotation-ineligible questions too
 */
export function createSelectionEngine({ questions, meta, config = SELECTION, includeIneligible = false }) {
  const items = [];
  const missing = [];
  for (const q of questions) {
    const m = meta[q.id];
    if (!m) { missing.push(q.id); continue; }
    if (!m.rotation?.eligible && !includeIneligible) continue;
    items.push({ q, id: q.id, ...m, category: q.category, relatedSet: new Set(m.related ?? []) });
  }
  const byScope = Object.fromEntries(SCOPES.map((s) => [s, items.filter((x) => x.scope === s)]));
  /** Everyday kind group used by the nested everyday split: 'association' or 'other'. */
  const kindGroup = (x) => (x.scope !== 'everyday' ? null : x.kind === 'association' ? 'association' : 'other');
  // the nested everyday split needs association questions; without any it is switched off
  const planCfg = byScope.everyday.some((x) => x.kind === 'association') ? config : { ...config, everydayMix: null };
  const poolOf = (st) => (st.scope ? byScope[st.scope].filter((x) => !st.kind || kindGroup(x) === st.kind) : items);

  // ---- constraint checks (state = { picked: item[], window: item[] (recent session items), used: Set }) ----
  const related = (a, b) => a.relatedSet.has(b.subcategory) || b.relatedSet.has(a.subcategory);
  function violations(x, st) {
    const v = [];
    if (st.used.has(x.id)) v.push('unique');
    if (st.scope && x.scope !== st.scope) v.push('scope');
    else if (st.kind && kindGroup(x) !== st.kind) v.push('kind');
    if (st.ages.has(x.id) && st.ages.get(x.id) <= config.memory.strong) v.push('recent');
    const prev = st.window.at(-1);
    if (prev && (prev.category === x.category || prev.subcategory === x.subcategory || prev.topic === x.topic)) v.push('adjacent');
    const lim = st.limits;
    const same = (f) => st.window.filter((y) => y[f] === x[f]).length;
    if (same('topic') >= (lim.topic[x.topic] ?? lim.topicDefault)) v.push('topic-limit');
    if (same('subcategory') >= lim.subcategory || (x.pool && same('pool') >= lim.pool)) v.push('narrow-limit');
    if (prev && related(prev, x)) v.push('related-adjacent');
    return v;
  }

  /**
   * Within-session uniqueness, per scope: once every question of the planned scope has been used in
   * this session (only possible in long Endless runs: 45 international questions ≈ 128 rounds), that
   * scope starts over, so the content mix is kept. The memory (no repeat within 30 rounds) still applies.
   * In Endless the scope also starts over early when its unused remainder cannot be placed without
   * breaking a constraint (the leftovers of a cycle tend to be the hard-to-place ones).
   */
  function refill(st, force = false) {
    const pool = poolOf(st);
    if (pool.length && (force || pool.every((x) => st.used.has(x.id)))) { for (const x of pool) st.used.delete(x.id); return true; }
    return false;
  }
  const passing = (st) => items.filter((x) => violations(x, st).length === 0);

  /** One pick. Returns { item, diag }. Always terminates: the last level allows everything eligible. */
  function pick(st, rand, role) {
    let cycle = refill(st);
    if (st.endless && !passing(st).length && st.scope && poolOf(st).some((x) => st.used.has(x.id))) cycle = refill(st, true) || cycle;
    let cands = [], level = 0;
    for (; level <= RELAX_ORDER.length; level++) {
      const allowed = new Set(RELAX_ORDER.slice(0, level));
      cands = items.filter((x) => violations(x, st).every((c) => allowed.has(c)));
      if (cands.length) break;
    }
    if (!cands.length) return null; // no eligible question at all
    if (level > 0) {
      // relax as little as possible: keep the candidates whose broken constraints are the mildest
      const cost = (x) => violations(x, st).reduce((s, c) => s + 2 ** RELAX_ORDER.indexOf(c), 0);
      const costs = cands.map(cost);
      const best = Math.min(...costs);
      cands = cands.filter((_, i) => costs[i] === best);
    }
    const weights = cands.map((x) => memoryWeight(st.ages.get(x.id) ?? null, st.counts(x.id), config.memory) * pacingWeight(x, role, config.pacing));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = rand() * total, i = 0;
    while (i < cands.length - 1 && r >= weights[i]) { r -= weights[i]; i++; }
    const item = cands[i];
    return {
      item,
      diag: {
        id: item.id, prompt: item.q.prompt, role, plannedScope: st.scope ?? null, plannedKind: st.kind ?? null, scope: item.scope, kind: item.kind ?? null, category: item.category,
        topic: item.topic, subcategory: item.subcategory, related: item.related, pool: item.pool,
        access: item.access, specialist: item.specialist, creative: item.creative,
        eligible: item.rotation.eligible, rotationOverride: !item.rotation.eligible,
        recentAge: st.ages.get(item.id) ?? null, timesSeen: st.counts(item.id),
        weight: +weights[i].toFixed(4), share: +(weights[i] / total).toFixed(4), candidates: cands.length,
        relaxationLevel: level, relaxed: level ? violations(item, st) : [], cycleRestart: cycle,
      },
    };
  }

  /** Memory view: ages Map (id -> rounds since last shown) and counts(id). */
  const view = (history) => ({ ages: history?.ages() ?? new Map(), counts: (id) => history?.count(id) ?? 0 });

  /**
   * Classic: plan n questions. `history` is read at planning time (the game records questions
   * when they are displayed, so an abandoned session only marks what was actually shown).
   */
  function planClassic(n, rand, history) {
    const { comp, split, slots } = slotPlan(n, rand, planCfg);
    const order = slots.map((x) => x.scope);
    const mem = view(history);
    const st = { ...mem, picked: [], window: [], used: new Set(), limits: limitsFor(n, config) };
    const plan = [], diags = [];
    for (let k = 0; k < n; k++) {
      st.scope = slots[k].scope; st.kind = slots[k].kind;
      const role = k === 0 ? 'opening' : k === n - 1 ? 'closing' : 'middle';
      const r = pick(st, rand, role);
      if (!r) break;
      plan.push(r.item.q); diags.push({ slot: k + 1, ...r.diag });
      st.picked.push(r.item); st.window.push(r.item); st.used.add(r.item.id);
    }
    return { questions: plan, diagnostics: diags, composition: comp, everyday: split, order };
  }

  /** A deck for the game engine. Classic: planned up front. Endless: rolling. */
  function deck({ mode, length = config.defaultLength, rand, history }) {
    if (mode === 'classic') {
      const p = planClassic(length, rand, history);
      let i = 0;
      return {
        mode, plan: p, diagnostics: p.diagnostics,
        next: () => (i < p.questions.length ? p.questions[i++] : null),
        get length() { return p.questions.length; },
        current: () => p.diagnostics[i - 1] ?? null,
      };
    }
    // Endless: same mix in shuffled blocks of `window`, limits over a rolling window.
    const W = config.window;
    const st = { picked: [], window: [], used: new Set(), limits: limitsFor(W, config), endless: true };
    let block = [];
    const diags = [];
    return {
      mode, diagnostics: diags,
      next() {
        if (!block.length) {
          block = slotPlan(W, rand, planCfg).slots;
        }
        Object.assign(st, view(history));
        ({ scope: st.scope, kind: st.kind } = block.shift());
        const r = pick(st, rand, st.picked.length === 0 ? 'opening' : 'middle');
        if (!r) return null;
        diags.push({ slot: st.picked.length + 1, ...r.diag });
        st.picked.push(r.item); st.window.push(r.item); st.used.add(r.item.id);
        if (st.window.length > W - 1) st.window.shift();
        return r.item.q;
      },
      get length() { return Infinity; },
      current: () => diags.at(-1) ?? null,
    };
  }

  return {
    deck, planClassic,
    eligible: items.length,
    byScope: Object.fromEntries(SCOPES.map((s) => [s, byScope[s].length])),
    missing,
  };
}
