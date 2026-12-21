// Question repository. Today: static JSON files. Later: an ApiRepository with the
// same two methods, backed by a database.
//
//   getCategories() -> [{ id, name, icon }]
//   getQuestions()  -> [question]   (every question carries its `category` id)

export class LocalJsonRepository {
  constructor({ baseUrl = './data/', fetchImpl = (...a) => fetch(...a) } = {}) {
    this.baseUrl = baseUrl;
    this.fetch = fetchImpl;
    this._manifest = null;
    this._questions = null;
  }

  async _json(path) {
    const res = await this.fetch(this.baseUrl + path);
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  }

  async manifest() {
    if (!this._manifest) this._manifest = await this._json('manifest.json');
    return this._manifest;
  }

  async getCategories() {
    return (await this.manifest()).categories.map(({ id, name, icon }) => ({ id, name, icon }));
  }

  async getQuestions() {
    if (this._questions) return this._questions;
    const m = await this.manifest();
    const files = await Promise.all(m.categories.map((c) => this._json('questions/' + c.file)));
    this._questions = files.flatMap((f, i) => f.questions.map((q) => ({ ...q, category: m.categories[i].id })));
    return this._questions;
  }

  /** Question-selection metadata (Task 7); null when the bank has none. */
  async getSelection() {
    try { return await this._json('selection.json'); } catch { return null; }
  }

  async getGazetteer() {
    return (await this._json('gazetteer.json')).entries;
  }
}
