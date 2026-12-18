// Gündelik Hayat & Kültür.

export default {
  id: 'gundelik',
  name: 'Gündelik Hayat & Kültür',
  icon: '☕',
  order: 10,
  questions: [
    {
      id: 'gun-giyim', prompt: 'Bir Türk giyim markası söyle.', setType: 'curated', pattern: 'fashion',
      answers: `LC Waikiki|LCW =100; Koton; DeFacto; Mavi|Mavi Jeans; Colin’s|Colins; Vakko; Beymen; İpekyol; Network; Kiğılı; Damat; Ramsey; Avva;
        Altınyıldız; Penti; Suwen; Loft; Machka; Twist; Mudo; Derimod; Desa; Hotiç; Kinetix; Jakamen; Sarar; Hatemoğlu; Yargıcı; Roman; Adl;
        Oxxo; Faik Sönmez; Tudors; Dagi; Kip; Lufian`,
    },
    {
      id: 'gun-gida', prompt: 'Bir Türk gıda ya da içecek markası söyle.', setType: 'curated', pattern: 'food-brand',
      answers: `Ülker =100; Eti; Torku; Pınar; Sütaş; Tadım; Tat; Tamek; Uludağ|Uludağ Gazoz; Kızılay; Beypazarı; Erikli; Hayat Su; Yudum; Komili;
        Filiz; Nuh’un Ankara Makarnası|Nuh’un Ankara; Doğadan; Çaykur; Dimes; Çamlıca; Koska; Hafız Mustafa; Hacı Bekir; Eker; İçim; Sek; Tukaş;
        Kent|Kent Şekerleme; Şölen; Banvit; Şenpiliç; Keskinoğlu; Namet; Apikoğlu; Fiskobirlik; Tariş; Marmarabirlik; Dardanel; Superfresh;
        Bizim Mutfak; Kemal Kükrer; Elvan; Pastavilla`,
    },
    {
      id: 'gun-banka', prompt: 'Türkiye’de faaliyet göstermiş (bugün ya da geçmişte) bir banka söyle.', setType: 'curated', pattern: 'bank',
      suffixes: ['bankası', 'bank'],
      answers: `Ziraat Bankası|Ziraat =100; İş Bankası|Türkiye İş Bankası; Garanti|Garanti BBVA; Akbank; Yapı Kredi; Halkbank|Halk Bankası; Vakıfbank|Vakıflar Bankası;
        QNB|QNB Finansbank|Finansbank; Denizbank; TEB|Türk Ekonomi Bankası; ING; HSBC; Şekerbank; Odeabank; Fibabanka; Anadolubank; Alternatif Bank;
        Burgan Bank; ICBC Turkey; Kuveyt Türk; Albaraka|Albaraka Türk; Türkiye Finans; Vakıf Katılım; Ziraat Katılım; Emlak Katılım; Enpara;
        Citibank; Aktif Bank; Eximbank|Türk Eximbank; İller Bankası; Merkez Bankası|TCMB; Pamukbank; İmar Bankası; Demirbank; Osmanlı Bankası;
        Emlak Bankası; Egebank; Sümerbank; Etibank; Tekstilbank`,
      notes: { 'Osmanlı Bankası': '1856’da kuruldu; bir dönem Osmanlı’nın merkez bankası işlevini gördü.' },
    },
    {
      id: 'gun-kanal', prompt: 'Bir Türk televizyon kanalı söyle.', setType: 'curated', pattern: 'tv',
      answers: `TRT 1|TRT =100; ATV; Kanal D; Show TV|Show; Star TV|Star; Fox|Now|Now TV; TV8; Kanal 7; Beyaz TV; TRT Haber; TRT Spor; TRT Çocuk;
        CNN Türk; NTV; Habertürk; Halk TV; Sözcü TV; Tele1; TGRT Haber; A Haber; Ülke TV; 24 TV; 360; Ekol TV; Flash TV; Kanal 6; Cine5;
        interStar; TV8,5|TV 8.5; Teve2; DMAX; TLC; Kral TV; Power TV; Number One; A Spor; beIN Sports; Bloomberg HT; TRT Belgesel; TRT Müzik;
        TRT Avaz; TRT World; Minika|Minika Çocuk; TRT 2; TRT 3; Kanal B; Euro D; Show Max`,
    },
    {
      id: 'gun-gazete', prompt: 'Bir Türk gazetesi söyle (bugün ya da geçmişte).', setType: 'curated', pattern: 'newspaper', suffixes: ['gazetesi'],
      answers: `Hürriyet =100; Sabah; Milliyet; Sözcü; Cumhuriyet; Posta; Fanatik; Türkiye; Yeni Şafak; Akşam; Star; Takvim; Habertürk; Vatan;
        Karar; BirGün; Evrensel; Yeniçağ; Dünya; Fotomaç; Milli Gazete; Yeni Asır; Tercüman; Zaman; Radikal; Taraf; Güneş; Bugün; Günaydın;
        Tan; Yeni Akit|Akit|Vakit; Aydınlık; Korkusuz; Diriliş Postası; Türkgün; Yeni Asya; Agos; Ulus; Son Posta; Tasvir-i Efkâr|Tasvir-i Efkar;
        Takvim-i Vekayi; Tercüman-ı Ahval; Ceride-i Havadis`,
      notes: { 'Takvim-i Vekayi': '1831’de çıkan ilk Türkçe gazete; resmi gazete niteliğindeydi.', 'Tercüman-ı Ahval': '1860; ilk özel Türk gazetesi.' },
    },
    {
      id: 'gun-bayram', prompt: 'Türkiye’de bir resmi tatil ya da bayram söyle.', setType: 'closed', pattern: 'holiday', suffixes: ['bayramı'],
      answers: `Ramazan Bayramı|Şeker Bayramı|Ramazan =100; Kurban Bayramı|Kurban =90; Cumhuriyet Bayramı|29 Ekim|Cumhuriyet =70;
        Ulusal Egemenlik ve Çocuk Bayramı|23 Nisan|Çocuk Bayramı =60; Atatürk’ü Anma, Gençlik ve Spor Bayramı|19 Mayıs|Gençlik ve Spor Bayramı =45;
        Zafer Bayramı|30 Ağustos|Zafer =40; Yılbaşı|1 Ocak =35; Emek ve Dayanışma Günü|1 Mayıs|İşçi Bayramı =20; Demokrasi ve Milli Birlik Günü|15 Temmuz =10;
        Arife|Arife günü =5`,
      notes: { Arife: 'Bayramlardan önceki gün; resmi olarak yarım gün tatil.' },
    },
    {
      id: 'gun-otomobil', prompt: 'Türkiye’de üretilmiş bir otomobil modeli söyle (bugün ya da geçmişte).', setType: 'curated', pattern: 'car',
      answers: `Togg|Togg T10X|T10X =100; Tofaş Şahin|Şahin; Anadol; Devrim; Tofaş Doğan|Doğan; Tofaş Kartal|Kartal; Murat 124|Murat; Murat 131;
        Renault 12|Toros|Renault Toros; Fiat Egea|Egea; Renault Clio|Clio; Fiat Tempra|Tempra; Fiat Tipo|Tipo; Renault 9|Broadway|Renault Broadway;
        Renault 11|Flash; Renault 19|Europa; Fiat Uno|Uno; Fiat Palio|Palio; Fiat Albea|Albea; Fiat Linea|Linea; Fiat Doblo|Doblo; Fiat Serçe|Serçe;
        Renault Mégane|Megane; Renault Fluence|Fluence; Renault Symbol|Symbol; Toyota Corolla|Corolla; Toyota C-HR|C-HR; Toyota Auris|Auris;
        Hyundai i20|i20; Hyundai i10|i10; Hyundai Accent|Accent; Honda Civic|Civic; Ford Transit|Transit; Ford Courier|Courier; Ford Connect|Connect;
        Tofaş Fiat 131; Ford Taunus|Taunus`,
      notes: { Devrim: '1961’de Eskişehir’de 129 günde yapılan ilk yerli otomobil.', Anadol: '1966’dan itibaren Otosan’ın ürettiği, fiberglas gövdeli ilk seri üretim yerli otomobil.' },
    },
    {
      id: 'gun-elsanati', prompt: 'Geleneksel bir Türk el sanatı söyle.', setType: 'curated', pattern: 'craft',
      answers: `Ebru =100; Hat|Hat sanatı|Hüsn-i hat; Çini; Halı dokuma|Halı|Halıcılık; Kilim; Minyatür; Tezhip; Seramik|Çömlekçilik; Bakırcılık|Bakır işçiliği;
        Telkari; Oya|İğne oyası; Ahşap oymacılığı; Sedef kakma|Sedefkârlık; Lüle taşı; Nazar boncuğu|Cam boncuk; Keçe|Keçecilik; Yazmacılık|Tokat yazması;
        Bıçakçılık; Sepetçilik|Sepet örme; Kaşıkçılık; Ciltçilik|Cilt; Kalemişi; Kündekari; Taş oymacılığı; Oltu taşı; Dokumacılık; Hasır örme;
        Cam üfleme|Camcılık; Gölge oyunu|Karagöz; Kehribar işçiliği; Gümüş işlemeciliği; Mozaik; Abani; Kazaziye; Kemik işçiliği`,
      notes: { Kazaziye: 'Bayburt ve çevresinde ince tellerle yapılan, UNESCO listesine giren el sanatı.' },
    },
    {
      id: 'gun-market', prompt: 'Türkiye’de bir market zinciri söyle (bugün ya da geçmişte).', setType: 'curated', pattern: 'retail',
      answers: `BİM|Bim =100; A101; Migros; ŞOK|Şok; CarrefourSA|Carrefour; Metro|Metro Market; File; Macrocenter; Happy Center; Hakmar; Bizim Toptan;
        Tarım Kredi|Tarım Kredi Kooperatif Marketleri; Onur Market; Yunus Market; Mopaş; Özdilek; Kiler; Real; Tansaş; Gima; Kipa; Altunbilekler;
        Seç Market; Pehlivanoğlu; Uyum Market; Getir; Show Market; Makromarket; Afra Market; Çağdaş Market; Ekomini; Bizim Market`,
    },
    {
      id: 'gun-gelenek', prompt: 'Türkiye’de yaşayan bir gelenek ya da âdet söyle.', setType: 'curated', pattern: 'tradition',
      answers: `Kına gecesi =100; Bayramlaşma|El öpme|Bayramda el öpme; Kız isteme; Nişan; Sünnet düğünü|Sünnet; Hıdrellez; Nazar boncuğu|Nazar;
        Kahve falı|Fal; Asker uğurlama; Bayram harçlığı; Çeyiz|Çeyiz hazırlama; Damat kahvesi|Tuzlu kahve; Söz|Söz kesme; Mevlit; Aşure dağıtma|Aşure günü;
        Arkasından su dökme|Su dökme; Kurşun dökme; Diş buğdayı|Diş hediği; Lohusa şerbeti; Kırkı çıkarma; Gelin hamamı; Nevruz; Ramazan davulcusu|Davulcu;
        Yağmur duası; Dilek ağacı|Çaput bağlama; Komşuya tabak dolu dönme|Tabağı boş göndermemek; Yeni eve tuz ekmek; Halay; Fitre; İftar; Sahur;
        Bohça; Cenaze helvası|Ölü helvası`,
    },
    {
      id: 'gun-universite', prompt: 'Türkiye’de bir üniversite söyle.', setType: 'curated', pattern: 'university', suffixes: ['üniversitesi'],
      answers: `Boğaziçi =100; ODTÜ|Orta Doğu Teknik; İTÜ|İstanbul Teknik; İstanbul Üniversitesi|İstanbul; Ankara Üniversitesi|Ankara; Hacettepe; Bilkent; Koç;
        Sabancı; Ege; Dokuz Eylül|DEÜ; Marmara; Yıldız Teknik|YTÜ; Gazi; Anadolu; Çukurova; Atatürk Üniversitesi|Atatürk; Karadeniz Teknik|KTÜ;
        Uludağ|Bursa Uludağ; Selçuk; Akdeniz; Erciyes; Galatasaray Üniversitesi|Galatasaray; Mimar Sinan|Mimar Sinan Güzel Sanatlar; Bahçeşehir;
        Yeditepe; Özyeğin; Kadir Has; Bilgi|İstanbul Bilgi; Başkent; TOBB ETÜ|TOBB; Atılım; Çankaya; Ondokuz Mayıs; Pamukkale; Eskişehir Osmangazi;
        Sakarya; Kocaeli; Trakya; Fırat; İnönü; Dicle; Harran; Medipol; Bezmialem`,
      notes: { 'İstanbul Üniversitesi': 'Kökeni 1453’e, Fatih’in kurduğu medreselere dayandırılır.' },
    },
    {
      id: 'gun-bilim', prompt: 'Türk bilim insanı ya da mucit söyle (her dönemden).', setType: 'curated', pattern: 'scientist',
      answers: `Aziz Sancar =100; Uğur Şahin; Özlem Türeci; Cahit Arf; Gazi Yaşargil|Mahmut Gazi Yaşargil; Canan Dağdeviren; Hulusi Behçet; Oktay Sinanoğlu;
        Feza Gürsey; Ali Kuşçu; Takiyüddin; Uluğ Bey; El-Cezeri|Cezeri; Hezarfen Ahmed Çelebi|Hezarfen; Lagari Hasan Çelebi; Mehmet Öz; Erdal Arıkan;
        Gökhan Hotamışlıgil; Afet İnan; Mustafa İnan; Behram Kurşunoğlu; Ali Erdemir; Selçuk Bayraktar; Piri Reis; Katip Çelebi`,
      notes: { 'Aziz Sancar': '2015 Nobel Kimya Ödülü, DNA onarımı çalışmaları.', 'Cahit Arf': 'Arf değişmezi ile tanınır; 10 TL banknotunda yer aldı.' },
    },
  ],
};
