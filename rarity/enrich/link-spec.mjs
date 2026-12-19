// Question-specific entity linking rules for the whole bank. Configuration only: it says what
// KIND of thing a valid answer is, never which item an answer must link to.
//
//   classes   allowed Wikidata classes (an item must be an instance of one, via P31/P279*)
//   context   soft evidence used to rank type-valid candidates:
//               country      P17 / P495 equals this item (places, brands, works)
//               citizenship  P27 equals one of these (people)
//               occupations  P106 is (a subclass of) one of these (people)
//               admin        a P131 label starts with this text (districts of a province)
//   variants  extra label forms tried besides the text and its aliases ({x} = answer text)
//   prefer    classes that count as one more piece of context (e.g. ancient city for ancient sites)
//   exclude   classes never acceptable for this question (on top of EXCLUDED_CLASSES)
//   dish      { words, classes }: when the answer text lacks the dish word ("Mercimek" for a soup),
//             a match on the bare text names an ingredient; it counts only if that item is itself
//             of one of these classes. Matches through the variants ("Mercimek çorbası") are kept.
//             List mutated stems too (börek -> böreği). Untyped sole matches are left to the untyped rule.
//   profile   rarity-engine profile used for the question
// Every class id below was checked against its live Wikidata label (see enrichment report).

const C = {
  human: 'Q5', province: 'Q48336', district: 'Q1147395', settlement: 'Q486972', admin: 'Q56061', territory: 'Q15642541',
  neighbourhood: 'Q123705', geoloc: 'Q2221906', location: 'Q17334923', feature: 'Q618123', landform: 'Q271669', water: 'Q15324',
  building: 'Q41176', attraction: 'Q570116', archaeo: 'Q839954', whs: 'Q9259', ancientCity: 'Q15661340', histRegion: 'Q1620908',
  river: 'Q4022', watercourse: 'Q355304', lake: 'Q23397', mountain: 'Q8502', range: 'Q46831', island: 'Q23442', park: 'Q46169',
  canyon: 'Q150784', cave: 'Q35509', waterfall: 'Q34038', mosque: 'Q32815',
  taxon: 'Q16521', fruit: 'Q1364', tree: 'Q10884', flower: 'Q506', food: 'Q2095', dish: 'Q746549', drink: 'Q40050', cheese: 'Q10943',
  spice: 'Q42527', herb: 'Q207123', product: 'Q2424752',
  battle: 'Q178561', war: 'Q198', occurrence: 'Q1190554', treaty: 'Q131569', statute: 'Q820655', reform: 'Q900406', law: 'Q7748',
  histCountry: 'Q3024240', state: 'Q7275', empire: 'Q48349', dynasty: 'Q164950', country: 'Q6256', formerEntity: 'Q15893266',
  litWork: 'Q7725634', writtenWork: 'Q47461344', book: 'Q571', creative: 'Q17537576', novel: 'Q8261', shortStory: 'Q49084',
  litMovement: 'Q3326717', artGenre: 'Q1792379',
  fictional: 'Q95074', fictionalEntity: 'Q14897293', fictionalHuman: 'Q15632617', animatedChar: 'Q15711870', comic: 'Q1004',
  comicsChar: 'Q1114461', animatedSeries: 'Q581714',
  film: 'Q11424', tvSeries: 'Q5398426', tvProgram: 'Q15416',
  song: 'Q7366', musicalWork: 'Q105543609', single: 'Q134556', instrument: 'Q34379', group: 'Q215380', ensemble: 'Q2088357',
  footballClub: 'Q476028', basketballTeam: 'Q13393265', sportsOrg: 'Q4438121', sport: 'Q349', sportType: 'Q31629', game: 'Q11410',
  activity: 'Q1914636', stadium: 'Q483110', venue: 'Q1076486',
  business: 'Q4830453', organization: 'Q43229', brand: 'Q431289', trademark: 'Q167270', enterprise: 'Q6881511', publicCompany: 'Q891723',
  retailChain: 'Q507619', bank: 'Q22687', tvChannel: 'Q2001305', tvStation: 'Q1616075', broadcaster: 'Q15265344',
  newspaper: 'Q11032', periodical: 'Q1002697', university: 'Q3918', education: 'Q2385804', carModel: 'Q3231690',
  holiday: 'Q1445650', festival: 'Q132241', tradition: 'Q82821', craft: 'Q2207288', art: 'Q735',
};
export const CLASSES = C;
export const TURKEY = 'Q43';
export const OTTOMAN = 'Q12560';
export const TURKEY_NT = 'Q483856'; // Türkiye millî futbol takımı (senior men)
// Never acceptable as an answer entity, whatever the question.
// Railway/metro stations named after a place or person share labels with real answers but are
// never one: disambiguation page, scholarly article, railway station, metro station.
export const EXCLUDED_CLASSES = ['Q4167410', 'Q13442814', 'Q55488', 'Q928830'];
// Excluded only as a DIRECT instance (P31): calendar dates such as "30 Ağustos" are instances of
// "point in time with respect to recurrent timeframe", and holidays descend from that class too.
export const EXCLUDED_DIRECT = ['Q14795564'];

const O = { footballer: 'Q937857', coach: 'Q628099', singer: 'Q177220', musician: 'Q639669', rapper: 'Q2252262', actor: 'Q33999',
  comedian: 'Q245068', director: 'Q2526255', poet: 'Q49757', novelist: 'Q6625963', writer: 'Q36180', politician: 'Q82955',
  scientist: 'Q901', basketball: 'Q3665646', volleyball: 'Q15117302', athlete: 'Q2066131' };

const PLACE = [C.geoloc, C.location, C.feature, C.landform, C.water, C.building, C.attraction, C.archaeo, C.whs, C.ancientCity,
  C.settlement, C.admin, C.territory, C.neighbourhood, C.histRegion];
const FOOD = [C.food, C.dish, C.drink, C.cheese, C.spice, C.herb, C.taxon, C.product];
const ORG = [C.business, C.organization, C.brand, C.trademark, C.enterprise, C.publicCompany, C.retailChain];
const PEOPLE_TR = [TURKEY, OTTOMAN];

const person = (profile, occupations = [], extra = {}) => ({ classes: [C.human], context: { citizenship: PEOPLE_TR, occupations }, profile, ...extra });
const place = (classes, profile, variants = [], { context = {}, ...extra } = {}) => ({ classes, context: { country: TURKEY, ...context }, profile, variants, ...extra });

const SPEC = {
  // provinces and districts
  'il-*': place([C.province], 'place', ['{x} ili']),
  'ilce-istanbul': place([C.district, C.settlement], 'place', ['{x} (İstanbul)', '{x} ilçesi', '{x}, İstanbul'], { context: { admin: 'İstanbul' } }),
  'ilce-ankara': place([C.district, C.settlement], 'place', ['{x} (Ankara)', '{x} ilçesi', '{x}, Ankara'], { context: { admin: 'Ankara' } }),
  'ilce-izmir': place([C.district, C.settlement], 'place', ['{x} (İzmir)', '{x} ilçesi', '{x}, İzmir'], { context: { admin: 'İzmir' } }),
  'ilce-antalya': place([C.district, C.settlement], 'place', ['{x} (Antalya)', '{x} ilçesi', '{x}, Antalya'], { context: { admin: 'Antalya' } }),
  'ilce-mugla': place([C.district, C.settlement], 'place', ['{x} (Muğla)', '{x} ilçesi', '{x}, Muğla'], { context: { admin: 'Muğla' } }),
  'ilce-bursa': place([C.district, C.settlement], 'place', ['{x} (Bursa)', '{x} ilçesi', '{x}, Bursa'], { context: { admin: 'Bursa' } }),
  // places
  'yer-tatil': place([C.settlement, C.admin, C.territory, C.attraction, C.feature, C.landform], 'place'),
  'yer-semt': place([C.neighbourhood, C.settlement, C.admin, C.territory, C.geoloc, C.attraction], 'place', ['{x}, İstanbul'], { context: { admin: 'İstanbul' } }),
  'yer-unesco': place(PLACE, 'place'),
  'yer-antik': place([C.ancientCity, C.archaeo, C.settlement, C.histRegion, C.attraction], 'place', ['{x} Antik Kenti', '{x} antik kenti'], { prefer: [C.ancientCity, C.archaeo] }),
  'yer-cami': place([C.mosque, C.building], 'place', ['{x} Camii'], { context: { admin: 'İstanbul' } }),
  'doga-nehir': place([C.river, C.watercourse], 'place', ['{x} Nehri', '{x} Irmağı', '{x} Çayı']),
  'doga-gol': place([C.lake, C.water], 'place', ['{x} Gölü']),
  'doga-dag': place([C.mountain, C.range, C.landform], 'place', ['{x} Dağı', '{x} Dağları']),
  'doga-ada': place([C.island, C.landform], 'place', ['{x} Adası']),
  'doga-park': place([C.park, C.geoloc], 'place', ['{x} Millî Parkı', '{x} Milli Parkı', '{x} Tarihî Millî Parkı']),
  'doga-kanyon': place([C.canyon, C.cave, C.landform], 'place', ['{x} Kanyonu', '{x} Mağarası']),
  'doga-selale': place([C.waterfall, C.landform], 'place', ['{x} Şelalesi']),
  // nature and food (no country context: species and dishes are not located in a country)
  'doga-hayvan': { classes: [C.taxon], profile: 'nature' },
  'doga-meyve': { classes: [C.taxon, C.fruit, C.food], profile: 'nature' },
  'doga-agac': { classes: [C.taxon, C.tree], profile: 'nature' },
  'doga-cicek': { classes: [C.taxon, C.flower], profile: 'nature' },
  'mutfak-kebap': { classes: FOOD, profile: 'food', variants: ['{x} kebabı', '{x} kebap'], dish: { words: ['kebab', 'kebap'], classes: [C.dish] } },
  'mutfak-corba': { classes: FOOD, profile: 'food', variants: ['{x} çorbası'], dish: { words: ['çorba'], classes: [C.dish] } },
  'mutfak-borek': { classes: FOOD, profile: 'food', variants: ['{x} böreği'], dish: { words: ['börek', 'böreğ'], classes: [C.dish] } },
  'mutfak-kofte': { classes: FOOD, profile: 'food', variants: ['{x} köftesi', '{x} köfte'], dish: { words: ['köfte'], classes: [C.dish] } },
  'mutfak-peynir': { classes: FOOD, profile: 'food', variants: ['{x} peyniri'] },
  'mutfak-dolma': { classes: FOOD, profile: 'food', variants: ['{x} dolması', '{x} sarması'], dish: { words: ['dolma', 'sarma'], classes: [C.dish] } },
  'mutfak-*': { classes: FOOD, profile: 'food' },
  // history
  'tarih-padisah': person('historical', [], { context: { citizenship: [OTTOMAN, TURKEY] } }),
  'tarih-selcuklu': person('historical', [], { context: {} }),
  'tarih-cumhurbaskani': person('historical', [O.politician]),
  'tarih-basbakan': person('historical', [O.politician]),
  'tarih-kurtulus': person('historical'),
  'tarih-osmanli-kisi': person('historical'),
  'tarih-kadin': person('historical'),
  'tarih-devrim': { classes: [C.reform, C.statute, C.law, C.occurrence], profile: 'concept', context: { country: TURKEY } },
  'tarih-devlet': { classes: [C.histCountry, C.state, C.empire, C.dynasty, C.country, C.formerEntity], profile: 'concept', variants: ['{x} Devleti', '{x} İmparatorluğu', '{x} Beyliği', '{x} Kağanlığı', '{x} Hanedanı'] },
  'tarih-savas': { classes: [C.battle, C.war, C.occurrence], profile: 'event', variants: ['{x} Muharebesi', '{x} Savaşı', '{x} Meydan Muharebesi', '{x} Cephesi'] },
  'tarih-antlasma': { classes: [C.treaty, C.statute], profile: 'event', variants: ['{x} Antlaşması', '{x} Barış Antlaşması', '{x} Mütarekesi', '{x} Ateşkes Antlaşması'] },
  // literature
  'edb-sair': person('writer', [O.poet, O.writer]),
  'edb-romanci': person('writer', [O.novelist, O.writer]),
  'edb-divan': person('writer', [O.poet, O.writer]),
  'edb-ozan': person('writer', [O.poet, O.musician, O.writer]),
  'edb-oyku': person('writer', [O.writer, O.novelist]),
  'edb-roman': { classes: [C.litWork, C.writtenWork, C.book, C.novel, C.creative], profile: 'work', context: { country: TURKEY } },
  'edb-sabahattinali': { classes: [C.litWork, C.writtenWork, C.book, C.creative], profile: 'work' },
  'edb-pamuk': { classes: [C.litWork, C.writtenWork, C.book, C.creative], profile: 'work' },
  'edb-yasarkemal': { classes: [C.litWork, C.writtenWork, C.book, C.creative], profile: 'work' },
  'edb-masal': { classes: [C.fictional, C.fictionalEntity, C.fictionalHuman, C.human, C.litWork, C.creative], profile: 'concept' },
  'edb-akim': { classes: [C.litMovement, C.artGenre, C.occurrence], profile: 'concept', variants: ['{x} edebiyatı', '{x} Dönemi'] },
  // screen
  'sin-yesilcam': person('classic-actor', [O.actor]),
  'sin-oyuncu': person('current-actor', [O.actor]),
  'sin-komedyen': person('comedian', [O.comedian, O.actor]),
  'sin-yonetmen': person('director', [O.director]),
  'sin-sunal': { classes: [C.film, C.creative], profile: 'film', context: { country: TURKEY }, variants: ['{x} (film)'] },
  'sin-film': { classes: [C.film, C.creative], profile: 'film', context: { country: TURKEY }, variants: ['{x} (film)'] },
  'sin-dizi': { classes: [C.tvSeries, C.tvProgram, C.creative], profile: 'series', context: { country: TURKEY }, variants: ['{x} (dizi)'] },
  'sin-program': { classes: [C.tvProgram, C.tvSeries, C.creative], profile: 'series', context: { country: TURKEY } },
  'sin-karakter': { classes: [C.fictional, C.fictionalEntity, C.fictionalHuman], profile: 'character' },
  'sin-cizgi': { classes: [C.fictional, C.fictionalEntity, C.animatedChar, C.comicsChar, C.animatedSeries, C.tvProgram, C.tvSeries, C.comic, C.creative], profile: 'character' },
  // music
  'muz-pop': { classes: [C.human, C.group, C.ensemble], context: { citizenship: PEOPLE_TR, country: TURKEY, occupations: [O.singer, O.musician] }, profile: 'musician' },
  'muz-rock': { classes: [C.human, C.group, C.ensemble], context: { citizenship: PEOPLE_TR, country: TURKEY, occupations: [O.musician, O.singer] }, profile: 'musician' },
  'muz-rap': { classes: [C.human, C.group, C.ensemble], context: { citizenship: PEOPLE_TR, country: TURKEY, occupations: [O.rapper, O.musician, O.singer] }, profile: 'musician' },
  'muz-arabesk': { classes: [C.human, C.group, C.ensemble], context: { citizenship: PEOPLE_TR, country: TURKEY, occupations: [O.singer, O.musician] }, profile: 'musician' },
  'muz-sanat': { classes: [C.human, C.group, C.ensemble], context: { citizenship: PEOPLE_TR, country: TURKEY, occupations: [O.singer, O.musician] }, profile: 'musician' },
  'muz-eurovision': { classes: [C.human, C.group, C.ensemble], context: { citizenship: PEOPLE_TR, country: TURKEY, occupations: [O.singer, O.musician] }, profile: 'musician' },
  'muz-manco': { classes: [C.song, C.musicalWork, C.single, C.creative], profile: 'song' },
  'muz-aksu': { classes: [C.song, C.musicalWork, C.single, C.creative], profile: 'song' },
  'muz-tarkan': { classes: [C.song, C.musicalWork, C.single, C.creative], profile: 'song' },
  'muz-turku': { classes: [C.song, C.musicalWork, C.creative], profile: 'song', variants: ['{x} (türkü)'] },
  'muz-calgi': { classes: [C.instrument], profile: 'concept' },
  // sport
  'spor-futbolcu': person('footballer', [O.footballer]),
  'spor-hoca': person('coach', [O.coach, O.footballer]),
  'spor-nba': person('athlete', [O.basketball]),
  'spor-olimpiyat': person('athlete', [O.athlete]),
  'spor-voleybol': person('athlete', [O.volleyball]),
  'spor-kulup': { classes: [C.footballClub, C.sportsOrg], profile: 'organisation', context: { country: TURKEY }, variants: ['{x} SK', '{x} Spor Kulübü', '{x}spor', '{x} Futbol Kulübü'] },
  'spor-basket-kulup': { classes: [C.basketballTeam, C.sportsOrg], profile: 'organisation', context: { country: TURKEY }, variants: ['{x} Basketbol', '{x} (basketbol)'] },
  'spor-tesis': place([C.stadium, C.venue, C.building], 'place', ['{x} Stadyumu', '{x} Stadı']),
  'spor-dal': { classes: [C.sport, C.sportType, C.activity], profile: 'concept' },
  'spor-oyun': { classes: [C.game, C.sport, C.sportType, C.activity, C.tradition], profile: 'concept' },
  // everyday culture
  'gun-giyim': { classes: ORG, profile: 'brand', context: { country: TURKEY } },
  'gun-gida': { classes: ORG, profile: 'brand', context: { country: TURKEY } },
  'gun-market': { classes: [...ORG], profile: 'brand', context: { country: TURKEY } },
  'gun-banka': { classes: [C.bank, ...ORG], profile: 'organisation', context: { country: TURKEY }, variants: ['{x} Bankası'] },
  'gun-kanal': { classes: [C.tvChannel, C.tvStation, C.broadcaster, ...ORG], profile: 'organisation', context: { country: TURKEY } },
  'gun-gazete': { classes: [C.newspaper, C.periodical, ...ORG], profile: 'organisation', context: { country: TURKEY }, variants: ['{x} (gazete)'] },
  'gun-universite': { classes: [C.university, C.education], profile: 'organisation', context: { country: TURKEY }, variants: ['{x} Üniversitesi'] },
  'gun-otomobil': { classes: [C.carModel, C.product, C.brand, ...ORG], profile: 'brand', context: { country: TURKEY } },
  'gun-bayram': { classes: [C.holiday, C.festival, C.occurrence], profile: 'concept' },
  'gun-elsanati': { classes: [C.craft, C.art, C.artGenre, C.product], profile: 'concept' },
  'gun-gelenek': { classes: [C.tradition, C.activity, C.festival, C.occurrence], profile: 'concept' },
  'gun-bilim': person('historical', [O.scientist]),
};

export function specFor(questionId) {
  if (SPEC[questionId]) return SPEC[questionId];
  const prefix = questionId.split('-')[0] + '-*';
  return SPEC[prefix] ?? null;
}
export const ALL_SPECS = SPEC;
