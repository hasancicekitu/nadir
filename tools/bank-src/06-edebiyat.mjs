// Edebiyat.

export default {
  id: 'edebiyat',
  name: 'Edebiyat',
  icon: '📜',
  order: 6,
  questions: [
    {
      id: 'edb-sair', prompt: 'Bir Türk şairi söyle.', setType: 'curated', pattern: 'poet',
      answers: `Nazım Hikmet|Nazım Hikmet Ran =100; Orhan Veli|Orhan Veli Kanık; Cemal Süreya; Can Yücel; Attila İlhan; Ahmed Arif|Ahmet Arif;
        Necip Fazıl Kısakürek|Necip Fazıl; Yunus Emre; Özdemir Asaf; Ümit Yaşar Oğuzcan; Yahya Kemal Beyatlı|Yahya Kemal; Mehmet Akif Ersoy|Mehmet Akif;
        Cahit Sıtkı Tarancı|Cahit Sıtkı; Aşık Veysel; Karacaoğlan; Pir Sultan Abdal; Tevfik Fikret; Turgut Uyar; Edip Cansever; Sezai Karakoç;
        Fazıl Hüsnü Dağlarca; Ahmet Haşim; Namık Kemal; Ataol Behramoğlu; Didem Madak; Gülten Akın; Behçet Necatigil; İlhan Berk;
        Melih Cevdet Anday; Oktay Rifat; Arif Nihat Asya; Faruk Nafiz Çamlıbel; Necati Cumalı; Ece Ayhan; Murathan Mungan; Küçük İskender;
        Birhan Keskin; Lale Müldür; Hasan Hüseyin Korkmazgil; Enver Gökçe; Rıfat Ilgaz; Cahit Külebi; Ziya Osman Saba; Bedri Rahmi Eyüboğlu|Bedri Rahmi;
        Cahit Zarifoğlu; Abdurrahim Karakoç; Ziya Paşa; Fuzuli; Baki; Nedim; Şeyh Galip|Şeyh Galib; Nef’i|Nefi; Sabahattin Ali; Yılmaz Odabaşı; Haydar Ergülen`,
      notes: { 'Orhan Veli': 'Garip akımının kurucularından; “İstanbul’u Dinliyorum” onun.', 'Didem Madak': '“Grapon Kâğıtları” ile tanınan, genç yaşta ölen şair.' },
    },
    {
      id: 'edb-romanci', prompt: 'Bir Türk romancı söyle.', setType: 'curated', pattern: 'novelist',
      answers: `Orhan Pamuk =100; Sabahattin Ali; Yaşar Kemal; Elif Şafak; Oğuz Atay; Ahmet Ümit; Zülfü Livaneli; Reşat Nuri Güntekin|Reşat Nuri;
        Ayşe Kulin; Ahmet Hamdi Tanpınar|Tanpınar; Halide Edib Adıvar|Halide Edib; Peyami Safa; Orhan Kemal; Kemal Tahir; Halit Ziya Uşaklıgil|Halit Ziya;
        Yakup Kadri Karaosmanoğlu|Yakup Kadri; Aziz Nesin; Refik Halit Karay; Tarık Buğra; Adalet Ağaoğlu; Yusuf Atılgan; Hakan Günday;
        Hasan Ali Toptaş; İhsan Oktay Anar; Murat Menteş; Buket Uzuner; Latife Tekin; Sevgi Soysal; Bilge Karasu; Selim İleri; Tezer Özlü;
        Leyla Erbil; Füruzan; Nazlı Eray; Ahmet Altan; Canan Tan; Mario Levi; Mustafa Kutlu; Ahmet Mithat Efendi|Ahmet Mithat; Kemal Bilbaşar;
        Fakir Baykurt; Rıfat Ilgaz; Attila İlhan; Vüs’at O. Bener|Vüsat Bener; Emine Sevgi Özdamar; Şule Gürbüz; Barış Bıçakçı; Burhan Sönmez`,
    },
    {
      id: 'edb-roman', prompt: 'Türk edebiyatından bir roman adı söyle.', setType: 'curated', pattern: 'novel-title',
      answers: `Kürk Mantolu Madonna =100; Tutunamayanlar; İnce Memed; Saatleri Ayarlama Enstitüsü; Çalıkuşu; Aşk-ı Memnu; Masumiyet Müzesi;
        Benim Adım Kırmızı; Kar; Sinekli Bakkal; Huzur; Yaban; Kiralık Konak; Fatih-Harbiye; Dokuzuncu Hariciye Koğuşu; İçimizdeki Şeytan;
        Kuyucaklı Yusuf; Aşk; Baba ve Piç; Mutluluk; Serenad; Puslu Kıtalar Atlası; Kara Kitap; Cevdet Bey ve Oğulları; Tehlikeli Oyunlar;
        Aylak Adam; Anayurt Oteli; Yılanların Öcü; Bereketli Topraklar Üzerinde; Devlet Ana; Yorgun Savaşçı; Eylül; Mai ve Siyah; Araba Sevdası;
        Felatun Bey ile Rakım Efendi; İntibah; Yaprak Dökümü; Ölmeye Yatmak; Bir Düğün Gecesi; Gölgesizler; Ağrıdağı Efsanesi; Orta Direk|Ortadirek;
        Yeşil Gece; Beyaz Kale; Sevdalinka; Bir Bilim Adamının Romanı; Ateşten Gömlek; Vurun Kahpeye; Hüküm Gecesi; Sözde Kızlar; Yalnızız`,
      notes: { 'Kürk Mantolu Madonna': '1943’te yayımlandı, 2010’larda çok satanlar listesine yeniden girdi.' },
    },
    {
      id: 'edb-divan', prompt: 'Bir divan şairi söyle.', setType: 'curated', pattern: 'divan',
      answers: `Fuzuli|Fuzûlî =100; Baki|Bâkî; Nedim; Nef’i|Nefi; Şeyh Galip|Şeyh Galib; Nabi|Nâbî; Necati|Necâtî; Ahmed Paşa|Ahmet Paşa; Ahmedi;
        Şeyhi; Zati|Zâtî; Hayali|Hayâlî; Neşati; Naili; Kadı Burhaneddin; Nesimi|Nesîmî; Ali Şir Nevai|Nevai; Sabit; Leyla Hanım; Mihri Hatun;
        Zeynep Hatun; Taşlıcalı Yahya; Süleyman Çelebi; Enderunlu Vasıf; Fıtnat Hanım; Yenişehirli Avni; Keçecizade İzzet Molla|İzzet Molla;
        Nevizade Atai|Atai; Şeyhülislam Yahya; Ruhi; Ahmed-i Dai|Ahmedi Dai; Lamii Çelebi; Bağdatlı Ruhi; Sünbülzade Vehbi; Muhibbi|Kanuni`,
      notes: { Muhibbi: 'Kanuni Sultan Süleyman’ın şiirlerinde kullandığı mahlas.' },
    },
    {
      id: 'edb-ozan', prompt: 'Bir halk ozanı ya da âşık söyle.', setType: 'curated', pattern: 'folk-poet',
      answers: `Aşık Veysel|Veysel =100; Karacaoğlan; Yunus Emre; Pir Sultan Abdal|Pir Sultan; Neşet Ertaş; Aşık Mahzuni Şerif|Mahzuni Şerif|Mahzuni;
        Köroğlu; Dadaloğlu; Kaygusuz Abdal; Dertli; Erzurumlu Emrah|Emrah; Âşık Seyrani|Seyrani; Gevheri; Âşık Ömer; Kul Himmet; Aşık Daimi|Daimi;
        Âşık Şenlik|Şenlik; Âşık Reyhani|Reyhani; Davut Sulari; Ruhsati; Bayburtlu Zihni|Zihni; Sümmani; Hatayi|Şah İsmail; Aşık Feyzullah Çınar;
        Muharrem Ertaş; Abdal Musa; Kul Nesimi; Aşık Murat Çobanoğlu|Murat Çobanoğlu; Âşık İhsani; Ozan Arif; Musa Eroğlu`,
    },
    {
      id: 'edb-masal', prompt: 'Türk masallarından, destanlarından ya da halk hikâyelerinden bir kahraman söyle.', setType: 'curated', pattern: 'folk-tale',
      answers: `Keloğlan =100; Nasreddin Hoca; Dede Korkut; Köroğlu; Karagöz; Hacivat; Ferhat ile Şirin|Ferhat|Şirin; Kerem ile Aslı|Kerem|Aslı;
        Leyla ile Mecnun|Leyla|Mecnun; Deli Dumrul; Tepegöz; Battal Gazi|Seyyid Battal Gazi; Oğuz Kağan; Asena|Bozkurt; Bamsı Beyrek; Basat;
        Tahir ile Zühre; Arzu ile Kamber; Şahmeran; Alp Er Tunga; Danişmend Gazi; Sarı Saltuk; Zümrüdüanka|Simurg; Dev Anası; Hızır;
        İncili Çavuş; Bekri Mustafa; Pişekar; Kavuklu; Alpamış; Manas; Ergenekon; Er Töştük; Boğaç Han; Salur Kazan|Kazan Han`,
      notes: { 'Deli Dumrul': 'Azrail’e meydan okuyan Dede Korkut kahramanı.', Tepegöz: 'Tek gözlü dev; Basat tarafından yenilir.' },
    },
    {
      id: 'edb-sabahattinali', prompt: 'Sabahattin Ali’nin bir eserini söyle.', setType: 'closed', pattern: 'bibliography',
      answers: `Kürk Mantolu Madonna =100; İçimizdeki Şeytan =25; Kuyucaklı Yusuf =22; Değirmen; Kağnı; Ses; Yeni Dünya; Sırça Köşk; Dağlar ve Rüzgâr|Dağlar ve Rüzgar; Esirler; Kanal`,
      notes: { 'Sırça Köşk': '1947’de yayımlanan, alegorik öykülerden oluşan son kitabı.' },
    },
    {
      id: 'edb-pamuk', prompt: 'Orhan Pamuk’un bir romanını söyle.', setType: 'closed', pattern: 'bibliography',
      answers: `Masumiyet Müzesi =100; Benim Adım Kırmızı =80; Kar; Kara Kitap; Beyaz Kale; Kafamda Bir Tuhaflık; Kırmızı Saçlı Kadın;
        Cevdet Bey ve Oğulları; Sessiz Ev; Yeni Hayat; Veba Geceleri`,
      notes: { 'Cevdet Bey ve Oğulları': 'İlk romanı (1982).', 'Veba Geceleri': '2021’de yayımlandı.' },
    },
    {
      id: 'edb-yasarkemal', prompt: 'Yaşar Kemal’in bir eserini söyle.', setType: 'curated', pattern: 'bibliography',
      answers: `İnce Memed =100; Ağrıdağı Efsanesi; Ortadirek|Orta Direk; Yer Demir Gök Bakır; Ölmez Otu; Binboğalar Efsanesi; Teneke;
        Demirciler Çarşısı Cinayeti; Yusufçuk Yusuf; Deniz Küstü; Kuşlar da Gitti; Çakırcalı Efe; Yılanı Öldürseler; Al Gözüm Seyreyle Salih;
        Fırat Suyu Kan Akıyor Baksana; Karıncanın Su İçtiği; Tanyeri Horozları; Kale Kapısı; Yağmurcuk Kuşu; Hüyükteki Nar Ağacı; Bir Ada Hikâyesi; Sarı Sıcak`,
    },
    {
      id: 'edb-akim', prompt: 'Türk edebiyatında bir akım, topluluk ya da dönem söyle.', setType: 'curated', pattern: 'movement',
      answers: `Divan edebiyatı =100; Tanzimat; Servet-i Fünun|Edebiyat-ı Cedide; Milli Edebiyat; Garip|Birinci Yeni|Garipçiler; İkinci Yeni;
        Halk edebiyatı; Fecr-i Ati; Beş Hececiler; Yedi Meşaleciler; Toplumcu Gerçekçilik; Tekke edebiyatı; Hisarcılar; Maviciler; Cumhuriyet dönemi;
        Mavi Anadoluculuk; Köy edebiyatı; Sembolizm; Mistisizm; Tasavvuf edebiyatı; Postmodernizm; Sözlü edebiyat`,
    },
    {
      id: 'edb-oyku', prompt: 'Öyküleriyle bilinen bir Türk yazar söyle.', setType: 'curated', pattern: 'story-writer',
      answers: `Sait Faik Abasıyanık|Sait Faik =100; Ömer Seyfettin; Sabahattin Ali; Memduh Şevket Esendal; Orhan Kemal; Haldun Taner; Aziz Nesin;
        Füruzan; Tomris Uyar; Vüs’at O. Bener|Vüsat Bener; Bilge Karasu; Sevim Burak; Ferit Edgü; Mustafa Kutlu; Rasim Özdenören; Sevgi Soysal;
        Nezihe Meriç; Selim İleri; Murathan Mungan; Hasan Ali Toptaş; Refik Halit Karay; Necati Tosuner; Samim Kocagöz; Fakir Baykurt;
        Leyla Erbil; Oktay Akbal; Tarık Dursun K.|Tarık Dursun; Bekir Yıldız; Feyza Hepçilingirler; Cemil Kavukçu; Ahmet Hamdi Tanpınar`,
    },
  ],
};
