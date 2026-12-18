# Nadir nadirlik modeli önerisi — sürüm 2

Hedef kitle tanınırlığı ve medya görünürlüğü eklendi.

Hazırlandı: 2026-12-18. Bu belge `rarity-model-proposal.md` (sürüm 1) belgesini gözden geçirir; büyüme simülasyonu ve çapa ilkesi oradan aynen geçerlidir.

**Salt okuma çalışması:**

- Üretim kodu ve verisi değişmedi.
- Cevap eklenmedi, cevap çıkarılmadı.
- Hiçbir kademe değişmedi.
- Model uygulanmadı.
- Ortak hat (pipeline) kurulmadı.
- Commit, push ve merge yapılmadı.
- A+B ve 16 yazım değişiklikleri duruyor.

**Dosyalar**

| Dosya | İçerik |
| --- | --- |
| `pilot/tools/recognition-probe.mjs` | Ölçüm. Wikidata’dan bankadaki kişi, grup ve marka cevapları için sitelink, kariyer ve eser tarihleri, milli maç, teknik direktörlük, sosyal medya hesapları ve takipçi anlık görüntüleri. Sayfa görüntüleme kullanılmadı. Türkçe Vikipedi isteğe bağlı (aşağıda) |
| `pilot/out/recognition-features.json` | Ham ölçümler |
| `pilot/tools/recognition-sim.mjs` | Analiz (çevrimdışı) |
| `pilot/out/recognition-sim.json`, `pilot/out/recognition-tables.md` | Bütün sayılar ve tablolar |
| `pilot/tools/portrayal-probe.mjs`, `pilot/out/portrayal-probe.json` | Tarihî kişilerin film, dizi ve oyunlarda karakter olarak geçip geçmediği |
| `pilot/tools/rarity-sim.mjs`, `pilot/out/rarity-model-tables.md` | Sürüm 1’in büyüme simülasyonu (değişmedi) |

**Ağ notu:**

- `tr.wikipedia.org` bu ortamdan gelen genel User-Agent’a kısa bir denemeden sonra her istekte HTTP 429 döndü.
- Wikimedia otomatik istemcilerden iletişim bilgisi istiyor. İletişim bilgisini ben uydurmam.
- Bu yüzden Türkçe Vikipedi girdileri (madde boyu, son 12 ay düzenleme) **kapalı**. `--trwiki` ile, ancak `NADIR_PILOT_UA` değerini sen ayarladıktan sonra açılabilir.
- Sonuçlar yalnız Wikidata girdileriyle üretildi.

---

## 0. Kısa cevap

### Değişmeyen

- **Çapa ilkesi:** cevap eklemek mevcut hiçbir cevabın sayısını ya da kademesini otomatik olarak değiştirmez. Sürüm 1’in büyüme simülasyonunda önerilen model +5 ile +1.000 arası her eklemede **0** değişiklik verdi.
- Sabit kademe eşikleri.
- Puanlanan niceliğin **Nadir oyuncularındaki cevap sıklığı** olması.

### Değişen

1. **Üç ayrı kavram**, ayrı alanlarda tutulur:
   - Nadir oyuncularındaki cevap sıklığı (puanlanan tek şey);
   - genel toplumda tanınırlık;
   - hedef kitlede (genç oyuncularda) tanınırlık.

   Bunlara ek olarak tarihsel ve kültürel **önem**: tanınırlık sayılmaz, sıklığa hiç girmez.
2. **Medya görünürlüğü açık bir girdi katmanıdır.** Altı boyutu var: uzun dönem maruziyet, güncel görünürlük, kuşak örtüşmesi, sosyal medya ve çevrimiçi video, alan medyası (haber, spor, müzik, eğlence), viral ve internet kültürü.
   - Her boyutun ölçülebilir kaynakları ve sınırları §3’te.
   - Hiçbir kaynak tanınırlığın kanıtı sayılmaz.
3. **Türe göre ağırlık profilleri:** futbolcu, Yeşilçam oyuncusu, güncel oyuncu, müzisyen, tarihî kişi, internet kişiliği, marka ve gündelik nesne. Hepsi deneysel öncüldür; panel ve oyun verisiyle uydurulacak.
4. **Açık veriden kurulan gençlik endeksi mevcut cevapların değerini değiştirmez.** İki işe yarar:
   - inceleme sıralaması;
   - yeni cevaplar için başlangıç değeri.
5. **Kalibrasyon kapısı.** Sorunun mevcut değerleri ile sinyal uyuşmuyorsa, o soruda toplu otomatik puanlama panel kalibrasyonuna kadar kapalıdır.
   - Örnek: `spor-futbolcu`ta editör değerleri ile gençlik endeksi arasında Spearman −0,01.
6. **%10 kuyruk bütçesi ve medyan inceleme sınırı artık “deneysel varsayım”dır.**
   - Toplu partiyi ölçekleyen bütçe, sırayla adaletsizlik yarattığı için kaldırılıyor. Yerine soru başına dondurulmuş bir keşif indirimi ve bir Σ izleme eşiği geliyor.

### Gerçek bankada bulunanlar (§4)

- **Kaynak kapsamı türe göre çok farklı.** Takipçi anlık görüntüsü olan cevaplar:

  | Grup | Takipçi verisi | Anlık görüntü medyan yılı |
  | --- | --- | --- |
  | Pop müzisyenleri | 45/50 | 2025 |
  | Futbolcular | 13/56 | 2023 |
  | Yeşilçam | 2/46 | — |
  | Tarihî kişiler | 0 | — |

  Marka cevaplarının ancak yarısı Wikidata’ya bağlanabildi (25/44, 19/36, 14/32).
- **Editör sırası ile gençlik endeksi pek çok soruda zayıf ilişkili:**

  | Soru | Spearman |
  | --- | --- |
  | `spor-futbolcu` | −0,01 |
  | `sin-oyuncu` | 0,21 |
  | `muz-rock` | 0,28 |
  | `spor-voleybol` | 0,79 |
  | `sin-yesilcam` | 0,57 |

- **Gençlik ile genel tanınırlık en çok eğlence türlerinde ayrışıyor:**

  | Soru | Spearman (gençlik ~ genel) |
  | --- | --- |
  | `sin-komedyen` | 0,41 |
  | `sin-oyuncu` | 0,65 |
  | `muz-pop` | 0,69 |
  | `spor-futbolcu` | 0,90 |

- **Ağırlıkları ±%50 oynatmak sıralamayı neredeyse değiştirmiyor** (medyan ρ 0,99–1,00). Belirsizlik ağırlıkların inceliğinde değil, **neyin ölçülebildiğinde**.
- **Hakan Şükür ve Arda Güler:** gençlik endeksinde Arda Güler, ağırlık çekilişlerinin %100’ünde öne geçiyor.
  - Ama açık veri Hakan Şükür’ü gençlik sıralamasında 32. sıraya koyuyor. Bu da inandırıcı değil, çünkü süren medya görünürlüğü ölçülmüyor.
  - Yön sağlam, büyüklük bilinmiyor. Değeri ancak bağımsız kanıt belirlemeli (§6).

---

## 1. Üç kavram ayrı tutulmalı

| Kavram | Tanım | Doğrudan ölçüm | Modeldeki rolü |
| --- | --- | --- | --- |
| **F: cevap sıklığı** | Soru sunulan turların yüzde kaçı bu cevapla doğru biter (Nadir oyuncularında) | Oyun kayıtları (payda: sunulan tur); önce yaklaşık olarak hedef yaş panelinde 25 saniyelik serbest hatırlama | **Puanlanan tek nicelik.** Kademe bundan okunur |
| **R_hedef: hedef kitle tanınırlığı** | Hedef yaştaki bir oyuncu adı görünce tanır mı | Hedef yaş panelinde tanıma testi (sahte adlarla düzeltilmiş) | Oyun verisi yokken F’nin ana öngörücüsü |
| **R_genel: genel tanınırlık** | Herhangi bir yetişkin tanır mı | Genel nüfus tanıma anketi | Zayıf öngörücü. Tek başına F’yi belirleyemez |
| **Önem** (tanınırlık değil) | Tarihsel, kültürel ya da sportif ağırlık | Editör kararı, kaynak | Cevabın oyunda kalması, notu, ipucu, soru tasarımı. **F’ye hiç girmez** |

**Aralarındaki ilişki:**

- Tanınırlık, cevabın üretilmesi için gerekli ama yeterli değil. F yaklaşık olarak şunların bileşimidir:
  - R_hedef;
  - sorunun ipucu altında akla gelme kolaylığı (“bir futbolcu” denince forvetler ve kaptanlar);
  - rekabet: oyuncu 25 saniyede ilk aklına geleni yazar, bu yüzden başka güçlü cevapların varlığı payı böler.
- Bu yüzden F tanınırlıktan doğrudan hesaplanmaz. Tanınırlık, F’yi tahmin etmek için kalibre edilmiş bir **girdidir**.
- Oyuncu tabanı hedef kitlenin ta kendisidir. Oyun verisi biriktikçe R_hedef’e duyulan ihtiyaç azalır ve F doğrudan ölçülür.
- R_hedef’in en çok önemli olduğu dönem, oyun verisinin olmadığı başlangıç ve yeni cevapların ilk değeridir.

## 2. Medya görünürlüğü boyutları

| Kod | Boyut | Neyi anlatır | Bu çalışmada ölçülen vekil | Kapsam |
| --- | --- | --- | --- | --- |
| L | Uzun dönem maruziyet | Yıllar içinde biriken ansiklopedik ve kültürel yer | Wikidata sitelink sayısı (Türkçe madde boyu kapalı) | Bütün bağlı cevaplar |
| C | Güncel görünürlük | Bugün gündemde mi | Son etkinlik yılına göre azalan puan (oyunculuk, kulüp, teknik direktörlük, eser). Son 12 ay düzenleme kapalı | Kişilerde var; tarihî kişilerde yok |
| G | Kuşak örtüşmesi | Hedef kitle (2001–2012 doğumlu) izlerken etkin miydi | 2012–2026 içindeki etkin yıllar; son yıllar daha ağır (τ=6 yıl) | Kişilerde var |
| S | Sosyal medya ve çevrimiçi video | Hedef kitlenin yaşadığı ortamda görünürlük | Hesap varlığı; takipçi anlık görüntüsü (Wikidata P8687), **yalnız aynı platform içinde** karşılaştırılarak | Müzikte iyi, sporda orta, Yeşilçamda ve tarihte yok |
| M | Alan medyası: haber, spor, müzik, eğlence | Kendi alanında ne kadar yer aldığı | Milli maç sayısı; tarihli eser sayısı (film, dizi, yayın). Haber kapsamı ölçülemedi | Sporda ve sinemada orta |
| V | Viral ve internet kültürü | Capsler, alıntılar, TikTok sesleri, “efsane” anları | **Açık, erişilebilir kaynak yok**, her cevapta eksik | 0 |

**Eksik veri sıfır sayılmaz.** Bir boyut ölçülemiyorsa ağırlığı ölçülen boyutlara dağıtılır ve eksik ağırlık raporlanır. Ortalama eksik ağırlık:

| Grup | Eksik ağırlık |
| --- | --- |
| Tarihî kişiler | 0,50 |
| Voleybol | 0,44 |
| Pop müzik | 0,07 |
| Futbolcular | 0,09 |

## 3. Veri kaynakları: ne ölçer, ne ölçmez

İlke: aşağıdakilerin **hiçbiri tanınırlığın kanıtı değildir.**

- Hepsi dikkatin, kapsamın ya da etkinliğin izidir.
- Her biri yalnız doğrudan ölçüme (panel, oyun kayıtları) karşı kalibre edilince F ya da R_hedef için anlamlı olur.

| Kaynak | Ne ölçer | Boyut | Durum | Sınırlar |
| --- | --- | --- | --- | --- |
| **Nadir oyun kayıtları** | Gerçek F | — (hedef) | Arka uç yok; henüz veri yok | Hacim gerekir. Payda sunulan tur olmalı. Yaş bilinmez (bilinmesi de gerekmez: oyuncular hedef kitledir) |
| **Hedef yaş paneli: serbest hatırlama** (25 sn, oyundaki gibi) | F’nin yaklaşığı; baş payları; kuyruk payı U | — | Tasarım önerisi (§9) | n=300’de %1’lik payın standart hatası ±0,57 puan: tek cevapta Abis ile Hadal’ı ayıramaz. 18 yaş altı için veli onayı; KVKK |
| **Hedef yaş paneli: tanıma testi** | R_hedef doğrudan | — | Tasarım önerisi | “Tanıyorum” deme eğilimi sahte adlarla düzeltilmeli. Tanımak üretmek değildir |
| Genel nüfus tanıma anketi ya da ticari ünlülük panelleri | R_genel | — | Denenmedi; Türkiye’de kapsamı doğrulanmadı | Ücretli; yaş kırılımı panel tasarımına bağlı |
| **Wikidata sitelink** | Kaç dilde ansiklopedi maddesi var | L | **Ölçüldü** | Küresel, Türk değil. Zamanla birikir, hiç azalmaz. Tarihî kişileri kayırır. Arda Güler 67, Hakan Şükür 59: uluslararası kulüp etkisi |
| **Wikidata kariyer, eser, milli maç, teknik direktörlük** | Etkinlik dönemi ve hacmi | C, G, M | **Ölçüldü** | Eksik: Sergen Yalçın’ın teknik direktörlüğü kayıtlı değil. Bitiş tarihi eksik kariyerler adayların %23’ünü “aktif” gösteriyor (Hakan Balta, Colin Kâzım-Richards). **Etkinlik görünürlük değildir:** Rıdvan Dilmen yorumcu olarak ekranda ama veride görünmüyor |
| **Wikidata sosyal hesaplar ve takipçi (P8687)** | Hesap varlığı; seyrek takipçi anlık görüntüleri | S | **Ölçüldü** (§4.1) | Seyrek ve eski (sporda medyan 2023). Platformlar karışık: Hakan Şükür’de yalnız YouTube 148 bin (2025), Arda Güler’de yalnız X 697 bin (2023). Takipçi küresel; satın alınmış ya da pasif olabilir |
| Türkçe Vikipedi: madde boyu, son 12 ay düzenleme | Türkçe ansiklopedik derinlik; editör ilgisi | L, C | **Denendi: HTTP 429** (genel User-Agent) | Editör topluluğu küçük ve çarpık. Düzenleme sıçramaları ölüm ya da skandal kaynaklı |
| Wikipedia sayfa görüntüleme | Okuma ilgisi | C | **Kullanılmadı** (yasak sürüyor) | Türkiye’de Vikipedi 29 Nisan 2017 – 15 Ocak 2020 arası erişime kapalıydı, Türkçe dizide boşluk var. Haber sıçramaları, botlar, arama motoru bilgi kutuları. Yaş bilgisi yok |
| Google Trends (API alfa, Temmuz 2025’ten beri; erişim kısıtlı) | Göreli arama ilgisi | C | Denenmedi; sunucu izinli değil | Mutlak değil, ölçeklenmiş ilgi. Yaş yok. Ad belirsizliği (“Arda” = Güler mi Turan mı). Mevsimsellik |
| YouTube Data API | Kanal abonesi, video izlenmesi | S, V | Denenmedi; anahtar gerekir | 1.000 üstü abone sayıları kısaltılmış (3 anlamlı basamak). İzlenme küresel ve tekrarlı. Başkalarının kanalındaki görünürlük sayılmaz (yorumcular, programlar) |
| Spotify Web API | Sanatçı popülerliği (son dinlenmelerden türetilir, birkaç gün gecikir), takipçi | S, C (müzik) | Denenmedi | Popülerlik alanı Şubat 2026 değişikliklerinde yeni geliştirici uygulamalarından kaldırıldı; erişim uygulamanın durumuna bağlı. Aylık dinleyici API’de yok. Küresel |
| Instagram, TikTok, X API’leri | Takipçi, etkileşim | S, V | Denenmedi | Resmî erişim çok kısıtlı; kazıma kullanım koşullarına aykırı. Takipçi ≠ tanıma |
| Haber kapsamı (GDELT, haber arşivleri) | Haberlerde anılma | M, C | Denenmedi; sunucu izinli değil | Anılma ≠ tanınma. Siyasi haber gürültüsü (Hakan Şükür). Ad belirsizliği. Türkçe kapsam kısmi |
| Spor verisi (TFF, piyasa değeri siteleri) | Maç, gol, güncel değer | M | Yalnız Wikidata’daki milli maç ölçüldü | Kullanım koşulları. Piyasa değeri yalnız aktif oyuncu için |
| Sinema ve TV (gişe, reyting, yayın platformu ilk 10 listeleri) | Seyirci sayısı | M | Denenmedi | Yeşilçam gişe verisinden önce. TV reytingleri açık değil. İlk 10 listeleri yalnız tepeyi gösterir |
| Müzik listeleri (Türkiye günlük ve haftalık) | Güncel dinlenme | C | Denenmedi | Yalnız ilk N. Eski sanatçılar görünmez |
| İnternet kültürü (Ekşi Sözlük, capsler, TikTok etiketleri) | Viral maruziyet | V | Denenmedi; API yok | Demografik çarpıklık. Bir capsi bilmek adı bilmek değildir |
| Okul müfredatı (ders kitapları) | Tarihî kişilere zorunlu maruziyet | M (tarih) | Denenmedi; sunucu izinli değil | Tarihî kişilerde R_hedef’in muhtemelen en güçlü öngörücüsü; metin madenciliği gerekir |
| **Wikidata: film, dizi ve oyunlarda canlandırılma** | Kurgu yoluyla maruziyet | M, C (tarih) | **Ölçüldü** (`portrayal-probe`) | Çok eksik. `tarih-osmanli-kisi` 13/37 (Muhteşem Yüzyıl: Mimar Sinan, Barbaros, Pargalı İbrahim, Matrakçı Nasuh). `tarih-kurtulus` 0/27. Kösem dizisi bağlı değil. Bir video oyunu da çıktı: Tomris Hatun, Civilization VI |

## 4. Gerçek bankada ölçüm

Ayrıntılı tablolar `recognition-tables.md` dosyasında. Bağlanan cevaplar: 15 sorudaki 591 cevabın 516’sı.

### 4.1 Kapsam

| Soru | Bağlı | Instagram | Takipçi verisi | Görüntü yılı (medyan) | Milli maç / eser |
| --- | --- | --- | --- | --- | --- |
| `spor-futbolcu` | 56/56 | 27 | 13 | 2023 | 48 milli maç |
| `sin-yesilcam` | 46/47 | 7 | 2 | 2023 | 46 eser |
| `sin-oyuncu` | 43/44 | 36 | 26 | 2023 | 40 eser |
| `muz-pop` | 50/51 | 47 | 45 | 2025 | 49 eser |
| `muz-rap` | 34/39 | 31 | 28 | 2025 | 22 eser |
| `tarih-osmanli-kisi` | 37/38 | 0 | 0 | — | — |
| `gun-gida` | 25/44 | 3 | 3 | 2021 | — |
| `gun-market` | 14/32 | 4 | 5 | 2023 | — |

**Sonuç:** sosyal ve video görünürlüğü yalnız müzikte açık veriden makul ölçülebiliyor. Sporda yarım, Yeşilçamda ve tarihte yok. Marka ve gündelik kültürde bağlantının kendisi zayıf.

### 4.2 Editör sırası, genel ve gençlik endeksi (Spearman)

| Soru | Editör ~ gençlik | Editör ~ genel | Gençlik ~ genel | Ağırlık ±%50: medyan ρ |
| --- | --- | --- | --- | --- |
| `spor-futbolcu` | **−0,01** | 0,22 | 0,90 | 0,99 |
| `spor-voleybol` | 0,79 | 0,74 | 0,82 | 0,99 |
| `sin-yesilcam` | 0,57 | 0,54 | 0,98 | 1,00 |
| `sin-oyuncu` | **0,21** | 0,60 | 0,65 | 0,99 |
| `sin-komedyen` | 0,32 | 0,54 | **0,41** | 0,99 |
| `muz-pop` | 0,39 | 0,80 | 0,69 | 0,99 |
| `muz-rock` | 0,28 | 0,67 | 0,62 | 0,99 |
| `tarih-osmanli-kisi` | 0,52 | 0,52 | 1,00 | 1,00 |

Okuma:

- Bugünkü editör değerleri genel tanınırlığa gençlik tanınırlığından daha yakın (pop müzik 0,80’e karşı 0,39). Bu, kullanıcının işaret ettiği kuşak eğilimiyle tutarlı.
- Tarihî sorularda gençlik ve genel endeks aynı (1,00), çünkü açık veride yalnız L ölçülebiliyor. Gençliğe özgü sinyal (müfredat, diziler) yok.

### 4.3 Ağırlıklar mı, girdiler mi?

- Her türün ağırlıkları 200 kez rastgele ±%50 oynatıldı. Sıralamanın kendisiyle korelasyonu medyanda 0,99–1,00, en kötü %5’lik dilimde en az 0,96.
- Yani **hangi girdinin ölçülebildiği**, ağırlıkların ince ayarından çok daha belirleyici.
- Ağırlık tartışması önemli, ama asıl yatırım ölçülemeyen boyutlarda (V, haber, müfredat) ve panel kalibrasyonunda olmalı.

### 4.4 Açık veri endeksinin yanıldığı yerler

Bunlar, “vekil ≠ tanınırlık” ilkesinin bankadan örnekleri.

- **Rıdvan Dilmen** (gençlik sırası 55/56) ve **Sergen Yalçın** (49/56). Biri yorumcu, öteki teknik direktör olarak bugün ekranda, ama Wikidata bunu bilmiyor: yorumculuk hiç yok, Sergen Yalçın’ın teknik direktörlüğü kayıtlı değil.
- **Kenan İmirzalıoğlu** (`sin-oyuncu`, editör 3., gençlik 35.). Yarışma sunuculuğu ve televizyon görünürlüğü “eser” sayısına yansımıyor.
- **Barış Manço** (`muz-rock`, editör 1., gençlik 22.) ve **Kemal Sunal** (`sin-komedyen`, gençlik 22/34). Tekrar yayınlar, okul şarkıları ve capsler bu adları gençlerde canlı tutuyor olabilir. Ölçülemeyen V boyutu tam burada.
- **Hakan Balta, Colin Kâzım-Richards** (adaylar). Bitiş tarihi eksik kulüp kayıtları yüzünden “aktif” görünüyorlar ve aday listesinin tepesine çıkıyorlar.
- **Mehmet Topal** (editör 44., gençlik 7.). 2012–2019 milli takım dönemi gençlik penceresiyle örtüşüyor. Ama gençlerin onu üretip üretmediği bilinmiyor.

**Sonuç:** açık veri endeksi, **otomatik değer belirlemek için yeterince iyi değil.** İnsan incelemesini sıralamak ve yeni cevaplara başlangıç değeri vermek için kullanılabilir. Bu belgenin bütün önerileri bu sınıra göre kuruldu.

### 4.5 Bir yeniden kalibrasyonun büyüklüğü (önizleme, uygulanmadı)

Önizlemenin kuralı:

- Bir sorunun mevcut değerleri aynı kalır.
- Yalnız kimin hangi değeri alacağı, editör sırası ile gençlik sırasının log-ortalamasına göre yeniden dağıtılır (%50 karışım).
- Sorunun dağılımı ve Σ korunur, yalnız sıra değişir.

| Soru | Kademesi değişecek cevap (%50 karışım) | Yalnız gençlik |
| --- | --- | --- |
| `spor-futbolcu` | 29 / 56 | 43 / 56 |
| `sin-oyuncu` | 25 / 43 | 30 / 43 |
| `muz-pop` | 15 / 50 | 26 / 50 |
| `sin-yesilcam` | 15 / 46 | 24 / 46 |
| `tarih-osmanli-kisi` | 13 / 37 | 23 / 37 |

Bu boyutta bir değişiklik bir vekil endeksine dayanarak yapılamaz. Bağımsız kanıtla (panel, oyun verisi) desteklenen, sürümlü ve fark raporlu bir karar olmalı (§6, §9).

## 5. Türe göre ağırlık profilleri (deneysel öncüller)

| Tür | L | C | G | S | M | V | Gerekçe | Bankadan soru |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Futbolcu | .20 | .25 | .25 | .15 | .10 | .05 | Gençler canlı izledikleri ve sosyal medyada gördükleri oyuncuları tanır; efsaneler ancak uzun dönem maruziyetle | `spor-futbolcu` |
| Diğer sporcu | .15 | .25 | .25 | .20 | .10 | .05 | Görünürlük turnuva dönemlerinde sıçrar (Filenin Sultanları) | `spor-voleybol` |
| Teknik direktör | .30 | .30 | .20 | .05 | .10 | .05 | Bugünkü kulüp ve basın toplantıları belirleyici | `spor-hoca` |
| Yeşilçam oyuncusu | .45 | .10 | .05 | .05 | .25 | .10 | Gençler bu adları tekrar yayınlar ve capsler üzerinden tanır; güncel etkinlik yok | `sin-yesilcam` |
| Güncel oyuncu | .15 | .30 | .20 | .25 | .05 | .05 | Diziler, yayın platformları, sosyal medya | `sin-oyuncu` |
| Komedyen | .10 | .25 | .20 | .30 | .05 | .10 | Stand-up ve çevrimiçi video ağırlıklı | `sin-komedyen` |
| Güncel müzisyen | .10 | .30 | .20 | .30 | .05 | .05 | Dinlenme listeleri, kısa videolar | `muz-pop`, `muz-rap`, `muz-rock` |
| Tarihî kişi | .50 | .20 | 0 | 0 | .20 | .10 | Müfredat (M), tarihî diziler ve oyunlar (C), capsler (V); kuşak örtüşmesi anlamsız | `tarih-osmanli-kisi`, `tarih-kurtulus`, `tarih-kadin` |
| İnternet kişiliği | .05 | .30 | .10 | .40 | 0 | .15 | Neredeyse bütünüyle platform görünürlüğü | Bankada soru yok; profil denenmedi |
| Marka | .20 | .25 | 0 | .30 | .15 | .10 | Mağaza ve ürün varlığı, reklam, marka hesapları | `gun-gida`, `gun-giyim`, `gun-market` (bağlantı zayıf; endeks hesaplanmadı) |
| Gündelik nesne, yemek, doğa | — | — | — | — | — | — | Biyografik medya kavramı uymaz. Yaygınlık ve günlük maruziyet belirler; açık sinyal yok. **Panel ve editör yerleştirmesi** | `mutfak-*`, `doga-*`, `gun-gelenek` |

**Uydurma süreci (panel verisi gelince):**

1. Her tür için R_hedef (tanıma testi) ve F (serbest hatırlama) boyut puanlarına karşı regresyonla uydurulur. Önceki ağırlıklar düzenlileştirme hedefi olarak kullanılır.
2. Çapraz doğrulama yapılır.
3. Sonuç sürümlü bir profil olarak yayımlanır.
4. Profil değişirse yalnız *yeni* cevapların başlangıç değerleri ve inceleme sıraları etkilenir. Mevcut değerler ancak ayrı, onaylı bir yeniden kalibrasyonla değişir.

## 6. Hakan Şükür ve Arda Güler

| | Hakan Şükür | Arda Güler |
| --- | --- | --- |
| Bugünkü değer | %27,66 — Yüzey (10 puan) | %12,46 — Resif (20 puan) |
| Editör sırası | 1 | 2 |
| Genel endeks sırası | 10 | 8 |
| Gençlik endeksi sırası | 32 | 13 |
| Milli dönem | 1993–2008, 112 maç | 2022–sürüyor, 38 maç |
| Kuşak örtüşmesi (G) | 0,00 | 0,62 |
| Güncel görünürlük (C) | 0,03 | 1,00 |
| Sitelink | 59 | 67 |
| Takipçi verisi (Wikidata) | YouTube 148 bin (2025) | X 697 bin (2023) |
| Ağırlık çekilişlerinde (1.000) gençlik endeksinin öne koyduğu | %0 | **%100** |

**Sonuç:**

1. **Yön sağlam.** Hangi makul ağırlık seçilirse seçilsin, genç kitlede Arda Güler’in Hakan Şükür’den daha görünür olduğu sonucu çıkıyor.
   - Hakan Şükür’ün tarihsel sportif önemi ona otomatik olarak “gençlerin en çok bildiği futbolcu” değerini vermemeli. Bugünkü %27,66 bu açıdan sorgulanmalı.
2. **Büyüklük bilinmiyor.** Açık veri Hakan Şükür’ü 32. sıraya koyuyor. Bu, karşı yönde bir hata olabilir:
   - 2002 Dünya Kupası görüntüleri, 11. saniye golü, siyasi haberler ve çevrimiçi içerik onu gençlerde görünür tutuyor olabilir;
   - bu görünürlük V boyutunda ve haber kapsamında, ikisi de ölçülemedi.
3. **Model otomatik bir şey yapmaz.**
   - `spor-futbolcu`ta editör değerleri ile sinyal arasındaki uyum ρ = −0,01. Soru “çapa–sinyal çelişkisi” olarak işaretlenir ve **panel kalibrasyonunun ilk sorusu** olur.
   - Önizleme, olası bir yeniden kalibrasyonun ölçeğini gösteriyor; uygulanmadı:

     | Önizleme | Hakan Şükür | Arda Güler | Değişen kademe |
     | --- | --- | --- | --- |
     | %50 karışım | %4,34 (Gece Yarısı) | %7,82 (Alacakaranlık) | 56 cevabın 29’u |
     | Yalnız gençlik | %0,51 | %1,44 | — |

     İkisi de kanıtsız uygulanamayacak kadar büyük ve güvenilmez.
   - Gerçek değerler panelden gelir, sürümlü bir kalibrasyon olarak fark raporuyla insana sunulur, sonra oyun verisiyle (Bayes karışımı ve histerezis) güncellenir.
4. **Hakan Şükür’ün sportif önemi “önem” alanında yaşar** (not, ipucu). Puanı belirlemez.

## 7. Tarihsel ya da kültürel önemi yüksek ama az bilinen cevaplar

**İlke: geçerlilik, önem ve sıklık üç ayrı şeydir.**

- **Geçerlilik:** cevap doğru mu? Bu soru kaynağa ve kurallara bağlıdır, tanınırlıkla ilgisi yoktur. Matrakçı Nasuh, Lagari Hasan Çelebi ve Itri bu yüzden oyunda kalır.
- **Önem:** editör alanıdır. Cevabın sonrasında gösterilen notu (bankada `note` alanı zaten var), ipuçlarını ve ayrı soru tasarımını besler. **Sıklığa ya da tanınırlığa eklenmez.**
- **Sıklık:** oyuncuların gerçekten kaçının bu cevabı verdiğidir. Az bilinen önemli bir ad düşük sıklık alır, yani **Abis ya da Hadal kademesine düşer ve daha çok puan getirir.** Bilgi ödüllendirilir, cezalandırılmaz.

Bu yapıda “yapay yüksek tanınırlık” iki yoldan engellenir:

1. Önem F’ye girmez.
2. Uzun dönem maruziyet (L), gençlik profillerinde sınırlı ağırlıkla ve yalnız panelle kalibre edildikten sonra etkili olur.

**Bankadan örnekler** (yalnız karşılaştırma; değer değişmedi):

| Cevap | Soru | Bugün | Genel / gençlik sırası | Not |
| --- | --- | --- | --- | --- |
| Lefter Küçükandonyadis | `spor-futbolcu` | %2,21 Gece Yarısı | 46 / 45 | Editör sırası 9. Önemi büyük, gençlerde görünürlüğü düşük. Kanıt gelirse muhtemelen Abis/Hadal, yani daha çok puan |
| Metin Oktay | `spor-futbolcu` | %2,53 Gece Yarısı | 50 / 51 | Aynı durum |
| Matrakçı Nasuh | `tarih-osmanli-kisi` | %1,40 Abis | 28 / 28 | Muhteşem Yüzyıl’da karakter (Wikidata). Kurgu yoluyla maruziyet, açık veride nadiren yakalanıyor |
| Lagari Hasan Çelebi | `tarih-osmanli-kisi` | %1,57 Abis | 27 / 27 | Değer ve kademe olduğu gibi kalır; panel bekler |
| Itri | `tarih-osmanli-kisi` | %0,82 Abis | 37 / 37 | Aynı |
| Ajda Pekkan | `muz-pop` | %7,93 Alacakaranlık | 5 / 30 | Genelde tepe, gençlik endeksinde 30. |
| Cem Karaca, Erkin Koray | `muz-rock` | %5,78 / %2,35 | 4 / 24 ve 9 / 18 | Önemli, gençlikte düşük görünür |

**Ters yöndeki koruma:** “eskimeyen” adlar güncel etkinlik yok diye otomatik olarak düşürülmemeli.

- Kemal Sunal, Barış Manço ve Zeki Alasya bu riski taşıyor: açık veri endeksi onları gençlikte aşağıya koyuyor, oysa tekrar yayınlar ve okul şarkıları gençlerde canlı tutuyor olabilir.
- İki yönde de karar yalnız panel ve oyun verisinindir.

Tam liste: `recognition-tables.md`, “Tarihsel ya da kültürel önemi yüksek…” bölümü.

## 8. Yeni cevaplar: gözden geçirilmiş puanlama (çapa ilkesi korunur)

**Kural değişmedi:** yeni cevabın değeri yalnız kendi kanıtından ve sorunun dondurulmuş ayarlarından gelir. Mevcut hiçbir cevap okunup yeniden yazılmaz.

Simülasyonda 705 aday puanlandı; çapaların hepsi aynen kaldı (doğrulandı).

**Zincir:**

1. **Tür profili** sorunun varlık türünden seçilir (§5).
2. **Gençlik endeksi** donmuş çapa ölçeğiyle hesaplanır. Adayın her girdisi, *çapaların* ham değerleri içindeki yüzdeliğe çevrilir. Böylece aday eklemek ölçeği oynatmaz.
3. **Başlangıç değeri** dilim eşlemesiyle bulunur: adayın gençlik yüzdeliği çapalar içinde neyse, çapaların aynı yüzdelikteki değeri.
4. Değer, **soru başına dondurulmuş bir keşif indirimiyle** (`d_q`) çarpılır. Tabanı %0,01’dir.
5. **İnceleme sınırı:** üstündeki tahminler insana gider (§9).
6. **Kalibrasyon kapısı:** sorunun çapaları ile sinyali arasındaki Spearman deneysel olarak 0,4’ün altındaysa, toplu otomatik puanlama panel kalibrasyonuna kadar **kapalıdır**. Tek tek editör eklemesi açıktır.

   | Durum | Sorular |
   | --- | --- |
   | Kapı açık | `spor-voleybol` 0,79; `tarih-kurtulus` 0,59; `sin-yesilcam` 0,57; `tarih-osmanli-kisi` 0,52; `tarih-kadin` 0,51 |
   | Kapı kapalı | `spor-futbolcu` −0,01; `sin-oyuncu` 0,21; `muz-rock` 0,28; `spor-hoca` 0,31; `sin-komedyen` 0,32; `muz-pop` 0,39; `muz-rap` 0,39 |

**Neden kapı gerekli?** `spor-futbolcu`ta gençlik endeksi çapalara uydurulmaya çalışıldığında eğim sıfıra yakın çıktı.

- Bütün adaylar %0,78–%0,82 aralığına düştü.
- Çapalar ile sinyal uyuşmuyorsa, sinyal o çapalarla kalibre edilemez. Bağımsız kanıt gerekir.

**Neden partiyi ölçekleyen bütçe kaldırılıyor?** Sürüm 1’de U aşılırsa yeni partinin hepsi aynı oranda küçültülüyordu. Bu, sonucu partinin büyüklüğüne ve sırasına bağlıyor. Aynı aday, Cengiz Ünder (dilim tahmini %1,44):

| Eklenme biçimi | Sonuç |
| --- | --- |
| Tek başına (bütçe bağlamaz) | %1,44, Abis |
| 705 kişilik partiyle, U=%10 | indirim 0,038 → yaklaşık %0,05, Hadal |

Aynı kanıta iki farklı kademe adil değil.

- Bunun yerine `d_q` soru başına **bir kez** belirlenir (başlangıçta varsayımdan, sonra panelden) ve donar.
- U artık bir **Σ izleme eşiğidir**: toplam aşılırsa soru incelemeye düşer, kimse otomatik küçültülmez.

## 9. Kuyruk bütçesi ve inceleme sınırı: yeniden değerlendirme

**Durum:** ikisi de **kanıtla desteklenmemiş deneysel varsayımlardır.** Kayıtlarda `experimental: true` ve sürüm numarasıyla tutulmalıdır.

**Duyarlılık** (705 aday, dilim eşlemesi; `recognition-tables.md` son bölüm):

| İnceleme sınırı | Sınır | İncelemeye giden | Otomatik puanlanan (U %2–%20) | U yokken Σ eklenen |
| --- | --- | --- | --- | --- |
| Medyan | %0,59 | 38 | 667, hepsi Hadal | %222 |
| 75. yüzdelik | %1,33 | 11 | 694, hepsi Hadal | %243 |
| Gece Yarısı eşiği | %2 | 4 | 701, hepsi Hadal | %254 |
| Sınır yok | — | 0 | 705, hepsi Hadal | %263 |

**Okuma:**

- **Toplu partide U’nun değeri (%2–%20) kademeyi değiştirmiyor**, hepsi Hadal. Yalnız derinliği ve Σ’yı değiştiriyor. Ama hiç bütçe olmazsa Σ %222–263 şişiyor ve 125–159 aday Abis’e çıkıyor (sınır yoksa 4’ü Gece Yarısı’na).
- **Küçük eklemelerde** U zaten bağlamaz. Belirleyici olan tahmincinin kalitesi ve `d_q`’dur.
- **İnceleme sınırı iş yükünü belirler** (38 / 11 / 4 / 0). Ayrıca listede eksik güçlü bir cevabın otomatik puanlanma riskini belirler.
- Açık veri tahmincisi zayıf olduğu için şimdilik **sıkı sınır (medyan)** daha güvenli. 705 adayda 38 inceleme, kabul edilebilir bir yük.

**Kanıt planı (sınırların kalkması için):**

1. **Hedef yaş paneli.** Önce 18–25; 14–17 için veli onayı ve KVKK değerlendirmesi gerekir. Karşılaştırma için bir genel yetişkin grubu da olmalı. Beş pilot soru, her tür için bir: `spor-futbolcu`, `sin-oyuncu`, `muz-pop`, `tarih-osmanli-kisi`, `gun-gida`.
   - **Serbest hatırlama** (25 saniye): F’nin yaklaşığı, baş payları, listede olmayan geçerli cevapların payı (U).
   - **Tanıma testi**, sahte adlarla düzeltilmiş: R_hedef.
   - Soru başına yaklaşık 300 kişi baş payları ve U için yeterli. Tek tek Hadal/Abis ayrımı için yetmez (±0,57 puan); bu ayrım oyun verisinin işi.
2. **Oyun kayıtları:** payda sunulan tur. Iskaların içinden sonradan geçerli sayılanlar U’yu ölçer.
3. **Gölge puanlama:** tahminler oyuncuya gösterilmeden kaydedilir ve oyun verisiyle karşılaştırılır.
4. **Deneysel etiketin kalkma ölçütü** (öneri):
   - yeterli örneği olan cevapların en az %80’inde tahmin ölçülen kademeye ±1 kademe içinde;
   - U, güven aralığıyla ölçülmüş;
   - incelemeye düşen adayların çoğu gerçekten yüksek sıklıkta çıkmış (sınırın isabeti).

## 10. Şema eklemeleri (ortak hat için; şimdi yapılmadı)

**Her cevap:**

- `freq` ve kaynağı, güveni, kalibrasyon sürümü (sürüm 1’deki gibi).
- `recognition.target` ve `recognition.public`: değer, kaynak (panel ya da tahmin), güven, tarih.
- `visibility`: boyut puanları, ham girdiler, her girdinin kaynağı ve ölçüm tarihi (takipçi anlık görüntüsü tarihi gibi).
- `importance`: editör notu ya da etiketi.
- `validity`: ayrı.

**Her soru:**

- `entityType` ve `profileVersion`.
- `anchorSignalRho` ve kapı durumu.
- `d_q`, `reviewCap`, `sumWatch` (U), her biri `experimental` bayrağıyla.

## 11. Senden beklenen kararlar

1. Puanlanan tek niceliğin F (Nadir oyuncularındaki sıklık) olduğu; R_hedef, R_genel ve önemin ayrı alanlarda tutulduğu ayrımı onaylıyor musun?
2. Açık veri gençlik endeksi yalnız inceleme sıralaması ve yeni cevap başlangıç değeri için kullanılsın; mevcut değerler yalnız panel ya da oyun verisine dayanan, onaylı bir yeniden kalibrasyonla değişsin mi?
3. Kalibrasyon kapısı (çapa–sinyal ρ < 0,4 ise toplu otomatik puanlama kapalı) ve partiyi ölçekleyen bütçe yerine dondurulmuş `d_q` uygun mu?
4. Hedef yaş paneli (önce 18–25, beş pilot soru) ortak hattan önce mi, onunla paralel mi yürüsün? Paneli kim yürütecek?
5. Türkçe Vikipedi girdileri için `NADIR_PILOT_UA` değerini kendi iletişim bilginle ayarlamak ister misin? Ayarlanmazsa bu girdiler kapalı kalır.
