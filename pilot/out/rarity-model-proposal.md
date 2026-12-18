# Nadir nadirlik modeli önerisi

> **Güncelleme:** Bu sürüm 1’dir. Hedef kitle tanınırlığı ve medya görünürlüğüyle gözden geçirilmiş öneri: `rarity-model-proposal-v2.md`. Büyüme simülasyonu ve çapa ilkesi geçerliliğini koruyor. Bu belgedeki %10 kuyruk bütçesi ve medyan inceleme sınırı sürüm 2’de deneysel varsayım olarak yeniden ele alındı.

Hazırlandı: 2026-12-18. **Salt okuma çalışması.**

- Üretim kodu ve verisi değişmedi.
- Cevap eklenmedi, cevap çıkarılmadı.
- Hiçbir kademe değişmedi.
- Ortak hat (pipeline) kurulmadı.
- Commit, push ve merge yapılmadı.
- A+B eşleştirici değişiklikleri ve 16 yazım duruyor.

**Dosyalar**

- Araç: `pilot/tools/rarity-sim.mjs`. Gerçek `buildQuestion`, gerçek `TIERS`/`tierFor` ve gerçek `tools/bank-src` ile çalışır.
  - Kontrol: derlenen değerler `data/questions/*.json` ile birebir aynı.
- Bütün sayılar: `pilot/out/rarity-model-sim.json`.
- Bütün tablolar: `pilot/out/rarity-model-tables.md`.
- Bu belge, bu sayıların yorumu ve önerisidir.

Simülasyonda eklenen “yeni cevaplar” yer tutucudur. Bankaya hiçbir şey yazılmadı.

---

## 0. Kısa cevap ve öneri

**Öneri: “çapalı mutlak sıklık” modeli (R).**

1. **Her cevabın kendi sayısı olur.** Bu sayı, “bu soruda oynanan turların yüzde kaçı bu cevapla bitiyor” tahminidir (`freq`). Listede başka ne olduğundan bağımsızdır.
2. **Kademe sabit eşiklerden okunur.** Bugünkü `TIERS` olduğu gibi kalır.
3. **Geçişte yeniden hesap yok.** Bugünkü `pop` değeri olduğu gibi `freq` olur, yani **0 kademe değişir**.
4. **Liste büyüyünce yeniden normalleştirme yok.** Cevap eklemek mevcut hiçbir cevabın sayısına dokunmaz. Bu, kurala gömülü bir güvencedir; ayar ya da gözetim gerektirmez.
5. **Yeni cevabın sayısı yalnız kendi kanıtından gelir.** Kanıt, sorunun dondurulmuş kalibrasyonuyla (sinyal → sıklık) sayıya çevrilir. Üç koruma vardır:
   - medyan üstü tahmin insana gider;
   - yeni cevapların toplam payı soru başına bir kuyruk bütçesiyle sınırlıdır;
   - kapalı listelerde her yeni üye insan onayından geçer.
6. **Mevcut bir cevabın kademesi yalnız iki yoldan değişir:**
   - oyuncu verisi (Bayes karışımı ve histerezis ile);
   - açıkça onaylanmış, sürümlü bir yeniden kalibrasyon.

   İkisi de fark raporu üretir. “Listeye cevap eklendi” bir neden değildir.
7. **Nadirlik neyi ölçer?** Oyuncu verisi gelene dek, tanınırlık sinyallerinden ve editör çapalarından tahmin edilen **cevap sıklığını**.
   - Tanınırlık hedef değil, sıklığı tahmin etmek için girdidir.
   - Oyuncu verisi geldikçe ölçülen sıklık ağır basar.

**Ölçülen fark** (82 açık uçlu soru, 3.066 mevcut cevap; yeni cevapların %20’si araya, %80’i sona):

| Soru başına eklenen | Bugünkü model (P0) | Önerilen (R) |
| --- | --- | --- |
| +5 | 167 cevabın kademesi değişir (%5,4) | 0 |
| +20 | 300 (%9,8) | 0 |
| +100 | 1.195 (%39) | 0 |
| +1.000 | 2.133 (%69,6) | 0 |

Diğer modellerin hiçbiri hem 0 değişiklik hem de makul yeni değerler vermedi:

- Sabit referans boyutu (2a/2b) ve normalleştirilmiş sinyal modeli (3) araya eklemede yine kayar.
- Salt dondurma (1b) mevcut cevapları korur, ama yeni cevaplara saçma değerler verir: +1.000’de Σ ortalama %589, 312 yeni cevap “Yüzey”e çıkıyor.

---

## 1. Bugünkü hesap: gerçek bankada ne oluyor?

### 1.1 Formül

`tools/build-bank.mjs` şöyle çalışır:

- Cevaplar editörün tahmini sırasıyla yazılır.
- Ham ağırlık `100 / sıra^s` olur; `=N` yazılmışsa ham ağırlık N’dir.
- Ağırlıklar soru içinde **toplamı 100 olacak biçimde normalleştirilir**.
- Üs `s` liste boyuna göre seçilir:

  | Liste boyu (n) | s |
  | --- | --- |
  | ≤ 12 | 1,35 |
  | 13–45 | 1,3 |
  | > 45 | 1,15 |

- Kademe, sabit eşiklerle (`src/config.js` `TIERS`) bu yüzdeden okunur.
- Sayı oyuna `EstimateProvider` üzerinden “tahmini oyuncu yüzdesi” etiketiyle gider.

**Banka:**

- 111 soru: 82 açık uçlu (curated), 29 kapalı.
- 3.653 cevap.
- 107 soruda toplam 152 `=N` geçersiz kılma.
- 2 soruda üs geçersiz kılma: `il-herhangi` s=1,25, `tarih-padisah` s=1,15.

Kademe dağılımı:

| Yüzey | Resif | Alacakaranlık | Gece Yarısı | Abis | Hadal |
| --- | --- | --- | --- | --- | --- |
| 117 | 124 | 218 | 534 | 1.700 | 960 |

Cevapların %73’ü Abis ya da Hadal.

### 1.2 Kademeyi aslında sıra belirliyor

Geçersiz kılmasız düz bir listede kademenin başladığı sıra:

| n | 1. cevap | Resif | Alaca. | Gece | Abis | Hadal | son cevap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 8 | %47,4 | 2 | 4 | 6 | — | — | %2,86 |
| 30 | %36,5 | 2 | 3 | 5 | 10 | 28 | %0,43 |
| 45 | %34,8 | 2 | 3 | 5 | 10 | 27 | %0,24 |
| 46 | %28,5 | 2 | 3 | 5 | 11 | 34 | %0,34 |
| 81 | %26,3 | 2 | 3 | 5 | 10 | 32 | %0,16 |
| 1.000 | %20,5 | — | 2 | 4 | 8 | 26 | %0,01 |

Sorunun konusu ne olursa olsun, sonuç hep aynı:

- 2. cevap Resif, 5. cevap Gece Yarısı.
- Yaklaşık 10. cevap Abis.
- Yaklaşık 27–34. cevaptan sonrası Hadal.

“Bir il söyle” (`il-herhangi`) ile “Bir Yeşilçam oyuncusu söyle” (`sin-yesilcam`) aynı kalıba basılıyor. Bu, iki gerçek dağılımın aynı olduğu anlamına gelmez; yalnız formülün sonucudur.

Küçük listelerin durumu ayrı:

- 8 cevaplık `il-ege`nin en nadir cevabı %2,86 ile Gece Yarısı’nda kalır.
- 12’ye kadar uzunluktaki 8 listenin hiçbirinde Hadal yok.

Yani en nadir cevap, 30+ cevaplık bir soruda 100 puan, kısa bir kapalı listede en fazla 55 puan getirir.

### 1.3 Cevap eklemek mevcut kademeleri neden kaydırıyor?

Üç ayrı mekanizma var. Simülasyon üçünü de ayrı ayrı gösteriyor.

1. **Toplamı 100’e sabitlemek (seyrelme).** Her yeni cevap payını mevcut cevaplardan alır.
   - Sabit üsle ve yalnız sona ekleyerek bile (model 1a) +1.000’de 639 cevap (%20,8) derine kayar.
2. **Üs eşiği.** Liste 12’yi ya da 45’i geçince üs sıçrar ve bütün eğri yassılaşır.
   - `gun-universite` 45 cevaplık. **Tek bir cevap eklemek** 8 cevabın kademesini değiştiriyor, hepsini daha *yaygın* yapıyor:

     | Cevap | Önce | Sonra | Kademe |
     | --- | --- | --- | --- |
     | Ege | %1,74 | %2,01 | Abis → Gece Yarısı |
     | Özyeğin | %0,47 | %0,64 | Hadal → Abis |
     | Kadir Has | %0,45 | %0,61 | Hadal → Abis |

   - Bugünkü modelde (P0) +5 ve +20’de görülen “yüzeye kayan” cevapların (85 ve 322) kaynağı budur.
3. **Sıra kayması.** Listenin ortasına eklenen her cevap, altındaki bütün cevapları bir sıra aşağı iter. Değer sıradan hesaplandığı için hepsi değişir.

Bunların altında yatan **gizli varsayım** şudur: Σ = %100 demek, “oyuncuların verdiği bütün doğru cevaplar bu listede” demektir.

- Kapalı listede bu doğrudur (81 il).
- Açık uçlu soruda yanlıştır. 700’den fazla milli futbolcu var, listede 56’sı duruyor.

Bu varsayım altında yeni bir cevabın payı ancak eskilerden kesilerek verilebilir. Sorunun kökü budur.

### 1.4 Oyuncu verisi tarafında aynı tuzak

`PlayerStatsProvider` yüzdeyi `100 * n / total` diye hesaplıyor.

- `total` “o soruda verilen doğru cevap sayısı” olarak doldurulursa aynı seyrelme oyuncu verisinde de olur: yeni bir cevap kabul edilince eskiden “ıska” sayılan turlar paydaya katılır.
- Payda **sunulan tur sayısı** olmalıdır (süre dolanlar dahil). O zaman bir cevabın ölçülen sıklığı başka cevapların kabul edilmesinden etkilenmez.

### 1.5 Ekranda görünen bir yan etki

Tur sonunda gösterilen `rarityRank / total` (“en nadir k. / toplam”) listenin büyüklüğüne bağlıdır.

- Bu yalnız gösterimdir, puanı ve kademeyi etkilemez.
- Ama 1.000 cevaplı listelerde anlamını yitirir.
- Ortak hatta geçerken kademe ve yüzde ile değiştirilmesi önerilir. Şimdi bir şey değişmedi.

---

## 2. Karşılaştırılan yaklaşımlar

| Kod | Yaklaşım | Kısaca |
| --- | --- | --- |
| P0 | Bugünkü model | Sıra Zipf, n’ye göre üs, Σ=100 |
| 1a | Sabit eşik + sabit üs | Üs eşiğini kaldırır, Σ=100 normalleştirmesi sürer |
| 1b | Sabit eşik + sabit ağırlık | Mevcut yüzdeler donar; yeni cevap komşularından ya da sorunun eğrisinin devamından değer alır; normalleştirme yok |
| 2a | Sabit referans nüfusu (küresel) | Her açık uçlu soru 1.000 cevaplık sanal bir listenin ilk sıraları sayılır (s=1,15); kapalı listede referans kendi evreni |
| 2b | Sabit referans (soru başına) | Sorunun üssü ve paydası geçişte donar; değer hâlâ sıradan hesaplanır |
| 3 | Normalleştirilmiş sinyal | `pop = sinyal / Σ sinyal`. Sinyal yerine bugünkü ham ağırlık kullanıldı, böylece geçişte fark 0 |
| R | **Önerilen: çapalı mutlak sıklık** | 1b’nin dondurması + sinyal kalibrasyonu + inceleme sınırı + kuyruk bütçesi + oyuncu verisi kuralları |

Senaryolar, 82 açık uçlu sorunun her birine soru başına +5, +20, +100 ve +1.000 cevap ekler. Üç yerleşim var:

- **sona:** yeni cevapların hepsi mevcut listenin altında.
- **%20 araya / %80 sona:** en gerçekçi senaryo.
- **hepsi araya:** sıra tabanlı modeller için en kötü durum.

29 kapalı soru da aynı biçimde ayrıca ölçüldü. Kapalı bir evren normalde büyümediği için bu varsayımsal bir sınamadır.

## 3. Sonuçlar: kademesi değişen mevcut cevap

### 3.1 Geçiş maliyeti

Model bugünkü bankaya uygulanınca kademesi değişen cevap:

| Model | Değişen |
| --- | --- |
| P0, 1a, 1b, 2b, 3, R | 0 / 3.653 |
| 2a | **512 / 3.653** (508’i derine) |

2a’da her açık uçlu sorunun ilk cevabı %20,45’e iner:

- Hakan Şükür %27,66 → %20,45.
- Bodrum %34,99 → %20,45.
- Arda Güler %12,46 → %9,21 (Resif → Alacakaranlık).

Küresel bir referans boyu, “bir tatil yeri” sorusundaki Bodrum baskınlığını “1.000 cevaplık bir soru”nun ilk sırasıyla eşitler. Bu adil değil.

Değerleri tek seferde (100−U)/100 ile çarparak listelenmemiş cevaplara pay ayırmak da mümkün. Bunun maliyeti 3.066 açık uçlu cevap içinde: U=%5 → 157, U=%10 → 259, U=%20 → 593 kademe değişikliği. Şimdilik önerilmiyor; bkz. §6.

### 3.2 Büyüme: açık uçlu 82 soru, 3.066 mevcut cevap

**%20 araya / %80 sona (en gerçekçi):**

| Model | +5 | +20 | +100 | +1.000 |
| --- | --- | --- | --- | --- |
| P0 bugünkü | 167 (%5,4) | 300 (%9,8) | 1.195 (%39) | 2.133 (%69,6) |
| 1a sabit üs | 118 (%3,8) | 443 (%14,4) | 1.375 (%44,8) | 2.132 (%69,5) |
| 1b sabit ağırlık | 0 | 0 | 0 | 0 |
| 2a küresel referans | 68 (%2,2) | 271 (%8,8) | 985 (%32,1) | 1.952 (%63,7) |
| 2b soru referansı | 76 (%2,5) | 287 (%9,4) | 1.161 (%37,9) | 2.131 (%69,5) |
| 3 normalleştirilmiş sinyal | 59 (%1,9) | 254 (%8,3) | 1.082 (%35,3) | 2.217 (%72,3) |
| **R önerilen** | **0** | **0** | **0** | **0** |

**Hepsi sona:**

| Model | +5 | +20 | +100 | +1.000 |
| --- | --- | --- | --- | --- |
| P0 | 113 | 347 | 349 | 514 |
| 1a / 3 | 42 | 162 | 296 | 639 |
| 1b, 2a, 2b, R | 0 | 0 | 0 | 0 |

Sabit referans modelleri (2a/2b) yalnız sona eklemede sağlamdır.

**Hepsi araya (en kötü durum):**

| Model | +5 | +20 | +100 | +1.000 |
| --- | --- | --- | --- | --- |
| P0 | 387 | 938 | 2.119 | 2.133 |
| 2b | 359 | 1.161 | 2.103 | 2.131 |
| 3 | 190 | 929 | 2.092 | 2.217 |
| 1b, R | 0 | 0 | 0 | 0 |

Değeri %10’dan fazla oynayan mevcut cevap sayısı da önemli, çünkü derinlik (metre) ekranda gösteriliyor. %20 araya / %80 sona senaryosunda:

| Model | +5 | +20 | +100 | +1.000 |
| --- | --- | --- | --- | --- |
| P0 | 446 | 1.704 | 3.066 | 3.066 |
| R | 0 | 0 | 0 | 0 |

### 3.3 Kapalı listeler (29 soru, 587 cevap; %20 araya / %80 sona, varsayımsal)

| Model | +5 | +20 | +100 | +1.000 |
| --- | --- | --- | --- | --- |
| P0 | 43 | 124 | 317 | 444 |
| R | 0 | 0 | 0 | 0 |

Kapalı liste denetiminin bulduğu gerçek açıklar küçük. İsimler eklenmedi; yalnız sayılar ölçüldü:

| Soru | Açık | P0’da kademesi değişen | R’de |
| --- | --- | --- | --- |
| `yer-unesco` | +1 (Sardis) | 0 | 0 |
| `spor-nba` | +1 (Larkin) | 0 | 0 |
| `muz-eurovision` | +2 (eş sanatçılar) | 1 | 0 |

### 3.4 Yeni cevaplar makul değer alıyor mu? (açık uçlu, %20 araya / %80 sona)

Sütunlar: yeni cevapların kademe dağılımı (Yüzey / Resif / Alaca. / Gece / Abis / Hadal), sorunun toplam yüzdesi (Σ) ve R’de insana giden cevap sayısı.

| Model | k | Yeni cevap kademeleri | Ort. Σ | İnceleme |
| --- | --- | --- | --- | --- |
| 1b | 100 | 57 / 27 / 97 / 215 / 859 / 6.945 | %159 | — |
| 1b | 1.000 | **312 / 526 / 892 / 2.214 / 8.403 / 69.653** | **%589** | — |
| R | 20 | 0 / 0 / 0 / 0 / 252 / 1.388 | %107 | 164 |
| R | 100 | 0 / 0 / 0 / 0 / 0 / 8.200 | %109 | 820 |
| R | 1.000 | 0 / 0 / 0 / 0 / 0 / 82.000 | %115 | 8.082 |

**1b’de** ilk sıraların arasına sokulan yeni cevaplar komşularından ara değer alıyor.

- Sonuç: yüzlerce “yeni Yüzey” cevabı ve %500’ü aşan toplam.
- Salt dondurmak yetmez. Yeni değerin **nereden** geldiği ve neyle sınırlandığı modelin asıl parçasıdır.

**R’de** iki koruma bunu önler:

- **İnceleme sınırı:** sorunun medyanının üstünde tahmin edilen yeni cevap otomatik puan almaz, insana gider.
  - Bu sentetik senaryoda “araya” eklenen cevapların yaklaşık yarısı bu yüzden incelemeye düştü.
  - Bu, simülasyonun sert bir varsayımıdır. Gerçek bir keşif hattında güçlü yeni aday azdır.
- **Kuyruk bütçesi:** otomatik puanlanan yeni cevapların toplamı soru başına en fazla %10.

### 3.5 Somut örnekler (%20 araya / %80 sona; tablolar dosyasının 6. bölümü)

**`spor-futbolcu`, +1.000:**

| Cevap | Bugün | P0 | 2a | 3 | R |
| --- | --- | --- | --- | --- | --- |
| Hakan Şükür | %27,66 | %20,37 | %20,45 | %6,23 | %27,66 |
| Arda Güler | %12,46 (Resif) | %2,59 (Gece Yarısı) | %2,60 | %2,81 | %12,46 |
| Selçuk İnan | %0,57 (Abis) | %0,07 (Hadal) | %0,07 | %0,12 | %0,57 |

**`yer-tatil`, +20:**

| Cevap | Bugün | P0 | Kademe (P0) | 1a |
| --- | --- | --- | --- | --- |
| Kızkalesi | %0,48 | %0,56 | Hadal → Abis | %0,42 |
| Akçakoca | %0,46 | %0,52 | Hadal → Abis | — |
| Erdek | %0,43 | %0,50 | Hadal → Abis | — |

P0’da liste uzayınca bu cevaplar daha *yaygın* görünüyor (üs eşiği). 1a’da ise Kızkalesi %0,42’ye iner (seyrelme).

**`yer-tatil`, +1.000:** Çeşme %14,21 → P0’da %2,17 (Resif → Gece Yarısı).

**`sin-yesilcam`, +1.000:**

- Türkan Şoray %12,8 → %2,59.
- Erol Taş %0,73 → %0,07.

**`il-herhangi` (kapalı, varsayımsal +1.000):** Eskişehir %1,48 → %0,25.

**`tarih-padisah` (kapalı), +20:** I. Murad %2,11 → %1,74.

Bu iki soruda Σ=100 kuralının, evreni hiç değişmeyen bir soruda bile ne yaptığı görülüyor.

R’de bu satırların hepsi bugünkü değerinde kalır.

---

## 4. Önerilen model: çapalı mutlak sıklık (R)

### 4.1 Ölçülen şey

**`freq(q, a)`:** q sorusunun sunulduğu turların yüzde kaçı a cevabıyla doğru biter.

- Oyun ilk doğru cevapta turu bitirdiği için her tur en fazla bir doğru cevap üretir.
- Payda **sunulan turlardır**, kabul edilmiş cevaplar değil.
- Bu tanımda a’nın sayısı listede başka neyin bulunduğuna bağlı değildir. Kararlılık tanımın kendisinden gelir, ek bir kuraldan değil.

Bugün ekranda yazan “tahmini oyuncu yüzdesi” zaten bu anlama en yakın olandır; etiket değişmez.

### 4.2 Kademe

Mevcut `TIERS` eşikleri olduğu gibi kalır: `tierFor(freq)`.

- Hadal her soruda “turların %0,5’inden azı” demektir.
- Sorular arası adaletin dayanağı budur: aynı kademe, her soruda aynı gerçek nadirliği anlatır.

### 4.3 Saklanan bilgi (ortak hattın kayıt şemasına eklenecek)

Her cevap:

- `freq`
- `freqSource`: `editor-v1`, `signal` ya da `players`
- `freqConfidence`
- `calibrationVersion`
- `frozenAt`

Her soru:

- `calibration`:
  - sürüm, yöntem, parametreler;
  - çapa cevaplar;
  - `reviewCap` (inceleme sınırı);
  - `tailBudget` (U, kuyruk bütçesi).
- `unlistedMass`: listede olmayan geçerli cevaplara giden payın tahmini; oyuncu verisiyle ölçülür, bkz. §4.6.

### 4.4 Geçiş: 0 değişiklik

- `freq := pop`, bugünkü yayımlanmış değer bitbit aynı.
- Derleme artık normalleştirme yapmaz; `freq` değerini olduğu gibi yazar.
- `=N` ve `s` geçmiş bilgi olarak kaynakta kalır.
- Geçişin testi: bütün bankada önceki ve sonraki kademe farkı **0** olmalı (verify-ab benzeri bir karşılaştırma).
- Mevcut adaletsizlikler bu adımda düzeltilmez, yalnız dondurulur. Örneğin kısa listelerde Hadal yok. Bunları düzeltecek olan oyuncu verisi ya da açık bir yeniden kalibrasyondur. Dondurmak, bundan sonra *keyfi* değişikliği durdurur.

### 4.5 Yeni bir cevap nasıl puan alır?

Kural: **yeni cevabın sayısı yalnız kendi kanıtından ve sorunun dondurulmuş kalibrasyonundan hesaplanır.** Başka hiçbir cevabın sayısı okunmaz ya da yazılmaz.

1. **Tekil editör eklemesi.** Editör “X ile Y arasında” der; değer ikisinin geometrik ortasına konur. X ve Y yerinden oynamaz.
2. **Toplu keşif (ortak hat).** Soru için bir kalibrasyon fonksiyonu kurulur: `ln freq = a + b·ln(1 + sinyal)`.
   - Fonksiyon sorunun **çapa** cevaplarına (bugünkü cevaplar) uydurulur.
   - Keşfedilen adaylar editörün seçtiklerinden ortalamada daha az tanınır. Bu seçim yanlılığı için bir **keşif indirimi** uygulanır.
   - İndirim, otomatik puanlanan adayların toplamı U’yu aşmayacak biçimde seçilir.
   - Fonksiyon sürümlenir ve **donar**. Sonra keşfedilen cevaplar (yeni debut yapan bir futbolcu) aynı fonksiyonla puanlanır, yani öncekilerin sayısı değişmez.
3. **Korumalar:**
   - **İnceleme sınırı:** tahmin sorunun medyanını aşarsa otomatik puan yok, insan karar verir. Listede güçlü bir cevabın eksik olması bilgi verir.
   - **Taban:** %0,01. Hadal’ın altındaki ayrım puanı etkilemez, yalnız derinliği etkiler.
   - **Kapalı listeler:** evren sonludur; yeni üye (yeni UNESCO alanı, yeni NBA oyuncusu) her zaman insandan geçer. Kuyruk bütçesi yoktur, U=0.
   - **Σ uyarısı:** sorunun toplamı 100 + U’yu aşarsa soru yeniden kalibrasyon incelemesine düşer. Otomatik normalleştirme **yoktur**.

**Pilot verisiyle gerçek kalibrasyon** (tablolar §7). Adaylar doğrulanmamış pilot havuzundan alındı; hiçbiri kabul edilmedi.

| Soru | Spearman (editör sırası ~ sitelink) | Bırak-birini-dışarıda: kademe tam | ±1 kademe | Bütçesiz Σ eklenen | %10 bütçeyle |
| --- | --- | --- | --- | --- | --- |
| `spor-futbolcu` | 0,32 | %30 | %93 | +%163 | 650 aday, hepsi Hadal; 55’i incelemeye |
| `yer-antik` | 0,66 | %55 | %92 | +%239 | 1.299 aday, hepsi Hadal; 55’i incelemeye |
| `tarih-osmanli-kisi` | 0,50 | %39 | %89 | +%945 | 1.902 aday, hepsi Hadal; 434’ü incelemeye |

Bu sonuçlardan çıkan dersler:

- **Tanınırlık sinyali kaba yerleştirme için yeterli, ince kademe için değil.** Kademe tam isabeti %30–55, ±1 kademe isabeti %89–93.
  - Sinyaller tek başına mevcut cevapların kademesini belirlemeye **yetmez**. R’nin mevcut değerleri sinyalle yeniden hesaplamamasının ikinci nedeni budur.
  - Yeni kuyruk cevaplarını yerleştirmek için yeterlidir; zaten hepsi Hadal’a düşer.
- **Bütçe olmazsa sinyal kalibrasyonu kuyruğu şişirir.** Yüzlerce aday tek tek “%0,2” alınca toplam %163–945 eder.
- **İnceleme sınırı doğru adayları yakalıyor:**
  - `spor-futbolcu`: İlhan Mansız, Emre Mor, Cengiz Ünder.
  - `yer-antik`: Konstantinopolis, Antakya.
  - `tarih-osmanli-kisi`: Mustafa Kemal Atatürk, İsmet İnönü, aynı zamanda Rahibe Teresa ve Halil Cibran.

  Bunlar ya listede eksik güçlü cevaplar ya da sorunun kapsamına girip girmediğine bir insanın karar vermesi gereken adlar. İkisi de otomatik puanlanmamalı.

### 4.6 Oyuncu verisi gelince

- **Payda** sunulan turlardır (§1.4).
- **Karışım:** `freq_son = (sayım + k·freq_önsel/100) / (tur + k) × 100`, k = 200 sanal tur. k, `minSample` ile aynıdır.
  - Az veride tahmin ağır basar, çok veride ölçüm.
- **Histerezis:** kademe ancak yeni değer sınırı belirgin bir payla geçince değişir (örneğin log ölçeğinde %15) ve yeterli örnek varsa.
  - Değişiklikler sürümlü anlık görüntülerle, fark raporuyla yayımlanır.
- Bu değişiklikler kanıta dayanır, liste büyüklüğüne değil. İstenen ayrım budur: “cevap eklendi” diye kademe değişmez, “oyuncular gerçekten böyle cevaplıyor” diye değişebilir.
- **`unlistedMass` (U) ölçülebilir hâle gelir.** Iska kayıtları (`eventLog.misses`) içinde sonradan geçerli sayılan girdilerin turlara oranı, sorunun gerçek kuyruk payıdır. %10 varsayımı böylece veriyle değiştirilir.

### 4.7 Nadirlik neyi yansıtmalı: tanınırlık mı, sıklık mı?

**Hedef sıklıktır.** Oyunun vaadi “bu cevabı oyuncuların yüzde kaçı verir”, puan da buna göre verilir.

Tanınırlık başka bir şeydir:

- Kızkalesi’ni görünce çok kişi tanır, ama 25 saniyede aklına getiren azdır.
- Bir sorunun ipucu da hangi cevabın akla geleceğini belirler. “Bir futbolcu” denince forvetler ve kaptanlar öne çıkar, sitelink sayısı bunu bilmez.

**Yine de birleşim gerekir, çünkü veri yokken sıklık ölçülemez:**

| Aşama | Kaynak |
| --- | --- |
| Oyuncu verisi yok | Sıklık = editör çapaları + soru içi kalibre edilmiş tanınırlık sinyalleri + kuyruk bütçesi |
| Veri birikiyor | Bayes karışımı; ağırlık veriye kayar |
| Yeterli veri | Ölçülen sıklık; tanınırlık yalnız yeni cevapların başlangıç değeri |

Tanınırlık sinyalleri sorudan soruya farklı ölçekte. Futbolda sitelink ile sıklık ilişkisi 0,32, antik kentlerde 0,66. Bu yüzden sinyaller **her soruda o sorunun çapalarına** göre kalibre edilmeli; küresel bir “sitelink → yüzde” tablosu kullanılmamalı.

### 4.8 Soru türlerine göre

| Tür | Bankadan örnek | Evren | Yeni cevabın değeri nereden gelir | U (kuyruk bütçesi) | Not |
| --- | --- | --- | --- | --- | --- |
| Kapalı listeler | `il-herhangi`, `il-ege`, `tarih-padisah`, `yer-unesco`, `spor-nba` | Sonlu, bilinen | Editör yerleştirmesi; her yeni üye insan onaylı | 0 | Σ≤100 sıkı kontrol; büyüme seyrek (denetimde 29 listede 4 açık) |
| Açık uçlu genel | `yer-tatil`, `gun-universite` | Büyük, belirsiz | Sinyal kalibrasyonu + bütçe | Başlangıç %10; iska verisiyle ölçülür | Bugün en çok kayan grup |
| Kişiler | `spor-futbolcu`, `sin-yesilcam`, `tarih-osmanli-kisi` | Yüzler–binler | Sitelink, Türkçe Vikipedi, ileride sayfa görüntüleme (izinle), alan sinyali (milli maç sayısı, rol sayısı) | %10 | Dönem etkisi (Zeki Rıza Sporel) sinyalde yok; editör çapası önemli |
| Yerler | `yer-tatil`, `yer-antik`, ilçe soruları | Yüzler | Sitelink, turizm istatistiği (varsa) | %10; ilçe soruları kapalı | Etiket belirsizliği yüksek (il adlarında tekil eşleşme 0) |
| Film ve dizi | `sin-sunal`, `sin-dizi` | Yüzler–binler | Seyirci sayısı, Vikipedi sinyalleri | %10 | Filmografi soruları kapalıya yakın |
| Müzik | şarkıcı/grup soruları, `muz-eurovision` | Binler; Eurovision kapalı | Sitelink; liste ve dinlenme verisi lisansa bağlı | %10 | Eurovision: eş sanatçı kararı insanda |
| Spor | `spor-futbolcu`, `spor-nba`, `spor-dal` | Değişken | Maç sayısı, unvan, sitelink | %10; NBA kapalı | `spor-dal` için yapılandırılmış kaynak yok |
| Markalar ve gündelik kültür | `gundelik` soruları | Büyük, yapılandırılmamış | Editör paneli sıralaması ya da küçük oyuncu anketi | %10 | Wikidata kapsamı zayıf; sinyal yoksa model yine çalışır |
| Mutfak | `mutfak` soruları | Orta | Editör yerleştirmesi | %10 | Etiket eşleşmesi %56 |

**Neden her türde aynı model?**

- R bir sinyal *gerektirmez*. Sinyal yalnız yeni cevabın değerine bir girdidir.
- Sinyal yoksa (gündelik, mutfak) editör yerleştirmesi ve kuyruk varsayılanı kullanılır.
- Kademenin anlamı her türde aynıdır. Tür farkı yalnız “değer nereden tahmin ediliyor” sorusundadır.

### 4.9 Çok büyük cevap havuzları

- Her cevabın değeri kendi kaydında durur.
- Bir cevap eklemek tek bir kayıt yazar. 10.000 cevaplı bir soruda bile eski 9.999 kayda dokunulmaz.
- Fark raporu boş kalır, gözden geçirme yükü de cevap sayısıyla birlikte büyümez.
- Kuyruk bütçesi, keşif ne kadar büyük olursa olsun toplamı sınırlı tutar. +1.000 senaryosunda Σ ortalama %115; 1b’de %589.
- Gösterim:
  - Hadal içindeki ince farklar derinlik metresinde görünür.
  - %0,01 tabanı ekranda zaten “%0,1 altı” diye yazılır.
  - Gerekirse saklama hassasiyeti artırılır; kademe etkilenmez.

---

## 5. Neden diğerleri değil?

| Yaklaşım | Ölçülen sorun |
| --- | --- |
| 1a Sabit eşik + sabit üs | Üs eşiğini kaldırır, seyrelmeyi kaldırmaz. Sona +1.000 → 639 cevap derine; karışık +100 → 1.375 |
| 1b Sabit ağırlık (yalnız dondurma) | Mevcutları korur, ama yeni değer kuralı yok. Komşu ara değeri +1.000’de Σ %589 ve 312 yeni Yüzey cevabı verir. R bu modelin üstüne kurulu |
| 2a Küresel referans boyu | Geçişte 512 cevap değişir. Her açık uçlu sorunun tavanı %20,45 olur (adaletsiz). Araya eklemede yine kayar (karışık +20 → 271) |
| 2b Soru başına referans | Yalnız sona eklemede sağlam. Değer sıradan geldiği için araya ekleme kaydırır (karışık +20 → 287; hepsi araya +20 → 1.161) |
| 3 Normalleştirilmiş sinyal | Σ sinyal paydası yüzünden seyrelme yapısaldır (karışık +100 → 1.082). Ayrıca sinyaller zayıf (Spearman 0,32–0,66), mevcut kademeleri sinyalden yeniden kurmak yanlış kayma üretir |

---

## 6. Sınırlar ve açık kararlar

1. **Kuyruk bütçesi %10 bir varsayım.** Oyuncu iska verisiyle ölçülmeli. Kapalı listelerde 0.
2. **Σ geçici olarak 100’ü aşar.** Bugünkü değerler “liste her şeyi kapsıyor” varsayımıyla yazılmıştı. R bu tutarsızlığı her eklemede eskilerden kesmek yerine **görünür bir uyarı** olarak taşır; çözüm oyuncu verisidir.
   - Alternatif, tek seferlik “dürüst rezerv” ölçeklemesi. Maliyeti 3.066 açık uçlu cevap içinde U=%5 → 157, U=%10 → 259, U=%20 → 593 kademe değişikliği.
   - Bu talimatla çelişeceği için önerilmiyor; oyuncu verisinden sonra yeniden değerlendirilebilir.
3. **Mevcut adaletsizlikler donar, düzelmez:** kısa listelerde Hadal yok, kademeyi sıra belirliyor. Düzeltmek bilinçli, sürümlü bir yeniden kalibrasyon kararıdır; bu belge bunu önermiyor, yalnız mümkün kılıyor.
4. **Simülasyonun varsayımları:**
   - Yeni cevapların yerleşimi yapaydır: sona, %20/%80, hepsi araya.
   - R’nin yeni değerleri sentetik senaryoda sinyal yerine komşu ve eğri tahminiyle üretildi.
   - Gerçek sinyal kalibrasyonu yalnız üç pilot soruda ve yalnız sitelink ile denendi. Sayfa görüntüleme kullanılmadı, bu yasak sürüyor.
5. **Bütçe indirimi bir kez, keşif partisi için belirlenir.** Sonraki eklemeler aynı donmuş fonksiyonla puanlanır. Toplam U’yu aşarsa bu bir uyarıdır, otomatik yeniden indirim değil. Böylece önceki yeni cevaplar da kaymaz.

## 7. Onaylanırsa uygulama sırası (hiçbiri yapılmadı)

1. Şema: `freq`, kaynak, güven ve kalibrasyon alanları. Geçiş betiği `freq := pop`. Testi: bütün bankada 0 kademe farkı.
2. Derleme normalleştirmeyi bırakır ve `freq` değerini yazar. `=N` ve `s` arşivde kalır.
3. Ortak hatta tahminci modülü: kalibrasyon, keşif indirimi, inceleme sınırı, kuyruk bütçesi, Σ uyarısı.
4. Fark raporu aracı: her yayından önce “kademesi değişen mevcut cevap” listesi; beklenen değer 0.
5. Oyuncu verisi: `PlayerStatsProvider` paydası = sunulan tur; Bayes karışımı; histerezis; iska kayıtlarından U ölçümü.
6. Ondan sonra ortak içerik hattı (G1–G2) bu modelin üstüne kurulur.

## 8. Senden beklenen kararlar

1. R modelini onaylıyor musun?
2. Başlangıç kuyruk bütçesi açık uçlu sorularda %10, kapalı listelerde 0 olsun mu?
3. İnceleme sınırı sorunun medyanı olsun mu?
4. Σ>100 tutarsızlığı şimdilik uyarı olarak taşınsın, tek seferlik rezerv ölçeklemesi yapılmasın mı? (Önerim: evet, yapılmasın.)
