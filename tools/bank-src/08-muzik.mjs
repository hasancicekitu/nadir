// Müzik.

export default {
  id: 'muzik',
  name: 'Müzik',
  icon: '🎵',
  order: 8,
  questions: [
    {
      id: 'muz-pop', prompt: 'Bir Türk pop şarkıcısı söyle.', setType: 'curated', pattern: 'singer',
      answers: `Tarkan =100; Sezen Aksu; Ajda Pekkan; Hadise; Sertab Erener; Mustafa Sandal; Kenan Doğulu; Hande Yener; Gülşen; Demet Akalın;
        Murat Boz; Ebru Gündeş; Sıla; Serdar Ortaç; Yıldız Tilbe; Sibel Can; Kayahan; Nilüfer; Candan Erçetin; Levent Yüksel; Edis; Aleyna Tilki;
        Simge; Işın Karaca; Funda Arar; Bengü; Ebru Yaşar; Emre Aydın; Yalın; Göksel; Mabel Matiz; Zeynep Bastık; Ece Seçkin; Ozan Doğulu;
        Zerrin Özer; Nazan Öncel; Nil Karaibrahimgil; Kıraç; Mirkelam; Burak Kut; Yaşar; Ferhat Göçer; Petek Dinçöz; Harun Kolçak; Gökhan Özoğuz;
        Ziynet Sali; Tan Taşçı; Melek Mosso; Kalben; Murat Dalkılıç; Merve Özbey`,
    },
    {
      id: 'muz-rock', prompt: 'Bir Türk rock grubu ya da rock müzisyeni söyle.', setType: 'curated', pattern: 'rock',
      answers: `Duman =100; Mor ve Ötesi; Barış Manço; Cem Karaca; maNga|Manga; Teoman; Şebnem Ferah; Erkin Koray; Athena; Pentagram|Mezarkabul;
        MFÖ; Kurban; Gripin; Haluk Levent; Model; Pinhani; Yüksek Sadakat; Redd; Vega; Bulutsuz Bulutsuzluk Özlemi|BBÖ; Moğollar; 3 Hürel|Üç Hürel;
        Kurtalan Ekspres; Feridun Düzağaç; Cem Adrian; Hayko Cepkin; Kargo; Mavi Sakal; Yaşar Kurt; Kesmeşeker; Zakkum; Dolu Kadehi Ters Tut;
        Adamlar; Can Gox; Seksendört; Son Feci Bisiklet; Replikas; Büyük Ev Ablukada; Fikri Karayel; Yavuz Çetin; Aylin Aslım; Ogün Sanlısoy`,
    },
    {
      id: 'muz-arabesk', prompt: 'Bir arabesk ya da fantezi müzik sanatçısı söyle.', setType: 'curated', pattern: 'arabesk',
      answers: `Müslüm Gürses =100; Orhan Gencebay; Ferdi Tayfur; İbrahim Tatlıses|Tatlıses; Bergen; Ümit Besen; Hakan Taşıyan; Azer Bülbül;
        Gökhan Güney; Küçük Emrah|Emrah; Cengiz Kurtoğlu; Kibariye; Güllü; Hakan Altun; Alişan; Mahsun Kırmızıgül; Özcan Deniz; Coşkun Sabah;
        Burhan Çaçan; Arif Susam; Muazzez Ersoy; Bülent Ersoy; Selahattin Alpay; Mustafa Keser; Hakkı Bulut; Zeki Müren; Ebru Gündeş; Ankaralı Turgut;
        Latif Doğan; Sibel Can; Volkan Konak; Gökhan Tepe; Hüseyin Altın; Kamuran Akkor; Yıldız Tilbe; Seda Sayan`,
    },
    {
      id: 'muz-calgi', prompt: 'Geleneksel bir Türk çalgısı söyle.', setType: 'curated', pattern: 'instrument',
      answers: `Bağlama|Saz =100; Ney; Davul; Zurna; Kemençe; Ud; Kanun; Darbuka|Dümbelek; Kaval; Tulum; Def|Tef; Mey; Cura; Tanbur; Kabak kemane;
        Bendir; Kudüm; Divan sazı; Rebap; Kös; Sipsi; Çığırtma; Dilli düdük; Çeng; Santur; Kopuz; Çalpara; Zilli maşa; Çöğür; Klarnet; Cümbüş;
        Kaşık|Tahta kaşık; Nakkare; Mıskal; Tar; Erbane`,
      notes: { Cümbüş: '1930’larda Zeynel Abidin Cümbüş’ün icat ettiği, ud ile banjo arası çalgı.' },
    },
    {
      id: 'muz-manco', prompt: 'Barış Manço’nun bir şarkısını söyle.', setType: 'curated', pattern: 'discography',
      answers: `Gülpembe =100; Dönence; Arkadaşım Eşek; Domates Biber Patlıcan; Sarı Çizmeli Mehmet Ağa; Kara Sevda; Gesi Bağları; Lambaya Püf De;
        Ali Yazar Veli Bozar; Nane Limon Kabuğu; Hal Hal; Unutamadım; Alla Beni Pulla Beni; Benden Sonra; Kol Düğmeleri; Dağlar Dağlar;
        Halil İbrahim Sofrası; Bal Böceği; Ahmet Bey’in Ceketi; Sakla Samanı Gelir Zamanı; Can Bedenden Çıkmayınca; Fil ile Karınca;
        Cacık; Hemşerim Memleket Nire; Anlıyorsun Değil mi; Ben Bilirim; Kalk Gidelim; Ölüm Allah’ın Emri; Süper Kahraman; Eğri Eğri Doğru Doğru`,
    },
    {
      id: 'muz-aksu', prompt: 'Sezen Aksu’nun bir şarkısını söyle.', setType: 'curated', pattern: 'discography',
      answers: `Firuze =100; Gidiyorum; Kaybolan Yıllar; Sen Ağlama; Hadi Bakalım; Ünzile; Gülümse; Tükeneceğiz; Kutlama; Git; Vazgeçtim;
        Masum Değiliz; Şarkı Söylemek Lazım; Seni Yerler; Biliyorsun; Onu Alma Beni Al; Haydi Gel Benimle Ol; Ah Felek Yordun Beni; Sorma;
        Yaz Yaz Yaz; Geri Dön; Rakkas; Minik Serçe; Bir Çocuk Sevdim; Aldatıldık; Belalım; Kalbim Ege’de Kaldı; Seni Kimler Aldı; Tutsak; Zalim`,
    },
    {
      id: 'muz-tarkan', prompt: 'Tarkan’ın bir şarkısını söyle.', setType: 'curated', pattern: 'discography',
      answers: `Şımarık =100; Kuzu Kuzu; Dudu; Şıkıdım; Hüp; Kış Güneşi; Ölürüm Sana; Bu Gece; Kıl Oldum; Unutmamalı; Dön Bebeğim; Sevdanın Son Vuruşu;
        Uyan; Acımayacak; Verme; Yolla; Geççek; Kedi Gibi; Kayıp; Bounce; Pare Pare; Gülümse Kaderine; Hop De; Beni Çok Sev; Vay Anam Vay;
        Adımı Kalbine Yaz; Öp; Dilli Düdük; Hepsi Senin mi; Kır Zincirlerini`,
      notes: { Şımarık: 'Öpücük sesli nakaratıyla Avrupa listelerine girdi; Holly Valance “Kiss Kiss” adıyla yeniden yorumladı.' },
    },
    {
      id: 'muz-turku', prompt: 'Bir türkü adı söyle.', setType: 'curated', pattern: 'folk-song', suffixes: ['türküsü'],
      answers: `Uzun İnce Bir Yoldayım =100; Çanakkale İçinde|Çanakkale Türküsü; Sarı Gelin; Kara Toprak; Yemen Türküsü|Yemen; Ormancı; Hey Onbeşli;
        Mihriban; Gesi Bağları; Kâtibim|Üsküdar’a Gider İken; Fadimem; Bir Of Çeksem; Ankara’nın Taşına Bak; Çökertme; Harmandalı; Divane Aşık Gibi;
        Ah Bir Ataş Ver; Bir Fırtına Tuttu Bizi; Uçun Kuşlar; Neredesin Sen; Ağlama Yar Ağlama; Ben Seni Sevdiğimi; Kara Üzüm Habbesi;
        Dersim Dört Dağ İçinde; Hekimoğlu; Hasta Düştüm; Çemberimde Gül Oya; Ah Mualla; Erik Dalı; Dere Geliyor Dere; Yeşil Ördek Gibi;
        Aman Avcı Vurma Beni; İzmir’in Kavakları; Zeytinyağlı Yiyemem; Sürmeli`,
    },
    {
      id: 'muz-sanat', prompt: 'Türk sanat müziğinden bir sanatçı ya da besteci söyle.', setType: 'curated', pattern: 'classical',
      answers: `Zeki Müren =100; Müzeyyen Senar; Bülent Ersoy; Emel Sayın; Safiye Ayla; Münir Nurettin Selçuk; Hamiyet Yüceses; Muazzez Abacı;
        Gönül Yazar; Behiye Aksoy; Zekai Tunca; Abdullah Yüce; Alaeddin Yavaşça; Ahmet Özhan; Kani Karaca; Hafız Burhan; Itri|Buhurizade Mustafa Itri;
        Dede Efendi|Hammamizade İsmail Dede Efendi; Hacı Arif Bey; Selahattin Pınar; Sadettin Kaynak; Yıldırım Gürses; Avni Anıl;
        Mediha Şen Sancakoğlu; Melihat Gülses; Nesrin Sipahi; Tanburi Cemil Bey; Necdet Yaşar; Niyazi Sayın; Kudsi Erguner; Bekir Sıtkı Sezgin`,
    },
    {
      id: 'muz-eurovision', prompt: 'Eurovision’da Türkiye’yi temsil etmiş bir sanatçı ya da grup söyle.', setType: 'closed', pattern: 'eurovision',
      info: '1975–2012 arası katılımlar.',
      answers: `Sertab Erener =100; maNga|Manga =60; Hadise =55; Athena; Kenan Doğulu; Mor ve Ötesi; Şebnem Paker; Sibel Tüzün; Gülseren; Yüksek Sadakat;
        Can Bonomo; MFÖ|Mazhar Fuat Özkan; Ajda Pekkan; Kayahan; Nilüfer|Nilüfer ve Nazar|Nazar; Tüzmen; Semiha Yankı; Neco; Çetin Alp; Seyyal Taner|Seyyal Taner ve Lokomotif|Lokomotif; Pınar Ayhan|Pınar Ayhan ve SOS|SOS; Sedat Yüce;
        Arzu Ece; Burak Aydos; Aylin Vatankoş; Tuba Önal|Tuba Önal ve Grup Mistik; Buket Bengisu|Buket Bengisu ve Grup Safir|Grup Safir; Klips ve Onlar; Pan; İzel; Modern Folk Üçlüsü; Ayşegül Aldinç;
        Beş Yıl Önce On Yıl Sonra; Grup Etnik; Grup Mistik`,
      notes: { 'Sertab Erener': '“Everyway That I Can” ile 2003’te birinci oldu.', 'Semiha Yankı': '1975’te Türkiye’nin ilk Eurovision temsilcisi.' },
    },
    {
      id: 'muz-rap', prompt: 'Bir Türk rap sanatçısı söyle.', setType: 'curated', pattern: 'rap',
      answers: `Ceza =100; Sagopa Kajmer; Ezhel; Ben Fero; Şanışer; Norm Ender; Gazapizm; Uzi; Lvbel C5; Khontkar; Murda; Patron; Hidra; Allame;
        Joker; Fuat Ergin; Server Uraz; Kolera; Contra; Sansar Salvo; Dr. Fuchs; Tepki; Motive; Cakal; Reckol; Killa Hakan; Eypio; Aspova;
        Anıl Piyancı; Hayki; Defkhan; Massaka; Mode XL; Ati242; Batuflex; Heijan; Organize; Sefo; Blok3`,
    },
  ],
};
