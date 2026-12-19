# TASK 3: Tanınırlık verisi zenginleştirme (deneysel, commit edilmedi)

Veri tarihi 2026-12-18. Model `0.2.0-exp.3`. Bütün sayılar şu komutla yeniden üretilir:
`node rarity/cli.mjs simulate`, `node rarity/cli.mjs simulate --no-enrich --out=noenrich`,
`node rarity/enrich/compare.mjs`. Ayrıntılı ve otomatik rapor `rarity/out/zenginlestirme.md`
dosyasındadır.

Oyun kodu, cevap bankası, pilot ve pipeline değişmedi. Bu `git diff --quiet` ile denetlendi.
Yeni cevap ya da yayımlanacak nadirlik değeri yok. Editör değerlerine dokunulmadı.

## 1. Özet

| | Önce (3e46c83) | Sonra |
|---|---|---|
| Banka: Wikidata'ya bağlı cevap | 516 / 3653 (%14) | **3179 / 3653 (%87)** |
| Banka: tahmin üretilen cevap | 465 (%13) | **2660 (%73)** |
| Banka: yüksek + orta güven | 348 | **1039** |
| Grammy adayları: tahmin | 0 / 692 | **617 / 692** |
| Wikidata'dan okunan varlık | yaklaşık 1.750 (pilot + pipeline) | **4020** |
| Sayfa görüntüleme (Pageviews) ölçülen madde | 0 | **60 / 7024** (API kısıtı, bkz. §6) |
| Kararlılık (genişleme, sıra, parti) | 0 değişim | 0 değişim |

Kapsamdaki artışın neredeyse tamamı **veriden** geliyor. Aynı yeni motor zenginleştirme
olmadan çalıştırıldığında banka tahmini 370'te kalıyor.

En büyük eksik gerçek görünürlük verisi. Wikimedia Pageviews API, iletişim bilgisi
içermeyen genel User-Agent'ımızı dakikada yaklaşık 1 isteğe kısıtladı. Bu yüzden yurtiçi
görünürlük çoğu cevapta yalnızca "Türkçe madde var" bilgisine dayanıyor ve bu cevaplar
`presence-only-wiki` bayrağı taşıyor.

## 2. Yapılanlar (kod: `rarity/enrich/`, motor değişiklikleri `rarity/core/`)

1. **Bankanın tamamı için varlık bağlama** (`link.mjs`, `link-spec.mjs`). Her soru için
   geçerli cevabın *türü* tanımlandı: 111 sorunun hepsine izinli sınıflar, bağlam (ülke,
   vatandaşlık, meslek, idari üst birim) ve ad varyantları ("{x} ili", "{x} çorbası" gibi)
   verildi. Eşleme Türkçe, İngilizce ve dil-bağımsız etiket ve takma adlarla yapılıyor.
   Sıralama: önce bağlam, sonra eşleşme gücü (ana etiket > öğe takma adı > soru varyantı;
   cevabın kendi metni > bankadaki kısa takma ad), en son bilinirlik. Hiçbir cevap belirli
   bir öğeye sabitlenmedi.
2. **Wikidata olguları ve kategori sinyalleri** (`facts.mjs`). Toplanan olgular:
   - Vikipedi başlıkları;
   - doğum, ölüm, kuruluş, yayın ve yayın dönemi tarihleri;
   - ödüller, takipçi sayıları, sosyal hesaplar;
   - **futbolcular:** her takım dönemi, lig düzeyi (P118→P3983), kulüp görünürlüğü (sitelink), millî takım;
   - **müzisyenler:** yayınlar ve son 5 yıldaki yayınlar;
   - **oyuncular ve yönetmenler:** yapımlar, son 5 yıl;
   - **yazarlar:** kitaplar;
   - **tarihî kişiler:** kurgu ve ekran tasvirleri.
3. **Pageviews sağlayıcısı** (`pageviews.mjs`). Türkçe ve İngilizce Vikipedi'de, 730 günlük
   günlük kullanıcı görüntülemesi okunur. 90 gün, 12 ay ve 24 ay için medyan ve ortalama
   hesaplanır. Tepe haftası, `spikeRatio` ve `top7Share365` geçici sıçramayı sürekli
   görünürlükten ayırır. Endeks medyanı kullanır; sıçrama `viral-spike` bayrağıyla işaretlenir.
4. **Motor bağlantısı.**
   - Yurtiçi görünürlük = Türkçe madde 12 ay medyanı.
   - Uluslararası = sitelink ile İngilizce medyanın ortalaması.
   - İnternet popülerliği = son 90 gün.
   - Futbolcuda açık kulüp dönemi lig düzeyine göre ağırlıklandırılır (üst lig 0,8, alt lig 0,35, bilinmiyor 0,6).
   - Alan sinyalleri: maç ve kulüp görünürlüğü, son eserler, ödüller, tasvirler.
   - Yeni profiller: yer, doğa, yemek, kavram, olay, karakter, dizi, şarkı, eser, kuruluş, yazar, yönetmen.
5. **Ağ dayanıklılığı.**
   - Her istek 90 sn'de zaman aşımına uğrar.
   - Kopan bağlantı en çok 2 kez, SPARQL 5xx yanıtı en çok 2 kez yeniden denenir.
   - 429 yanıtında Retry-After'a uyulur ve o sunucuya giden bütün istekler duraklatılır.
   - Bağlama adımı her sorudan sonra kontrol noktası yazar ve kaldığı yerden devam eder (bir 504 sonrası 98/111'den sürdü).
   - Olgu adımı artımlıdır: yalnız yeni varlıkları sorgular.
   - Görüntüleme adımının zaman bütçesi ve periyodik kaydı vardır.
   - Her yanıt diske önbelleklenir.

## 3. Kapsam: kategori bazında (banka)

| Kategori | Cevap | Bağlı önce → sonra | Tahmin önce → sonra | Yüksek+orta güven sonra |
|---|---|---|---|---|
| il | 232 | 0 → 232 | 0 → 232 | 0 |
| ilce | 143 | 0 → 143 | 0 → 137 | 3 |
| yer | 195 | 0 → 192 | 0 → 182 | 4 |
| doga | 397 | 0 → 339 | 0 → 313 | 7 |
| mutfak | 433 | 0 → 321 | 0 → 278 | 3 |
| tarih | 329 | 95 → 283 | 93 → 136 | 38 |
| edb | 352 | 0 → 321 | 0 → 291 | 175 |
| sin | 421 | 123 → 387 | 121 → 345 | 289 |
| muz | 395 | 118 → 320 | 116 → 275 | 175 |
| spor | 328 | 122 → 303 | 96 → 230 | 176 |
| gun | 428 | 58 → 338 | 39 → 241 | 169 |

Yer, doğa ve yemek kategorileri artık bağlı ve tahminli. Ancak güvenleri bilerek **düşük**
kalıyor: tek kanıtları Vikipedi varlığı ve sitelink. Bu durumda `wiki-only-evidence` ve
`narrow-evidence` bayrakları devreye giriyor ve en çok 4. kademeye (Gece Yarısı) izin
veriliyor. Güven eşikleri gevşetilmedi.

## 4. Güven dağılımı (banka)

| | yüksek | orta | düşük | yetersiz |
|---|---|---|---|---|
| Önce | 271 | 77 | 117 | 3188 |
| Sonra | 201 | 838 | 1621 | 993 |

Yüksek güven 271'den 201'e düştü. Bunun nedeni yeni ve daha dürüst bayraklar:
- `activity-end-unknown`, 453 cevap: Wikidata eser listesinin bitmesi, "aktif değil" anlamına gelmez.
- Ölçülmeyen görüntüleme artık bilinmiyor sayılıyor.

## 5. Kademe değişimleri

- Önce ve sonra tahmini olan 908 cevabın 492'si aynı kaldı. 382'si daha yaygın, 34'ü daha
  nadir oldu; yalnız 7'si iki ya da daha fazla kademe kaydı.
- **Yeni tahmin: 2906.** Tahmini kaybolan: 93. Bunlar tarih-kurtuluş, Osmanlı kişileri ve
  tarih-kadın sorularından. Zenginleştirmesiz çalıştırmada da 95'i kayboluyor, yani neden
  kod: tarihî kişi profili artık türetilmiş vekiller yerine görüntüleme ve tasvir istiyor,
  ikisi de yok. Bu cevaplar yeterli veri gelince geri döner.
- Editörle karşılaştırma (2660 cevap):
  - aynı kademe %8, ±1 kademe %28;
  - motor 2335 cevapta daha yaygın, 119 cevapta daha nadir diyor;
  - ortalama puan: motor 30,0, editör 73,3.

  Bu fark kalibrasyon sorunudur, veri sorunu değil. Mutlak ölçek referansları henüz
  kalibre edilmedi, ve yalnızca "madde var" bilgisi yurtiçi görünürlüğü 0,6'ya çıkarıyor.
  Pageviews verisi gelmeden ve hedef kitle anketi yapılmadan ölçek düzeltilmemeli.
  Burada yeni formül uydurulmadı.

## 6. Erişilen veri kaynakları

| Kaynak | Durum |
|---|---|
| Wikidata Query Service (SPARQL) | **Erişildi.** 2830 farklı sorgu, tamamı önbellekte (yeniden çalıştırma ağa gitmez). 1 geçici 504 yeniden denendi. 4020 varlık okundu; 3585'inin Türkçe, 3444'ünün İngilizce maddesi var. |
| Wikimedia Pageviews API | **Kısıtlandı.** Saniyede 1 istekle bile çoğu istek 429 aldı. Sunucu 45–55 sn bekleme istiyor, yani dakikada yaklaşık 1 istek geçiyor. 7024 maddeden 60'ı ölçüldü (54 Türkçe, 6 İngilizce). Geri kalanı "alınmadı" olarak kaydedildi; bilinmiyor sayılır, sıfır değil. |
| Wikidata eylem API'si (wbsearchentities) | **Kullanılmadı.** Genel User-Agent ile 429. SPARQL ile değiştirildi; kısıt aşılmadı. |
| Google Trends, YouTube, Spotify | Bağlanmadı. Ücretsiz, anahtarsız ve kararlı erişim yok. |

İletişim bilgisi uydurulmadı ve hiçbir kısıt aşılmadı. Pageviews için doğru yol, sahibinin
kendi iletişim bilgisiyle `NADIR_PILOT_UA` değişkenini tanımlaması. Wikimedia'nın
User-Agent politikası bunu istiyor. Bu iş proje iletişim adresi belirlenince yapılacak.
Toplama, tamamlanmış istekleri tekrarlamadan sürdürülebilir; adımlar
`rarity/enrich/README.md` içindeki "Pageviews toplamayı sonra sürdürmek" bölümünde.

## 7. Varlık bağlama: adı geçen sorunlar ve doğruluk

| Cevap | Önce | Sonra | Motor sonucu |
|---|---|---|---|
| Tarkan (muz-pop) | bağ yok | Q485771 (vatandaşlık + meslek) | Resif, orta güven |
| Duman (muz-rock) | bağ yok | Q1264884 (ülke) | Resif, yüksek güven |
| Migros | bağ yok | Q1754510 Migros (Türkiye) | Resif, orta güven |
| LC Waikiki | bağ yok | Q3205965 | Resif, orta güven |
| Eti | Q97233846 (Ankara'da bir mahalle, yanlış) | Q6090589 Eti (şirket) | Alacakaranlık, orta güven |

Bağlama sırasında bulunup **kurala dayalı** düzeltilen hata türleri:

| Hata | Örnek | Düzeltme |
|---|---|---|
| Takvim günü öğeleri | "30 Ağustos", "1 Ocak" | P31 doğrudan "takvim günü" ise dışla; bayramlar korunur |
| İstasyonlar | Şükrü Saracoğlu → metro istasyonu | Tren ve metro istasyonu her soruda dışlanır |
| Takma ad eşleşmesi ana etiketi yeniyordu | Smyrna → İzmir | Ana etiket öğe takma adından güçlü sayılır; antik kent sınıfı tercih edilir |
| Sınıf öğeleri tür denetiminden geçemiyordu | çay, reçel | P279 zinciri de kabul edilir (ör. Çay → bitki yerine içecek) |
| Kısa banka takma adı | "Zafer" → "zafer" kavramı | Cevabın kendi metni önce gelir |
| Çıplak malzeme | Mercimek → mercimek (bakliyat) | "çorbası" varyantı aranır; yoksa bağlanmaz |
| İlçe ve belde ayrımı | Antalya ilçeleri | Bağlam: idari üst birim. Antalya 5/19'dan 19/19'a çıktı |

**Doğruluk örneklemi.** Rastgele 100 bağ (60 tekil, 40 öne çıkan) incelendi:
- 5'i açıkça yanlış:
  - Sorma → Zeki Müren albümü;
  - Osman → etiketsiz bir öğe;
  - Divriği Ulu Camii → ilçe;
  - Ford Connect → animasyon stüdyosu;
  - Yılanların Öcü → roman yerine 1962 filmi.
- 3'ü kısmen doğru, ör. Kars gravyeri → genel gravyer.

Tahmini kesinlik **%92–95**. İlk geçişte 65 bağın 7'si yanlıştı (yaklaşık %89).

## 8. İyileşen ve adaletsiz olabilecek örnekler

Seçimler kurala dayalıdır; tam listeler `rarity/out/zenginlestirme.md` §7–8'de.

- **İyileşen:**
  - Duman (Resif, editör Yüzey);
  - Ferdi Tayfur (Alacakaranlık, editörle aynı);
  - Kış Uykusu (Gece Yarısı, editör Abis);
  - Ihlamurlar Altında (Abis, editörle aynı; Türkçe görüntüleme ölçüldü).

  Daha önce hiçbirinin tahmini yoktu.
- **Motor çok daha nadir diyor (24 cevap; oyuncu fazla puan alır).** Müslüm Gürses, Zeki
  Müren, Hakan Şükür, Cem Karaca, Hababam Sınıfı, Kürk Mantolu Madonna, Şımarık. Ortak
  neden: **eski ama hâlâ çok bilinen** isimler. Motor gençlik penceresinde ve güncel medyada
  etkinlik arıyor, uzun süreli kültürel bilinirliği bunlarla ölçemiyor. Pageviews tam
  olarak bu boşluğu kapatacak sinyal. Şimdilik bu cevaplar `legacy-youth-gap` ya da
  `conflicting-signals` ile işaretleniyor; hepsini yakalamıyor.
- **Motor çok daha yaygın diyor (635 cevap; oyuncu az puan alır).** Güncel oyuncular ve
  futbolcular (Afra Saraçoğlu, Hande Erçel, Burak Yılmaz), kurumlar (Türkiye Cumhuriyeti,
  Akhisarspor). Editör bunları nadir saymış. Burada tanınırlık ile oyunda akla gelme sıklığı
  ayrışıyor olabilir. Bu ayrımı ancak gerçek oyun verisi (gözlenen sıklık) çözer.
- `Davul (çalgı)`: madde başlığında ayırt edici olduğu için görüntülemeler yönlendirme
  sayfasına gidiyor. Ölçülen 1/gün bir alt sınırdır ve artık düzey olarak kullanılmıyor
  (`views-redirect-undercount`).

## 9. Kavramlar ayrı tutuldu

Her sonuçta ayrı alanlar var:
- `validity`: banka ya da aday doğrulaması;
- `recognition`: bu çalışmanın beslediği alan;
- `recall`: ölçülmedi;
- `observed`: gerçek oyun sıklığı, ölçülmedi;
- `editorial`.

Zenginleştirme yalnız tanınırlık girdilerini değiştirir.

## 10. Kalan kısıtlar

1. **Pageviews verisi %1'in altında.** Yurtiçi görünürlük çoğunlukla "madde var" düzeyinde
   kalıyor; tarihî kişiler, yerler ve yemekler bu yüzden düşük güvende.
2. **Wikidata eksik.** Örneğin Tarkan'ın son kayıtlı yayını 2017. Eser listeleri güncel
   etkinliği kanıtlamaz; bu artık "bilinmiyor" sayılıyor.
3. **Bağlanamayan 474 cevap.** Çoğu Wikidata'da karşılığı olmayan şarkılar, gelenekler,
   yöresel yemekler ve dizi karakterleri. 82 cevap belirsiz bağ bayrağı taşıyor.
4. Yönlendirme sayfalarının görüntülemeleri sayılmıyor (alt sayım).
5. **Mutlak ölçek kalibre değil.** Editörle uyum %28 (±1 kademe). Kalibrasyon için hedef
   kitle anketi ve gözlenen oyun verisi gerekir.
6. Google Trends, YouTube ve müzik platformu verisi yok.
7. Çıktılar yeniden üretilebilir ve `.gitignore` içinde: `rarity/enriched/`,
   `rarity/cache/`, `rarity/out/`.

## Testler

| Paket | Sonuç |
|---|---|
| rarity | 44/44 (motor 23 + zenginleştirme 21) |
| pipeline | 31/31 |
| pilot | 49/49 |
| üretim (`npm test`) | 55/55 |
| `check-bank` | OK |

Korunan yollarda değişiklik yok. Bütün değişiklikler commit edilmeden bekliyor.
