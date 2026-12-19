// Batch definition: Task 5 answer-bank expansion (V0.2). One entry per existing bank question.
// `node pipeline/tools/gen-batch.mjs expansion-v1` writes pipeline/questions/<id>.json from it,
// copying prompt, setType and pattern from the bank so the config can never drift from it.
// Every discovery source is a Wikidata statement match (role verify); filters keep the pool to
// entities with a Turkish Wikipedia article (and, for very large pools, a sitelink floor).

const TR = 'Q43', OTTOMAN = 'Q12560';
const is = (cls) => ({ p: 'P31', via: { p: 'P279*', v: cls } });
const sub = (cls) => ({ p: 'P279', via: { p: 'P279*', v: cls } });
const wd = (id, match, extra = {}) => ({ id, adapter: 'wikidata', role: 'verify', weight: 0.8, requireArticle: 'trwiki', match, ...extra });
const isa = (id, any, label) => ({ id, rule: 'isa', any, onFail: 'reject', onMissing: 'review', label });
const alive = { id: 'alive', rule: 'max', path: 'facts.died', max: 0, onFail: 'reject', onMissing: 'ignore', label: 'Yaşıyor (ölüm tarihi yok)' };
const bornFrom = (y) => ({ id: `born-from-${y}`, rule: 'min', path: 'facts.born', min: y, onFail: 'reject', onMissing: 'review', label: `${y} ve sonrası doğumlu` });
const bornUntil = (y) => ({ id: `born-until-${y}`, rule: 'max', path: 'facts.born', max: y, onFail: 'reject', onMissing: 'review', label: `${y} ve öncesi doğumlu` });
// Occupation value sets (explicit lists: a P279* path on a P106 statement times out on WDQS).
const ACTOR = ['Q33999', 'Q10800557', 'Q10798782', 'Q2405480', 'Q2259451'];
const FILM_ACTOR = ['Q10800557', 'Q33999'];
const DIRECTOR = ['Q2526255', 'Q3455803', 'Q2059704'];
// Someone famous mainly for something else (a singer with one film role, a footballer in a
// cameo) is not an obvious answer to an actor question: such candidates wait for review.
const OTHER_FAME = ['Q177220', 'Q488205', 'Q937857', 'Q2526255', 'Q82955', 'Q2252262'];
const otherFame = (list) => ({ id: 'mainly-known-otherwise', rule: 'isa', path: 'facts.occupations', none: list, onFail: 'review', onMissing: 'ignore', label: 'Başka bir alanla tanınıyor olabilir (şarkıcı, futbolcu, yönetmen, siyasetçi)' });
// Writers: modern citizenship of another state (an Egyptian author who also wrote in Turkish) and
// people known first for rule or politics wait for review; Ottoman-era poets stay eligible.
const FOREIGN_STATES = ['Q79', 'Q858', 'Q796', 'Q822', 'Q794', 'Q851', 'Q41', 'Q227'];
const notForeign = { id: 'not-foreign-national', rule: 'isa', path: 'facts.citizenship', none: FOREIGN_STATES, onFail: 'review', onMissing: 'ignore', label: 'Başka bir devletin yazarı değil' };
const WRITER_OTHER_FAME = ['Q82955', 'Q116', 'Q189290', 'Q177220', 'Q33999', 'Q937857'];
const reviewUnless = (id, kinds, label) => ({ id, rule: 'isa', any: kinds, onFail: 'review', onMissing: 'review', label });
const namePattern = (id, pattern, label) => ({ id, rule: 'pattern', path: 'names.display', pattern, onFail: 'review', onMissing: 'review', label });
// Wikidata sometimes types a plain as a mountain or a peninsula as an island: the name decides review.
const notLandformName = namePattern('landform-name', '^(?!.*(düzlüğü|ovası|yarımadası|burnu|havalimanı|,)).*$', 'Adı ova, yarımada, burun ya da havalimanı adı değil');
const men = { id: 'men-only', rule: 'equals', path: 'facts.sex', value: 'Q6581097', onFail: 'reject', onMissing: 'review', label: 'Erkek futbolu (kadın futbolu kapsam dışı)' };

export default {
  id: 'expansion-v1',
  questions: [
    // ---------------------------------------------------------------- sports
    { id: 'spor-hoca', profile: 'person', sources: [wd('wd-coach', [{ p: 'P106', v: 'Q628099' }, { p: 'P27', v: TR }], { minSitelinks: 3 })], rules: [men] },
    { id: 'spor-tesis', profile: 'place', sources: [wd('wd-football-venue', [is('Q1154710'), { p: 'P17', v: TR }])], rules: [isa('is-venue', ['stadium', 'sportsVenue'], 'Stadyum')] },
    // ---------------------------------------------------------------- music
    // singer / musician occupation is checked by the musical-artist profile rule, not in the query
    { id: 'muz-pop', profile: 'musical-artist', sources: [wd('wd-pop', [{ p: 'P27', v: TR }, { p: 'P136', via: { p: 'P279*', v: 'Q37073' } }])] },
    { id: 'muz-rock', profile: 'musical-artist', sources: [
      wd('wd-rock-person', [{ p: 'P27', v: TR }, { p: 'P136', via: { p: 'P279*', v: 'Q11399' } }]),
      wd('wd-rock-group', [{ p: 'P495', v: TR }, { p: 'P136', via: { p: 'P279*', v: 'Q11399' } }]),
    ] },
    { id: 'muz-rap', profile: 'musical-artist', sources: [
      wd('wd-rap-person', [{ p: 'P27', v: TR }, { p: 'P136', via: { p: 'P279*', v: 'Q11401' } }]),
      wd('wd-rap-group', [{ p: 'P495', v: TR }, { p: 'P136', via: { p: 'P279*', v: 'Q11401' } }]),
    ] },
    // ---------------------------------------------------------------- cinema and television
    { id: 'sin-oyuncu', profile: 'person', sources: [wd('wd-actor', [{ p: 'P27', v: TR }, { p: 'P106', values: ACTOR }], { minSitelinks: 4 })], rules: [alive, bornFrom(1950), otherFame(OTHER_FAME)] },
    { id: 'sin-yesilcam', profile: 'person', sources: [wd('wd-film-actor', [{ p: 'P27', v: TR }, { p: 'P106', values: FILM_ACTOR }], { minSitelinks: 3 })], rules: [bornFrom(1895), bornUntil(1955), otherFame(['Q937857', 'Q82955']),
      { id: 'yesilcam-generation', rule: 'max', path: 'facts.born', max: 1945, onFail: 'review', onMissing: 'review', label: 'Yeşilçam kuşağı (1945 ve öncesi doğumlu; sonrası incelemede)' }] },
    { id: 'sin-yonetmen', profile: 'person', sources: [wd('wd-director', [{ p: 'P27', v: TR }, { p: 'P106', values: DIRECTOR }], { minSitelinks: 3 })], rules: [otherFame(['Q177220', 'Q488205', 'Q937857', 'Q82955', 'Q2252262'])] },
    { id: 'sin-film', profile: 'film', sources: [wd('wd-tr-film', [is('Q11424'), { p: 'P495', v: TR }], { minSitelinks: 4 })] },
    { id: 'sin-dizi', profile: 'work', sources: [wd('wd-tr-series', [is('Q5398426'), { p: 'P495', v: TR }], { minSitelinks: 3 })], rules: [isa('is-series', ['tvSeries'], 'Televizyon dizisi')] },
    // ---------------------------------------------------------------- history
    { id: 'tarih-savas', profile: 'event', sources: [wd('wd-battle', [is('Q178561'), { p: 'P710', values: [OTTOMAN, TR] }], { minSitelinks: 4 })], rules: [isa('is-battle', ['battle', 'siege', 'war'], 'Savaş ya da muharebe')] },
    { id: 'tarih-antlasma', profile: 'event', sources: [wd('wd-treaty', [is('Q131569'), { p: 'P1891', values: [OTTOMAN, TR] }])], rules: [isa('is-treaty', ['treaty', 'peaceTreaty'], 'Antlaşma')] },
    // ---------------------------------------------------------------- literature
    { id: 'edb-sair', profile: 'person', sources: [wd('wd-poet', [{ p: 'P106', v: 'Q49757' }, { p: 'P1412', v: 'Q256' }, { p: 'P27', values: [TR, OTTOMAN] }], { minSitelinks: 3 })], rules: [notForeign, otherFame(WRITER_OTHER_FAME)] },
    { id: 'edb-romanci', profile: 'person', sources: [wd('wd-novelist', [{ p: 'P106', v: 'Q6625963' }, { p: 'P1412', v: 'Q256' }, { p: 'P27', values: [TR, OTTOMAN] }])], rules: [notForeign, otherFame(WRITER_OTHER_FAME)] },
    { id: 'edb-roman', profile: 'work', sources: [wd('wd-tr-novel', [{ p: 'P31', v: 'Q7725634' }, { p: 'P136', via: { p: 'P279*', v: 'Q8261' } }, { p: 'P407', v: 'Q256' }])], rules: [isa('is-literary', ['literaryWork'], 'Edebi eser')] },
    // ---------------------------------------------------------------- geography and places
    { id: 'doga-gol', profile: 'place', sources: [wd('wd-lake', [is('Q23397'), { p: 'P17', v: TR }])], rules: [isa('is-lake', ['lake', 'reservoir'], 'Göl')] },
    { id: 'doga-dag', profile: 'place', sources: [wd('wd-mountain', [is('Q8502'), { p: 'P17', v: TR }])], rules: [isa('is-mountain', ['mountain', 'volcano'], 'Dağ'),
      { id: 'not-plain', rule: 'isa', none: ['plain', 'cape', 'peninsula'], onFail: 'review', onMissing: 'ignore', label: 'Ova, burun ya da yarımada değil' }, notLandformName] },
    { id: 'doga-ada', profile: 'place', sources: [wd('wd-island', [is('Q23442'), { p: 'P17', v: TR }])], rules: [isa('is-island', ['island'], 'Ada'),
      { id: 'natural-island', rule: 'isa', none: ['airport', 'peninsula', 'cape', 'settlement'], onFail: 'review', onMissing: 'ignore', label: 'Havalimanı, yarımada, burun ya da yerleşim değil' }, notLandformName] },
    { id: 'doga-selale', profile: 'place', sources: [wd('wd-waterfall', [is('Q34038'), { p: 'P17', v: TR }])], rules: [isa('is-waterfall', ['waterfall'], 'Şelale')] },
    { id: 'doga-kanyon', profile: 'place', sources: [wd('wd-canyon', [is('Q150784'), { p: 'P17', v: TR }]), wd('wd-cave', [is('Q35509'), { p: 'P17', v: TR }])], rules: [isa('is-canyon-cave', ['canyon', 'cave'], 'Kanyon ya da mağara')] },
    { id: 'doga-park', profile: 'place', sources: [wd('wd-national-park', [is('Q46169'), { p: 'P17', v: TR }])], rules: [isa('is-park', ['nationalPark'], 'Millî park')] },
    { id: 'yer-antik', profile: 'place', sources: [wd('wd-ancient-city', [is('Q15661340'), { p: 'P17', v: TR }], { minSitelinks: 4 })], rules: [isa('is-ancient', ['ancientCity', 'archaeologicalSite'], 'Antik kent'),
      { id: 'not-modern-place', rule: 'isa', none: ['island'], onFail: 'review', onMissing: 'ignore', label: 'Ada değil (adanın kendisi antik kent cevabı sayılmaz)' }] },
    { id: 'yer-cami', profile: 'place', sources: [wd('wd-istanbul-mosque', [is('Q32815'), { p: 'P131', via: { p: 'P131*', v: 'Q406' } }])], rules: [isa('is-mosque', ['mosque'], 'Cami')] },
    // ---------------------------------------------------------------- brands and everyday culture
    { id: 'gun-universite', profile: 'organization', sources: [wd('wd-university', [is('Q3918'), { p: 'P17', v: TR }])], rules: [isa('is-university', ['university', 'higherEducation'], 'Üniversite'),
      namePattern('university-name', '(üniversite|enstitü|university)', 'Adında üniversite ya da enstitü geçiyor'),
      { id: 'whole-university', rule: 'isa', none: ['faculty', 'academicDepartment', 'conservatory', 'vocationalSchool', 'militaryAcademy'], onFail: 'review', onMissing: 'ignore', label: 'Fakülte, meslek yüksekokulu ya da askerî okul değil' }] },
    { id: 'gun-kanal', profile: 'organization', sources: [wd('wd-tv-channel', [is('Q2001305'), { p: 'P17', v: TR }])], rules: [isa('is-channel', ['tvChannel'], 'Televizyon kanalı')] },
    { id: 'gun-gazete', profile: 'organization', sources: [wd('wd-newspaper', [is('Q11032'), { p: 'P17', v: TR }])], rules: [isa('is-newspaper', ['newspaper'], 'Gazete')] },
    { id: 'gun-banka', profile: 'organization', sources: [wd('wd-bank', [is('Q22687'), { p: 'P17', v: TR }])], rules: [isa('is-bank', ['bank'], 'Banka')] },
    { id: 'gun-market', profile: 'organization', sources: [wd('wd-retail-chain', [is('Q507619'), { p: 'P17', v: TR }]), wd('wd-supermarket-chain', [is('Q18043413'), { p: 'P17', v: TR }])], rules: [isa('is-retail', ['retailChain', 'supermarketChain'], 'Market zinciri'), reviewUnless('is-grocery', ['supermarketChain'], 'Gıda marketi zinciri (giyim, yapı market, akaryakıt, restoran değil)')] },
    // ---------------------------------------------------------------- food
    { id: 'mutfak-tatli', profile: 'dish', sources: [wd('wd-dessert-inst', [is('Q182940'), { p: 'P495', v: TR }]), wd('wd-dessert-sub', [sub('Q182940'), { p: 'P495', v: TR }])] },
    { id: 'mutfak-corba', profile: 'dish', sources: [wd('wd-soup-inst', [is('Q41415'), { p: 'P495', v: TR }]), wd('wd-soup-sub', [sub('Q41415'), { p: 'P495', v: TR }])] },
    { id: 'mutfak-peynir', profile: 'dish', sources: [wd('wd-cheese-inst', [is('Q10943'), { p: 'P495', v: TR }]), wd('wd-cheese-sub', [sub('Q10943'), { p: 'P495', v: TR }])] },
    { id: 'mutfak-kebap', profile: 'dish', sources: [wd('wd-kebab-inst', [is('Q179010'), { p: 'P495', v: TR }]), wd('wd-kebab-sub', [sub('Q179010'), { p: 'P495', v: TR }])] },
    { id: 'mutfak-borek', profile: 'dish', sources: [wd('wd-borek-inst', [is('Q8196212')]), wd('wd-borek-sub', [sub('Q8196212')])] },
  ],
};
