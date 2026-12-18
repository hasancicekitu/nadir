# Nadir — ürün odaklı kalibrasyon planı (revizyon 1)

Durum: **ilke olarak onaylandı (2026-12-18), aşağıdaki düzeltmelerle.**

> **Onay düzeltmeleri (ürün kararları, ayrıntı `pilot/product-decisions.md`):**
> 1. Başlangıç hedefi oyun turları üzerinden **%55 Türk / %45 yabancı** (önerilen %70/30’un yerine). İleride %50/50 denenebilir.
> 2. Türk futbolu, müzik, Yeşilçam, Osmanlı tarihi, edebiyat ve diğer ayırt edici kültürel konular korunur; yabancı popüler kültür, spor, oyun, internet kültürü ve gündelik yaşam belirgin biçimde genişletilir.
> 3. Mümkün olan her yerde aynı kategoriden art arda soru gelmez.
> 4. Nadir’in birincil kimliği: arkadaşlarla oynanan, eğlenceli, sosyal, **Türkçe** bir nadirlik bilgi yarışması.
> 5. 750 katılımcılı anket isteğe bağlı, ileride yapılabilecek bir araştırmadır; geliştirmenin ön koşulu değildir. Bu belgedeki anket bölümleri (§4–§7) o girişim için saklanır.
> 6. Sonraki geliştirme önceliği: Wikidata, Wikipedia ve alana uygun kaynaklarla yeniden kullanılabilir otomatik içerik hattı.
> 7. Nadirlik ilkeleri korunur: çapalı değerler, gençlerde tanınırlık, medya görünürlüğü, soruya özgü parametreler.
>
> `product-calibration-tables.md` ve `product-plan.mjs` hâlâ eski %30 hedefini gösterir; araç bilinçli olarak değiştirilmedi.
 Bu belge `calibration-plan.md` ve `field-survey-spec.md` içindeki 1. aşama tasarımını Nadir’in bir **arkadaşlarla oynanan sosyal eğlence oyunu** olduğu kararına göre yeniden ele alır. Anketin mekaniği (önce serbest hatırlama, sonra tanıma; dengeli rastgele form ataması; uydurma ad kontrolleri; FA düzeltmesi; kalite eşikleri; panel kotaları ve ağırlıklandırma) olduğu gibi geçerlidir. Değişen kısımlar: madde seti, kategori karışımı, serbest hatırlama soruları ve kısa bir ürün modülü.

Sayıların kaynağı: `node pilot/tools/product-plan.mjs` (çevrim dışı; bankayı ve `field-spec.json`’u okur). Ayrıntılı listeler `product-calibration-tables.md` dosyasında, makine okunur hali `product-calibration.json` dosyasındadır.

Bu belge hiçbir şey uygulamaz: anket yapılmadı, panel şirketiyle görüşülmedi, para harcanmadı. Üretim kodu, üretim verisi ve cevap bankası değişmedi. Nadirlik modeli uygulanmadı.

## Etiketler

| Etiket | Anlamı |
| --- | --- |
| **[K]** | Ürün kararı. Senin verdiğin karar; bu belge yalnız uygular. |
| **[V]** | Varsayım. Doğrulanmadan dayandığımız bir tahmin. |
| **[Ö]** | Öneri. Benim önerim; anketle ya da oyun testiyle doğrulanması gerekir. |

---

## 1. Ürün kimliği ve karar sorusu

- **[K]** Nadir bir sosyal eğlence oyunudur. Kapsamlı bir bilgi veritabanı değildir.
- **[K]** Her içerik kararında sorulacak soru: *Bu soru ve cevapları insanlara arkadaşlarıyla oynama, yarışma, tartışma ve bir tur daha oynama isteği verir mi?*
- **[K]** Türk kültürü önemli kalır, ama oyun yalnız Türkiye odaklı olmamalıdır.
- **[K]** Tarih orantısız büyük olmamalıdır. Açıkça ilgili ve ilginç adaylar kalır; tartışmalı adaylar çözülmez, kenara alınır.
- **[K]** Önem (tarihî, kültürel) ile tanınırlık (gençler arasında tanınma, medya görünürlüğü, uzun süreli maruziyet, internet maruziyeti) ayrı tutulur. Önem puana girmez.
- **[K]** Kalibrasyon ankette ölçülebilenle sınırlıdır. Tanınma yüzdeleri eğlenceyi, rekabeti ya da tekrar oynamayı ölçmez; bunlar oyun testiyle ölçülür (§8).

Bu kararın kalibrasyona etkisi şudur: 1. aşamanın amacı “bankadaki her alanı eşit kesinlikle ölçmek” değil, **oyuncuların en çok karşılaşacağı ve en çok konuşacağı alanlarda nadirlik ölçeğini doğru kurmaktır.**

## 2. Bugünkü banka: neredeyiz?

111 soru, 3.653 cevap. Her soru tek bir ürün kategorisine eşlendi (eşleme `product-plan.mjs` içinde; sınırdaki birkaç soru tartışmaya açıktır).

| Kategori | Soru | Soru payı | Cevap | Önerilen tur payı [Ö] |
| --- | --- | --- | --- | --- |
| Futbol ve diğer sporlar | 10 | %9 | 328 | %16 |
| Türk ve yabancı müzik | 11 | %10 | 395 | %15 |
| Türk ve yabancı sinema, dizi, TV | 7 | %6 | 295 | %15 |
| İnternet kültürü, sosyal medya, oyun | **0** | **%0** | 0 | %14 |
| Markalar ve gündelik ürünler | 7 | %6 | 280 | %10 |
| Yemek ve gündelik kültür | 16 | %14 | 511 | %10 |
| Türk kültürü ve nostalji | **49** | **%44** | 1.515 | %12 |
| Tarih ve tarihî kişiler | 11 | %10 | 329 | %8 |

Bulgular:

1. **Türk kültürü bankanın %44’ü.** Bu 49 sorunun 33’ü il, ilçe, dağ, göl, nehir gibi coğrafya ve doğa listeleridir. Bunlar okul bilgisi gibi hissettirir ve sosyal oyun sorusu olarak en zayıf aday grubudur **[V]**.
2. **İnternet kültürü, sosyal medya ve oyun: 0 soru.** Hedef kitlenin en güçlü ortak alanı bankada hiç yok.
3. **Yabancı içerik: 0 soru.** Elle incelendi: yabancı kişi, eser, takım ya da marka soran tek soru yok. Türkiye’ye özgü olmayan genel sorular yalnız 3 tane (çiçek, baklagil, çorba) ve bunlar yabancı kültür sorusu değildir.
4. Tarih tek başına %10. Bu orantısız değil, ama tarih Türk kültürü bloğundaki eski kişi ve yer sorularıyla birlikte okununca ağırlık daha da artar.

### 2.1 Önerilen oyun karışımı [Ö]

- Pay, **bankadaki soru sayısına değil, oyunda sunulan turlara** uygulanır. Banka büyüklüğü bir ihtiyaç göstergesidir; oyuncunun gördüğü karışımı belirleyen şey tur seçimidir.
  - Bu, coğrafya listelerini silmeden geri plana almayı mümkün kılar. Öneri: coğrafya ve doğa listeleri turların en çok ~%4’ünü oluştursun (Türk kültürü payının içinde).
- **Türkiye / yabancı dengesi: turların %55’i Türk, %45’i yabancı ya da küresel içerik [K, 2026-12-18].** (İlk önerim %70/30’du.) İleride %50/50 denenebilir; doğru oran oyun testiyle doğrulanır (§8.3).
  - Kaba hesap **[V]**: Türk kültürü (%12) ve tarih (%8) çoğunlukla Türk kalırsa, %45 hedefi için diğer kategorilerdeki (%80) turların ortalama ~%56’sının yabancı olması gerekir. Kategori payları bu karar ışığında yeniden ele alınacak; bugün değiştirilmedi.
  - **Sıralama kuralı [K]:** mümkün olan her yerde aynı kategoriden art arda soru gelmez.
- Tablodaki yüzdeler bir başlangıç noktasıdır. Gerekçeleri:
  - spor, müzik ve ekran en geniş ortak alanlardır ve en çok tartışma çıkaran alanlardır **[V]**;
  - internet ve oyun hedef kitlenin günlük maruziyetidir; bugün sıfırdan kurulması gerekir;
  - yemek ve markalar herkesin oynayabildiği “güvenli” turlardır;
  - tarih küçük ama kalıcı bir baharattır.
- Bu karışımı gerçekleştirmek için bankaya içerik eklemek gerekir. Bu plan hiçbir cevap eklemez; ekleme ayrı bir içerik turunda, aday incelemesi ve onayla yapılır.

## 3. Hangi kategoriler 1. aşamada, hangileri 2. aşamada? [Ö]

Ölçüt: (a) oyuncunun en sık göreceği alan mı, (b) nadirlik ölçeğinin en belirsiz olduğu alan mı (yaş farkı, medya döngüsü, yeni içerik), (c) ad tanıma yöntemi bu alana uygun mu?

| Aşama | Kategori | Neden |
| --- | --- | --- |
| **1. aşama** | Futbol ve sporlar (Türk + yabancı) | En büyük oyun payı; kuşaklar arası fark büyük. |
| | Müzik (Türk pop/rap + yabancı) | Gençlerin tanıması en hızlı değişen alan. |
| | Sinema, dizi, TV (Türk + yabancı) | Dizi döngüsü hızlı; uluslararası içerik hiç ölçülmedi. |
| | İnternet, sosyal medya, oyun | Bankada sıfır; ölçek tamamen bilinmiyor. |
| | Markalar | Küçük blok; gündelik maruziyet için çapa. |
| | Yemek (küçük) | Ölçeği yemek gibi “herkesin bildiği” alanlara bağlayan çapa. |
| | Türk kültürü: Yeşilçam ve unutulmaz karakterler | Nostalji ve kuşak farkı; sosyal oyunda güçlü. |
| | Tarih (küçük) | Yalnız açıkça ilgili adlar; ölçeğin uzak ucunu bağlar. |
| **2. aşama** | Coğrafya ve doğa listeleri | Kapalı listeler; ad tanıma değil hatırlama ölçülmeli. Oyun payı küçük. |
| | Yemek ve mutfak (geniş) | Tanıma neredeyse %100; serbest hatırlama çalışması daha uygun. |
| | Edebiyat, Eurovision, diğer kültür | Daha küçük oyun payı. |
| | Tarih (genişletilmiş) ve kenara alınan adaylar | §5’teki ertelemeler burada, ayrı inceleme kuralıyla. |
| | Diğer sporlar (derin), yabancı markalar (geniş) | 1. aşamada yalnız birkaç örnek. |

**[Ö]** 2. aşamanın bir kısmı ayrı bir ankete gerek duymayabilir. Soft launch’ta oyuncu cevaplarından elde edilen frekans, kapalı listelerde (il, yemek) tanıma anketinden daha iyi bir ölçüdür. Karar soft launch verisi gelince verilir.

## 4. 239 ad ve mevcut dağıtım hâlâ uygun mu?

**Kısa cevap:** Dağıtım tasarımı uygun, madde seti değil. Öneri: **181 ad**, aynı 5×2 blok tasarımıyla **[Ö]**.

### 4.1 Neden 239 değil

- 239 adın 46’sı (%19) tarih, 37’si Yeşilçam. Yabancı içerik 0, internet 17.
- Bu set eski karma bankayı ölçmek için kuruldu; ürün kararıyla belirlenen karışımı yansıtmıyor.
- Ürün modülü (§6.2) eklenince 239 adlık form ~17,5 dakikaya çıkar. Bu, “uzun ya da akademik olmasın” isteğine aykırıdır.

### 4.2 Ne korunuyor [Ö, mekanik önceki onaydan]

| Unsur | Durum |
| --- | --- |
| Serbest hatırlama tanımadan önce | Korunuyor. Tüm hatırlama soruları ilk tanıma ekranından önce gelir. |
| 5 alt blok, form başına 2, 10 form (tüm ikililer) | Korunuyor. Döner adların gösterim payı %40, çapalar %100. |
| Yaş × cinsiyet hücresi içinde dengeli rastgele form ataması | Korunuyor. |
| Uydurma adlar ve FA düzeltmesi | Korunuyor. Her blokta en az 1–2 uydurma; formda 6–9 uydurma. |
| Dikkat kontrolleri | 2 madde. |
| Kalite eşikleri, panel kotaları, ağırlıklandırma | `field-survey-spec.md` §6–7 aynen. |
| Doğrulama soruları | Form başına en çok 5 (önce 8’e kadar çıkabiliyordu). |

### 4.3 Yeni form ölçüleri

| Ölçü | 239 adlık set | Önerilen 181 adlık set |
| --- | --- | --- |
| Form başına tanıma maddesi | 99–104 | 77–81 (2 dikkat dahil) |
| Form başına uydurma | 14 | 6–9 |
| Süre (merkez) | 16,1–16,4 dk | **14,2–14,4 dk** (ürün modülü dahil) |
| Süre (alt / üst) | 12,4 / 21,5 dk | 11,0 / 18,8 dk |
| Döner ad kesinliği (18–24, p=%50) | ±7,1 puan | ±7,1 puan |
| Çapa kesinliği | ±4,5 puan | ±4,5 puan |

Ad başına kesinlik aynı kalır, çünkü dağıtım aynıdır (her döner ad 18–24 çekirdeğinde ~240 kişiye gösterilir). Kazanç: aynı kesinlikle daha kısa form ve ürün modülüne yer.

**Bilinçli feda:** 1. aşama daha az ad ölçer. Azaltılan adlar (§5) ya 2. aşamada ya da soft launch frekansıyla ölçülür. Hiçbir adın değeri bu yüzden değişmez (§9).

**Varsayımlar:** süre modeli `field-survey-spec.md` §2’deki saniye tahminlerine dayanır **[V]**. Gerçek süre soft launch’taki pilot katılımcılarla doğrulanmalıdır.

### 4.4 Serbest hatırlama: 10 soru, kişi başına 6 [Ö]

| Kod | Soru |
| --- | --- |
| R1 | Türk milli takımında oynamış bir futbolcu söyle. |
| R2 | Yabancı bir futbolcu söyle. |
| R3 | Bir Türk pop şarkıcısı söyle. |
| R4 | Yabancı bir şarkıcı ya da grup söyle. |
| R5 | Türk dizi ya da filmlerinden bir karakter söyle. |
| R6 | Yabancı bir dizi söyle. |
| R7 | Bir Türk YouTuber’ı, yayıncı ya da sosyal medya fenomeni söyle. |
| R8 | Bir video oyunu söyle. |
| R9 | Bir sokak lezzeti söyle. |
| R10 | Padişah olmayan ünlü bir Osmanlı söyle. |

- Döngüsel tasarım: rotasyon r’deki katılımcı r … r+5 (mod 10) sorularını alır. Her soruyu katılımcıların %60’ı yanıtlar ve soru sırası rotasyonla dengelenir.
- Her soruyu çekirdekten ~360 kişi yanıtlar. %10’luk bir cevap payı için aralık %7,0–14,1 olur (herkes yanıtlasaydı %7,6–13,1). Bu küçük kesinlik kaybı ~1 dakika tasarruf sağlar.
- Serbest hatırlama soruları “cevap ver” tonundadır. Oyunun kendisine en yakın ölçüdür; F (frekans) için birincil kanıt budur.

## 5. Mevcut 239 ad: tut, azalt, ertele, değiştir

| Alan | Toplam | Tut | Azalt | Ertele |
| --- | --- | --- | --- | --- |
| Türk futbolu | 37 | 18 | 19 | 0 |
| Güncel sinema/dizi | 37 | 12 | 25 | 0 |
| Müzik | 40 | 20 | 20 | 0 |
| Tarih | 46 | 12 | 21 | 13 |
| Yeşilçam | 37 | 9 | 28 | 0 |
| İnternet | 17 | 10 | 7 | 0 |
| Gündelik/markalar | 25 | 12 | 13 | 0 |
| **Toplam** | **239** | **93** | **133** | **13** |

- **Tut (93):** 1. aşamada kalır. Ölçütlerim [Ö]:
  - çapalar;
  - her alanda bütün kademelerden (Yüzey’den Hadal’a) en az bir ad;
  - gençlerin büyük olasılıkla tanıdığı ya da tartışacağı adlar;
  - kuyruğu ölçmek için birkaç derin ad;
  - blok başına 1–2 uydurma.
  Seçim elle yapıldı ve gözden geçirilmelidir. Ad listeleri `product-calibration-tables.md` §2’dedir.
- **Azalt (133):** 1. aşamadan çıkar, silinmez. Bankada olanların değeri aynı kalır. 2. aşamada ya da soft launch frekansıyla ölçülür. Çoğunlukla aynı kademe ve dönemde birbirinin yerine geçen adlardır: 2000’lerin savunmacıları, aynı kuşaktan dizi oyuncuları, Yeşilçam’ın ikinci halkası.
- **Ertele (13, yalnız tarih):** Tartışmalı ya da oyuncu açısından düşük ilgi görecek tarih adayları **kenara alınır, karar verilmez**:
  - Hekim İsmail Paşa, Mazhar Müfit Kansu, Ebubekir Efendi, Mehmet Hayri Tarhan, Yenaki Mavrokordato, Kostaki Musurus Paşa, Muhyî-i Gülşenî, Koca Mehmed Nizâmüddin Paşa, Tevfik Rüştü Aras, Şivekar Sultan, Tepedelenli Ali Paşa, Said Nursî, Sabatay Sevi.
- **Değiştir:** Azaltılan bütçe yeni bloklara gider:
  - yabancı futbolcu ve sporcular;
  - yabancı müzik;
  - yabancı oyuncu, dizi ve filmler;
  - yabancı içerik üreticileri;
  - video oyunları;
  - bankadan diğer sporlar, Türk dizileri, dizi karakterleri, sokak lezzetleri ve tatlılar.

**Önceki açık soru (Osmanlı sonrası devletlerin ulusal figürleri):** Bu kural artık bir içerik kararı olarak sorulmuyor. O adaylar 1. aşamada yer almıyor; tartışmalı tarih adaylarıyla birlikte kenarda bekliyor **[K uygulaması]**. Bankaya ilişkin bir karar verilmedi. Tarih 2. aşamada ele alınırsa bu kural ayrıca onaya sunulur.

## 6. Anket sosyal eğlence kitlesini nasıl daha iyi yansıtır

### 6.1 Blok yapısı (181 ad) [Ö]

| Blok | Ad | Pay | Çapa | Yabancı |
| --- | --- | --- | --- | --- |
| Futbol ve diğer sporlar | 36 | %20 | Arda Turan | 12 |
| Türk ve yabancı müzik | 32 | %18 | Tarkan | 12 |
| Türk ve yabancı sinema, dizi, TV | 32 | %18 | Kıvanç Tatlıtuğ | 14 |
| İnternet, sosyal medya, oyun | 28 | %15 | — | 18 |
| Markalar | 18 | %10 | Ülker | 2 |
| Yemek | 10 | %6 | bankadan bir Yüzey cevabı | 0 |
| Türk kültürü: Yeşilçam ve karakterler | 13 | %7 | Kemal Sunal | 0 |
| Tarih (küçük) | 12 | %7 | Mustafa Kemal | 0 |

- Toplam yabancı/küresel ad: **58 (%32)**.
- İnternet bloğunda çapa yok, çünkü 100% gösterilecek kadar güvenli bir ad bilinmiyor **[V]**. Soft launch serbest hatırlamasının ilk 50 yanıtından biri çapa yapılabilir.
- **Soft launch hasat kuralı [Ö]:** İnternet bloğuna, ilk 50 tamamlanmış yanıtta en az 2 kişinin serbest hatırlamada söylediği adlardan **en çok 4** ad eklenir. Bu adlar aynı inceleme kurallarından geçer. Eklenen adlar raporda ayrı işaretlenir, çünkü onları tanıma sorusunda soranlar hatırlama verisini gören katılımcılar değildir.

### 6.2 Kısa ürün modülü (~75 saniye) [Ö]

Tanıma bloklarından **sonra** gelir, böylece ölçümü etkilemez.

1. **Kategori tercihi:** “Arkadaşlarınla oynarken en çok hangi 3 kategoriyi seçerdin? Hangisini hiç seçmezdin?” Sekiz kategori; sıra rastgele.
2. **İlgi profili:** altı alan (futbol, müzik, dizi/film, video oyunları, internet/sosyal medya, tarih) için “Son bir ayda … ne sıklıkla?” (hiç / ara sıra / sık). Davranış sorusu, “ilgilenir misin” sorusundan daha az şişer **[V]**.
3. **Örnek soru puanı:** Her kişiye iki örnek soru gösterilir, rotasyonla 8 kategoriden seçilir. Soru: “Bu soruyu arkadaşlarınla oynamak ister miydin?” (1–5).
4. **Sosyal oyun alışkanlığı:** “Son 3 ayda arkadaşlarınla bilgi yarışması, parti oyunu ya da çevrim içi oyun oynadın mı?” Bu bir kota değildir; yalnız analiz segmentidir. Görülme oranı bilinmediği için kota konmaz **[V]**.

**Uyarı:** Bunlar beyan edilen tercihlerdir. Gerçek oyun davranışıyla ilişkileri zayıf olabilir. Yalnız oyun testine girecek hipotezleri sıralamak için kullanılır; içerik kararı tek başına bunlara dayanmaz.

### 6.3 Daha kısa, daha az akademik [Ö]

- Dil: “Katılımcı, madde, tanınırlık” yerine “Bu adları tanıyor musun?”, “Aklına ilk gelen”. Ekranlar oyun gibi kısa tutulur.
- Mobil öncelikli: blok başına tek ekran, büyük dokunma alanları, üç seçenek düğme olarak (Kim olduğunu biliyorum / Adını duydum / Hiç duymadım).
- Bir ilerleme çubuğu ve blok başlıkları (“Şimdi müzik”).
- Doğrulama soruları form başına en çok 5.
- **Son ekran:** “Bu adların %X’ini tanıdın; senin yaşındakilerin ortalaması %Y.” Anket bittikten sonra gösterildiği için ölçümü etkilemez. Kaliteyi artırabilir **[V]**. Gerçek ortalamalar alan sonrası hesaplanır; alan sırasında önceden belirlenmiş bir pilot tahmini kullanılır ve bu açıkça belirtilir.
- Ses tonu yönergesi Türkçe tamamlanacak ve pilot görüşmelerde (5 kişi, düşünerek yüksek sesle) denenecek **[Ö]**.

### 6.4 Panel

`field-survey-spec.md` §7 aynen korunur:

- **Kotalar:**
  - 18–24 çekirdek: 600 kişi;
  - 25–34 karşılaştırma: 175 kişi;
  - 35–54 karşılaştırma: 425 kişi;
  - 55+ referans: 150 kişi;
  - yaş × cinsiyet kotaları sert, bölge ve eğitim yumuşak.

Değişen tek şey, analizde ilgi profili ve sosyal oyun alışkanlığının segment olarak kullanılmasıdır (§7).

## 7. Ürün odaklı ölçütler: ankette ne ölçülebilir, ne ölçülemez

### 7.1 Ankette ölçülebilen yaklaşık göstergeler [Ö]

| Ürün niteliği | Ankette yaklaşık gösterge | Ne söylemez |
| --- | --- | --- |
| **Erişilebilirlik** (herkes bir şey söyleyebilir mi?) | Serbest hatırlamada boş cevap oranı. Bir blokta en az k adı tanıyan katılımcı payı. | Oyuncunun cevap bulmaktan zevk alıp almadığı. |
| **Sürpriz** (“aa, evet!” anları) | Tanıma–hatırlama farkı: çok kişinin tanıdığı ama az kişinin söylediği adlar. Hatırlama cevaplarının çeşitliliği (entropi, farklı cevap sayısı). | Sürprizin keyif verip vermediği. |
| **Dostça rekabet** (bilenle bilmeyen ayrışıyor mu?) | Kişi başına tanınan ad sayısının dağılımı (yayılım, IQR). Çok dar: herkes aynı; çok geniş: bazıları hiç oynayamaz. | Rekabetin dostça mı, dışlayıcı mı hissettirdiği. |
| **Tartışma potansiyeli** | Alt gruplar arası tanıma farkı (yaş, cinsiyet, ilgi segmenti). Bir adın bir grupta Yüzey, diğerinde Abis olması. | Gerçek bir masada tartışma çıkıp çıkmadığı. Cevap kabulünde anlaşmazlık. |
| **Geniş çekicilik** | Düşük ilgili segmentte tanıma (ör. futbolla ilgilenmeyenlerin futbol adlarını tanıması). Kategori tercihinde “hiç seçmezdim” oranı. | Bunun oyunda seçilme oranına dönüşüp dönüşmediği. |

**Kural:** Bu göstergeler “bu kategori eğlencelidir” anlamına gelmez. Raporda “oyun testinde öncelik verilecek hipotez” olarak sunulur. Tanıma yüzdesinin kendisi yalnız nadirlik ölçeğini kurmak için kullanılır.

### 7.2 Ankette ölçülemeyenler

- Eğlence, “bir tur daha” isteği, tekrar oynanabilirlik.
- Masadaki sosyal dinamik: kim konuşur, kim sıkılır, kim gülümser.
- Cevap kabulü üzerine tartışmalar (eşleştirici, alias, kabul edilen yazımlar).
- Tempo, süre baskısı, soru sırası.
- Bir kategorinin zamanla yıpranması (aynı soruyu üçüncü kez görmek).
- Arkadaş grubunun bileşimine bağlı etkiler: karışık yaş, karışık ilgi.

## 8. Daha sonra gerçek oyunla test edilecekler [Ö]

### 8.1 Yönetilen arkadaş grubu testleri (ilk)

- 8–12 arkadaş grubu, her biri 3–5 kişi, 45–60 dakika. Gözlemci + kısa sonrası görüşme.
- Gruplar karışık olsun: yalnız 18–24; 18–24 + daha büyük; yüksek ve düşük futbol ilgisi.
- Gözlenecekler:
  - kendiliğinden “bir tur daha” isteği;
  - kahkaha ve tartışma anları;
  - cevap kabul itirazları;
  - sessiz kalan oyuncular;
  - kategori seçimleri;
  - bir kategori sorulduğunda ilk tepki (homurdanma / heyecan).
- Bu testler için bir test sürümü gerekir. Bu belge üretim koduna dokunmaz; test sürümü ayrı onayla hazırlanır.

### 8.2 Soft launch telemetrisi

`src/data/eventLog.js` bugün olay kaydı tutuyor. Hangi alanların eksik olduğu ayrı bir incelemede belirlenir; bu belgede değiştirilmedi.

| Ölçü | Neyi temsil eder |
| --- | --- |
| Yeniden oynama oranı (oturum sonunda yeni oyun) | Bir tur daha isteği |
| Oturum uzunluğu, oturum başına tur | Tutunma |
| “Cevap yok” ya da süre aşımı oranı, soru başına | Erişilebilirlik (gerçek) |
| Cevap çeşitliliği, soru başına | Sürpriz ve tekrar oynanabilirlik |
| İlk cevap süresi | Zorluk ve akış |
| İtiraz ya da “kabul edilmedi” sonrası terk | Eşleştirici sorunları, tartışma |
| Kategori seçim oranı (seçim varsa) | Gerçek tercih (beyan değil) |
| G1 / G7 geri dönüş | Kalıcı ilgi |

### 8.3 Karışım A/B testleri

- Kategori karışımı: %70/30 Türk–yabancı ile %85/15 karşılaştırması. Tarih %8 ile %4 karşılaştırması. Coğrafya listeleri açık ya da kapalı.
- Başarı ölçüsü: yeniden oynama oranı ve G7. Tanıma yüzdesi değil.
- Örnek büyüklüğü ve süre soft launch trafiğine göre belirlenir **[V]**.

## 9. Değişmeyen ilkeler

- **Bağlı (anchored) ilke:** Anket sonuçları mevcut değerleri ve kademeleri otomatik olarak değiştirmez. Sonuçlar sürümlü bir yeniden kalibrasyon önerisine, bir fark raporuna ve onaya dönüşür.
- **Önem ≠ tanınırlık:** Bir tarihî kişinin önemi onu ankete almanın gerekçesi değildir. Düşük tanınma da önemsizlik anlamına gelmez. Önem puana girmez.
- **Kadın futbolu kapsam dışı:** Futbolcu sorusu Türk A Milli Erkek Takımı’nda oynamış oyuncularla sınırlıdır.
- Yeni adaylar anket uyaranıdır. Hiçbiri bankaya otomatik girmez; otomatik kabul yoktur.
- A+B eşleştirici ve 16 alias değişikliği olduğu gibi duruyor.

## 10. Yeni havuzlar (onaydan sonra)

1. aşama setini tamamlamak için şu havuzların Wikidata’dan çekilip elle incelenmesi gerekir. Kurallar `field-design.mjs` ile aynıdır; yalnız genel User-Agent kullanılır ve pageviews isteği yapılmaz.

| Havuz | Not |
| --- | --- |
| Yabancı futbolcu ve sporcular | Mevcut uluslararası sporcu havuzu (8.226 kişi) kullanılabilir; sitelink katmanlı çekiliş. |
| Yabancı şarkıcı, rapçi, grup | Yeni sorgu: Türk olmayan, 1970 sonrası aktif. |
| Yabancı oyuncu, dizi, film | Yeni sorgu; dizi ve film için ad yerine eser başlığı. |
| Yabancı içerik üreticileri | Yeni sorgu; görünürlük kanıtı şartı (internet kuralı). |
| Video oyunları | Yeni sorgu; uydurma oyun adları elle ve gerçek oyunlarla çakışma kontrolüyle. |
| Bankadan: diğer sporlar, Türk dizileri, dizi karakterleri, sokak lezzeti ve tatlı | Kademe başına dağıtılır; aday eklenmez. |

Yabancı bloklar için uydurma adlar yabancı ses yapısında olmalıdır, yoksa katılımcı kolayca ayırt eder **[V]**.

## 11. Karar ve onay listesi

| # | Konu | Etiket |
| --- | --- | --- |
| 1 | Tur karışımı (§2.1); Türk–yabancı başlangıcı **%55/45** | [K] (onaylandı, %70/30 yerine) |
| 2 | 1. ve 2. aşama kategori ayrımı (§3) | [Ö] |
| 3 | 239 → 181 ad, aynı 5×2 dağıtım (§4) | [Ö] |
| 4 | 10 hatırlama sorusu, kişi başına 6 (§4.4) | [Ö] |
| 5 | Tut / azalt / ertele listeleri (§5, tablolar dosyası) | [Ö], elle seçim gözden geçirilmeli |
| 6 | İnternet hasat kuralı (§6.1) | [Ö] |
| 7 | Ürün modülü (§6.2) ve son ekran (§6.3) | [Ö] |
| 8 | Ürün göstergeleri hipotez olarak raporlanır (§7.1) | [Ö] |
| 9 | Oyun testi ve telemetri planı (§8) | [Ö] |
| 10 | Tarih tartışmalı adayları kenarda; ulusal figürler kuralı askıda (§5) | [K] uygulaması |

## 12. Sonraki adımlar (onay sonrası, sırayla)

> **Güncelleme (2026-12-18):** Aşağıdaki anket adımları beklemeye alındı; anket isteğe bağlıdır. Sonraki geliştirme önceliği içerik hattıdır (`content-pipeline-architecture.md`, `pilot/HANDOVER.md`).

1. Bu planın onayı ya da düzeltmesi.
2. Yeni havuzların çekilmesi ve elle incelenmesi (§10). `field-design.mjs` yeni bloklara genişletilir. `calibration-review.json` yabancı uydurma adlarla güncellenir.
3. Yeni `field-spec.json` ve güncellenmiş `field-survey-spec.md`: form listeleri, ekran akışı, ürün modülü metni.
4. 5 kişilik düşünerek yüksek sesle pilot (Türkçe ifade ve süre). Para harcamadan, gönüllülerle; ayrı onayla.
5. Panel RFQ (ayrı onay; bugün hiçbir panelle iletişim yok).
6. Paralel olarak: oyun testi için test sürümü planı (ayrı onay).
