# Eşleştirici incelemesi: `spor-futbolcu` sorunları ve önerilen düzeltmeler

Üretildi: 2026-12-18T19:53:00.675Z. **Üretim dosyalarında hiçbir değişiklik yok.** Önerilen davranış `pilot/tools/lib/match-proposal.mjs` içindeki bir prototipte denendi; oyun bu dosyayı yüklemiyor. Bütün seçenekler kapalıyken prototip üretimle birebir aynı sonucu veriyor; bunu bir regresyon testi tüm bankada doğruluyor.

Simülasyon girdileri: bankanın tamamı (salt okuma), 56 mevcut cevap, pilotun bulduğu **740 yazılış** (712 bekleyen milli oyuncunun adı ve Wikidata Türkçe etiketi) ve otomatik üretilen yazım hataları. Yazım hataları deterministik: bir harf düşürme, ikileme, komşu iki harfin yer değiştirmesi, sık karışan harfler (a/e, s/z, k/g, t/d, n/m…). Kelimenin ilk harfine dokunulmuyor.

## Özet

| Sorun | Neden | Önerilen çözüm | Simülasyon sonucu |
| --- | --- | --- | --- |
| “Metin Aktaş” → Metin Oktay kabul ediliyor | 10+ harfli girdide 2 harflik hata bütçesi bütün ada uygulanıyor; iki hata da 5 harflik soyadına düşüyor | A: kelime bazlı bütçe (≤3 harf: 0, 4–7: 1, 8+: 2) | Yanlış kabul 1 → 0; futbolcu yazım hatalarından kaybedilen 0; bankada kaybedilen 0 |
| 16 milli oyuncu “… bu sorunun cevabı değil” alıyor | Başka sorunun cevabı olan her ad “bilinen ama yanlış” sayılıyor | B: kaynağa göre ayrım. Gazetteer (yerler) kesin mesaj alır; başka sorunun cevabı nötr “listemizde yok” alır. Bulanık eşleşme yine engellenir. | 16 → 0 yanlış mesaj; kabul/ret sonucu ve puan değişmez |
| “Mehmet Topuz” takılıyor | Mehmet Topal değil: başka sorudaki **Mehmet Okur** 3 harf uzakta ve yakınlık koruması devreye giriyor | Veri: Mehmet Topuz’u cevap olarak ekle. Kod: A (bugün “listemizde yok”a döner) + C (iki yakın cevap da yazım hatası toleransı alır) | İkisi de tam yazımla kabul; “Topall” → Topal, “Topuzz” → Topuz; “Topaz” emin olamadık |

**Öneri sırası:**

1. **A ve B** düşük riskli ve önce gelmeli.
   - A, bankada örneklenen 12.371 yazım hatasında üretimin kabul ettiği hiçbir şeyi kaybetmedi ve yanlış kabul eklemedi.
   - B yalnızca mesajı değiştiriyor.
2. **C** bilinçli bir güvenlik kuralını gevşetiyor. Ölçülen kazanç büyük (banka örneğinde doğru kabul 8331 → 8690) ve ölçülen yanlış kabul 0, ama yine de ayrı bir kararla gelmeli.
3. **D (alan adları listesi) önerilmez:** maliyeti kazancından çok büyük (aşağıda).

## 1. “Metin Aktaş” yanlış kabulü

### Neden oluyor

- Katlanmış anahtarlar: `metinaktas` ve `metinoktay`. Uzunluk 10, `longLength` 10 olduğu için izin verilen mesafe **2**. Gerçek mesafe **2**.
- İki düzeltme de soyadına düşüyor: `aktas` → `oktay` (2 harf, 5 harflik kelimenin %40’ı). Bütçe adın tamamına göre hesaplandığı için uzun bir ad (“Metin”) kısa bir soyadındaki büyük farkı örtüyor.
- Diğer korumalar da yakalamıyor:
  - Ad bankada hiçbir yerde yok, bu yüzden “bilinen varlık” koruması devreye girmiyor.
  - Başka bir cevap yakın değil, bu yüzden ikinci aday koruması da işlemiyor.
  - İlk harfler aynı.

### Önerilen çözüm A: kelime bazlı bütçe

Girdi ile cevap aynı sayıda kelimeden oluşuyorsa her kelime kendi uzunluğuna göre hata alabilir:

- 3 harf ve daha kısa: 0 hata
- 4–7 harf: 1 hata
- 8 harf ve daha uzun: 2 hata

Toplam bütçe bugünkü gibi kalır. Kelime sayısı farklıysa (birleşik ya da ayrık yazım) boşluksuz hâlde en fazla 1 hata kabul edilir. “Metin Aktaş” için kelime kontrolü: **geçmez** (aktas/oktay = 2 > 1).

Meşru yazım farkları korunuyor:

- “Ergün Pembe”: penbe/pembe = 1
- “Cemil Turhan”: turan/turhan = 1
- “Emre Belezoğlu”: 9 harf, 1 hata
- “Metin Oktai”: 1

### Simülasyon: futbolcu sorusu (bugünkü banka)

| Eşleştirici | Tek harf hatası doğru | Yanlış cevap | Emin olamadık | İki harf hatası doğru | Yanlış cevap | 712 futbolcudan yanlış kabul | “cevabı değil” | Nötr | Emin olamadık |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Üretim (d137720, A+B öncesi) | 1919/2015 (95,2%) | 0 | 96 | 411/522 (78,7%) | 0 | Metin Aktaş → Metin Oktay | 16 | 0 | 1 |
| A: kelime bazlı bütçe | 1919/2015 (95,2%) | 0 | 96 | 411/522 (78,7%) | 0 | 0 | 16 | 0 | 0 |
| A+B: + nötr “başka soruda” mesajı | 1919/2015 (95,2%) | 0 | 96 | 411/522 (78,7%) | 0 | 0 | 0 | 16 | 0 |
| A+B+C: + yakın cevaplarda gevşetme (yalnız pilotta) | 2003/2015 (99,4%) | 0 | 12 | 411/522 (78,7%) | 0 | 0 | 0 | 16 | 0 |
| A+B+D: + alan adları listesi (önerilmez) | 1906/2015 (94,6%) | 0 | 109 | 409/522 (78,4%) | 0 | 0 | 0 | 740 | 0 |

### Simülasyon: bankanın tamamı

111 sorunun her cevabından 3 tek harf ve 1 iki harf hatası: toplam 12.371 girdi.

| Eşleştirici | Doğru kabul | Yanlış cevap | Üretimin kabul edip bunun kaybettiği |
| --- | --- | --- | --- |
| Üretim | 8331 (67,3%) | 0 | — |
| A: kelime bazlı bütçe | 8351 (67,5%) | 0 | 0 |
| A+B+C: + yakın cevaplarda gevşetme (yalnız pilotta) | 8690 (70,2%) | 0 | 0 |

A’nın doğru kabulü az da olsa artırmasının sebebi şu: kelime bazında makul olmayan adaylar artık “ikinci aday” sayılmıyor, bu yüzden gereksiz “emin olamadık” sonuçları azalıyor.

### Simülasyon: pilotun diğer havuzları (her biri kendi sorusuna yazıldı)

| Soru | Üretim: kabul edilen | A: kabul edilen | ABC: kabul edilen |
| --- | --- | --- | --- |
| spor-futbolcu | 1 | 0 | 0 |
| yer-antik | 11 | 11 | 11 |
| tarih-osmanli-kisi | 7 | 6 | 6 |

A’nın engellediği: Metin Aktaş → Metin Oktay, Koca Mustafa Paşa → Merzifonlu Kara Mustafa Paşa.

Havuzlarda hâlâ kabul edilenlerin çoğu aynı adı taşıyan kayıtlar: Patara, Side, Efes, Truva gibi yerler için Wikidata’da birden fazla kayıt var. Bunlar yanlış kabul değil. Gerçek bir sorun olarak iki tür kalıyor:

- **Uzun tek kelimede 1–2 harf farkı olan farklı bir varlık:** Telmessos → Termessos, Mihrişah Sultan → Mihrimah Sultan. Kelime bazlı bütçe bunu ayırt edemez.
- **Çözüm D (alan adları listesi):** pilotun bulduğu bütün adları soru bazında “bilinen” saymak bunları da engeller ama çok pahalı. **Önerilmez.**

| Soru | Yazım hatası girdisi | A+B doğru | A+B+D doğru | D’nin kaybettiği | D’nin ek olarak engellediği yanlış kabul |
| --- | --- | --- | --- | --- | --- |
| spor-futbolcu | 2537 | 2330 | 2315 | 15 (0,6%) | 0 |
| yer-antik | 1014 | 667 | 482 | 185 (27,7%) | 2 |
| tarih-osmanli-kisi | 1964 | 1793 | 1720 | 73 (4,1%) | 2 |

(D satırında “Nötr” sütunu yüksek: listedeki her ad tam yazıldığında nötr mesaj alıyor. Bu beklenen davranış.)
- **Daha güvenli yol:** bu simülasyonun bulduğu birkaç adı (Telmessos, Mihrişah Sultan gibi) soru bazında “ayrı varlık” olarak eklemek ya da cevap olarak kabul etmek. Bu bir veri kararı; liste `pilot/out/matcher-sim.json` içinde (`pools`).

## 2. Yanlış “bu sorunun cevabı değil” mesajları

### Neden oluyor

Eşleştirici iki kaynağı tek bir “bilinen varlık” listesinde birleştiriyor:

- gazetteer: 543 kayıt, 543 tanesinin açıklaması var; hepsi il, ilçe, ülke ya da bölge;
- **bütün soruların bütün cevapları.**

Girdi bu listede tam olarak varsa oyun “X bu sorunun cevabı değil” diyor. Ama bir adın başka bir sorunun cevabı olması, bu soru için yanlış olduğunu kanıtlamaz. Şenol Güneş `spor-hoca` sorusunun cevabı ve aynı zamanda 31 maçlık bir milli oyuncu.

### Önerilen çözüm B: kaynağa göre ayrım

- **Gazetteer (yer):** bugünkü kesin mesaj kalır: “Selçuk — İzmir’in bir ilçesi. Bu sorunun cevabı değil.” Bir yer, kişi soran bir sorunun cevabı olamaz.
- **Başka bir sorunun cevabı:** açık (derlenmiş) listelerde yeni durum `known-elsewhere`; oyuncuya sıradan “Listemizde yok.” gösterilir. Kapalı listelerde bugünkü “X bu sorunun cevabı değil.” korunur (onaylanan biçim). Girdi her iki durumda da bulanık eşleşmeye girmez, yani bu koruma kaybolmaz.
- **Puan ve deneme sayısı değişmez:** bugün `known-wrong` ile `miss` aynı işlem görüyor (ikisi de deneme sayılır). Yeni durum da öyle işlenmeli. Ek not: `eventLog.misses()` yalnızca `miss` sayıyor, oraya da eklenmeli.
- **Üretimde dokunulacak yerler (yapılmadı):**
  - `src/core/match.js`: bilinen kaydın kaynağını tutmak;
  - `src/ui/format.js`: mesaj;
  - `src/data/eventLog.js`: istatistik.

Bankada bu değişiklikten etkilenebilecek girdi sayısı (bir sorunun cevabı olup başka bir soruda yazılan, gazetteer’da olmayan farklı adlar): **323.002** soru–ad çifti. Bunların hepsinde yalnızca mesaj değişir.

**Veri tarafı ayrıca gerekli:** B mesajı düzeltir ama bu 16 kişiyi kabul ettirmez. Kabul için cevap olarak eklenmeleri gerekir (aday incelemesi). Eklenen kişi için tam eşleşme “bilinen varlık” kontrolünden önce geldiği için sorun kendiliğinden kalkar.

## 3. “Mehmet Topuz” / “Mehmet Topal”

### Neden oluyor

“mehmettopuz” → en yakın cevap Mehmet Topal (2 harf). Ama sonucu “emin olamadık”a çeviren Topal değil: yakınlık koruması bilinen bir varlığı “Mehmet Topal” (2), “Mehmet Okur” (3), “Mehmet Öz” (3) 2+2’den az uzaklıkta buluyor. **Mehmet Okur** başka bir sorunun (basketbol) cevabı. Sonuç: geçerli bir milli oyuncu ne kabul ne net red alıyor.

### Önerilen çözüm

1. **Veri:** Mehmet Topuz’u cevap olarak eklemek. Tam eşleşme her şeyden önce gelir.
2. **A** tek başına: Topuz/Topal soyadı farkı 2 > 1 olduğu için Topal aday sayılmıyor; girdi dürüst bir “listemizde yok” alıyor.
   **Dikkat:** veri düzeltmesi C olmadan yapılırsa üretim eşleştiricisinde Mehmet Topal’ın yazım hataları da kırılır. Tabloda “P + Topuz” sütununda “Mehmed Topal” ve “Mehmet Topall” artık “emin olamadık” alıyor. Bu yüzden Topuz’u eklemek C ile birlikte düşünülmeli.
3. **İkisi de cevapken:** bugünkü kural, aralarında 2 harf olan iki cevabın **hiç** yazım hatası toleransı almamasını söylüyor. Bu yüzden “Mehmet Topall” bile “emin olamadık” alıyor.
   - **C:** en iyi aday en fazla 1 harf uzaktaysa ve ikinci aday en az 2 harf daha uzaksa toleransa izin verir.
   - Aynı durum Hamit/Halil Altıntop için de geçerli.

| Yazılan | P (bugün) | ABC (bugün) | P + Topuz | ABC + Topuz |
| --- | --- | --- | --- | --- |
| Metin Aktaş | kabul → Metin Oktay (tolerans) | listemizde yok | kabul → Metin Oktay (tolerans) | listemizde yok |
| Metin Oktai | kabul → Metin Oktay (tolerans) | kabul → Metin Oktay (tolerans) | kabul → Metin Oktay (tolerans) | kabul → Metin Oktay (tolerans) |
| Metin Oktayy | kabul → Metin Oktay (tolerans) | kabul → Metin Oktay (tolerans) | kabul → Metin Oktay (tolerans) | kabul → Metin Oktay (tolerans) |
| Metin Okty | kabul → Metin Oktay (tolerans) | kabul → Metin Oktay (tolerans) | kabul → Metin Oktay (tolerans) | kabul → Metin Oktay (tolerans) |
| Mehmet Topuz | emin olamadık | listemizde yok | kabul → Mehmet Topuz | kabul → Mehmet Topuz |
| Mehmet Topal | kabul → Mehmet Topal | kabul → Mehmet Topal | kabul → Mehmet Topal | kabul → Mehmet Topal |
| Mehmet Topaz | kabul → Mehmet Topal (tolerans) | kabul → Mehmet Topal (tolerans) | emin olamadık | emin olamadık (runner-up) |
| Mehmet Topall | kabul → Mehmet Topal (tolerans) | kabul → Mehmet Topal (tolerans) | emin olamadık | kabul → Mehmet Topal (tolerans) |
| Mehmet Topuzz | listemizde yok | listemizde yok | emin olamadık | kabul → Mehmet Topuz (tolerans) |
| Mehmed Topal | kabul → Mehmet Topal (tolerans) | kabul → Mehmet Topal (tolerans) | emin olamadık | kabul → Mehmet Topal (tolerans) |
| Mehmed Topuz | listemizde yok | listemizde yok | emin olamadık | kabul → Mehmet Topuz (tolerans) |
| Şenol Güneş | “cevabı değil” | nötr: listemizde yok | “cevabı değil” | nötr: listemizde yok |
| Aykut Kocaman | “cevabı değil” | nötr: listemizde yok | “cevabı değil” | nötr: listemizde yok |
| Selçuk | “cevabı değil” | “cevabı değil” | “cevabı değil” | “cevabı değil” |
| Ankara | “cevabı değil” | “cevabı değil” | “cevabı değil” | “cevabı değil” |
| Hamit Altıntopp | emin olamadık | kabul → Hamit Altıntop (tolerans) | emin olamadık | kabul → Hamit Altıntop (tolerans) |
| Halil Altintob | emin olamadık | kabul → Halil Altıntop (tolerans) | emin olamadık | kabul → Halil Altıntop (tolerans) |
| Ergün Pembe | kabul → Ergün Penbe (tolerans) | kabul → Ergün Penbe (tolerans) | kabul → Ergün Penbe (tolerans) | kabul → Ergün Penbe (tolerans) |
| Cemil Turhan | kabul → Cemil Turan (tolerans) | kabul → Cemil Turan (tolerans) | kabul → Cemil Turan (tolerans) | kabul → Cemil Turan (tolerans) |
| Emre Belezoğlu | kabul → Emre Belözoğlu (tolerans) | kabul → Emre Belözoğlu (tolerans) | kabul → Emre Belözoğlu (tolerans) | kabul → Emre Belözoğlu (tolerans) |

## 4. Takma ad önerileri: üç grup

Her takma ad şu yollarla denendi:

- bugünkü bankada;
- tek başına eklenmiş hâliyle üretim eşleştiricisinde;
- “Paylaşan” sütunu: aynı kelimeyi ad ya da soyad olarak taşıyan diğer milli oyuncular (56 cevap + 712 bekleyen aday).

Lakaplarda “paylaşan” ölçülemez: bir lakabın başka birine denip denmediğini bu veri göstermez.

### Eklenebilir (16)

| Takma ad | Cevap | Tür | Kanıt | Belirsizlik | Paylaşan | Bugün | Eklenirse |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Ümit Aydın Davala | Ümit Davala | tam ad | Wikidata’daki Türkçe ad | Yok: tam ad, tek kişi | 0 | listemizde yok | kabul → Ümit Davala |
| Hasan Gökhan Şaş | Hasan Şaş | tam ad | Wikidata’daki Türkçe ad | Yok | 0 | listemizde yok | kabul → Hasan Şaş |
| Ahmet Oğuz Çetin | Oğuz Çetin | tam ad | Wikidata’daki Türkçe ad | Yok | 0 | listemizde yok | kabul → Oğuz Çetin |
| Ferdi Erenay Kadıoğlu | Ferdi Kadıoğlu | tam ad | Wikidata’daki Türkçe ad | Yok | 0 | listemizde yok | kabul → Ferdi Kadıoğlu |
| Muhammed Kerem Aktürkoğlu | Kerem Aktürkoğlu | tam ad | Wikidata’daki Türkçe ad | Yok | 0 | listemizde yok | kabul → Kerem Aktürkoğlu |
| Mehmed Zeki Sporel | Zeki Rıza Sporel | tam ad | Wikidata’daki Türkçe ad | Yok; eski yazım, az kullanılır | 0 | listemizde yok | kabul → Zeki Rıza Sporel |
| Küçükandonyadis | Lefter Küçükandonyadis | soyad | Cevabın soyadı; bilinen milli oyuncular arasında tekil | Yok; yazması zor | 0 | listemizde yok | kabul → Lefter Küçükandonyadis |
| Rüştü | Rüştü Reçber | tek ad | Cevabın adı; bilinen 768 milli oyuncu arasında tekil | Düşük: başka ünlü Rüştü yok gibi | 0 | listemizde yok | kabul → Rüştü Reçber |
| Tugay | Tugay Kerimoğlu | tek ad | Cevabın adı; tekil | Düşük | 0 | listemizde yok | kabul → Tugay Kerimoğlu |
| Alpay | Alpay Özalan | tek ad | Cevabın adı; tekil | Düşük | 0 | listemizde yok | kabul → Alpay Özalan |
| Tanju | Tanju Çolak | tek ad | Cevabın adı; tekil | Düşük | 0 | listemizde yok | kabul → Tanju Çolak |
| Feyyaz | Feyyaz Uçar | tek ad | Cevabın adı; tekil | Düşük | 0 | listemizde yok | kabul → Feyyaz Uçar |
| Sergen | Sergen Yalçın | tek ad | Cevabın adı; tekil | Düşük | 0 | listemizde yok | kabul → Sergen Yalçın |
| Gökdeniz | Gökdeniz Karadeniz | tek ad | Cevabın adı; tekil | Düşük | 0 | listemizde yok | kabul → Gökdeniz Karadeniz |
| Merih | Merih Demiral | tek ad | Cevabın adı; tekil | Düşük: yaygın bir ad değil | 0 | listemizde yok | kabul → Merih Demiral |
| Çalhanoğlu | Hakan Çalhanoğlu | soyad | Cevabın soyadı; tekil | Düşük | 0 | listemizde yok | kabul → Hakan Çalhanoğlu |

### Önce doğrulanmalı (10)

| Takma ad | Cevap | Tür | Kanıt | Belirsizlik | Paylaşan | Bugün | Eklenirse |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Zeki Rıza | Zeki Rıza Sporel | kısa ad | Yaygın kısa kullanım (Wikidata’da yok) | Düşük; kaynakla doğrulayın | 0 | listemizde yok | kabul → Zeki Rıza Sporel |
| Sinyor Bartu | Can Bartu | lakap | Wikidata takma adı | Düşük; ne kadar bilindiği belirsiz | 0 | listemizde yok | kabul → Can Bartu |
| Taçsız Kral | Metin Oktay | lakap | Editör bilgisi (Wikidata’da yok) | Düşük; kaynakla doğrulayın | 0 | listemizde yok | kabul → Metin Oktay |
| Ordinaryüs | Lefter Küçükandonyadis | lakap | Editör bilgisi (Wikidata’da yok) | Düşük; kaynakla doğrulayın | 0 | listemizde yok | kabul → Lefter Küçükandonyadis |
| Berlin Panteri | Turgay Şeren | lakap | Editör bilgisi (Wikidata’da yok) | Düşük; kaynakla doğrulayın | 0 | listemizde yok | kabul → Turgay Şeren |
| Bursa Boğası | Hakan Şükür | lakap | Editör bilgisi (Wikidata’da yok) | Orta: emin değilim; kaynakla doğrulayın | 0 | listemizde yok | kabul → Hakan Şükür |
| Sarı Fırtına | Metin Tekin | lakap | Wikidata takma adı | Orta: başka oyunculara ya da kulüplere de denmiş olabilir | 0 | listemizde yok | kabul → Metin Tekin |
| İmparator | Fatih Terim | lakap | Wikidata takma adı | Teknik direktörlük döneminden; “futbolcu” sorusu için kapsam kararı | 0 | listemizde yok | kabul → Fatih Terim |
| Ozzy | Oğuzhan Özyakup | lakap | Wikidata takma adı | Yabancı kullanım; Türkçede az bilinir | 0 | listemizde yok | kabul → Oğuzhan Özyakup |
| Şeytan | Rıdvan Dilmen | lakap | Wikidata takma adı | Genel kelime; oyuncu başka birini kastedebilir | 0 | listemizde yok | kabul → Rıdvan Dilmen |

### Eklenmemeli (16)

| Takma ad | Cevap | Tür | Kanıt | Belirsizlik | Paylaşan | Bugün | Eklenirse |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Kral | Hakan Şükür | lakap | Editör bilgisi | Genel kelime; birden fazla futbolcuya deniyor | 0 | listemizde yok | kabul → Hakan Şükür |
| Samantha | Fatih Terim | lakap | Wikidata takma adı | Alaycı/aşağılayıcı; oyunda yer almamalı | 0 | listemizde yok | kabul → Fatih Terim |
| Arda | Arda Turan | tek ad | Cevabın adı | Bankada iki Arda: Turan, Güler | 1: Arda Güler | listemizde yok | kabul → Arda Turan |
| Hakan | Hakan Şükür | tek ad | Cevabın adı | Bankada iki Hakan; havuzda 8 kişi daha | 8: Hakan Tecimer, Hakan Arıkan, Hakan Bayraktar… | listemizde yok | kabul → Hakan Şükür |
| Metin | Metin Oktay | tek ad | Cevabın adı | Bankada iki Metin: Oktay, Tekin | 5: Metin Aktaş, Metin Yıldız, Tümer Metin… | listemizde yok | kabul → Metin Oktay |
| Altıntop | Hamit Altıntop | soyad | Cevabın soyadı | Hamit ve Halil Altıntop | 1: Halil Altıntop | listemizde yok | kabul → Hamit Altıntop |
| Emre | Emre Belözoğlu | tek ad | Cevabın adı | Havuzda 8 Emre daha | 8: Emre Aşık, Emre Toraman, Emre Çolak… | listemizde yok | kabul → Emre Belözoğlu |
| Volkan | Volkan Demirel | tek ad | Cevabın adı | Havuzda 7 Volkan daha | 7: Volkan Babacan, Volkan Yaman, Volkan Ünlü… | listemizde yok | kabul → Volkan Demirel |
| Demirel | Volkan Demirel | soyad | Cevabın soyadı; futbolcular arasında tekil | Süleyman Demirel gibi başka ünlüler | 0 | listemizde yok | kabul → Volkan Demirel |
| Nihat | Nihat Kahveci | tek ad | Cevabın adı | Havuzda 3 Nihat daha | 3: Nihat Bekdik, Nihat Akbay, Nihat Yayöz | listemizde yok | kabul → Nihat Kahveci |
| Tuncay | Tuncay Şanlı | tek ad | Cevabın adı | Havuzda 5 Tuncay daha | 5: Fevzi Tuncay, Tuncay Soyak, Tuncay Temeller… | listemizde yok | kabul → Tuncay Şanlı |
| Bülent | Bülent Korkmaz | tek ad | Cevabın adı | Havuzda 8 Bülent daha | 8: Bülent Uygun, Bülent Eken, Bülent Esel… | listemizde yok | kabul → Bülent Korkmaz |
| Kenan | Kenan Yıldız | tek ad | Cevabın adı | Havuzda Kenan Karaman ve Kenan Yelek | 2: Kenan Yelek, Kenan Karaman | listemizde yok | kabul → Kenan Yıldız |
| Terim | Fatih Terim | soyad | Cevabın soyadı; futbolcular arasında tekil | Sıradan bir kelime | 0 | listemizde yok | kabul → Fatih Terim |
| Selçuk | Selçuk İnan | tek ad | Cevabın adı | Oyunda İzmir’in ilçesi olarak biliniyor | 2: Selçuk Yula, Selçuk Şahin | “cevabı değil” | kabul → Selçuk İnan |
| Burak | Burak Yılmaz | tek ad | Cevabın adı; futbolcular arasında tekil | Çok yaygın bir ad; başka ünlü Buraklar | 0 | listemizde yok | kabul → Burak Yılmaz |

“Eklenmemeli” grubunun bir kısmı teknik olarak çalışır (“Eklenirse” sütunu kabul gösterir). Onları dışarıda tutan, simülasyonun ölçemediği belirsizlik: aynı adı taşıyan başka oyuncular, genel kelimeler ya da uygunsuz lakaplar.

## 5. Önerilerin birlikte simülasyonu

Senaryo: bugünkü banka, artı “eklenebilir” gruptaki 16 takma ad, artı Mehmet Topuz yeni cevap olarak. Hepsi bellekte.

| Kontrol | Üretim eşleştirici | Önerilen eşleştirici (ABC) |
| --- | --- | --- |
| 57 cevap + bütün takma adları kendi cevabına | 74/74 | 74/74 |
| Tek harf hataları: doğru | 1886/2048 | 2033/2048 |
| Tek harf hataları: yanlış cevaba | 0 | 0 |
| Tek harf hataları: emin olamadık | 162 | 15 |
| İki harf hataları: doğru | 403/531 | 403/531 |
| İki harf hataları: yanlış cevaba | 0 | 0 |
| Diğer 711 futbolcu: yanlış kabul | Metin Aktaş → Metin Oktay | 0 |
| Diğer 711 futbolcu: “cevabı değil” | 16 | 0 |

## 6. Regresyon testleri

`pilot/tests/matcher-proposal.test.mjs`: gerçek banka (salt okuma) ve prototip üzerinde çalışır. Hiçbir üretim dosyasına yazmaz.

- Prototipin bütün seçenekler kapalıyken bütün bankada üretimle birebir aynı olması.
- Metin Aktaş:
  - üretimde Metin Oktay sayılıyor (hata belgelenir);
  - A ile reddediliyor;
  - meşru yazımlar (Metin Oktai, Ergün Pembe, Cemil Turhan, Emre Belezoğlu) kabul ediliyor.
- Kelime bütçesi birim testleri (`tokenPlausible`, `wordBudget`).
- 16 milli oyuncu:
  - üretimde “cevabı değil”;
  - B ile nötr;
  - bulanık eşleşmeye girmiyor;
  - cevap olarak eklenince kabul ediliyor.
  - Gazetteer yerleri (Selçuk, Ankara) kesin mesajı koruyor.
- Mehmet Topuz:
  - üretimde takılıyor, A ile “listemizde yok”;
  - eklenince iki ad da tam kabul;
  - C ile “Topall” → Topal, “Topuzz” → Topuz, “Topaz” emin olamadık.
- Futbolcu simülasyonu, ABC ile:
  - 712 futbolcudan hiçbiri yanlış kabul edilmiyor;
  - tek ve iki harf hatalarında yanlış cevap 0;
  - üretimin kabul ettiği hiçbir hata kaybedilmiyor.
- Takma adlar:
  - “eklenebilir” grup birlikte eklenince her biri doğru cevaba gidiyor;
  - çift yazım yok;
  - 711 futbolcunun sonucu değişmiyor;
  - “eklenmemeli” gruptaki belirsiz tek adlar gerçekten başka oyuncularla paylaşılıyor.

**Son çalıştırma** (`pilot/out/matcher-tests.tap`, 2026-12-18T19:52:47.176Z): 14 geçti, 0 başarısız.

| # | Test | Sonuç |
| --- | --- | --- |
| 1 | prototype with every option off behaves exactly like production (whole bank sample) | geçti |
| 2 | word budget: per-word limits | geçti |
| 3 | Metin Aktaş: production accepts it as Metin Oktay (documented bug) | geçti |
| 4 | Metin Aktaş: the word budget (A) rejects it; legitimate variants are still accepted | geçti |
| 5 | 16 national-team players: production says "not an answer to this question" | geçti |
| 6 | 16 national-team players: B gives a neutral status that names the other question | geçti |
| 7 | B keeps the definite message for gazetteer places and still blocks fuzzy matching | geçti |
| 8 | adding one of them as an answer makes it accepted (exact match comes first) | geçti |
| 9 | Mehmet Topuz: production returns "ambiguous" because of Mehmet Okur (another question) | geçti |
| 10 | Mehmet Topuz added: both names exact; C restores typo tolerance for both; a typo between them stays ambiguous | geçti |
| 11 | simulation: the other footballers — production 1 false accept, ABC none | geçti |
| 12 | simulation: typos of the 56 answers — ABC never picks a wrong answer and loses nothing production accepts | geçti |
| 13 | safe aliases added together: each reaches its answer, no shared spelling, outsiders unchanged | geçti |
| 14 | rejected single names really are shared with other internationals | geçti |

Çalıştırma: `node --test --test-reporter=tap pilot/tests/matcher-proposal.test.mjs > pilot/out/matcher-tests.tap`, sonra `node pilot/tools/matcher-lab.mjs`.

---
Ağ isteği yok; üretim dosyası değişmedi. Süre: 78.691 sn.
