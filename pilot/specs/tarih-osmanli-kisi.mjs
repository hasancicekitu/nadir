// Pilot spec: tarih-osmanli-kisi — "Padişah olmayan ünlü bir Osmanlı söyle."

const OTTOMAN_EMPIRE = 'Q12560';
const TURKEY = 'Q43';
const OTTOMAN_SULTAN = 'Q15315411'; // position: sultan of the Ottoman Empire

// Discovery threshold: the base set has ~16k people, most of them obscure.
// "ünlü" is judged later by recall signals; this only keeps the review load sane.
const MIN_SITELINKS = 5;

export default {
  questionId: 'tarih-osmanli-kisi',
  prompt: 'Padişah olmayan ünlü bir Osmanlı söyle.',

  criteria: {
    include: [
      'Hayatının ve tanınmasının önemli kısmı Osmanlı Devleti döneminde (1299–1922) geçen, Osmanlı tebaası kişi.',
      'Sadrazamlar, paşalar, denizciler, sanatçılar, bilim insanları, valide/hanım sultanlar, şehzadeler.',
      '“Ünlü” şartı geçerlilik değil, hatırlanma meselesidir: geçerli ama az bilinen kişi düşük katmanda kabul edilir.',
    ],
    exclude: [
      'Osmanlı padişahları (tahta çıkmış 36 hükümdar).',
      'Osmanlı tebaası olmayan çağdaşlar (ör. Safevî, Memlük, Avrupalı kişiler).',
    ],
    nameForms: [
      'Bilinen ad (Mimar Sinan, Piri Reis); unvanlı ve unvansız yazımlar alias (Sokullu Mehmed Paşa | Sokullu).',
      'Mehmed/Mehmet, Ahmed/Ahmet gibi yazım farkları alias olarak eklenir.',
    ],
  },

  edgeCases: [
    { id: 'pre-ottoman', description: 'Devlet kurulmadan önce ya da kuruluş sırasında yaşayanlar (Şeyh Edebali; Yunus Emre’yi Wikidata Osmanlı tebaası gösteriyor).', proposed: 'Karar gerekli.', status: 'needs-decision' },
    { id: 'republic-era', description: 'Osmanlı’da doğup asıl ününü Cumhuriyet döneminde kazananlar (Atatürk, İnönü, Mehmet Âkif).', proposed: 'Karar gerekli; Kurtuluş Savaşı sorusuyla çakışma var.', status: 'needs-decision' },
    { id: 'dynasty', description: 'Tahta çıkmamış hanedan üyeleri (şehzadeler, Cem Sultan, Mihrimah Sultan).', proposed: 'Geçerli (padişah değiller).', status: 'proposed' },
  ],

  sources: [
    {
      id: 'wd-ottoman-subject',
      kind: 'sparql',
      note: 'Wikidata: P27 (vatandaşlık) = Osmanlı İmparatorluğu, P31 = insan.',
      query: `SELECT ?item ?trLabel ?trTitle ?sitelinks WHERE {
  ?item wdt:P27 wd:${OTTOMAN_EMPIRE}; wdt:P31 wd:Q5; wikibase:sitelinks ?sitelinks .
  OPTIONAL { ?item rdfs:label ?trLabel FILTER(lang(?trLabel) = "tr") }
  OPTIONAL { ?a schema:about ?item; schema:isPartOf <https://tr.wikipedia.org/>; schema:name ?trTitle }
}`,
    },
    {
      id: 'wd-sultan',
      kind: 'sparql',
      note: 'Wikidata: P39 (görev) = Osmanlı padişahı. Bunlar elenir.',
      query: `SELECT ?item ?trLabel ?trTitle ?sitelinks WHERE {
  ?item wdt:P39 wd:${OTTOMAN_SULTAN}; wikibase:sitelinks ?sitelinks .
  OPTIONAL { ?item rdfs:label ?trLabel FILTER(lang(?trLabel) = "tr") }
  OPTIONAL { ?a schema:about ?item; schema:isPartOf <https://tr.wikipedia.org/>; schema:name ?trTitle }
}`,
      linkOnly: true, // never a candidate by itself; only marks others
    },
  ],

  // Wikidata's "Ottoman subject" (P27) also covers Balkan and Arab national figures
  // (Vasil Levski, Karađorđe, Muhammad Abduh) whom players would not call "an Ottoman".
  // It cannot carry batch approval: every candidate of this question is reviewed one by one.
  maxBand: 'medium',

  discoveryFilter: (c) => Boolean(c.sources['wd-ottoman-subject'] && c.trTitle && c.sitelinks >= MIN_SITELINKS),

  assess(c) {
    const evidence = [];
    const hardFails = [];
    const flags = [];
    if (c.sources['wd-ottoman-subject']) evidence.push({ key: 'wd-ottoman', weight: 0.6, detail: 'Wikidata: Osmanlı tebaası, insan' });
    if (c.sources['wd-sultan']) hardFails.push({ key: 'sultan', detail: 'Wikidata: Osmanlı padişahı' });
    if (c.trTitle) evidence.push({ key: 'trwiki-article', weight: 0.25, detail: 'Türkçe Vikipedi maddesi var' });
    if (c.trLabel) evidence.push({ key: 'tr-label', weight: 0.05, detail: 'Türkçe etiket var' });
    if (c.sitelinks >= 20) evidence.push({ key: 'sitelinks-20', weight: 0.1, detail: `${c.sitelinks} dilde madde` });
    if (!c.isHuman) hardFails.push({ key: 'not-human', detail: 'Wikidata’da insan (Q5) değil' });
    if (c.born != null && c.born < 1280) flags.push({ key: 'pre-ottoman', detail: `Doğum ${c.born}: kuruluş öncesi` });
    const republic = (c.countries || []).includes(TURKEY) || (c.died != null && c.died > 1930);
    if (republic) flags.push({ key: 'republic-era', detail: `Cumhuriyet dönemiyle örtüşüyor${c.died ? ` (ölüm ${c.died})` : ''}` });
    // Wikidata marks everyone born in Ottoman lands as an Ottoman subject (Mother Teresa,
    // Ben-Gurion, Kavafis). A second, non-Turkish citizenship means a human must judge
    // whether the person is known "as an Ottoman".
    const others = (c.countries || []).filter((x) => x !== OTTOMAN_EMPIRE && x !== TURKEY);
    if (others.length) flags.push({ key: 'other-citizenship', detail: `Başka vatandaşlık: ${others.slice(0, 3).map((x) => c.classLabels?.[x] || x).join(', ')}` });
    return { evidence, hardFails, flags };
  },


  // Review shortlist: Turkish-familiarity inputs (not popularity, not recall).
  // Membership in Ottoman-specific Turkish Wikipedia categories is a judgement by
  // Turkish editors that the person belongs to Ottoman history.
  shortlist: {
    categories: [
      'Osmanlı sadrazamları', 'Kaptan-ı deryalar', 'Osmanlı mimarları', 'Valide sultanlar', 'Haseki sultanlar',
      'Osmanlı denizcileri', 'Osmanlı paşaları', 'Osmanlı şehzadeleri', 'Osmanlı şairleri', 'Divan edebiyatı şairleri',
      'Osmanlı bilim insanları', 'Osmanlı hattatları', 'Osmanlı bestecileri', 'Osmanlı tarihçileri', 'Osmanlı ressamları',
      'Osmanlı coğrafyacıları', 'Osmanlı kadınları', 'Osmanlı yazarları', 'Osmanlı askerleri', 'Osmanlı mutasavvıfları',
    ].map((c) => ({ category: `Kategori:${c}`, depth: 0, weight: 1 })),
    facts: null,
    // Core era: lived and died within the Ottoman state (1280–1922).
    domainScore: (f, ctx, c) => (c.died != null && c.died <= 1922 && (c.born == null || c.born >= 1280) ? 1 : 0.3),
    domainReasons: (f, c) => (c.died != null && c.died <= 1922 && (c.born == null || c.born >= 1280) ? [`Osmanlı döneminde yaşadı (${c.born ?? '?'}–${c.died})`] : []),
  },

  manualLinks: {},
};
