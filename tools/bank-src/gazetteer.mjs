// Gazetteer: real entities that are NOT necessarily answers. Used to
//   1) block fuzzy matching (typing a real different place never fuzzes into an answer)
//   2) explain a rejection ("Kartepe — Kocaeli’nin ilçesi. Bu sorunun cevabı değil.")

import { PROVINCES } from './01-iller.mjs';
import yerler from './02-yerler.mjs';
import { parseAnswers } from '../build-bank.mjs';

const entries = [];
const add = (text, desc, aliases = []) => entries.push({ text, desc, aliases });

for (const p of parseAnswers(PROVINCES)) add(p.text, 'Türkiye’nin bir ili', p.aliases);

const OWNERS = {
  'ilce-istanbul': 'İstanbul’un bir ilçesi', 'ilce-ankara': 'Ankara’nın bir ilçesi', 'ilce-izmir': 'İzmir’in bir ilçesi',
  'ilce-antalya': 'Antalya’nın bir ilçesi', 'ilce-mugla': 'Muğla’nın bir ilçesi', 'ilce-bursa': 'Bursa’nın bir ilçesi',
};
const provinceKeys = new Set(parseAnswers(PROVINCES).map((p) => p.text));
for (const q of yerler.questions) {
  if (!OWNERS[q.id]) continue;
  for (const d of parseAnswers(q.answers)) if (!provinceKeys.has(d.text)) add(d.text, OWNERS[q.id], d.aliases);
}

// Well-known districts of other provinces, and names people confuse with provinces.
const DISTRICTS = {
  Kocaeli: ['Kartepe', 'Gebze', 'Gölcük', 'Körfez', 'Derince', 'Darıca', 'Çayırova', 'Dilovası', 'Başiskele', 'Kandıra', 'Karamürsel'],
  Sakarya: ['Adapazarı', 'Serdivan', 'Akyazı', 'Hendek', 'Karasu', 'Sapanca'],
  Hatay: ['Antakya', 'İskenderun', 'Dörtyol', 'Samandağ', 'Reyhanlı', 'Arsuz'],
  Konya: ['Ereğli', 'Akşehir', 'Beyşehir', 'Karapınar', 'Seydişehir', 'Cihanbeyli', 'Selçuklu', 'Meram', 'Karatay'],
  Zonguldak: ['Çaycuma', 'Devrek', 'Alaplı', 'Kozlu'],
  Mersin: ['Tarsus', 'Silifke', 'Anamur', 'Erdemli', 'Mezitli', 'Yenişehir', 'Akdeniz'],
  Adana: ['Ceyhan', 'Kozan', 'Seyhan', 'Yüreğir', 'Çukurova', 'Sarıçam'],
  Balıkesir: ['Ayvalık', 'Edremit', 'Bandırma', 'Gönen', 'Burhaniye', 'Erdek', 'Marmara'],
  Çanakkale: ['Gelibolu', 'Ayvacık', 'Biga', 'Çan', 'Ezine', 'Eceabat', 'Gökçeada', 'Bozcaada'],
  Aydın: ['Kuşadası', 'Didim', 'Söke', 'Nazilli', 'Efeler', 'Germencik'],
  Manisa: ['Akhisar', 'Turgutlu', 'Salihli', 'Alaşehir', 'Soma', 'Yunusemre', 'Şehzadeler'],
  Trabzon: ['Akçaabat', 'Of', 'Sürmene', 'Maçka', 'Araklı', 'Vakfıkebir', 'Yomra', 'Ortahisar'],
  Samsun: ['Bafra', 'Çarşamba', 'Atakum', 'İlkadım', 'Canik', 'Terme', 'Vezirköprü'],
  Ordu: ['Ünye', 'Fatsa', 'Altınordu', 'Perşembe'],
  Rize: ['Ardeşen', 'Çamlıhemşin', 'Pazar', 'Fındıklı', 'Çayeli'],
  Şanlıurfa: ['Siverek', 'Viranşehir', 'Birecik', 'Harran', 'Suruç', 'Eyyübiye', 'Haliliye'],
  Mardin: ['Midyat', 'Nusaybin', 'Kızıltepe', 'Artuklu', 'Dara'],
  Şırnak: ['Cizre', 'Silopi', 'İdil'],
  Kahramanmaraş: ['Elbistan', 'Afşin', 'Pazarcık', 'Dulkadiroğlu', 'Onikişubat'],
  Gaziantep: ['Nizip', 'Şahinbey', 'Şehitkamil', 'İslahiye'],
  Kayseri: ['Talas', 'Melikgazi', 'Kocasinan', 'Develi', 'İncesu'],
  Nevşehir: ['Ürgüp', 'Avanos', 'Göreme', 'Uçhisar', 'Derinkuyu'],
  Bolu: ['Gerede', 'Mengen', 'Mudurnu', 'Göynük'],
  Karabük: ['Safranbolu'],
  Eskişehir: ['Odunpazarı', 'Tepebaşı', 'Sivrihisar'],
  Denizli: ['Pamukkale', 'Merkezefendi', 'Çivril', 'Buldan'],
  Tekirdağ: ['Çorlu', 'Çerkezköy', 'Süleymanpaşa', 'Şarköy', 'Malkara'],
  Edirne: ['Keşan', 'Uzunköprü', 'Enez', 'İpsala'],
  Kırklareli: ['Lüleburgaz', 'Babaeski', 'Vize', 'Demirköy'],
  Diyarbakır: ['Bağlar', 'Kayapınar', 'Sur', 'Yenişehir', 'Ergani', 'Silvan', 'Bismil'],
  Van: ['Erciş', 'Tuşba', 'İpekyolu', 'Edremit', 'Muradiye'],
  Erzurum: ['Yakutiye', 'Palandöken', 'Aziziye', 'Oltu', 'Horasan'],
  Malatya: ['Battalgazi', 'Yeşilyurt', 'Darende'],
  Kars: ['Sarıkamış', 'Kağızman'],
  Isparta: ['Eğirdir', 'Yalvaç'],
  Afyonkarahisar: ['Sandıklı', 'Bolvadin', 'Dinar'],
  Kütahya: ['Tavşanlı', 'Simav', 'Gediz'],
  Uşak: ['Banaz', 'Eşme'],
  Burdur: ['Bucak'],
  Düzce: ['Akçakoca'],
  Bartın: ['Amasra'],
  Sinop: ['Boyabat', 'Gerze'],
  Giresun: ['Bulancak', 'Espiye', 'Tirebolu'],
  Artvin: ['Hopa', 'Arhavi', 'Borçka', 'Yusufeli'],
  Yalova: ['Çınarcık', 'Termal'],
  Bilecik: ['Bozüyük', 'Söğüt'],
  Kastamonu: ['Tosya', 'İnebolu', 'Cide'],
  Aksaray: ['Ihlara', 'Güzelyurt'],
  Osmaniye: ['Kadirli'],
  Tokat: ['Erbaa', 'Niksar', 'Turhal', 'Zile'],
  Amasya: ['Merzifon', 'Suluova'],
  Çorum: ['Sungurlu', 'İskilip', 'Alaca', 'Osmancık'],
  Sivas: ['Divriği', 'Zara', 'Şarkışla', 'Suşehri'],
  Yozgat: ['Sorgun', 'Akdağmadeni'],
};
function gen(p) {
  // Turkish genitive with 4-way vowel harmony: Trabzon’un, Rize’nin, Hatay’ın, Ordu’nun.
  const vowels = [...p.toLocaleLowerCase('tr-TR')].filter((c) => 'aeıioöuü'.includes(c));
  const last = vowels[vowels.length - 1];
  const v = { a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' }[last];
  const endsVowel = 'aeıioöuü'.includes(p.slice(-1).toLocaleLowerCase('tr-TR'));
  return `${p}’${endsVowel ? 'n' : ''}${v}n`;
}
for (const [prov, list] of Object.entries(DISTRICTS)) {
  for (const d of list) if (!provinceKeys.has(d)) add(d, `${gen(prov)} bir ilçesi`);
}
entries.find((e) => e.text === 'Adapazarı').desc = 'Sakarya’nın merkez ilçesi; il adı Sakarya';
entries.find((e) => e.text === 'Antakya').desc = 'Hatay’ın merkez ilçesi; il adı Hatay';
entries.find((e) => e.text === 'Ereğli').desc = 'hem Konya’nın hem Zonguldak’ın ilçesi';

const COUNTRIES = `Almanya; Fransa; İngiltere|Birleşik Krallık; İtalya; İspanya; Portekiz; Hollanda; Belçika; Avusturya; İsviçre; Yunanistan; Bulgaristan;
  Gürcistan; Ermenistan; Azerbaycan; İran; Irak; Suriye; Rusya; Ukrayna; Polonya; Romanya; Macaristan; Sırbistan; Bosna Hersek; Arnavutluk;
  Kuzey Makedonya|Makedonya; Hırvatistan; Slovenya; Çekya|Çek Cumhuriyeti; Slovakya; Danimarka; İsveç; Norveç; Finlandiya; İrlanda; İzlanda;
  Amerika|ABD|Amerika Birleşik Devletleri; Kanada; Meksika; Brezilya; Arjantin; Şili; Kolombiya; Peru; Avustralya; Yeni Zelanda; Japonya;
  Çin; Hindistan; Pakistan; Afganistan; Kazakistan; Özbekistan; Türkmenistan; Kırgızistan; Tacikistan; Moğolistan; Güney Kore; Kuzey Kore;
  Endonezya; Malezya; Tayland; Vietnam; Filipinler; Mısır; Libya; Tunus; Cezayir; Fas; Suudi Arabistan; Katar; Kuveyt; Ürdün; Lübnan;
  İsrail; Filistin; Yemen; Umman; Birleşik Arap Emirlikleri|BAE; Nijerya; Güney Afrika; Etiyopya; Kenya; Somali; Sudan; Kıbrıs; KKTC`;
for (const c of parseAnswers(COUNTRIES)) add(c.text, 'bir ülke', c.aliases);

// Ottoman capitals and other frequent near-miss places.
add('Söğüt', 'Bilecik’in ilçesi; Osmanlı’nın ilk merkezi');
add('Kapadokya', 'bir bölge (Nevşehir çevresi)');
add('Marmara Bölgesi', 'bir bölge', ['Marmara']);
add('Akdeniz Bölgesi', 'bir bölge');
add('Karadeniz Bölgesi', 'bir bölge');

// De-duplicate by text, keep the first description.
const seen = new Set();
export default entries.filter((e) => (seen.has(e.text) ? false : (seen.add(e.text), true)));
