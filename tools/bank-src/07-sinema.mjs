// Sinema & TV.

export default {
  id: 'sinema',
  name: 'Sinema & TV',
  icon: '🎬',
  order: 7,
  questions: [
    {
      id: 'sin-yesilcam', prompt: 'Bir Yeşilçam oyuncusu söyle.', setType: 'curated', pattern: 'actor',
      answers: `Kemal Sunal =100; Türkan Şoray; Tarık Akan; Cüneyt Arkın; Kadir İnanır; Hülya Koçyiğit; Şener Şen; Münir Özkul; Adile Naşit;
        Fatma Girik; Filiz Akın; Ayhan Işık; Sadri Alışık; Ediz Hun; Belgin Doruk; Müjde Ar; Yılmaz Güney; Hale Soygazi; Gülşen Bubikoğlu;
        Halit Akçatepe; Zeki Alasya; Metin Akpınar; Ayşen Gruda; Erol Taş; Hulusi Kentmen; Fikret Hakan; Göksel Arsoy; Ekrem Bora;
        Öztürk Serengil; Aliye Rona; Muhterem Nur; Cahit Irgat; Necla Nazır; Perihan Savaş; İzzet Günay; Salih Güney; Selma Güneri;
        Nebahat Çehre; Sevda Ferdağ; Ahmet Mekin; Leyla Sayar; Zeki Müren; Emel Sayın; Orhan Gencebay; Ferdi Tayfur; Hüseyin Peyda; Pakize Suda`,
      notes: { 'Hulusi Kentmen': 'Yüzlerce filmde “baba” rolüyle tanınır.', 'Erol Taş': 'Yeşilçam’ın en ünlü “kötü adamı”.' },
    },
    {
      id: 'sin-sunal', prompt: 'Kemal Sunal’ın oynadığı bir film söyle.', setType: 'curated', pattern: 'filmography',
      answers: `Hababam Sınıfı =100; Tosun Paşa; Süt Kardeşler; Kapıcılar Kralı; Şaban Oğlu Şaban; İnek Şaban; Çöpçüler Kralı; Kibar Feyzo;
        Davaro; Gerzek Şaban; Sakar Şakir; Postacı; Yedi Bela Hüsnü; Doktor Civanım; Atla Gel Şaban; Zübük; Orta Direk Şaban; Garip; Polizei;
        Gol Kralı; Üç Kağıtçı; Sahte Kabadayı; Banker Bilo; Şark Bülbülü; Yoksul; Hanzo; Korkusuz Korkak; Kanlı Nigar; Talih Kuşu;
        Umudumuz Şaban; Salak Milyoner; Çarıklı Milyoner; Kiracı; Şabaniye; Cennetten Kovulan; Ah Nerede; Tokatçı; Şendul Şaban; Kılıbık;
        Yüz Numaralı Adam; Hababam Sınıfı Sınıfta Kaldı; Hababam Sınıfı Uyanıyor; Hababam Sınıfı Tatilde`,
      notes: { Zübük: 'Aziz Nesin’in romanından uyarlandı (1980).' },
    },
    {
      id: 'sin-dizi', prompt: 'Bir Türk dizisi söyle.', setType: 'curated', pattern: 'series',
      answers: `Muhteşem Yüzyıl =100; Aşk-ı Memnu; Kurtlar Vadisi; Ezel; Behzat Ç.|Behzat Ç|Behzat; Yaprak Dökümü; Avrupa Yakası; Leyla ile Mecnun;
        Çukur; Diriliş Ertuğrul|Ertuğrul; Kuruluş Osman; Kızılcık Şerbeti; Yargı; Bizimkiler; Ekmek Teknesi; Çocuklar Duymasın; Yalan Dünya;
        Kara Para Aşk; Masumlar Apartmanı; Sen Çal Kapımı; Kiralık Aşk; Medcezir; Gümüş; Binbir Gece; Kuzey Güney; Fatmagül’ün Suçu Ne;
        Bir Zamanlar Çukurova; Yedi Numara; Süper Baba; Kavak Yelleri; Asmalı Konak; Ihlamurlar Altında; Tatlı Hayat; Arka Sokaklar;
        Poyraz Karayel; Öyle Bir Geçer Zaman ki; Kardeş Payı; Seksenler; Jet Sosyete; Ufak Tefek Cinayetler; Perihan Abla; Sihirli Annem;
        Akasya Durağı; Kara Sevda; Erkenci Kuş; Doktorlar; Aşk Laftan Anlamaz; Elif; Gönül Dağı; Hekimoğlu; Sadakatsiz; Mucize Doktor;
        Şahsiyet; Bir Başkadır; Kulüp; Yalı Çapkını; Hayat Bilgisi; Kurt Seyit ve Şura`,
    },
    {
      id: 'sin-yonetmen', prompt: 'Bir Türk film yönetmeni söyle.', setType: 'curated', pattern: 'director',
      answers: `Nuri Bilge Ceylan =100; Yılmaz Güney; Ertem Eğilmez; Yılmaz Erdoğan; Cem Yılmaz; Fatih Akın; Çağan Irmak; Ferzan Özpetek;
        Atıf Yılmaz; Lütfi Akad|Lütfi Ömer Akad; Metin Erksan; Yavuz Turgul; Zeki Demirkubuz; Halit Refiğ; Semih Kaplanoğlu; Reha Erdem;
        Ömer Kavur; Şerif Gören; Kartal Tibet; Osman Sınav; Sinan Çetin; Tunç Başaran; Derviş Zaim; Ümit Ünal; Ali Özgentürk; Erden Kıral;
        Zeki Ökten; Togan Gökbakar; Ezel Akay; Mustafa Altıoklar; Onur Ünlü; Kutluğ Ataman; Pelin Esmer; Yeşim Ustaoğlu; Emin Alper;
        Ozan Açıktan; Hakan Algül; Memduh Ün; Natuk Baytan; Orhan Aksoy; Mahsun Kırmızıgül; Tolga Örnek; Deniz Gamze Ergüven`,
      notes: { 'Nuri Bilge Ceylan': '“Kış Uykusu” ile 2014’te Cannes’da Altın Palmiye kazandı.' },
    },
    {
      id: 'sin-film', prompt: 'Bir Türk filmi söyle.', setType: 'curated', pattern: 'film-title',
      answers: `Hababam Sınıfı =100; Eşkıya; G.O.R.A.|GORA; Babam ve Oğlum; Vizontele; Selvi Boylum Al Yazmalım; Recep İvedik; Tosun Paşa;
        Organize İşler; Ayla; Müslüm; Hokkabaz; Kış Uykusu; Bir Zamanlar Anadolu’da; Yol; Süt Kardeşler; Sürü; Umut; Susuz Yaz; Uzak;
        Üç Maymun; Ahlat Ağacı; Kuru Otlar Üstüne; Ah Güzel İstanbul; Muhsin Bey; Gönül Yarası; Masumiyet; Dünyayı Kurtaran Adam;
        Kara Murat; Malkoçoğlu; Tarkan; Yahşi Batı; A.R.O.G.|AROG; Düğün Dernek; Eyyvah Eyvah; Kolpaçino; Bal; Yumurta; Ağır Roman; Hamam;
        Kelebeğin Rüyası; Ölümlü Dünya; Neşeli Günler; Bizim Aile; Gülen Gözler; Aile Şerefi; Canım Kardeşim; Kibar Feyzo; Çöpçüler Kralı;
        Mavi Boncuk; Arabesk; Vesikalı Yarim; Hudutların Kanunu; Kurtlar Vadisi Irak; Kardeşim Benim; Mustang; Bergen; Hayat Var; Yedi Kocalı Hürmüz`,
    },
    {
      id: 'sin-program', prompt: 'Türk televizyonunda bir yarışma ya da eğlence programı söyle.', setType: 'curated', pattern: 'tvshow',
      answers: `Kim Milyoner Olmak İster =100; Survivor; O Ses Türkiye; MasterChef; Yetenek Sizsiniz; Var mısın Yok musun; Kelime Oyunu; Güldür Güldür;
        Çok Güzel Hareketler Bunlar; Bir Kelime Bir İşlem; Çarkıfelek; Popstar; Biri Bizi Gözetliyor|Big Brother Türkiye; Yemekteyiz; Gelinim Mutfakta; Beyaz Show;
        Arkadaşım Hoşgeldin; Komedi Dükkanı; 3 Adam; İbo Show; Disko Kralı; Muhabbet Kralı; Ben Bilmem Eşim Bilir; Büyük Risk; Saklambaç;
        Zuhal Topal’la; Esra Erol’da; Müge Anlı ile Tatlı Sert|Müge Anlı; Seda Sayan; Bu Tarz Benim; Kısmetse Olur;
        Haydi Gel Bizimle Ol; Gitarı Kim Çalacak; Kim 500 Milyar İster|Kim 500 Bin İster`,
    },
    {
      id: 'sin-karakter', prompt: 'Türk dizi ya da filmlerinden bir karakter söyle.', setType: 'curated', pattern: 'character',
      answers: `Polat Alemdar =100; Behzat Ç.|Behzat; Recep İvedik; İnek Şaban|Şaban; Ezel; Hürrem; Memati; Yamaç Koçovalı|Yamaç; Bihter; Behlül;
        Tosun Paşa; Kibar Feyzo; Arif Işık; Ertuğrul; Burhan Altıntaş;
        Mecnun; İsmail Abi; Erdal Bakkal; Feride; Fatmagül; Kerim; Mahmut Hoca|Kel Mahmut; Hafize Ana; Damat Ferit; Güdük Necmi; Abdülhey;
        Tatar Ramazan; Cingöz Recai; Ali Rıza Bey; Zübük; Hayta İsmail; Ramiz Dayı|Ramiz Karaeski; Defne; Ömer; Kurt Seyit; Şehzade Mustafa`,
    },
    {
      id: 'sin-oyuncu', prompt: 'Günümüz Türk dizi ya da film oyuncusu söyle.', setType: 'curated', pattern: 'actor',
      answers: `Kıvanç Tatlıtuğ =100; Beren Saat; Kenan İmirzalıoğlu; Haluk Bilginer; Burak Özçivit; Halit Ergenç; Tuba Büyüküstün; Engin Altan Düzyatan;
        Çağatay Ulusoy; Hande Erçel; Can Yaman; Kerem Bürsin; Demet Özdemir; Serenay Sarıkaya; Hazal Kaya; Engin Akyürek; Nejat İşler;
        Erdal Beşikçioğlu; Meryem Uzerli; Okan Yalabık; Uğur Yücel; Binnur Kaya; Demet Akbağ; Özge Özpirinçci; Fahriye Evcen; Burak Deniz;
        Aras Bulut İynemli; Kaan Urgancıoğlu; Ahmet Mümtaz Taylan; Fatih Artman; Bergüzar Korel; Songül Öden; Ezgi Mola; Gupse Özay;
        Barış Arduç; Elçin Sangu; Cansu Dere; Birce Akalay; Afra Saraçoğlu; Mert Ramazan Demir; Tuncel Kurtiz; Ata Demirer; Şükrü Özyıldız; Hilal Altınbilek`,
    },
    {
      id: 'sin-komedyen', prompt: 'Bir Türk komedyen ya da stand-up sanatçısı söyle.', setType: 'curated', pattern: 'comedian',
      answers: `Cem Yılmaz =100; Ata Demirer; Şahan Gökbakar; Tolga Çevik; Yılmaz Erdoğan; Gülse Birsel; Hasan Can Kaya; Kemal Sunal; Şafak Sezer;
        Metin Akpınar; Zeki Alasya; Levent Kırca; İlyas Salman; Müjdat Gezen; Mehmet Ali Erbil; Beyazıt Öztürk|Beyaz; Okan Bayülgen; Rasim Öztekin;
        Ersin Korkut; Ali Sunal; Eser Yenenler; Ali Atay; Feyyaz Yiğit; Bülent Polat; Burak Satıbol; İbrahim Büyükak; Oğuzhan Koç; Zafer Algöz;
        Cengiz Semercioğlu; Doğu Demirkol; Gökhan Ünver; Kerem Alışık; Peker Açıkalın; Ozan Güven; Güven Kıraç; Bican Günalan`,
    },
    {
      id: 'sin-cizgi', prompt: 'Türk yapımı bir çizgi film, çizgi roman ya da animasyon karakteri söyle.', setType: 'curated', pattern: 'cartoon',
      answers: `Pepee =100; Kral Şakir; Rafadan Tayfa; Keloğlan; Niloya; Kötü Kedi Şerafettin|Şerafettin; Karaoğlan; Tarkan; Akıllı Tavşan Momo|Momo;
        Kukuli; Limon ile Zeytin; Elif’in Düşleri; Abdülcanbaz; Avanak Avni; Maysa ve Bulut; Malkoçoğlu; Kara Murat; Karagöz; Hacivat;
        Nasreddin Hoca; Bayan Yanı`,
    },
  ],
};
