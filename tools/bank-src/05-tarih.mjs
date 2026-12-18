// Tarih. Ottoman sultan aliases are generated: "II. Mehmed", "2. Mehmet", "Mehmet II",
// "ikinci Mehmed", "Fatih", "Fatih Sultan Mehmet" all resolve (ordinals + ignoreWords in the matcher).

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
// Spelling variants players actually type.
const VARIANTS = {
  Mehmed: ['Mehmet'], Murad: ['Murat'], Bayezid: ['Bayezit', 'Beyazıt', 'Beyazit', 'Bayazıt'], Ahmed: ['Ahmet'],
  Mahmud: ['Mahmut'], Abdülhamid: ['Abdülhamit', 'Abdulhamid'], Abdülmecid: ['Abdülmecit', 'Abdulmecid'],
  Abdülaziz: ['Abdulaziz'], Vahdeddin: ['Vahdettin', 'Vahideddin'], Reşad: ['Reşat'], Süleyman: [], Selim: [], Osman: [], Mustafa: [], İbrahim: [],
  Orhan: [],
};

function sultan(n, name, epithets = [], extra = []) {
  const names = [name, ...(VARIANTS[name] || [])];
  const text = n ? `${ROMAN[n]}. ${name}` : name;
  const aliases = new Set(extra);
  for (const nm of names) {
    if (n) aliases.add(`${ROMAN[n]}. ${nm}`);
    else aliases.add(nm);
    for (const e of epithets) {
      aliases.add(e);
      aliases.add(`${e} ${nm}`);
    }
  }
  aliases.delete(text);
  return [text, ...aliases].join('|');
}

const SULTANS = [
  sultan(2, 'Mehmed', ['Fatih']) + ' =100',
  sultan(1, 'Süleyman', ['Kanuni', 'Muhteşem Süleyman']) + ' =85',
  sultan(1, 'Selim', ['Yavuz']) + ' =45',
  sultan(0, 'Osman', ['Osman Gazi', 'Osman Bey'], ['I. Osman']) + ' =40',
  sultan(2, 'Abdülhamid', ['Ulu Hakan']) + ' =35',
  sultan(0, 'Orhan', ['Orhan Gazi', 'Orhan Bey']),
  sultan(1, 'Bayezid', ['Yıldırım']),
  sultan(1, 'Murad', ['Hüdavendigar']),
  sultan(4, 'Murad', ['Bağdat Fatihi']),
  sultan(6, 'Mehmed', [], ['Vahdeddin', 'Vahdettin', 'Mehmed Vahdeddin', 'Mehmet Vahdettin']),
  sultan(2, 'Osman', ['Genç Osman']),
  sultan(2, 'Murad'),
  sultan(2, 'Mahmud'),
  sultan(3, 'Selim'),
  sultan(0, 'Abdülmecid', [], ['I. Abdülmecid']),
  sultan(0, 'Abdülaziz'),
  sultan(1, 'Ahmed'),
  sultan(4, 'Mehmed', ['Avcı']),
  sultan(5, 'Mehmed', [], ['Mehmed Reşad', 'Mehmet Reşat', 'Reşad', 'Reşat']),
  sultan(0, 'İbrahim', ['Deli İbrahim'], ['I. İbrahim']),
  sultan(2, 'Bayezid'),
  sultan(1, 'Mehmed', ['Çelebi Mehmed', 'Mehmed Çelebi']),
  sultan(3, 'Murad'),
  sultan(2, 'Selim', ['Sarı Selim']),
  sultan(3, 'Ahmed'),
  sultan(5, 'Murad'),
  sultan(3, 'Mehmed'),
  sultan(1, 'Mustafa'),
  sultan(1, 'Mahmud'),
  sultan(2, 'Mustafa'),
  sultan(3, 'Mustafa'),
  sultan(4, 'Mustafa'),
  sultan(2, 'Süleyman'),
  sultan(2, 'Ahmed'),
  sultan(3, 'Osman'),
  sultan(1, 'Abdülhamid'),
].join(';\n');

const which = (n) => `Hangi ${n}? Sırasıyla yaz: ör. II. ${n}`;
const SULTAN_HINTS = {};
for (const [n, vs] of Object.entries({ Mehmed: ['Mehmet'], Murad: ['Murat'], Selim: [], Mustafa: [], Ahmed: ['Ahmet'], Mahmud: ['Mahmut'], Bayezid: ['Bayezit', 'Beyazıt'], Süleyman: [], Abdülhamid: ['Abdülhamit'] })) {
  for (const v of [n, ...vs]) SULTAN_HINTS[v] = which(n);
}

export default {
  id: 'tarih',
  name: 'Tarih',
  icon: '🏛️',
  order: 5,
  questions: [
    {
      id: 'tarih-padisah', prompt: 'Bir Osmanlı padişahı söyle.', setType: 'closed', pattern: 'sultan',
      info: '36 padişah. Aynı adı taşıyanlar için sırasını yaz: II. Mehmed, IV. Murad…',
      ordinals: true, ignoreWords: ['sultan', 'han'], hints: SULTAN_HINTS, s: 1.15,
      answers: SULTANS,
      notes: {
        'IV. Murad': 'Bağdat’ı geri alan, tütün ve kahve yasaklarıyla bilinen padişah.',
        'V. Murad': 'Sadece 93 gün tahtta kaldı.',
        'II. Süleyman': 'Kanuni’den yaklaşık 120 yıl sonra tahta çıktı.',
        'Orhan': 'Bursa’yı başkent yaptı; ilk Osmanlı akçesini bastırdı.',
      },
    },
    {
      id: 'tarih-cumhurbaskani', prompt: 'Türkiye Cumhuriyeti’nin cumhurbaşkanlarından birini söyle.', setType: 'closed', pattern: 'president',
      answers: `Mustafa Kemal Atatürk|Atatürk|Mustafa Kemal =100; İsmet İnönü|İnönü =45; Recep Tayyip Erdoğan|Erdoğan =40; Turgut Özal|Özal; Süleyman Demirel|Demirel;
        Abdullah Gül|Gül; Ahmet Necdet Sezer|Sezer|Necdet Sezer; Kenan Evren|Evren; Celal Bayar|Bayar; Cemal Gürsel|Gürsel; Cevdet Sunay|Sunay; Fahri Korutürk|Korutürk`,
    },
    {
      id: 'tarih-basbakan', prompt: '1923–2018 arasında görev yapmış bir başbakan söyle.', setType: 'closed', pattern: 'pm',
      answers: `Adnan Menderes|Menderes =100; Bülent Ecevit|Ecevit; Süleyman Demirel|Demirel; Turgut Özal|Özal; İsmet İnönü|İnönü; Tansu Çiller|Çiller;
        Recep Tayyip Erdoğan|Erdoğan; Necmettin Erbakan|Erbakan; Mesut Yılmaz; Binali Yıldırım; Ahmet Davutoğlu|Davutoğlu; Abdullah Gül;
        Celal Bayar|Bayar; Yıldırım Akbulut|Akbulut; Fethi Okyar|Ali Fethi Okyar; Refik Saydam|Saydam; Şükrü Saracoğlu|Saracoğlu; Cemal Gürsel;
        Nihat Erim; Recep Peker; Hasan Saka; Şemsettin Günaltay|Günaltay; Suat Hayri Ürgüplü|Ürgüplü; Ferit Melen; Naim Talu; Sadi Irmak; Bülend Ulusu|Bülent Ulusu`,
      notes: { 'Tansu Çiller': 'Türkiye’nin ilk kadın başbakanı.', 'Sadi Irmak': 'Güvenoyu alamayan bir hükümeti kurdu.' },
    },
    {
      id: 'tarih-devrim', prompt: 'Atatürk döneminde yapılan bir devrim ya da yenilik söyle.', setType: 'curated', pattern: 'reform',
      answers: `Harf devrimi|Harf inkılabı|Yeni Türk alfabesi|Latin alfabesi|Alfabe =100; Cumhuriyetin ilanı|Cumhuriyet; Soyadı kanunu|Soyadı;
        Kadınlara seçme ve seçilme hakkı|Kadınlara seçme hakkı|Kadın hakları; Saltanatın kaldırılması|Saltanat; Hilafetin kaldırılması|Halifelik|Hilafet;
        Şapka kanunu|Şapka; Medeni kanun; Tevhid-i Tedrisat|Öğretim birliği; Laiklik; Tekke ve zaviyelerin kapatılması|Tekke ve zaviyeler;
        Ölçü birimleri|Metrik sistem; Miladi takvim|Takvim; Uluslararası saat|Saat; Hafta tatili|Pazar tatili; Kılık kıyafet kanunu|Kılık kıyafet;
        Millet mektepleri; Lakap ve unvanların kaldırılması; Türk Tarih Kurumu; Türk Dil Kurumu; Üniversite reformu|1933 üniversite reformu;
        Aşar vergisinin kaldırılması|Aşar; Kabotaj kanunu|Kabotaj; Teşvik-i Sanayi Kanunu; Halkevleri; Köy enstitüleri; Merkez Bankası`,
      notes: { 'Köy enstitüleri': '1940’ta, Atatürk’ün ölümünden sonra kuruldu; ama onun eğitim çizgisinin devamı sayılır.' },
    },
    {
      id: 'tarih-kurtulus', prompt: 'Kurtuluş Savaşı’nda öne çıkan bir isim söyle.', setType: 'curated', pattern: 'war-figure',
      answers: `Mustafa Kemal|Atatürk|Mustafa Kemal Atatürk =100; İsmet İnönü|İsmet Paşa; Kazım Karabekir; Fevzi Çakmak; Nene Hatun; Halide Edib|Halide Edib Adıvar;
        Kara Fatma; Sütçü İmam; Şahin Bey; Ali Fuat Cebesoy; Rauf Orbay; Fahrettin Altay; Refet Bele; Hasan Tahsin; Yörük Ali Efe;
        Şerife Bacı; Kazım Özalp; Demirci Mehmet Efe; Topal Osman; Cafer Tayyar Eğilmez; Nurettin Paşa; Ali Çetinkaya|Kel Ali; Çerkez Ethem;
        Mürsel Bakü; Selahattin Adil; Mehmet Akif Ersoy; Gördesli Makbule; Tayyar Rahmiye`,
    },
    {
      id: 'tarih-devlet', prompt: 'Tarihte kurulmuş bir Türk devleti ya da beyliği söyle.', setType: 'curated', pattern: 'state',
      suffixes: ['devleti', 'imparatorluğu', 'beyliği', 'hanlığı', 'kağanlığı'],
      answers: `Osmanlı|Osmanlı İmparatorluğu =100; Selçuklu|Büyük Selçuklu; Göktürk|Göktürkler|Göktürk Kağanlığı; Hun|Büyük Hun|Hunlar; Uygur|Uygurlar;
        Anadolu Selçuklu|Türkiye Selçuklu; Karahanlı|Karahanlılar; Gazneli|Gazneliler; Timur|Timurlular|Timur İmparatorluğu; Babür|Babür İmparatorluğu;
        Altın Orda; Harzemşah|Harzemşahlar; Avar|Avarlar; Hazar|Hazarlar; Akkoyunlu|Akkoyunlular; Karakoyunlu|Karakoyunlular; Memlük|Memlükler;
        Karamanoğulları|Karamanoğlu; Germiyanoğulları|Germiyan; Danişmendliler|Danişmend; Saltuklu|Saltuklular; Artuklu|Artuklular; Mengücekli|Mengücekliler;
        Candaroğulları|Candaroğlu; Kırım Hanlığı|Kırım; Kazan Hanlığı|Kazan; Tolunoğulları; İhşidiler; Akhun|Akhunlar|Eftalit; Avrupa Hun;
        Kıpçak|Kıpçaklar; İtil Bulgar|Bulgarlar; Saruhanoğulları|Saruhan; Aydınoğulları|Aydınoğlu; Menteşeoğulları|Menteşe; Karesioğulları|Karesi;
        Türkiye Cumhuriyeti|Türkiye; Kuzey Kıbrıs Türk Cumhuriyeti|KKTC; Azerbaycan; Kazakistan; Özbekistan; Kırgızistan; Türkmenistan`,
    },
    {
      id: 'tarih-osmanli-kisi', prompt: 'Padişah olmayan ünlü bir Osmanlı söyle.', setType: 'curated', pattern: 'ottoman-figure',
      answers: `Mimar Sinan|Sinan =100; Piri Reis; Barbaros Hayreddin Paşa|Barbaros; Evliya Çelebi; Hürrem Sultan|Hürrem; Kösem Sultan|Kösem;
        Pargalı İbrahim Paşa|Pargalı İbrahim|Pargalı; Sokullu Mehmed Paşa|Sokullu; Katip Çelebi; Hezarfen Ahmed Çelebi|Hezarfen; Lagari Hasan Çelebi|Lagari;
        Matrakçı Nasuh|Matrakçı; Turgut Reis; Mihrimah Sultan|Mihrimah; Fuzuli; Baki; Nedim; Itri; Dede Efendi; Akşemseddin; Ali Kuşçu;
        Cem Sultan; Oruç Reis; Kemal Reis; Seydi Ali Reis; Merzifonlu Kara Mustafa Paşa|Kara Mustafa Paşa; Köprülü Mehmed Paşa|Köprülü;
        Nevşehirli Damat İbrahim Paşa; İbrahim Müteferrika; Takiyüddin; Midhat Paşa|Mithat Paşa; Namık Kemal; Şeyh Edebali; Molla Fenari;
        Hatice Turhan Sultan|Turhan Sultan; Nurbanu Sultan; Tiryaki Hasan Paşa; Hadım Süleyman Paşa`,
    },
    {
      id: 'tarih-savas', prompt: 'Türk tarihinde bir savaş ya da muharebe söyle.', setType: 'curated', pattern: 'battle',
      suffixes: ['savaşı', 'muharebesi', 'meydan muharebesi', 'zaferi', 'kuşatması', 'harekâtı', 'harekatı'],
      answers: `Çanakkale|Çanakkale Savaşı =100; Malazgirt; Sakarya; Dumlupınar|Başkomutan|Büyük Taarruz; İnönü|Birinci İnönü|İkinci İnönü; Mohaç; Kosova; Çaldıran;
        Mercidabık; Ridaniye; Preveze; Niğbolu; Varna; Ankara Savaşı|Ankara; Otlukbeli; Kösedağ; Miryokefalon; Dandanakan; Talas; Haçova;
        Viyana|Viyana Kuşatması; İstanbul’un Fethi|İstanbul; Kut’ül Amare|Kutülamare; Sarıkamış; Plevne; Navarin; İnebahtı; Belgrad; Zenta;
        Prut; Koyunhisar|Bafeus; Pelekanon; Kıbrıs Barış Harekâtı|Kıbrıs; Kore Savaşı|Kore; Sırpsındığı; Rodos; Girit|Kandiye; Kahramanmaraş Savunması|Maraş Savunması`,
    },
    {
      id: 'tarih-antlasma', prompt: 'Osmanlı ya da Türkiye’nin imzaladığı bir antlaşma söyle.', setType: 'curated', pattern: 'treaty',
      suffixes: ['antlaşması', 'anlaşması', 'barışı', 'mütarekesi', 'ateşkesi', 'sözleşmesi', 'paktı'],
      answers: `Lozan =100; Sevr; Mondros|Mudros; Mudanya; Karlofça; Küçük Kaynarca; Pasarofça; Zitvatorok; Kasr-ı Şirin; Ayastefanos; Berlin; Paris;
        Edirne; Bükreş; Yaş; Prut; Belgrad; Hünkâr İskelesi; Balta Limanı; Londra; Amasya; İstanbul; Gümrü; Moskova; Kars; Ankara;
        Montrö; Sadabat Paktı|Sadabat; Balkan Antantı; Uşi|Ouchy; Bahçesaray; Akkerman; Kütahya; Erzurum; Cenevre`,
    },
    {
      id: 'tarih-kadin', prompt: 'Türk tarihinde iz bırakmış bir kadın söyle.', setType: 'curated', pattern: 'women',
      answers: `Sabiha Gökçen =100; Halide Edib Adıvar|Halide Edib; Nene Hatun; Hürrem Sultan|Hürrem; Kara Fatma; Latife Hanım|Latife Uşaklıgil;
        Afet İnan; Kösem Sultan|Kösem; Türkan Saylan; Fatma Aliye; Tomris Hatun|Tomris; Safiye Ali; Afife Jale; Müfide İlhan; Nezihe Muhiddin;
        Sabiha Sertel; Şerife Bacı; Süreyya Ağaoğlu; Bedia Muvahhit; Mihrimah Sultan|Mihrimah; Hatice Turhan Sultan|Turhan Sultan;
        Halet Çambel; Leman Bozkurt Altınçekiç|Leman Altınçekiç; Aliye Berger; Fahrelnissa Zeid; Nakşidil Sultan|Nakşidil;
        Remziye Hisar; Tayyar Rahmiye; Gördesli Makbule|Makbule Hanım; Mihri Hatun; Zeynep Hatun`,
    },
    {
      id: 'tarih-selcuklu', prompt: 'Bir Selçuklu hükümdarı söyle (Büyük ya da Anadolu Selçuklu).', setType: 'closed', pattern: 'seljuk',
      info: 'Aynı adı taşıyanlar (I., II. Kılıç Arslan…) tek cevap sayılır.',
      ignoreWords: ['sultan', 'bey', 'şah'], ordinals: true,
      answers: `Alparslan|Alp Arslan =100; Tuğrul Bey|Tuğrul; Melikşah; Alaeddin Keykubad|Keykubad|I. Alaeddin Keykubad|Keykubat; Kılıç Arslan|I. Kılıç Arslan|II. Kılıç Arslan|Kılıçarslan;
        Kutalmışoğlu Süleyman|Süleyman Şah|Kutalmışoğlu Süleyman Şah; Çağrı Bey|Çağrı; Sencer|Ahmed Sencer|Sultan Sencer; Berkyaruk;
        Gıyaseddin Keyhüsrev|Keyhüsrev; İzzeddin Keykavus|Keykavus; Mesud|I. Mesud; Muhammed Tapar|Tapar; Mahmud|I. Mahmud`,
      notes: { Alparslan: '1071’de Malazgirt’te Bizans’ı yendi.', Berkyaruk: 'Melikşah’ın oğlu; saltanatı iç savaşlarla geçti.' },
    },
  ],
};
