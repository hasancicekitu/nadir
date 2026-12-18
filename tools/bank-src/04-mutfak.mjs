// Mutfak: Turkish cuisine.

export default {
  id: 'mutfak',
  name: 'Mutfak',
  icon: '🍲',
  order: 4,
  questions: [
    {
      id: 'mutfak-kebap', prompt: 'Bir kebap çeşidi söyle.', setType: 'curated', pattern: 'kebab', suffixes: ['kebabı', 'kebap'],
      answers: `Adana kebap|Adana =100; İskender|Bursa kebabı; Urfa kebap|Urfa; Döner; Şiş kebap|Şiş; Beyti; Patlıcan kebabı; Tavuk şiş; Çöp şiş;
        Testi kebabı; Ali Nazik; Cağ kebabı|Cağ; Tandır; Tokat kebabı; Kuyu kebabı; Orman kebabı; Kağıt kebabı; Tas kebabı; Halep işi;
        Simit kebabı; Yoğurtlu kebap; Fıstıklı kebap; Ciğer şiş|Ciğer kebabı; Kiremit kebabı; Çökertme kebabı; Kuşbaşı; Kaburga dolması;
        Sac kavurma; Kılıç şiş; Kebab-ı Mahşi; Elbasan tava; Tepsi kebabı; Haşhaşlı kebap; Kemikli kebap|Kemik kebabı`,
      notes: { 'Cağ kebabı': 'Erzurum’un yatay döneri; şişle yenir.', 'Ali Nazik': 'Gaziantep’ten; közlenmiş patlıcanlı yoğurt üstünde kıyma.' },
    },
    {
      id: 'mutfak-tatli', prompt: 'Bir Türk tatlısı söyle.', setType: 'curated', pattern: 'dessert', suffixes: ['tatlısı'],
      answers: `Baklava =100; Künefe; Sütlaç; Kazandibi; Revani; Lokum; Tulumba; Şekerpare; Aşure; Güllaç; Kadayıf; Tavuk göğsü; Helva; İrmik helvası;
        Kabak tatlısı; Lokma; Muhallebi; Ayva tatlısı; Keşkül; Katmer; Kemalpaşa; Höşmerim; Trileçe; Supangle; Profiterol; Zerde; Hanım göbeği;
        Dilber dudağı; Saray sarması; Şöbiyet; Fıstık sarma; Sarığı burma; Pişmaniye; Cezerye; Kalburabastı; Peynir tatlısı; Laz böreği;
        Ekmek kadayıfı; Tel kadayıf; Sakızlı muhallebi; Kaymaklı ekmek kadayıfı; Paluze; Gaziantep Burma kadayıf|Burma kadayıf; Halka tatlı; Un helvası; Cevizli sucuk|Pestil`,
      notes: { Aşure: 'Nuh’un gemisinden kalanlarla yapıldığı anlatılır; komşulara dağıtılır.', Kalburabastı: 'Adını hamurun kalbura bastırılarak şekillenmesinden alır.' },
    },
    {
      id: 'mutfak-corba', prompt: 'Bir çorba çeşidi söyle.', setType: 'curated', pattern: 'soup', suffixes: ['çorbası'],
      answers: `Mercimek =100; Ezogelin; Tarhana; Yayla; İşkembe; Domates; Tavuk suyu|Tavuk; Kelle paça|Paça; Düğün çorbası|Düğün; Şehriye; Mantar;
        Sebze; Toyga; Beyran; Analı kızlı; Lebeniye; Yüksük; Kesme; Balık; Arabaşı; Bamya; Un çorbası; Tutmaç; Malhıta; Kabak; Brokoli;
        Kremalı mantar; Sulu köfte; Ekşili köfte; Hamsi çorbası; Yarma; Mahluta; Hanımağa; Kuru fasulye çorbası; Erişte; Pirinç çorbası; Börülce çorbası`,
      notes: { Ezogelin: 'Adını Gaziantep’li Ezo Gelin’den aldığı anlatılır.', Arabaşı: 'Konya’da kış gecelerinde, donmuş hamurla yenir.' },
    },
    {
      id: 'mutfak-borek', prompt: 'Bir börek çeşidi söyle.', setType: 'curated', pattern: 'borek', suffixes: ['böreği', 'börek'],
      answers: `Su böreği =100; Sigara böreği; Kol böreği; Kıymalı börek; Peynirli börek; Ispanaklı börek; Patatesli börek; Talaş böreği; Paçanga böreği;
        Gül böreği; Puf böreği; Çiğ börek|Çibörek; Muska böreği; Tepsi böreği; Sarıyer böreği; Arnavut böreği; Boşnak böreği; Saç böreği;
        Kalem böreği; Pırasalı börek; Kabak böreği; Laz böreği; Tatar böreği; Kürt böreği; Mantı böreği; Burma börek; Teçmeli börek;
        Kaşarlı börek; Biberli börek; Cevizli börek; Kayseri yağlaması|Yağlama; Gözleme; Pişi`,
    },
    {
      id: 'mutfak-kahvalti', prompt: 'Kahvaltı sofrasında bulunan bir şey söyle.', setType: 'curated', pattern: 'breakfast',
      answers: `Peynir|Beyaz peynir =100; Zeytin; Yumurta; Çay; Domates; Salatalık; Bal; Kaymak; Reçel; Sucuk; Menemen; Simit; Ekmek; Tereyağı;
        Kaşar; Pekmez; Tahin; Biber; Ceviz; Börek; Pişi; Omlet; Sahanda yumurta; Haşlanmış yumurta; Lor; Çökelek; Tulum peyniri; Gözleme;
        Kavurma; Pastırma; Salam; Sosis; Patates kızartması; Çılbır; Kuymak|Muhlama; Acuka; Haşhaş ezmesi; Fındık ezmesi; Labne; Krep;
        Poğaça; Açma; Kahve; Portakal suyu; Avokado; Kızarmış ekmek; Tost; Hellim; Roka; Maydanoz`,
    },
    {
      id: 'mutfak-meze', prompt: 'Bir meze söyle.', setType: 'curated', pattern: 'meze',
      answers: `Haydari =100; Acılı ezme|Ezme; Humus; Patlıcan salatası; Cacık; Şakşuka; Fava; Rus salatası; Babagannuş; Atom; Muhammara; Tarama;
        Yaprak sarma; Midye dolma; Deniz börülcesi; Çerkez tavuğu; Barbunya pilaki; Fasulye pilaki; Zeytinyağlı enginar; Topik; Lakerda; Çiroz;
        Girit ezmesi; Köpoğlu; Kısır; Piyaz; Ahtapot salatası; Közlenmiş biber; Semizotu; Pancar salatası; Patates salatası; Yoğurtlu patlıcan;
        Mücver; Kalamar tava|Kalamar; Arnavut ciğeri; Beyin salatası; İmam bayıldı; Turşu; Kavun; Beyaz peynir`,
      notes: { Topik: 'Ermeni mutfağından gelen nohut ve soğanlı İstanbul mezesi.', Köpoğlu: 'Kızarmış patlıcan, biber ve yoğurtlu sos.' },
    },
    {
      id: 'mutfak-sokak', prompt: 'Bir sokak lezzeti söyle.', setType: 'curated', pattern: 'street',
      answers: `Simit =100; Kokoreç; Midye dolma; Balık ekmek; Kumpir; Döner; Çiğ köfte; Lahmacun; Tantuni; Islak hamburger; Gözleme; Dürüm;
        Kestane; Mısır; Nohutlu pilav|Pilav üstü; Boyoz; Kumru; Söğüş; Ciğer; Pide; Waffle; Tavuk pilav; Bici bici; Maraş dondurması|Dondurma;
        Lokma; Halka tatlı; Poğaça; Su böreği; Ayvalık tostu; Uykuluk; Kelle; Bomba; Pamuk şeker; Elma şekeri; Macun; Şalgam; Sahlep; Boza`,
      notes: { Boyoz: 'İzmir’e Sefarad Yahudileri’nden kalan, yumurtayla yenen hamur işi.', Kumru: 'İzmir’in sucuklu sandviçi.' },
    },
    {
      id: 'mutfak-icecek', prompt: 'Geleneksel bir Türk içeceği söyle.', setType: 'curated', pattern: 'drink',
      answers: `Ayran =100; Çay; Türk kahvesi; Şalgam; Boza; Sahlep|Salep; Rakı; Şıra; Şerbet; Limonata; Kefir; Hoşaf; Meyan şerbeti; Demirhindi şerbeti;
        Kızılcık şerbeti; Gül şerbeti; Menengiç kahvesi; Dibek kahvesi; Mırra; Ihlamur; Ada çayı; Kuşburnu çayı; Kımız; Gazoz; Maden suyu|Soda;
        Kenger kahvesi; Kızılcık suyu; Köpüklü ayran; Osmanlı şerbeti; Tarçın şerbeti; Bıttım kahvesi; Meyve suyu; Elma çayı`,
      notes: { Mırra: 'Mardin ve Urfa’nın acı, koyu kahvesi; fincanı tam doldurulmaz.' },
    },
    {
      id: 'mutfak-bakliyat', prompt: 'Bir baklagil söyle.', setType: 'closed', pattern: 'pulses',
      answers: `Nohut =100; Mercimek|Kırmızı mercimek|Yeşil mercimek|Sarı mercimek; Kuru fasulye|Fasulye; Barbunya; Bezelye; Börülce; Bakla; Soya|Soya fasulyesi;
        Maş fasulyesi|Maş; Yer fıstığı; Acı bakla|Lüpen; Kara mercimek; Mürdümük`,
    },
    {
      id: 'mutfak-kofte', prompt: 'Bir köfte çeşidi söyle.', setType: 'curated', pattern: 'kofte', suffixes: ['köftesi', 'köfte'],
      answers: `İnegöl köfte =100; İçli köfte; Çiğ köfte; Akçaabat köfte; Izgara köfte; Tekirdağ köfte; İzmir köfte; Sulu köfte; Kadınbudu köfte;
        Mercimek köftesi; Dalyan köfte; Islama köfte; Sultanahmet köftesi; Ekşili köfte; Kuru köfte; Şiş köfte; Hasanpaşa köfte; Tire köfte;
        Cızbız; Terbiyeli köfte; Fırın köfte; Kaşarlı köfte; Patates köftesi; Analı kızlı; Yoğurtlu köfte; Sini köftesi; Bulgur köftesi; Sarımsaklı köfte`,
    },
    {
      id: 'mutfak-peynir', prompt: 'Türkiye’de yapılan bir peynir çeşidi söyle.', setType: 'curated', pattern: 'cheese', suffixes: ['peyniri'],
      answers: `Beyaz peynir =100; Kaşar; Tulum peyniri; Lor; Ezine peyniri; Çökelek; Örgü peyniri; Dil peyniri; Hellim; Çerkez peyniri; Otlu peynir;
        Mihaliç|Kelle peyniri; Kars gravyeri|Gravyer; Civil peyniri; Abaza peyniri; Çamur peyniri; Mengen peyniri; Erzincan tulum; İzmir tulum;
        Divle obruk peyniri; Golot; Telli peynir; Malakan peyniri; Antep peyniri; Urfa peyniri; Sürk|Çökelek sürk; Küflü peynir; Keçi peyniri`,
    },
    {
      id: 'mutfak-baharat', prompt: 'Türk mutfağında kullanılan bir baharat ya da kuru ot söyle.', setType: 'curated', pattern: 'spice',
      answers: `Pul biber =100; Kimyon; Nane; Kekik; Karabiber; Sumak; Tarçın; İsot; Kırmızı toz biber|Toz biber; Zerdeçal; Yenibahar; Karanfil;
        Zencefil; Çörek otu; Susam; Kişniş; Defne yaprağı; Muskat|Hindistan cevizi; Rezene; Anason; Mahlep; Safran; Biberiye; Fesleğen|Reyhan;
        Çemen; Vanilya; Dereotu; Köri; Kakule; Sarımsak tozu`,
    },
    {
      id: 'mutfak-dolma', prompt: 'Bir dolma ya da sarma çeşidi söyle.', setType: 'curated', pattern: 'dolma',
      answers: `Yaprak sarma|Sarma|Asma yaprağı sarması =100; Biber dolması; Lahana sarması|Lahana dolması; Kabak dolması; Patlıcan dolması; Domates dolması; Midye dolma; Pazı sarması;
        Enginar dolması; Kuru dolma; Mumbar; Soğan dolması; Ayva dolması; Elma dolması; Karalahana sarması; Uskumru dolması; Kalamar dolması;
        Kaburga dolması; Kelem dolması; Pancar sarması; Hamsi dolması; Havuç dolması; Pırasa dolması`,
    },
  ],
};
