# Nadir V0.2: Klasik ve Deneysel puanlama karşılaştırması

**Kapsam.** Bu rapor gerçek soru bankasını kullanır: 111 soru ve 3.653 cevap. Deneysel model `0.2.0-exp.3`, veri seti `0.2.0-exp.3+757699d031da`, snapshot `15a8b35e95dbcb09`.

**Kaynak.** Sayılar `node rarity/cli.mjs calibrate` komutuyla üretildi. Ham çıktı `rarity/out/kalibrasyon.json` dosyasındadır. Komut ağa bağlanmaz ve her çalıştırmada aynı sonucu verir.

**Politika.** Varsayılan politika `high=clamp2, medium=clamp1`. Bu, geçici bir deneysel güvenlik önlemidir.

**Editör değerleri doğru kabul edilmiyor.** Editör değerleri de ölçülmemiş tahminlerdir ve iyileştirmeye çalıştığımız şeyin bir parçasıdır. Bu raporda "fark" ya da "ayrılık" modelin editörden uzaklaştığı anlamına gelir, hangisinin doğru olduğunu söylemez. ±2 ve ±1 sınırları, ölçüm yokken büyük sıçramaları önleyen geçici bir korkuluktur. Ham model kademesi ayrıca saklanır:
- veri setinde;
- her cevabın istatistiğinde (`model.rawTier`);
- geliştirici görünümünde.

**Uyarı.** Bu çalışmada hiçbir değer oyuncu verisiyle ölçülmedi. "Beklenen puan" bir vekil hesaptır, ölçüm değildir. Modelin tanınırlık endeksi de oyuncu yüzdesi değildir ve oyunda hiçbir yerde yüzde olarak gösterilmez.

## 1. Ne yapıldı

**Bayrak.**
- `src/config.js` dosyasındaki `RARITY.mode` ayarının varsayılanı `'classic'`tır.
- Deneysel puanlama yalnızca iki yolla açılır:
  - bayrak değiştirilerek;
  - geliştirici anahtarıyla. Anahtar yalnızca localhost üzerinde ve `?dev&rarity=experimental` parametresiyle çalışır.
- Klasik modda deneysel veri dosyası indirilmez bile.

**Veri seti.**
- `data/rarity/experimental.json` dosyası 103 KB boyutundadır. Her cevap için şunları içerir: anahtar, kademe, güven, bağ türü ve derinlik.
- İçinde yüzde yoktur, zaman damgası yoktur.
- Dosya `npm run build:rarity` komutuyla, izlenen snapshot'tan (`rarity/snapshot/bank-signals.json`) ağsız olarak üretilir.
- Temiz bir kopyada `npm run check:rarity` komutu birebir aynı baytları doğruladı.

**Geri dönüş politikası.** Kurallar `src/data/experimentalRarity.js` dosyasındadır. Her cevap tek başına değerlendirilir:

| Durum | Kullanılan değer | Cevap sayısı |
|---|---|---:|
| Yüksek güven, editörden en fazla ±2 kademe uzakta | model kademesi | 125 |
| Yüksek güven, editörden daha uzakta | editör ±2 kademeye sınırlanmış model | 76 |
| Orta güven, editörden en fazla ±1 kademe uzakta | model kademesi (işaretli) | 291 |
| Orta güven, editörden daha uzakta | editör ±1 kademeye sınırlanmış model | 546 |
| Düşük güven | editör değeri | 1.613 |
| Kanıt yetersiz ya da eşleşme yok | editör değeri | 920 |
| Belirsiz varlık eşleşmesi | editör değeri | 36 |
| Türü doğrulanmamış eşleşme | editör değeri | 46 |
| **Model kullanılan** | | **1.038 (%28)** |
| **Editör değeri kalan** | | **2.615 (%72)** |

Politika `RARITY.policy` ile geri alınabilir. Örneğin `{ high: 'model' }` yüksek güven sınırını kaldırır.

Belirsiz ve türü doğrulanmamış eşleşmeler, güven yüksek olsa bile puana etki etmez. Cevap metni değişirse anahtar tutmaz ve cevap editör değerine döner. Yeni eklenen bir cevap da yeniden derlenene kadar editör değerini kullanır.

**Klasik değişmedi.**
- Değişiklikten önce ve sonra parmak izi alındı. Kapsam: her banka cevabının turu, özeti ve geri bildirim HTML'i, ayrıca 40 tohumlu oyun.
- İki parmak izi de `c43132ef1dd7116e`.
- Ek olarak bir regresyon testi tüm bankada kademeyi, puanı, derinliği ve sıralamayı tek tek doğruluyor.

## 2. 73 ile 30 arasındaki fark neden var?

Farkın üç kaynağı var.

**(a) Ortalamalar farklı şeyleri ölçüyor.**

"Tüm cevaplar ortalaması" listeyi tanımlar, oyunu tanımlamaz. Uzun listelerin büyük çoğunluğu nadiren söylenen cevaplardır. Bankada cevapların %73'ü Abis ya da Hadal kademesindedir. Bu yüzden tekdüze ortalama yüksek çıkar.

Oyuncular cevap seçerken listeden rastgele seçmez; editör payına göre seçtiklerini varsayarsak (`pop`, soru başına normalize) tablo şöyle değişir:

| Aynı 2.660 cevap | Tekdüze ortalama | Beklenen oyuncu puanı (pay ağırlıklı) | Nadir avcısı (ilk 3 cevabı atlayan) |
|---|---:|---:|---:|
| Klasik (editör) | 73,3 | **33,9** | 64,2 |
| Ham model | 30,0 | **24,3** | 28,5 |

Gerçek oyun koşulunda fark 43 puan değil, yaklaşık 10 puandır. "Beklenen puan" sütunu ölçüm değildir: oyuncuların editör payına uygun davrandığı varsayımına dayanır.

**(b) Model, adlandırmayı değil tanınırlığı ölçüyor.**

Bu farkın asıl yapısal nedenidir. Model "genç bir oyuncu bu adı tanır mı?" sorusuna cevap verir. Oyundaki kademe ise "oyuncuların yüzde kaçı bu cevabı söyler?" sorusunun cevabıdır.

İyi tanınan ama ilk akla gelmeyen cevaplar modelde sistematik olarak "yaygın" çıkar:
- Ham modele göre 81 ilin hepsi Yüzey kademesindedir. Oysa Hakkari'nin editör değeri %0,09'dur.
- Modelin ve editörün soru içi sıralamaları zayıf uyuşuyor (Spearman ρ):
  - Soru başına medyan ρ 0,39.
  - 26 soruda ρ < 0,2.
  - `spor-futbolcu` sorusunda ρ = −0,05, yani pratikte ilişki yok.

Eşik ayarı bu sorunu çözmez (bkz. bölüm 7). Ayrıntı için bölüm 9'a bakın.

**(c) Kanıtın yapısı modeli yaygına doğru itiyor.** Bu, görev 3'te tespit edilmişti:
- Yalnızca varlık bilgisine dayanan sinyaller (örneğin Türkçe madde var/yok, 0,6) yükseltici etki yapıyor.
- Tutucu endeks ve güven tavanı uygulanıyor.
- Sayfa görüntüleme verisi yalnızca 60 madde için var.

Düşük güvenli 1.613 cevabın neredeyse tamamı editörden daha yaygın tahmin ediliyor. Politika bu cevapları zaten puanlamanın dışında tutuyor.

## 3. Altı kademeye dağılım ve puanlar (3.653 cevap)

| Puanlama | Yüzey | Resif | Alacak. | Gece Y. | Abis | Hadal | Tekdüze ort. | Medyan | Beklenen ort. | Beklenen medyan | Nadir avcısı |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Klasik | 117 | 124 | 218 | 534 | 1.700 | 960 | 74,6 | 80 | 35,1 | 36 | 63,4 |
| Deneysel (clamp2 + clamp1) | 93 | 163 | 323 | 871 | 1.560 | 643 | 69,1 | 80 | 34,7 | 35 | 59,4 |
| Önceki deneysel (high=model) | 115 | 202 | 303 | 830 | 1.560 | 643 | 68,6 | 80 | 34,7 | 35 | 59,1 |
| Ham model (2.660) | 562 | 750 | 854 | 408 | 83 | 3 | 30,0 | 35 | 24,3 | 22,9 | 28,5 |

Deneysel modun Klasik ile karşılaştırması:
- 2.713 cevapta kademe aynı.
- 3.540 cevapta (%97) fark en fazla ±1 kademe. Fark en fazla ±2 kademe; clamp2'den önce ±5 kademeye kadar çıkıyordu.
- 861 cevap daha yaygın, 79 cevap daha nadir.
- Model kullanılan cevaplarda toplam puan değişimi: +1.260 / −21.410. clamp2'den önce +1.300 / −23.405 idi.
- Tek cevapta en büyük artış +25 puan (Yüzey'den Alacakaranlık'a). Önceden +45'ti.
- Tek cevapta en büyük düşüş −45 puan (Hadal'den Gece Yarısı'na). 93 cevapta fark ±45 puana ulaşıyor.
- Tipik oyuncunun beklenen puanı neredeyse aynı kalıyor (35,1'den 34,7'ye).
- Nadir cevap arayan oyuncu kaybediyor (63,4'ten 59,4'e).

## 4. Kategorilere göre

| Kategori | Cevap | Modelle | Klasik tekdüze / beklenen / nadir avcısı | Deneysel tekdüze / beklenen / nadir avcısı |
|---|---:|---:|---|---|
| Sinema-TV | 421 | 289 | 78,7 / 39,0 / 67,4 | 65,6 / 37,4 / **56,3** |
| Spor | 328 | 176 | 75,2 / 34,3 / 63,5 | 62,3 / 31,0 / **55,3** |
| Edebiyat | 352 | 175 | 73,7 / 35,3 / 63,3 | 65,0 / 35,5 / 55,2 |
| Müzik | 395 | 175 | 75,5 / 36,7 / 66,2 | 68,3 / 38,2 / 61,1 |
| Gündelik | 428 | 169 | 75,9 / 36,3 / 63,8 | 68,4 / 35,5 / 56,8 |
| Tarih | 329 | 38 | 72,1 / 34,3 / 62,6 | 68,8 / 33,4 / 60,1 |
| Doğa | 397 | 7 | 75,9 / 36,6 / 66,0 | 75,6 / 37,3 / 65,8 |
| Yerler | 338 | 6 | 73,4 / 34,5 / 62,3 | 73,3 / 34,6 / 62,6 |
| Mutfak | 433 | 3 | 73,8 / 36,3 / 64,5 | 73,8 / 36,3 / 64,6 |
| İller | 232 | 0 | 68,7 / 27,5 / 54,7 | aynı |

Model fiilen yalnızca kişi ve eser ağırlıklı kategorilerde devrede: sinema, spor, edebiyat, müzik ve gündelik. Yer, doğa, mutfak ve il sorularında kanıt düşük güvenli. Bu kategoriler Klasik değerlerle oynanıyor, ki bu doğru bir sonuç.

## 5. Adı geçen örnekler

Kademeler: 1 Yüzey, 2 Resif, 3 Alacakaranlık, 4 Gece Yarısı, 5 Abis, 6 Hadal.

| Cevap (soru) | Editör | Ham model | Güven | Oyunda (Deneysel) | Yorum |
|---|---|---|---|---|---|
| Hakan Şükür (futbolcu) | %27,7 → 1 | 4 | yüksek | 3 (sınırlandı, +25) | gençlik penceresi efsaneyi görmüyor |
| Arda Güler (futbolcu) | %12,5 → 2 | 2 | yüksek | 2 | uyumlu |
| Hakan Çalhanoğlu | %5,6 → 3 | 1 | yüksek | 1 | tanınır, ama ilk akla gelir mi? |
| Kenan Yıldız | %3,5 → 4 | 2 | yüksek | 2 | |
| Kerem Aktürkoğlu, Ferdi Kadıoğlu, Uğurcan Çakır, Mert Günok | %0,3–0,5 → 6 | 2 | yüksek | 4 (sınırlandı, −45) | tanınırlık ≠ adlandırma |
| Müslüm Gürses (arabesk) | %35,7 → 1 | 4 | yüksek | 3 (sınırlandı, +25) | |
| Zeki Müren (sanat müziği) | %36,4 → 1 | 4 | orta | 2 (sınırlandı) | sınır işe yarıyor |
| Zeki Müren (arabesk) | %0,5 → 5 | 4 | orta | 4 | |
| Tarkan (pop) | %28,1 → 1 | 2 | orta | 2 | |
| Tarkan (film / çizgi) | belirsiz / bağsız | — | — | editör | belirsiz eşleşme puana girmiyor |
| Kıvanç Tatlıtuğ | %34,9 → 1 | 2 | orta | 2 | |
| Hande Erçel, Çağatay Ulusoy | %1,7 / %2,0 → 5 / 4 | 1 | yüksek | 3 / 2 (sınırlandı) | |
| Afra Saraçoğlu | %0,3 → 6 | 2 | yüksek | 4 (sınırlandı) | |
| Haluk Bilginer, Burak Özçivit | 3 / 4 | 1 / 2 | orta | 2 / 3 (sınırlandı) | |
| Mustafa Kemal Atatürk | %39,8 → 1 | 1 | yüksek | 1 | uyumlu |
| Mimar Sinan (Osmanlı kişi) | %35,5 → 1 | 2 | yüksek | 2 | |
| Nasreddin Hoca (masal) | %14,6 → 2 | 1 | düşük | editör | |
| Migros / BİM / A101 | 3 / 1 / 2 | 2 / 3 / 4 | orta | 2 / 2 / 3 | BİM ve A101 sınırlandı |
| LC Waikiki / Eti / Ülker | 1 / 2 / 1 | 2 / 3 / 2 | orta | 2 / 3 / 2 | |
| Kapadokya, Pamukkale, Efes, Simit | 1–2 | 1–2 | düşük | editör | yerler Klasik kalıyor |

## 6. Büyük ayrılıklar ve olası haksız ödüller

Bu bölümdeki "fazla" ve "eksik" ödül, editör değerine göre tanımlanmıştır. Hangisinin doğru olduğunu ancak oyuncu verisi gösterebilir.

- **Ham modelde ≥3 kademe ayrılık:** 1.147 cevap daha yaygın, 6 cevap daha nadir. Daha yaygın olanların 850'si düşük güvenlidir (çoğu yer, il, doğa ve mutfak cevabı) ve oyunda kullanılmaz. 297'si oyunda modelle puanlanır; orta güvenli olanlar ±1 kademeyle sınırlıdır.
- **Fazla ödül (55 cevap).** Editörün yaygın saydığı (≥%10) cevaplara Deneysel modda Klasik'ten fazla puan veriliyor. En sert örnekler yüksek güvenli olanlar:
  - Müslüm Gürses ve Hakan Şükür: 1'den 4'e.
  - Müzeyyen Senar: 2'den 4'e.
  - Elma (meyve): 1'den 3'e.

  clamp2 ile yüksek güvenli sıçramalar en fazla 2 kademeye iniyor: Müslüm Gürses ve Hakan Şükür 3'te kalıyor. Orta güvenli olanlarda ±1 sınırı etkiyi tek kademeye indiriyor. Örnekler: Hababam Sınıfı, Kim Milyoner Olmak İster, Kürk Mantolu Madonna, Şımarık, Kemal Sunal.
- **Eksik ödül (92 cevap).** Editörün nadir saydığı (<%2) cevaplar Deneysel modda 2 kademe daha yaygın puanlanıyor (clamp2 ile en fazla 2):
  - güncel dizi oyuncuları: Hande Erçel, Serenay Sarıkaya, Kerem Bürsin ve diğerleri;
  - milli takım oyuncuları;
  - Türk devletleri: Azerbaycan, Kazakistan ve diğerleri;
  - Osmanlı hanedan üyeleri.
- **"Yüksek güven" doğruluk anlamına gelmiyor.** Güven, kanıtın kapsamını ölçer; tanınırlıktan adlandırmaya geçişin doğruluğunu ölçmez.
  - 201 yüksek güvenli cevabın 108'i editörden en az 2 kademe daha yaygın.
  - Bu cevapların 32'si `spor-futbolcu` sorusunda; bu soruda sıralama uyumu yok.
- **Ön plandaki (prominent) bağlar:** 115 cevap. Bağlar genelde doğru: Pamukkale, Kösem Sultan, Kürk Mantolu Madonna. Bunları dışarıda bırakmak sonuçları az değiştiriyor (beklenen ortalama 34,7'de kalıyor).

## 7. Eşik ve politika duyarlılığı

**Eşik kaydırma** (varsayılan eşikler 75 / 60 / 45 / 30 / 15):

| Kaydırma | Ham model tekdüze / beklenen | Ham model dağılımı | Deneysel (clamp2) tekdüze / beklenen / nadir avcısı |
|---:|---|---|---|
| −10 | 21,6 / 17,9 | 1015 / 901 / 594 / 143 / 7 / 0 | 68,3 / 33,5 / 58,4 |
| −5 | 25,6 / 21,2 | 729 / 848 / 804 / 261 / 17 / 1 | 68,6 / 34,2 / 58,7 |
| 0 | 30,0 / 24,3 | 562 / 750 / 854 / 408 / 83 / 3 | 69,1 / 34,7 / 59,4 |
| +5 | 35,3 / 29,3 | 265 / 750 / 901 / 598 / 140 / 6 | 69,6 / 35,4 / 60,0 |
| +10 | 40,9 / 35,0 | 58 / 671 / 848 / 873 / 198 / 12 | 70,2 / 36,0 / 60,9 |

Eşiği +10 kaydırmak ham modelin beklenen puanını Klasik düzeyine (yaklaşık 35) taşıyor. Ama sıralama hataları yerinde kalıyor, hatta büyüyor: arabesk sorusunun en yaygın cevabı Müslüm Gürses 5. kademeye (Abis) iniyor, Hakan Şükür ise 4. kademede kalıyor. Eski dağılımı eşikle yeniden üretmeye çalışmadık. Bu doğru hedef değil.

**Politika seçenekleri:**

| Politika | Modelle | Klasik ile aynı kademe | ±1 içinde | Tekdüze / beklenen / nadir avcısı |
|---|---:|---:|---:|---|
| **high=clamp2, medium=clamp1 (varsayılan)** | 1.038 | 2.713 | 3.540 | 69,1 / 34,7 / 59,4 |
| high=model, medium=clamp1 (önceki) | 1.038 | 2.713 | 3.540 | 68,6 / 34,7 / 59,1 |
| high=clamp2, medium=model | 1.038 | 2.713 | 2.994 | 64,7 / 34,7 / 57,0 |
| yalnız yüksek güven (clamp2) | 201 | 3.479 | 3.540 | 73,1 / 35,0 / 62,5 |
| high=clamp1, medium=clamp1 | 1.038 | 2.713 | 3.653 | 69,7 / 34,7 / 59,7 |
| low=model (önerilmez) | 2.651 | 1.206 | 1.755 | 43,8 / 27,8 / 38,0 |

Clamp2 ile deneysel puanın eşiklere duyarlılığı düşük. Eşikler ±10 kaydırıldığında beklenen ortalama 33,5 ile 36,0 arasında, nadir avcısı ortalaması 58,4 ile 60,9 arasında kalıyor.

## 8. Sonuç ve kalan sorunlar

1. **Klasik varsayılan kalıyor.** Deneysel mod (`high=clamp2, medium=clamp1`) güvenli bir test aracı:
   - tipik oyuncunun beklenen puanı neredeyse değişmiyor (35,1'den 34,7'ye);
   - hiçbir cevap editörden 2 kademeden fazla uzaklaşmıyor.
2. **Kalan sorunlar:**
   - Fark tek yönlü: 861 cevap daha yaygın, yalnızca 79 cevap daha nadir. Nadir cevap peşindeki oyuncunun puanı 63,4'ten 59,4'e düşüyor; en çok sinema, spor ve edebiyatta.
   - 93 cevapta fark ±45 puana ulaşıyor. Örnekler: milli takım oyuncuları, dizi oyuncuları, Türk devletleri, Osmanlı hanedanı. Bu cevaplar iyi tanınıyor ama ilk akla gelmiyor olabilir.
   - Yüksek güven, kanıtın kapsamını ölçüyor; adlandırma isabetini ölçmüyor.
   - Sınırlar editör değerine bağlı. Editör değeri yanlışsa sınır da yanlış yere çekiyor. Bu nedenle sınırlar kalıcı bir çözüm değil, geçici bir korkuluk.
3. **Kalibrasyon ancak oyun verisiyle yapılabilir** (bölüm 9).

## 9. Tanınırlık, kendiliğinden hatırlama ve oyunda cevap sıklığı ayrı tutulmalı

Bu üç büyüklük ayrıdır ve ayrı kalmalıdır:

| Büyüklük | Sorusu | Şu anki kaynak |
|---|---|---|
| **Tanınırlık** | Oyuncu bu adı görünce tanır mı? | Deneysel model (Vikipedi/Wikidata vekilleri) |
| **Kendiliğinden hatırlama** | İpucu olmadan aklına gelir mi? | Ölçülmedi. `recall` alanı `not-measured` |
| **Oyunda cevap sıklığı** | Bu soruda oyuncuların yüzde kaçı bu cevabı verir? | Editör tahmini (`pop`); ileride `PlayerStatsProvider` |

Oyunun altı kademesi üçüncü büyüklüğü anlatır. Tanınırlık bunun için gereklidir ama yetmez. Hatırlama ve sorudaki rakip cevap sayısı da sonucu belirler.

**Örnek.** 81 ilin hepsi ham modelde aynı kademededir (Yüzey), çünkü hepsi tanınır. Ama bir oyuncu "bir il söyle" sorusuna büyük olasılıkla İstanbul, Ankara ya da İzmir der; Bayburt ya da Kilis demez. Tanınırlık bu farkı göremez. Aynı yapı futbolcu, oyuncu ve marka sorularında da işler: iyi tanınan ama ilk akla gelmeyen cevaplar modelde yaygın görünür.

**Gelecekteki kalibrasyon için notlar** (yeni araştırma başlatılmadı):
- Tanınırlık endeksi oyun kademesine doğrudan çevrilmemeli. En fazla bir ön bilgi olabilir; asıl hedef değişken oyundaki cevap sıklığıdır.
- Kademe, soru bağlamına bağlıdır: aynı varlık farklı sorularda farklı kademede olabilir. Örnek: Zeki Müren sanat müziği sorusunda %36, arabesk sorusunda %0,5.
- Model çıktısı ham haliyle saklanıyor. Oyuncu verisi geldiğinde, sınırlanmamış tahminin gerçek sıklıkla ilişkisi doğrudan ölçülebilir.
- Hatırlamayı ölçmek için gereken veriler (ilk söylenen cevap, cevap sırası, deneme sayısı) oyunun olay kaydında zaten var. Bunları toplamak ayrı bir iş olarak planlanmalı.

## Yeniden üretim

```
npm run build:rarity        # snapshot + model → data/rarity/experimental.json (ağsız)
npm run check:rarity        # izlenen veri seti güncel mi
node rarity/cli.mjs calibrate
node rarity/cli.mjs snapshot  # yalnız zenginleştirme çıktıları varken; snapshot'ı tazeler
```

Politika `src/config.js` içinde `RARITY.policy` ile değiştirilir. Örneğin `{ high: 'model' }` önceki davranışı geri getirir.

**Geliştirici görünümü:**
- `npm run serve` komutunu çalıştırın.
- Şu adreslerden birini açın:
  - `http://localhost:8080/?dev&rarity=experimental`
  - `http://localhost:8080/?dev&rarity=classic`
- Geri bildirim ekranında iki puanlama yan yana görünür; sonuç ekranında da toplamları gösterilir.
