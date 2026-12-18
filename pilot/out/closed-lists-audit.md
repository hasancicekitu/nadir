# Kapalı listelerin tamlık denetimi

Üretildi: 2026-12-18T20:35:39.667Z. **Salt okuma:** bankaya cevap eklenmedi, üretim dosyası değişmedi. Kaynak: Wikidata Query Service (önbellekli); sayfa görüntüleme kullanılmadı.

Yöntem:

- Her kapalı soru `pilot/specs/closed-lists.mjs` içinde tek bir bildirimsel kayıtla tanımlı. Soruya özel kod yok.
- Kaynağın her üyesi, oyunun kendi eşleştiricisiyle soruya yazılarak bankadaki cevaba bağlandı. Türkçe etiket, takma adlar, trwiki başlığı ve İngilizce etiket denendi. Sorunun ekleri, sıra sayıları ve yok sayılan kelimeleri de geçerli.
- **Kaynakta var, bankada yok:** eksik cevap adayı *ya da* kaynağın gürültüsü (yanlış sınıflanmış öğe, kural dışı kayıt). Otomatik eklenmez.
- **Bankada var, kaynakta yok:** kaynağın eksiği, ad farkı ya da bankada fazladan bir cevap.
- “Otomasyon” sütunu, kaynağın bu listeyi elle araştırma olmadan ne ölçüde sürdürebileceğini söyler.

## Özet

| Soru | Belirtilen | Banka | Kaynak | Eşleşen | Kaynakta var / bankada yok | Bankada var / kaynakta yok | Durum | Otomasyon |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `il-herhangi` | 81 | 81 | 81 | 81 | 0 | 0 | Kaynakla birebir aynı | Tam |
| `il-k` | — | 13 | 13 | 13 | 0 | 0 | Kaynakla birebir aynı | Tam |
| `il-b` | — | 10 | 10 | 10 | 0 | 0 | Kaynakla birebir aynı | Tam |
| `il-plaka` | 20 | 20 | 20 | 20 | 0 | 0 | Kaynakla birebir aynı | Tam |
| `il-karadeniz` | — | 18 | 2 | 2 | 0 | 16 | Kaynak eksik (banka daha tam) | Yok |
| `il-ege` | — | 8 | 2 | 2 | 0 | 6 | Kaynak eksik (banka daha tam) | Yok |
| `il-dogu` | — | 14 | 2 | 2 | 0 | 12 | Kaynak eksik (banka daha tam) | Yok |
| `il-icanadolu` | — | 13 | 4 | 4 | 0 | 9 | Kaynak eksik (banka daha tam) | Yok |
| `il-sinir` | — | 15 | 15 | 15 | 0 | 0 | Kaynakla birebir aynı | Kısmi |
| `il-buyuksehir` | 30 | 30 | 56 | 30 | 0 | 0 | Kaynakla birebir aynı | Tam |
| `il-kiyi` | — | 10 | 10 | 10 | 0 | 0 | Kaynakla birebir aynı | Kısmi |
| `ilce-istanbul` | 39 | 39 | 38 | 35 | 2 | 4 | Fark var: incelenmeli | Tam |
| `ilce-ankara` | 25 | 25 | 26 | 25 | 0 | 0 | Kaynakla birebir aynı | Tam |
| `ilce-izmir` | 30 | 30 | 33 | 30 | 0 | 0 | Kaynakla birebir aynı | Tam |
| `ilce-antalya` | 19 | 19 | 22 | 16 | 5 | 3 | Fark var: incelenmeli | Tam |
| `ilce-mugla` | 13 | 13 | 18 | 12 | 2 | 1 | Fark var: incelenmeli | Tam |
| `ilce-bursa` | 17 | 17 | 18 | 17 | 0 | 0 | Kaynakla birebir aynı | Tam |
| `yer-unesco` | 21 | 21 | 22 | 16 | 6 | 5 | Fark var: incelenmeli | Kısmi |
| `tarih-padisah` | 36 | 36 | 45 | 36 | 9 | 0 | Banka tam; kaynakta fazlalık | Tam |
| `tarih-cumhurbaskani` | — | 12 | 15 | 12 | 3 | 0 | Fark var: incelenmeli | Tam |
| `tarih-basbakan` | — | 27 | 28 | 27 | 1 | 0 | Fark var: incelenmeli | Tam |
| `tarih-selcuklu` | — | 14 | 44 | 11 | 26 | 3 | Fark var: incelenmeli | Kısmi |
| `edb-sabahattinali` | — | 11 | 22 | 10 | 8 | 1 | Fark var: incelenmeli | Kısmi |
| `edb-pamuk` | — | 11 | 40 | 11 | 24 | 0 | Fark var: incelenmeli | Tam |
| `muz-eurovision` | — | 35 | 36 | 28 | 7 | 7 | Fark var: incelenmeli | Kısmi |
| `spor-nba` | — | 13 | 16 | 12 | 4 | 1 | Fark var: incelenmeli | Tam |
| `spor-dal` | — | 9 | — | — | — | — | Yapılandırılmış kaynak yok | Yok |
| `mutfak-bakliyat` | — | 13 | — | — | — | — | Yapılandırılmış kaynak yok | Yok |
| `gun-bayram` | — | 10 | — | — | — | — | Yapılandırılmış kaynak yok | Yok |

## Hangi listeler otomatik sürdürülebilir?

- **Tam (Wikidata listeyi tanımlıyor):** `il-herhangi`, `il-k`, `il-b`, `il-plaka`, `il-buyuksehir`, `ilce-istanbul`, `ilce-ankara`, `ilce-izmir`, `ilce-antalya`, `ilce-mugla`, `ilce-bursa`, `tarih-padisah`, `tarih-cumhurbaskani`, `tarih-basbakan`, `edb-pamuk`, `spor-nba`
- **Kısmi (Wikidata + editoryal kural ya da ikinci kaynak):** `il-sinir`, `il-kiyi`, `yer-unesco`, `tarih-selcuklu`, `edb-sabahattinali`, `muz-eurovision`
- **Yapılandırılmış kaynak yok (resmî liste / editör listesi / spor veritabanı):** `il-karadeniz`, `il-ege`, `il-dogu`, `il-icanadolu`, `spor-dal`, `mutfak-bakliyat`, `gun-bayram`

## Soru soru ayrıntı

### `il-herhangi` — Türkiye’nin 81 ilinden birini söyle.

- Otomasyon: **Tam**. Wikidata il sınıfı (Q48336). İl sayısı yasayla değişir; kaynak bunu doğrudan izler.
- Banka 81 (soruda belirtilen 81), kaynak 81, eşleşen 81. **Kaynakla birebir aynı.**

### `il-k` — Adı K harfiyle başlayan bir il söyle.

- Otomasyon: **Tam**. İl listesinden türetilir (adı K ile başlayanlar); ayrı kaynak gerekmez.
- Banka 13, kaynak 13, eşleşen 13. **Kaynakla birebir aynı.**

### `il-b` — Adı B harfiyle başlayan bir il söyle.

- Otomasyon: **Tam**. İl listesinden türetilir (adı B ile başlayanlar).
- Banka 10, kaynak 10, eşleşen 10. **Kaynakla birebir aynı.**

### `il-plaka` — Plaka kodu 01 ile 20 arasında olan bir il söyle.

Soru bilgisi: 01 Adana’dan 20 Denizli’ye.

- Otomasyon: **Tam**. Plaka kodu (P395) 01–20.
- Banka 20 (soruda belirtilen 20), kaynak 20, eşleşen 20. **Kaynakla birebir aynı.**

### `il-karadeniz` — Karadeniz Bölgesi’nde yer alan bir il söyle.

- Otomasyon: **Yok**. Wikidata il → coğrafi bölge ilişkisini neredeyse hiç tutmuyor (sorgu bunu gösteriyor). Bölgeler 1941’den beri sabit; birkaç il iki bölgeye yayılır, hangi bölgeye sayılacağı editoryal kural (genelde il merkezi). Kaynak: tek seferlik editör listesi + trwiki bölge maddeleri; düzenli bakım gerekmez.
- Banka 18, kaynak 2, eşleşen 2. **Kaynak eksik (banka daha tam).**
- Bankada var, kaynakta bulunamadı (16): Trabzon; Rize; Samsun; Ordu; Giresun; Artvin; Zonguldak; Sinop; Kastamonu; Bolu; Düzce; Amasya; Karabük; Bartın; Gümüşhane; Bayburt

### `il-ege` — Ege Bölgesi’nde yer alan bir il söyle.

- Otomasyon: **Yok**. Aynı durum: Wikidata’da ilişki yok; sabit editör listesi.
- Banka 8, kaynak 2, eşleşen 2. **Kaynak eksik (banka daha tam).**
- Bankada var, kaynakta bulunamadı (6): Muğla; Denizli; Manisa; Afyonkarahisar; Kütahya; Uşak

### `il-dogu` — Doğu Anadolu Bölgesi’nde yer alan bir il söyle.

- Otomasyon: **Yok**. Aynı durum: Wikidata’da ilişki yok; sabit editör listesi.
- Banka 14, kaynak 2, eşleşen 2. **Kaynak eksik (banka daha tam).**
- Bankada var, kaynakta bulunamadı (12): Erzurum; Van; Kars; Malatya; Ağrı; Elazığ; Bitlis; Muş; Bingöl; Hakkari; Ardahan; Iğdır

### `il-icanadolu` — İç Anadolu Bölgesi’nde yer alan bir il söyle.

- Otomasyon: **Yok**. Aynı durum: Wikidata’da ilişki yok; sabit editör listesi.
- Banka 13, kaynak 4, eşleşen 4. **Kaynak eksik (banka daha tam).**
- Bankada var, kaynakta bulunamadı (9): Konya; Eskişehir; Nevşehir; Yozgat; Aksaray; Niğde; Kırıkkale; Karaman; Çankırı

### `il-sinir` — Başka bir ülkeyle kara sınırı olan bir il söyle.

- Otomasyon: **Kısmi**. “Komşu” (P47) ilişkisi Wikidata’da eksik ya da fazla girilebiliyor; resmî sınır listesiyle doğrulanmalı.
- Banka 15, kaynak 15, eşleşen 15. **Kaynakla birebir aynı.**

### `il-buyuksehir` — Büyükşehir belediyesi olan 30 ilden birini söyle.

- Otomasyon: **Tam**. Büyükşehir belediyesi sınıfı (Q2716259); ad “… Büyükşehir Belediyesi” ekinden ayıklanır.
- Banka 30 (soruda belirtilen 30), kaynak 56, eşleşen 30. **Kaynakla birebir aynı.**
- Bir cevaba birden çok kaynak üyesi bağlandı: Ankara ← Ankara, Ankara Büyükşehir Belediyesi; İstanbul ← İstanbul, İstanbul Büyükşehir Belediyesi; Antalya ← Antalya, Antalya Büyükşehir Belediyesi; Muğla ← Muğla, Muğla Büyükşehir Belediyesi; Kocaeli ← Kocaeli Büyükşehir Belediyesi, Kocaeli; İzmir ← İzmir Büyükşehir Belediyesi, İzmir; Adana ← Adana Büyükşehir Belediyesi, Adana; Aydın ← Aydın Büyükşehir Belediyesi, Aydın; Balıkesir ← Balıkesir Büyükşehir Belediyesi, Balıkesir; Denizli ← Denizli Büyükşehir Belediyesi, Denizli; Diyarbakır ← Diyarbakır Büyükşehir Belediyesi, Diyarbakır; Erzurum ← Erzurum Büyükşehir Belediyesi, Erzurum; Gaziantep ← Gaziantep Büyükşehir Belediyesi, Gaziantep; Kahramanmaraş ← Kahramanmaraş Büyükşehir Belediyesi, Kahramanmaraş; Kayseri ← Kayseri Büyükşehir Belediyesi, Kayseri; Malatya ← Malatya Büyükşehir Belediyesi, Malatya; Mardin ← Mardin Büyükşehir Belediyesi, Mardin; Mersin ← T.C. Mersin Büyükşehir Belediyesi, Mersin; Ordu ← Ordu Büyükşehir Belediyesi, Ordu; Samsun ← Samsun Büyükşehir Belediyesi, Samsun; Trabzon ← Trabzon Büyükşehir Belediyesi, Trabzon; Van ← Van Büyükşehir Belediyesi, Van; Şanlıurfa ← Şanlıurfa Büyükşehir Belediyesi, Şanlıurfa; Eskişehir ← Eskişehir Büyükşehir Belediyesi, Eskişehir; Konya ← Konya Büyükşehir Belediyesi, Konya; Bursa ← Bursa Büyükşehir Belediyesi, Bursa

### `il-kiyi` — Ege Denizi’ne ya da Akdeniz’e kıyısı olan bir il söyle.

- Otomasyon: **Kısmi**. Kıyı (P206) illerde tutarsız girilir; kıyı şeridi verisi (ör. OpenStreetMap) ya da editör listesiyle doğrulanmalı.
- Banka 10, kaynak 10, eşleşen 10. **Kaynakla birebir aynı.**

### `ilce-istanbul` — İstanbul’un 39 ilçesinden birini söyle.

- Otomasyon: **Tam**. İlçe sınıfı (Q1147395), il = İstanbul (plaka 34).
- Banka 39 (soruda belirtilen 39), kaynak 38, eşleşen 35. **Fark var: incelenmeli.**
- Kaynakta var, bankada yok (2): Q49103426 [Q49103426]; Q49110456 [Q49110456]
- Bankada var, kaynakta bulunamadı (4): Eyüpsultan; Şile; Gaziosmanpaşa; Çekmeköy
- Bir cevaba birden çok kaynak üyesi bağlandı: Zeytinburnu ← Zeytinburnu, Zeytinburnu (ilçe)

### `ilce-ankara` — Ankara’nın 25 ilçesinden birini söyle.

- Otomasyon: **Tam**. İl = Ankara (06).
- Banka 25 (soruda belirtilen 25), kaynak 26, eşleşen 25. **Kaynakla birebir aynı.**
- Bir cevaba birden çok kaynak üyesi bağlandı: Nallıhan ← Nallıhan, Nallıhan ilçesi

### `ilce-izmir` — İzmir’in 30 ilçesinden birini söyle.

- Otomasyon: **Tam**. İl = İzmir (35).
- Banka 30 (soruda belirtilen 30), kaynak 33, eşleşen 30. **Kaynakla birebir aynı.**
- Bir cevaba birden çok kaynak üyesi bağlandı: Bergama ← Bergama, Bergama (ilçe); Aliağa ← Aliağa, Aliağa; Kemalpaşa ← Kemalpaşa, Kemalpaşa (ilçe)

### `ilce-antalya` — Antalya’nın 19 ilçesinden birini söyle.

- Otomasyon: **Tam**. İl = Antalya (07).
- Banka 19 (soruda belirtilen 19), kaynak 22, eşleşen 16. **Fark var: incelenmeli.**
- Kaynakta var, bankada yok (5): Merkez (Antalya) [Q13429760]; Q15995623 [Q15995623]; Q15995624 [Q15995624]; Q49103145 [Q49103145]; Q49106734 [Q49106734]
- Bankada var, kaynakta bulunamadı (3): Muratpaşa; Konyaaltı; Döşemealtı
- Bir cevaba birden çok kaynak üyesi bağlandı: İbradı ← İbradı, İbradı ilçesi

### `ilce-mugla` — Muğla’nın 13 ilçesinden birini söyle.

- Otomasyon: **Tam**. İl = Muğla (48).
- Banka 13 (soruda belirtilen 13), kaynak 18, eşleşen 12. **Fark var: incelenmeli.**
- Kaynakta var, bankada yok (2): Muğla (ilçe) [Q3032978]; Q25399086 [Q25399086]
- Bankada var, kaynakta bulunamadı (1): Kavaklıdere
- Bir cevaba birden çok kaynak üyesi bağlandı: Fethiye ← Q207998, Fethiye (ilçe); Dalaman ← Dalaman, Dalaman; Milas ← Milas, Milas (ilçe); Datça ← Datça, Datça (ilçe)

### `ilce-bursa` — Bursa’nın 17 ilçesinden birini söyle.

- Otomasyon: **Tam**. İl = Bursa (16).
- Banka 17 (soruda belirtilen 17), kaynak 18, eşleşen 17. **Kaynakla birebir aynı.**
- Bir cevaba birden çok kaynak üyesi bağlandı: Mudanya ← Mudanya, Mudanya (ilçe)

### `yer-unesco` — Türkiye’de UNESCO Dünya Mirası Listesi’ndeki bir yer söyle.

Soru bilgisi: Listedeki 21 alan (2023 itibarıyla).

- Otomasyon: **Kısmi**. Dünya Mirası (P1435) + UNESCO alan kimliği (P757, bileşen alanlar hariç). Yeni alanlar yılda bir eklenir. Bankadaki “bir alan = bir cevap + bileşen adları yazım” kuralı editoryal.
- Banka 21 (soruda belirtilen 21), kaynak 22, eşleşen 16. **Fark var: incelenmeli.**
- Kaynakta var, bankada yok (6): Göreme Millî Parkı ve Kapadokya (357) [Q64705367]; Anadolu'nun Orta Çağ Dönemi Ahşap Hipostil Camileri (1694) [Q64735123]; Diyarbakır Kalesi ve Hevsel Bahçeleri Kültürel Peyzajı (1488) [Q20963673]; Pergamon and its Multi-Layered Cultural Landscape (1457) [Q64705007]; Safranbolu Şehri (614) [Q64705254]; Sardis ve Bin Tepe Lidya Tümülüsleri (1731) [Q64735723]
- Bankada var, kaynakta bulunamadı (5): Kapadokya; Safranbolu; Bergama; Diyarbakır Kalesi ve Hevsel Bahçeleri; Anadolu’nun Ahşap Hipostil Camileri
- Yalnız yazım toleransıyla bağlananlar (gözle kontrol): Xanthos-Letoon → Ksanthos-Letoon

### `tarih-padisah` — Bir Osmanlı padişahı söyle.

Soru bilgisi: 36 padişah. Aynı adı taşıyanlar için sırasını yaz: II. Mehmed, IV. Murad…

- Otomasyon: **Tam**. Pozisyon: Osmanlı padişahı (Q15315411). Sabit liste; sıra sayılı adlar oyunun kurallarıyla eşleşir.
- Banka 36 (soruda belirtilen 36), kaynak 45, eşleşen 36. **Banka tam; kaynakta fazlalık.**
- Kaynakta var, bankada yok (9): Mehmed Orhan Osmanoğlu [Q922847]; İsa Çelebi [Q1085744]; Musa Çelebi [Q1095287]; Şehzade Mehmed Abdulaziz [Q2561556]; Ahmed Nihad Osmanoğlu [Q2666876]; Ali Vasıb Osmanoğlu [Q2667099]; Osman Fuat Osmanoğlu [Q2667123]; Şehzade Mehmed Ertuğrul [Q4819583]; Cem Sultan [Q441311]

### `tarih-cumhurbaskani` — Türkiye Cumhuriyeti’nin cumhurbaşkanlarından birini söyle.

- Otomasyon: **Tam**. Pozisyon: Türkiye Cumhurbaşkanı (Q1922067). Vekâleten görev yapanların sayılıp sayılmayacağı soru kuralı.
- Banka 12, kaynak 15, eşleşen 12. **Fark var: incelenmeli.**
- Kaynakta var, bankada yok (3): İhsan Sabri Çağlayangil (1980-04-06T00:00:00Z) [Q343514]; Tekin Arıburun (1973-03-28T00:00:00Z) [Q4544707]; İbrahim Şevki Atasagun (1966-02-02T00:00:00Z) [Q12812897]

### `tarih-basbakan` — 1923–2018 arasında görev yapmış bir başbakan söyle.

- Otomasyon: **Tam**. Pozisyon: Türkiye Başbakanı (Q2430415), başlangıç 1923–2018. Sabit liste.
- Banka 27, kaynak 28, eşleşen 27. **Fark var: incelenmeli.**
- Kaynakta var, bankada yok (1): Ali Bozer (1989-10-31T00:00:00Z) [Q459130]

### `tarih-selcuklu` — Bir Selçuklu hükümdarı söyle (Büyük ya da Anadolu Selçuklu).

Soru bilgisi: Aynı adı taşıyanlar (I., II. Kılıç Arslan…) tek cevap sayılır.

- Otomasyon: **Kısmi**. Büyük Selçuklu sultanı (Q28477721) + Anadolu (Rum) Selçuklu sultanı (Q28478595). Soru aynı adlı hükümdarları tek cevap sayıyor (editoryal birleştirme); Tuğrul/Çağrı Bey gibi “bey” unvanlılar pozisyonda olmayabilir.
- Banka 14, kaynak 44, eşleşen 11. **Fark var: incelenmeli.**
- Kaynakta var, bankada yok (26): I. Keyhüsrev [Q61591]; III. Tuğrul [Q280697]; II. Süleyman Şah [Q61595]; I. Keykavus [Q61593]; III. Kılıçarslan [Q61596]; II. Mesud [Q370032]; Kutalmış [Q2720703]; Gürcü Hatun [Q2915023]; Davud (Irak sultanı) [Q3104911]; II. Tuğrul [Q3530371]; Ebu'l-Kasım [Q4055153]; II. Muhammed (Irak Selçuklu meliki) [Q11937804]; Arslanşah b. Tuğrul [Q28478392]; III. Mesud [Q47015928]; V. Kılıç Arslan [Q47016571]; II. Keyhüsrev [Q467001]; IV. Kılıçarslan [Q770205]; II. Keykubad [Q1378313]; III. Keykubad [Q1378353]; Müizzeddin Melikşah [Q1378402]; III. Keyhüsrev [Q1378714]; II. Keykavus [Q1385575]; II. Mahmud [Q1658770]; Kaykubad III [Q11929711]; Malik Xah II ibn Kilidj Arslan II [Q11934731]; Q12899453 [Q12899453]
- Bankada var, kaynakta bulunamadı (3): Çağrı Bey; Gıyaseddin Keyhüsrev; İzzeddin Keykavus
- Bir cevaba birden çok kaynak üyesi bağlandı: Mesud ← I. Mesud, Gıyaseddin Mesud (Irak Selçuklu); Kılıç Arslan ← II. Kılıçarslan, I. Kılıçarslan, Kızılarslan; Melikşah ← Melikşah, III. Melikşah, Melikşah; Tuğrul Bey ← Tuğrul Bey, Tuğrul Şah; Kutalmışoğlu Süleyman ← Kutalmışoğlu Süleyman Şah, Süleyman Şah
- Yalnız yazım toleransıyla bağlananlar (gözle kontrol): Kızılarslan → Kılıç Arslan

### `edb-sabahattinali` — Sabahattin Ali’nin bir eserini söyle.

- Otomasyon: **Kısmi**. Yazar (P50) = Sabahattin Ali. Wikidata’da öykü ve şiir kitapları eksik olabilir; tür (roman/öykü) soru kuralı.
- Banka 11, kaynak 22, eşleşen 10. **Fark var: incelenmeli.**
- Kaynakta var, bankada yok (8): Büyümenin Türkçe Tarihi (edebiyat eseri) [Q6061506]; Eşkıya Dünyaya Hükümdar Olmaz (güfte) [Q61072188]; Birdenbire Sönen Kandilin Hikâyesi (edebiyat eseri) [Q108504184]; Gramofon Avrat (edebiyat eseri) [Q123185897]; Çilli (edebiyat eseri) [Q131419074]; Hanende Melek (edebiyat eseri) [Q131419103]; İki Gözüm Ayşe (sürüm, baskı veya çeviri) [Q136429434]; Marko Paşa Yazıları ve Ötekiler (yazma) [Q136429883]
- Bankada var, kaynakta bulunamadı (1): Kanal
- Bir cevaba birden çok kaynak üyesi bağlandı: Sırça Köşk ← Sırça Köşk, Sırça Köşk; Kürk Mantolu Madonna ← Kürk Mantolu Madonna, Kürk Mantolu Madonna, Kürk Mantolu Madonna; Yeni Dünya ← Yeni Dünya, Yeni Dünya

### `edb-pamuk` — Orhan Pamuk’un bir romanını söyle.

- Otomasyon: **Tam**. Yazar (P50) = Orhan Pamuk. Soru yalnız romanları istiyor; deneme/anı kitapları ayıklanmalı. Yeni roman çıkınca liste büyür.
- Banka 11, kaynak 40, eşleşen 11. **Fark var: incelenmeli.**
- Kaynakta var, bankada yok (24): Ben Bir Ağacım (edebiyat eseri) [Q25474905]; İstanbul: Hatıralar ve Şehir (edebiyat eseri) [Q557511]; Babamın Bavulu (edebiyat eseri) [Q6033265]; Saf ve Düşünceli Romancı (edebiyat eseri) [Q6041772]; Manzaradan Parçalar (edebiyat eseri) [Q6061417]; Öteki Renkler (edebiyat eseri) [Q6096130]; Şeylerin Masumiyeti (edebiyat eseri) [Q25474893]; Q121963586 (sürüm, baskı veya çeviri) [Q121963586]; Q121997066 (sürüm, baskı veya çeviri) [Q121997066]; Q122040709 (sürüm, baskı veya çeviri) [Q122040709]; Q122081777 (sürüm, baskı veya çeviri) [Q122081777]; Q126707624 (sürüm, baskı veya çeviri) [Q126707624]; Balkon (yazma) [Q136429977]; Hatıraların Masumiyeti (yazma) [Q136429999]; Hatıraların Masumiyeti (yazma) [Q136430000]; Kara Kitap'ın Sırları (yazma) [Q136430008]; Gizli Yüz (yazma) [Q136430088]; Q136555765 (sürüm, baskı veya çeviri) [Q136555765]; Q140936177 (sürüm, baskı veya çeviri) [Q140936177]; Q141124784 (sürüm, baskı veya çeviri) [Q141124784]; Q141201189 (sürüm, baskı veya çeviri) [Q141201189]; Q141201261 (sürüm, baskı veya çeviri) [Q141201261]; Q141620977 (sürüm, baskı veya çeviri) [Q141620977]; Q141662908 (sürüm, baskı veya çeviri) [Q141662908]
- Bir cevaba birden çok kaynak üyesi bağlandı: Veba Geceleri ← Veba Geceleri, Veba Geceleri; Kara Kitap ← Kara Kitap, Kara Kitap; Benim Adım Kırmızı ← Benim Adım Kırmızı, Benim Adım Kırmızı; Masumiyet Müzesi ← Masumiyet Müzesi, Masumiyet Müzesi; Cevdet Bey ve Oğulları ← Cevdet Bey ve Oğulları, Cevdet Bey ve ogullari

### `muz-eurovision` — Eurovision’da Türkiye’yi temsil etmiş bir sanatçı ya da grup söyle.

Soru bilgisi: 1975–2012 arası katılımlar.

- Otomasyon: **Kısmi**. Katılım (P1344) yarışma edisyonuna (P179 = Eurovision) bağlı; Wikidata’da bazen icracı, bazen şarkı katılımcı olarak giriliyor, ikisi de sorgulanıyor. Kapsam eksik; resmî katılım listesi (EBU / eurovision.tv) ya da trwiki “Türkiye’nin Eurovision katılımları” maddesiyle tamamlanmalı. Türkiye 2013’ten beri katılmıyor; liste fiilen sabit.
- Banka 35, kaynak 36, eşleşen 28. **Fark var: incelenmeli.**
- Kaynakta var, bankada yok (7): Reyhan Karaca (1991) [Q139128]; Sürpriz (1999) [Q630362]; Can Uğurluer (1991) [Q743959]; Harun Tekin (2008) [Q2476025]; Kerem Kabadayı (2008) [Q4206484]; Kerem Özyeğen (2008) [Q4331948]; Buket Bengisu & Group Safir (2002) [Q19013317]
- Bankada var, kaynakta bulunamadı (7): Seyyal Taner; Aylin Vatankoş; Buket Bengisu; Pan; Modern Folk Üçlüsü; Grup Etnik; Grup Mistik
- Bir cevaba birden çok kaynak üyesi bağlandı: Nilüfer ← Nilüfer, Nazar

### `spor-nba` — NBA’de forma giymiş bir Türk basketbolcu söyle.

- Otomasyon: **Tam**. NBA takımında oynamış (P54 → P118 NBA), vatandaşlık ya da spor vatandaşlığı Türkiye. Yeni oyuncular her sezon eklenir; draft edilip oynamayanlar ayıklanmalı.
- Banka 13, kaynak 16, eşleşen 12. **Fark var: incelenmeli.**
- Kaynakta var, bankada yok (4): Ricky Winslow [Q42079]; Zaza Paçulia [Q319614]; Shane Larkin [Q7488132]; Antonis Fotsis [Q471572]
- Bankada var, kaynakta bulunamadı (1): Adem Bona

### `spor-dal` — Türkiye’nin olimpiyat madalyası kazandığı bir spor dalı söyle.

Soru bilgisi: Yaz Olimpiyatları, 2024 dahil.

- Otomasyon: **Yok**. 
- Neden yapılandırılmış kaynak yok: Wikidata’da olimpiyat madalyaları spor dalına göre tutarlı biçimde yok.
- Kullanılabilecek kaynak: IOC / Olympedia madalya tabloları ya da Vikipedi “Türkiye olimpiyatlarda” liste maddesi; her yaz oyunlarından sonra editör kontrolü.

### `mutfak-bakliyat` — Bir baklagil söyle.

- Otomasyon: **Yok**. 
- Neden yapılandırılmış kaynak yok: “Bakliyat” bir mutfak kategorisi, botanik bir sınıf değil (yer fıstığı baklagil ama bakliyat sayılmayabilir); Wikidata’da bu anlamda bir sınıf yok.
- Kullanılabilecek kaynak: Editör listesi (TS bakliyat standartları, TMO/ticaret sınıflandırması); kapalı liste yerine derlenmiş liste olarak düşünülebilir.

### `gun-bayram` — Türkiye’de bir resmi tatil ya da bayram söyle.

- Otomasyon: **Yok**. 
- Neden yapılandırılmış kaynak yok: Resmî tatiller kanunla belirlenir; Wikidata’daki tatil öğeleri ülke bağlamı ve resmî/geleneksel ayrımı için güvenilir değil.
- Kullanılabilecek kaynak: 2429 sayılı Ulusal Bayram ve Genel Tatiller Hakkında Kanun; değişiklik olduğunda editör günceller. Arife (yarım gün) gibi sınır durumlar soru kuralı.

