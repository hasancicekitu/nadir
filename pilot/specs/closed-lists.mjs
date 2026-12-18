// Declarative sources for the closed-list completeness audit (pilot/tools/closed-audit.mjs).
//
// One entry per closed question. No per-question code paths in the tool: an entry says
// where the full membership comes from and how a source member is named. Kinds:
//   wikidata  `where` is a SPARQL pattern binding ?item (optionally ?extra, shown in the
//             report). `names(row)` may add spellings (e.g. strip "Büyükşehir Belediyesi").
//             `keep(row)` may filter rows after the query (e.g. plate codes 01–20).
//   none      no usable structured source; `why` and `other` explain what to use instead.
// `automation`: how well the source can maintain this list without manual research:
//   full     the source defines the list; differences are real findings
//   partial  the source covers most of it but needs an editorial rule or cleanup
//   none     needs a different source (official list, editor list, sports database)
// `expected`: the count the question itself states (prompt or info), if any.

const PROVINCE = 'wd:Q48336';
const DISTRICT = 'wd:Q1147395';
const TURKEY = 'wd:Q43';
const stripParen = (s) => (s ? s.replace(/\s*\(.*?\)\s*$/, '').trim() : s);
const provinceByPlate = (plate) => `?prov wdt:P31 ${PROVINCE}; wdt:P395 "${plate}" .`;
const provinces = `?item wdt:P31 ${PROVINCE} . FILTER NOT EXISTS { ?item wdt:P576 [] }`;
const first = (letter) => (row) => (row.trLabel || '').toLocaleUpperCase('tr-TR').startsWith(letter);
const region = (qid) => `${provinces}
  { ?item wdt:P361 wd:${qid} } UNION { wd:${qid} wdt:P527 ?item } UNION { ?item wdt:P706 wd:${qid} }`;
const districts = (plate) => `${provinceByPlate(plate)}
  ?item wdt:P31 ${DISTRICT}; wdt:P131 ?prov . FILTER NOT EXISTS { ?item wdt:P576 [] }`;

export const CLOSED_LISTS = [
  // ---------------------------------------------------------------- provinces
  { questionId: 'il-herhangi', kind: 'wikidata', automation: 'full', expected: 81, where: provinces,
    note: 'Wikidata il sınıfı (Q48336). İl sayısı yasayla değişir; kaynak bunu doğrudan izler.' },
  { questionId: 'il-k', kind: 'wikidata', automation: 'full', where: provinces, keep: first('K'),
    note: 'İl listesinden türetilir (adı K ile başlayanlar); ayrı kaynak gerekmez.' },
  { questionId: 'il-b', kind: 'wikidata', automation: 'full', where: provinces, keep: first('B'),
    note: 'İl listesinden türetilir (adı B ile başlayanlar).' },
  { questionId: 'il-plaka', kind: 'wikidata', automation: 'full', expected: 20, where: `${provinces} ?item wdt:P395 ?extra .`,
    keep: (r) => /^\d+$/.test(r.extra) && Number(r.extra) >= 1 && Number(r.extra) <= 20,
    note: 'Plaka kodu (P395) 01–20.' },
  // Regions: Wikidata barely links provinces to geographic regions (checked: 1–4 links per
  // region), so the query only documents the gap. The lists are static (1941 regions).
  { questionId: 'il-karadeniz', kind: 'wikidata', automation: 'none', where: region('Q155533'),
    note: 'Wikidata il → coğrafi bölge ilişkisini neredeyse hiç tutmuyor (sorgu bunu gösteriyor). Bölgeler 1941’den beri sabit; birkaç il iki bölgeye yayılır, hangi bölgeye sayılacağı editoryal kural (genelde il merkezi). Kaynak: tek seferlik editör listesi + trwiki bölge maddeleri; düzenli bakım gerekmez.' },
  { questionId: 'il-ege', kind: 'wikidata', automation: 'none', where: region('Q155564'), note: 'Aynı durum: Wikidata’da ilişki yok; sabit editör listesi.' },
  { questionId: 'il-dogu', kind: 'wikidata', automation: 'none', where: region('Q155542'), note: 'Aynı durum: Wikidata’da ilişki yok; sabit editör listesi.' },
  { questionId: 'il-icanadolu', kind: 'wikidata', automation: 'none', where: region('Q155526'), note: 'Aynı durum: Wikidata’da ilişki yok; sabit editör listesi.' },
  { questionId: 'il-sinir', kind: 'wikidata', automation: 'partial',
    where: `${provinces} ?item wdt:P47 ?x . ?x wdt:P17 ?c . FILTER(?c != ${TURKEY}) ?c rdfs:label ?extra FILTER(lang(?extra)="tr")`,
    note: '“Komşu” (P47) ilişkisi Wikidata’da eksik ya da fazla girilebiliyor; resmî sınır listesiyle doğrulanmalı.' },
  { questionId: 'il-buyuksehir', kind: 'wikidata', automation: 'full', expected: 30,
    where: '?item wdt:P31 wd:Q2716259 . FILTER NOT EXISTS { ?item wdt:P576 [] }',
    names: (r) => [r.trLabel, r.trTitle].filter(Boolean).map((s) => stripParen(s).replace(/\s*Büyükşehir Belediyesi$/i, '')),
    note: 'Büyükşehir belediyesi sınıfı (Q2716259); ad “… Büyükşehir Belediyesi” ekinden ayıklanır.' },
  { questionId: 'il-kiyi', kind: 'wikidata', automation: 'partial',
    where: `${provinces} VALUES ?sea { wd:Q34575 wd:Q4918 } ?item wdt:P206 ?sea . ?sea rdfs:label ?extra FILTER(lang(?extra)="tr")`,
    note: 'Kıyı (P206) illerde tutarsız girilir; kıyı şeridi verisi (ör. OpenStreetMap) ya da editör listesiyle doğrulanmalı.' },

  // ---------------------------------------------------------------- districts
  { questionId: 'ilce-istanbul', kind: 'wikidata', automation: 'full', expected: 39, where: districts('34'), note: 'İlçe sınıfı (Q1147395), il = İstanbul (plaka 34).' },
  { questionId: 'ilce-ankara', kind: 'wikidata', automation: 'full', expected: 25, where: districts('06'), note: 'İl = Ankara (06).' },
  { questionId: 'ilce-izmir', kind: 'wikidata', automation: 'full', expected: 30, where: districts('35'), note: 'İl = İzmir (35).' },
  { questionId: 'ilce-antalya', kind: 'wikidata', automation: 'full', expected: 19, where: districts('07'), note: 'İl = Antalya (07).' },
  { questionId: 'ilce-mugla', kind: 'wikidata', automation: 'full', expected: 13, where: districts('48'), note: 'İl = Muğla (48).' },
  { questionId: 'ilce-bursa', kind: 'wikidata', automation: 'full', expected: 17, where: districts('16'), note: 'İl = Bursa (16).' },

  // ---------------------------------------------------------------- places, history
  { questionId: 'yer-unesco', kind: 'wikidata', automation: 'partial', expected: 21,
    where: `?item wdt:P1435 wd:Q9259; wdt:P17 ${TURKEY}; wdt:P757 ?extra . FILTER(!CONTAINS(STR(?extra), "-"))`,
    note: 'Dünya Mirası (P1435) + UNESCO alan kimliği (P757, bileşen alanlar hariç). Yeni alanlar yılda bir eklenir. Bankadaki “bir alan = bir cevap + bileşen adları yazım” kuralı editoryal.' },
  { questionId: 'tarih-padisah', kind: 'wikidata', automation: 'full', expected: 36, where: '?item wdt:P39 wd:Q15315411 .',
    note: 'Pozisyon: Osmanlı padişahı (Q15315411). Sabit liste; sıra sayılı adlar oyunun kurallarıyla eşleşir.' },
  { questionId: 'tarih-cumhurbaskani', kind: 'wikidata', automation: 'full',
    where: `?item p:P39 ?st . ?st ps:P39 wd:Q1922067 . OPTIONAL { ?st pq:P580 ?extra }`,
    note: 'Pozisyon: Türkiye Cumhurbaşkanı (Q1922067). Vekâleten görev yapanların sayılıp sayılmayacağı soru kuralı.' },
  { questionId: 'tarih-basbakan', kind: 'wikidata', automation: 'full',
    where: `?item p:P39 ?st . ?st ps:P39 wd:Q2430415; pq:P580 ?extra . FILTER(?extra >= "1923-10-29"^^xsd:dateTime && ?extra <= "2018-07-09"^^xsd:dateTime)`,
    note: 'Pozisyon: Türkiye Başbakanı (Q2430415), başlangıç 1923–2018. Sabit liste.' },
  { questionId: 'tarih-selcuklu', kind: 'wikidata', automation: 'partial',
    where: '{ ?item wdt:P39 wd:Q28477721 } UNION { ?item wdt:P39 wd:Q28478595 }',
    note: 'Büyük Selçuklu sultanı (Q28477721) + Anadolu (Rum) Selçuklu sultanı (Q28478595). Soru aynı adlı hükümdarları tek cevap sayıyor (editoryal birleştirme); Tuğrul/Çağrı Bey gibi “bey” unvanlılar pozisyonda olmayabilir.' },

  // ---------------------------------------------------------------- works, music, sport
  { questionId: 'edb-sabahattinali', kind: 'wikidata', automation: 'partial', where: '?item wdt:P50 wd:Q982838 . OPTIONAL { ?item wdt:P31 ?t . ?t rdfs:label ?extra FILTER(lang(?extra)="tr") }',
    note: 'Yazar (P50) = Sabahattin Ali. Wikidata’da öykü ve şiir kitapları eksik olabilir; tür (roman/öykü) soru kuralı.' },
  { questionId: 'edb-pamuk', kind: 'wikidata', automation: 'full', where: '?item wdt:P50 wd:Q241248 . OPTIONAL { ?item wdt:P31 ?t . ?t rdfs:label ?extra FILTER(lang(?extra)="tr") }',
    note: 'Yazar (P50) = Orhan Pamuk. Soru yalnız romanları istiyor; deneme/anı kitapları ayıklanmalı. Yeni roman çıkınca liste büyür.' },
  { questionId: 'muz-eurovision', kind: 'wikidata', automation: 'partial',
    where: `?ed wdt:P179 wd:Q276 ; wdt:P585 ?d . FILTER(YEAR(?d) >= 1975 && YEAR(?d) <= 2012) BIND(YEAR(?d) AS ?extra)
  { ?item wdt:P1344 ?ed . { ?item wdt:P495 ${TURKEY} } UNION { ?item wdt:P27 ${TURKEY} } }
  UNION { ?s wdt:P1344 ?ed ; wdt:P495 ${TURKEY} ; wdt:P175 ?item . }`,
    note: 'Katılım (P1344) yarışma edisyonuna (P179 = Eurovision) bağlı; Wikidata’da bazen icracı, bazen şarkı katılımcı olarak giriliyor, ikisi de sorgulanıyor. Kapsam eksik; resmî katılım listesi (EBU / eurovision.tv) ya da trwiki “Türkiye’nin Eurovision katılımları” maddesiyle tamamlanmalı. Türkiye 2013’ten beri katılmıyor; liste fiilen sabit.' },
  { questionId: 'spor-nba', kind: 'wikidata', automation: 'full',
    where: `?item wdt:P31 wd:Q5; wdt:P54 ?team . ?team wdt:P118 wd:Q155223 . { ?item wdt:P27 ${TURKEY} } UNION { ?item wdt:P1532 ${TURKEY} }`,
    note: 'NBA takımında oynamış (P54 → P118 NBA), vatandaşlık ya da spor vatandaşlığı Türkiye. Yeni oyuncular her sezon eklenir; draft edilip oynamayanlar ayıklanmalı.' },
  { questionId: 'spor-dal', kind: 'none', automation: 'none',
    why: 'Wikidata’da olimpiyat madalyaları spor dalına göre tutarlı biçimde yok.',
    other: 'IOC / Olympedia madalya tabloları ya da Vikipedi “Türkiye olimpiyatlarda” liste maddesi; her yaz oyunlarından sonra editör kontrolü.' },
  { questionId: 'mutfak-bakliyat', kind: 'none', automation: 'none',
    why: '“Bakliyat” bir mutfak kategorisi, botanik bir sınıf değil (yer fıstığı baklagil ama bakliyat sayılmayabilir); Wikidata’da bu anlamda bir sınıf yok.',
    other: 'Editör listesi (TS bakliyat standartları, TMO/ticaret sınıflandırması); kapalı liste yerine derlenmiş liste olarak düşünülebilir.' },
  { questionId: 'gun-bayram', kind: 'none', automation: 'none',
    why: 'Resmî tatiller kanunla belirlenir; Wikidata’daki tatil öğeleri ülke bağlamı ve resmî/geleneksel ayrımı için güvenilir değil.',
    other: '2429 sayılı Ulusal Bayram ve Genel Tatiller Hakkında Kanun; değişiklik olduğunda editör günceller. Arife (yarım gün) gibi sınır durumlar soru kuralı.' },
];
