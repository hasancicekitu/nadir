# Görev 7: akıllı soru seçimi, oyun uzunluğu ve oturum temposu

**Durum:** proje sahibi Görev 7'yi geçici olarak onayladı. Son ürün doğrulaması (2026-12-21, §0) da yapıldı. Uygulama `claude/wizardly-knuth-4sml24` dalına commit edildi ve push yapıldı. Birleştirme, PR ya da dağıtım yok. Görev 8 başlamadı.

- Yeni seçim bir özellik bayrağının arkasında: **staging'de açık, üretimde kapalı.** Üretim (`data/`, `SELECTION.mode = 'legacy'`) eskisi gibi çalışıyor.
- Banka değişmedi: staging'de 231 soru ve 30.796 cevap var. Soru dosyaları e47ed73 ile bayt bayt aynı. Cevaplara, kademelere, takma adlara ve eşleştiriciye dokunulmadı. Klasik parmak izi hâlâ `c43132ef1dd7116e`.
- Yeni bağımlılık eklenmedi. Ağ isteği, analitik ve kişisel veri yok.

Kademeler (değişmedi): T1 Yüzey 10 · T2 Resif 20 · T3 Alacakaranlık 35 · T4 Gece Yarısı 55 · T5 Abis 80 · T6 Hadal 100.

**Özet sonuçlar.** Oynanan turlarda içerik payı tüm senaryolarda hedefe en fazla **0,15 puan** uzak. 10.000'er oturumluk dört uzunluk; Sonsuz; ardışık, karışık ve yarıda bırakılan oyunlar.

- **Çağrışım soruları** (Görev 6B'nin 50 sorusu) artık turların **%25,0'ı**. İç içe gündelik ağırlığından önce %21,6–22,2 idi.
- **Diğer gündelik sorular** turların %5,0'ı.
- **Her 7 soruluk Klasik oyunda en az bir çağrışım sorusu var** (%100; önce %94,2).

- Oturum içi tekrar yok.
- Aynı konu, dar konu ya da ilişkili konu hiç art arda gelmedi.
- Son 30 turda görülmüş bir soru hiç geri gelmedi.
- Hiç kısıt gevşetilmedi. Hiç gösterilmeyen uygun soru yok.
- Rotasyon dışı soru hiç seçilmedi.
- Yapısal sınır: 45 uygun **uluslararası** soru %35 paya yetmiyor. Bu yüzden uluslararası turların yaklaşık **%40'ı son 100 turda görülmüş bir soru**. Ayrıntı §7 ve §11'de.

---

## 0. Son ürün doğrulaması (sahibin geçici onayından sonra)

### 0.1 Gündelik kapsamın içi: üç tür

Gündelik kapsamdaki 70 soru, kaynak tabloda açıkça üç türe ayrıldı. Kapsam hücresine `everyday/<tür>` yazılıyor.

| Tür | Soru | İçerik |
|---|---|---|
| `association` | 50 | Görev 6B'nin çağrışım soruları: ev 15, mekân 12, nesne 10, sosyal hayat 13 |
| `factual` | 4 | gündelik bilgi: `doga-cicek`, `mutfak-bakliyat`, `mutfak-kahvalti`, `mutfak-kahve` |
| `brand` | 16 | markalar (10), dijital platformlar ve uygulamalar (5, mobil oyun dahil), para birimi (1) |

- **Doğrulama kuralı.** `association` türü, bankada Görev 6B partisine (`meta.batch = everyday-v1`) ait sorularla **birebir** eşleşmek zorunda. Ne fazlası ne eksiği kabul ediliyor. Bir test, aracın yanlış etiketi reddettiğini denetliyor.
- **Kapsamlar değişmedi.** Hiçbir uluslararası ya da Türkiye sorusu gündeliğe taşınmadı.
- **Sınırda bir örnek:** `mutfak-kahvalti` ("Kahvaltı sofrasında bulunan bir şey") içerik olarak çağrışıma yakın. Ama Görev 6B sorusu olmadığı için `factual` sayıldı; kota yalnız 6B sorularını sayıyor.

### 0.2 Ölçüm: ağırlıktan önce

Aynı tohumla, iç içe ağırlık olmadan (gündelik kapsamın 70 sorusu tek havuz):

| Uzunluk | Çağrışım | Gündelik bilgi | Marka / platform | En az bir çağrışım içeren oyun |
|---|---|---|---|---|
| 5 | %22,23 | %1,65 | %6,05 | %84,9 |
| 7 | %21,93 | %1,66 | %6,41 | %94,2 |
| 10 | %21,78 | %1,73 | %6,49 | %98,6 |
| 15 | %21,66 | %1,67 | %6,72 | %99,8 |
| Sonsuz | %21,57 | %1,68 | %6,76 | – |

Çağrışım payı %25'in altında kaldığı için iç içe ağırlık uygulandı.

### 0.3 İç içe gündelik ağırlığı

Ayarlar (`src/config.js` → `SELECTION`):

- `everydayMix: { association: 0.25, other: 0.05 }`: tüm turların payı olarak; toplamı gündelik payına (0,30) eşit. `null` verilirse ayrım kapanır.
- `minAssociation: 1`: her Klasik oyunda ve her 7 turluk Sonsuz blokta en az bir çağrışım sorusu.

**Yöntem.**

- Önce kapsam sayıları belirlenir (35/35/30, değişmedi).
- Sonra gündelik yuvalar aynı rastgele yuvarlamayla bölünür: e × 25/30 çağrışım, kalanı "diğer". En az bir çağrışım kuralı uygulanır.
- Yuvalar karıştırılır. Bir gündelik yuva yalnız kendi türünden soru alır.
- Bu `kind` adında yeni bir yumuşak kısıt. Gevşetme sırasında son 30 tur hafızasından sonra, kapsamdan önce gelir.

**Garantiler.**

- 7 soruda gündelik yuva 2 ya da 3, çağrışım yuvası en az 1. Yani **her 7 soruluk oyunda en az bir çağrışım sorusu var.**
- Çağrışım sorusu hiç yoksa (ör. başka bir banka), ayrım kendiliğinden kapanır.
- 5 soruluk oyunlarda gündelik yuva yarı yarıya 1. En az bir kuralı bu yuvayı hep çağrışım yaptığı için 5 soruda pay **%26,6** (beklenen %26,7). 7, 10, 15 ve Sonsuzda %25,0.

### 0.4 Ağırlıktan sonra (tam simülasyon, §7)

| Senaryo | Kapsam payı T / D / G | Çağrışım | Diğer gündelik | En az bir çağrışım |
|---|---|---|---|---|
| classic-5 | 34,96 / 35,12 / 29,92 | %26,56 | %3,37 | %100 |
| classic-7 | 35,14 / 34,87 / 29,99 | **%25,03** | %4,97 | **%100** |
| classic-10 | 34,90 / 35,10 / 30,00 | %25,00 | %5,00 | %100 |
| classic-15 | 35,00 / 34,95 / 30,05 | %25,09 | %4,95 | %100 |
| endless | 34,97 / 35,03 / 30,00 | %25,00 | %5,01 | – |
| mixed | 35,08 / 34,90 / 30,02 | %25,17 | %4,85 | %100 |
| abandoned | 35,11 / 34,85 / 30,04 | %25,19 | %4,85 | %100 |

- **Tür içi dağılım dengeli** (Klasik 7):
  - çağrışım soruları her biri ortalama binde 5,0 (en az ve en çok: ortalamanın 0,75 ve 1,09 katı);
  - diğer 20 gündelik soru ortalama binde 2,5 (0,72 ve 1,21 katı).
- **Bilinçli sonuç:** marka ve gündelik bilgi soruları artık önceki sıklıklarının yaklaşık yarısında. En seyrek uygun soru `marka-saat`, binde 1,79 (yaklaşık 80 oyunda bir). Hiçbir soru aç kalmadı.
- **Değişmeyenler:** oturum içi tekrar, son 30 turda tekrar, kısıt gevşetme, art arda aynı konu, açılış ve kapanış iyileştirmeleri. Ayrıntı §7.

### 0.5 Sahibin onayladığı kararlar (2026-12-21)

- Uzunluklar 5, 7, 10 ve 15; varsayılan 7.
- Güçlendirilmiş kapanış ağırlıkları.
- Erişim ve yaratıcılık değerleri geçici editör tahmini olarak kabul.
- Spor, tarih ve coğrafya sınırları aynen.
- Rotasyon dışı 5 soru rotasyon dışında.
- Uluslararası tekrar sınırlaması geçici olarak kabul. %35 uluslararası hedef düşürülmedi.
- Bu görevde yeni soru eklenmedi.

### 0.6 Yerel yazı tipi hatası: çözüldü

**Neden.**

- Dosya ve yol doğruydu (`fonts/fraunces-latin-ext-opsz-normal.woff2` mevcut).
- Türkçe harfleri (ğ, ş, İ) taşıyan **latin-ext alt kümeleri önceden yüklenmiyordu.** Tarayıcı bunları ilk Türkçe karakterli başlıkta, yani çoğu zaman ilk soruda isteyordu.
- Bağlantı o anda kesikse istek başarısız oluyor ve konsola hata düşüyordu.

**Düzeltme.** `index.html`'de iki latin-ext alt kümesi (Fraunces 59 KB, Manrope 15 KB) diğer alt kümeler gibi `preload` ile isteniyor. Arayüz ve CSS değişmedi; indirilen bayt aynı, yalnız zamanı öne alındı.

**Sonuç.**

- Yükleme sonrası bağlantı kesilerek üretimde ve staging'de ikişer oyun oynandı. Başarısız istek ya da konsol hatası 0; `document.fonts.check('ğşİı')` doğru.
- Üretim sayfasında A/B ölçümü (5 çalıştırma medyanı, ilk soru = tık → soru ve yazı tipleri hazır):

| Profil | Önyüklemesiz: hazır / ilk soru | Önyüklemeli: hazır / ilk soru | Toplam |
|---|---|---|---|
| Masaüstü | 235 / 85 ms | 192 / 76 ms | 320 → 268 ms |
| Mobil orta (4× CPU, Fast 4G) | 2.216 / 416 ms | 2.273 / 239 ms | 2.632 → 2.512 ms |
| Mobil zayıf (6× CPU, Slow 4G) | 6.029 / 1.212 ms | 6.353 / 382 ms | 7.241 → 6.735 ms |

Menü zayıf mobilde 0,3 sn geç hazır oluyor. Buna karşılık ilk soru yazı tipini beklemiyor ve ilk soruya kadar toplam süre kısalıyor.

## 1. Seçim mimarisi

```
pipeline/selection/questions.txt      elle gözden geçirilen kaynak tablo (1 satır = 1 soru)
        │  node tools/build-selection.mjs   (bankaya karşı doğrular; stage-bank de çağırır)
        ▼
staging/bank/selection.json            çalışma zamanı metaverisi (231 satır, 4,2 KB gzip)
        │
        ▼
src/core/selection.js                  saf seçim motoru: DOM yok, depolama yok, cevap işleme yok
   ├─ composition(n)                   kapsam sayıları (rastgele yuvarlama)
   ├─ everydaySplit(e)                 gündelik yuvaların çağrışım / diğer bölünmesi (§0.3)
   ├─ limitsFor(n)                     oturum sınırları (n/7 ölçekli)
   ├─ memoryWeight(age)                hafıza ağırlığı
   └─ createSelectionEngine(...)       deck({mode, length, rand, history}) → { next(), length, diagnostics }
src/data/history.js                    yerel soru hafızası (localStorage 'nadir.history', yedek: bellek)
src/data/selectionMode.js              özellik bayrağı çözümü (üretim / staging / geliştirici anahtarı)
src/main.js, src/ui/…                  uzunluk seçici, ilerleme, sonuç, geliştirici tanılama paneli
tools/simulate-selection.mjs           tohumlu simülasyon → staging/meta/selection-sim.json
tests/selection.test.mjs               20 birim/entegrasyon testi
```

**Akış.**

- Önyükleme `selection.json`'u bir kez okur. Motor, 231 soru üzerinden bir kez kurulur (masaüstünde 0,3 ms).
- Her oyunda motor, oyun motorunun beklediği `deck` arayüzünü üretir: `next()` ve `length`.
  - Oyun motoru (`engine.js`), puanlama ve eşleştirici değişmedi.
  - `length` Klasik'in bitişini ve en yüksek puanı (`tur × 100`) zaten yönetiyordu.
- **Klasik:** oturumun tamamı başta planlanır.
  1. Kapsam sayıları belirlenir.
  2. Kapsamlar rastgele sıralanır.
  3. Her yuvaya kısıtlara uyan adaylar arasından ağırlıklı bir soru çekilir.
- **Sonsuz:** her tur ayrı seçilir. Kapsamlar 7'lik karıştırılmış bloklar halinde gelir; sınırlar son 7 tura kayan pencereyle uygulanır.
- **Hafıza oyun başında okunur, soru ekranda gösterildiğinde yazılır.** Yarıda bırakılan oyunun gösterilmemiş soruları hafızaya girmez.

**Özellik bayrağı** (`src/config.js` → `SELECTION`):

| Durum | Seçim |
|---|---|
| Üretim bankası (oyuncular) | `mode: 'legacy'`: eski deste. Uzunluk seçici görünmez, hafıza yazılmaz |
| `?dev&bank=staging` (yerel) | `stagingMode: 'balanced'` |
| `?dev&selection=legacy\|balanced` (yerel) | elle geçiş |
| `?dev&rotation=all` (yerel) | rotasyon dışı sorular da çekilir (yalnız geliştirici testi) |

Geri almak için `stagingMode: 'legacy'` yeterli. `selection.json` yoksa uygulama uyarı verir ve eski desteye döner.

**Geliştirici tanılaması.** `?dev` ile geri bildirim ekranında "Seçim" paneli çıkar ve şunları gösterir:

- sorunun rolü (açılış, orta, kapanış), planlanan ve gerçekleşen kapsam;
- kategori, konu, dar konu ve ilişkili konular;
- erişim, uzmanlık ve yaratıcılık değerleri;
- geçmiş (kaç tur önce, toplam kaç kez);
- aday sayısı, ağırlık ve seçilme olasılığı;
- gevşetilen kısıtlar.

Ayrıca `window.nadirDev.selection` motoru, hafızayı ve desteyi açar. Oyunculara hiçbir şey gösterilmez.

## 2. İçerik sınıflandırması

Her soruya açık bir **içerik kapsamı** verildi. Kapsam, konu kategorisinden ayrı tutuluyor (`questions.txt` başlığı):

- **turkey:** cevap kümesi Türkiye'ye ya da Türk kültürüne bağlı.
- **international:** cevap kümesi yabancı ya da küresel bir bilgi alanına bağlı (eser, kişi, yer, takım).
- **everyday:** ulusal bir bilgi alanına bağlı değil (gündelik yaşam, tüketim, çağrışım).

| Kapsam | Soru | Rotasyonda |
|---|---|---|
| Türkiye | 111 | 111 |
| Uluslararası | 50 | 45 |
| Gündelik | 70 | 70 (50 çağrışım · 4 gündelik bilgi · 16 marka/platform, §0.1) |
| **Toplam** | **231** | **226** |

**Kararlar** (sahibin onayına sunuluyor):

- **Gündelik olarak yeniden sınıflandırılan 3 eski soru:**
  - `doga-cicek` (Bir çiçek adı söyle)
  - `mutfak-bakliyat` (Bir bakliyat çeşidi söyle)
  - `mutfak-kahvalti` (Kahvaltı sofrasında bulunabilecek bir şey söyle)

  Üçünün de cevap kümesi Türkiye'ye özgü bir bilgi alanı değil. Geri kalan 108 eski soru Türkiye kapsamında.
- **6A/6B'deki kapsamlar korundu:**
  - markalar, dijital platformlar, `mutfak-kahve` ve `dunya-para-birimi` gündelik;
  - yabancı eser, kişi, takım ve yer soruları uluslararası.

  Araç, bankadaki `meta.contentScope` ile kaynak tablonun çeliştiği her durumu hata sayar.
- **Kapsam ile konu ayrı.** Örneğin `spor` konusu her iki tarafta da var: Türkiye'de 10 soru, uluslararasında 9 soru. Oturum sınırları konu üzerinden, kapsamdan bağımsız uygulanır.

**Metaveri alanları** (231 sorunun hepsi):

| Alan | Anlam | Dağılım |
|---|---|---|
| `topic` | geniş konu (oturum sınırları bunun üzerinden) | 22 konu |
| `subcategory` | dar konu (oturumda bir kez, art arda gelmez) | 151 dar konu |
| `related` | yakın dar konular (art arda gelmez; kapsamlar arası) | 81 soruda |
| `pool` | neredeyse aynı cevap havuzu ailesi (oturumda bir kez) | 57 soru, 22 aile (ör. 11 `il` sorusu, `ulke`, `f1`, `nba-oyuncu`) |
| `access` | erişilebilirlik 1–3 | 1: 33 · 2: 94 · 3: 104 |
| `specialist` | uzmanlık gereksinimi 0–2 | 0: 133 · 1: 83 · 2: 15 |
| `creative` | yaratıcı cevap potansiyeli 1–3 | 1: 68 · 2: 95 · 3: 68 |
| `rotation` | dengeli rotasyonda mı | 5 soru dışarıda |
| `kind` | gündelik sorularda tür: association / factual / brand (§0.1) | 50 / 4 / 16 |

- **Erişilebilirlik editör yargısıdır.** Cevap sayısından ya da kademe dağılımından türetilmedi; bir test bunu denetliyor. Örneğin 200'den fazla cevabı olan ama erişimi 3'ün altında olan sorular var. 60'tan az cevabı olan ama erişimi 3 olan sorular da var.
- **Büyük cevap havuzu seçilme olasılığını artırmaz.** Ağırlıkta cevap sayısı hiç kullanılmıyor.

**Rotasyon dışı** (6A.1 raporuna göre): `spor-dk-ulke`, `oyun-lol`, `oyun-valorant`, `oyun-minecraft`, `oyun-gta`.

- Bankada kalıyorlar. `?dev&rotation=all` ile test edilebilirler.
- Uygunluk metaveriden geliyor: `hayır: gerekçe` / `evet: gerekçe`.
- Bankada rotasyona uygun değil diye işaretli bir soru, kaynakta ancak açık bir `evet: gerekçe` ile uygun yapılabilir. Aksi halde araç hata verir.

**Doğrulama** (`build-selection`):

- bankadaki her soru için tam bir satır; fazla ya da yinelenen satır yok;
- değerlerin geçerli aralıkta olması;
- `related` etiketlerinin bilinen bir dar konu ya da konu olması;
- kapsamın banka ile tutarlı olması.

`--check` modu ve bir test, `selection.json`'un kaynakla güncel olduğunu denetliyor.

## 3. Oturum kompozisyon kuralları

**Uzunluk.** Başlangıç ekranında "Klasik soru sayısı" seçicisi var: 5 · **7 (varsayılan)** · 10 · 15.

- Mevcut görsel dille, Klasik ve Sonsuz düğmelerinin altında duruyor. Klasik düğmesinin alt satırı "N soru, karışık konular" oluyor.
- Süre, puanlar, kademeler ve kurallar değişmedi.
- Uzunluğa uyum sağlayanlar:
  - ilerleme göstergesi (10'dan uzun oyunlarda daha sık noktalar);
  - sonuç başlığı ("Klasik dalış · 15 soru");
  - en yüksek puan (/ 500, / 700, / 1000, / 1500);
  - dalış kaydı grafiği;
  - "Tekrar dal" (aynı uzunluk);
  - paylaşım metni ("Klasik · 15 soru");
  - yardım penceresi.
- Sonsuz mod aynen duruyor. Üretimde seçici ve metinler eskisi gibi.

**Kapsam sayıları: sistematik rastgele yuvarlama.** Her kapsam önce taban değeri alır: ⌊n × pay⌋. Kalan birimler, kesirli kısımlarına eşit olasılıkla, tek bir düzgün çekilişle dağıtılır.

- Beklenen sayı tam olarak n × paydır. Her kapsam en az taban değerini alır.
- Sonuç olarak 4 ve üzeri her uzunlukta üç kapsam da bulunur.

| Uzunluk | Bileşimler (Türkiye / Dünya / Gündelik) ve olasılıkları |
|---|---|
| 5 | 2/2/1 %50 · 2/1/2 %25 · 1/2/2 %25 |
| **7** | **3/2/2 %45 · 2/3/2 %45 · 2/2/3 %10** (istenen dağılımın tam karşılığı) |
| 10 | 4/3/3 %50 · 3/4/3 %50 |
| 15 | 5/5/5 %50 · 6/5/4 %25 · 5/6/4 %25 |

- **Gündelik yuvaların bölünmesi** (§0.3): 7 soruda gündelik yuva 2 olursa 1 ya da 2 çağrışım (2'nin olasılığı 2/3); 3 olursa 2 ya da 3 çağrışım (eşit olasılık).
- **Sıra:** yuvalar rastgele permütasyonla dizilir. Sabit bir kalıp yok.
- **Sonsuz:** her 7 turluk blok aynı kuralla oluşur ve karıştırılır. Böylece uzun vadeli %35/%35/%30 korunur.

## 4. Tekrar önleme mantığı

Bir adayın ihlal ettiği kısıtlar şunlar (motor içinde `violations`):

| Kısıt | Kural | Tür |
|---|---|---|
| rotasyon | rotasyon dışı soru aday bile olmaz | **sert, asla gevşemez** |
| unique | oturumda aynı soru ikinci kez gelmez | yumuşak, en son gevşer |
| scope | yuvanın planlanan kapsamı | yumuşak |
| recent | son 30 turda gösterilmiş soru gelmez | yumuşak |
| adjacent | önceki soruyla aynı kategori, aynı konu ya da aynı dar konu art arda gelmez | yumuşak |
| topic-limit | 7 soruda en fazla 2 spor, 1 tarih, 1 coğrafya, diğer konulardan 2 | yumuşak |
| narrow-limit | aynı dar konu ya da aynı cevap havuzu ailesi oturumda bir kez | yumuşak |
| related-adjacent | ilişkili dar konular art arda gelmez, kapsamlar arasında da | yumuşak |

**Sınırların ölçeklenmesi:** `round(değer × n / 7)`, en az 1. Dar konu ve havuz sınırı ise `max(1, ⌊n / 7⌋)`.

| Uzunluk | Spor | Tarih | Coğrafya | Diğer konu | Dar konu / havuz |
|---|---|---|---|---|---|
| 5 | 1 | 1 | 1 | 1 | 1 |
| 7 | 2 | 1 | 1 | 2 | 1 |
| 10 | 3 | 1 | 1 | 3 | 1 |
| 15 | 4 | 2 | 2 | 4 | 2 |

- **Kapsamlar arası ilişki.** Türk futbolu ile Avrupa futbolu ayrı kapsamlarda ama aynı `spor` konusunda. Bu yüzden art arda gelmezler ve spor sınırına birlikte sayılırlar. `ilceler ↔ tatil`, `miras ↔ antik, tarih` gibi ilişkiler `related` ile işlenir.
- **Neredeyse aynı havuzlar.** `pool` ailesi örnekleri: 11 il sorusu; Avrupa başkenti, Asya ülkesi ve Afrika ülkesi; iki F1 sorusu; iki NBA oyuncusu sorusu. Bu aileler bir oturumda bir kez çıkar.
- **Sabit kategori sırası yok:** kapsam sırası rastgele, sorular ağırlıklı rastgele.

## 5. Tempo ve erişilebilirlik

Tempo **ağırlıkla** çalışır, filtreyle değil: hiçbir soru yasaklanmaz, olasılıkları kayar. Puan çarpanları değişmedi.

| Rol | Ağırlık (değer → çarpan) |
|---|---|
| Açılış (1. soru) | erişim 1/2/3 → 0,03 / 0,3 / 1 · uzmanlık 0/1/2 → 1 / 0,6 / 0,05 |
| Orta | yalnız hafıza ağırlığı. Niş sorular burada yer bulur |
| Kapanış (son soru) | erişim → 0,05 / 0,4 / 1 · yaratıcılık 1/2/3 → 0,1 / 0,4 / 1 · uzmanlık → 1 / 0,6 / 0,1 |

**Hafıza ağırlığı:**

| Durum | Ağırlık |
|---|---|
| Son 30 tur | kısıt (gevşetilirse çok küçük ağırlık) |
| 31–100 tur | 0,1'den 1'e doğrusal |
| Hiç görülmemiş | ×1,5 |

**Sonuçlar** (simülasyon, §7):

| | Eski deste (staging bankası) | Yeni seçim, Klasik 7 |
|---|---|---|
| Açılışta erişim 3 | %44,5 | **%75,1** |
| Açılışta uzman sorusu (uzmanlık 2) | %7,4 | **%0,03** |
| Açılış kapsamı T / D / G | 46,0 / 20,5 / 33,5 | **35,4 / 34,5 / 30,1** (açılış hep gündelik değil) |
| Kapanışta erişim 3 | – | **%73,0** (bankada uygun soruların %46'sı) |
| Kapanışta yaratıcılık 3 | – | **%63,3** (bankada %30) |
| Kapanışta uzman sorusu | – | %0,01 |

- **Ayar.** Kapanış ağırlıkları ilk sürümde daha yumuşaktı: kapanışta erişim 3 oranı %63, yaratıcılık 3 oranı %54'tü.
  - Üç seçenek 3.000 oyunla karşılaştırıldı. "Daha güçlü" seçenek alındı: erişim 3 %72, yaratıcılık 3 %63.
  - En güçlü seçenek (%82 / %69) kapanışa uygun birkaç soruyu aşırı gösteriyordu (en sık sorunun ortalamaya oranı 2,6×). Bu yüzden alınmadı.
- **Tempo oturumdan oturuma değişir.** Örneklerde kapanışlar bir Marvel karakteri, bir komedyen, bir hastane çağrışımı ya da bir Türk tatlısı olabiliyor (§8).
- **Sahibin kararı:** güçlendirilmiş kapanış ağırlıkları onaylandı (§0.5).

## 6. Kısıt gevşetme politikası

- Uygun aday kalmazsa kısıtlar **sabit ve belgeli bir sırayla**, birer birer gevşetilir (`RELAX_ORDER`):

  1. related-adjacent
  2. narrow-limit
  3. topic-limit
  4. adjacent
  5. recent
  6. kind (gündelik yuvanın türü: çağrışım ya da diğer, §0.3)
  7. scope
  8. unique

- Her düzeyde yalnız o ana kadar gevşetilmiş kısıtları ihlal eden adaylar kabul edilir. Aralarından **en az maliyetle** ihlal edenler tutulur (maliyet = Σ 2^sıra).
- **Her zaman biter.** Son düzey uygun her soruya izin verir.
- **Hiç uygun soru yoksa** (ör. hepsi rotasyon dışı) deste boş döner. **Rotasyon dışı soru asla sessizce geri gelmez;** bu sert kısıt.
- **Benzersizlik en son gider.** Yalnızca havuz oturumdan küçükse gevşer; örneğin 3 soruluk bir havuzla 7 soruluk oyun. Bu durumda ilk sorular yine benzersizdir.
- **Sonsuz için kapsam yenileme.** Bir kapsamın oturumda kullanılmamış soruları bittiğinde ya da kalanlar hiçbir kısıtı bozmadan yerleşemediğinde, o kapsam oturum içinde "baştan başlar". Bu yalnız çok uzun Sonsuz oyunlarda olur: 45 uluslararası soru yaklaşık 128 tur eder.
  - Bu durumda bile son 30 tur hafızası geçerli.
  - İlk sürüm bunun yerine konu sınırını gevşetiyordu: 1.000 turluk oyunlarda yaklaşık %2 gevşetme oluyordu. Test bunu yakaladı ve düzeltildi.
- **Tanılama.** Her seçim `relaxationLevel`, `relaxed` (ihlal edilen kısıtlar) ve `cycleRestart` alanlarını kaydeder. Geliştirici panelinde "Gevşetilen kısıt" olarak görünür.

Küçük ve kısıtlı havuz testleri (`tests/selection.test.mjs`):

| Havuz | Sonuç |
|---|---|
| 3 soru, 7 yuva | biter; ilk 3 benzersiz; sonrası gevşetme kaydıyla gelir |
| tek kapsam | kapsam planı gevşer; benzersizlik korunur |
| tek konu | yalnız konu ve komşuluk kısıtları gevşer; kapsam ve benzersizlik gevşemez |
| hepsi rotasyon dışı | boş deste |
| 2 soruyla Sonsuz | bitmeden sürer |

## 7. İstatistiksel simülasyon sonuçları

Bu bölümdeki sayılar iç içe gündelik ağırlığı **uygulandıktan sonra** alındı (§0.3).

**Araç:** `node tools/simulate-selection.mjs`

- Tohum 7, 100 sanal oyuncu. Her oyuncu kendi kalıcı hafızasıyla ardışık oyunlar oynuyor.
- Çıktı `staging/meta/selection-sim.json`'a yazılıyor.
- Aynı tohum her seferinde aynı sayıları verir. Çalışma süresi yaklaşık 2 dakika.

**Senaryolar:**

| Senaryo | Açıklama |
|---|---|
| classic-5 / 7 / 10 / 15 | her uzunlukta 10.000 tamamlanmış oyun (100 oyuncu × 100 oyun) |
| endless | 100.000 tur Sonsuz. Her tur %20 olasılıkla can kaybı, oyun başına yaklaşık 15 tur |
| endless-long | 1.000 turluk 100 Sonsuz oyunu (zorlayıcı test: havuzlar oturum içinde biter) |
| mixed | karışık ardışık oyunlar: %60 Klasik (rastgele uzunluk) + %40 Sonsuz, 100.000 tur |
| abandoned | 10.000 Klasik oyun (rastgele uzunluk), %30'u rastgele bir noktada bırakılıyor. Yalnız gösterilen sorular hafızaya giriyor |

Bırakılan oyunlarda araç, planlanıp gösterilmeyen bir sorunun hafızaya girmediğini her oyunda doğruluyor. Hiç ihlal yok.

### 7.1 İçerik payı, çağrışım payı, tekrar ve gevşetme

| Senaryo | Oyun | Tur | Pay T / D / G (%) | Hedeften sapma (puan) | Çağrışım (%) | Diğer gündelik (%) | En az bir çağrışım (%) | Üç kapsam (%) | Son 30'da tekrar (%) | Son 100'de tekrar (%) | Gevşetme (%) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| classic-5 | 10.000 | 50.000 | 34,96 / 35,12 / 29,92 | −0,04 / +0,12 / −0,08 | 26,56 | 3,37 | 100 | 100 | 0 | 24,15 | 0 |
| classic-7 | 10.000 | 70.000 | 35,14 / 34,87 / 29,99 | +0,14 / −0,13 / −0,01 | 25,03 | 4,97 | 100 | 100 | 0 | 23,59 | 0 |
| classic-10 | 10.000 | 100.000 | 34,90 / 35,10 / 30,00 | −0,10 / +0,10 / 0 | 25,00 | 5,00 | 100 | 100 | 0 | 23,77 | 0 |
| classic-15 | 10.000 | 150.000 | 35,00 / 34,95 / 30,05 | 0 / −0,05 / +0,05 | 25,09 | 4,95 | 100 | 100 | 0 | 23,13 | 0 |
| endless | 6.731 | 100.804 | 34,97 / 35,03 / 30,00 | −0,03 / +0,03 / 0 | 25,00 | 5,01 | – | – | 0 | 24,65 | 0 |
| endless-long | 100 | 100.000 | 35,12 / 34,85 / 30,03 | +0,12 / −0,15 / +0,03 | 25,02 | 5,01 | – | – | 0 | 12,29 | 0 |
| mixed | 8.730 | 100.634 | 35,08 / 34,90 / 30,02 | +0,08 / −0,10 / +0,02 | 25,17 | 4,85 | 100 | 100 | 0 | 23,88 | 0 |
| abandoned | 10.000 | 78.738 | 35,11 / 34,85 / 30,04 | +0,08 / −0,13 / +0,05 | 25,19 | 4,85 | 100 | 100 | 0 | 22,87 | 0 |

- **Klasik 7 bileşimleri:** 3/2/2 %45,95 · 2/3/2 %44,09 · 2/2/3 %9,96.
- **Eski deste aynı bankada:** 45,85 / 21,00 / 33,15. Yeni seçimin çözdüğü sorun buydu.
- **Oturum içi yinelenen soru:** Klasik, endless, mixed ve abandoned senaryolarında 0.
  - endless-long'da 1.000 turluk oyunlar havuzu aştığı için tekrar zorunlu. Tasarım gereği, en az 30 tur arayla.
  - Bu senaryoda 100.000 turda 1.665 kapsam yenilemesi oldu.
- **Komşuluk ve sınırlar:** art arda aynı kategori, aynı konu, aynı dar konu ya da ilişkili dar konu **%0**. Eski destede bu değerler 0 / 2,17 / 0,03 / 0,12 idi.
  - Spor, tarih, coğrafya ve dar konu sınırı aşımı: tüm uzunluklarda %0.
  - Aynı kapsamın art arda en uzun dizisi: 7 soruda 3, 15 soruda 6. Eski destede 7.
- **Gevşetme:** hiçbir senaryoda, yeni `kind` kısıtı dahil, hiç kısıt gevşetilmedi.

### 7.2 Son 100 turda tekrar: kapsam başına

| Senaryo | Türkiye | Uluslararası | Gündelik |
|---|---|---|---|
| classic-7 | %12,3 | **%39,7** | %18,2 |
| classic-15 | %11,4 | **%38,7** | %18,7 |
| endless | %12,6 | **%40,5** | %20,2 |
| mixed | %12,1 | **%39,7** | %19,3 |

**Uluslararası.** Yapısal bir sonuç:

- Uluslararası kapsam her 100 turda yaklaşık 35 soru istiyor.
- 30 turluk yasak, yaklaşık 10,5 uluslararası soruyu her an kilitli tutuyor.
- 45 soruluk havuzla 100 turda tekrar kaçınılmaz.

Sahip bunu geçici olarak kabul etti (§0.5).

**Gündelik.** Tekrar %16,5'ten %18,2'ye çıktı. Çağrışım soruları artık daha sık geliyor: 50 soru turların %25'ini paylaşıyor.

### 7.3 Görülme sıklığı: aç kalma ve aşırı gösterim

Değerler, kapsam ya da tür ortalamasına göre en az ve en çok gösterilen sorudur; parantez içi değişim katsayısıdır (CV).

| Senaryo | Türkiye | Uluslararası | Gündelik (tümü) | Çağrışım | Diğer gündelik | Hiç gösterilmeyen |
|---|---|---|---|---|---|---|
| classic-5 | 0,55–2,03 (0,33) | 0,69–1,49 (0,22) | 0,32–1,37 (0,39) | 0,78–1,10 | 0,81–1,38 | 0 |
| classic-7 | 0,60–1,66 (0,25) | 0,81–1,37 (0,15) | 0,42–1,27 (0,28) | 0,75–1,09 | 0,72–1,21 | 0 |
| classic-10 | 0,58–1,65 (0,24) | 0,69–1,30 (0,12) | 0,49–1,31 (0,27) | 0,89–1,12 | 0,83–1,24 | 0 |
| classic-15 | 0,75–1,39 (0,14) | 0,86–1,19 (0,07) | 0,51–1,25 (0,27) | 0,90–1,07 | 0,89–1,11 | 0 |
| endless | 0,65–1,23 (0,15) | 0,78–1,15 (0,07) | 0,52–1,28 (0,27) | 0,93–1,10 | 0,89–1,12 | 0 |
| mixed | 0,65–1,44 (0,17) | 0,78–1,18 (0,08) | 0,49–1,24 (0,28) | 0,93–1,06 | 0,86–1,11 | 0 |
| abandoned | 0,66–1,57 (0,20) | 0,81–1,24 (0,11) | 0,47–1,26 (0,28) | 0,88–1,07 | 0,83–1,14 | 0 |

- **Hiçbir uygun soru aç kalmadı:** her senaryoda 226 sorunun hepsi gösterildi. Rotasyon dışı soru hiç gösterilmedi.
- **Gündelik kapsamın tümünde dağılım geniş görünüyor.** Bu bilinçli: çağrışım soruları her biri binde yaklaşık 5,0, diğer 20 gündelik soru binde yaklaşık 2,5. Kendi türleri içinde dağılım dar (0,72–1,21).
- **En sık gösterilenler (Klasik 7, binde)** erişimi ve yaratıcılığı yüksek uluslararası sorular:

  | Soru | Binde |
  |---|---|
  | Harry Potter karakteri | 10,6 |
  | Yabancı pop şarkıcısı | 10,5 |
  | Marvel karakteri | 10,3 |
  | Avrupa futbol kulübü | 10,1 |
  | Kış sporu | 9,6 |

  Uluslararası ortalama binde 7,8. En sık soru bunun 1,37 katı.
- **En az gösterilenler (binde):**

  | Soru | Binde |
  |---|---|
  | Saat markası | 1,79 |
  | Bursa ilçesi | 1,90 |
  | Kanyon ya da mağara | 1,90 |
  | Milli park | 1,96 |
  | Bilgisayar markası | 2,11 |
  | Kara sınırı olan il | 2,13 |

  Nedenleri:
  - Markalar artık "diğer gündelik" alt payını paylaşıyor (§0.3).
  - Coğrafya soruları "7 soruda 1 coğrafya" sınırı ve 11 il sorusunun tek havuz ailesi olması yüzünden seyrek. Coğrafya uygun soruların %12,4'ü, turların %8,4'ü.
- **Kısa oyunlarda dağılım daha geniş.** Açılış ve kapanış oyunun %40'ı, tempo ağırlıkları erişimi yüksek az sayıda soruya yığılıyor. 5 soruda Türkiye kapsamının en sık sorusu ortalamanın 2,0 katı; 15 soruda 1,39 katı.

### 7.4 Açılış ve kapanış (tempo)

| Senaryo | Açılış erişim 3 (%) | Açılış uzman (%) | Açılış kapsamı T / D / G | Kapanış erişim 3 (%) | Kapanış yaratıcılık 3 (%) |
|---|---|---|---|---|---|
| classic-5 | 74,7 | 0,01 | 35,0 / 34,4 / 30,7 | 69,8 | 60,2 |
| classic-7 | 75,1 | 0,03 | 35,4 / 34,5 / 30,1 | 73,0 | 63,3 |
| classic-10 | 75,9 | 0,02 | 35,3 / 35,2 / 29,5 | 73,6 | 64,2 |
| classic-15 | 77,7 | 0,01 | 34,7 / 34,9 / 30,4 | 75,0 | 63,5 |
| endless | 77,2 | 0,01 | 34,9 / 35,3 / 29,8 | – | – |
| mixed | 76,8 | 0,02 | 35,4 / 35,5 / 29,1 | 75,3 | 64,5 |
| abandoned | 76,4 | 0,03 | 34,9 / 34,1 / 31,0 | 73,9 | 62,8 |

Önceki sürümle aynı düzeyde (kapanış erişim 3: %72,8 → %73,0). Eski deste açılışta erişim 3 için %44,5, uzman sorusu için %7,4 veriyordu.

### 7.5 Konu dağılımı (Klasik 7, turların yüzdesi)

| Konu | Pay | Konu | Pay |
|---|---|---|---|
| sinema | 13,8 | marka | 3,5 |
| spor | 10,1 | oyun | 3,4 |
| müzik | 8,9 | edebiyat | 3,2 |
| mutfak | 8,6 | tarih | 3,2 |
| coğrafya | 8,4 | dijital | 2,6 |
| ev | 7,5 | kültür | 2,4 |
| sosyal | 6,5 | diğer 7 konu | 6,9 toplam |
| mekân | 6,2 | | |
| nesne | 4,9 | | |

Çağrışım konuları (ev, sosyal, mekân, nesne) birlikte %25,0. Önce %21,9 idi.

### 7.6 Seçim süresi (Node, masaüstü)

| İşlem | Süre |
|---|---|
| Motor kurulumu | 0,26 ms |
| Klasik planı, 5 soru | 0,35 ms |
| Klasik planı, 7 soru | 0,52 ms |
| Klasik planı, 10 soru | 0,91 ms |
| Klasik planı, 15 soru | 1,80 ms |
| Sonsuz, tur başına | 0,18 ms |

Tarayıcı ve mobil ölçümleri §9'da.

## 8. On gerçek örnek oyun (Klasik, 7 soru)

- Yeni bir oyuncunun ilk on oyunu (tohum `examples`, hafıza oyunlar arasında taşınıyor), son simülasyon çıktısından olduğu gibi alındı.
- E·U·Y: erişim · uzmanlık · yaratıcılık. Kapsamın yanında gündelik tür var: çağrışım, bilgi ya da marka.
- Sonuçlar:
  - hiçbir oyunda kısıt gevşetilmedi;
  - **her oyunda en az bir çağrışım sorusu var** (1–3 arası);
  - 70 turda 70 farklı soru.
- Açılış kapsamları: 4 Türkiye, 2 Gündelik, 4 Dünya. Kapanışların 6'sı hem erişim hem yaratıcılık 3; kalan 4'ü ya erişim ya yaratıcılık 3.

**Oyun 1** — 2 Türkiye / 2 Dünya / 3 Gündelik (3 çağrışım)

| # | Rol | Kapsam | Konu / dar konu | E·U·Y | Soru |
|---|---|---|---|---|---|
| 1 | açılış | Türkiye | tarih / cumhuriyet-siyaset | 2·1·1 | 1923–2018 arasında görev yapmış bir başbakan söyle. |
| 2 | orta | Gündelik (çağrışım) | nesne / ozellik | 3·0·2 | Kesici ya da sivri uçlu bir şey söyle. |
| 3 | orta | Gündelik (çağrışım) | mekan / alisveris | 3·0·3 | Bir AVM’de bulunabilecek bir şey söyle. |
| 4 | orta | Dünya | mutfak / peynir | 1·1·2 | Yabancı bir peynir çeşidi söyle. |
| 5 | orta | Türkiye | spor / futbol | 3·0·2 | Süper Lig’de (1959’dan bu yana) en az bir sezon oynamış bir futbol kulübü söyle. |
| 6 | orta | Gündelik (çağrışım) | sosyal / oyun-gecesi | 2·0·2 | Arkadaşlarla oynanabilecek bir masa, kart ya da parti oyunu söyle. |
| 7 | kapanış | Dünya | sinema / super-kahraman | 3·0·3 | Bir Marvel karakteri söyle (çizgi roman ya da film). |

**Oyun 2** — 3 Türkiye / 2 Dünya / 2 Gündelik (2 çağrışım)

| # | Rol | Kapsam | Konu / dar konu | E·U·Y | Soru |
|---|---|---|---|---|---|
| 1 | açılış | Türkiye | kultur / bayram | 3·0·1 | Türkiye’de bir resmi tatil ya da bayram söyle. |
| 2 | orta | Dünya | spor / basketbol | 2·1·3 | NBA’de oynamış bir basketbolcu söyle. |
| 3 | orta | Dünya | oyun / pokemon | 2·1·3 | Bir Pokémon söyle. |
| 4 | orta | Gündelik (çağrışım) | ev / mutfak-ev | 3·0·3 | Buzdolabında saklanan bir şey söyle. |
| 5 | orta | Gündelik (çağrışım) | mekan / araba | 3·0·3 | Arabanın torpidosunda bulunabilecek bir şey söyle. |
| 6 | orta | Türkiye | spor / futbol | 2·1·3 | Bir Türk futbol teknik direktörü söyle. |
| 7 | kapanış | Türkiye | sinema / komedi | 3·0·2 | Bir Türk komedyen ya da stand-up sanatçısı söyle. |

**Oyun 3** — 2 Türkiye / 3 Dünya / 2 Gündelik (1 çağrışım)

| # | Rol | Kapsam | Konu / dar konu | E·U·Y | Soru |
|---|---|---|---|---|---|
| 1 | açılış | Gündelik (çağrışım) | ev / camasir | 3·0·3 | Çamaşır makinesinde yıkanabilecek bir şey söyle. |
| 2 | orta | Dünya | dijital / yayinci | 1·1·2 | Bir Twitch ya da Kick yayıncısı söyle. |
| 3 | orta | Gündelik (marka) | marka / moda | 3·0·2 | Bir spor giyim ya da spor ayakkabı markası söyle. |
| 4 | orta | Dünya | oyun / video-oyunu | 2·0·3 | Bir video oyunu serisi söyle. |
| 5 | orta | Türkiye | edebiyat / roman | 2·1·2 | Bir Türk romancı söyle. |
| 6 | orta | Türkiye | gezi / tatil | 3·0·3 | Türkiye’de ünlü bir tatil beldesi veya sahil kasabası söyle. |
| 7 | kapanış | Dünya | sinema / yabanci-dizi | 2·0·3 | Bir Netflix orijinal dizisi söyle. |

**Oyun 4** — 3 Türkiye / 2 Dünya / 2 Gündelik (1 çağrışım)

| # | Rol | Kapsam | Konu / dar konu | E·U·Y | Soru |
|---|---|---|---|---|---|
| 1 | açılış | Türkiye | sinema / tr-dizi | 3·0·3 | Bir Türk dizisi söyle. |
| 2 | orta | Gündelik (çağrışım) | ev / balkon | 3·0·3 | Balkonda bulunabilecek bir şey söyle. |
| 3 | orta | Dünya | sinema / yabanci-dizi | 2·0·1 | Friends dizisinden bir karakter söyle. |
| 4 | orta | Gündelik (marka) | marka / fast-food | 3·0·2 | Bir fast food zinciri söyle. |
| 5 | orta | Türkiye | cografya / park | 1·1·1 | Türkiye’de bir milli park söyle. |
| 6 | orta | Dünya | kultur / mitoloji | 2·1·2 | Bir Yunan mitolojisi tanrısı ya da tanrıçası söyle. |
| 7 | kapanış | Türkiye | mutfak / corba | 3·0·2 | Bir çorba çeşidi söyle. |

**Oyun 5** — 2 Türkiye / 3 Dünya / 2 Gündelik (1 çağrışım)

| # | Rol | Kapsam | Konu / dar konu | E·U·Y | Soru |
|---|---|---|---|---|---|
| 1 | açılış | Türkiye | muzik / tr-rock | 2·0·2 | Bir Türk rock grubu ya da rock müzisyeni söyle. |
| 2 | orta | Dünya | sinema / bilimkurgu | 2·1·2 | Star Wars evreninden bir karakter söyle. |
| 3 | orta | Gündelik (marka) | dijital / uygulama | 3·0·2 | Bir sosyal medya platformu söyle. |
| 4 | orta | Dünya | spor / f1 | 1·1·1 | Bir Formula 1 dünya şampiyonu pilot söyle. |
| 5 | orta | Türkiye | cografya / iller | 2·1·1 | Plaka kodu 01 ile 20 arasında olan bir il söyle. |
| 6 | orta | Dünya | muzik / yabanci-pop | 3·0·3 | Yabancı bir pop şarkıcısı söyle. |
| 7 | kapanış | Gündelik (çağrışım) | nesne / sekil | 3·0·3 | Yuvarlak bir şey söyle. |

**Oyun 6** — 2 Türkiye / 3 Dünya / 2 Gündelik (1 çağrışım)

| # | Rol | Kapsam | Konu / dar konu | E·U·Y | Soru |
|---|---|---|---|---|---|
| 1 | açılış | Gündelik (marka) | dijital / uygulama | 3·0·1 | Bir mesajlaşma uygulaması söyle. |
| 2 | orta | Türkiye | edebiyat / roman | 2·1·2 | Türk edebiyatından bir roman adı söyle. |
| 3 | orta | Dünya | miras / dunya-harikalari | 3·0·1 | Dünyanın Yedi Harikası’ndan birini söyle (antik ya da yeni yedi harika). |
| 4 | orta | Türkiye | gundelik / otomotiv | 2·1·2 | Türkiye’de üretilmiş bir otomobil modeli söyle (bugün ya da geçmişte). |
| 5 | orta | Dünya | sinema / yabanci-sinema | 2·1·1 | Christopher Nolan’ın yönettiği bir uzun metrajlı film söyle. |
| 6 | orta | Gündelik (çağrışım) | mekan / is-yeri | 3·0·3 | Bir ofiste bulunabilecek bir şey söyle. |
| 7 | kapanış | Dünya | sinema / hollywood | 2·1·3 | Oyunculuk dalında Oscar kazanmış bir oyuncu söyle. |

**Oyun 7** — 2 Türkiye / 3 Dünya / 2 Gündelik (2 çağrışım)

| # | Rol | Kapsam | Konu / dar konu | E·U·Y | Soru |
|---|---|---|---|---|---|
| 1 | açılış | Dünya | sinema / fantastik | 3·0·3 | Harry Potter dünyasından bir karakter söyle. |
| 2 | orta | Dünya | spor / tenis | 2·1·2 | Grand Slam turnuvasında tekler şampiyonu olmuş bir tenisçi söyle. |
| 3 | orta | Türkiye | edebiyat / edebiyat-tarihi | 1·2·1 | Türk edebiyatında bir akım, topluluk ya da dönem söyle. |
| 4 | orta | Dünya | muzik / elektronik | 1·1·2 | Bir DJ söyle. |
| 5 | orta | Gündelik (çağrışım) | ev / gunluk-esya | 3·0·3 | Evden çıkarken yanına aldığın bir şey söyle. |
| 6 | orta | Türkiye | sinema / tr-sinema | 3·0·3 | Bir Türk filmi söyle. |
| 7 | kapanış | Gündelik (çağrışım) | mekan / saglik | 3·0·3 | Bir hastanede görebileceğin bir şey söyle. |

**Oyun 8** — 3 Türkiye / 2 Dünya / 2 Gündelik (2 çağrışım)

| # | Rol | Kapsam | Konu / dar konu | E·U·Y | Soru |
|---|---|---|---|---|---|
| 1 | açılış | Dünya | spor / basketbol | 2·1·1 | Bir NBA takımı söyle. |
| 2 | orta | Gündelik (çağrışım) | mekan / okul | 3·0·3 | Bir sınıfta bulunabilecek bir şey söyle. |
| 3 | orta | Gündelik (çağrışım) | ev / giyim | 3·0·3 | Gardıropta (elbise dolabında) bulunabilecek bir şey söyle. |
| 4 | orta | Türkiye | edebiyat / yazar-eserleri | 1·2·1 | Yaşar Kemal’in bir eserini söyle. |
| 5 | orta | Türkiye | muzik / eurovision | 2·1·1 | Eurovision’da Türkiye’yi temsil etmiş bir sanatçı ya da grup söyle. |
| 6 | orta | Türkiye | edebiyat / divan | 1·2·1 | Bir divan şairi söyle. |
| 7 | kapanış | Dünya | spor / futbol | 3·0·3 | Premier Lig, La Liga, Serie A, Bundesliga ya da Ligue 1’de mücadele etmiş bir futbol kulübü söyle. |

**Oyun 9** — 3 Türkiye / 2 Dünya / 2 Gündelik (2 çağrışım)

| # | Rol | Kapsam | Konu / dar konu | E·U·Y | Soru |
|---|---|---|---|---|---|
| 1 | açılış | Dünya | spor / kis-sporu | 3·0·2 | Bir kış sporu söyle (karda ya da buzda yapılan). |
| 2 | orta | Dünya | mutfak / italyan | 3·0·2 | Bir makarna çeşidi söyle. |
| 3 | orta | Türkiye | cografya / iller | 2·1·2 | Büyükşehir belediyesi olan 30 ilden birini söyle. |
| 4 | orta | Gündelik (çağrışım) | ev / oda-esya | 3·0·3 | Yatak odasında bulunabilecek bir eşya söyle. |
| 5 | orta | Türkiye | tarih / tarih-kadin | 2·1·2 | Türk tarihinde iz bırakmış bir kadın söyle. |
| 6 | orta | Gündelik (çağrışım) | mekan / yolculuk | 3·0·3 | Bir havalimanında görebileceğin bir şey söyle. |
| 7 | kapanış | Türkiye | doga / hayvan | 3·0·3 | Türkiye’de doğada yaşayan yabani bir hayvan söyle. |

**Oyun 10** — 3 Türkiye / 2 Dünya / 2 Gündelik (2 çağrışım)

| # | Rol | Kapsam | Konu / dar konu | E·U·Y | Soru |
|---|---|---|---|---|---|
| 1 | açılış | Dünya | cografya / ulkeler | 2·1·2 | Bir Afrika ülkesi söyle. |
| 2 | orta | Gündelik (çağrışım) | sosyal / piknik | 3·0·3 | Bir piknikte bulunabilecek bir şey söyle. |
| 3 | orta | Türkiye | mutfak / hamur-isi | 3·0·2 | Bir börek çeşidi söyle. |
| 4 | orta | Dünya | spor / f1 | 2·1·2 | Formula 1’de yarışmış bir pilot söyle. |
| 5 | orta | Türkiye | edebiyat / yazar-eserleri | 1·2·1 | Orhan Pamuk’un bir romanını söyle. |
| 6 | orta | Gündelik (çağrışım) | sosyal / kutlama | 3·0·3 | Bir düğünde görebileceğin bir şey söyle. |
| 7 | kapanış | Türkiye | mutfak / tatli | 3·0·3 | Bir Türk tatlısı söyle. |

## 9. Performans sonuçları

**Yöntem.**

- Görev 6B'deki yük ölçümünün aynısı: Playwright + CDP, gzip'li statik sunucu, önbellek kapalı, her profil 3 çalıştırmanın medyanı.
- Staging bankası iki biçimde ölçüldü: eski deste (`&selection=legacy`) ve yeni seçim. İkisinde de yazı tipi önyüklemesi var.
- Sayfa içi ölçümler aynı CPU yavaşlatması altında yapıldı. Betik: `t7/load/measure7.cjs`, scratchpad'de; depoya girmez.

| Profil | Seçim | Hazır (ms) | İlk soru (tık → ekran, ms) | Toplam (ms) | Motor kurulumu (ms) | 7 soruluk plan (ms) | 15 soruluk plan (ms) | Sonsuz tur (ms) | Hafıza kaydı (ms) |
|---|---|---|---|---|---|---|---|---|---|
| Masaüstü | eski | 395 | 78 | 479 | – | – | – | – | – |
| Masaüstü | yeni | 370 | 79 | 449 | 0,2 | 0,9 | 2,2 | 0,3 | 0,02 |
| Mobil orta (4× CPU, Fast 4G) | eski | 3.196 | 303 | 3.492 | – | – | – | – | – |
| Mobil orta (4× CPU, Fast 4G) | yeni | 3.301 | 279 | 3.616 | 1,5 | 3,5 | 12,4 | 1,2 | 0,09 |
| Mobil zayıf (6× CPU, Slow 4G) | eski | 9.839 | 363 | 10.254 | – | – | – | – | – |
| Mobil zayıf (6× CPU, Slow 4G) | yeni | 9.799 | 361 | 10.168 | 2,3 | 6,1 | 15,8 | 1,8 | 0,10 |

- **Seçimin kendi maliyeti küçük.**
  - Motor kurulumu en kötü 2,3 ms.
  - Bir oyunu planlamak, 6× yavaş CPU'da en kötü 16 ms (15 soru).
  - Hafızaya bir kayıt (localStorage'a yazım dahil) 0,1 ms.
  - Hiçbir aşama cevapları işlemiyor. Motor yalnız soru kimliklerini ve metaveriyi tutuyor.
- **Eski ve yeni seçim arasındaki fark gürültü düzeyinde.** Hazır olmada −40 ile +105 ms arası. Görev 6B'deki staging referansıyla (orta mobil hazır 3,16 s, zayıf 9,38 s) aynı düzeyde.
- **Ek indirme:** `selection.json` 47 KB ham, **4,2 KB gzip**. Diğer bank dosyalarıyla paralel tek istek.
- **Yazı tipi önyüklemesi** üretimde ilk soruya kadar geçen süreyi kısalttı (§0.6).
- **Bellek:** yığın yaklaşık 27 MB, eskiyle aynı.
- **Çevrimdışı:** yeni seçim ağ kullanmıyor; dış istek 0. Yükleme bittikten sonra bağlantı kesildiğinde oyunlar hatasız tamamlanıyor.
- **Bağımlılık:** yeni paket yok.

## 10. Regresyon ve tarayıcı test sonuçları

### 10.1 Komut satırı (çalışma ağacında ve e47ed73 üzerine kurulan temiz bir worktree'de)

| Kontrol | Sonuç |
|---|---|
| `npm test` | **176/176** (önceki 156 + `tests/selection.test.mjs` 20) |
| `node --test pilot/tests/*.test.mjs` | 49/49 |
| `node --test pipeline/tests/*.test.mjs` | 35/35 |
| `node --test rarity/tests/*.test.mjs` | 50/50 |
| `node tools/check-bank.mjs` (üretim) | Bank OK |
| `node tools/check-bank.mjs staging/bank` | Bank OK |
| `node tools/build-selection.mjs --check` | selection.json güncel |
| `npm run check:rarity` | experimental.json güncel |
| Klasik parmak izi (üretim bankası, 3.653 tur + 40 tohumlu oyun) | **`c43132ef1dd7116e`**, değişmedi |
| Staging soru ve cevapları | 231 soru, 30.796 cevap; `git diff staging/bank/questions` boş |
| Üretim `data/` | `git diff data/` boş |
| Eşleştirici, oyun motoru, eski deste, puanlama, nadirlik kodu | `git diff` boş |
| Simülasyonun belirlenimciliği | Temiz worktree'de yeniden üretilen `selection-sim.json`, süre alanları dışında **birebir aynı** |

**Temiz checkout.** e47ed73'e ayrı bir worktree açıldı ve bu görevin değiştirdiği ya da eklediği dosyalar üzerine kopyalandı. Testler, iki banka denetimi, `build-selection --check` ve simülasyon orada ayrıca çalıştırıldı. Hepsi geçti. Worktree sonra silindi.

**Yeni testler** (`tests/selection.test.mjs`, 20 test):

- Bileşim:
  - 7 sorunun tam olasılıkları;
  - her uzunlukta beklenen sayılar;
  - 4 ve üzeri her uzunlukta üç kapsam.
- **Gündelik bölünme:**
  - %25 / %5 ve en az bir çağrışım kuralı;
  - çağrışım türünün tam olarak 50 Görev 6B sorusu olması; yanlış etiketin reddedilmesi;
  - dört uzunlukta 1.500'er oyunda en az bir çağrışım ve uzun vadeli paylar.
- Sınırların ölçeklenmesi ve hafıza ağırlığı.
- Gerçek metaveri:
  - kaynakla güncel olması;
  - 231 satır, eksik yok;
  - banka kapsamıyla tutarlılık;
  - 5 rotasyon dışı soru, 226 uygun.
- Erişilebilirliğin cevap sayısından türetilmemiş olması.
- Klasik oturumlar: dört uzunluk × 300 oyun.
  - Benzersiz sorular, üç kapsam, bileşim.
  - Konu sınırları; konu, dar konu ve ilişkili konu komşuluğu yok.
  - Rotasyon dışı soru yok, gevşetme yok.
- Hafıza: son 30 turda tekrar yok; aynı tohum aynı plan.
- Sonsuz: 1.400 tur.
- Rotasyon ve geliştirici anahtarı.
- Bırakılan oyun.
- Küçük ve kısıtlı havuzlar ve gevşetme sırası.
- Hafıza deposu: bozuk, eski sürüm, kirli, kota, engellenmiş ve depolamasız durumlar.
- Bayrak: üretim `legacy`.
- Oyun motoru: dört uzunlukta tur sayısı, bitiş, en yüksek puan ve doğru cevabın puanlanması.
- Eski deste.
- Paylaşım metni.

### 10.2 Tarayıcı (Playwright Chromium, yerel sunucu, dış istekler engellendi)

Son çalıştırmada **sorun: 0.**

| Senaryo | Sonuç |
|---|---|
| Staging masaüstü (1100×900): menü | Seçici görünür; 5 · 7 · 10 · 15, varsayılan 7; "7 soru, karışık konular"; rozet "Seçim: dengeli" |
| 5 / 7 / 10 / 15 soruluk oyunlar | Tur sayısı doğru; son ilerleme "n / n"; en yüksek puan / 500, / 700, / 1000, / 1500; başlık "Klasik dalış · N soru" (7'de yalnız "Klasik dalış"); üç kapsam var; **her oyunda çağrışım sorusu var** (sırasıyla 1, 2, 3, 3); yinelenen ya da rotasyon dışı soru yok. 5 soruluk oyunda yanlış cevap ve süre dolması da denendi |
| Tekrar dal | 10 soruluk oyundan sonra yine 10 soru |
| Hafıza | 6 oyundan (57 tur) sonra hafıza tam olarak gösterilen sorular. Ardışık oyunlarda son 30 turda tekrar yok |
| Sayfa yenileme | Hafıza aynen korunuyor. Yeni oyun son 30 soruyu vermiyor. Uzunluk seçimi yenilemede 7'ye dönüyor (kaydedilmiyor) |
| Yarıda bırakılan oyun | 7 soruluk plan; 3 soru gösterilip çıkıldı; hafızaya tam bu 3 soru girdi, kalan 4 girmedi |
| Sonsuz | 25 tur: yinelenen soru yok, komşu konu yok; 9 T / 9 D / 7 G |
| Mobil (Pixel 7, 412 px) | Seçici sayfaya sığıyor, yatay taşma yok; 15 soruluk oyun ve sonuç ekranı taşmıyor |
| Bozuk hafıza (`{bad json`) | Açılışta "corrupt"; kayıt silindi ve yeni, geçerli hafıza yazıldı; oyun sorunsuz |
| Eski sürüm hafıza (`v: 0`) | "outdated"; aynı davranış |
| localStorage erişilemez | "unavailable"; bellekte hafıza; oyun sorunsuz |
| Kota dolu | Belleğe geçiş; oyun sorunsuz |
| `?dev&rotation=all` | Motorda 231 soru; rotasyon dışı soru (`oyun-gta`) çekilebildi; tanılama paneli görünüyor |
| **Üretim** (masaüstü ve mobil, `?dev` yok) | Seçici ve rozet yok; "7 soru, 7 farklı kategori"; 7 tur, hepsi üretim sorusu, / 700; `nadir.history` yazılmadı. Yükleme sonrası bağlantı kesildi; oyun tamamlandı; **konsol hatası 0** (yazı tipi sorunu çözüldü, §0.6) |
| Dış istek | Her senaryoda 0 |

Ekran görüntüleri scratchpad'de (`t7/shots/`): menü (masaüstü, mobil), 7 ve 15 soruluk oyun ve sonuç, tanılama paneli, üretim menüsü.

## 11. Oynanabilir demo öncesi kalan sınırlamalar

1. **Uluslararası havuz %35 pay için dar** (sahip geçici olarak kabul etti).
   - 45 uygun soru var. Uluslararası turların yaklaşık %40'ı son 100 turda görülmüş bir soru. Türkiye için bu %12, gündelik için %18.
   - Son 30 turda tekrar hiç yok.
   - Kalıcı çözüm daha çok uluslararası soru; bu görevde soru eklenmedi.
2. **Marka ve gündelik bilgi soruları seyrekleşti.** 20 soru turların %5'ini paylaşıyor; her biri binde yaklaşık 2,5, önce yaklaşık binde 4. Bu, %25 çağrışım hedefinin bilinçli sonucu; `everydayMix` ile ayarlanabilir.
3. **5 soruluk oyunlarda çağrışım payı %26,6.** En az bir çağrışım kuralının sonucu. Diğer gündelik sorular bu uzunlukta %3,4.
4. **Coğrafya soruları az görünüyor** (soru başına ortalamanın yaklaşık 0,6 katı). Bu, onaylı "7 soruda 1 coğrafya" sınırının sonucu.
5. **Erişilebilir ve yaratıcı birkaç soru daha sık geliyor.** Örneğin Harry Potter, kapsam ortalamasının 1,37 katı. Bu, onaylı tempo ağırlıklarının bedeli.
6. **Metaveri editör tahmini.** Erişim, uzmanlık, yaratıcılık ve tür değerleri oyuncu verisiyle doğrulanmadı. Gerçek oyunlarda erken bırakma ve süre dolması oranlarıyla gözden geçirilmeli.
7. **Hafıza cihaza ve tarayıcıya bağlı.** Depolama temizlenirse sıfırlanır; cihazlar arası taşınmaz. Seçilen uzunluk kaydedilmiyor: her açılışta 7.
8. **Sonsuzda çok uzun oyunlar.** Yaklaşık 128 turdan sonra kapsam yenilemesi başlar ve en az 30 tur arayla tekrar olur. Sonsuzda "kapanış" rolü yok.
9. **Üretim hâlâ eski destede.**
   - Üretim bankasının 108 sorusu Türkiye, 3'ü gündelik; uluslararası ve çağrışım sorusu yok. Dengeli seçim fiilen staging bankasının üretime alınmasını gerektirir (Görev 8).
   - `build-selection` kaynak tablo ile bankanın birebir eşleşmesini istiyor. Ayrı bir üretim metaverisi gerekirse araca bir alt küme seçeneği eklemek gerekir.
10. **Staging'in tamamen yeniden kurulması**, 6A/6A.1'den kalan, commit edilmeyen çıktılara bağlı (önceden var). `selection.json` ise yalnız banka ve kaynak tabloyla yeniden kurulabiliyor.
11. **Geliştirici rozeti** dar mobil ekranda yardım bağlantısının üstüne biniyor. Yalnız `?dev`'de görünür.

## Kararlar

**Sahibin onayladıkları (2026-12-21):** §0.5'teki liste. Ayrıca %25 çağrışım, %5 diğer gündelik ve her 7 soruluk oyunda en az bir çağrışım sorusu.

**Görev 8'e kalanlar:**

- Üretime geçiş: `SELECTION.mode` ne zaman `balanced` olacak, ve hangi banka ve metaveri kullanılacak.
- Uluslararası soru sayısının artırılması.
- `everydayMix` ve tempo ağırlıklarının oyuncu verisiyle gözden geçirilmesi.
