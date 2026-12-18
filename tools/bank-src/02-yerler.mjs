// Şehirler & Yerler: districts (closed), places, landmarks (curated).

export default {
  id: 'yerler',
  name: 'Şehirler & Yerler',
  icon: '🏙️',
  order: 2,
  questions: [
    {
      id: 'ilce-istanbul', prompt: 'İstanbul’un 39 ilçesinden birini söyle.', setType: 'closed', pattern: 'district-list', suffixes: ['ilçesi'],
      answers: `Kadıköy =100; Beşiktaş =80; Üsküdar =65; Fatih; Beyoğlu; Şişli; Bakırköy; Sarıyer; Kartal; Pendik; Maltepe; Ataşehir; Ümraniye;
        Esenyurt; Beylikdüzü; Bağcılar; Zeytinburnu; Bahçelievler; Küçükçekmece; Büyükçekmece; Avcılar; Beykoz; Eyüpsultan|Eyüp; Kağıthane;
        Tuzla; Şile; Silivri; Adalar; Gaziosmanpaşa; Esenler; Güngören; Bayrampaşa; Başakşehir; Sultanbeyli; Sancaktepe; Çekmeköy;
        Arnavutköy; Çatalca; Sultangazi`,
      notes: { Esenyurt: 'Türkiye’nin en kalabalık ilçesi.', Adalar: 'Büyükada, Heybeliada, Burgazada ve Kınalıada bu ilçede.' },
    },
    {
      id: 'ilce-ankara', prompt: 'Ankara’nın 25 ilçesinden birini söyle.', setType: 'closed', pattern: 'district-list', suffixes: ['ilçesi'],
      answers: `Çankaya =100; Keçiören; Yenimahalle; Mamak; Etimesgut; Sincan; Polatlı; Gölbaşı; Altındağ; Beypazarı; Pursaklar; Kızılcahamam;
        Çubuk; Elmadağ; Kahramankazan|Kazan; Akyurt; Ayaş; Nallıhan; Haymana; Kalecik; Şereflikoçhisar; Güdül; Bala; Çamlıdere; Evren`,
      notes: { Evren: 'Ankara’nın en az nüfuslu ilçesi.' },
    },
    {
      id: 'ilce-izmir', prompt: 'İzmir’in 30 ilçesinden birini söyle.', setType: 'closed', pattern: 'district-list', suffixes: ['ilçesi'],
      answers: `Karşıyaka =100; Bornova; Konak; Buca; Çeşme; Urla; Bayraklı; Çiğli; Gaziemir; Narlıdere; Balçova; Seferihisar; Foça; Menemen;
        Torbalı; Ödemiş; Bergama; Dikili; Selçuk; Tire; Menderes; Karaburun; Güzelbahçe; Aliağa; Kemalpaşa; Karabağlar; Bayındır;
        Kiraz; Kınık; Beydağ`,
    },
    {
      id: 'ilce-antalya', prompt: 'Antalya’nın 19 ilçesinden birini söyle.', setType: 'closed', pattern: 'district-list', suffixes: ['ilçesi'],
      answers: `Alanya =100; Manavgat; Kemer; Kaş; Muratpaşa; Konyaaltı; Serik; Kepez; Finike; Kumluca; Demre; Gazipaşa; Aksu; Döşemealtı;
        Elmalı; Korkuteli; Akseki; İbradı; Gündoğmuş`,
      notes: { Demre: 'Noel Baba olarak bilinen Aziz Nikolaos’un memleketi Myra burada.' },
    },
    {
      id: 'ilce-mugla', prompt: 'Muğla’nın 13 ilçesinden birini söyle.', setType: 'closed', pattern: 'district-list', suffixes: ['ilçesi'],
      answers: `Bodrum =100; Marmaris; Fethiye; Datça; Dalaman; Milas; Köyceğiz; Ortaca; Menteşe; Ula; Yatağan; Seydikemer; Kavaklıdere`,
      notes: { Menteşe: 'Muğla’nın merkez ilçesi.' },
    },
    {
      id: 'ilce-bursa', prompt: 'Bursa’nın 17 ilçesinden birini söyle.', setType: 'closed', pattern: 'district-list', suffixes: ['ilçesi'],
      answers: `Nilüfer =100; Osmangazi; İnegöl; Mudanya; Gemlik; Yıldırım; İznik; Mustafakemalpaşa; Karacabey; Orhangazi; Gürsu; Kestel;
        Yenişehir; Orhaneli; Keles; Harmancık; Büyükorhan`,
      notes: { İznik: 'Çinileriyle ünlü; 325’teki İznik Konsili burada toplandı.' },
    },
    {
      id: 'yer-tatil', prompt: 'Türkiye’de ünlü bir tatil beldesi veya sahil kasabası söyle.', setType: 'curated', pattern: 'resort',
      answers: `Bodrum =100; Çeşme; Marmaris; Alanya; Fethiye; Kaş; Kuşadası; Alaçatı; Ölüdeniz; Side; Kemer; Ayvalık; Datça; Didim; Belek;
        Bozcaada; Kalkan; Göcek; Akyaka; Dalyan; Foça; Cunda; Assos; Gökçeada; Amasra; Şile; Kızkalesi; Akçakoca; Erdek; Avşa;
        Olimpos; Çıralı; Yalıkavak; Turgutreis; Gümüşlük; Sarımsaklı; Altınoluk; Akçay; Seferihisar; Sığacık; Kumluca; Patara; Adrasan`,
    },
    {
      id: 'yer-semt', prompt: 'İstanbul’da ilçe olmayan ünlü bir semt söyle.', setType: 'curated', pattern: 'neighbourhood',
      info: 'İlçe adları geçmez (Kadıköy, Beşiktaş…). Arnavutköy, Beşiktaş’taki semt olarak geçerli.',
      answers: `Taksim =100; Nişantaşı; Bebek; Moda; Ortaköy; Etiler; Levent; Cihangir; Karaköy; Sultanahmet; Eminönü; Balat; Galata;
        Caddebostan; Bostancı; Suadiye; Göztepe; Erenköy; Kuzguncuk; Çengelköy; Emirgan; Yeniköy; Tarabya; Arnavutköy; Rumelihisarı;
        Fener; Kurtuluş; Feriköy; Mecidiyeköy; Maslak; Florya; Yeşilköy; Aksaray; Laleli; Beyazıt; Kumkapı; Samatya; Yedikule; Topkapı;
        Vefa; Cibali; Tophane; Kandilli; Ulus; Kozyatağı; Fenerbahçe; Kanlıca; Anadoluhisarı; Kuruçeşme; Teşvikiye; Harbiye`,
    },
    {
      id: 'yer-unesco', prompt: 'Türkiye’de UNESCO Dünya Mirası Listesi’ndeki bir yer söyle.', setType: 'closed', pattern: 'heritage',
      info: 'Listedeki 21 alan (2023 itibarıyla).',
      answers: `İstanbul’un Tarihi Alanları|İstanbul|Ayasofya|Sultanahmet|Topkapı Sarayı|Tarihi Yarımada =100;
        Kapadokya|Göreme|Göreme Milli Parkı =80; Pamukkale|Hierapolis =70; Efes|Ephesus =60; Truva|Troya|Troia =45; Nemrut Dağı|Nemrut;
        Göbeklitepe|Göbekli Tepe; Safranbolu; Selimiye Camii|Selimiye; Bergama|Pergamon; Hattuşa|Hattuşaş|Boğazköy; Çatalhöyük;
        Ani|Ani Harabeleri|Ani Antik Kenti; Divriği Ulu Camii|Divriği; Bursa ve Cumalıkızık|Cumalıkızık|Bursa;
        Diyarbakır Kalesi ve Hevsel Bahçeleri|Diyarbakır Surları|Hevsel Bahçeleri; Afrodisias|Aphrodisias; Ksanthos-Letoon|Ksanthos|Letoon|Xanthos;
        Arslantepe; Gordion; Anadolu’nun Ahşap Hipostil Camileri|Ahşap Camiler`,
      notes: { Gordion: '2023’te listeye girdi; Frig başkenti.', Arslantepe: 'Malatya’da; 2021’de listeye girdi.' },
    },
    {
      id: 'yer-antik', prompt: 'Türkiye’de bir antik kent söyle.', setType: 'curated', pattern: 'ancient', suffixes: ['antik kenti', 'harabeleri'],
      answers: `Efes|Ephesus =100; Truva|Troya; Bergama|Pergamon; Hierapolis; Side; Aspendos; Afrodisias|Aphrodisias; Perge; Zeugma; Patara;
        Olimpos|Olympos; Termessos; Phaselis; Myra; Knidos; Milet|Miletos; Priene; Didim|Didyma; Assos; Sardes|Sardis; Laodikeia; Hattuşa|Hattuşaş;
        Ksanthos|Xanthos; Letoon; Sagalassos; Kaunos; Tlos; Pınara; Arykanda; Aizanoi; Teos; Klaros; Nysa; Tralleis; Kibyra; Selge;
        Anemurium; Olba; Euromos; Iasos; Alinda; Sillyon; Smyrna; Ani; Dara; Göbeklitepe|Göbekli Tepe; Gordion; Stratonikeia; Pompeiopolis`,
    },
    {
      id: 'yer-cami', prompt: 'İstanbul’da ünlü bir cami söyle.', setType: 'curated', pattern: 'landmark', suffixes: ['camii', 'cami'],
      answers: `Sultanahmet Camii|Sultanahmet|Mavi Cami =100; Süleymaniye; Ayasofya; Eyüp Sultan|Eyüpsultan; Fatih Camii|Fatih; Yeni Cami; Ortaköy Camii|Büyük Mecidiye|Ortaköy;
        Çamlıca Camii|Büyük Çamlıca|Çamlıca; Mihrimah Sultan|Mihrimah; Rüstem Paşa; Beyazıt Camii|Beyazıt; Nuruosmaniye; Şehzade; Laleli;
        Kılıç Ali Paşa; Sokollu Mehmed Paşa|Sokollu; Yavuz Selim; Taksim Camii; Dolmabahçe Camii; Nusretiye; Kariye; Küçük Ayasofya;
        Atik Valide; Şemsi Paşa; Zeynep Sultan; Arap Camii; Piyale Paşa; Molla Zeyrek|Zeyrek; Hırka-i Şerif; Pertevniyal Valide Sultan|Pertevniyal;
        Yeni Valide|Valide Sultan`,
    },
  ],
};
