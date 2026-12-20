# Görev 6A.1: yeni sorularda soruya özgü nadirlik ve yaygın cevap kapsamı (staging)

**Durum:** staging geliştirme kontrol noktası olarak onaylandı (2026-12-20); üretim yayını için onaylı değil. Onayla birlikte istenen düzeltmeler 10. bölümde.

- Üretim bankası (`data/`) ve model dosyası (`rarity/config/model.json`, `0.2.0-exp.3`) değişmedi.
- Bütün değişiklikler staging bankasında ve yeniden kullanılabilir altyapıda (staging aracı, motor girdileri, eşleştirici seçeneği).
- Görev 6B uygulanmadı. Arayüz değişmedi.

Kademeler: T1 Yüzey (10 puan) · T2 Resif (20) · T3 Alacakaranlık (35) · T4 Gece Yarısı (55) · T5 Abis (80) · T6 Hadal (100).

## 1. Düz 17 sorunun nedenleri

| Neden | Etkilediği sorular |
|---|---|
| Uluslararası dil bağlantıları 150'de doyuyor; trwiki yalnızca var/yok (sabit 0,6) olarak giriyor | kulüpler, NBA, ülkeler, başkentler |
| Yalnız Vikipedi kanıtı → "dar kanıt" tavanı T3 | anime, Pokémon, YouTuber, yayıncı, Ballon d'Or |
| Oyun içi karakterlerin hiç Vikipedi maddesi yok (dil bağlantısı 0, trwiki yok) | LoL, Valorant, Minecraft, GTA |
| Soruya özgü bir sinyal yoktu (kulübün başarısı, oyuncunun ödülleri, karakterin katalog kaydı) | 17 sorunun hepsi |

Eşikler ve güven seviyeleri değiştirilmedi, çünkü sorun eşiklerde değil girdilerdeydi.

## 2. Kullanılan yeni sinyaller

Yeni sinyaller soru türüne göre seçiliyor ve motora **ayrı bir parametre ailesi** (`domain`) olarak giriyor. Her tür kendi ağırlığını taşıyor; yapılandırma `tools/bank-src/new-question-rarity.json` dosyasında, yalnız 17 soru için. Bütün sayımlar Wikidata'dan geliyor (`query.wikidata.org`, hedefli sorgular). Hepsi sabit bir mutlak log ölçeğinde; cevap havuzuna göre sıralama yok.

| Tür | Sorular | Bileşen (Wikidata) |
|---|---|---|
| team | UCL, Avrupa kulübü, NBA | dış katalog kimlikleri; kazanılan sezon/kupa sayısı (P1346) |
| state | DK ülkesi, Asya/Afrika ülkesi, Avrupa başkenti | dış katalog kimlikleri |
| player | Ballon d'Or | kimlikler; ödül sayısı (P166) |
| character | LoL, Valorant, Minecraft, GTA, Pokémon | kimlikler (oyun veritabanları, wiki'ler) |
| work | Pixar, anime | kimlikler |
| creator | yabancı yayıncılar | kimlikler |
| creator-tr | Türk YouTuber | kimlikler; Türk platform takipçi sayısı (P8687) |

Kurallar:

- **Sıfır sayım kanıt sayılmaz.** Wikidata kapsamı eksik; katalogda olmayan bir Türk YouTuber tanınmıyor demek değil. Sıfır sayım ne endeksi düşürür ne de güveni artırır. Eksik kanıt hiçbir yerde yüksek nadirlik olarak okunmuyor.
- **Doğrulanmış dar kanıt tavanı.** Dar kanıtlı bir cevap, en az iki bağımsız kanıt ekosistemi tarafından destekleniyorsa (Vikipedi aileleri tek ekosistem sayılır) T4'e inebilir; aksi halde tavan T3. T5 ve T6'ya dar kanıtla hiç inilmez.
- **Rekabetçi rotasyon işareti.** En az 20 cevabın %90'ı tek kademedeyse soru `meta.competitiveRotation.suitable=false` alır.
- Kullanılmayanlar: Pageviews (Wikimedia'nın sayfa görüntüleme API'si), tr.wikipedia API (genel User-Agent ile HTTP 429), sıra ve havuz büyüklüğü, varlık başına elle sıralama.
- "Görünme sayısı" (P1441/P674) denendi ve gürültülü çıktığı için çıkarıldı.

## 3. 17 soru: öncesi → sonrası (T1/T2/T3/T4/T5/T6)

| Soru | Tür | Önce | Sonra | Durum |
|---|---|---|---|---|
| spor-ucl-kulup | team | 24/0/0/0/0/0 | 19/5/0/0/0/0 | ayrışıyor |
| spor-dk-ulke | state | 87/1/0/0/0/0 | 82/5/1/0/0/0 | **düz** (T1 %93) |
| spor-avrupa-kulup | team | 152/3/0/0/0/0 | 22/102/31/0/0/0 | ayrışıyor |
| spor-nba-takim | team | 29/1/0/0/0/0 | 0/19/11/0/0/0 | ayrışıyor |
| spor-ballon-dor | player | 3/44/0/0/0/0 | 7/29/11/0/0/0 | ayrışıyor |
| sin-pixar | work | 0/2/28/1/0/0 | 0/22/9/0/0/0 | ayrışıyor |
| sin-anime | work | 5/52/534/0/0/0 | 16/374/201/0/0/0 | ayrışıyor |
| oyun-lol | character | 0/0/180/0/0/0 | 0/0/177/3/0/0 | **düz** (T3 %98) |
| oyun-valorant | character | 0/0/30/0/0/0 | 0/0/30/0/0/0 | **düz** (T3 %100) |
| oyun-minecraft | character | 0/1/296/0/0/0 | 1/0/295/1/0/0 | **düz** (T3 %99) |
| oyun-gta | character | 0/5/182/2/0/0 | 0/2/182/5/0/0 | **düz** (T3 %96) |
| oyun-pokemon | character | 1/26/1201/0/0/0 | 2/16/626/584/0/0 | ayrışıyor |
| dij-tr-youtuber | creator-tr | 1/0/78/3/0/0 | 2/13/60/9/1/0 | ayrışıyor |
| dij-yayinci | creator | 2/5/72/0/0/0 | 7/28/34/12/0/0 | ayrışıyor |
| dunya-avrupa-baskent | state | 51/0/0/0/0/0 | 10/40/1/0/0/0 | ayrışıyor |
| dunya-asya-ulke | state | 45/5/0/0/0/0 | 39/11/0/0/0/0 | ayrışıyor |
| dunya-afrika-ulke | state | 54/0/0/0/0/0 | 44/10/0/0/0/0 | ayrışıyor |

- **Hâlâ düz: 5 soru.** spor-dk-ulke, oyun-lol, oyun-valorant, oyun-minecraft ve oyun-gta. Beşi de rotasyona uygun değil olarak işaretli (`summary.newQuestions.unsuitableForRotation`). Bu oyunların karakterleri için Wikidata'da ayırt edici bir kanıt yok; kanıt uydurulmadı.
- 1.286 cevabın kademesi değişti; hepsi yapılandırılan 17 sorunun 16'sında. Bunların dışında hiçbir cevabın kademesi, puanı ya da konumu değişmedi.
- Yeni soruların toplam dağılımı: önce 1692/4267/7979/304/32/1, sonra 1498/4809/7054/915/33/1.

## 4. Örnekler (staging'deki gerçek sonuçlar, öncesi → sonrası)

Sonuçlar elle yazılmadı; hepsi sinyallerden çıktı.

| Çift | Sonuç | Dayanak |
|---|---|---|
| Real Madrid / Nottingham Forest | T1→T1 / T1→**T2** | kimlik 89 vs 34, kupa/sezon 129 vs 18 |
| Pikachu / Dunsparce | T1→T1 / T3→**T4** | kimlik 67 vs 11 |
| Paris / Bişkek | T1→T1 / — | Bişkek bu sorunun cevabı değil (Avrupa başkenti). Aynı modelle hesaplanınca T1→T2 (kimlik 274 vs 64). Başka örnekler: Vaduz ve Ankara T2, San Marino T3. |
| Lakers / Charlotte Hornets | T1→T2 / T1→T2 | aynı kademe, endeks 68,8 vs 58,4 (bkz. adil olmayabilecekler) |
| Iron Man / Wong | T1 / T3 (değişmedi) | sin-marvel düz değildi ve yapılandırılmadı. "character" türüyle denendiğinde Wong T4 oluyor; uygulanmadı. |

Başka iyileşmeler:

- SD Huesca T1→T3, Leeds T1→T2.
- Charizard T2→T1.
- Attack on Titan T3→T1.
- Rodri T2→T3.
- Pixar'da Arabalar, Nemo ve Coco T3→T2.
- Ulus başkentleri büyük ölçüde T1'den T2'ye indi.

**Adil olmayabilecek sonuçlar:**

- **Lakers ve Hornets aynı kademede (T2).** Endeks farkı var ama aynı aralığa düşüyorlar. Bulls, Celtics ve Warriors da T2.
- **Naruto ve One Piece T2'de, Attack on Titan T1'de.** Kimlikler bazen manga ya da seri maddesinde toplanıyor.
- **Reynmen ve Kafalar T3 (35 puan), Enes Batur T2.** Türk YouTuber kanıtı hâlâ zayıf; bu cevaplar muhtemelen olması gerekenden nadir puanlanıyor.
- **Gizem Güven T5 (80 puan, model güveni orta, 10 kimlik).** Tek T5 cevap; büyük olasılıkla fazla cömert.
- **dij-tr-youtuber'da Cenk Uygur ve Hasan Piker T1.** Türk-Amerikalı yayıncılar; takipçi sinyali bu soruda ABD'deki ünlerini de taşıyor.
- **dij-yayinci'da dar kanıtla T1 olanlar:** Logic, T-Pain, Sergio Agüero, IShowSpeed ve Jacksepticeye. Kimlikleri başka alanlardaki ünlerinden geliyor.
  - Aynı soruda iki yetişkin içerik oyuncusu da T1 (Adriana Chechik, Sasha Grey). Bu nadirlikten ayrı bir **içerik uygunluğu sorunu**; editör kararı gerekiyor.
- **Türk yayıncılar Pqueen ve Tarık Çelik T4.** Türk izleyici için muhtemelen fazla nadir.
- **Toy Story (Oyuncak Hikâyesi) T3.** Görev 6A'dan kalan bir durum: film profilindeki yaş ağırlığı.

## 5. 57 prob

| Sınıf | Sayı | Kurtarılan |
|---|--:|--:|
| Yanlış soru kapsamı (kaynak sınıfı fazla dar) | 17 | 17 |
| Eksik geçerli varlık | 12 | 8 |
| Geçersiz önerilen cevap | 9 | 0 |
| Hatalı kaynak verisi | 7 | 7 |
| Eksik takma ad | 6 | 6 |
| Belirsiz girdi | 4 | 0 |
| Eşleştirici sınırı | 2 | 2 |
| **Toplam** | **57** | **40** |

**Kabul oranı (aynı 616 prob):** 559/616 (%90,7) → **597/616 (%96,9)**.

- 40 prob kurtarıldı.
- 2 prob artık **bilinçli olarak belirsiz**: "Dumbledore" ve "Snape" (sin-harry-potter). Önceden kademesi daha yaygın olan karaktere gidiyorlardı; şimdi "tam adını yaz" ipucu alıyorlar (bkz. 10. bölüm). Test bunların ipucu döndürmesini, hiçbir zaman tek bir cevaba ya da "yok"a gitmemesini istiyor.
- Önceden kabul edilen diğer 557 probun hepsi hâlâ kabul ediliyor.
- Kalan 17 prob silinmedi; `knownGaps` olarak testte duruyor. Geçersiz ya da belirsiz girdiler zorla kabul ettirilmedi.

Kurtarılmayanların gerekçeleri:

- **Geçersiz önerilen cevap (9):**
  - Ajax, Porto, Benfica: büyük 5 lig dışında.
  - Diriliş: Netflix yapımı değil.
  - Prime, Powerade: enerji değil spor içeceği.
  - Starbucks: fast food değil, kahve zinciri.
  - Apple Watch: marka değil, ürün serisi.
  - Ravioli: mutfak-italyan sorusunun kapsamı dışında; mutfak-makarna sorusunda zaten var.
- **Wikidata'da kaydı ya da kaynağı yok (4):** Murat Soner, Unlost, TOD, Reeder.
- **Belirsiz girdi (4):** Okey, Kore, Frank, Rupi. Bunları kabul etmek yanlış eşleşme riski doğurur.

Tam liste Ek B'de.

## 6. Yeni cevaplar ve takma adlar

**35 yeni cevap:**

- 34 editoryal varlık, `pipeline/content/editorial/6a1/` altında 18 dosyada. Her biri bir Wikidata QID'ine bağlı ve kaynak kimliği `ed-6a1-common`. Örnekler: Reynmen, Enes Batur, Kafalar, BluTV, Casper, Uludağ Gazoz, Cola Turka.
- Tempura. Otomobil "Tempra" ile çakışma kuralı düzeltilince kurtarıldı.

**10 editör takma adı:**

- Elraenn ×2 ve wtcN ×2 (YouTuber ve yayıncı sorularında).
- MSI, Mocha, Macchiato, Atari, X: `staging-qc.json` dosyasında 9 kayıt.
- Monster: editör kararıyla.

Yan etkiler:

- Paylaşılan kısa adlar artık kademeye bağlı değil (10. bölüm).
- Staging bankası 22.409 cevap (önce 22.374); 4.431 cevap bekliyor.
- Hiçbir cevap kaldırılmadı.

## 7. Altyapı değişiklikleri

| Dosya | Değişiklik |
|---|---|
| `rarity/core/signals.mjs`, `parameters.mjs` | Soru bağlamı bileşenleri `domain` parametresine giriyor. Model dosyası aynı. |
| `tools/stage-new.mjs` | `contextModel`, `contextOf`, `evidenceEcosystems`, `narrowCeiling`, `rotationOf` |
| `tools/stage-bank.mjs` | Bağlam profilleri ve ekosistem tavanı; rotasyon işareti; yeni sorularda kategori dışı bulanık çakışma kuralı (yalnız cevabın kendi adı için); `oneCharExact` seçeneği |
| `src/core/match.js`, `src/config.js` | `oneCharExact`: tek harfli girdi yalnız tek harfli bir yazımla tam eşleşir. Üretimde kapalı (`false`), staging'de açık. |
| `tools/check-bank.mjs` | Bankanın kendi `manifest` eşleştirici ayarlarıyla doğruluyor. Üretim davranışı aynı. |
| `pipeline/tools/context-signals.mjs` | Hedefli Wikidata sayımları. Çıktısı `pipeline/content/signals/`, gitignore'da ve yeniden üretilebilir. Cevap başına girdiler `staging/meta/additions.json` içinde kayıtlı. |
| `pipeline/batches/intl-v1.mjs`, `pipeline/content/editorial/6a1/`, `pipeline/content/decisions/` | Editoryal kurtarma kaynağı ve 3 editör kararı |

Yeniden üretim:

```bash
NODE_USE_ENV_PROXY=1 node pipeline/tools/context-signals.mjs
```

```bash
node tools/stage-bank.mjs
```

## 8. Testler

| Kontrol | Sonuç |
|---|---|
| `npm test` | 123/123 |
| `node --test pipeline/tests/*.test.mjs` | 35/35 |
| `node --test rarity/tests/*.test.mjs pilot/tests/*.test.mjs` | 99/99 |
| `npm run check:rarity` | güncel (`0.2.0-exp.3+757699d031da`) |
| `check-bank` (üretim ve staging) | ikisi de OK, 0 hata |
| `git status data/` | temiz |
| Tarayıcı (çevrimdışı) | staging'de 42 tur (19'u yeni soru), production'da 14 tur. Kademe uyuşmazlığı 0, dış istek 0, hata 0. |

Tablodaki sayılar ilk inceleme turuna ait; düzeltmeler sonrası güncel sonuçlar 10. bölümde.

Yeni regresyon testleri:

- 40 kurtarılan prob ve 616 probun toplamı.
- 57 probun sınıflandırması.
- Yanlış eşleşmeler: tek harf, belirsiz girdiler.
- `oneCharExact` (üretimde kapalı).
- Doğrulanmış tavan; sıfır sayımın kanıt sayılmaması.
- `rotationOf`, 17 sorunun yapılandırması ve rotasyon işareti.

## 9. Sınırlar

- **Kimlik sayıları Wikidata'nın kataloglama alışkanlığını ölçer.** Tanınırlığı yalnız dolaylı olarak yansıtır ve bir madde serinin mi eserin mi olduğuna göre değişir.
- **Bu sinyaller tanınırlık ölçer, kendiliğinden hatırlamayı değil.** Oyuncuların gerçekte hangi cevabı ne sıklıkla verdiği ölçülmedi.
- **Bazı editoryal bilgiler kaynakla doğrulanmadı.** Çağlar Söyüncü'nün Premier Lig geçmişi, Casper'ın telefon ve bilgisayar markası olması ve dizilerin hangi platformda yayınlandığı editör bilgisine dayanıyor. QID'ler doğrulandı; bu bilgiler doğrulanmadı.
- **Ülke soruları hâlâ ağırlıklı olarak T1.** Türkiye ile ilgililik, nüfus ve turizm sinyali eklenmedi (yeni kaynak araştırması gerekirdi).
- **5 düz soru ancak oyun içi popülerlik verisiyle ayrışabilir.** Bu veri ücretsiz ve izinli bir kaynakta yok.
- **Kalibrasyon yok.** Kademeler sabit eşiklerle hesaplanıyor; anket ya da oyun verisiyle doğrulanmadı.
- **Dış kimlik sayıları tanınırlığın vekilidir, ölçüsü değil.** Bir maddenin kaç dış katalogda (oyun veritabanı, film arşivi, spor istatistik sitesi) kaydı olduğu, o kataloglara giren topluluğun ilgisini yansıtır. Türkiye'deki oyuncuların ne kadar tanıdığını doğrudan ölçmez.
  - Çok katalogda olan niş varlıklar fazla yaygın, katalog dışı kalan popüler varlıklar (çoğu Türk içerik üreticisi) fazla nadir görünebilir.
  - Kataloglar yıllar içinde büyüdüğü için eski ve yeni varlıklar eşit koşulda değil.
- **Başka alandaki ün işareti Wikidata meslek kayıtlarına dayanıyor.** YouTuber'ların bir kısmı küçük rolleri yüzünden "oyuncu" olarak da kayıtlı; bu yüzden işaret geniş tutuluyor (319 cevap). İşaret inceleme içindir; kademeyi değiştirmez.
- **Tam ad kuralı sınırda kalan durumlar üretebilir.** Bir cevabın kendi İngilizce etiketi tam olarak girilen yazımsa o cevaba gider: "Toy Story" ilk filme, "Barty Crouch" Barty Crouch Sr'a, "Odyssey" Magnavox Odyssey'ye. Bu kural kademeden bağımsız ama editör tarafından gözden geçirilmeli.

## 10. Onay sonrası düzeltmeler

### Düz sorular

Hâlâ düz olan 5 soru (spor-dk-ulke, oyun-lol, oyun-valorant, oyun-minecraft, oyun-gta) staging bankasında kalıyor. `meta.competitiveRotation.suitable=false` işaretleri gelecekteki kalibrasyon için korunuyor.

### Yayıncı uygunluğu ve başka alandaki ün

- **Uygunluk yalnızca sorunun kendi ölçütüne bağlı.** dij-yayinci için bu ölçüt Wikidata'da "çevrimiçi yayıncı" ya da "Twitch yayıncısı" mesleği (P106) ve editör listeleri, yani gerçek yayın etkinliği.
- **Kimse önceki ya da başka mesleği yüzünden çıkarılmadı.** Logic, T-Pain, Sergio Agüero, Hikaru Nakamura ve yetişkin film oyuncuları bankada duruyor.
- **Yeni işaret `crossover-fame`.** Bu üç soruda (dij-yayinci, dij-tr-youtuber, dij-yabanci-youtuber) cevap aynı zamanda müzik, ekran, spor, yetişkin film, siyaset/medya ya da satranç/poker mesleklerinden birine kayıtlıysa işaretleniyor:
  - `staging/meta/review.json` içinde;
  - `meta.rarity.crossoverFame` alanında;
  - `summary.newQuestions.crossoverFame` listesinde.
  
  Bu cevapların tanınırlık tahmini o başka ünü taşıyor olabilir. İşaret kademeyi değiştirmez.
- **İşaretli cevap sayısı: 319** (dij-tr-youtuber 32, dij-yabanci-youtuber 240, dij-yayinci 47).
- **En dikkat çekenler (T1 olanlar):**
  - Sergio Agüero (spor), Logic ve T-Pain (müzik), Adriana Chechik ve Sasha Grey (yetişkin film): dij-yayinci;
  - Cenk Uygur ve Hasan Piker (siyaset/medya): dij-tr-youtuber.
- Meslek listesi yapılandırılabilir: `tools/bank-src/new-question-rarity.json` → `crossoverFame`.

### Takma ad uygunluğu nadirlikten ayrıldı

- **Eski kural:** iki cevabın paylaştığı bir kısa ad (soyadı, kulüp ekinin atılmış hali) daha yaygın kademedeki cevaba veriliyordu. Bir cevabın kademesi değişince bir girdinin hangi cevaba gittiği de sessizce değişebiliyordu (önceki turda Kocabıyık/Botez/Bellic/Vance örneği).
- **Yeni kural (`deriveAliases`):** kademe hiç girdi değil.
  - Bir cevabın kendi görünen adı ve kendi tam adı (İngilizce etiketi ya da kendi kısa biçimi olmayan kaynak takma adı) yalnızca ona aittir.
  - Bir kısa ad tek bir cevaba aitse o cevabın takma adı olur. Meşru, belirsiz olmayan takma adlar korunuyor.
  - Bir kısa ad birden fazla cevaba uyuyorsa (ya da başka bir cevabın adının başıysa) **hiçbir cevaba verilmez**. Soru bu girdiye **"Birden fazla cevaba uyuyor: tam adını yaz."** ipucuyla yanıt verir. Üretimdeki "Hangi Mehmed?" ipucuyla aynı mekanizma; tur açık kalır, hak harcanmaz.
  - Kuşak ekleri soyadı sayılmıyor: "Barty Crouch Junior" → Crouch, "Gary Payton II" → Payton.
- **Değişiklikler (commit edilmiş staging bankasına göre):**
  - Yeni sorularda 99 takma ad belirsiz olduğu için kaldırıldı. Bunların yerine 25 soruda 416 ipucu girdisi var. Örnekler:
    - Curry (Stephen/Seth/Eddy), Schumacher (Michael/Mick/Ralf), Antetokounmpo (üç kardeş);
    - Potter (7 karakter), Dumbledore (5), Snape (Severus/Tobias), Crouch (Sr/Jr), Skywalker (Luke/Anakin/Shmi);
    - Bellic, Vance, Kocabıyık (Arif/Burhan), Botez (Alexandra/Andrea), Monsters (iki Pixar filmi).
  - 26 takma ad eklendi:
    - 7'si editör (QC) takma adı;
    - 14'ü kuşak eki düzeltmesiyle bulunan soyadları: Downey, Sainz, Conley, Nance…; IShowSpeed için gerçek soyadı Watkins (Darren Watkins Jr., iki soruda);
    - 4'ü cevabın kendi tam adı: Siemens, Auschwitz, Odyssey, Barty Crouch;
    - 1'i sanatçı adı: Emma (Emma Marrone).
  - Üretimden gelen sorulardaki cevaplarda takma ad, kademe ya da puan değişikliği: **0**.
  - Kabul edilen problardan etkilenen: yalnızca Dumbledore ve Snape (5. bölüm).
- **Kademe değişikliğinin çözümlemeyi değiştiremeyeceği iki testle doğrulandı:**
  - `deriveAliases` farklı kademeler ve ters sıra ile aynı sonucu veriyor.
  - Staging bankasının bütün yeni sorularında cevap sırası ters çevrilip kademeler değiştirildiğinde her yazım, her ipucu ve örnek yazım hataları aynı sonuca gidiyor (>15.000 girdi).
  - Eşleştirici zaten kademe ya da yüzde okumuyor. Aynı anahtarı iki cevaba veren yazımları banka kontrolü reddettiği için sıra da sonucu etkilemiyor.

### Doğrulama (commit öncesi)

| Kontrol | Sonuç |
|---|---|
| `npm test` | 132/132 |
| `node --test pipeline/tests/*.test.mjs` | 35/35 |
| `node --test rarity/tests/*.test.mjs pilot/tests/*.test.mjs` | 99/99 |
| `npm run check:rarity` | güncel (`0.2.0-exp.3+757699d031da`) |
| `check-bank` (üretim ve staging) | ikisi de OK |
| Temiz checkout (commit edilecek dosyalar ayrı bir dizine çıkarıldı) | bütün test takımları ve iki banka kontrolü geçti, atlanan test yok |
| Yeniden üretim | `node tools/stage-bank.mjs --out=<başka dizin>` bankayı ve meta dosyalarını bayt bayt aynı üretiyor |
| Tarayıcı (temiz checkout'tan, çevrimdışı) | staging'de 35 tur (16'sı yeni soru), production'da 14 tur. Kademe uyuşmazlığı 0, dış istek 0, hata 0. |
| Oyun motoru | "Snape" ipucu verir ve turu açık bırakır; ardından "Severus Snape" puan alır. |
| Üretim varsayılanları | `CONFIG.fuzzy.oneCharExact=false`, `guardScope='all'`, `relaxNear=false`; `data/` değişmedi; Classic davranış parmak izi `c43132ef1dd7116e` (değişmedi) |

## Ek B: 57 prob

| Soru | Girdi | Sınıf | Sonuç |
|---|---|---|---|
| spor-premier-turk | Tugay Kerimoğlu | Hatalı kaynak verisi | ✅ → Tugay Kerimoğlu |
| spor-premier-turk | Çağlar Söyüncü | Hatalı kaynak verisi | ✅ → Çağlar Söyüncü |
| spor-avrupa-kulup | Ajax | Geçersiz önerilen cevap | — |
| spor-avrupa-kulup | Porto | Geçersiz önerilen cevap | — |
| spor-avrupa-kulup | Benfica | Geçersiz önerilen cevap | — |
| sin-netflix | Diriliş | Geçersiz önerilen cevap | — |
| sin-tr-dijital | Erşan Kuneri | Hatalı kaynak verisi | ✅ → Erşan Kuneri |
| sin-tr-dijital | Şahsiyet | Hatalı kaynak verisi | ✅ → Şahsiyet |
| sin-tr-dijital | Gibi | Hatalı kaynak verisi | ✅ → Gibi |
| oyun-konsol | Atari | Eksik takma ad | ✅ → Atari 2600 |
| oyun-mk | Kitana | Eksik geçerli varlık | ✅ → Kitana |
| dij-tr-youtuber | Enes Batur | Yanlış soru kapsamı | ✅ → Enes Batur |
| dij-tr-youtuber | Reynmen | Yanlış soru kapsamı | ✅ → Reynmen |
| dij-tr-youtuber | Murat Soner | Eksik geçerli varlık | — |
| dij-tr-youtuber | Kafalar | Yanlış soru kapsamı | ✅ → Kafalar |
| dij-yabanci-youtuber | Dude Perfect | Yanlış soru kapsamı | ✅ → Dude Perfect |
| dij-yayinci | Elraenn | Eksik takma ad | ✅ → Tuğkan Gönültaş |
| dij-yayinci | wtcN | Eksik takma ad | ✅ → Ferit Karakaya |
| dij-yayinci | Unlost | Eksik geçerli varlık | — |
| dij-sosyal-medya | X | Eşleştirici sınırı | ✅ → X (Twitter) |
| dij-sosyal-medya | YouTube | Yanlış soru kapsamı | ✅ → YouTube |
| dij-platform | BluTV | Eksik geçerli varlık | ✅ → BluTV |
| dij-platform | TOD | Eksik geçerli varlık | — |
| dij-mobil-oyun | Okey | Belirsiz girdi | — |
| marka-otomobil | Tesla | Yanlış soru kapsamı | ✅ → Tesla |
| marka-spor-giyim | Under Armour | Eksik geçerli varlık | ✅ → Under Armour |
| marka-spor-giyim | Kappa | Eksik geçerli varlık | ✅ → Kappa |
| marka-spor-giyim | Lescon | Eksik geçerli varlık | ✅ → Lescon |
| marka-telefon | Casper | Hatalı kaynak verisi | ✅ → Casper |
| marka-telefon | Reeder | Eksik geçerli varlık | — |
| marka-bilgisayar | MSI | Eksik takma ad | ✅ → Micro-Star International |
| marka-bilgisayar | Monster | Eksik geçerli varlık | ✅ → Monster Notebook |
| marka-bilgisayar | Casper | Hatalı kaynak verisi | ✅ → Casper |
| marka-enerji-icecegi | Prime | Geçersiz önerilen cevap | — |
| marka-enerji-icecegi | Powerade | Geçersiz önerilen cevap | — |
| marka-fast-food | Starbucks | Geçersiz önerilen cevap | — |
| marka-cikolata | Kinder | Eksik geçerli varlık | ✅ → Kinder |
| marka-cikolata | Ferrero Rocher | Eksik geçerli varlık | ✅ → Ferrero Rocher |
| marka-saat | Apple Watch | Geçersiz önerilen cevap | — |
| marka-luks | Dior | Yanlış soru kapsamı | ✅ → Dior |
| mutfak-italyan | Ravioli | Geçersiz önerilen cevap | — |
| mutfak-makarna | Lazanya | Yanlış soru kapsamı | ✅ → Lazanya |
| mutfak-makarna | Erişte | Yanlış soru kapsamı | ✅ → Erişte |
| mutfak-japon | Tempura | Eşleştirici sınırı | ✅ → Tempura |
| mutfak-japon | Mochi | Yanlış soru kapsamı | ✅ → Mochi |
| mutfak-japon | Teriyaki | Yanlış soru kapsamı | ✅ → Teriyaki |
| mutfak-kahve | Mocha | Eksik takma ad | ✅ → Caffè mocha |
| mutfak-kahve | Macchiato | Eksik takma ad | ✅ → Caffè macchiato |
| mutfak-dunya-tatli | Cheesecake | Yanlış soru kapsamı | ✅ → Cheesecake |
| mutfak-dunya-tatli | Sufle | Yanlış soru kapsamı | ✅ → Sufle |
| mutfak-dunya-tatli | Waffle | Yanlış soru kapsamı | ✅ → Waffle |
| mutfak-dunya-tatli | Krep | Yanlış soru kapsamı | ✅ → Krep |
| dunya-asya-ulke | Kore | Belirsiz girdi | — |
| dunya-para-birimi | Frank | Belirsiz girdi | — |
| dunya-para-birimi | Rupi | Belirsiz girdi | — |
| marka-gazli-icecek | Uludağ Gazoz | Yanlış soru kapsamı | ✅ → Uludağ Gazoz |
| marka-gazli-icecek | Cola Turka | Yanlış soru kapsamı | ✅ → Cola Turka |
