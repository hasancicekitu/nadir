# Görev 6B: gündelik hayat ve çağrışım soruları (staging)

**Durum:** staging uygulaması ve son kalite denetimi tamamlandı. Proje sahibi staging için onay verdi. `claude/wizardly-knuth-4sml24` dalına commit edildi. Birleştirme ya da PR yapılmadı; Görev 7 başlamadı.

- Üretim bankası (`data/`) ve üretim varsayılanları değişmedi. Klasik parmak izi `c43132ef1dd7116e` değişmedi.
- Mevcut 181 soru ve 22.409 cevap, staging'de bayt bayt aynı.
- Arayüz değişmedi. Anket ya da dış panel yapılmadı.
- Bütün kademeler **geçicidir**: editörün ilişki düzeyinden türetilir. Oyuncu verisi değildir.

Kademeler: T1 Yüzey (10 puan) · T2 Resif (20) · T3 Alacakaranlık (35) · T4 Gece Yarısı (55) · T5 Abis (80) · T6 Hadal (100).

## 0. Son kalite denetimi (2026-12-20/21)

### 0.1 Sahibin onayladığı üç cevap

Değerlendirme seti bu üç girdiyi geçersiz sayıyordu; cevap listesi geçerli sayıyordu. Proje sahibi üçünü de kabul etti:

| Soru | Cevap | Kademe | Gerekçe |
|---|---|---|---|
| `ev-balkon` | Buzdolabı | Abis | Türkiye'de ikinci buzdolabı ya da derin dondurucu balkonda yaygın. |
| `nesne-yuvarlak` | Masa | Abis | Yuvarlak masa yaygın bir masa türü. |
| `nesne-ahsap` | Cetvel | Gece Yarısı | Tahta cetvel yaygın. |

- Kararlar `pipeline/everyday/editorial-decisions.json` içinde açık staging editör kararı olarak duruyor (kim, tarih, kaynak, gerekçe). Bankadaki karar kaydında ilgili ilişkinin üzerinde `editorial` alanıyla görünüyor.
- **Değerlendirme geçmişi korundu.**
  - `eval.json` değişmedi; SHA-256 testle denetleniyor.
  - İlk çalıştırma (580/650) değişmeden saklanıyor.
  - Ham sonuç dondurulmuş beklentiye göre hesaplanmaya devam ediyor (618/650).
  - Sahip kararları bunun yanında ayrı bir sayı olarak raporlanıyor (`evalRulings` → `passWithRulings`: 621/650). Bir karar beklentinin yerine geçmiyor.

### 0.2 Yeniden kullanılabilir kurallar

İlke şu: şaşırtıcı ama gerçekten makul cevaplar ödüllendirilir. Sorunun istediği türe uymayan ya da gerçekçi bir senaryoda doğru olmayan cevaplar çıkar.

- Kurallar `pipeline/everyday/rules.json` içinde.
- Kural dışı bırakılan ilişki silinmez. Karar kaydında düzeyi, puanı ve kademesiyle birlikte `decision: exclude`, `rule`, `tag` olarak durur.
- Kurallar etiketlere dayanır; etiket bir kavram ya da grup listesidir. Bilinmeyen kavram, grup, soru ya da etiket derleme hatasıdır.

| Kural | Uygulandığı sorular | Dışladığı etiketler | Dışlanan ilişki |
|---|---|---|---|
| `gorulebilir` | "görebileceğin / görülen" diyen 8 soru | ses ve koku, süre ve an | 8 (Ölüm sessizliği, Uzatma dakikaları, Kahkaha ×3, Hastane kokusu, Kutlama müziği, Bayram sabahı) |
| `nesne-istenir` | bir şey / eşya isteyen 33 soru | ses ve koku, süre ve an, jest ve etkinlik | 7 (Zaman ×2, Sarılma ×2, Güler yüz, Müzik dinlemek ×2) |
| `esya-istenir` | "bir eşya söyle" (yatak odası, salon) | canlılar (hayvan, kişi) | 9 (Kedi, Köpek, Misafir, Kayınvalide...) |
| `tasinma-mulk` | `ev-tasinma` | mülke ait demirbaş | 12 (Elektrik, Su ve Doğalgaz sayacı, Musluk, Kombi, Kapı kolu...) |
| `fisli-priz` | `nesne-fisli` | şebekeye sabit sistemler | 13 (Tramvay, Metro, Teleferik, Asansör, MR cihazı...) |
| `pilli-pil` | `nesne-pilli` | pilin kendisi | 1 (Akü) |

Sahibin istediği gibi:
- **Kalanlar:** Sıraya yapışmış sakız (sınıf, Hadal), Cam kırıcı (torpido, Hadal), Asker uğurlaması (havalimanı, Hadal).
- **Çıkanlar:** Elektrik sayacı (taşınma) ve Ölüm sessizliği (maç).

Kural kararlarının hepsi derleme kaydında. Bir ses, sesin istendiği bir soruda hâlâ geçerli olabilir; kurallar soruya göre kapsamlanıyor.

### 0.3 Yaratıcı ilişkilerin örneklemi

- **Çekim.** `pipeline/tools/everyday-qc-sample.mjs`, tohum `6b-qc-1`. Çekim FNV karmasıyla yapılıyor; sıradan bağımsız ve yeniden üretilebilir (testle denetleniyor).
- **Evren.** Güveni normal olan 782 creative/remote ilişki, QC değişikliklerinden önceki derlemeden.
- **Katmanlar.** Hadal öncelikli, fiziksel özellik soruları ayrıca:

| Katman | Örnek | Kalır | Çıkar | Düzeyi düzeltildi |
|---|---|---|---|---|
| Hadal, nesne soruları (hepsi) | 15 | 5 | 2 | 8 |
| Hadal, diğer | 30 | 26 | 3 | 1 |
| Abis, nesne | 25 | 16 | 8 | 1 |
| Abis, ev / mekan / sosyal | 15 + 15 + 15 | 13 + 14 + 14 | 1 + 1 + 0 | 1 + 0 + 1 |
| **Toplam** | **115** | **88** | **15** | **12** |

- Hükümler `pipeline/everyday/qc/sample-2026-12-20.json` içinde; her biri gerekçeli ve nerede uygulandığı yazılı.
- **Çıkan 15 cevap.**
  - 12'si yukarıdaki kurallarla: Füniküler, Tramvay, Metro, Akü, Sarılma, Güler yüz, Uzatma dakikaları, salonda Hamster...
  - 3'ü editör kararıyla: ödünçte İç çamaşırı, camda Kum, torpidoda Kurdele.
- **Düzeyi düzeltilen 12 cevap.** Bunlar fazla nadir sayılmıştı.
  - Prizli mutfak aletleri (Patlamış mısır makinesi, Waffle makinesi, Yoğurt makinesi...): creative → plausible. Airfryer: typical.
  - Mutfak çekmecesinde Çay süzgeci: typical.
  - Hasta olunca Kekik: plausible.
  - Ödünçte Hijyenik ped: plausible.
- **Bütün Hadal cevapları ayrıca baştan sona okundu.** 9 editör dışlaması daha çıktı: köyde Tank, maçta Kırmızı halı, iftarda Sahur, bayramda Yağmur, ödünçte Diş fırçası ve Tıraş bıçağı, elektrik kesintisinde Yıldız ve Ateş böceği, spor salonunda Selfie.
- **Toplam editör kararı:** 3 kabul, 12 dışlama.

### 0.4 İnceleme kuyruğu: 323 → 101

Kayıtlar tek tek araştırılmadı; risk sınıfına göre ele alındı.

1. **Kurallarla çözülen: 103 kayıt** (`rules.json → reviewRules`, sırayla uygulanır).

   | Kural | Kayıt |
   |---|---|
   | soyut ya da mecaz | 55 |
   | not sonradan kavrama dönüştü | 18 |
   | şaka ya da kurgu | 7 |
   | istenmeyen ya da hassas | 9 |
   | bağlam dışı | 4 |
   | zaten dışlanmış | 4 |
   | ödünç verilemez | 3 |
   | kişi | 2 |
   | marka | 1 |

2. **İlişki dosyalarında karara bağlanan: 119 kayıt.**
   - `registry/kuyruk.txt` içine 89 yeni kavram eklendi (6 grup). Eşsesli Daire, Kalkan ve Yay bilerek eklenmedi.
   - Gerçekten geçerli olanlar düzeyleriyle ilişkiye girdi. Örnekler: düğünde Konvoy kornası, elektrik kesintisinde Gölge oyunu, hastanede Ağlayan anne.
   - Geçersiz olanlar gerekçeyle `exclude:` bölümüne taşındı. Örnekler:
     - kırmızıda Posta kutusu (Türkiye'de sarı);
     - camda Elmas, Boncuk, Teras;
     - ahşapta Kehribar, Reçine, Mezar taşı.

3. **Kuyrukta kalan: 101 kayıt.** Bankada değiller. `staging/meta/everyday-review.json`, risk sınıfıyla:

| Risk | Kayıt | Örnek |
|---|---|---|
| Sözlükte olmayan aday | 50 | kırmızıda Kırmızı kalem, Kınalı kuzu, Ferrari, Coca-Cola; yuvarlakta Daire, Kafa; maçta Kavga, Küfür |
| Kavram eksik | 30 | taşınmada Kira, havalimanında Sis, kesici-sivride Akrep, Kılçık, Boynuz |
| Diğer | 10 | ödünçte "tuz, şeker, sigara"; düğünde Bekar arkadaş |
| Kimlik / eşseslilik | 8 | yuvarlakta "Tablet" (ilaç mı, cihaz mı?) |
| Kapsam sorusu | 3 | taşınmada Priz |

**Kalan sınır.** Markalar (Ferrari, Coca-Cola, Vodafone) ve vücut parçaları (Kafa, Yüz) "sözlükte olmayan aday" olarak kuyrukta. Bu turda dışlanmadılar ama bankada da değiller. Bir sonraki inceleme turunda marka ve vücut parçası için birer ad kuralı yeterli olur.

## 1. Sorular

50 soru dört yeni kategoride:
- Ev & Gündelik Yaşam (`ev`, 15 soru)
- Yerler & Ortamlar (`mekan`, 12 soru)
- Nesneler & Özellikler (`nesne`, 10 soru)
- Sosyal Hayat (`sosyal`, 13 soru)

★ işaretli 15 soru brief'teki zorunlu sorulardır. Her sorunun kapsam notu `pipeline/everyday/questions.mjs` içinde düz Türkçe yazılı; bankada `meta.scope` olarak da duruyor. Örneğin taşınma sorusunda "kişiler ve hayvanlar sayılmaz".

"İnceleme" bankaya girmeyen kuyruk kaydıdır. "Dışlanan", gerekçeli dışlama ile kural ve editör dışlamalarının toplamıdır.

| # | Kimlik | Soru | Cevap | T1 | T2 | T3 | T4 | T5 | T6 | İnceleme | Dışlanan |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `ev-buzdolabi` ★ | Buzdolabında saklanan bir şey söyle. | 381 | 24 | 5 | 131 | 66 | 149 | 6 | 1 | 2 |
| 2 | `ev-yatak-odasi` ★ | Yatak odasında bulunabilecek bir eşya söyle. | 165 | 11 | 3 | 29 | 76 | 41 | 5 | 0 | 4 |
| 3 | `ev-raf` ★ | Rafa koyabileceğin bir şey söyle. | 288 | 8 | 8 | 58 | 98 | 113 | 3 | 1 | 3 |
| 4 | `ev-banyo` ★ | Bir banyoda bulunabilecek bir şey söyle. | 174 | 13 | 1 | 67 | 53 | 38 | 2 | 1 | 3 |
| 5 | `ev-elektrik` ★ | Elektrikler kesildiğinde kullanılan bir şey söyle. | 95 | 7 | 2 | 26 | 34 | 24 | 2 | 1 | 7 |
| 6 | `ev-tasinma` ★ | Taşınırken unutulabilecek bir şey söyle. | 173 | 5 | 9 | 53 | 64 | 41 | 1 | 2 | 32 |
| 7 | `ev-cekmece` | Mutfak çekmecesinde bulunabilecek bir şey söyle. | 147 | 13 | 4 | 36 | 55 | 36 | 3 | 1 | 0 |
| 8 | `ev-temizlik` | Ev temizliğinde kullanılan bir şey söyle. | 99 | 12 | 0 | 19 | 34 | 34 | 0 | 0 | 4 |
| 9 | `ev-salon` | Salonda (oturma odasında) bulunabilecek bir eşya söyle. | 172 | 11 | 3 | 59 | 50 | 44 | 5 | 2 | 14 |
| 10 | `ev-camasir` | Çamaşır makinesinde yıkanabilecek bir şey söyle. | 129 | 12 | 1 | 42 | 50 | 23 | 1 | 0 | 11 |
| 11 | `ev-balkon` | Balkonda bulunabilecek bir şey söyle. | 152 | 11 | 2 | 64 | 34 | 38 | 3 | 1 | 5 |
| 12 | `ev-gardirop` | Gardıropta (elbise dolabında) bulunabilecek bir şey söyle. | 181 | 12 | 4 | 64 | 67 | 34 | 0 | 0 | 1 |
| 13 | `ev-hasta` | Hasta olduğunda evde işine yarayabilecek bir şey söyle. | 161 | 10 | 4 | 51 | 55 | 35 | 6 | 1 | 1 |
| 14 | `ev-tamir` | Evde bir şeyi tamir ederken kullanabileceğin bir alet ya da malzeme söyle. | 143 | 12 | 2 | 24 | 53 | 51 | 1 | 1 | 1 |
| 15 | `ev-cikarken` | Evden çıkarken yanına aldığın bir şey söyle. | 146 | 9 | 2 | 49 | 62 | 21 | 3 | 1 | 5 |
| 16 | `mekan-koy` ★ | Bir köyde görebileceğin bir şey söyle. | 273 | 15 | 1 | 99 | 67 | 80 | 11 | 1 | 2 |
| 17 | `mekan-avm` ★ | Bir AVM’de bulunabilecek bir şey söyle. | 169 | 12 | 0 | 58 | 46 | 49 | 4 | 1 | 8 |
| 18 | `mekan-torpido` ★ | Arabanın torpidosunda bulunabilecek bir şey söyle. | 133 | 10 | 4 | 45 | 47 | 22 | 5 | 0 | 8 |
| 19 | `mekan-otel` ★ | Bir otel odasında bulunabilecek bir şey söyle. | 174 | 13 | 5 | 57 | 53 | 46 | 0 | 4 | 2 |
| 20 | `mekan-ogrenci-canta` ★ | Bir öğrencinin çantasında bulunabilecek bir şey söyle. | 213 | 12 | 5 | 70 | 79 | 41 | 6 | 2 | 7 |
| 21 | `mekan-hastane` | Bir hastanede görebileceğin bir şey söyle. | 209 | 13 | 0 | 63 | 71 | 58 | 4 | 0 | 3 |
| 22 | `mekan-sinif` | Bir sınıfta bulunabilecek bir şey söyle. | 185 | 14 | 5 | 49 | 73 | 35 | 9 | 0 | 3 |
| 23 | `mekan-park` | Bir parkta görebileceğin bir şey söyle. | 199 | 13 | 3 | 78 | 50 | 50 | 5 | 1 | 7 |
| 24 | `mekan-havalimani` | Bir havalimanında görebileceğin bir şey söyle. | 178 | 13 | 0 | 58 | 40 | 58 | 9 | 1 | 7 |
| 25 | `mekan-ofis` | Bir ofiste bulunabilecek bir şey söyle. | 233 | 13 | 7 | 96 | 54 | 61 | 2 | 0 | 4 |
| 26 | `mekan-pazar` | Semt pazarında satılan bir şey söyle. | 338 | 19 | 6 | 127 | 108 | 73 | 5 | 1 | 1 |
| 27 | `mekan-spor-salonu` | Bir spor salonunda bulunabilecek bir şey söyle. | 132 | 12 | 1 | 45 | 46 | 26 | 2 | 2 | 9 |
| 28 | `nesne-kirmizi` | Genellikle kırmızı renkte olan bir şey söyle. | 97 | 11 | 1 | 33 | 25 | 27 | 0 | 7 | 39 |
| 29 | `nesne-yuvarlak` | Yuvarlak bir şey söyle. | 136 | 12 | 2 | 61 | 27 | 33 | 1 | 12 | 60 |
| 30 | `nesne-tekerlekli` | Tekerleği olan bir şey söyle. | 124 | 15 | 0 | 48 | 22 | 34 | 5 | 2 | 25 |
| 31 | `nesne-pilli` | Pille çalışan bir şey söyle. | 84 | 8 | 2 | 40 | 9 | 25 | 0 | 3 | 21 |
| 32 | `nesne-fisli` | Prize takılarak çalışan bir şey söyle. | 138 | 14 | 0 | 63 | 35 | 26 | 0 | 4 | 34 |
| 33 | `nesne-cam` | Camdan yapılmış bir şey söyle. | 91 | 8 | 1 | 29 | 25 | 23 | 5 | 3 | 49 |
| 34 | `nesne-ahsap` | Ahşaptan (tahtadan) yapılmış bir şey söyle. | 174 | 12 | 1 | 68 | 44 | 46 | 3 | 6 | 27 |
| 35 | `nesne-kagit` | Kâğıttan yapılmış bir şey söyle. | 125 | 15 | 1 | 50 | 27 | 31 | 1 | 4 | 15 |
| 36 | `nesne-keskin` | Kesici ya da sivri uçlu bir şey söyle. | 99 | 9 | 2 | 35 | 29 | 23 | 1 | 5 | 26 |
| 37 | `nesne-yumusak` | Yumuşak bir şey söyle. | 150 | 10 | 5 | 59 | 53 | 23 | 0 | 0 | 22 |
| 38 | `sosyal-dugun` ★ | Bir düğünde görebileceğin bir şey söyle. | 181 | 14 | 5 | 65 | 59 | 35 | 3 | 3 | 8 |
| 39 | `sosyal-sahil` ★ | Sahile giderken yanına alabileceğin bir şey söyle. | 155 | 12 | 3 | 50 | 52 | 34 | 4 | 1 | 8 |
| 40 | `sosyal-piknik` ★ | Bir piknikte bulunabilecek bir şey söyle. | 233 | 11 | 7 | 81 | 78 | 55 | 1 | 1 | 4 |
| 41 | `sosyal-odunc` ★ | Bir arkadaşından ödünç isteyebileceğin bir şey söyle. | 196 | 13 | 5 | 71 | 64 | 42 | 1 | 1 | 15 |
| 42 | `sosyal-dogum-gunu` | Bir doğum günü partisinde görebileceğin bir şey söyle. | 177 | 9 | 8 | 61 | 59 | 36 | 4 | 2 | 7 |
| 43 | `sosyal-hediye` | Bir arkadaşına hediye edebileceğin bir şey söyle. | 234 | 12 | 6 | 73 | 75 | 61 | 7 | 1 | 9 |
| 44 | `sosyal-bayram` | Bayramda yapılan ya da görülen bir şey söyle. | 145 | 12 | 5 | 54 | 45 | 26 | 3 | 4 | 8 |
| 45 | `sosyal-yilbasi` | Yılbaşı gecesiyle ilgili bir şey söyle. | 155 | 12 | 4 | 57 | 47 | 31 | 4 | 9 | 6 |
| 46 | `sosyal-mac` | Bir futbol maçında stadyumda görebileceğin bir şey söyle. | 153 | 11 | 3 | 49 | 58 | 27 | 5 | 4 | 13 |
| 47 | `sosyal-iftar` | İftar sofrasında bulunabilecek bir şey söyle. | 158 | 11 | 8 | 44 | 60 | 33 | 2 | 0 | 7 |
| 48 | `sosyal-misafir` | Misafirliğe giderken götürebileceğin bir şey söyle. | 129 | 10 | 9 | 20 | 52 | 36 | 2 | 0 | 8 |
| 49 | `sosyal-oyun` | Arkadaşlarla oynanabilecek bir masa, kart ya da parti oyunu söyle. | 97 | 13 | 1 | 25 | 16 | 40 | 2 | 1 | 7 |
| 50 | `sosyal-mangal` | Mangalda pişirilebilecek bir şey söyle. | 114 | 10 | 7 | 34 | 28 | 34 | 1 | 2 | 17 |

## 2. Sayılar

| | Değer |
|---|---|
| Soru | 50 (ev 15 · mekan 12 · nesne 10 · sosyal 13) |
| Geçerli cevap (soru-kavram ilişkisi) | **8.387** |
| Soru başına cevap | en az 84 (`nesne-pilli`), ortanca 156,5, en çok 381 (`ev-buzdolabi`) |
| Kabul edilen yazım (cevap + eş anlamlı + bağlamsal ek yazım) | 13.592 |
| Cevap olmayan ipucu (ortak sözcük ya da `ambiguous:`) | 1.266 |
| Gerekçeli dışlama | 527 (465 ilişki dosyalarında · 50 kural · 12 editör kararı) |
| İnceleme kuyruğu | 101 (ayrıca kuralla çözülen 103) |
| Yazım uyarısı | 166 (125 iki düzeyde listelenmiş · 32 hem dahil hem dışlanmış · 9 hem dahil hem incelemede; hepsi öncelik kuralıyla çözülmüş ve kayıtlı) |

- Kategori toplamları: ev 2.606 · mekan 2.436 · nesne 1.218 · sosyal 2.127.
- Özellik sorularında (`nesne`) sayılar bilerek daha düşük. "Pilli", "cam", "kırmızı" sorularında geçerli küme doğal olarak dar. 80'in üstüne çıkmak için dolgu yapılmadı.

## 3. Kavram sözlüğü

| | Değer |
|---|---|
| Kavram (kararlı kimlik `kv:<slug>`) | 3.163 |
| Grup | 91 |
| Eş anlamlı / ek yazım | 2.037 |
| En az bir soruda kullanılan | 3.035 (128 kullanılmayan kavram ileriki sorular için duruyor) |
| 2+ soruda kullanılan | 1.805 |
| 5+ soruda kullanılan | 483 |
| En çok kullanılanlar | Cep telefonu 27 soru · Kitap 23 · Kahve 22 · Çikolata 21 · Çay 21 · Kolonya 19 · Su 18 · Oyuncak 18 |
| Tanınırlık (fam) 1/2/3 | 415 / 1.130 / 1.618 |
| Özgüllük (spec) 1/2/3 | 72 / 2.198 / 893 |
| Sözcük sıklığı ölçülen | 884 kavram |

- Her kavram tek bir yerde tanımlanır; soruya özgü kopya yoktur.
- Katlanmış ikizler (Masa / Maşa) aynı soruda cevap olamaz.
- `review:` ve `exclude:` aramaları yalnızca tam yazımla eşleşir.

## 4. Yöntem

1. **Önce değerlendirme seti.** Her soru için 13 girdi yazıldı: 3 bariz, 3 az yaygın, 2 yaratıcı, 3 geçersiz, 2 belirsiz. Toplam 650 girdi.
   - Set, cevap listeleri yazılmadan önce `pipeline/everyday/eval.json` içine donduruldu.
2. **Sözlük ve ilişkiler.** Kavramlar `registry/*.txt`, soru-kavram ilişkileri `relations/*.txt` içinde; küçük bir metin DSL'i kullanılıyor (ayrıntı `pipeline/everyday/README.md`).
   - Düzeyler: core / typical / plausible / creative / remote.
   - İşaretler: belirginlik `+`/`-`, düşük güven `?`, gerekçe notu.
   - Gruplar yeniden kullanılır.
   - Bağlamsal ek yazım: `Örtü =Piknik örtüsü`.
3. **Tek derleyici.** `tools/everyday.mjs` bütün soruları aynı kodla derler.
   - Öncelik: exclude > review > en güçlü açık düzey > grup düzeyi.
   - Ardından QC katmanı uygulanır (bkz. 0): kurallar, editör kararları, inceleme kuralları.
4. **Karar kaydı.** `staging/meta/everyday-decisions.json`: her dahil, dışla, inceleme, çözülmüş inceleme ve belirsiz kararı. Düzey, puan parçaları, güven, kanıt türü, kural ya da editör kaynağı kaydediliyor.
5. **Geçerlilik gözden geçirmeleri.**
   - İlk tur: 880 düşük güvenli ilişki okundu, 344'ü gerekçeyle dışlandı.
   - Son tur: kurallar, 115'lik örneklem ve bütün Hadal cevaplarının okunması (bkz. 0).
6. **Kaynaklar.** Cevap listeleri editör listesidir; Wikidata'ya dayanmaz, uydurma kaynak yoktur. Ölçülen tek dış sinyal sözcük sıklığıdır.

## 5. Bağlamsal nadirlik yöntemi ve sınırları

Her soru-kavram ilişkisi 0-100 arası bir puan alır; yüksek puan "bu soruda kolay akla gelir" demek. Profil: `pipeline/everyday/scoring.json`, **sürüm 0.2.1, geçici**.

| Bileşen | Kaynak | Etki |
|---|---|---|
| İlişki düzeyi | editör | core 76 · typical 58 · plausible 42 · creative 29 · remote 16 |
| Bu soruda belirginlik | editör (`+`/`-`) | adım başına ±7 |
| Kültürel tanınırlık | editör (`fam`) | fam3 +6 · fam1 −6 |
| Özgüllük | editör (`spec`) | genel +5 · çok özel −6 |
| Güven | editör (`?`) | puan 50'ye yarı yarıya çekilir |
| Sözcük sıklığı | **ölçülen** (OpenSubtitles 2018 Türkçe, hermitdave/FrequencyWords, CC BY-SA 4.0) | en fazla ±2; ölçülemeyen = 0 |

Eşikler: ≥80 T1 · ≥68 T2 · **≥56 T3** · ≥47 T4 · ≥24 T5 · altı T6.

- **Ölçülen ve varsayılan ayrı tutuluyor.** `evidence` alanı `editorial` (4.966) ya da `editorial+lexical` (3.421) değerini alıyor.
- **Kullanılmayanlar.** Sayfa görüntüleme ve genel popülerlik kullanılmadı.
- **Kanıt yokluğu nadirlik değildir.** Hadal'daki 158 cevabın hepsi editörün creative (109) ya da remote (49) dediği, güveni düşük olmayan ilişkiler.
- **Sıra ve havuzdan bağımsız.** Puan yalnızca ilişkinin kendi girdilerinden hesaplanır.

### 5.1 Dağılım neden böyle? (son denetim analizi)

**Resif neden yalnızca %2,1?**
- T2, [68, 80) puan bandı. Typical tabanı 58; en tanınır typical (fam3) 64 alır ve T3'te kalır.
- T2'ye yalnızca şu ilişkiler ulaşıyor:
  - tanınır ve genel typical ilişkiler (58+6+5 = 69): 141 ilişki;
  - tanınırlığı orta ya da özgüllüğü düşük core ilişkiler (76 ve 70): 31 ilişki;
  - 1 düşük güvenli core.
- Bu bir hata değil, kademe tanımının sonucu. T2 "oyuncuların %10-20'sinin söylediği cevap" demek; 150-380 cevaplı bir soruda bu payı ancak birkaç cevap taşıyabilir.
- Editörler core'u az kullanıyor (631 ilişki). Core ilişkilerin 593'ü T1'de.

**T3 ve T4 neden %64?**
- Typical (3.536) ve plausible (3.329) ilişkiler tüm ilişkilerin %82'si.
- Typical'ın 2.781'i T3'te; plausible'ın 2.192'si T4'te (kalanı T5'te).
- Yani T3/T4 yoğunluğu editör düzey dağılımının doğrudan yansıması.

**Uygulama denetimi.**
- Hesaplanan kademe ile puan-eşik çevirisi arasında uyuşmazlık: **0**.
- Bulunan tek hata bir eşik etkisiydi (v0.2.0):
  - T3 eşiği (58), typical tabanıyla tam çakışıyordu. Tanınırlığı ve özgüllüğü orta 575 typical ilişki eşiğin tam üstündeydi.
  - Bu yüzden T3 (35 puan) ile T4 (55 puan) arasındaki seçimi ±2'lik sözcük sıklığının işareti yapıyordu. Ölçülen ama biraz seyrek 81 sözcük T4'e düşüyor, ölçülemeyen çok sözcüklü cevaplar T3'te kalıyordu.
  - v0.2.1 T3 eşiğini 56'ya indirdi. Etkisi: 141 ilişki T4'ten T3'e geçti, başka hiçbir şey değişmedi.
  - Bu bir hedef dağılım ayarı değil; yeni mimari de yok.
- **Kalan yakın kenarlar** (`scoring.json → edgeNote`): 69 (T2 eşiği 68), 48 ve 46 (T4 eşiği 47). Sözcük sıklığı bugün yalnızca **7 ilişkinin** kademesini değiştiriyor. Oyuncu verisi gelmeden eşikler bu yüzden yeniden ayarlanmadı.

**Sınırlar.**
- Kademeler oyuncu verisi değil, editör yargısı.
- Sözcük sıklığı altyazı dilini ölçer.
- Çok sözcüklü kavramlar ölçülemiyor.
- Gerçek oyuncu cevaplarıyla yeniden ayarlanmalı.

## 6. Kademe dağılımları

| | T1 | T2 | T3 | T4 | T5 | T6 |
|---|---|---|---|---|---|---|
| **Toplam (8.387)** | 593 (%7,1) | 173 (%2,1) | 2.787 (%33,2) | 2.574 (%30,7) | 2.102 (%25,1) | 158 (%1,9) |
| ev (2.606) | 170 | 50 | 772 | 851 | 722 | 41 |
| mekan (2.436) | 159 | 37 | 845 | 734 | 599 | 62 |
| nesne (1.218) | 114 | 15 | 486 | 296 | 291 | 16 |
| sosyal (2.127) | 150 | 71 | 684 | 693 | 490 | 39 |
| v0.2.0 (QC sonrası, aynı 8.387) | %7,1 | %2,1 | %31,5 | %32,4 | %25,1 | %1,9 |
| v0.1.0 (ilk derleme) | %8,5 | %32,7 | %40,5 | %15,1 | %3,0 | %0,2 |

- Hiçbir kademe tüm cevapların %40'ını geçmiyor.
- Bir soruda tek kademenin en yüksek payı %47,6 (`nesne-pilli`, T3).
- Soru başına T1 sayısı 5-24 (ortanca 12); her soruda en az bir T1 var.

## 7. Test sonuçları

### Değerlendirme seti (650 girdi, ayar öncesi donduruldu)

| Tür | İlk çalıştırma (v0.1.0) | Son (v0.2.1) | Sahip kararlarıyla | Beklenen |
|---|---|---|---|---|
| Bariz | 148 / 150 | **150 / 150** | 150 | kabul |
| Az yaygın | 144 / 150 | **150 / 150** | 150 | kabul |
| Yaratıcı | 85 / 100 | **100 / 100** | 100 | kabul |
| Geçersiz | 139 / 150 | **147 / 150** | 150 | ret |
| Belirsiz | 64 / 100 | **71 / 100** | 71 | tek cevaba bağlanmasın |
| **Toplam** | **580 / 650 (%89,2)** | **618 / 650 (%95,1)** | **621 / 650** | |

**İlk çalıştırma.** 70 hata vardı: 34 kabul/ret hatası ve 36 belirsiz-girdi hatası. Düzeltmeler gerekçeye göre yapıldı, setin kendisine değil:

| Hata türü | Örnek girdiler | Düzeltme |
|---|---|---|
| Eksik kavram | Ataç, Hamster çarkı, Satranç takımı, Davul zurna... | kavram ya da eş anlamlı eklendi |
| Soruya bağlı değildi | Paspas (taşınma), Diş ipi (tamir), Şnorkel (sahil) | ilişki eklendi |
| Bağlamsal kısa yazım | Ördek (banyo), Örtü (piknik), Kova (sahil) | `A =B` |
| Kapsam ihlali | Kedi (raf), Gökdelen (köy), Alkol (iftar) | `exclude:` |
| Belirsiz iki cevap | Kart, Fasulye, Araba, Krem | `ambiguous:` ipucu |

**Kalan 32 hata** (ham sayıma göre):
- **3 geçersiz.** Balkonda Buzdolabı, yuvarlak Masa, ahşap Cetvel. Sahip bunları geçerli kabul etti (bkz. 0.1).
- **29 belirsiz girdi, her biri savunulabilir tek bir cevaba gidiyor.**
  - Girdiler: Makyaj, Fener, Lamba, Masa (3 soru), Şurup, Bant, Gözlük, Merdiven, Kat, Dolap, Top, Elma şekeri, Pasta, Telefon, Kaşık, Cetvel, Kalem, Çatal, Ekmek, Yatak, Çiçek, Takı, Ziyaret, Bayrak, Tatlı, Kanat, Et.
  - Her biri o soruda tek bir cevabın en doğal yazımı. İpucuna çevirmek oyuncuyu gereksiz yere cezalandırırdı.

### Test takımları ve banka denetimleri

| Takım | Sonuç |
|---|---|
| `npm test` (bütün takımlar) | **156 / 156** |
| `tests/everyday.test.mjs` | 24 / 24 (19'a, son denetim için 5 yeni test eklendi) |
| Banka denetimi: üretim (`node tools/check-bank.mjs`) | Bank OK |
| Banka denetimi: staging (`node tools/check-bank.mjs staging/bank`) | Bank OK |

Yeni testler şunları sınıyor:
- sahibin onayladığı üç cevap bankada ve kararı üzerinde;
- kurallar (Elektrik sayacı, Ölüm sessizliği, Akü, Tramvay çıkıyor; Sıraya yapışmış sakız, Cam kırıcı, Asker uğurlaması kalıyor);
- dışlanan ilişkinin düzeyi ve kademesi kayıtta korunuyor;
- editör kararlarının kaynağı var; kullanılmayan karar derleme hatası;
- inceleme kuralları ve risk sınıfları; kuyruktaki kayıt bankaya girmiyor;
- örneklem çekimi yeniden üretilebilir ve sıradan bağımsız; hükümleri uygulanmış;
- değerlendirmede sahip kararları ham sonucun yerine geçmiyor (618 ham, 621 kararlarla).

### Yeniden üretim: gündelik banka ile tam staging bankası arasındaki fark

| | Ne gerekir | Sonuç |
|---|---|---|
| **Gündelik banka** (50 soru) | Yalnızca commit edilmiş dosyalar: `pipeline/everyday/` + `tools/everyday.mjs`. Ağ, önbellek ve üretilmiş çıktı gerekmez. Sözcük sıklığı sinyali `signals/lexical-tr.json` olarak commit'te; ham 50 bin sözcük listesi gitignore'da ve yalnızca bu sinyali yeniden üretmek için gerekiyor. | Temiz kopyada `ev`, `mekan`, `nesne`, `sosyal.json` **bayt bayt aynı**; 8.387 cevap |
| **Tam staging bankası** (231 soru) | Ayrıca Görev 6A/6A.1'in gitignore'daki, yeniden üretilebilir çıktıları: `pipeline/out/staging` (12 MB keşif sonuçları) ve `pipeline/content/signals`. Bunlar 6A commit'inde de bilerek dışarıda bırakılmıştı (≈62 MB). | Bu çıktılar olmadan `stage-bank` çalışmıyor ya da eksik banka üretiyor. Bu Görev 6B'den önce de böyleydi; 6B bu durumu değiştirmedi. |

**Temiz kopya denetimi.** Commit edilen dosya kümesinden ayrı bir kopya açıldı; önbellek ve gitignore'daki çıktılar kopyalanmadı. Sonuçlar:
- 156/156 test geçti; iki banka da OK.
- 50 gündelik soru bayt bayt aynı yeniden üretildi.
- Değerlendirme aynı: 618 ham, 621 kararlarla.
- Tek fark tam staging derlemesinde, bir geçersiz girdinin etiketinde: `sosyal-oyun` "Minecraft". Bu girdi, 6A cevapları yokken "bilinen başka cevap" yerine "ıska" olarak raporlanıyor. İkisi de geçer.

### Sıra ve havuz bağımsızlığı (gerçek derlemeler)

| Derleme | Cevap | Staging ile aynı kademe | Farklı | 181 eski soru |
|---|---|---|---|---|
| `--everyday-order=shuffle:42` | 8.387 | 8.387 | 0 | aynı |
| `--everyday-order=reverse --everyday-keep=0.5` | 4.281 (yarı havuz) | 4.281 | 0 | aynı |

### Hız

- Eşleyici kurulumu: masaüstünde 150 ms (staging, 231 soru).
- 650 değerlendirme girdisi: ortanca 0,009 ms, p99 6 ms.

## 8. Sorular arası kademe örnekleri

Aynı kavram farklı sorularda farklı kademe alıyor. Kademe kavramın genel popülerliğinden değil, bağlamdan geliyor.

| Kavram | Kademeler |
|---|---|
| Termometre | ev-hasta: **Yüzey** · mekan-hastane: Alacakaranlık · ev-banyo: Gece Yarısı · ev-cekmece: **Abis** |
| Şemsiye | ev-cikarken: **Yüzey** · mekan-ofis: **Gece Yarısı** |
| Pil | ev-elektrik: Resif · ev-cekmece: Resif · ev-buzdolabi: **Abis** |
| Mum | ev-elektrik: **Yüzey** · ev-buzdolabi: **Abis** |
| Karpuz | mekan-pazar: Yüzey · nesne-kirmizi: Yüzey · sosyal-sahil: Alacakaranlık · nesne-yuvarlak: Alacakaranlık · sosyal-iftar: Gece Yarısı |
| Top | nesne-yuvarlak: **Yüzey** · sosyal-sahil: Alacakaranlık · mekan-park: Alacakaranlık · mekan-spor-salonu: **Gece Yarısı** |
| Kaşık | ev-cekmece: **Yüzey** · nesne-ahsap: Alacakaranlık · ev-tamir: Gece Yarısı |
| Gözlük | nesne-cam: **Yüzey** · ev-cikarken: Alacakaranlık · mekan-ogrenci-canta: Gece Yarısı |

## 9. Sınırda kalan cevaplar

- **İnceleme kuyruğu.** 101 kayıt, risk sınıflarıyla (bkz. 0.4). Bunlar bankada değil.
- **Bilerek düşük güvenle bırakılanlar.** Puan ortaya doğru çekiliyor, uca gitmiyor. Örnekler: buzdolabında Pil (Abis), balkonda Soba, tamirde Kaşık (kaldıraç olarak).
- **Kuralla çıkanlar.** Bağlam değişince geçerli olabilecek kavramlar soruya göre çıkarıldı; kavramın kendisi sözlükte duruyor. Örneğin Kahkaha, sesin istendiği bir soruda ileride kullanılabilir.

## 10. Regresyon

| Denetim | Sonuç |
|---|---|
| Mevcut 181 soru (staging, HEAD b14977e ile) | **181 / 181 bayt bayt aynı**; 22.409 cevap, 12.118 takma ad |
| Manifest (kategoriler ve everyday alanı dışında) | aynı |
| Gazetteer | aynı |
| Üretim bankası `data/` ve üretim varsayılanları (`src/config.js`) | değişmedi |
| Klasik parmak izi (3.653 cevaplı tur + 40 tohumlu oyun) | `c43132ef1dd7116e` (değişmedi) |
| Staging derleme regresyonları | yazım 0 · yönlendirme 0 · başka-cevap 0 · kayıp yazım hatası 130 (HEAD ile aynı) |
| Eşleyici koruması: 181 sorunun bütün yazımları, yazım hatası türevleri ve 6A fikstürü; gündelik sorular varken ve yokken | 204.035 deneme, **0 fark** |

**Eşleme özeti.**
- Eşleyici yeniden kullanıldı; serbest anlamsal eşleme, çalışma anında yapay zekâ ya da ağ kullanılmıyor.
- `inflection: 'tr'`: güvenli çoğul ve iyelik ekleri ("Tabaklar" → Tabak).
- `knownScope: 'category'`: gündelik sözcükler eski soruların yazım hatası korumasına girmiyor.
- İkisi de soru başına isteğe bağlı. Alanı taşımayan sorularda davranış değişmedi.

## 11. Toplamlar

| | HEAD (b14977e) staging | 6B staging |
|---|---|---|
| Soru | 181 | **231** |
| Cevap | 22.409 | **30.796** |
| Kategori | 14 | 18 |
| Üretim bankası | 3.653 cevap | 3.653 cevap (değişmedi) |

## 12. Tarayıcı ve performans

### Çevrimdışı tarayıcı oyunu

Ortam: Chromium, yerel sunucu. Yerel olmayan her istek engellendi ve sayıldı.

| | Staging | Üretim |
|---|---|---|
| Oynanan tur | 126 (24'ü gündelik) | 14 |
| Beklenen kademeyle uyuşmayan | 0 | 0 |
| Konsol hatası | 0 | 0 |
| Dış ağ isteği | 0 | 0 |
| En yavaş cevap gönderme | 89 ms | 116 ms |

Gündelik turlarda tam, ASCII ve çoğul yazımlar denendi; hepsi beklenen kademeyi verdi. Örnekler:
- "Cay suzgeci" → Gece Yarısı;
- "Akvaryumlar" → Alacakaranlık;
- "Duman bombasi" → Abis.

### İlk yükleme maliyeti

**Ölçüm düzeni.**
- Playwright ve CDP ile, önbellek kapalı; her satır 5 çalıştırmanın ortancası.
- "İlk soru" = sayfa açılışından Klasik oyunda ilk sorunun ekranda olmasına kadar geçen süre.
- Staging bankası yalnızca `?dev` ile yükleniyor. Bu yüzden iki tarafta da geliştirici veri kümesi de iniyor; banka baytları ayrıca verildi.
- CPU yavaşlatması bu makineye göre görelidir; değerler yaklaşık.

| Profil | Aktarım | Banka baytı (üretim → staging) | Hazır, üretim → staging | İlk soru, üretim → staging | JSON ayrıştırma | Eşleyici kurulumu |
|---|---|---|---|---|---|---|
| Masaüstü | gzip | 68 KB → **481 KB** | 0,38 → 0,56 s | 0,46 → **0,67 s** | 7 → 32 ms | 24 → 150 ms |
| Orta mobil (4× CPU, Fast 4G) | gzip | 68 KB → 481 KB | 2,41 → 3,16 s | 2,70 → **3,45 s** | 10 → 76 ms | 125 → 592 ms |
| Zayıf mobil (6× CPU, Slow 4G) | gzip | 68 KB → 481 KB | 6,39 → 9,38 s | 6,80 → **9,75 s** | 14 → 112 ms | 119 → 587 ms |
| Masaüstü | sıkıştırmasız | 438 KB → 5,35 MB | 0,28 → 0,45 s | 0,36 → 0,54 s | 7 → 21 ms | 23 → 131 ms |
| Orta mobil (4× CPU, Fast 4G) | sıkıştırmasız | 438 KB → 5,35 MB | 2,41 → 7,31 s | 2,67 → **7,64 s** | 12 → 89 ms | 81 → 765 ms |

Diğer ölçümler:
- **Bellek.** JS yığını 7 MB → 29-31 MB.
- **Eşleme.** Yavaşlatılmış mobilde cevap başına eşleme 6-7 ms → 10 ms; bir karenin altında.

**Değerlendirme.**
- Gzip'li bir statik sunucuda staging, ilk soruya kadar orta mobilde **+0,75 s**, zayıf bağlantıda **+3 s** ekliyor. Zayıf bağlantıdaki farkın çoğu 413 KB'lık fazladan aktarım.
- En büyük CPU maliyeti eşleyici kurulumu: yavaş telefonda yaklaşık 0,6 s, ana iş parçacığını tek seferde bloke ediyor. JSON ayrıştırma ondan küçük (≤0,11 s).
- Oyun sırasında etki yok: yükleme tek seferlik, eşleme kare süresinin altında.
- Sıkıştırmasız sunulursa sorun açık: orta mobilde ilk soruya 7,6 s.
- **Sonuç.** Sıkıştırma varken staging boyutu mobil oyunu ciddi biçimde etkilemiyor. Bu yüzden büyük bir optimizasyon yapılmadı.
- **İleri adımlar.** Yayına çıkarken sıkıştırma zorunlu tutulmalı. Gerekirse kategori dosyalarını ve eşleyici dizinini tembel yükleme Görev 7 sonrasına bırakıldı.
- Ölçüm betikleri depoya eklenmedi (geçici çalışma alanında).

## 13. Kalan sınırlar

1. **Kademeler geçici.** Editör düzeyi ve ±2 puanlık sözcük sıklığından geliyor; oyuncu verisi yok. T2 bilerek ince (%2,1), T5 kalın (%25,1). Oyuncu cevapları gelince ilk bakılacak yerler bunlar ve yakın kenarlar (69/68, 48/47, 46/47).
2. **İnceleme kuyruğu: 101 kayıt.** Çoğu sözlükte olmayan aday ya da eksik kavram. Markalar ve vücut parçaları için birer ad kuralı bir sonraki turda kuyruğu daha da küçültür.
3. **Örneklem tek editör gözüyle okundu.** 115 örnek ve bütün Hadal cevapları ikinci bir okuyucuyla doğrulanmadı.
4. **Tam staging bankası temiz kopyadan doğrudan üretilemiyor.** Gitignore'daki 6A/6A.1 çıktıları gerekiyor (bkz. 7). Gündelik banka ise tek başına üretilebiliyor.
5. **Yükleme.** Staging yalnızca `?dev` ile açılıyor. Görev 7'deki tur karışımında yükleme ve eşleyici kurulumu gerçek dağıtımda (sıkıştırmalı) yeniden ölçülmeli.
6. **`knownScope`** şimdilik yalnızca gündelik sorularda açık; Görev 7'deki karışık turlarda oyun akışı içinde de denenmeli.

## Dosyalar

- **Yeni:**
  - `pipeline/everyday/`:
    - README, questions.mjs, scoring.json, eval.json;
    - registry/ (`kuyruk.txt` dahil), relations/, signals/lexical-tr.json;
    - **rules.json**, **editorial-decisions.json**, **qc/sample-2026-12-20.json**.
  - `tools/everyday.mjs`, `tools/everyday-eval.mjs`, `pipeline/tools/everyday-lexical.mjs`, `pipeline/tools/everyday-qc-sample.mjs`.
  - `tests/everyday.test.mjs`.
  - `staging/bank/questions/{ev,mekan,nesne,sosyal}.json`, `staging/meta/everyday-{decisions,review,eval}.json`, bu rapor.
- **Değişen:**
  - `src/core/match.js`;
  - `tools/stage-bank.mjs`;
  - `tests/new-questions.test.mjs`;
  - `staging/bank/manifest.json`, `staging/meta/summary.json`;
  - `pilot/HANDOVER.md`.
- **Commit'e girmeyen (gitignore):**
  - `pipeline/cache/everyday/tr_50k.txt`;
  - 6A/6A.1 çıktıları (`pipeline/out/`, `pipeline/content/signals/`);
  - diğer önbellekler.

## Kısa özet

50 gündelik soru staging'de oynanabilir:
- 8.387 geçerli cevap, soru başına 84-381. Staging toplamı 231 soru, 30.796 cevap.
- Son denetimde:
  - sahibin onayladığı 3 cevap kayıtlı kararla kaldı;
  - 50 makul olmayan ilişki yeniden kullanılabilir kurallarla çıktı;
  - 115'lik örneklem ve bütün Hadal cevapları okundu: 12 editör dışlaması, 12 düzey düzeltmesi;
  - inceleme kuyruğu 323'ten 101'e indi.
- Değerlendirme: 580 → 618/650 ham, sahip kararlarıyla 621/650.
- Eski 181 soru, üretim bankası ve Klasik parmak izi değişmedi.

Örnekler:
- **"Taşınırken unutulabilecek bir şey söyle."** Şarj aleti (Yüzey) → Bonsai (Hadal). Elektrik sayacı artık geçerli değil.
- **"Arabanın torpidosunda bulunabilecek bir şey söyle."** Ruhsat (Yüzey) → Cam kırıcı, Biber gazı (Hadal).
- **"Bir havalimanında görebileceğin bir şey söyle."** Uçak, Valiz (Yüzey) → Asker uğurlaması, Sünnet çocuğu (Hadal).
- **"Bir sınıfta bulunabilecek bir şey söyle."** Tahta, Sıra (Yüzey) → Sıraya yapışmış sakız (Hadal).
- **"Bir futbol maçında stadyumda görebileceğin bir şey söyle."** Hakem, Top (Yüzey) → Panço, Deplasman tribünü (Hadal).
- **"Buzdolabında saklanan bir şey söyle."** Süt (Yüzey) → Pil (Abis), Aşı, Göz kremi (Hadal).
