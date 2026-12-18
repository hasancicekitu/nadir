// İller & Bölgeler. Closed sets wherever possible.
// Order = estimated prominence (first = most players would say it).

export const PROVINCES = `İstanbul =100; Ankara =70; İzmir =55; Bursa =30; Antalya =28; Trabzon =18; Adana =16; Konya =15;
Eskişehir; Samsun; Gaziantep|Antep; Kayseri; Mersin|İçel; Diyarbakır; Erzurum; Rize; Muğla; Denizli; Hatay; Sakarya;
Kocaeli|İzmit; Van; Malatya; Sivas; Edirne; Çanakkale; Balıkesir; Manisa; Aydın; Tekirdağ; Şanlıurfa|Urfa; Kahramanmaraş|Maraş|K. Maraş;
Ordu; Giresun; Zonguldak; Bolu; Afyonkarahisar|Afyon; Isparta; Kütahya; Elazığ; Mardin; Kastamonu; Sinop; Yalova; Artvin;
Nevşehir; Amasya; Tokat; Çorum; Kars; Ağrı; Uşak; Düzce; Karabük; Bartın; Aksaray; Niğde; Karaman; Kırşehir; Kırıkkale;
Yozgat; Çankırı; Bilecik; Burdur; Osmaniye; Kırklareli; Batman; Siirt; Bitlis; Muş; Bingöl; Tunceli|Dersim; Erzincan;
Gümüşhane; Bayburt; Ardahan; Iğdır; Hakkari|Hakkâri; Şırnak; Adıyaman; Kilis`;

export default {
  id: 'iller',
  name: 'İller & Bölgeler',
  icon: '🗺️',
  order: 1,
  questions: [
    {
      id: 'il-herhangi', prompt: 'Türkiye’nin 81 ilinden birini söyle.', setType: 'closed', pattern: 'any-province',
      suffixes: ['ili'], s: 1.25, answers: PROVINCES,
      notes: {
        Bayburt: 'Türkiye’nin en az nüfuslu ili.',
        Kilis: 'Türkiye’nin yüzölçümü en küçük illerinden biri.',
        Konya: 'Yüzölçümü en büyük il.',
        Hakkari: 'Türkiye’nin en dağlık illerinden biri.',
      },
    },
    {
      id: 'il-karadeniz', prompt: 'Karadeniz Bölgesi’nde yer alan bir il söyle.', setType: 'closed', pattern: 'region',
      suffixes: ['ili'],
      answers: `Trabzon; Rize; Samsun; Ordu; Giresun; Artvin; Zonguldak; Sinop; Kastamonu; Bolu; Düzce; Tokat; Amasya; Çorum; Karabük; Bartın; Gümüşhane; Bayburt`,
      notes: { Bayburt: 'Karadeniz Bölgesi’nde ama denize kıyısı yok.', Çorum: 'Karadeniz Bölgesi’nde ama denize kıyısı yok.' },
    },
    {
      id: 'il-ege', prompt: 'Ege Bölgesi’nde yer alan bir il söyle.', setType: 'closed', pattern: 'region', suffixes: ['ili'],
      answers: `İzmir =100; Muğla; Aydın; Denizli; Manisa; Afyonkarahisar|Afyon; Kütahya; Uşak`,
    },
    {
      id: 'il-dogu', prompt: 'Doğu Anadolu Bölgesi’nde yer alan bir il söyle.', setType: 'closed', pattern: 'region', suffixes: ['ili'],
      answers: `Erzurum; Van; Kars; Malatya; Ağrı; Elazığ; Erzincan; Bitlis; Muş; Tunceli|Dersim; Bingöl; Hakkari|Hakkâri; Ardahan; Iğdır`,
    },
    {
      id: 'il-icanadolu', prompt: 'İç Anadolu Bölgesi’nde yer alan bir il söyle.', setType: 'closed', pattern: 'region', suffixes: ['ili'],
      answers: `Ankara =100; Konya; Kayseri; Eskişehir; Sivas; Nevşehir; Yozgat; Aksaray; Niğde; Kırşehir; Kırıkkale; Karaman; Çankırı`,
    },
    {
      id: 'il-sinir', prompt: 'Başka bir ülkeyle kara sınırı olan bir il söyle.', setType: 'closed', pattern: 'border', suffixes: ['ili'],
      answers: `Edirne =100; Hatay; Kars; Artvin; Van; Ağrı; Şanlıurfa|Urfa; Gaziantep|Antep; Kilis; Mardin; Hakkari|Hakkâri; Şırnak; Iğdır; Kırklareli; Ardahan`,
      notes: { Iğdır: 'Üç ülkeyle sınırı var: Ermenistan, Azerbaycan (Nahçıvan) ve İran.', Edirne: 'Hem Yunanistan hem Bulgaristan ile sınır komşusu.' },
    },
    {
      id: 'il-plaka', prompt: 'Plaka kodu 01 ile 20 arasında olan bir il söyle.', setType: 'closed', pattern: 'plate', suffixes: ['ili'],
      info: '01 Adana’dan 20 Denizli’ye.',
      answers: `Ankara =100; Adana =90; Antalya =60; Bursa =45; Aydın; Denizli; Balıkesir; Afyonkarahisar|Afyon; Çanakkale; Bolu; Adıyaman; Ağrı; Amasya; Artvin; Bilecik; Bingöl; Bitlis; Burdur; Çankırı; Çorum`,
      notes: { Adana: 'Plaka kodu 01.', Denizli: 'Plaka kodu 20.', Ankara: 'Plaka kodu 06.' },
    },
    {
      id: 'il-k', prompt: 'Adı K harfiyle başlayan bir il söyle.', setType: 'closed', pattern: 'letter', suffixes: ['ili'],
      answers: `Konya; Kayseri; Kocaeli|İzmit; Kars; Kastamonu; Kütahya; Kahramanmaraş|Maraş|K. Maraş; Karabük; Kırşehir; Kırklareli; Kırıkkale; Karaman; Kilis`,
    },
    {
      id: 'il-b', prompt: 'Adı B harfiyle başlayan bir il söyle.', setType: 'closed', pattern: 'letter', suffixes: ['ili'],
      answers: `Bursa; Balıkesir; Bolu; Batman; Bitlis; Bingöl; Burdur; Bartın; Bilecik; Bayburt`,
    },
    {
      id: 'il-buyuksehir', prompt: 'Büyükşehir belediyesi olan 30 ilden birini söyle.', setType: 'closed', pattern: 'metropolitan', suffixes: ['ili'],
      answers: `İstanbul =100; Ankara =80; İzmir =65; Bursa; Antalya; Adana; Konya; Gaziantep|Antep; Kayseri; Mersin|İçel; Eskişehir; Samsun;
        Kocaeli|İzmit; Diyarbakır; Trabzon; Sakarya; Denizli; Erzurum; Malatya; Manisa; Muğla; Aydın; Balıkesir; Hatay; Tekirdağ;
        Şanlıurfa|Urfa; Van; Kahramanmaraş|Maraş|K. Maraş; Ordu; Mardin`,
    },
    {
      id: 'il-kiyi', prompt: 'Ege Denizi’ne ya da Akdeniz’e kıyısı olan bir il söyle.', setType: 'closed', pattern: 'coast', suffixes: ['ili'],
      answers: `Antalya =100; İzmir =95; Muğla; Mersin|İçel; Aydın; Çanakkale; Balıkesir; Hatay; Adana; Edirne`,
      notes: { Edirne: 'Enez ilçesiyle Ege Denizi’ne kıyısı var.' },
    },
  ],
};
