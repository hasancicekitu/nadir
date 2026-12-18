// Spor.

export default {
  id: 'spor',
  name: 'Spor',
  icon: '⚽',
  order: 9,
  questions: [
    {
      id: 'spor-kulup', prompt: 'Süper Lig’de (1959’dan bu yana) en az bir sezon oynamış bir futbol kulübü söyle.', setType: 'curated', pattern: 'club',
      info: 'Bugün alt ligde olanlar da geçerli.',
      answers: `Galatasaray|Cimbom =100; Fenerbahçe =95; Beşiktaş =85; Trabzonspor|Trabzon =50; Bursaspor; Başakşehir|İstanbul Başakşehir|İstanbul BB;
        Göztepe; Ankaragücü|MKE Ankaragücü; Gençlerbirliği; Sivasspor; Kayserispor; Konyaspor; Antalyaspor; Samsunspor; Denizlispor;
        Eskişehirspor; Kocaelispor; Sakaryaspor; Altay; Karşıyaka; Gaziantepspor; Gaziantep FK; Alanyaspor; Çaykur Rizespor|Rizespor;
        Kasımpaşa; Malatyaspor|Yeni Malatyaspor; Hatayspor; Adana Demirspor; Adanaspor; Giresunspor; Kardemir Karabükspor|Karabükspor;
        Akhisarspor|Akhisar Belediyespor; Mersin İdmanyurdu; Fatih Karagümrük|Karagümrük; Ümraniyespor; İstanbulspor; Pendikspor; Eyüpspor;
        Bodrum FK|Bodrumspor; Orduspor; Zonguldakspor; Boluspor; Elazığspor; Diyarbakırspor; Erzurumspor|BB Erzurumspor; Manisaspor|Vestel Manisaspor;
        Kayseri Erciyesspor|Erciyesspor; Vefa; Beykoz; Sarıyer; Zeytinburnuspor; Aydınspor; Vanspor; Çanakkale Dardanelspor|Dardanelspor;
        Yozgatspor; Şekerspor; Siirt Jetpa|Jetpa; İstanbul Büyükşehir Belediyespor; Petrol Ofisi; Feriköy`,
      notes: { Sarıyer: '1980’ler ve 90’larda Süper Lig’de (o zamanki 1. Lig) oynadı.', Vefa: 'Lig 1959’da kurulduğunda ilk sezonda yer aldı.' },
    },
    {
      id: 'spor-futbolcu', prompt: 'Türk milli takımında oynamış bir futbolcu söyle.', setType: 'curated', pattern: 'footballer',
      answers: `Hakan Şükür =100; Arda Güler; Arda Turan; Hakan Çalhanoğlu|Çalhanoğlu; Rüştü Reçber|Rüştü; Kenan Yıldız; Emre Belözoğlu; Metin Oktay; Lefter Küçükandonyadis|Lefter|Küçükandonyadis;
        Tuncay Şanlı; Nihat Kahveci; Alpay Özalan|Alpay; Bülent Korkmaz; Tugay Kerimoğlu|Tugay; Ümit Davala|Ümit Aydın Davala; Hasan Şaş|Hasan Gökhan Şaş; Sergen Yalçın|Sergen; Tanju Çolak|Tanju;
        Rıdvan Dilmen; Oğuz Çetin|Ahmet Oğuz Çetin; Feyyaz Uçar|Feyyaz; Metin Tekin; Rıza Çalımbay; Fatih Terim; Can Bartu; Burak Yılmaz; Cenk Tosun; Volkan Demirel;
        Selçuk İnan; Hamit Altıntop; Halil Altıntop; Nuri Şahin; Gökhan Gönül; Merih Demiral|Merih; Ferdi Kadıoğlu|Ferdi Erenay Kadıoğlu; Kerem Aktürkoğlu|Muhammed Kerem Aktürkoğlu; Barış Alper Yılmaz;
        Altay Bayındır; Uğurcan Çakır; Çağlar Söyüncü; Ozan Tufan; Yusuf Yazıcı; Oğuzhan Özyakup; Mehmet Topal; Semih Şentürk; Okan Buruk;
        Ergün Penbe; Ogün Temizkanoğlu; Turgay Şeren; Fatih Akyel; Gökdeniz Karadeniz|Gökdeniz; Mert Günok; Orkun Kökçü; Abdülkerim Bardakcı; Cemil Turan; Zeki Rıza Sporel|Mehmed Zeki Sporel`,
      notes: { 'Hakan Şükür': '2002 Dünya Kupası’nda Güney Kore’ye 11. saniyede attığı golle tarihe geçti.', 'Zeki Rıza Sporel': 'Milli takımın ilk golünü atan futbolcu (1923).' },
    },
    {
      id: 'spor-nba', prompt: 'NBA’de forma giymiş bir Türk basketbolcu söyle.', setType: 'closed', pattern: 'nba',
      answers: `Hidayet Türkoğlu|Hedo Türkoğlu|Hedo =100; Alperen Şengün|Alperen =80; Mehmet Okur|Memo =60; Enes Kanter|Enes Kanter Freedom; Cedi Osman;
        Ömer Aşık; Ersan İlyasova; Furkan Korkmaz; Semih Erden; Mirsad Türkcan; Furkan Aldemir; Ömer Yurtseven; Adem Bona`,
      notes: { 'Mirsad Türkcan': '1999’da NBA’de oynayan ilk Türk basketbolcu.', 'Mehmet Okur': '2004’te Detroit Pistons ile NBA şampiyonu oldu.' },
    },
    {
      id: 'spor-olimpiyat', prompt: 'Olimpiyat madalyası kazanmış bir Türk sporcu söyle.', setType: 'curated', pattern: 'olympian',
      answers: `Naim Süleymanoğlu =100; Yusuf Dikeç =70; Mete Gazoz; Halil Mutlu; Hamza Yerlikaya; Taha Akgül; Rıza Kayaalp; Busenaz Sürmeneli; Nurcan Taylan;
        Servet Tazegül; Yasemin Adar; Elvan Abeylegesse; Yaşar Doğu; Hamit Kaplan; Mahmut Atalay; Nur Tatar; Şevval İlayda Tarhan; Ahmet Ayık;
        Gazanfer Bilge; Mithat Bayrak; Mustafa Dağıstanlı; Hasan Gemici; Nasuh Akar; Celal Atik; Yaşar Erkan; Bahri Tanrıkulu; Hatice Akbaş;
        Ferhat Arıcan; Buse Naz Çakıroğlu|Busenaz Çakıroğlu; Hüseyin Akbaş; Tevfik Kış; Ramazan Şahin; Şeref Eroğlu`,
      notes: { 'Yaşar Erkan': '1936 Berlin’de Türkiye’nin ilk olimpiyat altınını kazandı.', 'Yusuf Dikeç': '2024 Paris’te karma takım atıcılıkta gümüş madalya.' },
    },
    {
      id: 'spor-dal', prompt: 'Türkiye’nin olimpiyat madalyası kazandığı bir spor dalı söyle.', setType: 'closed', pattern: 'olympic-sport',
      info: 'Yaz Olimpiyatları, 2024 dahil.',
      answers: `Güreş =100; Halter; Tekvando|Taekwondo; Boks; Atletizm; Okçuluk; Atıcılık; Karate; Jimnastik|Artistik jimnastik`,
      notes: { Güreş: 'Türkiye’nin olimpiyat madalyalarının yarısından fazlası güreşten.' },
    },
    {
      id: 'spor-voleybol', prompt: 'Filenin Sultanları’nda (A Milli Kadın Voleybol Takımı) oynamış bir oyuncu söyle.', setType: 'curated', pattern: 'volleyball',
      answers: `Eda Erdem|Eda Erdem Dündar =100; Ebrar Karakurt; Zehra Güneş; Melissa Vargas; Naz Aydemir|Naz Aydemir Akyol; Gizem Örge; Neslihan Demir|Neslihan Darnel;
        Meliha İsmailoğlu|Meliha Diken; Hande Baladın; Cansu Özbay; Elif Şahin; Simge Aköz|Simge Şebnem Aköz; Saliha Şahin; Kübra Akman; Aslı Kalaç;
        İlkin Aydın; Derya Cebecioğlu; Seda Tokatlıoğlu; Bahar Toksoy; Gözde Kırdar; Özge Kırdar; Nilay Özdemir; Ayça Aykaç; Polen Uslupehlivan;
        Esra Gümüş; Nursevil Aydınlar; Yasemin Güveli; Gülden Kayalar; Neriman Özsoy; Tuğba Şenoğlu`,
      notes: { 'Melissa Vargas': '2021’de Türk vatandaşı oldu; 2023 Avrupa Şampiyonası ve Milletler Ligi şampiyonluklarında oynadı.' },
    },
    {
      id: 'spor-hoca', prompt: 'Bir Türk futbol teknik direktörü söyle.', setType: 'curated', pattern: 'coach',
      answers: `Fatih Terim =100; Şenol Güneş; Mustafa Denizli; Abdullah Avcı; Okan Buruk; Ersun Yanal; Aykut Kocaman; Sergen Yalçın; Hamza Hamzaoğlu;
        Rıza Çalımbay; Ünal Karaman; Tolunay Kafkas; Samet Aybaba; Hikmet Karaman; Yılmaz Vural; Güvenç Kurtar; Bülent Korkmaz; Hakan Kutlu;
        Ertuğrul Sağlam; Mesut Bakkal; Mehmet Altıparmak; Tamer Tuna; Bülent Uygun; Ziya Doğan; Ömer Erdoğan; Fuat Çapa; Giray Bulak;
        Raşit Çetiner; Emre Belözoğlu; Volkan Demirel; Coşkun Özarı; Gündüz Kılıç; Özkan Sümer; Tınaz Tırpan; Metin Türel; İsmail Kartal; Kenan Koçak`,
      notes: { 'Gündüz Kılıç': '“Baba Gündüz”; Galatasaray’ın efsane futbolcusu ve hocası.' },
    },
    {
      id: 'spor-basket-kulup', prompt: 'Türkiye Basketbol Ligi’nde oynamış bir kulüp söyle.', setType: 'curated', pattern: 'basketball-club',
      answers: `Anadolu Efes|Efes|Efes Pilsen =100; Fenerbahçe|Fenerbahçe Beko|Fenerbahçe Ülker; Galatasaray; Beşiktaş; Darüşşafaka; Türk Telekom; Tofaş;
        Pınar Karşıyaka|Karşıyaka; Bahçeşehir Koleji; Büyükçekmece; Bursaspor; Gaziantep Basketbol|Gaziantep; Banvit|Bandırma; Ülkerspor|Ülker;
        Eczacıbaşı; Tuborg Pilsener|Tuborg; Oyak Renault; Trabzonspor; Erdemirspor; Aliağa Petkim|Petkimspor; Konyaspor; Merkezefendi|Denizli Basket;
        Yalovaspor|Yalova; Mersin Büyükşehir|Mersin; İTÜ; Muratpaşa; Manisa Büyükşehir|Manisa; Frutti Extra Bursaspor; Samsunspor`,
    },
    {
      id: 'spor-oyun', prompt: 'Geleneksel bir Türk sporu ya da çocukluk sokak oyunu söyle.', setType: 'curated', pattern: 'games',
      answers: `Yağlı güreş =100; Saklambaç; Körebe; Yakan top; Seksek; İp atlama; Cirit; Okçuluk; Misket|Bilye; Çelik çomak; Birdirbir; Uzun eşek;
        Mendil kapmaca; Elim sende|Ebelemece; Kutu kutu pense; İstop; Beştaş; Dokuz taş; Topaç; Uçurtma; Deve güreşi; Aşık atma|Aşık;
        Aba güreşi; Karakucak güreşi; Boğa güreşi; Tavla; Okey; Dama; Mangala; Yerden yüksek; Halat çekme; Çuval yarışı`,
      notes: { Mangala: 'Orta Asya’dan gelen, taşlarla oynanan strateji oyunu.', 'Yağlı güreş': 'Kırkpınar, dünyanın kesintisiz düzenlenen en eski spor organizasyonlarından.' },
    },
    {
      id: 'spor-tesis', prompt: 'Türkiye’de bir futbol stadyumu söyle.', setType: 'curated', pattern: 'stadium', suffixes: ['stadyumu', 'stadı'],
      answers: `Şükrü Saracoğlu|Ülker Stadyumu|Kadıköy =100; Ali Sami Yen|Rams Park|Türk Telekom Arena|Nef Stadyumu; Vodafone Park|İnönü|Tüpraş Stadyumu|Beşiktaş Stadyumu;
        Atatürk Olimpiyat; Papara Park|Şenol Güneş|Medical Park|Avni Aker; Timsah Arena|Bursa Büyükşehir; Fatih Terim; Gürsel Aksel; Alsancak; Eryaman;
        19 Mayıs; Konya Büyükşehir|Konya Metropolitan; Kadir Has; Yeni 4 Eylül|4 Eylül; Antalya Stadyumu|Corendon Airlines Park; Kalyon|Gaziantep Stadyumu;
        Samsun 19 Mayıs|Yeni 19 Mayıs; Çaykur Didi; Recep Tayyip Erdoğan Stadyumu; Kocaeli Stadyumu; Yeni Adana; Mersin Stadyumu; Hatay Stadyumu;
        Çotanak; Eskişehir Yeni Atatürk; Denizli Atatürk; Malatya Stadyumu; Bahçeşehir Okulları Stadyumu; Atatürk Stadyumu`,
    },
  ],
};
