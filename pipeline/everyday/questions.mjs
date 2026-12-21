// Task 6B: everyday life and association questions (staging).
//
// Each question names its intended scope in plain Turkish (`scope`): what a valid answer is, and
// what is deliberately left out. Answers are NOT listed here: they come from the shared concept
// registry (pipeline/everyday/registry/*.txt) through the question's relation file
// (pipeline/everyday/relations/*.txt), where every question-concept link carries an editorial
// association level (core / typical / plausible / creative). See pipeline/everyday/README.md.

export const LAST_VERIFIED = '2026-12-20';
export const BATCH = 'everyday-v1';

export const CATEGORIES = [
  { id: 'ev', name: 'Ev & Gündelik Yaşam', icon: '🏠', file: 'ev.json' },
  { id: 'mekan', name: 'Yerler & Ortamlar', icon: '🏙️', file: 'mekan.json' },
  { id: 'nesne', name: 'Nesneler & Özellikler', icon: '🔍', file: 'nesne.json' },
  { id: 'sosyal', name: 'Sosyal Hayat', icon: '🎉', file: 'sosyal.json' },
];

// subcategory groups the product brief's four areas
const q = (id, category, subcategory, pattern, prompt, scope, related = []) => ({ id, category, subcategory, pattern, prompt, scope, relatedTopics: related });

export const QUESTIONS = [
  // ------------------------------------------------------------ home and everyday living (15)
  q('ev-buzdolabi', 'ev', 'mutfak', 'ev-kap', 'Buzdolabında saklanan bir şey söyle.',
    'Buzdolabında ya da dondurucusunda gerçekten saklanan yiyecek, içecek ve ürünler (bazı ilaçlar, kozmetik, maya dahil). Buzdolabının parçaları ve sadece fiziksel olarak sığan eşyalar sayılmaz.', ['mutfak-kahvalti', 'ev-cekmece']),
  q('ev-yatak-odasi', 'ev', 'oda', 'ev-oda', 'Yatak odasında bulunabilecek bir eşya söyle.',
    'Bir evin yatak odasında makul olarak bulunan mobilya, tekstil, kişisel eşya ve aletler. Yapının parçaları (duvar, tavan) sayılmaz; pencere, perde, priz gibi görünen öğeler sayılır.', ['ev-salon', 'ev-gardirop', 'mekan-otel']),
  q('ev-raf', 'ev', 'eşya', 'ev-kap', 'Rafa koyabileceğin bir şey söyle.',
    'Ev, kitaplık, mutfak, banyo ya da dükkân raflarında tipik olarak duran taşınabilir nesneler. Mobilya, büyük beyaz eşya ve canlı hayvanlar sayılmaz.', ['ev-salon', 'ev-yatak-odasi']),
  q('ev-banyo', 'ev', 'oda', 'ev-oda', 'Bir banyoda bulunabilecek bir şey söyle.',
    'Banyoda bulunan tesisat, temizlik ve kişisel bakım ürünleri, tekstil ve aksesuarlar.', ['ev-temizlik', 'mekan-otel']),
  q('ev-elektrik', 'ev', 'durum', 'ev-durum', 'Elektrikler kesildiğinde kullanılan bir şey söyle.',
    'Elektrik kesintisinde ışık, enerji, ısınma, iletişim ya da vakit geçirmek için başvurulan şeyler. Elektrikle çalışan ve yedek gücü olmayan cihazlar sayılmaz.', ['nesne-pilli']),
  q('ev-tasinma', 'ev', 'durum', 'ev-durum', 'Taşınırken unutulabilecek bir şey söyle.',
    'Taşınırken kolayca gözden kaçan eşyalar: küçük, gizli yerlerde duran ya da duvara/yere sabitlenmiş şeyler. Büyük mobilyalar yalnızca yaratıcı cevap sayılır; kişiler ve hayvanlar sayılmaz.', ['ev-salon', 'ev-cekmece']),
  q('ev-cekmece', 'ev', 'mutfak', 'ev-kap', 'Mutfak çekmecesinde bulunabilecek bir şey söyle.',
    'Mutfak çekmecesinde tutulan çatal bıçak, mutfak gereçleri, saklama malzemeleri ve evde çekmeceye atılan küçük eşyalar.', ['ev-buzdolabi', 'nesne-keskin']),
  q('ev-temizlik', 'ev', 'iş', 'ev-durum', 'Ev temizliğinde kullanılan bir şey söyle.',
    'Ev temizliğinde kullanılan alet, makine, temizlik malzemesi ve kimyasallar.', ['ev-banyo', 'ev-camasir']),
  q('ev-salon', 'ev', 'oda', 'ev-oda', 'Salonda (oturma odasında) bulunabilecek bir eşya söyle.',
    'Bir evin salonunda ya da oturma odasında makul olarak bulunan mobilya, elektronik, dekorasyon ve gündelik eşyalar.', ['ev-yatak-odasi', 'ev-raf']),
  q('ev-camasir', 'ev', 'iş', 'ev-durum', 'Çamaşır makinesinde yıkanabilecek bir şey söyle.',
    'Ev tipi çamaşır makinesinde yıkanabilen giysi, ev tekstili ve bazı aksesuarlar. Deri, kürk, elektronik ve kuru temizleme gerektirenler sayılmaz.', ['ev-gardirop', 'nesne-yumusak']),
  q('ev-balkon', 'ev', 'oda', 'ev-oda', 'Balkonda bulunabilecek bir şey söyle.',
    'Türkiye’deki ev balkonlarında makul olarak bulunan eşya, bitki ve gündelik nesneler.', ['ev-salon', 'mekan-koy']),
  q('ev-gardirop', 'ev', 'oda', 'ev-kap', 'Gardıropta (elbise dolabında) bulunabilecek bir şey söyle.',
    'Elbise dolabında saklanan giysi, aksesuar, ev tekstili ve dolaba kaldırılan eşyalar.', ['ev-yatak-odasi', 'ev-camasir']),
  q('ev-hasta', 'ev', 'durum', 'ev-durum', 'Hasta olduğunda evde işine yarayabilecek bir şey söyle.',
    'Hastalanınca evde kullanılan ilaç, ölçüm aleti, yiyecek-içecek, bitki çayı ve rahatlatan şeyler.', ['mekan-hastane', 'ev-buzdolabi']),
  q('ev-tamir', 'ev', 'iş', 'ev-durum', 'Evde bir şeyi tamir ederken kullanabileceğin bir alet ya da malzeme söyle.',
    'Ev içi küçük tamir, montaj ve onarımda kullanılan el aletleri, elektrikli aletler ve sarf malzemeleri.', ['nesne-keskin', 'nesne-ahsap']),
  q('ev-cikarken', 'ev', 'durum', 'ev-durum', 'Evden çıkarken yanına aldığın bir şey söyle.',
    'Gündelik olarak evden çıkarken yanına alınan kişisel eşyalar (cebe, çantaya konan ya da giyilen/takılan).', ['mekan-ogrenci-canta', 'sosyal-sahil']),

  // ------------------------------------------------------------ places and environments (12)
  q('mekan-koy', 'mekan', 'kırsal', 'mekan-yer', 'Bir köyde görebileceğin bir şey söyle.',
    'Türkiye’de bir köyde görülebilecek hayvan, yapı, araç, bitki, insan ve gündelik nesneler.', ['ev-balkon', 'mekan-pazar']),
  q('mekan-avm', 'mekan', 'şehir', 'mekan-yer', 'Bir AVM’de bulunabilecek bir şey söyle.',
    'Bir alışveriş merkezinde bulunan mağaza türleri, yerler, düzenekler ve görülen şeyler. Tek tek marka adları bu sorunun cevabı değildir.', ['mekan-havalimani']),
  q('mekan-torpido', 'mekan', 'araç', 'mekan-kap', 'Arabanın torpidosunda bulunabilecek bir şey söyle.',
    'Bir otomobilin torpido gözünde makul olarak tutulan belgeler, küçük eşyalar ve araç gereçler.', ['ev-cikarken', 'nesne-tekerlekli']),
  q('mekan-otel', 'mekan', 'konaklama', 'mekan-yer', 'Bir otel odasında bulunabilecek bir şey söyle.',
    'Bir otel odasında bulunan mobilya, donanım, ikram ve ücretsiz bakım ürünleri.', ['ev-yatak-odasi', 'ev-banyo']),
  q('mekan-ogrenci-canta', 'mekan', 'okul', 'mekan-kap', 'Bir öğrencinin çantasında bulunabilecek bir şey söyle.',
    'Bir okul ya da üniversite öğrencisinin çantasında makul olarak bulunan ders malzemeleri, kişisel eşyalar ve yiyecekler.', ['mekan-sinif', 'nesne-kagit']),
  q('mekan-hastane', 'mekan', 'sağlık', 'mekan-yer', 'Bir hastanede görebileceğin bir şey söyle.',
    'Bir hastanede görülen tıbbi araç gereç, birimler, mobilya ve çalışanlar.', ['ev-hasta']),
  q('mekan-sinif', 'mekan', 'okul', 'mekan-yer', 'Bir sınıfta bulunabilecek bir şey söyle.',
    'Bir okul sınıfında bulunan eşya, ders malzemesi ve kişiler.', ['mekan-ogrenci-canta', 'mekan-ofis']),
  q('mekan-park', 'mekan', 'şehir', 'mekan-yer', 'Bir parkta görebileceğin bir şey söyle.',
    'Bir şehir parkında görülen oyun ve spor düzenekleri, doğa öğeleri, hayvanlar, kişiler ve satıcılar.', ['sosyal-piknik', 'mekan-koy']),
  q('mekan-havalimani', 'mekan', 'yolculuk', 'mekan-yer', 'Bir havalimanında görebileceğin bir şey söyle.',
    'Bir havalimanında görülen yerler, araçlar, düzenekler, çalışanlar ve eşyalar.', ['mekan-avm', 'mekan-otel']),
  q('mekan-ofis', 'mekan', 'iş', 'mekan-yer', 'Bir ofiste bulunabilecek bir şey söyle.',
    'Bir büroda bulunan mobilya, büro malzemesi, elektronik ve mutfak donanımı.', ['mekan-sinif']),
  q('mekan-pazar', 'mekan', 'alışveriş', 'mekan-yer', 'Semt pazarında satılan bir şey söyle.',
    'Türkiye’deki semt pazarlarında satılan meyve, sebze, gıda, giyim ve ev eşyaları.', ['ev-buzdolabi', 'doga-meyve']),
  q('mekan-spor-salonu', 'mekan', 'spor', 'mekan-yer', 'Bir spor salonunda bulunabilecek bir şey söyle.',
    'Bir spor salonunda (fitness) bulunan alet, ekipman, düzenek ve gündelik eşyalar.', ['nesne-yuvarlak']),

  // ------------------------------------------------------------ objects and physical properties (10)
  q('nesne-kirmizi', 'nesne', 'renk', 'nesne-ozellik', 'Genellikle kırmızı renkte olan bir şey söyle.',
    'Tipik olarak ya da çoğunlukla kırmızı olan nesneler, yiyecekler, canlılar ve semboller. Herhangi bir renkte olabilen şeyler (araba, kazak) sayılmaz.', ['nesne-yuvarlak']),
  q('nesne-yuvarlak', 'nesne', 'şekil', 'nesne-ozellik', 'Yuvarlak bir şey söyle.',
    'Belirgin biçimde yuvarlak (küre ya da daire) olan nesneler, yiyecekler ve gök cisimleri.', ['nesne-kirmizi', 'mekan-spor-salonu']),
  q('nesne-tekerlekli', 'nesne', 'parça', 'nesne-ozellik', 'Tekerleği olan bir şey söyle.',
    'Tekerleği ya da tekerlekleri olan araçlar, oyuncaklar ve eşyalar.', ['mekan-torpido']),
  q('nesne-pilli', 'nesne', 'enerji', 'nesne-enerji', 'Pille çalışan bir şey söyle.',
    'Değiştirilebilir ya da şarj edilebilir pil/batarya ile çalışan cihaz ve oyuncaklar.', ['nesne-fisli', 'ev-elektrik']),
  q('nesne-fisli', 'nesne', 'enerji', 'nesne-enerji', 'Prize takılarak çalışan bir şey söyle.',
    'Kablosu prize takılarak çalışan ev aletleri, elektronik cihazlar ve araçlar.', ['nesne-pilli', 'ev-temizlik']),
  q('nesne-cam', 'nesne', 'malzeme', 'nesne-malzeme', 'Camdan yapılmış bir şey söyle.',
    'Tamamen ya da belirgin olarak camdan yapılmış nesneler.', ['nesne-ahsap', 'nesne-kagit']),
  q('nesne-ahsap', 'nesne', 'malzeme', 'nesne-malzeme', 'Ahşaptan (tahtadan) yapılmış bir şey söyle.',
    'Tipik olarak ahşaptan yapılan mobilya, alet, oyuncak, çalgı ve gündelik nesneler.', ['nesne-cam', 'ev-tamir']),
  q('nesne-kagit', 'nesne', 'malzeme', 'nesne-malzeme', 'Kâğıttan yapılmış bir şey söyle.',
    'Kâğıt ya da kartondan yapılmış nesneler.', ['nesne-cam', 'mekan-ogrenci-canta']),
  q('nesne-keskin', 'nesne', 'özellik', 'nesne-ozellik', 'Kesici ya da sivri uçlu bir şey söyle.',
    'Keserek ya da batarak iş gören aletler ve doğada sivri/kesici olan şeyler.', ['ev-cekmece', 'ev-tamir']),
  q('nesne-yumusak', 'nesne', 'özellik', 'nesne-ozellik', 'Yumuşak bir şey söyle.',
    'Dokunulduğunda belirgin biçimde yumuşak olan nesneler, yiyecekler ve canlılar.', ['ev-camasir', 'ev-yatak-odasi']),

  // ------------------------------------------------------------ social situations and entertaining associations (13)
  q('sosyal-dugun', 'sosyal', 'kutlama', 'sosyal-etkinlik', 'Bir düğünde görebileceğin bir şey söyle.',
    'Türkiye’deki düğünlerde (kına ve nişan değil, düğün günü) görülen kişi, eşya, gelenek ve ikramlar.', ['sosyal-dogum-gunu']),
  q('sosyal-sahil', 'sosyal', 'tatil', 'sosyal-esya', 'Sahile giderken yanına alabileceğin bir şey söyle.',
    'Plaja ya da sahile giderken yanına alınan eşya, yiyecek ve oyuncaklar.', ['sosyal-piknik', 'ev-cikarken']),
  q('sosyal-piknik', 'sosyal', 'gezi', 'sosyal-esya', 'Bir piknikte bulunabilecek bir şey söyle.',
    'Bir piknikte bulunan yiyecek, içecek, eşya ve etkinlikler.', ['sosyal-mangal', 'mekan-park']),
  q('sosyal-odunc', 'sosyal', 'arkadaşlık', 'sosyal-esya', 'Bir arkadaşından ödünç isteyebileceğin bir şey söyle.',
    'Arkadaşlar arasında makul olarak ödünç istenen eşyalar (para dahil). Tüketilen ve geri verilemeyen şeyler yaratıcı cevap sayılır.', ['ev-tamir']),
  q('sosyal-dogum-gunu', 'sosyal', 'kutlama', 'sosyal-etkinlik', 'Bir doğum günü partisinde görebileceğin bir şey söyle.',
    'Doğum günü partisinde görülen süs, ikram, eşya ve etkinlikler.', ['sosyal-dugun', 'sosyal-hediye']),
  q('sosyal-hediye', 'sosyal', 'arkadaşlık', 'sosyal-esya', 'Bir arkadaşına hediye edebileceğin bir şey söyle.',
    'Arkadaşa hediye olarak verilen makul eşya, yiyecek ve deneyimler.', ['sosyal-misafir', 'sosyal-dogum-gunu']),
  q('sosyal-bayram', 'sosyal', 'gelenek', 'sosyal-etkinlik', 'Bayramda yapılan ya da görülen bir şey söyle.',
    'Ramazan ve Kurban bayramlarında yapılan gelenekler, ikramlar ve görülen şeyler.', ['gun-bayram', 'sosyal-iftar']),
  q('sosyal-yilbasi', 'sosyal', 'kutlama', 'sosyal-etkinlik', 'Yılbaşı gecesiyle ilgili bir şey söyle.',
    'Türkiye’de yılbaşı gecesi görülen süs, yiyecek, gelenek ve etkinlikler.', ['sosyal-dogum-gunu']),
  q('sosyal-mac', 'sosyal', 'spor', 'sosyal-etkinlik', 'Bir futbol maçında stadyumda görebileceğin bir şey söyle.',
    'Stadyumdaki bir futbol maçında görülen kişiler, eşyalar, taraftar gelenekleri ve yerler.', ['mekan-spor-salonu']),
  q('sosyal-iftar', 'sosyal', 'gelenek', 'sosyal-etkinlik', 'İftar sofrasında bulunabilecek bir şey söyle.',
    'Türkiye’de iftar sofrasında bulunan yiyecek, içecek ve sofra öğeleri.', ['sosyal-bayram', 'mutfak-kahvalti']),
  q('sosyal-misafir', 'sosyal', 'gelenek', 'sosyal-esya', 'Misafirliğe giderken götürebileceğin bir şey söyle.',
    'Türkiye’de misafirliğe giderken götürülen ikram, hediye ve küçük armağanlar.', ['sosyal-hediye']),
  q('sosyal-oyun', 'sosyal', 'eğlence', 'sosyal-etkinlik', 'Arkadaşlarla oynanabilecek bir masa, kart ya da parti oyunu söyle.',
    'Arkadaş toplantılarında oynanan masa, kart, kutu, kelime ve parti oyunları. Video oyunları ve sokak oyunları/sporlar bu sorunun konusu değildir.', ['spor-oyun']),
  q('sosyal-mangal', 'sosyal', 'gezi', 'sosyal-esya', 'Mangalda pişirilebilecek bir şey söyle.',
    'Mangalda (kömür ateşinde, ızgarada) pişirilen et, sebze ve diğer yiyecekler.', ['sosyal-piknik', 'mutfak-kebap']),
];
