# Hedef kitle kalibrasyon planı (araştırma aşaması)

> **Ürün kararı (2026-12-18):** 750 katılımcılı profesyonel anket **isteğe bağlı, ileride yapılabilecek bir araştırma girişimidir.** Geliştirmenin ön koşulu değildir. Karar günlüğü: `pilot/product-decisions.md`.

> **Güncelleme:** 1. aşamanın uygulama ayrıntıları için `pilot/out/field-survey-spec.md` geçerlidir. Alan blokları, alana özgü doğrulama, Yeşilçam ve Kurtuluş'un 1. aşamaya alınması ve uluslararası sporun 2. aşamaya bırakılması o belgede bu planın yerine geçer.

Tarih: 2026-12-18. Durum: **1. aşama ilke olarak onaylandı.** Model uygulanmadı. Bu belgeyle birlikte üretim kodu, üretim verisi ve banka değişmedi; cevap eklenmedi ve çıkarılmadı.

Dayandığı belgeler:

- `pilot/out/rarity-model-proposal-v2.md`: onaylanan kavramsal yön. F, R_target, R_public ve önem ayrı tutulur; çapalı ilke korunur.
- `pilot/out/recognition-tables.md`: gençlik ve görünürlük ölçümleri.
- `pilot/out/calibration-items.md` / `.json`: bu planın taslak madde seti ve kesinlik tabloları. Bunları `node pilot/tools/calibration-design.mjs` üretir (salt okuma, tohum 1812).

> Bu belgedeki katılımcı sayıları ve yaş dağılımları **araştırma önerileridir**. Her biri, `calibration-items.md` içindeki kesinlik hesaplarına dayanır. Değişmez şartlar değildir. Bütçe, panel firmasının ulaşabildiği kitle ve soft launch sonuçları bu sayıları değiştirebilir. Değişirse hangi kesinliğin kaybedildiği aynı tablolardan okunur.

---

## 0. Kalibrasyon neyi ölçer, neyi ölçmez

| Nicelik | Tanım | Kaynağı | Puanı etkiler mi? |
| --- | --- | --- | --- |
| **F** (sıklık) | Nadir oyuncularının bu soruda bu cevabı verme oranı (sunulan tur başına) | İleride oyun verisi; şimdilik panel ve model tahmini | **Evet. Puanlanan tek nicelik.** |
| **R_target** (gençlik tanıması) | 18–24 yaş Türkiye internet kullanıcılarının adı tanıma oranı | Panel (tanıma görevi) | Hayır. F'nin ön tahminine girdi olur. |
| **R_public** (genel tanınma) | Yetişkin nüfusun tanıma oranı | Panel referans grubu (25+) | Hayır. Karşılaştırma ve önem tartışması içindir. |
| **Hatırlama payı** | "Aklına ilk gelen" cevabın payı | Panel (serbest hatırlama görevi) | Hayır. F'nin en yakın panel karşılığıdır ve önsel olarak kullanılır. |
| **Önem** | Tarihî/kültürel ağırlık | Editoryal alan | **Hiçbir zaman.** Ayrı alandır (bkz. §8). |

Panelin iki ayrı işi vardır:

1. **Medya ve gençlik endeksini doğrulamak.** v2'deki L/C/G/S/M boyutları, gerçek gençlerin tanıma ve hatırlamasını ne kadar iyi sıralıyor? Kalibrasyon kapısı (ρ < 0,4 ise toplu otomatik puanlama kapalı) hangi gruplarda açılabilir?
2. **Yeni cevaplar için bir F önseli üretmek.** Oyun verisi birikene kadar, yeni adaylara verilecek başlangıç sıklığını panel hatırlamasına ve tanımaya dayandırmak.

Panel **mevcut cevapların puanını değiştirmez** (§7).

---

## 1. Yöntem: anket / panel tasarımı

### 1.1 Biçim

Mobil öncelikli çevrimiçi anket. Hedef süre ~18–20 dakika (soft launch'ta ölçülür). Örnekleme kotalı bir **çevrimiçi erişim paneli** önerilir: Türkiye'de çalışan bir panel firması, yaş × cinsiyet × bölge kotalarıyla. Sosyal medya duyurusu ya da Nadir'in kendi kullanıcıları ilk aşamada **ana örnek olarak kullanılmaz**, çünkü öz-seçim yanlılığı taşırlar (trivia meraklıları tanımayı şişirir). Kendi oyuncularımızdan oluşan küçük bir kol, ileride "oyuncu tabanı ile genel gençlik farkı" ölçmek için ayrıca eklenebilir (§6.4).

### 1.2 Akış (sıra önemlidir)

1. **Onay ve tarama** (1 dk). KVKK aydınlatma metni ve açık rıza; yaş (tam yıl); il.
   - İlk aşama **yalnız 18+** katılımcı alır. 13–17 yaş veli onayı gerektirir ve ayrı bir etik/hukuki değerlendirmeyle ikinci aşamaya bırakılır.
2. **Serbest hatırlama** (6–7 dk). Hiçbir ad gösterilmeden önce yapılır.
   - Gruplardan gelen 8 soru, katılımcıya rastgele sırayla sorulur. Örnek: "Türk milli takımında oynamış bir futbolcu söyle."
   - Her soru için: ilk cevap kutusu (zorunlu değil; "aklıma gelmiyor" seçeneği var), ardından "başka?" diye en çok 3 ek kutu.
   - Süre sınırı yok. Yanıt süresi kaydedilir, analizde 25 sn üstü işaretlenir.
   - **Bu, oyunun kendisine en yakın görevdir.** İlk cevap payı, F'nin panel karşılığıdır.
   - İlk aşamada otomatik tamamlama ve yazım önerisi **yoktur**, çünkü öneri listesi hatırlamayı yönlendirir. Yazım farkları sonradan üretimdeki eşleştiriciyle (A+B + takma adlar) **çevrimdışı** eşlenir. Eşleşmeyen cevaplar elle kodlanır.
3. **Tanıma** (8–9 dk). Katılımcı başına 80 ad (§3, §5).
   - Her ad tek tek, yalnız yazıyla gösterilir. Fotoğraf yoktur, çünkü fotoğraf yüz tanımayı ölçer, oyun ise ad hatırlamayı ister.
   - Üç seçenek:
     - "Kim/ne olduğunu biliyorum"
     - "Adını duydum ama kim olduğunu bilmiyorum"
     - "Hiç duymadım"
   - "Biliyorum" diyenlerin bir alt kümesine (madde başına ~%30 olasılıkla) **doğrulama sorusu** sorulur: "Hangi alanda?" 5 seçenekli; doğru alan + 3 makul çeldirici + "emin değilim". Böylece "biliyorum" beyanının ne kadarının gerçek bilgi olduğu ölçülür.
   - Ad sırası katılımcı başına rastgeledir. Grup blokları da karışıktır, yani futbol adları arka arkaya gelmez.
4. **Dikkat kontrolleri.** Tanıma bölümüne 2 talimatlı madde eklenir ("bu satırda 'hiç duymadım'ı seçin"). Uydurma adlar (§5.4) ayrıca aşırı beyanı ölçer.
5. **Profil** (2 dk).
   - Cinsiyet, eğitim durumu (öğrenci/çalışan dahil), il büyüklüğü.
   - Günlük medya alışkanlıkları: TV dizisi, YouTube, TikTok, Instagram, X, Twitch, Spotify; her biri için "hiç / haftada birkaç kez / her gün".
   - Futbol ilgisi ve tuttuğu takım (isteğe bağlı), trivia/bilgi yarışması ilgisi.
   - Ad, e-posta veya telefon **toplanmaz**; teşvik ödemesini panel firması kendi kimlikleriyle yapar.

### 1.3 Ölçüler ve yanlılık düzeltmesi

- **Tanıma oranı (ham)** = "biliyorum" + "duydum".
- **Bilinçli tanıma** = "biliyorum". Doğrulama sorusunda yanlış alan seçilenler düşülür (alt kümeden tahmin edilen doğruluk oranıyla çarpılarak).
- **Aşırı beyan düzeltmesi.** Kişi başına uydurma adlarda yanlış alarm oranı FA hesaplanır. Grup düzeyinde düzeltilmiş tanıma = (H − FA)/(1 − FA) (klasik tahmin düzeltmesi). Duyarlılık analizi için d′ ayrıca raporlanır.
  - FA > %50 olan katılımcılar ana analizden çıkarılır, ama sayıları raporlanır.
- **Hatırlama payı.** İlk cevap payı ve "herhangi bir sırada anılma" payı ayrı ayrı hesaplanır.
- **Ağırlıklandırma.** Sonuçlar TÜİK yaş × cinsiyet × bölge dağılımına göre ağırlıklandırılır (raking). Ağırlıklı ve ağırlıksız sonuçlar yan yana verilir. İleride oyun verisi gelince, ağırlıklar oyuncu tabanının demografisine göre yeniden ayarlanabilir (§6.4).

### 1.4 Etik ve veri

- KVKK uyumlu aydınlatma ve açık rıza; veri minimizasyonu (doğum yılı yerine yaş, il yerine bölge saklanabilir).
- Ham yanıtlar `pilot/` dışına ve depoya **konmaz**. Depoya yalnız madde düzeyinde toplulaştırılmış sonuçlar girer. Hiçbir hücre 10 kişiden azını temsil etmez.
- Serbest metin yanıtlarında kişisel veri (ör. katılımcının kendi adı) çıkarılır.

---

## 2. Katılımcı sayısı ve yaş dağılımı (araştırma önerisi)

### 2.1 Dayanak: kesinlik tabloları (`calibration-items.md`)

Tasarım: 235 madde, kişi başına 80 madde gösterimi. Her madde katılımcıların yaklaşık üçte birine gösterilir.

**Tanıma oranı, madde başına %95 güven aralığı (±puan):**

| Çekirdek 18–24 n | Madde başına gösterim | p=%50 | p=%20 | p=%5 |
| --- | --- | --- | --- | --- |
| 300 | 102 | 9,7 | 7,8 | 4,2 |
| 450 | 153 | 7,9 | 6,3 | 3,5 |
| **600** | **204** | **6,9** | **5,5** | **3,0** |
| 900 | 306 | 5,6 | 4,5 | 2,4 |
| 1200 | 408 | 4,9 | 3,9 | 2,1 |

**Serbest hatırlama ilk cevap payı (her soruyu herkes görür):**

| Çekirdek n | pay %30 | %10 | %5 | %2 | %0,5 | %0,5'te beklenen kişi |
| --- | --- | --- | --- | --- | --- | --- |
| 300 | ±5,2 | ±3,4 | ±2,5 | ±1,6 | ±0,8 | 1,5 |
| 450 | ±4,2 | ±2,8 | ±2,0 | ±1,3 | ±0,7 | 2,3 |
| **600** | **±3,7** | **±2,4** | **±1,7** | **±1,1** | **±0,6** | **3** |
| 900 | ±3,0 | ±2,0 | ±1,4 | ±0,9 | ±0,5 | 4,5 |

**Yaş grupları arası tanıma farkı, saptanabilir en küçük fark (%80 güç):**

| Çekirdek | Referans | Tek madde | 40 maddelik grup toplamı |
| --- | --- | --- | --- |
| 300 | 150 | 24 puan | 3,8 puan |
| 450 | 150 | 22,6 | 3,6 |
| **600** | **200** | **19,6** | **3,1** |
| 900 | 300 | 16,0 | 2,5 |

### 2.2 Bu tablolardan çıkan sonuçlar

1. **Tanıma sıralaması için n≈450–600 yeterli.** ±7–8 puanlık madde aralığı, "çoğunluk tanıyor / azınlık tanıyor / neredeyse kimse" ayrımını güvenle yapar. Bu da endeksin Spearman doğrulaması için gereken çözünürlüktür. n=900'ün üstünde kazanç azalır: aralık yalnız ~1,3 puan daralır, maliyet %50 artar.
2. **Hatırlama ile Yüzey/Resif/Alacakaranlık (≥5%) ayrılabilir, Abis ile Hadal ayrılamaz.** %0,5'te 600 kişide beklenen kişi sayısı 3'tür. Tek bir cevap için "%0,3 mü, %1,2 mi" sorusunu hiçbir makul panel cevaplayamaz. **Bu ayrım oyun verisinin işidir** (§6). Panel, kuyrukta yalnız "küme düzeyinde" bilgi verir: kuyruktaki 16 cevabın toplam payı ve tanıma oranı.
3. **Tek madde için yaş karşılaştırması zayıf, grup düzeyinde güçlü.** Arda Güler ile Hakan Şükür arasındaki yaş eğimi, tek madde olarak ancak ~20 puanlık farkta görünür. "Yüksek G'li maddelerde yaş eğimi daha mı büyük?" gibi grup hipotezleri ise ~3 puanlık farkı yakalar. Hipotezler bu yüzden grup düzeyinde kurulur (§10.3).

### 2.3 Önerilen dağılım (ilk aşama)

| Katman | Yaş | Önerilen n | Neden |
| --- | --- | --- | --- |
| Çekirdek A | 18–20 | 150–200 | Hedef kitlenin en genç yetişkin dilimi. 13–17'ye en yakın vekil. |
| Çekirdek B | 21–24 | 300–400 | Hedef kitlenin ana gövdesi. |
| **Çekirdek toplam** | **18–24** | **450–600** | Tanıma ±7–8, hatırlama %10'da ±2,4–2,8. |
| Referans | 25–34 | 150–200 | Yaş eğimini görmek ve R_public'e ilk yaklaşım için. Grup hipotezlerinde ~3–4 puanlık güç. |
| İsteğe bağlı | 35–54 | ~100 | Yalnız R_public ve "önem ≠ tanınma" ayrımını göstermek için. İlk aşamada gerekli değil. |

- **Toplam tamamlanmış anket: ~600–800.** Soft launch ve elemeler için brüt hedef %10–15 yüksek tutulur.
- Kotalar: her yaş katmanında cinsiyet ~%50/50 (±5); bölge en az 5 NUTS-1 grubu (İstanbul, Batı, Orta Anadolu, Karadeniz, Doğu/Güneydoğu), Türkiye nüfus payına ±5 puan.
- **13–17 yaş** ikinci aşamaya bırakılır. Nadir'in hedefi gençse bu dilim önemlidir. Ancak veli onaylı panel hem pahalıdır hem ayrı etik değerlendirme ister. İlk aşamanın 18–20 dilimi, 13–17 için en yakın vekildir; ikinci aşamada 13–17'nin 18–20'den farkı ölçülür.

---

## 3. Grup ve madde türleri

Taslak madde seti 8 grup ve 235 maddedir (`calibration-items.md`):

| Grup | Öncelik | Serbest hatırlama sorusu | Bankadan mevcut | Yeni aday (havuz) | Uydurma |
| --- | --- | --- | --- | --- | --- |
| Türk futbolu | 1 | Türk milli takımında oynamış bir futbolcu söyle. | 16 | 12 (689) | 4 |
| Güncel sinema ve dizi | 1 | Günümüz Türk dizi ya da film oyuncusu söyle. | 16 | 12 (789) | 4 |
| Müzik | 1 | Bir Türk pop şarkıcısı söyle. | 20 | 12 (176) | 4 |
| Tarihî kişiler | 1 | Padişah olmayan ünlü bir Osmanlı söyle. | 16 | 12 (2193) | 4 |
| İnternet kültürü | 2 | Bir Türk YouTuber'ı, yayıncı ya da sosyal medya fenomeni söyle. *(bankada yok)* | 0 | 12 (70) | 3 |
| Gündelik kültür | 2 | Bir Türk gıda ya da içecek markası söyle. | 20 | 0 (havuz yok) | 0 → elle |
| Yeşilçam | 3 | Bir Yeşilçam oyuncusu söyle. | 16 | 12 (255) | 4 |
| Uluslararası spor | 3 | Yabancı bir sporcu söyle (her dal). *(bankada yok)* | 20 | 12 (8226) | 4 |

Notlar:

- **Türk futbolu** yalnız Türkiye A Millî Erkek Takımı'nda oynamış oyuncularla sınırlıdır (önceki kararla uyumlu).
- **Müzik:** pop ve rap birlikte örneklenir (`muz-pop`, `muz-rap`). Hatırlama sorusu pop sorusudur; rap tanıması tanıma bölümünden gelir.
- **İnternet kültürü:** bankada sorusu yok. Hatırlama sorusu yeni bir sorudur. Bu bir **keşif** bloğudur ve soru eklenmesi anlamına gelmez.
- **Uluslararası spor:** mevcut cevaplar `spor-nba` ve `spor-olimpiyat`'tan gelir. Aday havuzu futbol, basketbol, tenis ve F1'den Türk olmayan sporculardır. Kadın sporcular burada **dahildir**, çünkü kadın futbolu kısıtı yalnız Türk millî erkek takımı sorusu içindir.
- **Gündelik kültür:** Wikidata'da anlamlı bir marka havuzu yok. Bu yüzden mevcut 20 cevap tanınma ile ölçülür, yeni adaylar serbest hatırlamadan çıkar (§5.3). Uydurma markalar elle yazılır (§5.4).

---

## 4. Mevcut cevaplar ve yeni adaylar

Her grupta iki tür ad vardır:

**Mevcut cevaplar** (bankadan).

- Her **mevcut kademeden eşit sayıda** seçilir: grup başına kademe başına 4 hedef. Az cevabı olan kademelerde mevcut olanın tamamı alınır.
- Ünlü cevaplar fazla temsil edilmez: Yüzey/Resif 1–2 cevap, Abis/Hadal 4'er cevap.
- Bilinçli olarak dahil edilen "çatışma" örnekleri:
  - Hakan Şükür (Yüzey, %27,66; gençlik sırası 32) ile Arda Güler (Resif, %12,46; gençlik sırası 13);
  - Okan Buruk (Hadal, ama gençlik sırası 12);
  - Burak Yılmaz (Abis, gençlik sırası 2).
- Bu maddeler, v2'nin "editoryal değer ile gençlik sinyali çelişiyor" bulgusunu doğrudan sınar.

**Yeni adaylar** (bankada olmayan).

- Pilot aday dosyalarından ve Wikidata sorgularından gelir. Bankadaki yazımlar çıkarılmıştır.
- Grup başına 12 aday, **4 katmandan** 3'er: görünürlük sinyalinin alt, orta ve üst üçte biri, ayrıca en üst %2 ("zirve").
- Katman içinde seçim **rastgeledir** (tohum 1812). Seçimi hiç kimse elle yapmamıştır.

**Adaylar banka önerisi değildir.** Panel, adayların tanınma ve hatırlanmasını ölçer; ölçüm sonucunda hiçbir ad bankaya otomatik girmez. Eklemeler ayrı bir aday inceleme sürecinde, ayrı onayla yapılır (bkz. içerik hattı mimarisi).

**Sahaya çıkmadan önce elle kontrol gereken maddeler** (örnekler; tam liste `calibration-items.md`):

- **Belirsiz ya da tanımlayıcı ekli etiketler.**
  - "Mehmet Ali" (tarih): çok anlamlı.
  - "Mikael Nilsson (1978 doğumlu futbolcu)": parantez çıkarılmalı. Parantezsiz hali de belirsizdir, değiştirilmesi gerekebilir.
  - "Emir" (müzik): tek kelime, çok anlamlı.
- **Gruba uymayan ya da alan dışı görünen adlar.**
  - "Şahin Kolonya" (tarih): marka/şirket kurucusu karışıklığı.
  - "Nazan Eckes", "Burcu Esmersoy" (sinema): sunucu/model.
  - "Ayşe Nene", "Dario Moreno" (Yeşilçam): kenar örnekler.
  - "Eleftherios Venizelos", "Andranik Ozanyan" ("ünlü bir Osmanlı" sorusunun çerçevesi tartışmalı).
  - Bunlar ya çıkarılır ya da aynı katmandan yeni bir rastgele çekilişle değiştirilir. Değişiklikler ön kayıt notuna yazılır.
- **Uydurma adlar.** Tümü elle kontrol edilir (§5.4).

---

## 5. Yanlılığı önlemek: yalnız ünlü adları göstermemek

Panel yalnız tanıdık adları gösterirse üç hata oluşur:

1. **Tavan etkisi.** Her şey "tanınıyor" çıkar, endeksin kuyruktaki ayrım gücü ölçülemez.
2. **Seçim yanlılığı.** Doğrulama yalnız endeksin zaten iyi bildiği bölgede yapılır.
3. **Hazırlama (priming).** Ünlü ad listesi, sonraki hatırlama cevaplarını yönlendirir.

Planda alınan önlemler:

### 5.1 Tasarım düzeyinde

- **Kademe başına eşit kota.** Mevcut cevaplarda her kademeden aynı sayıda ad, kuyruk dahil.
- **Görünürlük katmanlı aday seçimi.** Adaylar endeks puanına göre değil, **ham görünürlük sinyalinin üçte birliklerine** göre katmanlanır. Her katmandan rastgele seçilir. Düşük katman, kimsenin tanımadığı adları bilerek içerir; bunlar endeksin "tanınmayacak" tahminini sınamak için gereklidir.
- **Zirve katmanı, ama yalnız %25.** Tanıdık adların da olması gerekir (aksi halde tersine bir taban etkisi olur), fakat bunlar setin küçük bir payıdır.
- **Aday havuzlarının sitelink eşiği düşük tutuldu.** Uluslararası sporda eşik 90'dan 25'e indirildi. Böylece havuz yalnız süperstarlardan oluşmaz.

### 5.2 Uygulama düzeyinde

- **Hatırlama, tanımadan önce gelir.** Hiçbir ad gösterilmeden önce serbest hatırlama tamamlanır. Geri dönüp düzeltme kapalıdır.
- **Rastgele sıra ve karışık bloklar.** Madde sırası katılımcı başına rastgeledir. Aynı gruptan adlar arka arkaya gelmez.
- **Planlı eksiklik (planned missingness).** Her katılımcı 235 maddenin 80'ini görür. Blok tasarımında her madde çiftinin birlikte görünme olasılığı yaklaşık eşittir.
  - Yaklaşık 10 **ortak çapa madde** herkese gösterilir: her gruptan bir mevcut ve bir uydurma. Böylece bloklar arası kalibrasyon yapılabilir.
- **Kademe, puan ve popülerlik bilgisi asla gösterilmez.** Katılımcı bir "oyun" değil "tanıyor musun" anketi görür. Nadir adı anket başlığında bulunmaz; çalışma "Türk popüler kültürü üzerine bir anket" olarak tanıtılır. Marka etkisi bu şekilde önlenir.

### 5.3 Serbest hatırlama: listede olmayanı keşfetmek

Serbest hatırlama, hiçbir listeye bağlı olmayan tek veridir. Bankada ya da aday havuzunda olmayan ama gençlerin söylediği adlar burada ortaya çıkar. Bu, özellikle iki grup için **birincil aday kaynağıdır**:

- **İnternet kültürü:** Wikidata havuzu 70 kişi, çoğu 0–7 sitelink; yani zayıf.
- **Gündelik kültür:** marka havuzu yok.

Bu gruplarda panelin ilk çıktısı, "gençlerin kendiliğinden söylediği adlar listesi"dir. Bu liste ikinci aşamada tanıma maddelerine dönüşür.

### 5.4 Uydurma adlar (foil)

Gerçekte olmayan ama makul görünen adlar, "tanıyorum" deme eğilimini (aşırı beyan) ölçer.

- Taslakta grup başına 3–4 olmak üzere 27 uydurma ad üretildi. Kurallar:
  - Yalnız düşük görünürlüklü gerçek adların parçalarından oluşur.
  - Banka cevaplarında ya da yüksek görünürlüklü adlarda geçen hiçbir kelimeyi içermez. Bu kural, "Andrés Pogba", "Turgut Sunal" gibi ilk denemelerdeki sızıntıları engellemek için eklendi.
  - Ad ve soyad tekrarı yoktur.
  - Wikidata'da insan etiketi olarak karşılığı yoktur.
- **Elle kontrol şarttır.** Örnekler:
  - "Ayfer Kovi", Türk millî erkek futbolcusu için kadın adıdır ve değiştirilmelidir.
  - "Diren Krause" ile "Resul Krause" aynı soyadını paylaşıyor; ikisinden biri değiştirilmelidir.
  - Kontrol edilecekler: gerçek bir kişi mi (Google ve sosyal medya araması, araştırmacının kendi tarayıcısıyla), grubun cinsiyet ve köken dağılımına uygun mu, yanlışlıkla ünlü birine benziyor mu?
- Gündelik kültür için uydurma marka adları elle yazılır (3–4 adet) ve aynı kontrol uygulanır.

### 5.5 Örneklem yanlılığı

- Panel üyeleri anket doldurmaya alışkındır ve ortalamadan daha "çevrimiçidir". Bu durum internet kültürü tanımasını yukarı çekebilir.
- Bu etki **düzeltilemez, yalnız raporlanır**. İlk aşamanın amacı mutlak düzey değil, **sıralama ve endeks doğrulamasıdır**; sıralama bu yanlılıktan daha az etkilenir.
- Medya alışkanlığı soruları, alt grup analizine imkân verir.

---

## 6. Oyun verisinin panel sonuçlarıyla birleştirilmesi

### 6.1 Temel ilke

**F, oyunda ölçülen sıklıktır.** Panel ve model yalnız **önsel** (prior) sağlar. Oyun verisi biriktikçe önselin ağırlığı azalır. Paydanın tanımı, v1/v2'deki gibi, **o soruda sunulan tur sayısıdır** (cevap veren sayısı değil).

### 6.2 Önsel ve güncelleme

Yeni bir cevap c için, bir soru q'da:

- **Önsel ortalama f₀(c):**
  1. Panel hatırlama payı ölçüldüyse ve n'si yeterliyse, o kullanılır (tasarım etkisi indirimiyle, §6.3).
  2. Yoksa panelle kalibre edilmiş endeksten tahmin kullanılır (kalibrasyon kapısı açık gruplarda).
  3. Yoksa, kapı kapalıysa, cevap otomatik puanlanmaz ve elle inceleme kuyruğuna gider.
- **Önsel ağırlık k₀:** v1'deki k=200 sözde tur, kaynağa göre ayarlanır.
  - Panel hatırlaması: k₀ = min(200, n_etkin / 2), panelle oyun arasındaki görev farkı nedeniyle yarıya indirilir.
  - Endeks tahmini: k₀ = 50–100.
- **Güncelleme:** f̂ = (k₀·f₀ + seçilme_sayısı) / (k₀ + sunulan_tur). Kademe değişimi histerezisle yapılır (v1).
- **Gerekli tur sayısı** (oyun verisinin ne zaman kendi başına yeterli olacağı; %95 güven aralığı):

  | F düzeyi | İstenen kesinlik | Gerekli tur (soru başına) |
  | --- | --- | --- |
  | %20 (Yüzey sınırı) | ±3 puan | ~680 |
  | %10 (Resif) | ±2 | ~860 |
  | %5 (Alacakaranlık) | ±1 | ~1.800 |
  | %2 (Gece Yarısı) | ±0,5 | ~3.000 |
  | %0,5 (Abis/Hadal sınırı) | ±0,2 | ~4.800 |

  Abis/Hadal ayrımı için soru başına ~5.000 tur gerekir. Bu sayıya ulaşmayan sorularda kuyruk tahmini önsele dayanmaya devam eder. Bu sınırlama açıkça raporlanır.

### 6.3 Panel ile oyun neden aynı şeyi ölçmez

| Fark | Etkisi | Ele alınışı |
| --- | --- | --- |
| **Stratejik davranış.** Oyuncular puan için bilerek nadir cevap arar. | Oyun F'si baş cevaplarda panelden düşük, kuyrukta yüksek çıkar. | Panel "doğal hatırlama" çapası olarak saklanır. Oyunda ilk 3 sn içindeki "refleks" cevaplar ayrıca izlenir. Panel ile oyun arasındaki sistematik fark, soru türüne göre bir "strateji kayması" olarak modellenir ve raporlanır. Mevcut puanlara otomatik uygulanmaz. |
| **Oyuncu tabanı ≠ genel gençlik.** | Trivia meraklıları kuyruğu daha iyi bilir. | Oyun içi isteğe bağlı yaş sorusuyla (ileride, onaylı) oyuncu tabanı yaş dağılımı ölçülür. Panel bu dağılıma yeniden ağırlıklandırılır. |
| **Yazım ve eşleştirme.** Oyunda eşleştirici hemen çalışır, panelde sonradan uygulanır. | Küçük fark. | Panel cevapları aynı üretim eşleştiricisiyle çevrimdışı eşlenir. Eşleşmeyenler elle kodlanır ve bu oran raporlanır. |
| **Tekrar oynama ve öğrenme.** Oyuncular cevapları zamanla öğrenir. | Zamanla kayma. | F zaman pencereli izlenir (v1 izleme). |

Panel tasarım etkisi (ağırlıklandırma kaynaklı) için n_etkin = n / (1 + CV²(ağırlık)) kullanılır.

### 6.4 Doğrulama döngüsü

Oyun verisi yeterli düzeye ulaştığında (yukarıdaki tablo), aynı cevaplar için panel önseli ile oyun F'si karşılaştırılır:

- **Sıralama uyumu:** soru içinde Spearman ρ.
- **Kalibrasyon eğimi.**
- **Strateji kayması:** baş ve kuyrukta ortalama fark.

Bu karşılaştırma, bir sonraki dalgada önsel ağırlığı k₀'ın ve endeks ağırlıklarının nasıl ayarlanacağını belirler.

---

## 7. Çapalı ilke korunur

- Panel sonuçları, oyun verisi ve endeks güncellemeleri **mevcut cevapların değerlerini ya da kademelerini otomatik olarak değiştirmez.**
- **Yeni cevap eklemek** mevcut cevapların F'sini değiştirmez. Normalizasyon yoktur. Yeni cevap kendi önseliyle girer.
- Mevcut bir değerin değişmesinin **tek yolu, sürümlü bir "yeniden kalibrasyon olayı"dır.** Bu olayın unsurları:
  1. değişiklik öneren fark raporu (eski/yeni F, eski/yeni kademe, gerekçe, veri kaynağı ve n);
  2. etkilenen cevap sayısı ve kademe geçiş matrisi;
  3. açık onay;
  4. sürüm etiketi.
- Örnek: v2'deki %50 karışım ön izlemesi, Hakan Şükür'ü %27,66'dan %4,34'e indirip 56 cevaptan 29'unun kademesini değiştiriyordu. Bu bir **ön izlemeydi ve uygulanmadı.** Panel sonuçları böyle bir değişikliği **gerekçelendirebilir**, ama kendiliğinden yapamaz.
- Panel aday adları bankaya eklemez. Mevcut adları da çıkarmaz.

---

## 8. Tarihî ve kültürel önem, tanınmadan ayrı tutulur

- **Önem** ayrı bir editoryal alandır (v2). Panelde **ölçülmez** ve F'ye, R_target'a ya da endekse **girmez**.
- Panel, tarihî kişiler grubunda yalnız **tanınmayı** ölçer. "Koca Mehmed Nizâmüddin Paşa'yı gençler tanımıyor" bulgusu, bu kişinin önemsiz olduğu anlamına gelmez. Bulgu yalnız şunu söyler: oyunda bu cevabı veren nadirdir, dolayısıyla yüksek puan almalıdır. Bu, Nadir'in tasarımıyla da uyumludur: önemli ama az bilinen cevaplar, onları bilen oyuncuyu ödüllendirir.
- Tarihî kişilerde **ekran ve oyun portrelerinin** (dizi, film, oyun karakteri; `portrayal-probe.json`) etkisi ayrıca test edilir (H5, §10.3). Ekran portresi tanınmayı artırabilir, ama önemi değiştirmez.
- Raporlamada önem ve tanınma **ayrı sütunlarda** verilir. "Önemli ama gençlerce tanınmayan" maddeler bir tablo olarak çıkarılır. Bu tablo içerik ekibine bilgi verir; puanlama kararı değildir.
- Anket metninde "önemli", "ünlü" ya da "tarihî açıdan değerli" gibi değer yüklü kelimeler kullanılmaz.

---

## 9. Hangi kategoriler önce kalibre edilmeli

Kriterler:

- (a) editoryal değer ile gençlik sinyali arasındaki çatışma;
- (b) toplu içerik genişlemesinde beklenen aday hacmi;
- (c) mevcut veri kapsamı;
- (d) panelin özgün katkısı (başka yoldan ölçülemeyen bilgi).

| Sıra | Grup | (a) Çatışma (editoryal~gençlik ρ) | (b) Aday hacmi | (c) Veri kapsamı | (d) Özgün katkı | Karar |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Türk futbolu** | **−0,01** (en kötü) | 689 aday | takipçi 13/56, millî takım verisi iyi | Hakan/Arda çatışmasının doğrudan testi | **Aşama 1** |
| 1 | **Güncel sinema/dizi** | 0,21 | 789 aday | orta | Gençlik ile genel tanınma ayrışması | **Aşama 1** |
| 1 | **Müzik (pop/rap)** | 0,28 (rock); pop 0,39 | 176 aday | **en iyi** (takipçi 45/50) | Sosyal sinyalin (S) en iyi test edilebileceği grup | **Aşama 1** |
| 1 | **Tarihî kişiler** | gençlik sinyali yok (takipçi 0) | **2193 aday** (en büyük) | yalnız L ve portre | Endeks burada en kör; panel tek veri | **Aşama 1** |
| 2 | İnternet kültürü | soru yok | havuz zayıf (70) | yalnız S, Wikidata zayıf | Serbest hatırlama ile keşif | **Aşama 1'de küçük keşif bloğu** |
| 2 | Gündelik kültür | — | havuz yok | yok | Serbest hatırlama ile keşif + 20 mevcut cevap | **Aşama 1'de küçük keşif bloğu** |
| 3 | Yeşilçam | 0,57 | 255 | zayıf (takipçi 2/46) | Endeks zaten makul uyumlu | Aşama 2 |
| 3 | Uluslararası spor | voleybol 0,79 | 8226 (büyük ama soru yok) | iyi (sitelink) | Bankada karşılık soru yok | Aşama 2 |
| — | Yerler, coğrafya, kapalı listeler | — | — | — | Kapalı listeler zaten tam liste | Aşama 2+ |

**Gerekçe özeti:**

- Futbol ve güncel sinema, editoryal değerlerin genç kitleyle en çok çeliştiği yerdir. Toplu genişleme de ilk burada beklenir.
- Müzik, sosyal medya verisinin en dolu olduğu gruptur. Endeksin S boyutunu doğrulamak için en iyi laboratuvardır.
- Tarih, en büyük aday havuzuna ve en zayıf gençlik sinyaline sahiptir. Panel olmadan otomatik puanlama burada en riskli olur.
- Yeşilçam ve voleybol, mevcut sinyalin editoryal değerle zaten makul uyumlu olduğu gruplardır; ikinci aşamaya kalabilir.

---

## 10. Medya görünürlüğü ve gençlik tanıması verisinin panelle doğrulanması

### 10.1 Ön kayıt: tahminler sahadan önce dondurulur

Panel sahaya çıkmadan önce aşağıdakiler dondurulur. Özetleri `calibration-items.json → preregistration` içindedir:

- her madde için endeks tahmini (gençlik ve genel);
- tek boyutların (L, C, G, S, M) değerleri;
- madde listesi.

| Dosya | SHA-256 (ilk 16) |
| --- | --- |
| `pilot/tools/recognition-sim.mjs` | `096ae979431af7a4…` |
| `pilot/out/recognition-sim.json` | `5e5b9428bbde123c…` |
| `pilot/out/recognition-features.json` | `7dec6b89ba7292c9…` |
| `pilot/tools/calibration-design.mjs` | `08fdf75ca49d8517…` |
| Madde listesi | `b8c09a4459dd1281…` |

Elle kontrol sonrası madde değişiklikleri yapılırsa (§4, §5.4), ön kayıt **saha öncesi bir kez** yeniden üretilir ve değişiklik notu eklenir. Saha başladıktan sonra yapılan her değişiklik sapma olarak raporlanır.

### 10.2 Analizler (grup bazında)

1. **Sıralama uyumu.** Spearman ρ, düzeltilmiş tanıma ile şunlar arasında hesaplanır:
   - (i) gençlik endeksi,
   - (ii) genel endeks,
   - (iii) mevcut editoryal değer (yalnız mevcut cevaplar),
   - (iv) tek tek boyutlar (L, C, G, S, M).
   - Bootstrap ile %95 güven aralığı verilir (katılımcı düzeyinde yeniden örnekleme).
2. **Ayrım gücü.** "Çoğunluk tanıyor" (düzeltilmiş tanıma ≥ %50) için endeksin AUC değeri.
3. **Kalibrasyon.** Endeks yüzdelik dilimleri ile gözlenen tanıma arasındaki ilişki (izotonik eğri). Endeks ile hatırlama payı arasındaki ilişki de ayrıca çıkarılır.
4. **Ablasyon.** Her boyut sırayla çıkarılıp ρ değişimi ölçülür. Hangi boyutun katkı yaptığı ve hangisinin gürültü olduğu böylece görülür.
5. **Yaş eğimi.** 18–20, 21–24 ve 25–34 arasında tanıma farkı ölçülür. G (kuşak örtüşmesi) ile bu farkın korelasyonu hesaplanır.
6. **Medya alışkanlığı alt grupları.** Örneğin S boyutu, sosyal medyayı her gün kullananlarda daha mı iyi tahmin ediyor?

### 10.3 Ön kayıtlı hipotezler

| # | Hipotez | Test |
| --- | --- | --- |
| H1 | Gençlik endeksi, düzeltilmiş 18–24 tanımasını editoryal değerden daha iyi sıralar (futbol ve güncel sinemada). | ρ(endeks) − ρ(editoryal) > 0, bootstrap aralığı 0'ı içermez. |
| H2 | 18–24 grubunda Arda Güler'in tanınması Hakan Şükür'ünkünden yüksektir. Ayrıca Arda'nın serbest hatırlama ilk cevap payı Hakan'ınkinden yüksektir. | İki oran farkı. Tek madde gücü sınırlıdır (§2.2); sonuç belirsiz çıkarsa bu da raporlanır. |
| H3 | Yüksek G'li maddelerde 18–24 ile 25–34 arasındaki tanıma farkı, düşük G'li maddelerdekinden büyüktür. | Grup düzeyinde etkileşim (~3 puan saptanabilir). |
| H4 | Müzikte S boyutu tek başına L'den yüksek ρ verir. | ρ farkı, bootstrap. |
| H5 | Tarihî kişilerde ekran/oyun portresi olanlar, aynı L düzeyinde portresi olmayanlardan daha çok tanınır. | Lojistik regresyon, L kontrollü. |
| H6 | Düşük katman adayları, düzeltme sonrası tanımada uydurma adlardan ayrılır (endeksin tabanı anlamlı). | Ortalama fark. |

### 10.4 Ağırlık ayarlama ve karar kuralları

- **Ağırlık ayarlama.** Tür profili başına ağırlıklar (v2), panel verisine **çapraz doğrulamalı** olarak uydurulur. Gruplar içinde madde düzeyinde 5 kat kullanılır.
  - v2 önsel ağırlıklarına doğru düzenlileştirme (ridge) uygulanır. Amaç az veriyle aşırı uyumu önlemektir.
  - Uydurma, **ayrılmış maddeler** (%20) üzerinde raporlanır.
- **Kalibrasyon kapısı.** Bir grup için toplu otomatik puanlama ancak şu üç koşulla açılır:
  1. ayrılmış maddelerde ρ ≥ 0,4 ve bootstrap alt sınırı ≥ 0,2;
  2. H6 desteklenir;
  3. açık onay verilir.
  - Kapı açılmazsa o grupta adaylar elle incelemeye devam eder.
- **"Deneysel" etiketlerinin kaldırılması.** v2'de deneysel işaretlenen inceleme tavanı (medyan) ve d_q indirimi, ancak panel ve oyun verisiyle doğrulandıktan sonra deneysellikten çıkar. Doğrulama için iki koşul gerekir: bu kurallarla üretilen önsellerin, sonradan gözlenen oyun F'sine göre sistematik yanlılığının ±1 kademe içinde kalması; ve tek cevapla toplu eklemede adil davranması (v2'deki Cengiz Ünder %1,44 / %0,05 örneği).

---

## 11. Pratik ilk aşama önerisi

**Kapsam:** 4 öncelikli grup (futbol, güncel sinema/dizi, müzik, tarih) ve 2 küçük keşif bloğu (internet, gündelik). Yeşilçam ve uluslararası spor maddeleri **taslaktan çıkarılır** ve ikinci aşamaya kalır. Böylece madde sayısı 235'ten 167'ye düşer ve madde başına gösterim ~%40 artar. Taslak setin tamamı `calibration-items.md` içinde kalır.

**Örneklem (öneri):**

| Katman | n (tamamlanmış) |
| --- | --- |
| 18–20 | 150–200 |
| 21–24 | 300–400 |
| 25–34 (referans) | 150 |
| **Toplam** | **~600–750** |

Tek ayar: 167 maddelik set ve kişi başına 80 madde, çekirdek 600 kişiyle madde başına ~290 gösterim demektir; p=%50'de ±5,8 puan (çekirdek 450 ile ~215 gösterim, ±6,7).

**Adımlar ve tahmini süre:**

1. **Hazırlık (~2 hafta).**
   - Madde listesinin elle kontrolü: belirsiz etiketler, gruba uymayan adaylar, uydurma adlar (§4, §5.4).
   - Gündelik kültür için uydurma markaların yazılması.
   - Anket metni.
   - KVKK metni ve gerekiyorsa kurum etik onayı.
   - Ön kayıt dosyalarının yeniden üretilmesi ve dondurulması.
2. **Panel firması teklifi.** 2–3 Türkiye paneli firmasından yaş × cinsiyet × bölge kotalı teklif alınır. Bu planda maliyet tahmini **verilmemiştir**; firma teklifiyle belirlenir. n tablosu (§2.1), bütçe kısıtı durumunda hangi kesinliğin kaybedileceğini gösterir.
3. **Soft launch (~1 hafta, n≈50).** Kontrol edilecekler:
   - süre;
   - terk oranı;
   - uydurma adlarda yanlış alarm oranı (beklenen <%15);
   - dikkat kontrolü geçme oranı;
   - serbest hatırlama boş bırakma oranı;
   - eşleştirici kapsaması.
   - Gerekirse madde sayısı (80) ya da hatırlama sorusu sayısı ayarlanır. Ayar ön kayda not edilir.
4. **Saha (~1–2 hafta).**
5. **Analiz (~2 hafta).** §10'daki analizler. Ana analiz soft launch verisini içermez.

**Bu aşamanın çıktıları:**

- madde başına R_target (düzeltilmiş tanıma, 18–24) ve referans grup tanıması;
- soru başına serbest hatırlama dağılımı (ilk cevap ve herhangi bir cevap). Bu, mevcut cevaplar için **yalnız raporlanır**; yeni adaylar içinse F önseli adayıdır;
- internet ve gündelik kültürde "kendiliğinden söylenen adlar" listesi (aday keşfi; **bankaya otomatik giriş yok**);
- grup bazında endeks doğrulaması, ablasyon, hipotez sonuçları;
- kapı kararı önerisi: hangi gruplarda toplu otomatik puanlama açılabilir. Karar onaya sunulur;
- önerilen ağırlık güncellemesi (çapraz doğrulama sonuçlarıyla birlikte). Uygulama ayrı onaya tabidir.

**Bu aşamanın yapmayacakları:**

- mevcut cevapların değerlerini veya kademelerini değiştirmek;
- banka cevabı eklemek veya çıkarmak;
- rarity modelini uygulamak;
- 13–17 yaş verisi toplamak.

**İkinci aşama (birinci aşama sonuçlarına bağlı):**

- Yeşilçam ve uluslararası spor;
- internet ve gündelik kültürde keşif listesinden tanıma maddeleri;
- gerekirse 13–17 yaş (veli onaylı, ayrı etik değerlendirme);
- oyun içi isteğe bağlı yaş sorusu (oyuncu tabanı ağırlıklandırması için; ayrı onay).

---

## Ek: yeniden üretim

```bash
node pilot/tools/calibration-design.mjs
```

- Çıktılar: `pilot/out/calibration-items.json`, `pilot/out/calibration-items.md`.
- Ağ erişimi: WDQS (Wikidata) aday havuzu sorguları ve uydurma ad kontrolü. Genel User-Agent kullanılır; `wikimedia.org` engellidir; Pageviews API kullanılmaz.
- Parametreler betiğin başındadır: `PER_TIER`, `PER_STRATUM`, `FOILS`, `ITEMS_PER_PERSON`, tohum.
