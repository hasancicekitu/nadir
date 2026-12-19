# Nadir v0.2 nadirlik motoru: karşılaştırma raporu

Model `0.2.0-exp.1`, veri tarihi 2026-12-18. Ayrıntılı tablolar `node rarity/cli.mjs simulate` ile `rarity/out/karsilastirma.md` dosyasına yeniden üretilir; bu rapordaki sayılar o çıktıdan alındı.

> **Bu rapordaki tüm endeksler ve kademeler deneysel tahmindir.** Hiçbiri oyuncu verisiyle ölçülmedi. Hiçbir değer bankaya yazılmadı ve hiçbir cevap yayımlanmadı.

## 1. Ne çalışıyor

- **Bağımsız değerlendirme.** Her cevap yalnızca kendi sinyalleri ve dondurulmuş model ayarlarıyla değerlendirilir. Liste sırası, havuz büyüklüğü, yüzdelik dilim ya da sıralama kullanılmaz.
- **Dokuz parametre.** Genç kitle, Türkiye görünürlüğü, uluslararası tanınırlık, güncel medya, uzun dönem, sosyal medya ve video, internet ve popüler kültür, yakınlık ve alana özgü sinyal. Hepsi 0–1 arasında, mutlak ölçekte. Ağırlıklar 12 profil için ayrı tanımlı: futbolcu, sporcu, teknik direktör, Yeşilçam, güncel oyuncu, komedyen, Türk müzisyen, yabancı müzisyen, tarihî kişi, marka, film ve profilsiz.
- **Ayrı tutulan kavramlar.** Çıktıda her biri ayrı alandadır:
  - geçerlilik;
  - hedef ve genel tanınırlık endeksi;
  - kendiliğinden hatırlama (ölçülmedi);
  - oyunda gözlenen sıklık (veri yok);
  - tahmini kademe;
  - editör değeri;
  - güven.
- **Eksik veri sıfır sayılmaz.** Eksik parametrenin ağırlığı nokta tahmine girmez. Güveni düşürür ve [alt–üst] aralığını genişletir.
- **Güven tavanı.** Düşük güvenli tahmin en fazla Gece Yarısı, orta güvenli en fazla Abis olabilir. Yetersiz kanıtta tahmin üretilmez.
- **Sürümlü yeniden kalibrasyon.** Akış: öneri dosyası → `diff` → `apply` → `rollback`. Puan tablosu üretimdeki `TIERS` tablosudur ve değişmedi.

## 2. Mevcut ve önerilen kademeler

Toplam 4.883 cevap değerlendirildi: bankadan 3.653, pipeline adaylarından 1.230.

**Banka**
- 516 cevap Wikidata'ya bağlı. Bunlar pilot sondasındaki 15 sorudan geliyor.
- 465 cevaba tahmin üretildi.
- Bağlı olmayan 3.137 cevap için motor **yetersiz kanıt** diyor ve editör değeri geçerli kalıyor. Bu grupta iller, yerler, yemekler, doğa, edebiyat ve nesneler var.

**Tahmin üretilen 465 banka cevabında karşılaştırma**

| | Sayı |
|---|---|
| Aynı kademe | 43 (%9) |
| En çok ±1 kademe fark | 170 (%37) |
| Motor daha **yaygın** görüyor | 403 |
| Motor daha **nadir** görüyor | 19 |
| Ortalama puan (editör → motor) | 76,3 → 36,2 |

**Temel bulgu.** Fark büyük ölçüde bir **düzey farkıdır**, sıra farkı değildir.
- Editör yüzdesi, oyuncuların bir soruya verdiği cevaplar içindeki **paydır**. Bu cevapların ortanca değeri %0,78; cevap sayısı çok olan sorularda pay mekanik olarak küçülür.
- Motor ise **tanınırlığı** ölçer. Tanınan bir isim, çok cevaplı bir soruda yine de seyrek söylenebilir.
- Endeksi kademeye çeviren eşikler (75/60/45/30/15) kalibre edilmedi. Eşikleri ±5 puan kaydırınca 465 tahminin yaklaşık üçte biri (152 ve 155) kademe değiştiriyor.
- Bu yüzden düzeyi doğru eşlemek için oyuncu verisi gerekir. Şimdilik anlamlı karşılaştırma **sıra uyumudur** (ρ).

| Soru | ρ (endeks ~ editör) | Yorum |
|---|---|---|
| tarih-kurtulus, sin-yesilcam | 0,61 | iyi sıra uyumu |
| muz-pop, tarih-kadin, tarih-osmanli-kisi, gun-giyim, sin-komedyen, muz-rap | 0,42–0,50 | orta |
| muz-rock, spor-hoca | 0,32–0,38 | zayıf |
| sin-oyuncu, gun-gida, spor-voleybol, gun-market | 0,04–0,18 | uyum yok |
| spor-futbolcu | 0,00 | uyum yok |

Futbolcularda uyum yok. Editör güncel millî oyuncuların çoğuna Hadal vermiş; sinyaller bunları tanınır gösteriyor (bkz. §4).

## 3. İstenen örnekler

Endeks hedef kitle (genç) içindir. Köşeli parantez, eksik parametreler 0 ya da 1 olsaydı oluşacak aralıktır.

| Cevap | Editör | Endeks | Motor | Güven | Not |
|---|---|---|---|---|---|
| Hakan Şükür | Yüzey 27,66% | 45,8 [43,6–48,6] | Alacakaranlık | orta | Genç pencere vekili 0 (son maç 2008). **Efsane/genç vekil kör noktası** bayrağı. Genel tanınırlık endeksi 54,7. |
| Arda Güler | Resif 12,46% | 69,6 | Resif | yüksek | Editörle aynı. Güncel, genç kitle ve uluslararası katkı. |
| Barış Alper Yılmaz | Hadal 0,43% | 57,6 | Alacakaranlık | yüksek | Wikidata'da millî takım dönemi ve maç sayısı yok; başlangıç yılı doğumdan türetildi. |
| Kerem Aktürkoğlu | Hadal 0,44% | 61,5 | Resif | yüksek | Takipçi sayısı yok, yalnız hesap varlığı var. |
| Orkun Kökçü | Hadal 0,28% | 65,7 | Resif | yüksek | Aynı durum. |

Hakan Şükür ile Arda Güler'in genç kitledeki sırası v2'deki gibi Arda lehine çıkıyor. Ama Hakan Şükür için düşük değer kısmen **ölçüm kör noktasıdır**: etkinlik bitmiş, efsane şöhreti hiçbir açık kaynakta yok. Bu yüzden güveni düşürüldü ve kademesi ihtiyatlı seçildi.

**Diğer gruplar** (tam tablo `karsilastirma.md` §3'te):

- **Türk müzisyenler.**
  - Sagopa Kajmer 78,0 (Yüzey; editör Resif).
  - Sezen Aksu 56,1 (Alacakaranlık; editör Resif).
  - Barış Manço 32,8 (Gece Yarısı; editör Alacakaranlık; kör nokta bayrağı).
  - **Tarkan ve Duman Wikidata'ya bağlanmamış**, bu yüzden yetersiz kanıt.
- **Uluslararası (Grammy, 692 aday).** Hepsi **yetersiz kanıt**. Pipeline yalnızca dil sayısını ve Türkçe madde varlığını taşıyor. Taylor Swift'in noktası 77,1 ama aralığı [27–92], güveni 0,27. Müzik platformu sağlayıcısı olmadan tahmin üretilmez.
- **Yeşilçam.**
  - Kemal Sunal 70,5 (Resif; editör Yüzey).
  - Cüneyt Arkın 76,5 (Yüzey; editör Alacakaranlık).
  - Yeşilçam'da 46 isimden 12'sinde kör nokta bayrağı var: televizyonda tekrar yayın ve internet kültürü ölçülemiyor.
- **Güncel oyuncular.**
  - Haluk Bilginer 80,1 (Yüzey; editör Alacakaranlık).
  - Kıvanç Tatlıtuğ 49,9 (Alacakaranlık; editör Yüzey).
  - Kenan İmirzalıoğlu 43,5 (Alacakaranlık, editörle aynı). Aralık geniş [32,6–57,6], çünkü Wikidata'daki eser tarihleri eksik; v2'de de bilinen sorundu.
- **Pixar (31 aday).** 27'si Alacakaranlık, 3'ü Resif (Ters Yüz 2, Oyuncak Hikâyesi 4 ve 5). Oyuncak Hikâyesi 52,1: 1995 filmi olduğu için genç vekili düşük, kör nokta bayrağı var.
- **Tarihî kişiler.**
  - Mimar Sinan 69,6 (Resif; editör Yüzey).
  - Hürrem Sultan 71,9 (Resif; editör Gece Yarısı). Dizi uyarlaması internet ve popüler kültür parametresine giriyor.
  - Mustafa Kemal ve Sabiha Gökçen düşük güvenli: yalnız iki sinyal var.
- **Markalar.**
  - Ülker 60,6 (düşük güven).
  - Eti yanlış varlığa ("Eti, Çankaya" mahallesi) bağlanmış. Belirsiz eşleşme bayrağı yüzünden yetersiz kanıt; motor hatayı puana çevirmedi.
  - LC Waikiki ve Migros bağlı değil.

## 4. Parametre katkısı, kapsam ve güven

**Katkı.** Ortalama endeks puanı olarak en büyük katkı veren parametreler:

| Profil | En büyük katkılar |
|---|---|
| Futbolcu | uluslararası 7,2; Türkiye 6,8; alan 3,9 |
| Müzisyen | sosyal 16,2; Türkiye 7,9 |
| Yeşilçam | uzun dönem 22,6; alan 17,5 |
| Tarihî kişi | Türkiye 31,5; uluslararası 19,7 |

Tarihî kişide katkı neredeyse yalnızca iki sinyalden geliyor ve güven buna göre düşük.

**Hiç ölçülemeyen kaynaklar:**
- internet ve popüler kültür (tarihî kişilerde ekran uyarlaması dışında);
- Google Trends;
- YouTube istatistikleri;
- müzik platformları;
- Wikimedia sayfa görüntüleme (proje kararıyla kapalı).

**Zayıf kapsam:**

| Alan | Ölçülen oran |
|---|---|
| Futbolcu takipçi sayısı | %14 |
| Voleybol etkinlik dönemi | %38 |
| Marka genç / güncel | %0 (kuruluş yılı yalnız uzun dönemde kullanılıyor: %55) |
| Tarihî kişi genç / uzun dönem / alan | %5 / %0 / %0 |

**Güven dağılımı:**

| Grup | Yüksek | Orta | Düşük | Yetersiz |
|---|---|---|---|---|
| Bağlı banka (516) | 271 | 77 | 117 | 51 |
| Futbolcu adayı (507) | 435 | 66 | 4 | 2 |
| Pixar (31) | 17 | 14 | — | — |
| Grammy (692) | — | — | — | 692 |

**Belirsizlik bayrakları:**

| Bayrak | Sayı |
|---|---|
| Dar kanıt | 806 |
| Doğumdan türetilmiş başlangıç | 620 |
| Çelişen sinyaller | 162 |
| Yalnız hesap varlığı | 122 |
| Efsane kör noktası | 69 |
| Kapanmamış kulüp kaydı | 68 |
| Belirsiz eşleşme | 22 |
| Eski takipçi verisi | 20 |

## 5. Kademe dağılımı

Toplamlar %100'e normalize edilmez.

| Küme | Yüzey | Resif | Alaca | Gece | Abis | Hadal | Yok |
|---|---|---|---|---|---|---|---|
| Banka 465, editör | 11 | 13 | 27 | 64 | 217 | 133 | |
| Banka 465, motor | 38 | 166 | 115 | 104 | 40 | 2 | |
| Futbolcu adayı 507 | 0 | 31 | 30 | 73 | 267 | 104 | 2 |
| Pixar 31 | 0 | 3 | 27 | 1 | 0 | 0 | 0 |
| Grammy 692 | | | | | | | 692 |

## 6. Editör değerlerinden büyük ayrışmalar

Orta ya da yüksek güvenli ve en az 3 kademe farklı 97 cevap var. **Hepsinde motor daha yaygın görüyor.** Başlıca kümeler:

- **Güncel ve yakın dönem millî futbolcular editörde Hadal ya da Abis:** Burak Yılmaz, Nuri Şahin, Cenk Tosun, Merih Demiral, Çağlar Söyüncü, Mert Günok, Kerem Aktürkoğlu, Orkun Kökçü, Uğurcan Çakır.
- **Popüler dizi oyuncuları editörde Hadal ya da Abis:** Hande Erçel, Serenay Sarıkaya, Hazal Kaya, Aras Bulut İynemli, Birce Akalay, Barış Arduç.
- **Dizilerle bilinen Osmanlı kadınları:** Nurbanu Sultan, Mihrimah Sultan.

Bunlar ya editörün "pay" mantığından ya da gerçek bir değer hatasından kaynaklanıyor. Hangisi olduğunu yalnızca oyuncu verisi ayırabilir. Motorun önizlediği 152 değişiklik (yüksek güven, ≥2 kademe) **uygulanmadı**.

## 7. Kararlılık testleri (23/23 test geçti)

Temel küme 516 bağlı banka cevabı. Aşağıdaki her testte sonucu değişen mevcut cevap sayısı **0**:

| Test | Değişen |
|---|---|
| +5, +20, +100, +1.000 cevap ekleme | 0 |
| 5 farklı sıra karıştırma | 0 |
| Parti boyu 1 / 7 / 100 / hepsi | 0 |

Diğer testler:
- Eksik veri, çelişen sinyal, profil katsayıları, güven tavanı.
- Mevcut değerin korunması.
- Öneri → uygula → geri al ve bozuk ya da bayat önerinin reddi.
- `rarity/` dışına yazmanın reddi.
- Simülasyonun iki kez aynı çıktıyı vermesi.
- `src`, `data`, `tools`, `tests`, `pilot` ve pipeline kodunun karmasının değişmemesi.

**Katsayı duyarlılığı.** Bu bir kararlılık şartı değil; deneysel katsayıların ne kadar önemli olduğunu gösterir.
- Ağırlıklar ±%50 rastgele değiştirilince tahminlerin %16'sı kademe değiştiriyor.
- Eşikler ±5 puan kaydırılınca yaklaşık üçte biri değiştiriyor.
- Yani **eşikler ağırlıklardan daha belirleyici**, ve ilk kalibre edilmesi gereken şey eşikler.

## 8. Haksız olabilecek örnekler

1. **Kolay cevaba yüksek puan.** Editörün Abis ya da Hadal verdiği ama motorun Yüzey ya da Resif gördüğü 66 cevap var. Örnekler: Filiz Akın, Sadri Alışık, Müjde Ar, Yılmaz Güney, Mihrimah Sultan, güncel millî oyuncular.
2. **Efsanelere düşük tanınırlık (69 cevap).** Etkinliği 2012'den önce bitmiş geniş şöhretler: Kemal Sunal, Türkan Şoray, Zeki Müren, Orhan Gencebay, Hakan Şükür. Genç vekili bunları göremiyor. Güven düşürüldü ama tahmin yine de düşük kalabilir.
3. **Aktif ama görünürlüğü düşük oyuncular.** Alt ligde hâlâ kayıtlı görünen bazı adaylar Resif'e çıkıyor: Kerim Frei, Sercan Sararer, Tarık Çamdal. Lig düzeyi ya da süre alma sinyali yok. Açık kulüp dönemini 0,6 ile çarpmak ve tek kaynak ailesine %40 tavan koymak etkiyi azalttı ama gidermedi.
4. **Wikidata boşlukları yüzünden haksızlık.**
   - Barış Alper Yılmaz: millî takım dönemi eksik.
   - Kenan İmirzalıoğlu ve Cansu Dere: eser tarihleri eksik.
   - 68 "kapanmamış kulüp kaydı" bayrağı. Bunlardan bazıları gerçekten aktif olabilir, örn. Eda Erdem.
5. **Veri olmadığı için hiç tahmin alamayan 820 profilli cevap.** Tüm Grammy adayları ve çoğu marka bu gruptadır, ayrıca profilsiz 3.137 banka cevabı var. Motor bunlara nadirlik ödülü **vermez**; değer editörde kalır.

## 9. Deneysel tahmin ile ölçülmüş oyuncu verisi

| Nicelik | Durum |
|---|---|
| Tanınırlık endeksi (hedef / genel) | Deneysel tahmin: Wikidata, Türkçe Vikipedi varlığı, takipçi anlık görüntüsü, ekran uyarlaması |
| Tahmini kademe | Deneysel; yayımlanmaz, puanlamaya girmez |
| Kendiliğinden hatırlama | Ölçülmedi |
| Oyunda gözlenen cevap sıklığı | **0 ölçüm.** Format hazır: `rarity/observed/<soru>.json` |
| Editör yüzdesi | Korunuyor; etkin değer = editör (uygulanmış kalibrasyon yok) |

**Oyuncu verisiyle kalibrasyon (anket gerekmez).** Bir sorunun tur sayıları geldiğinde motor her cevap için gözlenen payı ve %95 güven aralığını raporlar. `propose observed` yalnızca ≥200 turda ve aralık tamamen başka bir kademedeyse değişiklik önerir. Öneri insan onayıyla `apply` edilir ve `rollback` ile geri alınır.

## 10. Sonraki adım önerisi

Bu adımlar araştırma değil, mevcut altyapıyla yapılır:

1. Eşikleri soru bazında ilk gerçek tur verileriyle sabitlemek.
2. Grammy ve markalar için ücretsiz bir müzik platformu ya da sosyal sağlayıcı eklemek (sağlayıcı yuvası hazır).
3. Tarkan, Duman, LC Waikiki ve Migros gibi bağlanmamış büyük isimleri ve Eti'nin yanlış eşleşmesini elle düzeltmek.
