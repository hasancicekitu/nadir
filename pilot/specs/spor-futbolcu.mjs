// Pilot spec: spor-futbolcu — "Türk milli takımında oynamış bir futbolcu söyle."
//
// A spec says what a valid answer is (in words, for reviewers) and how the pipeline
// gathers and judges candidates (in code). Discovery only proposes; nothing here
// accepts a candidate into the game.

const SENIOR_TEAM = 'Q483856'; // Türkiye millî futbol takımı (senior men's A team)

export default {
  questionId: 'spor-futbolcu',
  prompt: 'Türk milli takımında oynamış bir futbolcu söyle.',

  criteria: {
    include: [
      'Türkiye A Milli Futbol Takımı’nda (büyükler, erkek) en az bir resmî ya da özel maçta forma giymiş futbolcu.',
      'Dönem sınırı yok: 1923’ten bugüne.',
    ],
    exclude: [
      'Yalnızca genç/ümit (U17, U19, U21, U23) ya da olimpiyat takımlarında oynamış futbolcular.',
      'Kadroya çağrılıp hiç forma giymemiş futbolcular.',
      'Başka bir ülkenin A milli takımında oynamış ama Türkiye’de oynamamış futbolcular (ör. Mesut Özil).',
      'Yalnızca teknik direktör olarak milli takımda bulunanlar.',
    ],
    nameForms: [
      'Bilinen ad + soyad (ör. Hakan Şükür). Tek ad yalnızca çok yaygın kullanılıyorsa alias olur (Lefter).',
      'Tek başına ön ad (ör. “Arda”) birden fazla cevaba uyuyorsa alias olmaz; ileride ipucu (hint) adayıdır.',
    ],
  },

  edgeCases: [
    { id: 'womens-team', description: 'Kadın A Milli Takımı oyuncuları geçerli mi? Soru metni cinsiyet belirtmiyor.', proposed: 'Pilotta kapsam dışı; ayrı karar.', status: 'needs-decision' },
    { id: 'no-caps-data', description: 'Wikidata’da milli takım kaydı var ama maç sayısı yok.', proposed: 'Orta güven; elle doğrulanır.', status: 'proposed' },
    { id: 'coach-fame', description: 'Fatih Terim, Okan Buruk gibi isimler oyuncu olarak da geçerli ama asıl ünleri teknik direktörlük.', proposed: 'Geçerli; hatırlanma tahmini bu ayrımı göz önüne almalı.', status: 'proposed' },
  ],

  // Facts every candidate of this question needs, keyed by source id.
  sources: [
    {
      id: 'wd-senior-team',
      kind: 'sparql',
      note: 'Wikidata: P54 (oynadığı takım) = Türkiye A Milli Takımı; maç sayısı P1350 niteleyicisinden.',
      query: `SELECT ?item ?trLabel ?trTitle ?sitelinks (MAX(?c) AS ?caps) WHERE {
  ?item p:P54 ?st . ?st ps:P54 wd:${SENIOR_TEAM} .
  OPTIONAL { ?st pq:P1350 ?c }
  ?item wikibase:sitelinks ?sitelinks .
  OPTIONAL { ?item rdfs:label ?trLabel FILTER(lang(?trLabel) = "tr") }
  OPTIONAL { ?a schema:about ?item; schema:isPartOf <https://tr.wikipedia.org/>; schema:name ?trTitle }
} GROUP BY ?item ?trLabel ?trTitle ?sitelinks`,
      facts: { caps: 'number' },
    },
    {
      id: 'trwiki-category',
      kind: 'category',
      note: 'Türkçe Vikipedi kategorisi (alt kategoriler hariç).',
      category: 'Kategori:Türkiye millî futbol takımı futbolcuları',
      depth: 0,
    },
  ],

  // Every item found by any source is a candidate (the pool is small).
  discoveryFilter: () => true,

  /** Judge one candidate. Weights add up; hard fails reject outright; flags ask a human. */
  assess(c) {
    const evidence = [];
    const hardFails = [];
    const flags = [];
    const wd = c.sources['wd-senior-team'];
    const cat = c.sources['trwiki-category'];
    if (wd) {
      const caps = wd.caps;
      if (caps > 0) evidence.push({ key: 'wd-caps', weight: 0.6, detail: `Wikidata: A takımda ${caps} maç` });
      else if (caps === 0) hardFails.push({ key: 'zero-caps', detail: 'Wikidata: A takım kaydı var ama 0 maç' });
      else evidence.push({ key: 'wd-member', weight: 0.35, detail: 'Wikidata: A takım kaydı (maç sayısı yok)' });
    }
    // The category name states the criterion itself, so it alone is enough for one-by-one review (medium).
    if (cat) evidence.push({ key: 'trwiki-category', weight: 0.45, detail: 'Türkçe Vikipedi milli futbolcu kategorisinde' });
    if (!c.isHuman) hardFails.push({ key: 'not-human', detail: 'Wikidata’da insan (Q5) değil' });
    if (c.trTitle) evidence.push({ key: 'trwiki-article', weight: 0.05, detail: 'Türkçe Vikipedi maddesi var' });
    if (c.trLabel) evidence.push({ key: 'tr-label', weight: 0.05, detail: 'Türkçe etiket var' });
    if (c.isFemale) flags.push({ key: 'womens-team', detail: 'Kadın futbolcu: kapsam kararı bekliyor' });
    if (wd && !cat && !(wd.caps > 0)) flags.push({ key: 'no-caps-data', detail: 'Yalnızca Wikidata kaydı, maç sayısı yok' });
    return { evidence, hardFails, flags };
  },

  // Editor-provided links for existing answers the automatic linker cannot resolve.

  // Review shortlist: Turkish-familiarity inputs (not popularity, not recall).
  shortlist: {
    categories: [{ category: 'Kategori:Türkiye millî futbol takımı futbolcuları', depth: 0, weight: 1 }],
    facts: {
      note: 'A takım maç sayısı ve dört büyük kulüpte (Fenerbahçe, Galatasaray, Beşiktaş, Trabzonspor) oynamış olmak.',
      query: `SELECT ?item (MAX(?c) AS ?caps) (GROUP_CONCAT(DISTINCT ?clubLabel; separator=", ") AS ?bigClubs) WHERE {
  ?item p:P54 ?st . ?st ps:P54 wd:Q483856 . OPTIONAL { ?st pq:P1350 ?c }
  OPTIONAL { VALUES ?club { wd:Q6601875 wd:Q495299 wd:Q172567 wd:Q192641 } ?item wdt:P54 ?club . ?club rdfs:label ?clubLabel FILTER(lang(?clubLabel) = "tr") }
} GROUP BY ?item`,
    },
    domainScore(f, ctx) {
      const caps = f.caps > 0 ? Math.log1p(f.caps) / Math.log1p(ctx.max('caps')) : 0;
      return 0.6 * caps + 0.4 * (f.bigClubs ? 1 : 0);
    },
    domainReasons(f) {
      const out = [];
      if (f.caps > 0) out.push(`A milli takımda ${f.caps} maç`);
      if (f.bigClubs) out.push(`büyük kulüp: ${f.bigClubs}`);
      return out;
    },
  },

  manualLinks: {},
};
