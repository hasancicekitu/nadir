// A small D1-compatible wrapper over node:sqlite, for local runs and tests only (never deployed:
// the Pages Functions use the real D1 binding). Covers what handler.js uses:
// prepare().bind().first()/all()/run(), batch() (one transaction), exec().

import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

const norm = (args) => args.map((v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v));

class Statement {
  constructor(db, sql, args = []) { this.db = db; this.sql = sql; this.args = args; }
  bind(...args) { return new Statement(this.db, this.sql, norm(args)); }
  _exec() {
    const st = this.db.prepare(this.sql);
    if (/^\s*(select|with)\b/i.test(this.sql) || /\breturning\b/i.test(this.sql)) {
      const rows = st.all(...this.args).map((r) => ({ ...r }));
      return { results: rows, success: true, meta: { changes: /^\s*(select|with)\b/i.test(this.sql) ? 0 : rows.length } };
    }
    const r = st.run(...this.args);
    return { results: [], success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
  async first(col) { const r = this._exec().results[0] ?? null; return col && r ? r[col] : r; }
  async all() { return this._exec(); }
  async run() { return this._exec(); }
}

export class D1Sqlite {
  constructor(path = ':memory:') { this.db = new DatabaseSync(path); }
  prepare(sql) { return new Statement(this.db, sql); }
  async batch(stmts) {
    this.db.exec('BEGIN');
    try {
      const out = stmts.map((s) => s._exec());
      this.db.exec('COMMIT');
      return out;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }
  async exec(sql) { this.db.exec(sql); return { count: 1 }; }
  applySchema(file) { this.db.exec(readFileSync(file, 'utf8')); return this; }
  close() { this.db.close(); }
}
