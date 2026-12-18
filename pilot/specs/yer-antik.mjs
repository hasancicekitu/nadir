// Pilot spec: yer-antik — "Türkiye’de bir antik kent söyle."

const TURKEY = 'Q43';
const ANCIENT_CITY = 'Q15661340';
const POLIS = 'Q148837';
const ARCH_SITE = 'Q839954';
const LIST_ARTICLE = 'Q13406463'; // Wikimedia list article

// Classes that mark a prehistoric mound or settlement rather than a city (edge case).
const PREHISTORIC = new Set(['Q755017' /* tell / höyük */, 'Q106491339' /* Neolithic settlement */, 'Q7251867' /* proto-city */]);
// Classes that mark a single structure or something that is not a settlement.
const NOT_A_CITY = new Set([
  'Q4989906' /* monument */, 'Q16970' /* church building */, 'Q23413' /* castle */, 'Q57821' /* fortification */,
  'Q35112127' /* historic building */, 'Q44539' /* temple */, 'Q179700' /* statue */, 'Q35509' /* cave */,
  'Q34023' /* tumulus */, 'Q170980' /* obelisk */, 'Q1190554' /* occurrence */, 'Q11424' /* film */, 'Q4167410' /* disambiguation page */,
  'Q532' /* village */, 'Q1529096' /* village of Turkey */, 'Q1147395' /* district of Turkey */, 'Q17051044' /* mahalle */,
]);
// (Class IDs checked against Wikidata labels on 2026-12-18.)

export default {
  questionId: 'yer-antik',
  prompt: 'Türkiye’de bir antik kent söyle.',

  criteria: {
    include: [
      'Bugünkü Türkiye sınırları içinde kalan, Antik Çağ’a (yaklaşık MÖ 3000 – MS 600) ait kent ya da kentsel yerleşim (polis, başkent, liman kenti).',
      'Bugün harabe/ören yeri olarak bilinmesi yeterli; üzerinde modern bir şehir olması geçersiz kılmaz (Bergama, Side).',
    ],
    exclude: [
      'Tek bir yapı ya da anıt (tapınak, kilise, kale, tümülüs, mağara).',
      'Türkiye dışındaki antik kentler.',
      'Yalnızca bugünkü ilçe/köy olarak bilinen, antik kent kimliği olmayan yerler.',
    ],
    nameForms: [
      'Türkçe yerleşik ad ana yazım olur (Efes, Truva); Latince/Yunanca adlar alias (Ephesus, Ephesos, Troia).',
      '“antik kenti” ve “harabeleri” ekleri zaten soru kuralıyla düşüyor.',
    ],
  },

  edgeCases: [
    { id: 'prehistoric', description: 'Çatalhöyük, Göbeklitepe gibi Neolitik yerleşim/höyükler “antik kent” sayılır mı? Bankada Göbeklitepe var, Çatalhöyük yok.', proposed: 'Karar gerekli; ikisine aynı kural uygulanmalı.', status: 'needs-decision' },
    { id: 'medieval', description: 'Ani gibi Orta Çağ kentleri (Antik Çağ sonrası).', proposed: 'Karar gerekli; bankada Ani var.', status: 'needs-decision' },
    { id: 'modern-town-name', description: 'Bergama, Didim, Side gibi adlar aynı zamanda bugünkü ilçe/mahalle.', proposed: 'Antik kent kimliği belgeliyse geçerli.', status: 'proposed' },
  ],

  sources: [
    {
      id: 'wd-ancient-city',
      kind: 'sparql',
      note: 'Wikidata: P31 = antik kent ya da polis, P17 = Türkiye.',
      query: `SELECT DISTINCT ?item ?trLabel ?trTitle ?sitelinks WHERE {
  VALUES ?cls { wd:${ANCIENT_CITY} wd:${POLIS} }
  ?item wdt:P31 ?cls; wdt:P17 wd:${TURKEY}; wikibase:sitelinks ?sitelinks .
  OPTIONAL { ?item rdfs:label ?trLabel FILTER(lang(?trLabel) = "tr") }
  OPTIONAL { ?a schema:about ?item; schema:isPartOf <https://tr.wikipedia.org/>; schema:name ?trTitle }
}`,
    },
    {
      id: 'wd-arch-site',
      kind: 'sparql',
      note: 'Wikidata: P31 = arkeolojik alan, P17 = Türkiye (geniş; tek başına zayıf kanıt).',
      query: `SELECT DISTINCT ?item ?trLabel ?trTitle ?sitelinks WHERE {
  ?item wdt:P31 wd:${ARCH_SITE}; wdt:P17 wd:${TURKEY}; wikibase:sitelinks ?sitelinks .
  OPTIONAL { ?item rdfs:label ?trLabel FILTER(lang(?trLabel) = "tr") }
  OPTIONAL { ?a schema:about ?item; schema:isPartOf <https://tr.wikipedia.org/>; schema:name ?trTitle }
}`,
    },
    {
      id: 'trwiki-category',
      kind: 'category',
      note: 'Türkçe Vikipedi: “Türkiye’deki antik kentler” ve alt kategorileri (2 düzey).',
      category: 'Kategori:Türkiye\'deki antik kentler',
      depth: 2,
    },
  ],

  // The Wikidata archaeological-site class is very broad: keep it only with a Turkish article.
  discoveryFilter: (c) => Boolean(c.sources['wd-ancient-city'] || c.sources['trwiki-category'] || (c.sources['wd-arch-site'] && c.trTitle)),

  assess(c) {
    const evidence = [];
    const hardFails = [];
    const flags = [];
    const classes = new Set(c.classes || []);
    if (c.sources['wd-ancient-city']) evidence.push({ key: 'wd-ancient-city', weight: 0.5, detail: 'Wikidata: antik kent / polis, Türkiye' });
    if (c.sources['wd-arch-site']) evidence.push({ key: 'wd-arch-site', weight: 0.15, detail: 'Wikidata: arkeolojik alan, Türkiye' });
    const cat = c.sources['trwiki-category'];
    if (cat) {
      const w = cat.depth === 0 ? 0.4 : 0.2;
      evidence.push({ key: 'trwiki-category', weight: w, detail: `Türkçe Vikipedi antik kent kategorisi (derinlik ${cat.depth}: ${cat.category})` });
    }
    if (c.trTitle) evidence.push({ key: 'trwiki-article', weight: 0.05, detail: 'Türkçe Vikipedi maddesi var' });
    if (c.trLabel) evidence.push({ key: 'tr-label', weight: 0.05, detail: 'Türkçe etiket var' });
    if (c.isHuman) hardFails.push({ key: 'human', detail: 'Bir kişi, yer değil' });
    if (classes.has(LIST_ARTICLE)) hardFails.push({ key: 'list-article', detail: 'Vikipedi liste maddesi, yer değil' });
    if (c.countries && c.countries.length && !c.countries.includes(TURKEY)) {
      // Ancient sites often carry a historical country (e.g. Ancient Greece). If a Turkish
      // category places it in Turkey, ask a human instead of rejecting it.
      if (cat) flags.push({ key: 'country-mismatch', detail: 'Wikidata ülkesi Türkiye değil ama Türkçe Vikipedi kategorisi Türkiye’de gösteriyor' });
      else hardFails.push({ key: 'outside-turkey', detail: 'Wikidata ülke bilgisi Türkiye değil' });
    }
    const prehistoric = [...classes].filter((x) => PREHISTORIC.has(x));
    if (prehistoric.length) flags.push({ key: 'prehistoric', detail: 'Neolitik yerleşim / höyük: kapsam kararı bekliyor' });
    const notCity = [...classes].filter((x) => NOT_A_CITY.has(x));
    const cityLike = classes.has(ANCIENT_CITY) || classes.has(POLIS);
    if (notCity.length && !cityLike) flags.push({ key: 'not-a-city', detail: `Kent dışı sınıf: ${notCity.map((q) => c.classLabels?.[q] || q).join(', ')}` });
    if (!cityLike && !cat) flags.push({ key: 'weak-class', detail: 'Yalnızca “arkeolojik alan”; kent olduğu doğrulanmalı' });
    return { evidence, hardFails, flags };
  },


  // Review shortlist: Turkish-familiarity inputs (not popularity, not recall).
  shortlist: {
    categories: [{ category: 'Kategori:Türkiye\'deki antik kentler', depth: 2, weight: 1 }],
    facts: {
      note: 'UNESCO Dünya Mirası Listesi’nde olmak (P1435).',
      query: `SELECT ?item ?unesco WHERE { ?item wdt:P1435 wd:Q9259; wdt:P17 wd:Q43 . BIND("UNESCO Dünya Mirası" AS ?unesco) }`,
    },
    domainScore: (f) => (f.unesco ? 1 : 0),
    domainReasons: (f) => (f.unesco ? ['UNESCO Dünya Mirası Listesi’nde'] : []),
  },

  manualLinks: {},
};
