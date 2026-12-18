// Doğa: rivers, lakes, mountains, islands, parks, plants, animals.

export default {
  id: 'doga',
  name: 'Doğa',
  icon: '🌿',
  order: 3,
  questions: [
    {
      id: 'doga-nehir', prompt: 'Türkiye’de bir nehir ya da ırmak söyle.', setType: 'curated', pattern: 'river',
      suffixes: ['nehri', 'ırmağı', 'çayı', 'suyu'],
      answers: `Kızılırmak =100; Fırat; Dicle; Sakarya; Yeşilırmak; Seyhan; Ceyhan; Meriç; Büyük Menderes; Gediz; Küçük Menderes; Aras; Çoruh;
        Asi; Göksu; Dalaman Çayı; Manavgat Çayı|Manavgat; Köprüçay; Kelkit; Murat; Zap; Susurluk; Bakırçay; Filyos; Ergene; Porsuk; Simav;
        Gökırmak; Delice; Tunca; Botan; Bartın Çayı; Eşen Çayı; Aksu; Harşit; Kura; Melet; Karasu; Biga Çayı; Hurman Çayı|Hurman`,
      notes: { Kızılırmak: 'Tamamı Türkiye sınırları içinde kalan en uzun nehir.' },
    },
    {
      id: 'doga-gol', prompt: 'Türkiye’de bir göl söyle.', setType: 'curated', pattern: 'lake', suffixes: ['gölü'],
      answers: `Van Gölü =100; Tuz Gölü; Salda Gölü; Eğirdir Gölü|Eğridir Gölü; Beyşehir Gölü; Abant Gölü; Sapanca Gölü; İznik Gölü; Uzungöl;
        Burdur Gölü; Uluabat Gölü|Apolyont Gölü; Manyas Gölü|Kuş Gölü; Bafa Gölü; Köyceğiz Gölü; Akşehir Gölü; Acıgöl; Hazar Gölü; Çıldır Gölü;
        Erçek Gölü; Nazik Gölü; Yedigöller; Gölcük; Sünnet Gölü; Eber Gölü; Karagöl; Işıklı Gölü; Kovada Gölü; Seyfe Gölü; Mogan Gölü;
        Eymir Gölü; Terkos Gölü; Büyükçekmece Gölü; Küçükçekmece Gölü; Ladik Gölü; Marmara Gölü; Balık Gölü; Aygır Gölü`,
      notes: { 'Van Gölü': 'Türkiye’nin en büyük gölü; sodalı suyuyla ünlü.', 'Salda Gölü': 'Beyaz kumsalı nedeniyle “Türkiye’nin Maldivleri” denir.' },
    },
    {
      id: 'doga-dag', prompt: 'Türkiye’de bir dağ söyle.', setType: 'curated', pattern: 'mountain', suffixes: ['dağı', 'dağları', 'dağ'],
      answers: `Ağrı Dağı|Ararat =100; Erciyes; Uludağ; Palandöken; Nemrut Dağı; Kaçkar Dağları|Kaçkar; Süphan; Ilgaz; Kaz Dağları|Kazdağı|İda;
        Toros Dağları|Toroslar; Hasan Dağı; Munzur; Cudi; Aladağlar; Bolkar; Tahtalı; Babadağ; Spil; Köroğlu Dağları; Bozdağ; Honaz;
        Murat Dağı; Karacadağ; Zigana; Istranca|Yıldız Dağları; Sandıras; Akdağ; Dedegöl; Davraz; Ilgar; Mercan; Cilo; Sat Dağları;
        Kop Dağı; Allahuekber Dağları; Çiçekbaba; Uludoruk; Esence; Binboğa; Sultan Dağları`,
      notes: { 'Ağrı Dağı': '5.137 m ile Türkiye’nin en yüksek dağı.', Uludoruk: 'Cilo Dağları’nda; Türkiye’nin ikinci en yüksek zirvesi.' },
    },
    {
      id: 'doga-ada', prompt: 'Türkiye’ye ait bir ada söyle.', setType: 'curated', pattern: 'island', suffixes: ['adası'],
      answers: `Büyükada =100; Heybeliada; Bozcaada; Gökçeada|İmroz; Burgazada; Kınalıada; Marmara Adası; Avşa; Cunda|Alibey Adası;
        Kekova; Akdamar|Ahtamar; Sedir Adası|Kleopatra Adası; Giresun Adası; Tavşan Adası; Gemiler Adası; Uzunada; Paşalimanı; İmralı;
        Sivriada; Yassıada|Yassı Ada; Karaada; Ekinlik; Hayırsızada; Kaşık Adası; Sedef Adası; Kızıl Ada; Salih Adası; Kurşunlu Adası`,
    },
    {
      id: 'doga-park', prompt: 'Türkiye’de bir milli park söyle.', setType: 'curated', pattern: 'park', suffixes: ['milli parkı'],
      answers: `Göreme =100; Uludağ; Kaçkar Dağları; Köprülü Kanyon; Yedigöller; Dilek Yarımadası|Dilek Yarımadası-Büyük Menderes Deltası;
        Nemrut Dağı; Olimpos-Beydağları|Beydağları; Ağrı Dağı; Munzur Vadisi; Yozgat Çamlığı; Kuşcenneti|Kuş Cenneti; Spil Dağı; Altındere Vadisi;
        Soğuksu; Kazdağı; Ilgaz Dağı; Küre Dağları; Saklıkent; Aladağlar; Sarıkamış-Allahuekber Dağları; Beyşehir Gölü; Kovada Gölü;
        Karatepe-Aslantaş; Boğazköy-Alacahöyük|Hattuşa|Boğazköy; Termessos|Güllük Dağı-Termessos; Marmaris; Başkomutan; Sakarya Meydan Muharebesi;
        Kızıldağ; Hakkari Cilo ve Sat Dağları|Cilo-Sat; Sultan Sazlığı; Nene Hatun Tarihi Milli Parkı|Nene Hatun`,
      notes: { 'Yozgat Çamlığı': '1958’de ilan edilen ilk milli park.' },
    },
    {
      id: 'doga-hayvan', prompt: 'Türkiye’de doğada yaşayan yabani bir hayvan söyle.', setType: 'curated', pattern: 'animal',
      answers: `Kurt =100; Ayı|Bozayı; Tilki; Yaban domuzu|Domuz; Çakal; Geyik|Kızıl geyik|Alageyik; Tavşan; Sincap; Kirpi; Karaca; Dağ keçisi|Yaban keçisi;
        Vaşak; Sırtlan|Çizgili sırtlan; Anadolu parsı|Pars; Porsuk; Sansar; Su samuru; Yarasa; Caretta caretta|Deniz kaplumbağası|Caretta;
        Akdeniz foku|Fok; Kelaynak; Flamingo; Leylek; Kartal; Şahin; Baykuş; Yılan; Engerek; Bukalemun; Kertenkele; Gelincik; Yunus;
        Sakallı akbaba|Akbaba; Turna; Pelikan; Ceylan|Anadolu ceylanı; Yaban kedisi; Köstebek; Kaplumbağa; Kunduz; Kızıl şahin; Dağ gelinciği`,
      notes: { Kelaynak: 'Dünyada nesli en çok tehlikede olan kuşlardan; Birecik’te koruma altında.' },
    },
    {
      id: 'doga-meyve', prompt: 'Türkiye’de yetişen bir meyve söyle.', setType: 'curated', pattern: 'produce',
      answers: `Elma =100; Kiraz; Kayısı; Üzüm; İncir; Portakal; Karpuz; Çilek; Nar; Armut; Şeftali; Kavun; Muz; Mandalina; Vişne; Erik; Ayva;
        Limon; Dut; Fındık; Zeytin; Greyfurt; Kivi; Trabzon hurması|Cennet hurması; Böğürtlen; Ahududu|Frambuaz; Yaban mersini; Kızılcık;
        Muşmula; Yenidünya|Malta eriği; Nektarin; Avokado; Alıç; İğde; Kuşburnu; Karadut; Ceviz; Kestane; Ananas; Ejder meyvesi; Mango`,
      notes: { Kayısı: 'Dünyadaki kuru kayısının büyük kısmı Malatya’dan.', Fındık: 'Dünya fındık üretiminin yarısından fazlası Türkiye’de.' },
    },
    {
      id: 'doga-agac', prompt: 'Türkiye’de yetişen bir ağaç türü söyle.', setType: 'curated', pattern: 'tree',
      answers: `Çam =100; Meşe; Çınar; Kavak; Söğüt; Ladin; Göknar; Kayın; Ceviz; Sedir; Ihlamur; Zeytin; Kestane; Ardıç; Servi|Selvi; Akasya;
        Okaliptüs; Kızılçam; Karaçam; Gürgen; Dişbudak; Akçaağaç|Akçağaç; Karaağaç; Huş; Kızılağaç; Sığla|Günlük ağacı; Defne; Erguvan;
        Manolya; Badem; Fıstık çamı; Keçiboynuzu|Harnup; Porsuk; Kocayemiş; Palmiye|Datça hurması; Dut ağacı; Ahlat; Melengiç|Menengiç; Çitlembik`,
      notes: { Sığla: 'Muğla’ya özgü; dünyada çok az yerde doğal yayılışı var.' },
    },
    {
      id: 'doga-kanyon', prompt: 'Türkiye’de ünlü bir kanyon ya da mağara söyle.', setType: 'curated', pattern: 'cave', suffixes: ['kanyonu', 'mağarası'],
      answers: `Saklıkent Kanyonu =100; Köprülü Kanyon; Damlataş Mağarası; Ihlara Vadisi; Karain Mağarası; Valla Kanyonu; Cennet ve Cehennem Obrukları|Cennet Cehennem;
        Dim Mağarası; Ballıca Mağarası; Horma Kanyonu; Tazı Kanyonu; Ulubey Kanyonu; Karanlık Kanyon; Göynük Kanyonu; İnsuyu Mağarası;
        Zeytintaşı Mağarası; Gilindire Mağarası|Aynalıgöl; Karaca Mağarası; Pınargözü Mağarası; Tilkiler Çukuru; Yarımburgaz Mağarası;
        Çal Mağarası; Mencilis Mağarası; Sofular Mağarası; Altınbeşik Mağarası; Kaklık Mağarası; Zindan Mağarası; Oylat Mağarası; Nimara Mağarası`,
    },
    {
      id: 'doga-cicek', prompt: 'Bir çiçek adı söyle.', setType: 'curated', pattern: 'flower',
      answers: `Gül =100; Lale; Papatya; Menekşe; Karanfil; Orkide; Zambak; Sümbül; Nergis; Gelincik; Ayçiçeği; Lavanta; Kardelen; Çiğdem;
        Sardunya; Begonvil; Ortanca; Şakayık; Yasemin; Hanımeli; Manolya; Nilüfer; Kasımpatı; Mor salkım; Süsen; Glayöl; Frezya; Gerbera;
        Sarmaşık; Akşam sefası; Küpe çiçeği; Petunya; Aslanağzı; Ters lale; Kına çiçeği; Begonya; Cam güzeli; Kaktüs çiçeği|Kaktüs; Fulya; Leylak`,
      notes: { 'Ters lale': 'Hakkari ve Doğu Anadolu’ya özgü; “ağlayan gelin” de denir.' },
    },
    {
      id: 'doga-selale', prompt: 'Türkiye’de ünlü bir şelale söyle.', setType: 'curated', pattern: 'waterfall', suffixes: ['şelalesi'],
      answers: `Düden Şelalesi =100; Manavgat Şelalesi; Kurşunlu Şelalesi; Tortum Şelalesi; Muradiye Şelalesi; Gürlevik Şelalesi; Erfelek Şelaleleri|Erfelek;
        Sudüşen Şelalesi; Uçansu Şelalesi; Maşukiye Şelalesi; Güney Şelalesi; Kapuzbaşı Şelaleleri|Kapuzbaşı; Harbiye Şelalesi; Tarsus Şelalesi;
        Ilıca Şelalesi; Kuzalan Şelalesi; Ayder Şelalesi|Gelin Tülü; Horma Şelalesi; Çağlayan Şelalesi; Yerköprü Şelalesi; Hüdüklü Şelalesi;
        Ballıkaya Şelalesi; Palovit Şelalesi; Sızır Şelalesi; Mencilis Şelalesi; Kaskatı Şelalesi; Karpuzkaldıran Şelalesi; Gökgöl Şelalesi`,
    },
  ],
};
