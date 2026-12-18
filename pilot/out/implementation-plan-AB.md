# Uygulama planı: eşleştirici düzeltmeleri A + B ve 16 güvenli yazım

**Durum (güncelleme):**

- Paket 1 (A + B) onaylandı ve çalışma ağacına uygulandı; commit, push ve merge yok.
- Onaylanan iyileştirme: kapalı listelerde başka sorunun cevabı bugünkü `known-wrong` sonucunu ve “X bu sorunun cevabı değil.” mesajını korur. Bu yüzden aşağıdaki 28.656 / 84.893 sayıları ilk taslağa ait; uygulanan hâlde mesaj değişimi 21.125 ve kapalı listelerde değişiklik 0.
- Paket 2 (16 yazım) ayrı incelemede; uygulanmadı.

**İlk durum: ONAY BEKLİYOR.**

- **Üretim dosyalarına dokunulmadı.** Commit, push ya da merge yapılmadı.
- Branch `claude/wizardly-knuth-4sml24`, HEAD `d137720`. Takip dışı tek klasör `pilot/`.
- Aşağıdaki her şey HEAD’in atılabilir bir kopyasında denendi (scratchpad; repoda değil).
- Değişiklikler hazır yama dosyaları olarak `pilot/proposals/` altında duruyor. İkisi de HEAD’e temiz uygulanıyor; bu yalnızca `git apply --check` ile denendi, uygulanmadı.

| Paket | Yama | Dosya | Kapsam |
| --- | --- | --- | --- |
| 1. Eşleştirici A + B | `pilot/proposals/matcher-AB.diff` | 5 kaynak + 4 test | Kod |
| 2. 16 güvenli yazım | `pilot/proposals/spor-futbolcu.safe-aliases.diff` (+ `.json`) | 1 kaynak + 1 üretilmiş veri + 1 test | Veri |

- İki paket birbirinden bağımsız. Her iki sırada da birlikte uygulandılar: 53/53 test geçti, `Bank OK`.
- **C** (yakın cevaplarda gevşetme) bu planda yok. Yalnız pilotta, `pilot/tools/lib/match-proposal.mjs` içinde `relaxNear` seçeneği olarak kalıyor.
- **D** de bu planda yok.

---

## 1. Paket 1 — Eşleştirici A + B

### 1.1 Değişecek dosyalar (eksiksiz liste)

| # | Dosya | Değişiklik | Satır (+/−) |
| --- | --- | --- | --- |
| 1 | `src/core/match.js` | A: `wordBudget`, `tokenPlausible` eklenir ve bulanık sıralamaya kelime bazlı süzgeç girer. B: `known` kayıtlarına `source` (`gazetteer`/`answer`) ve `questions` eklenir; gazetteer dışı tam eşleşme `known-elsewhere` döner. Baştaki sıra yorumu ve `check()` JSDoc durum listesi güncellenir. | +42 / −12 |
| 2 | `src/core/engine.js` | Yalnız yorum: `submit()` dönüş türlerine `'known-elsewhere'` eklenir. Mantık aynı. | +1 / −1 |
| 3 | `src/ui/format.js` | `attemptMessage`: `case 'known-elsewhere':` `'miss'` ile aynı metne düşer. Kapalı listede “Bu listede yok.”, derlenmiş listede “Listemizde yok.” yazar. | +1 |
| 4 | `src/ui/screens/question.js` | Denenenler listesine (`el.tries`) `known-elsewhere` da eklenir; bugün `miss` ve `known-wrong` ekleniyor. | +1 / −1 |
| 5 | `src/data/eventLog.js` | `misses()` artık `known-elsewhere` olayları da döner: derlenmiş listede eksik cevap adayıdırlar. Bugün bu fonksiyonu çağıran yok. | +3 / −2 |
| 6 | `tests/match.test.mjs` | 5 yeni test (sentetik veri) | +54 / −1 |
| 7 | `tests/bank.test.mjs` | 3 yeni test (gerçek banka); dosya sonuna eklenir | +27 |
| 8 | `tests/ui.test.mjs` | `attempt messages` testine 2 yeni kontrol | +4 |
| 9 | `tests/core.test.mjs` | 1 yeni motor testi ve `createEventLog` importu | +20 |

**Değişmeyenler:**

- `src/config.js`: eşikler `match.js` içinde sabit kalır (karar 3’e bakın).
- `src/main.js`: yalnız `res.kind === 'correct'` bakıyor.
- `tools/` (`check-bank.mjs` kendi kendine eşleşmeyi denetler; etkilenmiyor).
- `data/`, `css/`, `index.html`, puanlama, seviyeler, pop değerleri.

**Pilot tarafı (üretim değil, hazırlandı):**

- Pilot testlerinden 5’i bugünkü üretim davranışını sabitliyordu (Metin Aktaş kabulü vb.). Değişiklikten sonra bunlar kırılırdı.
- Bu yüzden HEAD’deki `match.js` dondurulmuş bir kopya olarak `pilot/tools/lib/match-baseline.mjs` dosyasına alındı. Pilot testleri ve `matcher-lab` artık “önce” tarafı olarak onu kullanıyor.
- Yamalı kopyada pilot paketi 44/44 geçiyor. Bugünkü kodda da 44/44.
- Raporun sayıları değişmedi (8331 / 8351 / 8690).

### 1.2 Kod değişikliğinin özü

**A — kelime başına hata bütçesi.**

- Bir kelimenin kaldırabileceği hata sayısı:
  - ≤3 harf: 0;
  - 4–7 harf: 1;
  - 8+ harf: 2.
- Aday bir anahtar genel bütçenin içinde (`d ≤ maxDist`) olsa da kelime kelime makul değilse sıralamaya hiç girmez.
- “Makul” şöyle tanımlanır:
  - Kelime sayısı aynıysa her kelime kendi bütçesinde kalmalı.
  - Kelime sayısı farklıysa (kelime birleşmiş ya da bölünmüş) boşluksuz hâller en fazla 1 harf farklı olmalı.
- Bütçenin dışındaki uzak adaylar yine ikinci aday ve yakınlık korumalarında sayılır. Yani A hiçbir korumayı gevşetmez; yalnız yanlış “en iyi aday”ı ve sahte ikinci adayları eler.

**B — bilinen ad, kaynağına göre.**

- **Gazetteer (yerler):** girdi gazetteer’deki bir yere tam ya da harf katlamalı (folded) eşleşirse sonuç bugünkü gibi `known-wrong` + açıklama olur. Örnek: “Ankara — Türkiye’nin bir ili. Bu sorunun cevabı değil.”
- **Başka sorunun cevabı:** girdi başka bir sorunun cevabıysa ve gazetteer’de yoksa sonuç `{status:'known-elsewhere', entity, questions}` olur.
- Hem gazetteer’de hem başka sorunun cevabı olan bir ad gazetteer’den sayılır (ilk kaynak kazanır).
- `known-elsewhere` de bulanık eşleşmeyi engeller; bugünkü güvenlik aynen korunur.

### 1.3 Beklenen davranış değişiklikleri (ölçülen)

`node pilot/tools/verify-ab.mjs` bankadan 50.782 girdi üretti: her cevap ve yazım, cevap başına 3 tek ve 1 çift yazım hatası, pilotun 740 bekleyen futbolcu yazılışı, ayrıca bankanın 300 cevabının her soruya yazılması. Üretim (HEAD) ile A+B arasındaki fark:

| Değişim | Adet | Anlamı |
| --- | --- | --- |
| `known-wrong → known-elsewhere` | 28.656 | **Yalnız mesaj.** Ret ve puan aynı. |
| `ambiguous → ok` | 20 | Hepsi doğru cevaba gidiyor: “eğildir gölü” → Eğirdir Gölü, “kremit kebabı” → Kiremit kebabı, “ksem sultan” → Kösem Sultan, “knan doğulu” → Kenan Doğulu… A sahte ikinci adayı eliyor. |
| `ambiguous → miss` | 1 | “Mehmet Topuz”: “Emin olamadık” yerine “Listemizde yok.” |
| `ok → miss` | 1 | **“Metin Aktaş” artık Metin Oktay sayılmıyor** (hata düzeltmesi). |
| `ok → başka bir cevap` | 0 | — |
| Kaybedilen doğru kabul | 0 | “Metin Oktai”, “Metn Oktay”, “Ergün Pembe”, “Rustu Recber”… hâlâ kabul. |

**Oyuncunun göreceği:**

- **16 milli oyuncu** (Coşkun Özarı, Ertuğrul Sağlam, Bülent Uygun, Ziya Doğan, Raşit Çetiner, Gündüz Kılıç, Ömer Erdoğan, Ünal Karaman, Mustafa Denizli, Tolunay Kafkas, İsmail Kartal, Tamer Tuna, Şenol Güneş, Aykut Kocaman, Hamza Hamzaoğlu, Gürsel Aksel):
  - bugün “X bu sorunun cevabı değil.” alıyor; bu yanlış bir bilgi;
  - artık “Listemizde yok.” alır.
- **Yerler** (Ankara, Selçuk, Fatih, Kartepe…): mesaj aynı kalır.
- **Kapalı listeler** (il, ülke…): başka sorunun cevabı olan ama yer olmayan bir ad yazılırsa “X bu sorunun cevabı değil.” yerine “Bu listede yok.” görünür. İkisi de doğru. Kaybedilen tek şey adın mesajda tekrar edilmesi.
  - Bu seyrek bir durum değil. Bankadaki 2.939 cevap kaynaklı adın her soruya tam yazılması 322.847 soru–ad çifti eder. Bunların 84.893’ü 29 kapalı sorunun hepsine dağılıyor, 237.954’ü derlenmiş sorularda.
  - Örnek: il sorusunda “Galatasaray” bugün “Galatasaray bu sorunun cevabı değil.” alıyor; değişiklikten sonra “Bu listede yok.” alır.
  - Kapalı listelerde eski mesaj doğruydu; yenisi de doğru ama adı tekrar etmiyor.
  - İsterseniz kapalı listelerde eski metni koruyabiliriz; bkz. karar 1b.
  - Bir yan kazanç: harf katlama çakışmalarında (ör. içecek sorusunda “şıla” yazınca şarkıcı “Sıla” için “bu sorunun cevabı değil” demek) tuhaf mesaj kalkar.
- **Sayaç ve puan:** `known-elsewhere` diğer retler gibi bir deneme sayılır. Tekrarı “Bunu zaten denedin.” alır, girdi kutusu temizlenir, denenenler listesine eklenir. Puan, zaman ve deneme sınırı değişmez.
- **Olay kaydı:** `attempt` olaylarında yeni bir `status` değeri görülebilir: `'known-elsewhere'`. Bugün sunucu yok. `misses()` bu değeri de içerir.

### 1.4 Çalıştırılacak regresyon testleri

**Yeni testler (yamada, 9 test):**

| Dosya | Test | Neyi korur |
| --- | --- | --- |
| `tests/match.test.mjs` | word budget: short words take no edit, mid words one, long words two | `wordBudget`/`tokenPlausible` birim kontrolleri, birleşik kelime hâli dahil |
| | a different surname is not a typo, real typos still are | Metin Aktaş / Mehmet Topuz → miss; 6 gerçek yazım hatası → doğru cevap (`via: 'fuzzy'`) |
| | an answer of another question is known-elsewhere, not "not the answer" | `entity`, `questions` (birden çok soru, tekrarsız) |
| | the gazetteer wins: a place that is also an answer keeps known-wrong and its description | Avustralya: gazetteer + cevap → `known-wrong`, açıklamalı |
| | known-elsewhere is never fuzzed into an answer of this question | B güvenliği korur |
| `tests/bank.test.mjs` | real bank: a different footballer is not a typo of an answer (token guard) | Gerçek bankada Metin Aktaş / Topuz + 9 meşru yazım |
| | real bank: national-team players who are answers elsewhere get the neutral status | 16 isim; Şenol Güneş → `spor-hoca`, Gürsel Aksel → `spor-tesis` |
| | real bank: gazetteer places keep known-wrong with a description in any question | Ankara, Selçuk, Fatih (futbolcu), Antalya (il-ege) |
| `tests/ui.test.mjs` | `attempt messages` (genişletildi) | `known-elsewhere` → “Listemizde yok.” / “Bu listede yok.”; ad gösterilmez |
| `tests/core.test.mjs` | engine: an answer of another question is a neutral, counted, logged attempt | Motor türü, tekrar, deneme sayısı, olay durumu, `misses()` |

**Mutasyon kontrolü:**

- Yeni testler HEAD’in `match.js`, `format.js` ve `eventLog.js` dosyalarıyla çalıştırıldı: 5 test grubu kırmızı.
- Yani testler gerçekten değişikliği ölçüyor.
- Mevcut 43 testin hiçbiri değiştirilmedi ve hepsi yamayla geçiyor. Mevcut `known-wrong` beklentilerinin hepsi gazetteer yerleri: Kartepe, Adapazarı, Antalya, Kadıköy, Burdur, Avustralya.

**Onaydan sonra sırasıyla çalıştırılacak komutlar ve beklenen sonuçlar** (yamalı kopyada hepsi bu sonuçları verdi):

| # | Komut | Beklenen |
| --- | --- | --- |
| 1 | `npm test` | 52/52 (43 mevcut + 9 yeni) |
| 2 | `node tools/check-bank.mjs` | `Bank OK` (bilinen 1 uyarı aynı) |
| 3 | `node pilot/tools/verify-ab.mjs` | **0 fark**, çıkış kodu 0. Bugün 28.678 fark ve çıkış 1 veriyor; liste 1.3’teki tablo. |
| 4 | `node --test pilot/tests/*.test.mjs` | 44/44 |
| 5 | `node pilot/tools/matcher-lab.mjs` | Sayılar değişmez: banka örneğinde A 8351/12.371, yanlış 0, kayıp 0; futbolcu dışarıdakileri: yanlış kabul 0, “cevabı değil” 0 |
| 6 | Tarayıcıda elle (`npm run serve`) | Futbolcu sorusu: “Şenol Güneş” → “Listemizde yok.”; “Ankara” → “Ankara — Türkiye’nin bir ili. Bu sorunun cevabı değil.”; “Metin Aktaş” → “Listemizde yok.”; “Metin Oktai” → doğru (Metin Oktay); denenenler listesinde ilk ikisi görünür. |
| 7 | `git diff --name-status` | Yalnız 1.1’deki 9 dosya |

### 1.5 Uygulama adımları (onaydan sonra)

1. Aynı branch’te (`claude/wizardly-knuth-4sml24`) `git apply pilot/proposals/matcher-AB.diff`. Alternatif olarak aynı değişiklikleri elle yaparım; içerik yamadakiyle birebir olur.
2. 1.4’teki 1–5 numaralı komutları çalıştırıp çıktılarını rapor ederim. 6 numaralı elle kontrolü tarayıcıda yapıp ekran görüntüsü gönderirim.
3. **Commit, push ve merge yok**; ayrıca istemediğiniz sürece.
4. Geri alma: değişiklikler commit edilmeyeceği için `git checkout -- <9 dosya>` yeterli.

---

## 2. Paket 2 — 16 güvenli yazım (önerilen veri güncellemesi; uygulanmadı)

Liste ve kanıtlar `pilot/proposals/spor-futbolcu.safe-aliases.json` dosyasında; dayanak `pilot/out/spor-futbolcu.alias-review.md`.

| Tür | Yazım → cevap |
| --- | --- |
| Tam ad (Wikidata Türkçe ad) | Ümit Aydın Davala → Ümit Davala; Hasan Gökhan Şaş → Hasan Şaş; Ahmet Oğuz Çetin → Oğuz Çetin; Ferdi Erenay Kadıoğlu → Ferdi Kadıoğlu; Muhammed Kerem Aktürkoğlu → Kerem Aktürkoğlu; Mehmed Zeki Sporel → Zeki Rıza Sporel |
| Soyad | Küçükandonyadis → Lefter Küçükandonyadis; Çalhanoğlu → Hakan Çalhanoğlu |
| Tek ad | Rüştü, Tugay, Alpay, Tanju, Feyyaz, Sergen, Gökdeniz, Merih |

### 2.1 Değişecek dosyalar

| # | Dosya | Değişiklik |
| --- | --- | --- |
| 1 | `tools/bank-src/09-spor.mjs` | Yalnız `spor-futbolcu` cevap dizesinde 16 `|yazım` eki; 5 satır değişir. Sıra ve `=N` ağırlıkları aynı. |
| 2 | `data/questions/spor.json` | `node tools/build-bank.mjs` ile yeniden üretilir. Yalnız 16 cevabın `aliases` dizisi değişir; **`pop` değişikliği 0**. Değiştirilmemiş HEAD’i yeniden üretmenin sıfır fark verdiği de denendi. |
| 3 | `tests/bank.test.mjs` | 1 yeni test: “real bank: footballer full names, single names and surnames reach their answer”. 8 yazım doğru cevaba gidiyor; ortak adlar (Arda, Hakan, Emre, Metin) kabul edilmiyor. A+B testleriyle çakışmasın diye dosyanın ortasına konur. |

### 2.2 Beklenen davranış değişiklikleri (ölçülen; hem HEAD hem A+B eşleştiricisiyle aynı)

- Futbolcu sorusundaki 73 yazımın 73’ü kendi cevabına gidiyor.
- 4.035 girdi ölçüldü: yazımlar, yazımların tek ve çift hataları, 740 dışarıdaki yazılış.
  - `miss → ok`: 592. **Hepsi doğru oyuncuya**; yanlış oyuncu 0.
  - `miss → ambiguous`: 29. Kısa tek adların bazı yazım hataları başka bilinen adlara da yakın:
    - “sargen” ~ Bergen / Sardes / Gürgen;
    - “alpayy” ~ Altay;
    - “tanjuu” ~ Tanbur;
    - “merrih” ~ Meriç / Mersin.
  - Bu girdiler “Listemizde yok.” yerine “Emin olamadık — biraz daha net yaz.” alır. Güvenli tarafta kalıyor.
- Diğer 110 soru: 0 değişiklik. Yazımlar `known` haritasına girmez; örneğin başka bir soruda “Sergen” yazmak bugünkü gibi davranır. `spor-hoca`daki Sergen Yalçın etkilenmez.
- Dışarıdaki 740 yazılışın sonucu değişmiyor (pilot testi 13).

### 2.3 Çalıştırılacak testler

| Komut | Beklenen (denendi) |
| --- | --- |
| `node tools/build-bank.mjs` ardından `git diff --stat` | Yalnız 2.1’deki dosyalar |
| `node tools/check-bank.mjs` | `Bank OK`: çakışan yazım yok, her yazım kendi cevabına gidiyor |
| `npm test` | Yalnız bu paket: 44/44. A+B ile birlikte: 53/53 (iki sırada da). |
| `node --test pilot/tests/*.test.mjs` | 44/44 (testler 13 ve 14 yazımları ayrıca denetler) |

---

## 3. C — pilotta kalıyor

- Üretim yamasında C’den hiçbir şey yok.
- `relaxNear` yalnız `pilot/tools/lib/match-proposal.mjs` içinde. `matcher-lab` raporu ABC sütununu “yalnız pilotta” etiketiyle göstermeye devam ediyor.
- Ölçülenler (değerlendirme için):
  - banka örneğinde doğru kabul 8351 (A) → 8690 (ABC);
  - ölçülen yanlış kabul 0.
- Hatırlatma: “Mehmet Topuz” cevap olarak C olmadan eklenirse Mehmet Topal’ın bazı yazım hataları “emin olamadık”a düşer. Bu yüzden Topuz bu planda yok.

---

## 4. Onayınızı bekleyen kararlar

| # | Karar | Önerim |
| --- | --- | --- |
| 1 | `known-elsewhere` mesajı: miss ile birebir aynı (“Listemizde yok.” / “Bu listede yok.”) | Evet. Ad gösterilmez; doğrulanmamış bir “cevap değil” iddiası yok. |
| 1b | Kapalı listelerde (`setType: 'closed'`) `known-elsewhere` için eski “X bu sorunun cevabı değil.” metni korunsun mu? | Hayır, sade kalsın. Kapalı listede iki mesaj da doğru. Evet derseniz yalnız `src/ui/format.js` 2 satır daha değişir ve `ui.test` beklentisi buna göre yazılır; dosya listesi aynı kalır. |
| 2 | `misses()` `known-elsewhere`’i de içersin | Evet. Derlenmiş listelerde eksik cevap adayıdırlar (Şenol Güneş örneği). |
| 3 | A eşikleri (0/1/2 harf; 3 ve 7 harf sınırları) `match.js` içinde sabit, `CONFIG.fuzzy`’ye taşınmıyor | Evet. `CONFIG.fuzzy`’nin mevcut 3 değeri değişmez. İsterseniz taşırım: `src/config.js` 10. dosya olur. |
| 4 | Sıra: önce Paket 1, ayrı onayla Paket 2 | Bağımsızlar; hangi sırayla isterseniz. |

**Onay verilmeden hiçbir üretim dosyası değiştirilmeyecek.**
