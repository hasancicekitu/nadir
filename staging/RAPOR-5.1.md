# Görev 5.1: staging nadirlik düzeltmesi ve geçerli cevap kurtarma

Durum: düzeltmeler staging ortamında uygulandı ve test edildi. Üretim bankası (`data/`) değişmedi.

Sahibin kararı (2026-12-20):
- Beş kaldırma staging bankası için onaylandı.
- 19 işaretli kayıt inceleme bayraklarıyla staging'de kalıyor.
- Eşleştirici iyileştirmeleri ve geçici staging nadirlik politikası oyun testi için onaylandı.
- Bu, üretime yayın onayı **değildir**. Açık kalibrasyon konuları bölüm 11'dedir.

Görev 5 raporu: `staging/RAPOR.md`. Bu rapor onun nadirlik ve eşleştirme bölümlerinin yerine geçer.

## 1. Özet

| | Görev 5 (204429b) | Görev 5.1 |
|---|---|---|
| Yeni cevap | 3.942 | **4.446** (+509 kurtarılan, −5 QC ile çıkarılan) |
| Yeni cevaplarda Abis+Hadal | %98,5 | **%39,8** |
| Yeni cevaplarda Hadal | 1.719 (%43,6) | **9 (%0,2)** |
| Bekleyen aday | 1.971 | 1.439 |
| Mevcut 3.653 cevabın değeri | – | **hiçbiri değişmedi** (Klasik + Deneysel, puan ve kademe) |
| Mevcut yazımların kaybı | 0 | **0** |
| Başka cevaba kayan yazım hatası | 0 | **0** |
| Kaybedilen yazım hatası | 0 | **290 / 25.799 sonda (%1,1)**, tümü “belirsiz” |
| Yeniden kabul edilen yazım hatası (Fix C) | – | **862** |

## 2. Kademe şişmesinin kesin nedeni

### Yeni cevaplar nasıl kademe alıyordu (Görev 5)

1. Motor adayın tanınırlık endeksini hesaplıyordu: `rec`, 0–100, deneysel.
2. Aynı sorudaki mevcut cevaplardan `rec` değeri en yakın k=7 tanesi seçiliyordu.
3. Kademe, bu 7 cevabın **editoryal kademesinin alt medyanı** oluyordu.
4. Model kademesi, güven tavanı ve kırpma bu sonuca hiç girmiyordu. Model kademesi yalnız meta veride kayıtlıydı.

### Editoryal ölçek bir liste payı ölçeğidir

Mevcut cevapların yüzdesi, liste sırasına uygulanan Zipf dağılımından gelir:

```
pct(r) = 100 · r^(−s) / H(n, s),   H(n, s) = Σ_{k=1..n} k^(−s)
s = 1,35 (n ≤ 12), 1,30 (n ≤ 45), 1,15 (n > 45)
```

Abis sınırı %2'dir. Bu sınır n'den neredeyse bağımsız olarak **9–10. sırada** düşer: r* = (0,02·H)^(−1/s). Hadal sınırı (%0,5) 26–33. sıradadır.

| n | s | En üstteki cevap | %2 sınırı | %0,5 sınırı | Abis+Hadal payı |
|---|---|---|---|---|---|
| 30 | 1,30 | %36,5 | 9,3. sıra | 27,1. sıra | %70 |
| 45 | 1,30 | %34,8 | 9,0. sıra | 26,2. sıra | %80 |
| 60 | 1,15 | %27,4 | 9,7. sıra | 32,5. sıra | %85 |

Bu yüzden genişletilen soruların mevcut cevaplarının %68–85'i zaten Abis ya da Hadal'dır. Mevcut 3.653 cevabın dağılımı 117 / 124 / 218 / 534 / 1.700 / 960'tır.

### Mekanizma: moda gerileme

- Tanınırlık endeksiyle editoryal sıra arasındaki ilişki çoğu soruda zayıftır (Spearman):
  - sin-oyuncu 0,28
  - spor-futbolcu −0,05
  - sin-dizi 0,18
  - tarih-savas 0,14
  - muz-pop 0,50
- İlişki zayıf olunca, `rec` değerine göre seçilen 7 komşu fiilen rastgele bir örneklem olur. Medyanları da sorunun **modal kademesini** verir.
- Bu modal kademe, yeni cevapların sorularının %97,8'inde Abis'tir.
- Sonuç:
  - 3.942 yeni cevabın 2.095'i (%53,1) tam olarak sorunun medyan kademesini aldı;
  - komşular Hadal'a kaydığında (sırada geride kalan cevaplar) Hadal geldi.
- Referans aralığının altında kalan 754 aday, otomatik olarak listenin en alttaki komşularını aldı.

### Neden olmayanlar

| Mekanizma | Neden değil |
|---|---|
| Güven tavanı (`maxTierByLevel`) ve ±N kırpma | Yalnız nadirliği düşürebilir; ayrıca Görev 5 tabanında hiç uygulanmıyordu. |
| Eksik kanıt | Yetersiz kanıtlı adaylar zaten bekleyene alınıyordu. |
| “Yeni keşfedilmiş” olmak | Açık bir ceza yoktu. Ceza dolaylıydı: yeni cevap, listenin payını değil sırasını devralıyordu. |

### Karşı-olgu kanıtı

Aynı 3.942 cevapta, yalnız modelin dağılımı (güven tavanlı):

| Kademe | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Model | %0,5 | %7,3 | %29,9 | %46,2 | %15,9 | %0,2 |

Kusursuz bir sıra yerleştirmesi bile (tanınırlık yüzdeliğini editoryal sıraya monoton eşlemek) %96,8'i 5/6'ya koyar. Kök neden komşu algoritması değil, **liste payı ölçeğinin model kanıtı olmadan tek başına kullanılmasıdır**.

## 3. Düzeltme: mevcut cevaplarla aynı kural

Mevcut cevaplar Deneysel modda şu kuralla puanlanır:

```
kademe = clamp(M, E − w, E + w)      E = editoryal kademe, w = {yüksek: 2, orta: 1, düşük: 0}
```

Yeni cevabın editoryal kademesi yoktur. Yerine tanınırlığa dayalı bir **referans** kullanılır:

```
M = motorun model kademesi (güvene göre tavanlanmış)
q = adayın, sorunun mevcut cevapları arasındaki tanınırlık yüzdeliği
R = o yüzdelikteki mevcut cevabın YAYIMLANMIŞ yüzdesinin kademesi (log-interpolasyon, monoton)
kademe = min( clamp(M, R − w, R + w), tavan )       tavan = {yüksek: 6, orta: 5, düşük: 4}
```

- **Tutarlılık:**
  - pencereler Deneysel politikanın kendisidir (`DEFAULT_POLICY`);
  - tavanlar motorun `maxTierByLevel` değerleridir;
  - kod yeni bir sayı uydurmaz.
- **Monotonluk:** daha iyi tanınan aday hiçbir zaman daha nadir bir referans almaz.
- **Güvenlik:**
  - düşük güvenle en fazla Gece Yarısı, orta güvenle en fazla Abis;
  - Hadal için yüksek güven ve modelin kendisinin Hadal demesi gerekir;
  - eksik kanıt artık hiçbir yolla aşırı nadirlik üretmez. Yetersiz kanıt bekleyene gider (değişmedi).
- **Zorlanmış dağılım yok, havuz normalizasyonu yok:**
  - R yalnız mevcut cevapların yayımlanmış değerlerinden okunur;
  - 4.446 yeni cevap için hiçbir yüzde yeniden ölçeklenmedi.
- **Kayıt:**
  - meta veride M, R, referans yüzdesi, yüzdelik, güven, pencere, tavan, kırpıldı/tavanlandı bayrakları, eski komşu tabanı ve komşular;
  - temel adı `recognition-policy`.

## 4. Önce / sonra dağılımlar

Kademeler: Yüzey / Resif / Alacakaranlık / Gece Yarısı / Abis / Hadal.

| | 1 | 2 | 3 | 4 | 5 | 6 | Abis+Hadal |
|---|---|---|---|---|---|---|---|
| Görev 5, 3.942 yeni cevap | 0 | 0 | 1 | 57 | 2.165 | 1.719 | %98,5 |
| Görev 5.1, aynı 3.937 cevap¹ | 6 | 33 | 209 | 2.083 | 1.597 | 9 | %40,8 |
| Görev 5.1, 509 kurtarılan cevap | 2 | 7 | 10 | 327 | 163 | 0 | %32,0 |
| **Görev 5.1, tüm 4.446 yeni cevap** | **8** | **40** | **219** | **2.410** | **1.760** | **9** | **%39,8** |
| Eski komşu tabanı, aynı 4.446 cevap | 0 | 0 | 1 | 70 | 2.377 | 2.003 | %98,5 |
| Mevcut 3.653 cevap (değişmedi) | 117 | 124 | 218 | 534 | 1.700 | 960 | %72,8 |

¹ 5 cevap QC ile çıkarıldı (bölüm 8).

### Değişimin yönü

Aynı 3.937 cevapta kademe farkı (yeni − eski):

| Fark | 0 | −1 | −2 | −3 | −4 | +1 |
|---|---|---|---|---|---|---|
| Cevap | 726 | 2.324 | 715 | 165 | 6 | 1 |

### Güvene göre (4.446)

| Güven | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Düşük | 1 | 3 | 1 | 1.700 | – | – |
| Orta | – | 25 | 61 | 393 | 1.352 | – |
| Yüksek | 7 | 12 | 157 | 317 | 408 | 9 |

- 3.190 cevap referans penceresine kırpıldı.
- 1.683 cevap güven tavanına takıldı.

### Soru bazında

Sütunlar: Görev 5'teki yeni cevap sayısı ve 5+6 payı; Görev 5.1'deki yeni cevap sayısı ve 5+6 payı; Görev 5.1 dağılımı (1/2/3/4/5/6).

| Soru | G5 n | G5 5+6 | G5.1 n | G5.1 5+6 | G5.1 dağılım |
|---|---|---|---|---|---|
| doga-ada | 28 | %100 | 46 | %0 | 0/0/0/46/0/0 |
| doga-dag | 68 | %100 | 103 | %0 | 0/0/0/103/0/0 |
| doga-gol | 57 | %100 | 82 | %0 | 0/1/0/81/0/0 |
| doga-kanyon | 50 | %100 | 52 | %0 | 0/0/0/52/0/0 |
| doga-park | 38 | %100 | 38 | %0 | 0/0/0/38/0/0 |
| doga-selale | 83 | %92 | 90 | %0 | 0/0/0/90/0/0 |
| edb-roman | 11 | %100 | 13 | %31 | 0/0/1/8/4/0 |
| edb-romanci | 26 | %100 | 27 | %7 | 0/0/4/21/2/0 |
| edb-sair | 146 | %100 | 165 | %23 | 0/4/6/117/38/0 |
| gun-banka | 18 | %100 | 25 | %20 | 0/0/0/20/5/0 |
| gun-gazete | 19 | %84 | 21 | %48 | 0/0/3/8/10/0 |
| gun-kanal | 23 | %100 | 29 | %55 | 0/0/1/12/16/0 |
| gun-universite | 118 | %100 | 170 | %97 | 0/0/0/5/165/0 |
| mutfak-* (5 soru) | 26 | %92 | 37 | %0 | 0/0/0/37/0/0 |
| muz-pop | 132 | %100 | 147 | %59 | 0/1/1/59/86/0 |
| muz-rap | 8 | %75 | 8 | %38 | 0/1/1/3/3/0 |
| muz-rock | 63 | %100 | 69 | %46 | 0/0/3/34/32/0 |
| sin-dizi | 270 | %100 | 305 | %65 | 0/19/26/63/197/0 |
| sin-film | 330 | %88 | 383 | %68 | 0/3/2/118/260/0 |
| sin-oyuncu | 619 | %100 | 636 | %41 | 0/2/97/275/262/0 |
| sin-yesilcam | 188 | %98 | 193 | %70 | 0/0/1/56/128/8 |
| sin-yonetmen | 165 | %100 | 170 | %75 | 0/0/11/32/127/0 |
| spor-futbolcu | 487 | %100 | 506 | %64 | 1/2/48/131/323/1 |
| spor-hoca | 302 | %100 | 315 | %32 | 6/6/14/187/102/0 |
| spor-tesis | 116 | %100 | 139 | %0 | 0/0/0/139/0/0 |
| tarih-antlasma | 25 | %96 | 26 | %0 | 0/1/0/25/0/0 |
| tarih-savas | 247 | %100 | 284 | %0 | 0/0/0/284/0/0 |
| yer-antik | 227 | %100 | 307 | %0 | 1/0/0/306/0/0 |
| yer-cami | 52 | %100 | 60 | %0 | 0/0/0/60/0/0 |

## 5. Adı geçen örnekler

Puanlar: Yüzey 10, Resif 20, Alacakaranlık 35, Gece Yarısı 55, Abis 80, Hadal 100. Hiçbir sonuç koda yazılmadı: hepsi aynı kuraldan çıkar.

| Cevap | Soru | Önce | Sonra | M | R (yüzdelik) | Güven | Neden |
|---|---|---|---|---|---|---|---|
| Neslihan Atagül | sin-oyuncu | Abis 80 | **Alacakaranlık 35** | 2 | 5 (%72) | yüksek ±2 | Model çok tanınır diyor; R'den 2 kademe aşağı. |
| Cengiz Ünder | spor-futbolcu | Hadal 100 | **Alacakaranlık 35** | 2 | 5 (%76) | yüksek ±2 | Eski komşuları neredeyse hep Hadal'dı. |
| Gülben Ergen | muz-pop | Abis 80 | **Gece Yarısı 55** | 2 | 5 (%78) | orta ±1 | Orta güven yalnız 1 kademe izin verir. |
| Mustafa Ceceli | muz-pop | Abis 80 | **Gece Yarısı 55** | 3 | 5 (%51) | orta ±1 | |
| MaNga | muz-rap | Abis 80 | **Gece Yarısı 55** | 3 | 5 (%57) | düşük | Düşük güven tavanı 4. |
| Aykut Kocaman | spor-futbolcu | Abis 80 | **Gece Yarısı 55** | 4 | 6 (%2) | yüksek ±2 | |
| Mustafa Denizli | spor-futbolcu | Abis 80 | Abis 80 | 4 | 6 (%2) | orta ±1 | Futbolcu olarak tanınırlık kanıtı en alt %2'de. |
| Şebnem Ferah | muz-pop | Abis 80 | Abis 80 | 3 | 6 (%27) | orta ±1 | Bkz. aşağı. |

**Şebnem Ferah Abis'te kaldı.** Motorun onun için ölçtüğü tanınırlık (41,98), muz-pop'taki mevcut cevapların alt %27'sindedir. Bunun nedenleri:
- güncel medya sinyali yok (son etkinlik 2018 olarak kayıtlı);
- yalnız X takipçisi var.

Model kendi başına Alacakaranlık diyor. Ancak güven orta olduğu için kural en fazla 1 kademe hareket ettiriyor. Bu bir ölçüm sınırıdır, kuralın hatası değil. Saha kalibrasyonu ya da güncel medya sinyali bunu düzeltir. Elle düzeltmedim.

## 6. Geçerli cevap kurtarma

**509 geçerli cevap** bekleyenden bankaya döndü:

| Eski bekleme nedeni | Kurtarılan | Kalan |
|---|---|---|
| matcher-conflict (yalnız bir yazım hatasını belirsizleştiriyordu) | 324 | 0 |
| known-entity-collision (başka sorunun cevabıyla aynı ad / kısa biçim) | 176 | 9 |
| known-for-other-category (başka kategoride bilinen kişi) | 9 | 11 |

### Kurallar

1. **Doğru yazım, belirsiz bir yazım hatasından önce gelir.**
   - Mevcut bir yazımın kaybı hiçbir zaman kabul edilmez.
   - Mevcut bir yazım hatasının *bulanık eşleşmeyle başka bir cevaba kayması* hiçbir zaman kabul edilmez (yanlış kabul).
   - Yazım hatasının *belirsiz* hale gelmesi sayılan ve raporlanan bir bedeldir. Doğru yazılmış geçerli cevap bunun için reddedilmez.
2. **Eşsesli adlar (homonim):**
   - Yeni cevabın kendi tam adı ya da sorunun sonek kuralıyla kısa biçimi başka bir sorunun cevabıysa, kendi sorusunda geçerli cevap kazanır. Örnekler:
     - Şenol Güneş → spor-tesis'te stadyum takma adı;
     - Asi → doga-nehir;
     - Elma → Elma Dağı;
     - Tarsus → Tarsus Üniversitesi.
   - Bu, üretimin mevcut davranışıyla aynıdır: Ağrı → Ağrı Dağı.
   - 385 durum `staging/meta/review.json` içinde listelendi.
   - Yer sözlüğündeki (gazetteer) bir yerle **tam ad** çakışması belirsiz sayılıp bekletilir. Örnekler: Antakya, Malkara, Kuşadası/Kuş Adası, dizi “Fatih”, film “Sivas”, “Ayas”, “Gelibolu”.
   - Bulanık çakışmalar (Corolla → Coralla, Ahmet Paşa → Ahmed Paşa Antlaşması) bekletilir.
3. **Başka kategoride bilinen kişiler:** sorunun tanımlayıcı mesleği (doğrulayıcı kaynağın ilk P106 değeri) kişinin Wikidata meslekleri arasındaysa kabul edilir ve inceleme listesine yazılır.

   **Kurtarılan 9:**
   - Fatma Aliye Topuz (romancı);
   - Evliya Çelebi, I. Ahmed, II. Osman, IV. Murad, İbrahim Müteferrika (şair);
   - Müzeyyen Senar (film oyuncusu);
   - Füruzan, Nâzım Hikmet (film yönetmeni).

   **Bekleyen 11:**
   - sin-yesilcam'da yalnız “şarkıcı” ya da genel “oyuncu” mesleği olanlar: Barış Manço, Afife Jale, Gönül Yazar, Abdullah Yüce vb.;
   - Emine Sevgi Özdamar (tiyatro yönetmeni);
   - Orhan Gencebay (muz-rock'ta meslek kanıtı yok, tür kanıtı tartışmalı).
4. **Fix C (`relaxNear`)** yalnız staging bankasında açıktır.
   - `src/core/match.js`: birbirine yakın iki cevaptan biri, en fazla 1 düzeltme uzaklıktaki yazım hatasını alabilir. İkinci aday en az `gap` (2) düzeltme uzakta olmalıdır.
   - Varsayılan `CONFIG.fuzzy.relaxNear = false`. Üretim davranışı aynıdır (altın parmak izi aynı).
   - Staging manifesti `matcher: { relaxNear: true }` taşır.
   - `matcherConfig` manifestten **yalnız** bu anahtarı okur. Bir banka dosyası diğer bulanık eşleşme sınırlarını gevşetemez.
   - Fix C'nin tek başına etkisi (üretim bankası, 25.799 sonda): **+896 yazım hatası kabul, 0 kayıp, 0 başka cevaba kayma.**

### Özellikle istenen üç isim (tarayıcıda canlı eşleştiriciyle doğrulandı)

| Giriş | Üretim | Staging |
|---|---|---|
| Şenol Güneş (spor-futbolcu) | known-elsewhere | **ok/exact, Abis** (M4, R6, orta) |
| Senol Gunes | known-elsewhere | ok/folded |
| Mehmet Topuz | miss | **ok/exact, Abis** (M4, R6, orta) |
| Mehmet Topal / Topall / Mehmed Topal / Tobal | ok | ok (Fix C sayesinde; Fix C kapalıyken bu üç yazım hatası belirsiz olurdu) |
| Mehmet Topaz | ok → Topal | **belirsiz** (Topal'a da Topuz'a da 1 harf: doğru davranış, sayılan bedel) |
| Mehmet Topuzz | miss | ok → Topuz |
| Fatma Aliye Topuz / Fatma Aliye (edb-romanci) | miss / known-elsewhere | **ok, Gece Yarısı** (M3, R5, düşük) |
| Aykut Kocaman, Mustafa Denizli, Cengiz Ünder | known-elsewhere / miss | ok/exact |

## 7. Eşleştirme bedeli ve yanlış kabuller

Ölçüm: mevcut her yazım ve sentetik yazım hataları, 25.799 sonda, üretim ile staging karşılaştırması.

| | Sonuç |
|---|---|
| Kaybedilen mevcut yazım | **0** |
| Bulanık eşleşmeyle başka cevaba kayan yazım hatası | **0** |
| Yazım hatasının tam olarak yeni bir cevabın adı olması | 0 |
| Belirsiz hale gelen yazım hatası | **290 (%1,1)** |
| Yeniden kabul edilen yazım hatası | 862 |
| Başka soruların cevapları ve yer adlarıyla yanlış-kabul sondası: mevcut cevaba yeni kabul | **0** |
| Aynı sonda: yeni cevaba bulanık kabul | **0** |
| Aynı sonda: yeni cevaba tam/katlanmış kabul | 510 (homonimler, kasıtlı ve listeli) |

### 290 kayıp yazım hatası

Hepsinin listesi `staging/meta/review.json` → `lostTypos` içindedir.

- **58'i soru içi.** Örnek: Mehmet Topaz, Topal ile Topuz arasında.
- **232'si sorular arası.** Bilinen-varlık koruması tüm sorulara bakar. Yeni eklenen kısa adlar, çoğu yer-antik'teki antik kentler (Ankuva, Adada, Amos…), büyük şehirlerin yazım hatalarına 2 düzeltme yaklaşıyor. Örnekler: “ankraa” (Ankara), “adaana”, “samusn”.
- Bu, tasarımı gereği güvenli taraftır: oyuncu ikinci kez dener.
- Yine de göze batar. Aşağıda açık karar olarak öneriyorum.

## 8. Kalite kontrolü

Karar dosyası: `tools/bank-src/staging-qc.json`. Okunabilir ve geri alınabilir. Yalnız staging'i etkiler.

### Kesin hatalı: bankadan çıkarıldı (5)

Bekleyende `qc-incorrect` nedeniyle durur.

| Soru | Cevap | Neden |
|---|---|---|
| gun-universite | Ankara Sosyal Bilimler Üniversitesi Kuzey Kıbrıs Kampüsü | Kampüs; üstelik KKTC'de, Türkiye'de değil |
| gun-universite | Marmara Üniversitesi İktisadi ve İdari Bilimler Fakültesi | Fakülte |
| gun-universite | İstanbul Üniversitesi Devlet Konservatuvarı | Üniversitenin bir birimi |
| muz-rock | Ahmet Ertegün | Plak şirketi kurucusu ve yapımcı, rock müzisyeni değil |
| tarih-antlasma | Tophane Elçiler Konferansı | Konferans; antlaşma üretmedi |

### Gerçekten belirsiz: bankada kaldı, inceleme listesinde (19)

- **Türk kanalı mı?** Cartoon Network, Disney Channel, Disney Jr., Eurosport 1, Eurosport 2, Eurosport News, FX.
- **Türk teknik direktör mü?**
  - Murat Yakın, Eren Derdiyok: İsviçre–Türkiye çifte vatandaş; Derdiyok daha çok oyuncu.
  - Didier Six: Fransız; Türk adı Dündar Siz.
- **Türk sanatçı / grup mu?** Emina Jahović (muz-pop), Nilüfer Yanya, Altın Gün (muz-rock).
- **Antlaşma mı?** Règlement Organique, Karadeniz Tahıl Girişimi, MARPOL.
- **Savaş mı?** Sakız Adası açıklarında Osmanlı amiral gemisinin yakılması, Köprü Faciası, İpsara'nın İmha Edilmesi.

### Türkçe görünen ad

4.446 yeni cevap taranırken bakılan durumlar:
- İngilizce görünen ad varken Türkçe başlığın bulunması;
- parantez;
- 45 karakterden uzun ad;
- büyük harf;
- yinelenen ad.

| Bulgu | Sonuç |
|---|---|
| İngilizce ad | **Tek gerçek sorun** “Apostille Convention”. Türkçe resmî başlığa çevrildi; İngilizce ad takma ad olarak kaldı. |
| Parantezli ad | 0 |
| Yinelenen ad | 0 |
| Uzun ad | 8. Resmî adlar, kaldı. Biri hatalı listesinde (kampüs). |
| Büyük harf | Yalnız MARPOL (kısaltma). |
| Kaynak etiketi bozuk | Wikidata'da “Engin Benl1i” yazıyor; görünen ad (Engin Benli) zaten doğru. |

### Bekleyen ve belirsiz işaretli kayıtlar (20)

`review.json` → `pendingAmbiguous`: 9 yer/bulanık çakışması ve 11 başka kategoride bilinen kişi. Silinmedi; karar sizde.

## 9. Mevcut değerlerin korunması

- 3.653 mevcut cevabın metni, indeksi, yüzdesi ve takma ad öneki aynı. Kapalı listeler birebir aynı.
- Her mevcut cevap için Klasik ve Deneysel `provider.get` ile oyun içi puan ve kademe aynı. Test: 7.306 karşılaştırma.
- Klasik altın parmak izi: `c43132ef1dd7116e`, değişmedi (3.653 tur + 40 tohumlu oyun).
- Üretim bankasında `matcher` anahtarı yok. `matcherConfig(üretim) === CONFIG`.
- `data/` dizininde değişiklik yok (`git status`).

## 10. Testler ve tarayıcı

### Otomatik testler

| Paket | Sonuç |
|---|---|
| `npm test` | **97/97**. Yeni: 2 eşleştirici testi, 4 kural testi (`tests/stage-rules.test.mjs`), 3 staging testi. Güncellenen staging testleri 9/9. |
| rarity | 50/50 |
| pilot | 49/49 |
| pipeline | 33/33 |
| `check-bank`, üretim / staging | OK / OK |
| `check:rarity` | güncel (0.2.0-exp.3+757699d031da) |

### Staging testlerinin denetledikleri

- Her yeni kademe, kaydedilen M, R ve güven değerlerinden kuralla birebir yeniden üretilir.
- Tavan aşılmaz. Hadal yalnız yüksek güvenle ve model 6 diyorsa gelir.
- Mevcut yazım kaybı ve başka cevaba kayma yoktur.
- Kayıp yazım hatası sayısı özetle aynıdır ve %2'nin altındadır.
- Homonimlerde geçerli tam cevap kazanır.
- QC kararları uygulanmıştır.
- Staging manifesti yalnız `relaxNear` taşır.

### Tarayıcı (Playwright, Chromium)

| Çalıştırma | Sonuç |
|---|---|
| Üretim | Yeni cevaplar reddedilir (“Listemizde yok.”) |
| `?bank=staging` (dev olmadan) | Üretim bankası yüklenir |
| Staging, Klasik | Yeni cevaplar (İlk Adam, Disney Jr.) “tahmini kademe”, Alacakaranlık |
| Staging, Deneysel | 11 Nisan Stadyumu Gece Yarısı; Abdülgani Nablusi Resif |
| Canlı eşleştirici sorgusu | Bölüm 6 tablosu; yalnız dev modunda açılan `nadirDev.matcher` kancasıyla |

Dört çalıştırmada da 0 dış istek, 0 hata.

### Boyut ve zamanlama

| | Ham | gzip |
|---|---|---|
| Staging | 1,16 MB | 121 KB |
| Üretim | 384 KB | 59 KB |

- En büyük soru dizini sin-oyuncu (680 cevap): 163 ms. Soru gösterilmeden, saat başlamadan önce ısıtılır (Görev 5).
- Bir kontrol ortalama 0,9 ms sürer.

## 10a. Bağımsızlık denetimi (commit öncesi)

Soru: ilgisiz adayları eklemek, çıkarmak ya da sıralarını değiştirmek, daha önce atanmış bir staging kademesini değiştiriyor mu?

Denetim gerçek inşa aracıyla yapıldı. `tools/stage-bank.mjs`'ye yalnız bu denetim için `--shuffle=SEED` ve `--drop=K` seçenekleri eklendi.

| Çalıştırma | Ortak cevap | Kademesi ve girdileri (M, R, referans yüzdesi, yüzdelik, güven) birebir aynı | Farklı |
|---|---|---|---|
| Sıra karıştırıldı (`--shuffle=12345`) | 4.446 | 4.446 | **0** |
| Her 7. aday çıkarıldı (`--drop=7`) | 3.810 | 3.810 | **0** |
| Karıştırıldı ve her 3. aday çıkarıldı | 2.950 | 2.950 | **0** |

- Seyreltilmiş inşalarda, tam inşanın dışarıda bıraktığı hiçbir cevap bankaya girmedi.
- Temel inşa iki kez çalıştırıldı; çıktılar bayt düzeyinde aynı (deterministik).
- Bunun nedeni yapısal: M aday başına hesaplanır. R yalnız mevcut cevapların dondurulmuş anlık görüntüsünden okunur. Diğer yeni adaylar hiçbir kademe hesabına girmez.
- Adaylar yalnız **dahil edilmeyi** etkileyebilir (eşleştirici kalite kontrolü). Kademeyi etkilemez.

## 11. Çözülmemiş konular: ileride kalibrasyon için

Bu politika geçicidir; oyun testi için onaylandı. Aşağıdakiler bilinçli olarak açık bırakıldı. Şimdilik yeni bir kapsamlı nadirlik araştırması yapılmayacak.

1. **Düşük güvenli 1.700 cevap Gece Yarısı tavanında yığılıyor.**
   - Yer, doğa, tarih ve mutfak sorularındaki yeni cevapların hepsi bu durumda.
   - Bu kademe bir ölçüm değil, güvenlik tavanıdır: kanıt zayıf, “aşırı nadir” denmiyor.
   - Bu cevaplar arasında ayrım için saha verisi ya da kategoriye özgü bir sinyal gerekir.
2. **4.446 yeni cevaptan yalnız 9'u Hadal'a ulaşıyor.**
   - Hadal için yüksek güven ve modelin kendi Hadal demesi gerekiyor. Gerçekten çok nadir yeni cevaplar şimdilik Abis'te kalıyor olabilir.
   - Kalibrasyon, bu kuralın aşırı temkinli olup olmadığını göstermeli.
3. **Yeni üniversite cevaplarının %97'si Abis.**
   - Çoğu orta güvenli ve tanınırlıkta mevcut listenin altında.
   - Kural tutarlı çalışıyor; sonucun gerçek oyuncu davranışıyla uyumu doğrulanmadı.
4. **Editoryal referans sıralamasına bağımlılık sürüyor.**
   - R, mevcut cevapların editoryal sırasından ve Zipf payından okunuyor. Tanınırlık ile bu sıra arasındaki ilişki birçok soruda zayıf.
   - Editoryal değerler gerçek değildir. R onları ölçü olarak değil, sınırlayıcı bir referans olarak kullanır.
   - Saha verisi geldiğinde R'nin yerini ölçülmüş cevap sıklığı almalı.
5. **290 kayıp yazım hatası sondası, özellikle il adları.**
   - 232'si sorular arası: “ankraa” (Ankara), “adaana”, “samusn” gibi büyük şehir yazım hataları, yeni eklenen kısa antik kent adları yüzünden belirsiz.
   - Olası düzeltme: bilinen-varlık korumasını başka sorulardan gelen adlar için yalnız eşit ya da daha yakın mesafede tetiklemek.
   - Bu ayrıca test edilmesi gereken bir eşleştirici değişikliğidir.
6. **Tanınırlık ile kendiliğinden hatırlama ayrılmalı.**
   - Model *tanınırlığı* ölçüyor (bir adı görünce bilmek). Oyun ise *kendiliğinden hatırlamayı* ve oyuncuların gerçekte verdiği *cevap sıklığını* ödüllendiriyor. Bunlar farklı büyüklüklerdir.
   - Kalibrasyon planı, üçünü ayrı ölçmeli ve ayrı tutmalı.

Ayrıca:
- Şebnem Ferah gibi, ölçülen tanınırlığı sezgiden düşük kalan durumlar (güncel medya sinyali eksik) kalibrasyonda ele alınmalı.
- 19 işaretli kayıt ile bekleyen 20 belirsiz kayıt, üretim kararı öncesinde editör onayı bekliyor.

## 12. Değişen dosyalar (commit edilmedi)

| Dosya | Değişiklik |
|---|---|
| `src/core/match.js` | `relaxNear` (varsayılan kapalı), `matcherConfig` |
| `src/config.js` | `fuzzy.relaxNear: false` |
| `src/main.js` | Eşleştirici ayarı bankanın manifestinden; dev kancası `nadirDev.matcher` / `nadirDev.questions` |
| `tools/stage-bank.mjs` | Politika tabanlı kademe, yeni QC sınıflandırması, homonim kuralı, meslek kanıtı, QC dosyası, `review.json`, `--relax-near` |
| `tools/bank-src/staging-qc.json` | Yeni |
| `tests/match.test.mjs`, `tests/staging.test.mjs` | Güncellendi |
| `tests/stage-rules.test.mjs` | Yeni |
| `staging/bank/*`, `staging/meta/*` | Yeniden üretildi; `review.json` yeni |
| `staging/RAPOR-5.1.md` | Bu rapor |
