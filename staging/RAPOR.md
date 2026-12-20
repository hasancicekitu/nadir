# Nadir V0.2: cevap bankası genişletme (staging)

Durum: staging bankası oynanabilir ve incelemeye hazır. Üretim bankası (`data/`) değişmedi. Görev 6A staging kontrol noktası olarak commit edildi; üretim için onaylı değil.

> **Görev 6A güncellemesi:** staging bankasına 70 yeni uluslararası ve popüler kültür sorusu (14.275 cevap) eklendi; mevcut 8.099 cevap korundu. Ayrıntılar: `staging/RAPOR-6A.md`.
>
> **Görev 5.1 güncellemesi:** yeni cevapların kademe kuralı, eşleştirme kalite kontrolü ve kurtarılan cevaplar değişti. Bu rapordaki nadirlik dağılımları ve bekleyen sayıları Görev 5 durumudur. Güncel durum için `staging/RAPOR-5.1.md` dosyasına bakın.

## Nasıl denenir

```bash
python3 -m http.server 8080
# http://localhost:8080/?dev&bank=staging                       Klasik puanlama, staging bankası
# http://localhost:8080/?dev&bank=staging&rarity=experimental   Deneysel puanlama, staging bankası
```

- Staging bankası yalnız yerel geliştirme ortamında, `?dev&bank=staging` ile yüklenir.
- `?bank=staging` tek başına ya da başka bir alan adında üretim bankasını yükler.
- Geliştirici rozeti hangi bankanın yüklendiğini gösterir ve üretim bankasına geçiş bağlantısı içerir.

Yeniden üretim (ağ gerekmez; boru hattı ve zenginleştirme çıktıları önbellekten okunur):

```bash
node tools/stage-bank.mjs                       # staging/bank + staging/meta
node tools/check-bank.mjs --dir=staging/bank
node --test tests/staging.test.mjs
```

## Özet

| | Önce | Sonra |
|---|---:|---:|
| Cevap sayısı (111 soru) | 3653 | 7595 (+3942, %108) |
| Genişletilen soru | – | 32 açık uçlu soru (33 denendi; market sorusunda kabul edilen aday yok) |
| Mevcut cevaplara eklenen yazım | – | 278 |
| Kapalı listeler (29 soru) | – | dokunulmadı, birebir aynı |

Aday hunisi (33 soru):

| Aşama | Sayı |
|---|---:|
| Keşfedilen | 7256 |
| Boru hattında doğrulanan (güven ≥ 0,8 ve doğrulayıcı kanıt) | 5035 |
| Boru hattında belirsiz, inceleme kuyruğunda | 759 |
| Boru hattında reddedilen (kural ihlali: tür, doğum yılı, kadın futbolu vb.) | 1462 |
| Bankaya eklenen | 3942 |
| Bekleyen (aşağıdaki nedenlerle) | 1971 |

Bekleyenlerin nedenleri (`staging/meta/pending.json`, her kayıt gerekçesiyle):

| Neden | Sayı |
|---|---:|
| Boru hattında belirsiz (kural "incelemeye al" dedi) | 759 |
| Tanınırlık kanıtı yetersiz (kademe verilmedi) | 564 |
| Eşleştirici çakışması (mevcut bir yazımın ya da yazım hatasının kabulünü bozuyordu) | 324 |
| Bilinen başka bir varlıkla aynı ad (ör. "Elma" → Elma Dağı) | 185 |
| Yeni cevabın takma adı başka bir varlığı adlandırıyor (ör. Orestias için "Edirne") | 60 |
| Mevcut cevaba önerilen yazım çakışıyor | 59 |
| Bankada başka bir kategoride cevap olan kişi (ör. II. Osman şair olarak, Barış Manço Yeşilçam oyuncusu olarak) | 20 |

## Kategori ve soru bazında genişleme

| Kategori | Soru | Önce | Sonra | Eklenen | Bekleyen | Yeni yazım |
|---|---:|---:|---:|---:|---:|---:|
| Sinema & TV | 5 | 251 | 1823 | +1572 | 745 | 39 |
| Spor | 3 | 122 | 1027 | +905 | 370 | 17 |
| Doğa | 6 | 195 | 519 | +324 | 146 | 30 |
| Şehirler & Yerler | 2 | 80 | 359 | +279 | 136 | 26 |
| Tarih | 2 | 73 | 345 | +272 | 80 | 33 |
| Müzik | 3 | 132 | 335 | +203 | 194 | 18 |
| Edebiyat | 3 | 154 | 337 | +183 | 137 | 22 |
| Gündelik Hayat | 5 | 208 | 386 | +178 | 147 | 80 |
| Mutfak | 5 | 178 | 204 | +26 | 16 | 13 |

Kademe sütunu, eklenen cevapların Alacakaranlık / Gece Yarısı / Abis / Hadal dağılımıdır.

| Soru | Önce | Sonra | Eklenen | Kademe (3/4/5/6) | Bekleyen | Yeni yazım |
|---|---:|---:|---:|---|---:|---:|
| sin-oyuncu | 44 | 663 | +619 | 0 / 0 / 130 / 489 | 326 | 12 |
| spor-futbolcu | 56 | 543 | +487 | 0 / 0 / 452 / 35 | 229 | 0 |
| sin-film | 59 | 389 | +330 | 0 / 39 / 82 / 209 | 69 | 6 |
| spor-hoca | 37 | 339 | +302 | 0 / 0 / 302 / 0 | 104 | 3 |
| sin-dizi | 58 | 328 | +270 | 0 / 0 / 121 / 149 | 142 | 6 |
| tarih-savas | 38 | 285 | +247 | 0 / 0 / 243 / 4 | 68 | 15 |
| yer-antik | 49 | 276 | +227 | 0 / 0 / 36 / 191 | 108 | 8 |
| sin-yesilcam | 47 | 235 | +188 | 0 / 3 / 105 / 80 | 155 | 4 |
| sin-yonetmen | 43 | 208 | +165 | 0 / 0 / 55 / 110 | 53 | 11 |
| edb-sair | 55 | 201 | +146 | 0 / 0 / 84 / 62 | 110 | 17 |
| muz-pop | 51 | 183 | +132 | 0 / 0 / 33 / 99 | 106 | 14 |
| gun-universite | 45 | 163 | +118 | 0 / 0 / 6 / 112 | 107 | 25 |
| spor-tesis | 29 | 145 | +116 | 0 / 0 / 116 / 0 | 37 | 14 |
| doga-selale | 28 | 111 | +83 | 0 / 7 / 76 / 0 | 8 | 1 |
| doga-dag | 40 | 108 | +68 | 0 / 0 / 19 / 49 | 50 | 3 |
| muz-rock | 42 | 105 | +63 | 0 / 0 / 25 / 38 | 82 | 3 |
| doga-gol | 37 | 94 | +57 | 0 / 0 / 3 / 54 | 38 | 8 |
| yer-cami | 31 | 83 | +52 | 0 / 0 / 52 / 0 | 28 | 18 |
| doga-kanyon | 29 | 79 | +50 | 0 / 0 / 50 / 0 | 3 | 4 |
| doga-park | 33 | 71 | +38 | 0 / 0 / 38 / 0 | 8 | 13 |
| doga-ada | 28 | 56 | +28 | 0 / 0 / 28 / 0 | 39 | 1 |
| edb-romanci | 48 | 74 | +26 | 0 / 0 / 26 / 0 | 25 | 4 |
| tarih-antlasma | 35 | 60 | +25 | 0 / 1 / 8 / 16 | 12 | 18 |
| gun-kanal | 48 | 71 | +23 | 0 / 0 / 14 / 9 | 6 | 8 |
| gun-gazete | 43 | 62 | +19 | 1 / 2 / 9 / 7 | 4 | 12 |
| gun-banka | 40 | 58 | +18 | 0 / 0 / 18 / 0 | 7 | 33 |
| mutfak-tatli | 46 | 64 | +18 | 0 / 1 / 17 / 0 | 5 | 2 |
| edb-roman | 51 | 62 | +11 | 0 / 0 / 5 / 6 | 2 | 1 |
| muz-rap | 39 | 47 | +8 | 0 / 2 / 6 / 0 | 6 | 1 |
| mutfak-peynir | 28 | 33 | +5 | 0 / 2 / 3 / 0 | 2 | 0 |
| mutfak-corba | 37 | 39 | +2 | 0 / 0 / 2 / 0 | 5 | 4 |
| mutfak-borek | 33 | 34 | +1 | 0 / 0 / 1 / 0 | 1 | 0 |
| mutfak-kebap | 34 | 34 | 0 | – | 3 | 7 |
| gun-market | 32 | 32 | 0 | – | 23 | 2 |

Mutfak sorularında genişleme küçük. Vikiveri'de Türkçe maddesi olan yemek havuzu dar (çorba 16, peynir 16, kebap 14 öğe) ve mevcut bankanın büyük kısmını zaten içeriyor. Market sorusunda bulunan 23 zincirin tamamı giyim, yapı market, akaryakıt ya da restoran zinciri çıktı. Bunlar bilinçli olarak beklemede.

## Artık kabul edilen tanınır cevaplardan örnekler

- **Oyuncu:** Neslihan Atagül, Nur Fettahoğlu, Selma Ergeç, Vahide Perçin, Azra Akın
- **Futbolcu / teknik direktör:** Cengiz Ünder, Zeki Çelik, Hakan Balta, Ömer Toprak; Burak Yılmaz, Nihat Kahveci, Alpay Özalan
- **Film / dizi:** Kötü Kedi Şerafettin, Fetih 1453, Hüzün Üçgeni, Duvara Karşı; Paramparça, Hercai, Adını Feriha Koydum, Muhteşem Yüzyıl Kösem
- **Müzik:** Gülben Ergen, Şebnem Ferah, Ayşegül Aldinç; Kâzım Koyuncu, Selda Bağcan, Grup Yorum; MaNga, Mero, Pashanim
- **Stadyum:** BJK İnönü Stadyumu, Hüseyin Avni Aker Stadyumu, Başakşehir Fatih Terim Stadyumu
- **Tarih:** I. Kosova Muharebesi, Malta Kuşatması, Navarin Deniz Muharebesi; Brest-Litovsk ve Batum antlaşmaları
- **Yerler:** Nikaia, Halikarnas, Nikomedia, Kalkedon; Munzur Vadisi ve Küre Dağları millî parkları; Tendürek ve Demirkazık dağları
- **Edebiyat:** Sait Faik Abasıyanık (romancı); Fosforlu Cevriye, Ayaşlı ile Kiracıları
- **Gündelik / mutfak:** Bank Asya, Daily Sabah, Kaşkaval, Sepet peyniri, Maraş dövme dondurması

## Puan değerlerinin korunması

1. **Değer kilidi.**
   - `tools/bank-src/pop-lock.json` mevcut 3653 cevabın yayımlanmış `pop` değerini soru ve metne göre dondurur.
   - Derleyici kilitteki cevabın değerini liste uzunluğundan ya da sırasından türetmez.
   - Yeni cevap açık bir değer taşımak zorundadır (`~T4` kademe tahmini ya da `%N`). Değersiz yeni cevabı reddeder.
   - Test, kilit yokken ekleme yapılınca değerlerin kaydığını, kilitle kaymadığını gösteriyor (`tests/anchoring.test.mjs`).
2. **Staging yalnız ekler.**
   - Mevcut cevapların sırası, metni ve `pop` değeri aynı kalır.
   - Takma adlar yalnız sona eklenir; yeni cevaplar listenin sonuna gelir.
   - Bu yüzden deneysel veri setinin soru+sıra anahtarları aynen geçerli.
3. **Doğrulama.** `tests/staging.test.mjs`, 3653 mevcut cevabın her biri için şunları denetler:
   - Klasik ve Deneysel modda aynı istatistik, aynı kademe ve aynı puan (7306 karşılaştırma, fark 0);
   - kapalı listelerin birebir aynı kalması.
4. **Klasik parmak izi.** Değişmedi: `c43132ef1dd7116e`. Değer, üretim bankası üzerinde 3653 cevaplı tur ve 40 tohumlu oyun üzerinden hesaplanıyor.

## Yeni cevapların nadirliği

Yeni bir cevap oyuncu yüzdesi taşımaz: `{ pop: null, estimate: { tier, basis: "recognition-neighbours" } }`. Kademe şöyle belirlenir:

1. Nadirlik motoru adayın tanınırlık endeksini hesaplar. Girdiler Vikiveri olgularıdır: sitelink, Vikipedi maddesi, ödüller, eserler, kariyer dönemleri. Yeni 4613 varlık için yalnız olgular toplandı; Pageviews toplanmadı.
2. Aynı sorunun mevcut cevapları arasından tanınırlık endeksi en yakın 7 cevap seçilir. Adayın kademesi, bu cevapların editoryal kademelerinin ortancasıdır; eşitlikte yaygın taraf seçilir.

Bu kademe bir **tahmindir**: arayüzde "tahmini kademe" etiketiyle gösterilir ve hiçbir yerde yüzde yazılmaz. Kanıt yetersizse (güven "yetersiz", endeks yok ya da 5'ten az referans cevap) aday beklemeye alınır. Bilgi eksikliği hiçbir zaman en yüksek nadirlik olarak yorumlanmaz.

Her yeni cevabın kanıt kaynakları, güveni, ham model kademesi, endeksi ve komşuları `staging/meta/additions.json` içindedir.

Kademe dağılımı:

| | Yüzey | Resif | Alacakaranlık | Gece Yarısı | Abis | Hadal |
|---|---:|---:|---:|---:|---:|---:|
| Mevcut 3653 (değişmedi) | 117 | 124 | 218 | 534 | 1700 | 960 |
| Eklenen 3942 | 0 | 0 | 1 | 57 | 2165 | 1719 |
| Toplam 7595 | 117 | 124 | 219 | 591 | 3865 | 2679 |

Altı kademe ve puanları (10 / 20 / 35 / 55 / 80 / 100) değişmedi.

Eklenenlerin çoğu Abis ve Hadal'a düşüyor. Bu beklenen bir sonuç, çünkü editörlerin ilk seçtiği listeler zaten en bilinen cevapları içeriyordu.

754 aday, sorunun bütün mevcut cevaplarından daha az tanınır çıktı. Bunlar en alttaki komşuların kademesini alır ve `range: below-references` olarak işaretlidir.

**Sınırlar:**
- Yöntem editoryal ölçeği referans aldığı için o ölçeğin hatalarını da devralır.
- Tanınırlık, kendiliğinden hatırlama değildir. Mustafa Ceceli gibi çok bilinen bazı adlar Abis'te kalabilir.
- Gerçek oyuncu verisi geldiğinde bu tahminler ölçümle değiştirilmelidir. Recalibration altyapısı hazır.

## Yazımlar ve takma adlar

**Yeni cevapların yazımları** boru hattının takma ad denetimlerinden geçti: eser adı, ilgisiz ad, cinsiyete göre ad, belirsiz kısaltma.

**Mevcut cevaplara 278 yazım eklendi.** Ölçütler:
- yalnız kaynakla doğrulanmış ve tek anlamlı bağlantıdan alındı (ör. Eyüp Sultan Cami, Hatice Tuba Büyüküstün, T.C. Merkez Bankası, Mondros Antlaşması);
- kişilerde soyadı korunmalı;
- diğer varlıklarda ortak bir sözcük ya da boşluk varyantı olmalı;
- "diskografisi", "listesi" ve parantez içeren adlar alınmadı.

**Çakışmalar:**
- 59 yazım önerisi ve 60 yeni-cevap takma adı çakıştığı için alınmadı. Örnekler: Germanicia için "Maraş", Colybrassus için "Ayasofya", Ferruh Kethüda Camii için "Balat Camii" (soru eki atılınca "Balat" semt adı kabul ediliyordu).
- Yalnız düzeltilmiş (folded) biçimi aynı olan cevaplar dışında yinelenen kimlik yok. Her yeni yazım kendi cevabına ulaşıyor.

## Eşleştirici kalite denetimi

Denetim, oyunun gerçek eşleştiricisiyle bütün bankada yapıldı ve temizlenene kadar tekrarlandı.

| Denetim | Sonuç |
|---|---|
| Mevcut her yazım ve 5 türde deterministik yazım hatası (silme, yer değiştirme, ikileme, harf değişimi, son harf eksik): 25.799 deneme, 111 soru | 1. turda 492 gerileme bulundu; sorumlu 509 aday ve 59 yazım beklemeye alındı; 2. turda 0 gerileme |
| Üretimde başka bir yer ya da cevap olarak bilinen girdinin yeni bir cevaba bağlanması | 549 çakışma; kalan kabuller yalnız aynı Vikiveri varlığı (150, ör. Barış Manço hem pop hem rock) |
| Yeni yanlış kabul (diğer soruların cevapları ve gazetteer, genişletilen her soruya karşı) | Bulanık eşleşme 0; mevcut cevaba yeni kabul 0; tam ad eşleşmesi 142, hepsi aynı varlık |
| Yeni cevabın kendi yazımlarıyla eşleşmesi | Bütün yeni yazımlar kendi cevabına gidiyor |

Örnek gerilemeler ve çözümleri:
- "ankraa" (Ankara) antik kent Ankyra yüzünden belirsiz kalıyordu → Ankyra beklemede.
- "denizl" (Denizli) futbolcu Deniz Gül yüzünden belirsiz kalıyordu → Deniz Gül beklemede.

## Tarama ve doğrulama iş akışı

- **Toplu tanım.** `pipeline/batches/expansion-v1.mjs`, 33 banka sorusunu birkaç satırda tanımlar. `pipeline/tools/gen-batch.mjs` bunlardan yapılandırma üretir; prompt bankadan kopyalanır.
- **Yeni profiller:** `place`, `organization`, `work`, `dish`, `event`.
- **Yeni sorgu süzgeçleri:** `minSitelinks`, `requireArticle`.
- **Yeni kural türü:** `pattern` (ad kalıbı, Türkçe büyük-küçük harf uyumlu).
- **Hata yalıtımı.** Toplu çalıştırmada bir sorudaki sorgu zaman aşımı diğerlerini durdurmaz.
- **İnceleme kuralları.** Sistematik hatalar kişi kişi değil, adayı incelemeye düşüren kurallarla ele alındı:
  - asıl olarak şarkıcı, futbolcu ya da yönetmen olarak bilinen "oyuncular";
  - başka bir devletin yazarı olan "şairler";
  - fakülteler, meslek yüksekokulları ve askerî okullar;
  - Vikiveri'de ada olarak kayıtlı havalimanları ve yarımadalar;
  - dağ olarak kayıtlı ova;
  - 1945 sonrası doğumlu "Yeşilçam" oyuncuları.
- **Önceki çalışmanın yeniden kullanımı.** Futbolcu adayları yeniden araştırılmadı; önceki çalışmadaki 507 aday aynı denetimlerden geçti, 487'si eklendi.
- **Ağ kullanımı.** Bütün sorgular önbelleğe alındı. Pageviews toplanmadı. Ücretli API kullanılmadı.

## Testler

| Takım | Sonuç |
|---|---|
| `npm test` (oyun; yeni: anchoring 5, estimate 7, staging 6) | 88/88 |
| `rarity/tests` | 50/50 |
| `pilot/tests` | 49/49 |
| `pipeline/tests` (yeni: pattern kuralı, sorgu süzgeçleri) | 33/33 |
| `node tools/check-bank.mjs` (üretim) | Bank OK |
| `node tools/check-bank.mjs --dir=staging/bank` | Bank OK, 0 hata |
| `npm run check:rarity` | güncel (0.2.0-exp.3+757699d031da) |
| Klasik parmak izi | `c43132ef1dd7116e` (değişmedi) |

## Tarayıcı doğrulaması (Playwright, Chromium)

Dört oyun oynandı; her birinde 7 tur.

| Senaryo | Yüklenen banka | Sonuç |
|---|---|---|
| `/` | `data/` | Yeni cevaplar (A2, Doğançay Şelalesi, Abdullah Oğuz) "Listemizde yok." ile reddedildi |
| `?bank=staging` (dev yok) | `data/` | Staging yüklenmedi |
| `?dev&bank=staging&rarity=classic` | `staging/bank/` | Yeni cevaplar puanlandı. Örnek: A.B.İ. → Abis, 80 puan, "tahmini kademe", yüzde yok. Geliştirici karşılaştırması iki modda aynı |
| `?dev&bank=staging&rarity=experimental` | `staging/bank/` | Yeni cevaplar deneysel veri setinde olmadığı için tahmini kademeyle puanlandı (ör. Şalom → Alacakaranlık). Mevcut cevaplar model veya editoryal politikayla, önceki gibi |

- Dört oyunda da dış istek 0, konsol hatası 0. Oyun çevrimdışı çalışıyor.
- Hazır olma süresi 220–280 ms; cevap gönderme 17–80 ms.

## Boyut ve performans

| | Üretim | Staging |
|---|---:|---:|
| Banka dosyaları (ham) | 384 KB | 1,09 MB |
| gzip | 59 KB | 114 KB |
| JSON yükleme (Node) | 8 ms | 8 ms |
| Eşleştirici kurulumu | 23 ms | 39 ms |
| En büyük sorunun dizini (ilk kullanım) | 7 ms (il-herhangi) | 134 ms (sin-oyuncu, 663 cevap) |
| Tek kontrol (en büyük soru) | 0,06 ms | 0,8 ms |

Dizin her soru için bir kez kurulur. Bu kurulum artık soru ekrana gelmeden ve süre başlamadan yapılıyor (`src/main.js`). Yavaş bir telefonda bile maliyet oyuncunun süresinden düşmez.

Meta dosyaları oyuna yüklenmez: `additions.json` 2,0 MB, `pending.json` 0,33 MB.

## Değişen ve eklenen dosyalar

- **Oyun:**
  - `src/core/scoring.js`: tierEstimateStat;
  - `src/data/popularity.js`;
  - `src/data/experimentalRarity.js`: resolveBank, tahmini kademe;
  - `src/config.js`: RARITY.stagingBank;
  - `src/main.js`: banka seçimi, dizinin önceden kurulması;
  - `src/ui/{format,dev}.js`, `src/ui/screens/results.js`: "tahmini kademe" ve "Tahmin" etiketleri; arayüz yeniden tasarlanmadı.
- **Derleyici:** `tools/build-bank.mjs` (kilit, `~T`, `%N`, `--out`), `tools/check-bank.mjs` (`--dir`, tahmini kademe), `tools/bank-src/pop-lock.json`, `tools/stage-bank.mjs`.
- **Boru hattı:**
  - `pipeline/{cli.mjs, core/rules.mjs, sources/wikidata.mjs}`;
  - `pipeline/profiles/{place,organization,work,dish,event}.json`;
  - `pipeline/batches/expansion-v1.mjs`, `pipeline/tools/gen-batch.mjs`;
  - 33 `pipeline/questions/*.json`;
  - README.
- **Testler:** `tests/{anchoring,estimate,staging}.test.mjs`, `pipeline/tests/quality.test.mjs`.
- **Staging:** `staging/bank/` (oyunun yüklediği banka), `staging/meta/` (kaynak, bekleyenler, özet), bu rapor.

Commit edilirse dışarıda kalması gerekenler: `pipeline/cache`, `pipeline/out`, `pipeline/content/{entities,memberships}`, `rarity/enriched`, `rarity/cache`. Bunlar zaten `.gitignore` içinde.

`tools/stage-bank.mjs` bu yerel çıktıları okur. Temiz bir kopyada `staging/` yeniden üretilmek istenirse önce boru hattı ve olgu adımı (önbellekle) çalıştırılmalıdır.

## İnceleme için öneriler

- **Sınırda kabul edilenler.** Kabul edildi ama bakılması önerilir:
  - Cartoon Network ve Disney Channel (Türkiye yayınları) kanal sorusunda;
  - Ahmet Ertegün (plak yapımcısı) rock sorusunda;
  - Murat Yakın (İsviçre'de doğmuş) teknik direktör sorusunda;
  - Emina Jahović pop sorusunda.
- **İngilizce görünen adlar.** Türkçe başlığı çok uzun olan birkaç madde İngilizce adla göründü. Örnek: "Apostille Convention" (Türkçe adı "Yabancı Resmî Belgelerin Tasdiki Mecburiyetinin Kaldırılması Sözleşmesi").
- **Tek tek bakılabilecek bekleyenler.** `known-for-other-category` (20) ve `pipeline-uncertain` grupları elle tek tek bakılabilecek kadar küçük:
  - Fatma Aliye Topuz romancı olarak;
  - Afife Jale Yeşilçam oyuncusu olarak.
- **Kalibrasyon.** Yeni cevapların kademeleri tahmindir; oyuncu verisiyle kalibre edilmelidir. Büyük listelerde (oyuncu, futbolcu) Hadal yoğunluğu oyun dengesini etkileyebilir.
