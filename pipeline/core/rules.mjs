// Declarative eligibility rules. A rule looks at one path of the candidate view and
// returns pass | fail | missing | skipped. What a failure or a gap means is declared
// in the config (onFail / onMissing): reject, review, note or ignore.
//
//   { "id": "male", "rule": "equals", "path": "facts.sex", "value": "Q6581097",
//     "onFail": "reject", "onMissing": "review", "label": "…" }
//
// Rules: isa (any / none over a list), equals (value / values), min, max,
//        before (date, "today" allowed), present, pattern (regex on a text, e.g. names.display).
// Optional "when": { path, includes | equals | absent: true } (the rule applies only then).

const EFFECTS = new Set(['reject', 'review', 'note', 'ignore']);
export const RULE_TYPES = new Set(['isa', 'equals', 'min', 'max', 'before', 'present', 'pattern']);

export function get(view, path) {
  let v = view;
  for (const part of path.split('.')) {
    if (v === null || v === undefined) return undefined;
    v = v[part];
  }
  return v;
}
const isMissing = (v) => v === undefined || v === null;

export function checkRule(r) {
  if (!r.id) throw new Error('rule without id');
  if (!RULE_TYPES.has(r.rule)) throw new Error(`rule ${r.id}: unknown type ${r.rule}`);
  if (r.onFail && !EFFECTS.has(r.onFail)) throw new Error(`rule ${r.id}: bad onFail ${r.onFail}`);
  if (r.onMissing && !EFFECTS.has(r.onMissing)) throw new Error(`rule ${r.id}: bad onMissing ${r.onMissing}`);
  if (r.rule !== 'isa' && !r.path) throw new Error(`rule ${r.id}: path required`);
  if (r.rule === 'pattern') new RegExp(r.pattern, r.flags ?? 'iu'); // throws on a bad pattern
}

function condition(when, view) {
  if (!when) return true;
  const v = get(view, when.path);
  if (when.absent) return v === undefined || v === null || (Array.isArray(v) && !v.length);
  if ('includes' in when) return Array.isArray(v) && v.includes(when.includes);
  if ('equals' in when) return v === when.equals;
  return v !== undefined && v !== null;
}

function test(r, v, { today }) {
  switch (r.rule) {
    case 'isa': {
      const list = Array.isArray(v) ? v : [v];
      if (r.none && r.none.some((k) => list.includes(k))) return { ok: false, detail: `${r.none.filter((k) => list.includes(k)).join(', ')}` };
      if (r.any && !r.any.some((k) => list.includes(k))) return { ok: false, detail: `none of ${r.any.join(', ')} (has ${list.join(', ') || '—'})` };
      return { ok: true };
    }
    case 'equals': {
      const allowed = r.values || [r.value];
      const list = Array.isArray(v) ? v : [v];
      return list.some((x) => allowed.includes(x)) ? { ok: true } : { ok: false, detail: `${list.join(', ')} ∉ ${allowed.join(', ')}` };
    }
    case 'min': return Number(v) >= r.min ? { ok: true } : { ok: false, detail: `${v} < ${r.min}` };
    case 'max': return Number(v) <= r.max ? { ok: true } : { ok: false, detail: `${v} > ${r.max}` };
    case 'before': {
      const limit = r.date === 'today' ? today : r.date;
      return String(v) <= limit ? { ok: true } : { ok: false, detail: `${v} > ${limit}` };
    }
    case 'present': return { ok: true };
    case 'pattern': {
      const re = new RegExp(r.pattern, r.flags ?? 'iu');
      // Turkish casing: "İ" lower-cases to "i" only under the tr locale
      return re.test(String(v)) || re.test(String(v).toLocaleLowerCase('tr-TR')) ? { ok: true } : { ok: false, detail: `“${v}” !~ /${r.pattern}/` };
    }
    default: throw new Error(`unknown rule ${r.rule}`);
  }
}

/** @returns [{ id, label, outcome, effect, detail }] effect: reject | review | note | null */
export function evaluateRules(rules, view, { today }) {
  return rules.map((r) => {
    const base = { id: r.id, label: r.label || r.id };
    if (!condition(r.when, view)) return { ...base, outcome: 'skipped', effect: null };
    const v = get(view, r.path || 'kinds');
    if (isMissing(v)) {
      const eff = r.onMissing || 'review';
      return { ...base, outcome: 'missing', effect: eff === 'ignore' ? null : eff, detail: `${r.path || 'kinds'} unknown` };
    }
    const t = test(r, v, { today });
    if (t.ok) return { ...base, outcome: 'pass', effect: null };
    const eff = r.onFail || 'reject';
    return { ...base, outcome: 'fail', effect: eff === 'ignore' ? null : eff, detail: t.detail };
  });
}
