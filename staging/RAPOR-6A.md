# Görev 6A: uluslararası ve popüler kültür içerik genişletmesi (staging)

**Durum:** staging bankası oynanabilir. Staging geliştirme kontrol noktası olarak commit edildi (2026-12-20); üretim yayını için onaylı değil.

- Üretim bankası (`data/`) değişmedi.
- Görev 6B (gündelik ve çağrışım soruları) ve Görev 7 (35/35/30 tur dağılımı) uygulanmadı.

Nasıl denenir:

```bash
python3 -m http.server 8080
# http://localhost:8080/?dev&bank=staging
```

Yeniden üretim:

- `node pipeline/tools/gen-batch.mjs intl-v1 --force`: soru yapılandırmaları.
- `NODE_USE_ENV_PROXY=1 node pipeline/cli.mjs run <id…> --today=2026-12-20`: keşif. Önbellekten okur, sınırlı yeniden deneme yapar, soru soru ilerler.
- `node tools/stage-bank.mjs`: staging bankası, yaklaşık 4 dakika, ağ gerekmez.

Ürün kararı D8 kaydedildi (`pilot/product-decisions.md`, `pipeline/README.md`, `pilot/HANDOVER.md`). Oyun içi dağılım hedefi %35 Türkiye, %35 uluslararası ve %30 gündelik; bu hedef D2'deki 55/45 oranının yerini alır. Her yeni soruda dağılımı uygulayacak zamanlayıcı için gerekli `contentScope` alanı var.

## 1. Soru sayısı

| | Önce (Görev 5.1 staging) | Sonra |
|---|--:|--:|
| Soru | 111 | **181** (+70) |
| Kategori | 8 | 12 |

Yeni kategoriler: 🎮 Video Oyunları, 📱 İnternet & Dijital, 🏷️ Markalar, 🌍 Dünya Kültürü.

Tanımlanan 77 sorunun durumu:

- 70'i bankada.
- 7'si güvenilir kaynak olmadığı için bekliyor (bkz. bölüm 6).
- Türk popüler kültürü (I) için önerilen komedyen, rock ve rap soruları mevcut sorularla örtüştüğü için eklenmedi.
- YouTuber ve internet fenomeni soruları tek soruda birleştirildi.

## 2. Cevap sayısı

| | Cevap |
|---|--:|
| Üretim bankası | 3.653 |
| Görev 5.1 staging (mevcut 111 soru) | 8.099 |
| Görev 6A staging | **22.374** |
| Bunların içinde 70 yeni sorunun cevapları | 14.275 |

Mevcut 8.099 cevap aynen korundu (bkz. bölüm 8).

## 3. Kategoriye göre yeni sorular

| Kategori | Hedef | Bankada | Bekleyen | Cevap |
|---|--:|--:|--:|--:|
| A Spor | 12 | 11 | 2 | 2.105 |
| B Müzik | 10 | 7 | 3 | 3.325 |
| C Sinema/dizi | 12 | 13 | 0 | 2.319 |
| D Oyun | 10 | 8 | 2 | 2.351 |
| E İnternet | 8 | 8 | 0 | 1.348 |
| F Markalar | 10 | 10 | 0 | 913 |
| G Mutfak | 6 | 6 | 0 | 932 |
| H Dünya kültürü | 7 | 7 | 0 | 982 |
| I Türk popüler kültürü | 5 | 2 (sin-tr-dijital, dij-tr-youtuber) | 3 örtüşme | — |

- **Kapsam:** uluslararası 50, Türkiye 3, gündelik 17.
- **Soru tipi:** kapalı 11, bilgi 43, çağrışım 16.
- **Zamana duyarlılık:** büyüyen ve değişen listelerin hepsinde kesim tarihi (`cutoff`) ve not var. Kalıcı listeler `permanent` olarak işaretli.

## 4. Yeni soru başına cevap

- En az 13 (Nolan filmleri, kapalı liste); medyan 137; en çok 1.228 (Pokémon).
- 30'un altında dört soru var: Şampiyonlar Ligi 24, Nolan 13, Türk dijital dizi 29, Dünya harikaları 14. Dördü de doğası gereği kısa ve kapalı ya da kapalıya yakın listeler.

Sütunlar:

- **T1–T6:** kademeler (Yüzey … Hadal).
- **Dar kanıt %:** kademesi yalnızca Vikipedi sinyalinden gelen cevapların payı.

| Soru | Kat. | Tür | Cevap | T1 | T2 | T3 | T4 | T5 | T6 | Dar kanıt % | Durum |
|---|---|---|--:|--:|--:|--:|--:|--:|--:|--:|---|
| spor-ucl-kulup | spor | kapalı | 24 | 24 | 0 | 0 | 0 | 0 | 0 | 0 | reference-verified |
| spor-dk-ulke | spor | kapalı | 88 | 87 | 1 | 0 | 0 | 0 | 0 | 0 | reference-verified |
| spor-premier-turk | spor | açık | 33 | 4 | 12 | 15 | 2 | 0 | 0 | 42 | source-verified |
| spor-avrupa-kulup | spor | açık | 155 | 152 | 3 | 0 | 0 | 0 | 0 | 0 | source-verified |
| spor-nba-takim | spor | kapalı | 30 | 29 | 1 | 0 | 0 | 0 | 0 | 0 | reference-verified |
| spor-nba-oyuncu | spor | açık | 1062 | 1 | 171 | 890 | 0 | 0 | 0 | 100 | source-verified |
| spor-f1-pilot | spor | açık | 314 | 1 | 132 | 181 | 0 | 0 | 0 | 100 | source-verified |
| spor-f1-sampiyon | spor | kapalı | 36 | 10 | 26 | 0 | 0 | 0 | 0 | 100 | reference-verified |
| spor-ballon-dor | spor | kapalı | 47 | 3 | 44 | 0 | 0 | 0 | 0 | 100 | reference-verified |
| spor-grand-slam | spor | açık | 266 | 3 | 109 | 154 | 0 | 0 | 0 | 100 | source-verified |
| spor-kis-sporu | spor | açık | 50 | 16 | 17 | 17 | 0 | 0 | 0 | 18 | source-verified |
| muz-grammy | muzik | açık | 692 | 118 | 116 | 234 | 192 | 31 | 1 | 11 | source-verified |
| muz-eurovision-kazanan | muzik | açık | 70 | 3 | 59 | 8 | 0 | 0 | 0 | 97 | source-verified |
| muz-ingiliz-rock | muzik | açık | 335 | 8 | 108 | 219 | 0 | 0 | 0 | 97 | source-verified |
| muz-abd-rapci | muzik | açık | 590 | 24 | 129 | 436 | 1 | 0 | 0 | 93 | source-verified |
| muz-kpop | muzik | açık | 235 | 1 | 37 | 197 | 0 | 0 | 0 | 100 | source-verified |
| muz-dj | muzik | açık | 380 | 7 | 77 | 293 | 2 | 1 | 0 | 96 | source-verified |
| muz-yabanci-pop | muzik | açık | 1023 | 95 | 882 | 35 | 11 | 0 | 0 | 86 | source-verified |
| sin-pixar | sinema | kapalı | 31 | 0 | 2 | 28 | 1 | 0 | 0 | 0 | reference-verified |
| sin-nolan | sinema | kapalı | 13 | 0 | 2 | 7 | 4 | 0 | 0 | 0 | reference-verified |
| sin-oscar-oyuncu | sinema | açık | 323 | 40 | 143 | 137 | 3 | 0 | 0 | 48 | source-verified |
| sin-marvel | sinema | açık | 343 | 9 | 109 | 217 | 8 | 0 | 0 | 39 | source-verified |
| sin-dc | sinema | açık | 200 | 6 | 40 | 152 | 2 | 0 | 0 | 71 | source-verified |
| sin-harry-potter | sinema | açık | 239 | 9 | 77 | 153 | 0 | 0 | 0 | 57 | source-verified |
| sin-got | sinema | açık | 137 | 0 | 20 | 117 | 0 | 0 | 0 | 82 | source-verified |
| sin-friends | sinema | açık | 33 | 0 | 6 | 27 | 0 | 0 | 0 | 82 | source-verified |
| sin-netflix | sinema | açık | 256 | 3 | 37 | 209 | 7 | 0 | 0 | 95 | source-verified |
| sin-disney | sinema | açık | 59 | 0 | 4 | 38 | 17 | 0 | 0 | 0 | source-verified |
| sin-anime | sinema | açık | 591 | 5 | 52 | 534 | 0 | 0 | 0 | 100 | source-verified |
| sin-star-wars | sinema | açık | 65 | 7 | 32 | 25 | 1 | 0 | 0 | 25 | source-verified |
| sin-tr-dijital | sinema | açık | 29 | 0 | 1 | 19 | 9 | 0 | 0 | 41 | source-verified |
| oyun-lol | oyun | açık | 180 | 0 | 0 | 180 | 0 | 0 | 0 | 100 | source-verified |
| oyun-valorant | oyun | açık | 30 | 0 | 0 | 30 | 0 | 0 | 0 | 100 | source-verified |
| oyun-minecraft | oyun | açık | 297 | 0 | 1 | 296 | 0 | 0 | 0 | 100 | source-verified |
| oyun-gta | oyun | açık | 189 | 0 | 5 | 182 | 2 | 0 | 0 | 93 | source-verified |
| oyun-pokemon | oyun | açık | 1228 | 1 | 26 | 1201 | 0 | 0 | 0 | 92 | source-verified |
| oyun-konsol | oyun | açık | 184 | 3 | 41 | 140 | 0 | 0 | 0 | 98 | source-verified |
| oyun-mk | oyun | açık | 62 | 2 | 20 | 40 | 0 | 0 | 0 | 48 | source-verified |
| oyun-seri | oyun | açık | 181 | 13 | 121 | 47 | 0 | 0 | 0 | 4 | source-verified |
| dij-tr-youtuber | dijital | açık | 82 | 1 | 0 | 78 | 3 | 0 | 0 | 93 | source-verified |
| dij-yabanci-youtuber | dijital | açık | 313 | 8 | 68 | 237 | 0 | 0 | 0 | 92 | source-verified |
| dij-yayinci | dijital | açık | 79 | 2 | 5 | 72 | 0 | 0 | 0 | 96 | source-verified |
| dij-sosyal-medya | dijital | açık | 99 | 19 | 53 | 27 | 0 | 0 | 0 | 21 | source-verified |
| dij-tarayici | dijital | açık | 102 | 7 | 36 | 59 | 0 | 0 | 0 | 64 | source-verified |
| dij-mesajlasma | dijital | açık | 88 | 7 | 30 | 51 | 0 | 0 | 0 | 65 | source-verified |
| dij-platform | dijital | açık | 89 | 6 | 45 | 38 | 0 | 0 | 0 | 29 | source-verified |
| dij-mobil-oyun | dijital | açık | 496 | 32 | 328 | 136 | 0 | 0 | 0 | 1 | source-verified |
| marka-otomobil | marka | açık | 164 | 114 | 34 | 16 | 0 | 0 | 0 | 12 | source-verified |
| marka-spor-giyim | marka | açık | 165 | 107 | 44 | 14 | 0 | 0 | 0 | 50 | source-verified |
| marka-telefon | marka | açık | 98 | 76 | 15 | 7 | 0 | 0 | 0 | 14 | source-verified |
| marka-bilgisayar | marka | açık | 36 | 31 | 4 | 1 | 0 | 0 | 0 | 14 | source-verified |
| marka-enerji-icecegi | marka | açık | 46 | 2 | 6 | 38 | 0 | 0 | 0 | 80 | source-verified |
| marka-fast-food | marka | açık | 67 | 44 | 19 | 4 | 0 | 0 | 0 | 39 | source-verified |
| marka-cikolata | marka | açık | 89 | 18 | 50 | 21 | 0 | 0 | 0 | 54 | source-verified |
| marka-saat | marka | açık | 100 | 48 | 45 | 7 | 0 | 0 | 0 | 61 | source-verified |
| marka-luks | marka | açık | 43 | 34 | 8 | 1 | 0 | 0 | 0 | 35 | source-verified |
| marka-gazli-icecek | marka | açık | 105 | 20 | 62 | 23 | 0 | 0 | 0 | 41 | source-verified |
| mutfak-italyan | mutfak | açık | 140 | 6 | 61 | 71 | 2 | 0 | 0 | 41 | source-verified |
| mutfak-makarna | mutfak | açık | 139 | 3 | 30 | 104 | 2 | 0 | 0 | 73 | source-verified |
| mutfak-japon | mutfak | açık | 154 | 5 | 85 | 63 | 1 | 0 | 0 | 31 | source-verified |
| mutfak-kahve | mutfak | açık | 73 | 4 | 27 | 40 | 2 | 0 | 0 | 33 | source-verified |
| mutfak-dunya-tatli | mutfak | açık | 202 | 10 | 94 | 75 | 23 | 0 | 0 | 23 | source-verified |
| mutfak-dunya-peynir | mutfak | açık | 224 | 11 | 39 | 166 | 8 | 0 | 0 | 62 | source-verified |
| dunya-avrupa-baskent | dunya | kapalı | 51 | 51 | 0 | 0 | 0 | 0 | 0 | 0 | reference-verified |
| dunya-asya-ulke | dunya | kapalı | 50 | 45 | 5 | 0 | 0 | 0 | 0 | 0 | reference-verified |
| dunya-afrika-ulke | dunya | kapalı | 54 | 54 | 0 | 0 | 0 | 0 | 0 | 0 | reference-verified |
| dunya-harika | dunya | kapalı | 14 | 14 | 0 | 0 | 0 | 0 | 0 | 0 | reference-verified |
| dunya-yunan-tanri | dunya | açık | 244 | 74 | 126 | 43 | 1 | 0 | 0 | 8 | source-verified |
| dunya-muze | dunya | açık | 275 | 59 | 162 | 54 | 0 | 0 | 0 | 24 | source-verified |
| dunya-para-birimi | dunya | açık | 294 | 96 | 123 | 75 | 0 | 0 | 0 | 26 | source-verified |

## 5. Kaynak kalitesi ve kapsam

**Kapalı sorular (11).** Hepsi `reference-verified`:

- Her birinde Wikidata keşfi, editörün derlediği referans listeyle (tarih ve kaynakla) karşılaştırıldı ve eksik kalmadı.
- Referansta olmayan fazlalıklar beklemeye alındı. Bunlar tarihî başkentler, Harry Kane gibi hatalı Wikidata kayıtları ve listede olmayan ülkeler.
- Şampiyonlar Ligi ve F1 sorularındaki fazlalıklar bayrakla tutuldu. Kimi Antonelli, Wikidata'da referans tarihinden sonraki bir şampiyonluk kaydıyla görünüyor; incelemede.

**Açık sorular (59).** Hepsi `source-verified`:

- Her cevabın Wikidata varlık kimliği, kanıt kaynağı ve tarihi var.
- Kategori üyeliği tek başına kanıt sayılmadı. Ödüller `P1346`, `P166` ve kazanan zincirleriyle doğrulandı.

**Editör katkısı (izlenebilir, küçük):**

- 3 editoryal ek dosyası (`pipeline/content/editorial/`): Yeni 7 Harika; Dünya Kupası'nın İngiltere, İskoçya ve tarihî devletleri; Luis Suárez Miramontes.
- 1 kayıtlı editör kararı: `X (Twitter)`. Wikidata adı tek harf olduğu için görünen ad elle verildi.
- `tools/bank-src/staging-qc.json` dosyasındaki kalite kontrol kararları:
  - 35 hatalı cevap çıkarıldı. Örnekler: yetişkin içerikli kamera siteleri, TV kanalları, e-posta istemcisi, flört uygulamaları, kaynak yöneticileri, kütüphane ve hayvanat bahçesi, “Türk tatlısı hariç” sorusundaki Beypazarı kurusu.
  - 7 belirsiz cevap bayrakla tutuldu. Örnekler: YouTuber sorusunda Navalni, DJ sorusunda Bob Dylan, Mortal Kombat sorusunda misafir karakter Joker.
  - 30 elle yazım eklendi: PSG, GTA, CJ, Dolar, Chrome, MSN, Tony Stark…

**Kapsam düzeltmesi.** Oyuncuların gerçekten yazacağı 593 yaygın cevaplık bir liste hazırlandı (`tests/fixtures/common-answers-6a.json`). Bu liste yalnızca kapsam testi içindir; nadirliğe girdi değildir.

- İlk ölçümde listenin yalnızca **%75'i** kabul ediliyordu. Çoğu eksik iki nedendendi:
  - Dar sınıflar: BMW şirket olarak, Milka ve Snickers “çikolata alt türü” olarak, latte “kahve içeceği” olarak, ramen “Japon mutfağı” olarak kayıtlı.
  - Kısa ad eksikliği: FC Barcelona, Lionel Messi, Louvre Müzesi.
- Kaynaklar genişletildi:
  - otomobil üreticisi, spor malzemesi üreticisi;
  - marka-alt-türü kalıbı (çikolata, enerji ve gazlı içecek);
  - Japon mutfağı;
  - Disney klasikleri;
  - manga;
  - Marvel Evreni (MCU kopyaları yerine çizgi roman karakterleri; aynı kişinin iki kez puan almasını da önler);
  - İngiltere menşeli gruplar.
- Kısa ad türetme eklendi (`tools/stage-new.mjs` → `deriveAliases`):
  - Yalnızca cevabın kendi adlarından türetir: kulüp ve şirket ekleri atılır, kişi ve karakterde soyadı ya da ad, İngilizce ad.
  - Aynı soruda başka bir cevapla paylaşılan kısa ad, ancak açıkça daha yaygın olan cevaba verilir; eşitlikte kimseye verilmez.
  - Başka bir cevabın adının başlangıcı olan kısa ad kullanılmaz (“Paris” → Paris FC olmaz).
  - Toplam 4.894 türetilmiş yazım eklendi.
- **Sonuç: %90,7 (538/593).**

Deneme sayılarının geçmişi:

- **602 → 593.** İlk değerlendirmede 69 soru için 602 deneme vardı. Bunların 9'u, sonra kaldırılan `sin-mcu` sorusuna aitti. `sin-mcu` yerine `sin-marvel` geldiği için son değerlendirme kalan 68 soruyu ve 593 denemeyi kapsar. Hiçbir başarısız deneme listeden çıkarılmadı.
- **Fixture (616 deneme, 70 sorunun hepsi).** 593'e iki ek yapıldı:
  - `sin-marvel` için 13 deneme; hepsi kabul ediliyor.
  - İlk listede hiç denemesi olmayan `marka-gazli-icecek` için 10 deneme; 8'i kabul, 2'si boşluk.
- **Sonuç:** 559 kabul (testte zorunlu) ve **57 bilinen boşluk**. Bu 57, değerlendirmedeki 55 boşluk artı gazlı içecek sorusundan 2. Tam liste Ek B'de.

**Kalan boşluklar (özet; ayrıntı Ek B):**

- Soru metnine uymayanlar. Örnekler: Ajax, Porto ve Benfica “beş büyük lig” sorusunda; Diriliş “Netflix orijinali” sorusunda.
- Wikidata'da kaydı olmayan Türk dijital kültürü: Reynmen, Elraenn, wtcN, Kafalar, BluTV, TOD, Casper, Reeder, Lescon.
- Birkaç küresel marka ve yemek: Tesla, Dior, Starbucks, Cheesecake, Tempura.

Açık listede bu cevaplar oyuncuyu cezalandırmaz; nötr “Listemizde yok” mesajı gösterilir.

## 6. Bekleyen ve dışlanan içerik

**Bekleyen sorular (7; uydurma liste yok):**

| Soru | Neden |
|---|---|
| spor-ucl-futbolcu | Oyuncu başına kupa kaydı Wikidata'da sistematik değil |
| spor-dk-golcu | Maç başına gol kaydı yok; FIFA verisi lisanslı |
| muz-solist | “Solist” rolü çok az kayıtta var |
| muz-billboard-1 | Hot 100 sıralaması seyrek ve tarihsiz; Billboard arşivi erişilemez |
| muz-spotify-2025 | Spotify 2025 küresel listesi makine-okunur bir kaynakta yok |
| oyun-cs-harita | Wikidata'da yalnızca 7 harita var; eksik kapalı liste haksız olurdu |
| oyun-clash-royale | Kart listesi Wikidata'da yok; resmî API anahtar gerektiriyor |

**Bekleyen cevaplar (yeni sorularda):**

- 2.804 boru hattında belirsiz.
- 158 referans listesinde yok.
- 35 QC'de hatalı.
- 3 çakışma.
- Kanıt yetersizliği yüzünden bekleyen cevap kalmadı (aşağıya bakın).

## 7. Nadirlik dağılımı ve güven

Yeni cevaplarda mevcut motor (`0.2.0-exp.3`) kullanıldı. Her soru kendi `rarityProfile` değeriyle değerlendirildi; aynı varlık farklı sorularda farklı kademe alabilir (test edildi).

- Liste sırası ve havuz büyüklüğü girdi değil.
- Zorla dağılım yok.
- Yeni olmak nadir olmak demek değil.

| Kademe | T1 | T2 | T3 | T4 | T5 | T6 |
|---|--:|--:|--:|--:|--:|--:|
| 14.275 yeni cevap | 1.692 | 4.267 | 7.979 | 304 | 32 | 1 |

Güven ve kural:

- **Model kademesi (4.892 cevap: 4.739 + 153 bağlam düzeltmeli).** Güven yüksek 402, orta 663, düşük 3.827.
  - Güven tavanları geçerli: düşük güvende en fazla T4, ortada en fazla T5.
  - Bağlam (ör. kazanılan unvan sayısı ≥3) cevabı yalnızca daha yaygın yapabilir.
- **Dar kanıt (9.383 cevap).** Motor “yetersiz” diyor; yalnızca Vikipedi aile sinyali var.
  - Kademe nokta indeksinden alınır, **en fazla T3**.
  - Kanıt eksikliği hiçbir zaman yüksek ödül vermez; T4–T6 yalnızca model kanıtıyla mümkün.
- **Kanıt yok:**
  - Açık listede cevap beklemeye alınır.
  - Kapalı listede geçici T3 verilir ve bayrak konur (şu an 0 cevap).

**İncelemeye işaretlenen 17 soru:** tahmin, cevapları birbirinden ayıramıyor; cevapların ≥%90'ı tek kademede (`summary.json` → `newQuestions.rarityReview`).

- **Hepsi T1:** Şampiyonlar Ligi kulüpleri, Dünya Kupası ülkeleri, beş büyük lig kulüpleri, NBA takımları, Avrupa başkentleri, Asya ülkeleri, Afrika ülkeleri. Ülke ve kulüp maddeleri her dilde çok görünür olduğu için “Eritre” de “Mısır” gibi Yüzey çıkıyor.
- **Hepsi T2:** Ballon d'Or.
- **Hepsi T3:** Pixar, anime/manga, LoL, Valorant, Minecraft, GTA, Pokémon, Türk YouTuber, yayıncı. Oyun içi varlıkların ölçülebilir görünürlüğü yok.

Bu sorular oynanabilir ve güvenli tarafta: az puan veriyorlar, haksız yüksek ödül yok. Ancak nadir cevabı ödüllendirmeleri için gerçek oyuncu verisi ya da kalibrasyon gerekir. Kademeler yapay olarak yayılmadı.

## 8. Mevcut puanların korunması

- `data/` değişmedi.
- Klasik puanlama parmak izi `c43132ef1dd7116e` aynı (3.653 cevap ve 40 tohumlu oyun).
- Görev 5.1'in 4.446 eklemesi metin, kademe ve takma ad olarak **birebir aynı** (33/33 soru).
- 111 staging sorusunun 108'i bayt bayt aynı.
  - Kalan 3 soruda 4 mevcut cevaba 7 tam ad yazımı eklendi: “Ferit Orhan Pamuk”, “Kemal Sadık Gökçeli”, “Mehmet Salih Güney”, “Radikal Gazetesi”.
  - Bu yazımlar daha önce başka bir kategorideki varlıkla çakışma sayılıp düşürülüyordu.
  - Hiçbir metin, sıra, kimlik ya da puan değişmedi.
- Bilinen-varlık koruması staging'de kategoriyle sınırlandı (`guardScope: 'category'`, yalnız staging manifestinde). Bu sayede ölçülen kayıp yazım hatası 290'dan **130**'a indi. Kaybolan doğru yazım 0. Üretim varsayılanı `all`.

## 9. Çalışma zamanı boyutu ve yükleme

| | Üretim | Staging |
|---|--:|--:|
| Soru dosyaları (ham) | 384 KB | 3,68 MB |
| gzip | 59 KB | 332 KB |
| Yükleme ve ayrıştırma (Node) | 16 ms | 48 ms |
| Eşleştirici kurulumu | 40 ms | 158 ms |
| Tarayıcıda “hazır” (yerel) | 304 ms | 520 ms |

**Soru dizini ilk kontrolde kurulur.** Büyük listelerde bu yaklaşık 1 saniyeydi; NBA oyuncuları 1.025 ms sürüyordu. Bunun için yakın-cevap kümesine harf sayımı ön filtresi eklendi:

- Sonuç birebir aynı. Rastgele testle ve 181 staging sorusunun tamamında kaba kuvvetle karşılaştırıldı; fark 0.
- İlk kontrol artık **en fazla 128 ms**. Sonraki kontroller yaklaşık 1,4 ms.

Oyun sırasında ağ isteği yok.

## 10. Test sonuçları

| Paket | Sonuç |
|---|---|
| `npm test` (oyun, eşleştirici, staging, yeni sorular) | **116/116** (temiz çalışma kopyasında da) |
| Boru hattı testleri | **35/35** |
| Nadirlik ve pilot testleri | **99/99** |
| `check-bank` üretim / staging | Bank OK / Bank OK (0 hata) |
| `npm run check:rarity` | güncel |

Yeni regresyon testleri şunları kapsıyor:

- şema ve metadata;
- cevap geçerliliği ve köken (varlık kimliği ve kanıt);
- kademenin yeniden üretilebilirliği;
- soru içi tekrar ve yazım çakışması;
- takma adın kendi cevabına ulaşması;
- türetilmiş kısa ad kuralları;
- Türkçe büyük/küçük harf ve ASCII normalizasyonu;
- soruya özgü nadirlik;
- mevcut cevapların korunması;
- QC kararlarının uygulanması;
- 538 yaygın yazımın kabulü;
- düz tahminli soruların işaretlenmesi;
- ağsız oyun;
- yakın-küme eşdeğerliği.

**Tarayıcı testi (Playwright, iki koşu):**

- Staging'de 11 Klasik oyun, 77 tur, bunların 28'i yeni soru turu. Gösterilen kademe ile beklenen kademe uyuşmazlığı 0. Harici istek 0, hata 0. Gönderim en fazla 115 ms.
- Üretimde 4 oyun oynandı ve hiç yeni soru görünmedi.

## 11. Sınırlamalar

1. **Nadirlik kalibre değil.** Yeni cevapların %66'sı dar kanıtla ve en fazla T3 alıyor. 17 soru tek kademeye yığılıyor. Gerçek nadir cevabı ödüllendirmek için oyun verisi ya da kalibrasyon gerekir. Ölçülmüş oyuncu yüzdesi uydurulmadı.
2. **Konu dışı ün.** Kademe genel ünü izler. Navalni (YouTuber), Joker (Mortal Kombat) ve Bob Dylan (DJ) gibi başka alandan ünlü cevaplar Yüzey çıkar. Bunlar bayrakla tutuldu.
3. **Türk dijital kültürü zayıf.** Wikidata'da Türk YouTuber, yayıncı, platform ve markalar eksik; `dij-tr-youtuber` ile `dij-yayinci` en bilinen adların bir kısmını kaçırıyor. Editör inceleme sayfasıyla tamamlanmalı (`pipeline/review/*.csv`).
4. **Wikidata modelleme tutarsızlığı.** Marka, şirket ve ürün ayrımı tutarsız. Kaynaklar genişletildi, ama bazı küresel markalar hâlâ eksik (Tesla, Dior).
5. **Zamana duyarlı listeler** (Şampiyonlar Ligi, Ballon d'Or, F1, Netflix, platformlar) `cutoff` tarihinden sonra yeniden çalıştırılmalı.
6. **Editör kararları.** Bu görevdeki 35 çıkarma, 7 bayrak, 30 yazım ve 1 görünen ad (`editor-6A`) staging için onaylandı ama **üretim için onaylı değil**. QC kayıtlarında `review: "staging-approved 2026-12-20; not approved for production"` var. Belirsiz cevaplar `review.json`'da `qc-ambiguous`, çıkarılanlar `pending.json`'da `qc-incorrect` olarak duruyor.
7. **Boyut.** Staging bankası üretimin yaklaşık 10 katı. Yayına almadan önce soru başına tembel yükleme düşünülebilir.

## Temiz çalışma kopyası

Commit edilecek dosyalar ağ önbelleği ve yeniden üretilebilir çıktılar olmadan ayrı bir klasöre kopyalandı. Dışarıda kalanlar:

- `pipeline/cache`, `pipeline/out`, `pipeline/review`;
- `pipeline/content/entities` ve `pipeline/content/memberships` (62 MB).

O kopyada:

- Tüm test paketleri, banka kontrolleri ve nadirlik kontrolü geçti.
- 70 yeni sorunun her biri ağsız tek turluk oyunda oynandı (yaygın ve son cevapla); kademe ve puan beklendiği gibi.
- Tarayıcıda staging bankası yüklendi ve oynandı.

Oyun yalnızca `staging/bank/` dosyalarını okur. `node tools/stage-bank.mjs` ile bankayı **yeniden üretmek** ise üyelik çıktılarını gerektirir; bunlar `pipeline/cli.mjs run` ile yeniden oluşturulur.

## Ek A: tahmini neredeyse tek kademede kalan 17 soru (sonraki görev)

Ölçüt: en az 20 cevap var ve cevapların ≥%90'ı tek kademede. Kaynak: `summary.json` → `newQuestions.rarityReview`; test edildi.

| Soru | Cevap | Baskın kademe | Pay | Dar kanıt % | Neden |
|---|--:|---|--:|--:|---|
| spor-ucl-kulup | 24 | T1 Yüzey | %100 | 0 | kulüp maddeleri her dilde çok görünür; kazanan sayısı bağlamı yalnızca daha yaygın yapar |
| spor-dk-ulke | 88 | T1 Yüzey | %99 | 0 | ülke maddeleri doygun (yüzlerce dil) |
| spor-avrupa-kulup | 155 | T1 Yüzey | %98 | 0 | büyük lig kulüpleri doygun |
| spor-nba-takim | 30 | T1 Yüzey | %97 | 0 | takım maddeleri doygun |
| spor-ballon-dor | 47 | T2 Resif | %94 | 100 | hepsi çok görünür; Ballon d’Or bağlamı daha yaygın yapar |
| sin-pixar | 31 | T3 Alacakaranlık | %90 | 0 | filmler orta görünürlükte, birbirinden ayrışmıyor |
| sin-anime | 591 | T3 Alacakaranlık | %90 | 100 | dar kanıt (yalnız Vikipedi), tavan T3 |
| oyun-lol | 180 | T3 Alacakaranlık | %100 | 100 | oyun içi karakterlerin ölçülebilir görünürlüğü yok; dar kanıt |
| oyun-valorant | 30 | T3 Alacakaranlık | %100 | 100 | oyun içi karakter; dar kanıt |
| oyun-minecraft | 297 | T3 Alacakaranlık | %100 | 100 | oyun içi yaratık; dar kanıt |
| oyun-gta | 189 | T3 Alacakaranlık | %96 | 93 | oyun karakteri; dar kanıt |
| oyun-pokemon | 1228 | T3 Alacakaranlık | %98 | 92 | Pokémon türleri; dar kanıt |
| dij-tr-youtuber | 82 | T3 Alacakaranlık | %95 | 93 | Türk YouTuber; dar kanıt, Wikidata kapsamı zayıf |
| dij-yayinci | 79 | T3 Alacakaranlık | %91 | 96 | yayıncılar; dar kanıt |
| dunya-avrupa-baskent | 51 | T1 Yüzey | %100 | 0 | başkent maddeleri doygun |
| dunya-asya-ulke | 50 | T1 Yüzey | %90 | 0 | ülke maddeleri doygun |
| dunya-afrika-ulke | 54 | T1 Yüzey | %100 | 0 | ülke maddeleri doygun |

Gözlenen iki ayrı sorun var:

- **Doygunluk.** Ülke, başkent ve büyük kulüp maddeleri her dilde var; görünürlük sinyali tavana dayanıyor ve hepsi T1 çıkıyor.
- **Dar kanıt.** Oyun içi varlıklar, anime ve yayıncılarda yalnızca Vikipedi sinyali var; kural gereği en fazla T3, pratikte hepsi T3.

Liste sırası ya da zorla dağılım kullanılmadan çözülmeli.

## Ek B: kabul edilmeyen 57 yaygın girdi (sonraki görev)

Fixture: `tests/fixtures/common-answers-6a.json` → `knownGaps`.

Sınıflama:

- **Soru metnine uymuyor ya da belirsiz (doğru davranış).** Ajax, Porto, Benfica; Diriliş; Kore; X (tek harf, eşleştirici yok sayar); Atari; Frank; Rupi; Powerade; Starbucks.
- **Başka bir soruda cevap olarak var, bu soruda eksik.** Tugay Kerimoğlu, Çağlar Söyüncü, Erşan Kuneri, Şahsiyet, Enes Batur, Okey, YouTube, Monster, Ravioli, Lazanya, Erişte, Sufle, Waffle, Krep.
- **Kaynakta yok (Wikidata modelleme ya da Türk dijital kültürü boşluğu).** Geri kalanlar.

| Soru | Kabul edilmeyen girdi |
|---|---|
| spor-premier-turk | Tugay Kerimoğlu, Çağlar Söyüncü |
| spor-avrupa-kulup | Ajax, Porto, Benfica |
| sin-netflix | Diriliş |
| sin-tr-dijital | Erşan Kuneri, Şahsiyet, Gibi |
| oyun-konsol | Atari |
| oyun-mk | Kitana |
| dij-tr-youtuber | Enes Batur, Reynmen, Murat Soner, Kafalar |
| dij-yabanci-youtuber | Dude Perfect |
| dij-yayinci | Elraenn, wtcN, Unlost |
| dij-sosyal-medya | X, YouTube |
| dij-platform | BluTV, TOD |
| dij-mobil-oyun | Okey |
| marka-otomobil | Tesla |
| marka-spor-giyim | Under Armour, Kappa, Lescon |
| marka-telefon | Casper, Reeder |
| marka-bilgisayar | MSI, Monster, Casper |
| marka-enerji-icecegi | Prime, Powerade |
| marka-fast-food | Starbucks |
| marka-cikolata | Kinder, Ferrero Rocher |
| marka-saat | Apple Watch |
| marka-luks | Dior |
| mutfak-italyan | Ravioli |
| mutfak-makarna | Lazanya, Erişte |
| mutfak-japon | Tempura, Mochi, Teriyaki |
| mutfak-kahve | Mocha, Macchiato |
| mutfak-dunya-tatli | Cheesecake, Sufle, Waffle, Krep |
| dunya-asya-ulke | Kore |
| dunya-para-birimi | Frank, Rupi |
| marka-gazli-icecek | Uludağ Gazoz, Cola Turka |
