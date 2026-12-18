# `spor-futbolcu`: güçlü adayların odaklı incelemesi

> Türk milli takımında oynamış bir futbolcu söyle.

Bu rapor **hiçbir adayı kabul etmez**, popülerlik yüzdesi ya da nadirlik katmanı vermez. Sıra, kısa listedeki inceleme önceliğidir (Türkçe tanınırlık işaretleri ağırlıklı); “önce hangisine bakılmalı” sorusunu yanıtlar, ne kadar bilindiğini değil. Maç sayıları Wikidata’daki A milli takım üyeliğinin “maç sayısı” niteleyicisinden (P1350) gelir; TFF kayıtlarıyla karşılaştırılmadı.

Kaynak dosyalar: `pilot/review/spor-futbolcu.shortlist.csv` (karar sütunları burada), `pilot/out/spor-futbolcu.candidates.json`.

## Özet

- **93 güçlü aday**, hepsi **erkek A milli takımı** oyuncusu. Hepsinin Wikidata’da maç sayısı var ve hepsi Türkçe Vikipedi’nin milli futbolcu kategorisinde. Yani her biri iki bağımsız kanıtla geçerli görünüyor.
- **Kadın A milli takımı oyuncusu yok.** Pilotun kaynakları yalnızca erkek takımını kapsıyor (aşağıda ayrı bölüm).
- **Güçlü adaylar milli takımda bankadakilerden çok daha az oynamış:** medyan maç sayısı 23, bankadaki 56 cevapta 51.
- **15 aday** (Şenol Güneş, Aykut Kocaman, Mustafa Denizli gibi) aynı zamanda `spor-hoca` sorusunun cevabı. Geçerliler, ama oyuncular onları daha çok teknik direktör olarak hatırlayabilir.
- **En büyük veri sorunu:** havuzdaki 210 bekleyen adayın Wikidata’da maç sayısı yok. Bunların 93 tanesi 1985 sonrası doğumlu. Sıralamadaki “alana özgü bilgi” payı maç sayısına dayandığı için bu oyuncular (İrfan Can Kahveci, Okay Yokuşlu, Kaan Ayhan, Mert Müldür…) 93’ün dışında kaldı. Bu bir tanınırlık yargısı değil, **veri boşluğu**.
- **Yazım sorunu yeni adaylardan daha acil:** bankadaki cevapların tek adla ya da tam adla yazılışlarının çoğunu oyun şu an reddediyor (ör. “Rüştü”, “Tugay”, “Alpay”). Ayrıntı 5. bölümde.

## 1. En önemli 30 aday

İnceleme önceliğine göre ilk 30. Tümü “Bankada: yok” — `spor-futbolcu` sorusunda değiller; başka bir soruda cevap olduklarında belirtildi.

| # | Türkçe ad | Wikidata | A milli maç | Milli takım kanıtı | Doğum | Büyük kulüp | Bankada (spor-futbolcu) | İnceleme notu |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Şenol Güneş | Q388904 | 31 | Wikidata: A takımda 31 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1952 | Trabzonspor | Yok (yeni); başka soruda: spor-hoca, spor-tesis | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap) |
| 2 | Ertuğrul Sağlam | Q250519 | 26 | Wikidata: A takımda 26 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1969 | Beşiktaş, Fenerbahçe | Yok (yeni); başka soruda: spor-hoca | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap) |
| 3 | Aykut Kocaman | Q793007 | 15 | Wikidata: A takımda 15 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1965 | Fenerbahçe | Yok (yeni); başka soruda: spor-hoca | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap) |
| 4 | Mustafa Denizli | Q738962 | 10 | Wikidata: A takımda 10 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1949 | Galatasaray | Yok (yeni); başka soruda: spor-hoca | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap) |
| 5 | Ünal Karaman | Q334927 | 36 | Wikidata: A takımda 36 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1966 | Trabzonspor | Yok (yeni); başka soruda: spor-hoca | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap) |
| 6 | Sabri Sarıoğlu | Q347172 | 44 | Wikidata: A takımda 44 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1984 | Galatasaray | Yok (yeni) | — |
| 7 | Tolunay Kafkas | Q1378780 | 33 | Wikidata: A takımda 33 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1968 | Trabzonspor, Galatasaray | Yok (yeni); başka soruda: spor-hoca | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap) |
| 8 | Bülent Uygun | Q1020698 | 18 | Wikidata: A takımda 18 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1971 | Trabzonspor, Fenerbahçe | Yok (yeni); başka soruda: spor-hoca | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap) |
| 9 | İlhan Mansız | Q315309 | 21 | Wikidata: A takımda 21 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1975 | Beşiktaş | Yok (yeni) | — |
| 10 | İsmail Kartal | Q8080212 | 6 | Wikidata: A takımda 6 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1961 | Fenerbahçe | Yok (yeni); başka soruda: spor-hoca | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap) |
| 11 | Servet Çetin | Q347327 | 59 | Wikidata: A takımda 59 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1981 | Galatasaray, Fenerbahçe | Yok (yeni) | — |
| 12 | Gökhan Zan | Q259179 | 35 | Wikidata: A takımda 35 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1981 | Beşiktaş, Galatasaray | Yok (yeni) | — |
| 13 | Tayfur Havutçu | Q1394807 | 44 | Wikidata: A takımda 44 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1970 | Beşiktaş, Fenerbahçe | Yok (yeni) | — |
| 14 | Arif Erdem | Q660534 | 60 | Wikidata: A takımda 60 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1972 | Galatasaray | Yok (yeni) | — |
| 15 | Fatih Tekke | Q559158 | 25 | Wikidata: A takımda 25 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1977 | Trabzonspor, Beşiktaş | Yok (yeni) | — |
| 16 | Ümit Özat | Q334886 | 41 | Wikidata: A takımda 41 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1976 | Fenerbahçe | Yok (yeni) | — |
| 17 | Emre Mor | Q22007007 | 15 | Wikidata: A takımda 15 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1997 | Galatasaray, Fenerbahçe | Yok (yeni) | Aktif olabilir: maç sayısı eskimiş olabilir |
| 18 | Raşit Çetiner | Q2134471 | 20 | Wikidata: A takımda 20 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1956 | Fenerbahçe, Galatasaray | Yok (yeni); başka soruda: spor-hoca | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap) |
| 19 | Hami Mandıralı | Q1151281 | 48 | Wikidata: A takımda 48 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1968 | Trabzonspor | Yok (yeni) | — |
| 20 | Gündüz Kılıç | Q2289900 | 11 | Wikidata: A takımda 11 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1918 | Galatasaray | Yok (yeni); başka soruda: spor-hoca | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap); Erken dönem: maç sayısını ikinci bir kaynakla doğrulayın |
| 21 | Mehmet Aurelio | Q361352 | 37 | Wikidata: A takımda 37 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1977 | Beşiktaş, Trabzonspor, Fenerbahçe | Yok (yeni) | — |
| 22 | Mehmet Özdilek | Q1388954 | 31 | Wikidata: A takımda 31 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1966 | Beşiktaş | Yok (yeni) | — |
| 23 | Recep Çetin | Q919232 | 56 | Wikidata: A takımda 56 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1965 | Beşiktaş, Trabzonspor | Yok (yeni) | — |
| 24 | Abdullah Ercan | Q317612 | 68 | Wikidata: A takımda 68 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1971 | Galatasaray, Trabzonspor, Fenerbahçe | Yok (yeni) | — |
| 25 | Tayfun Korkut | Q708808 | 42 | Wikidata: A takımda 42 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1974 | Beşiktaş, Fenerbahçe | Yok (yeni) | — |
| 26 | Hamza Hamzaoğlu | Q919026 | 1 | Wikidata: A takımda 1 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1970 | Galatasaray | Yok (yeni); başka soruda: spor-hoca | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap); Yalnızca 1 maç: geçerli ama milli kimliği zayıf |
| 27 | Coşkun Özarı | Q1138348 | 5 | Wikidata: A takımda 5 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1931 | Galatasaray | Yok (yeni); başka soruda: spor-hoca | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap); Erken dönem: maç sayısını ikinci bir kaynakla doğrulayın |
| 28 | İbrahim Üzülmez | Q343415 | 38 | Wikidata: A takımda 38 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1974 | Beşiktaş | Yok (yeni) | — |
| 29 | Onur Kıvrak | Q1372826 | 12 | Wikidata: A takımda 12 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1988 | Trabzonspor | Yok (yeni) | — |
| 30 | Necati Ateş | Q787437 | 19 | Wikidata: A takımda 19 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1980 | Galatasaray | Yok (yeni) | — |

## 2. Kalan 63 güçlü aday (31–93)

| # | Türkçe ad | Wikidata | A milli maç | Milli takım kanıtı | Doğum | Büyük kulüp | Bankada (spor-futbolcu) | İnceleme notu |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 31 | Oktay Derelioğlu | Q782070 | 18 | Wikidata: A takımda 18 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1975 | Trabzonspor, Beşiktaş, Fenerbahçe | Yok (yeni) | — |
| 32 | Serdar Aziz | Q942151 | 18 | Wikidata: A takımda 18 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1990 | Galatasaray, Fenerbahçe | Yok (yeni) | Aktif olabilir: maç sayısı eskimiş olabilir |
| 33 | Olcan Adın | Q651954 | 10 | Wikidata: A takımda 10 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1985 | Trabzonspor, Galatasaray, Fenerbahçe | Yok (yeni) | — |
| 34 | İbrahim Toraman | Q343372 | 30 | Wikidata: A takımda 30 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1981 | Beşiktaş | Yok (yeni) | — |
| 35 | Deniz Barış | Q671731 | 21 | Wikidata: A takımda 21 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1977 | Fenerbahçe | Yok (yeni) | — |
| 36 | Ayhan Akman | Q448297 | 22 | Wikidata: A takımda 22 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1977 | Beşiktaş, Galatasaray | Yok (yeni) | — |
| 37 | Ömer Erdoğan | Q297471 | 3 | Wikidata: A takımda 3 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1977 | Galatasaray | Yok (yeni); başka soruda: spor-hoca | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap); Yalnızca 3 maç: geçerli ama milli kimliği zayıf |
| 38 | Emre Aşık | Q463358 | 34 | Wikidata: A takımda 34 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1973 | Beşiktaş, Galatasaray, Fenerbahçe | Yok (yeni) | — |
| 39 | İsmail Yüksek | Q97320541 | 32 | Wikidata: A takımda 32 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1999 | Fenerbahçe | Yok (yeni) | Aktif olabilir: maç sayısı eskimiş olabilir |
| 40 | Tümer Metin | Q362534 | 26 | Wikidata: A takımda 26 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1974 | Beşiktaş, Fenerbahçe | Yok (yeni) | — |
| 41 | Saffet Sancaklı | Q1383571 | 23 | Wikidata: A takımda 23 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1966 | Beşiktaş, Galatasaray, Fenerbahçe | Yok (yeni) | — |
| 42 | Ogün Altıparmak | Q1892066 | 32 | Wikidata: A takımda 32 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1938 | Fenerbahçe | Yok (yeni) | — |
| 43 | Samet Akaydin | Q69512938 | 19 | Wikidata: A takımda 19 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1994 | Trabzonspor, Fenerbahçe | Yok (yeni) | Aktif olabilir: maç sayısı eskimiş olabilir; Ad Wikidata’da “Akaydin” yazılmış; Türkçe yazımı “Akaydın” olabilir, kontrol edin |
| 44 | Uğur Boral | Q2505360 | 11 | Wikidata: A takımda 11 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1982 | Beşiktaş, Fenerbahçe | Yok (yeni) | — |
| 45 | Gökhan Keskin | Q553032 | 41 | Wikidata: A takımda 41 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1966 | Beşiktaş | Yok (yeni) | — |
| 46 | Mustafa Pektemek | Q977098 | 12 | Wikidata: A takımda 12 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1988 | Beşiktaş | Yok (yeni) | — |
| 47 | Hakan Ünsal | Q1378770 | 33 | Wikidata: A takımda 33 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1973 | Galatasaray | Yok (yeni) | — |
| 48 | Cengiz Ünder | Q19613570 | 51 | Wikidata: A takımda 51 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1997 | — | Yok (yeni) | Aktif olabilir: maç sayısı eskimiş olabilir |
| 49 | Serkan Balcı | Q547797 | 23 | Wikidata: A takımda 23 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1983 | Trabzonspor, Fenerbahçe | Yok (yeni) | — |
| 50 | Suat Mamat | Q953983 | 27 | Wikidata: A takımda 27 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1930 | Beşiktaş, Galatasaray | Yok (yeni) | Erken dönem: maç sayısını ikinci bir kaynakla doğrulayın |
| 51 | Naci Erdem | Q1892131 | 34 | Wikidata: A takımda 34 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1931 | Galatasaray, Fenerbahçe | Yok (yeni) | Erken dönem: maç sayısını ikinci bir kaynakla doğrulayın |
| 52 | Deniz Gül | Q123174990 | 8 | Wikidata: A takımda 8 maç; Türkçe Vikipedi milli futbolcu kategorisi | 2004 | Galatasaray | Yok (yeni) | Aktif olabilir: maç sayısı eskimiş olabilir |
| 53 | Mustafa Ertan | Q608027 | 29 | Wikidata: A takımda 29 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1926 | Beşiktaş | Yok (yeni) | Erken dönem: maç sayısını ikinci bir kaynakla doğrulayın |
| 54 | Selçuk Şahin | Q739376 | 23 | Wikidata: A takımda 23 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1981 | Fenerbahçe | Yok (yeni) | — |
| 55 | Basri Dirimlili | Q810440 | 26 | Wikidata: A takımda 26 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1928 | Galatasaray, Fenerbahçe | Yok (yeni) | Erken dönem: maç sayısını ikinci bir kaynakla doğrulayın |
| 56 | Kadri Aytaç | Q2479772 | 25 | Wikidata: A takımda 25 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1931 | Fenerbahçe, Galatasaray | Yok (yeni) | Erken dönem: maç sayısını ikinci bir kaynakla doğrulayın |
| 57 | Serhat Akın | Q659367 | 16 | Wikidata: A takımda 16 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1981 | Fenerbahçe | Yok (yeni) | — |
| 58 | Zeki Çelik | Q50628268 | 63 | Wikidata: A takımda 63 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1997 | — | Yok (yeni) | Aktif olabilir: maç sayısı eskimiş olabilir |
| 59 | Sercan Yıldırım | Q747003 | 10 | Wikidata: A takımda 10 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1990 | Galatasaray | Yok (yeni) | Aktif olabilir: maç sayısı eskimiş olabilir |
| 60 | Gökhan Ünal | Q767468 | 14 | Wikidata: A takımda 14 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1982 | Trabzonspor, Fenerbahçe | Yok (yeni) | — |
| 61 | Selçuk Yula | Q1238755 | 22 | Wikidata: A takımda 22 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1959 | Galatasaray, Fenerbahçe | Yok (yeni) | — |
| 62 | Erol Keskin (madde: Erol Keskin (futbolcu)) | Q2479782 | 16 | Wikidata: A takımda 16 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1927 | Fenerbahçe | Yok (yeni) | Erken dönem: maç sayısını ikinci bir kaynakla doğrulayın |
| 63 | Ali Kemal Denizci | Q669791 | 27 | Wikidata: A takımda 27 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1950 | Trabzonspor, Beşiktaş, Fenerbahçe | Yok (yeni) | — |
| 64 | Ahmet Berman | Q401781 | 29 | Wikidata: A takımda 29 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1931 | Beşiktaş, Galatasaray | Yok (yeni) | Erken dönem: maç sayısını ikinci bir kaynakla doğrulayın |
| 65 | Ümit Karan | Q334843 | 10 | Wikidata: A takımda 10 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1976 | Galatasaray | Yok (yeni) | — |
| 66 | Enes Ünal | Q14637461 | 34 | Wikidata: A takımda 34 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1997 | — | Yok (yeni) | Aktif olabilir: maç sayısı eskimiş olabilir |
| 67 | Mehmet Topuz | Q951211 | 16 | Wikidata: A takımda 16 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1983 | Fenerbahçe | Yok (yeni) | Eşleştirici riski: “Mehmet Topal” ile 2 harf fark |
| 68 | Bülent Eken | Q945940 | 13 | Wikidata: A takımda 13 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1923 | Galatasaray | Yok (yeni) | Erken dönem: maç sayısını ikinci bir kaynakla doğrulayın |
| 69 | Ahmet Çalık (madde: Ahmet Çalık (futbolcu)) | Q13407931 | 4 | Wikidata: A takımda 4 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1994 | Galatasaray | Yok (yeni) | Aktif olabilir: maç sayısı eskimiş olabilir |
| 70 | Şeref Has | Q388957 | 39 | Wikidata: A takımda 39 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1936 | Fenerbahçe | Yok (yeni) | — |
| 71 | Ceyhun Gülselam | Q573150 | 6 | Wikidata: A takımda 6 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1987 | Trabzonspor, Galatasaray | Yok (yeni) | — |
| 72 | Cihat Arman | Q2296209 | 13 | Wikidata: A takımda 13 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1915 | Fenerbahçe | Yok (yeni) | Erken dönem: maç sayısını ikinci bir kaynakla doğrulayın |
| 73 | Engin Verel | Q682960 | 26 | Wikidata: A takımda 26 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1956 | Galatasaray, Fenerbahçe | Yok (yeni) | — |
| 74 | Metin Kurt | Q1925646 | 26 | Wikidata: A takımda 26 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1948 | Galatasaray | Yok (yeni) | — |
| 75 | Yusuf Altıntaş | Q2541974 | 29 | Wikidata: A takımda 29 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1961 | Galatasaray | Yok (yeni) | — |
| 76 | Tamer Tuna | Q1515689 | 1 | Wikidata: A takımda 1 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1976 | Beşiktaş, Trabzonspor, Galatasaray | Yok (yeni); başka soruda: spor-hoca | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap); Yalnızca 1 maç: geçerli ama milli kimliği zayıf |
| 77 | Egemen Korkmaz | Q1114411 | 9 | Wikidata: A takımda 9 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1982 | Beşiktaş, Trabzonspor, Fenerbahçe | Yok (yeni) | — |
| 78 | Suat Kaya | Q1372805 | 15 | Wikidata: A takımda 15 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1967 | Galatasaray | Yok (yeni) | — |
| 79 | Serdar Kurtuluş | Q114487 | 9 | Wikidata: A takımda 9 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1987 | Beşiktaş | Yok (yeni) | — |
| 80 | Ziya Doğan | Q207003 | 1 | Wikidata: A takımda 1 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1961 | Beşiktaş | Yok (yeni); başka soruda: spor-hoca | Daha çok teknik direktör olarak tanınıyor olabilir (spor-hoca’da cevap); Yalnızca 1 maç: geçerli ama milli kimliği zayıf |
| 81 | Orhan Çıkırıkçı | Q944236 | 29 | Wikidata: A takımda 29 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1967 | Trabzonspor | Yok (yeni) | — |
| 82 | Osman Özköylü | Q605498 | 13 | Wikidata: A takımda 13 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1971 | Trabzonspor | Yok (yeni) | — |
| 83 | Erdal Keser | Q469987 | 25 | Wikidata: A takımda 25 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1961 | Galatasaray | Yok (yeni) | — |
| 84 | Cüneyt Tanman | Q326839 | 17 | Wikidata: A takımda 17 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1956 | Galatasaray | Yok (yeni) | — |
| 85 | Nihat Bekdik | Q1989888 | 21 | Wikidata: A takımda 21 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1902 | Galatasaray | Yok (yeni) | Erken dönem: maç sayısını ikinci bir kaynakla doğrulayın |
| 86 | Şükrü Gülesin | Q762860 | 11 | Wikidata: A takımda 11 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1922 | Beşiktaş, Galatasaray | Yok (yeni) | Erken dönem: maç sayısını ikinci bir kaynakla doğrulayın |
| 87 | Ercan Aktuna | Q374525 | 29 | Wikidata: A takımda 29 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1940 | Fenerbahçe | Yok (yeni) | — |
| 88 | Özcan Arkoç | Q64835 | 9 | Wikidata: A takımda 9 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1939 | Beşiktaş, Fenerbahçe | Yok (yeni) | — |
| 89 | İsmail Demiriz | Q344148 | 27 | Wikidata: A takımda 27 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1962 | Galatasaray | Yok (yeni) | — |
| 90 | Salih Uçan | Q554001 | 1 | Wikidata: A takımda 1 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1994 | Fenerbahçe | Yok (yeni) | Yalnızca 1 maç: geçerli ama milli kimliği zayıf; Aktif olabilir: maç sayısı eskimiş olabilir |
| 91 | Uğur Tütüneker | Q577760 | 19 | Wikidata: A takımda 19 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1963 | Galatasaray | Yok (yeni) | — |
| 92 | Vedat Okyar | Q2555462 | 33 | Wikidata: A takımda 33 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1945 | Beşiktaş | Yok (yeni) | — |
| 93 | Engin İpekoğlu | Q371779 | 32 | Wikidata: A takımda 32 maç; Türkçe Vikipedi milli futbolcu kategorisi | 1961 | Beşiktaş, Fenerbahçe | Yok (yeni) | — |

## 3. Erkek ve kadın A milli takımı

| Grup | Güçlü aday | Bankadaki cevap | Pilot havuzu |
| --- | --- | --- | --- |
| Erkek A milli takımı | 93 | 56 | 770 kayıt (tamamı erkek) |
| Kadın A milli takımı | 0 | 0 | Kaynaklarda yok |

Pilotun iki kaynağı da erkek takımına ait: Wikidata’da “Türkiye millî futbol takımı” (Q483856) üyeliği ve Türkçe Vikipedi’de “Türkiye millî futbol takımı futbolcuları” kategorisi. Havuzdaki bütün kişilerin Wikidata cinsiyeti “erkek” ya da boş; kadın olarak işaretlenen yok.

Kapsam kararına yardımcı olsun diye Wikidata’ya **tek bir salt-okuma sorgusu** yapıldı: “Türkiye kadın millî futbol takımı” (Q937678). **67 oyuncu** kayıtlı; **38** tanesinin Türkçe Vikipedi maddesi, yalnızca **17** tanesinin maç sayısı var. Veri bugünkü haliyle bir aday listesi çıkarmak için ince. Bu oyuncular **önerilmedi**; soru metni cinsiyet belirtmediği için karar size kalıyor.

En çok maçı kayıtlı olanlar (bilgi için, aday değil):

| Ad | Wikidata | A milli maç | Türkçe madde |
| --- | --- | --- | --- |
| Melahat Eryurt | Q6810955 | 37 | var |
| Cansu Yağ | Q1033654 | 34 | var |
| Seyhan Gündüz | Q15662715 | 32 | var |
| Ayfer Topluoğlu | Q18128783 | 30 | var |
| Reyhan Şeker | Q16223432 | 22 | var |
| Gamze İskeçeli | Q15616019 | 17 | yok |
| Leylâ Güngör | Q15614622 | 15 | yok |
| Mevlüde Öztürk | Q16735333 | 15 | yok |

## 4. Maç verisi eksik ya da belirsiz olanlar

### 4a. 93 güçlü aday içinde

Maç sayısı **eksik olan yok**. Ama şu durumlarda sayı ya da milli kimlik dikkat istiyor:

| Durum | Sayı | Adaylar (maç) |
| --- | --- | --- |
| 1–3 maç: geçerli ama milli kimliği zayıf | 5 | Hamza Hamzaoğlu (1), Ömer Erdoğan (3), Tamer Tuna (1), Ziya Doğan (1), Salih Uçan (1) |
| 1990 sonrası doğumlu: sayı eskimiş olabilir | 11 | Emre Mor (15), Serdar Aziz (18), İsmail Yüksek (32), Samet Akaydin (19), Cengiz Ünder (51), Deniz Gül (8), Zeki Çelik (63), Sercan Yıldırım (10), Enes Ünal (34), Ahmet Çalık (4), Salih Uçan (1) |
| 1935 öncesi doğumlu: erken dönem kayıtları | 13 | Gündüz Kılıç (11), Coşkun Özarı (5), Suat Mamat (27), Naci Erdem (34), Mustafa Ertan (29), Basri Dirimlili (26), Kadri Aytaç (25), Erol Keskin (16), Ahmet Berman (29), Bülent Eken (13), Cihat Arman (13), Nihat Bekdik (21), Şükrü Gülesin (11) |

### 4b. Kısa listedeki 7 belirsiz aday

Wikidata’da A takım kaydı var ama maç sayısı yok, ve Türkçe milli futbolcu kategorisinde değiller. Her biri tek kaynağa dayanıyor.

| Ad | Wikidata | Belirsizlik |
| --- | --- | --- |
| Mehmet Dinçer | Q2479832 | Yalnızca Wikidata kaydı, maç sayısı yok; Kanıt zayıf (düşük güven bandı) |
| Mustafa Sarp | Q426881 | Yalnızca Wikidata kaydı, maç sayısı yok; Kanıt zayıf (düşük güven bandı) |
| Erman Öncü | Q5389873 | Yalnızca Wikidata kaydı, maç sayısı yok; Kanıt zayıf (düşük güven bandı); Türkçe Vikipedi maddesi yok |
| İbrahim Öztürk | Q343404 | Yalnızca Wikidata kaydı, maç sayısı yok; Kanıt zayıf (düşük güven bandı) |
| Murat Ceylan | Q1953531 | Yalnızca Wikidata kaydı, maç sayısı yok; Kanıt zayıf (düşük güven bandı) |
| Kemal Halim Gürgen | Q18346308 | Yalnızca Wikidata kaydı, maç sayısı yok; Kanıt zayıf (düşük güven bandı); Ad kontrolü: önerilen ad “Kemal Halim Gürgen”, Wikidata Türkçe etiketi “Qemal Omari” |
| Ümit Kayıhan | Q8079476 | Yalnızca Wikidata kaydı, maç sayısı yok; Kanıt zayıf (düşük güven bandı) |

### 4c. Kısa liste dışında: maç sayısı olmayan 210 bekleyen aday

Bunların 203 tanesi Türkçe milli futbolcu kategorisinde, yani milli oldukları ikinci bir kaynakla destekleniyor; eksik olan yalnızca Wikidata’daki sayı. Kalan 7 tanesi 4b’deki belirsiz adaylar. En çok dilde maddesi olan 25’i:

| Ad | Wikidata | Doğum | Dil sayısı | Büyük kulüp |
| --- | --- | --- | --- | --- |
| Hakan Balta | Q31564 | 1983 | 39 | Galatasaray |
| Salih Özcan | Q26965570 | 1998 | 39 | — |
| Kaan Ayhan | Q3191617 | 1994 | 37 | — |
| Eren Albayrak | Q936842 | 1991 | 36 | Trabzonspor |
| Mert Müldür | Q53394040 | 1999 | 36 | — |
| İrfan Can Kahveci | Q17708749 | 1995 | 35 | — |
| Okay Yokuşlu | Q1373065 | 1994 | 33 | Trabzonspor |
| Mevlüt Erdinç | Q440846 | 1987 | 33 | Fenerbahçe |
| Yunus Akgün | Q56043430 | 2000 | 33 | — |
| Colin Kâzım-Richards | Q313145 | 1986 | 32 | Galatasaray, Fenerbahçe |
| Yunus Mallı | Q507956 | 1992 | 30 | — |
| Caner Erkin | Q946447 | 1988 | 27 | Fenerbahçe |
| Semih Kaya | Q1366105 | 1991 | 27 | Galatasaray |
| Gökhan Töre | Q61655 | 1992 | 27 | Beşiktaş |
| Tolga Zengin | Q277568 | 1983 | 26 | Beşiktaş, Trabzonspor |
| İsmail Köybaşı | Q344193 | 1989 | 26 | Beşiktaş |
| Olcay Şahan | Q820143 | 1987 | 26 | Beşiktaş |
| Halil Dervişoğlu | Q53252754 | 1999 | 26 | — |
| Volkan Babacan | Q2037568 | 1988 | 25 | Fenerbahçe |
| Umut Bulut | Q946473 | 1983 | 25 | Trabzonspor, Galatasaray |
| Semih Kılıçsoy | Q116920755 | 2005 | 25 | — |
| Mehmet Ekici | Q60841 | 1990 | 24 | Trabzonspor |
| Umut Meraş | Q23063266 | 1995 | 24 | — |
| Atakan Karazor | Q47487632 | 1996 | 23 | — |
| Emre Çolak | Q1339629 | 1991 | 22 | Galatasaray |

### 4d. Bankadaki cevaplardan maç sayısı olmayanlar

8 mevcut cevap: Metin Tekin (#22), Cenk Tosun (#27), Selçuk İnan (#29), Barış Alper Yılmaz (#37), Uğurcan Çakır (#39), Ozan Tufan (#41), Oğuzhan Özyakup (#43), Abdülkerim Bardakcı (#54). Hepsi Wikidata’da A takım üyesi; yalnızca sayı eksik. Geçerlilikleri sorgulanmıyor ama aynı boşluk yeni adayları etkiliyor.

## 5. Mevcut cevapların başka yazılışları (yeni cevap değil)

Bu bölümdekiler **yeni cevap değildir**: zaten bankada olan bir oyuncunun başka bir yazılışıdır. Karar, bu yazılışın o cevaba bağlanıp bağlanmayacağıdır. “Oyun şu an” sütunu, bugünkü bankayla eşleştiricinin bellekte denenmesinin sonucudur; hiçbir dosya değişmedi.

### 5a. Wikidata’daki Türkçe adlar

| Mevcut cevap | Yazılış | Tür | Oyun şu an |
| --- | --- | --- | --- |
| Ümit Davala | Ümit Aydın Davala | tam ad | reddediyor |
| Hasan Şaş | Hasan Gökhan Şaş | tam ad | reddediyor |
| Rıdvan Dilmen | Şeytan | lakap | reddediyor |
| Oğuz Çetin | Ahmet Oğuz Çetin | tam ad | reddediyor |
| Metin Tekin | Sarı fırtına | lakap | reddediyor |
| Fatih Terim | İmparator | lakap | reddediyor |
| Fatih Terim | Samantha | lakap (alaycı) | reddediyor |
| Can Bartu | Sinyor Bartu | lakap | reddediyor |
| Ferdi Kadıoğlu | Ferdi Erenay Kadıoğlu | tam ad | reddediyor |
| Kerem Aktürkoğlu | Muhammed Kerem Aktürkoğlu | tam ad | reddediyor |
| Oğuzhan Özyakup | Ozzy | lakap | reddediyor |
| Cemil Turan | Cemil Turhan | yazım farkı | kabul ediyor (yazım hatası toleransıyla) |
| Zeki Rıza Sporel | Mehmed Zeki Sporel | tam ad (eski yazım) | reddediyor |

Tam adlar genelde güvenli eklemelerdir. Lakaplar editör kararıdır: “İmparator” ve “Şeytan” tanınmış, “Samantha” alaycı bir lakap ve eklenmesi önerilmez.

### 5b. Tek ad ve soyadı ile yazım

Oyuncuların çoğu bir futbolcuyu yalnızca adıyla ya da soyadıyla yazabilir. Bugün bankada yalnızca “Lefter” böyle bir takma ad olarak var. “Belirsiz mi?” sütunu, aynı kelimenin bankadaki başka bir cevapta ya da havuzdaki bir adayda geçip geçmediğini gösterir.

| Yazılış | Kastedilen | Oyun şu an | Belirsiz mi? |
| --- | --- | --- | --- |
| Rüştü | Rüştü Reçber | reddediyor | Hayır |
| Tugay | Tugay Kerimoğlu | reddediyor | Hayır |
| Alpay | Alpay Özalan | reddediyor | Hayır |
| Tanju | Tanju Çolak | reddediyor | Hayır |
| Feyyaz | Feyyaz Uçar | reddediyor | Hayır |
| Sergen | Sergen Yalçın | reddediyor | Hayır |
| Gökdeniz | Gökdeniz Karadeniz | reddediyor | Hayır |
| Merih | Merih Demiral | reddediyor | Hayır |
| Çalhanoğlu | Hakan Çalhanoğlu | reddediyor | Hayır |
| Kerem | Kerem Aktürkoğlu | reddediyor | Hayır |
| Ferdi | Ferdi Kadıoğlu | reddediyor | Hayır |
| Lefter | Lefter Küçükandonyadis | kabul ediyor | Hayır |
| Rıdvan | Rıdvan Dilmen | reddediyor | Evet: havuzda 2 aday (Rıdvan Bolatlı, Rıdvan Yılmaz) |
| Nihat | Nihat Kahveci | reddediyor | Evet: havuzda 3 aday (Nihat Bekdik, Nihat Akbay, Nihat Yayöz) |
| Tuncay | Tuncay Şanlı | reddediyor | Evet: havuzda 5 aday (Fevzi Tuncay, Tuncay Soyak, Tuncay Temeller…) |
| Ogün | Ogün Temizkanoğlu | reddediyor | Evet: havuzda 1 aday (Ogün Altıparmak) |
| Kenan | Kenan Yıldız | reddediyor | Evet: havuzda 2 aday (Kenan Yelek, Kenan Karaman) |
| Volkan | Volkan Demirel | reddediyor | Evet: havuzda 7 aday (Volkan Babacan, Volkan Yaman, Volkan Ünlü…) |
| Okan | Okan Buruk | reddediyor | Evet: havuzda 3 aday (Okan Yılmaz, Hasan Okan Gültang, Okan Gedikali) |
| Turgay | Turgay Şeren | reddediyor | Evet: havuzda 3 aday (Turgay Semercioğlu, Turgay Bahadır, Turgay Poyraz) |
| Arda | Arda Turan / Arda Güler | reddediyor | Evet: bankada 2 cevap |
| Hakan | Hakan Şükür / Hakan Çalhanoğlu | reddediyor | Evet: bankada 2 cevap |
| Metin | Metin Oktay / Metin Tekin | reddediyor | Evet: bankada 2 cevap |
| Altıntop | Hamit / Halil Altıntop | reddediyor | Evet: bankada 2 cevap |
| Emre | Emre Belözoğlu | reddediyor | Evet: havuzda 8 aday (Emre Aşık, Emre Toraman, Emre Çolak…) |
| Bülent | Bülent Korkmaz | reddediyor | Evet: havuzda 8 aday (Bülent Uygun, Bülent Eken, Bülent Esel…) |

Belirsiz olmayanlar (Rüştü, Tugay, Alpay, Tanju, Feyyaz, Sergen, Gökdeniz, Merih, Çalhanoğlu, Kerem, Ferdi) takma ad olarak eklenmeye en uygun olanlar. Belirsizler (Arda, Hakan, Metin, Altıntop, Emre, Bülent…) için oyunun “hangisi?” diye ipucu vermesi ya da hiç kabul etmemesi gerekir; bu bir oyun tasarımı kararı.

### 5c. Yeni adaylar arasında mevcut cevabın kopyası var mı?

Yok. 56 mevcut cevabın hepsi ayrı bir Wikidata kaydına bağlandı ve 93 güçlü adayın hiçbiri bu kayıtlardan biri değil. Yani 93’ün tamamı **gerçekten yeni kişi**. Ancak adı bir mevcut cevaba çok yakın olan bir aday var; yazım hatası toleransı yanlış eşleştirebilir:

| Yeni aday | Mevcut cevap | Harf farkı |
| --- | --- | --- |
| Mehmet Topuz | Mehmet Topal | 2 |

Pilotun eşleştirici denemesi (önerinin tamamıyla) çift yazım ya da kendi cevabına ulaşamayan yazım bulmadı; 20 yakın çift raporlandı (`pilot/out/spor-futbolcu.report.md`).

## 6. Mevcut 56 cevapla karşılaştırma ve bariz eksikler

### 6a. Dönem dağılımı (doğum on yılı)

| Doğum | Bankadaki 56 | Güçlü 93 |
| --- | --- | --- |
| 1890’ler | 1 | 0 |
| 1900’ler | 0 | 1 |
| 1910’ler | 0 | 2 |
| 1920’ler | 1 | 5 |
| 1930’ler | 3 | 8 |
| 1940’ler | 1 | 4 |
| 1950’ler | 1 | 6 |
| 1960’ler | 8 | 18 |
| 1970’ler | 11 | 21 |
| 1980’ler | 14 | 17 |
| 1990’ler | 12 | 10 |
| 2000’ler | 4 | 1 |

Banka son kuşaklara ağırlık veriyor (1980 sonrası doğumlu 30 cevap). Güçlü adaylar 1960–70’lere ve 1950 öncesine kayıyor: hem eski dönem futbolcuları hem de bugün teknik direktör olarak bilinenler. 1985 sonrası doğumlu oyuncuların azlığının ana sebebi 4c’deki maç verisi boşluğu.

### 6b. Bariz eksikler: kontrol listesi

Aşağıdaki adlar **benim hazırladığım bir kontrol listesi**: Türk futbolunu izleyen birinin tanıyacağını düşündüğüm milli oyuncular. Veri değil, editör yargısıdır; lütfen siz doğrulayın. Her ad banka, kısa liste ve havuzda arandı. Havuzda bulunamayan iki ad (Bülent Akın, Hakan Kutlu) milli oynadıklarını doğrulayamadığım için çıkarıldı; bankada zaten olanlar gösterilmedi.

**Kısa listede zaten olanlar (47):** Şenol Güneş (#1), Ertuğrul Sağlam (#2), Aykut Kocaman (#3), Mustafa Denizli (#4), Ünal Karaman (#5), Sabri Sarıoğlu (#6), Tolunay Kafkas (#7), Bülent Uygun (#8), İlhan Mansız (#9), Servet Çetin (#11), Gökhan Zan (#12), Arif Erdem (#14), Fatih Tekke (#15), Ümit Özat (#16), Emre Mor (#17), Raşit Çetiner (#18), Hami Mandıralı (#19), Gündüz Kılıç (#20), Mehmet Aurelio (#21), Recep Çetin (#23), Abdullah Ercan (#24), Onur Kıvrak (#29), Necati Ateş (#30), Oktay Derelioğlu (#31), Serdar Aziz (#32), Olcan Adın (#33), İbrahim Toraman (#34), Ayhan Akman (#36), Emre Aşık (#38), İsmail Yüksek (#39), Tümer Metin (#40), Saffet Sancaklı (#41), Ogün Altıparmak (#42), Samet Akaydın (#43), Uğur Boral (#44), Hakan Ünsal (#47), Cengiz Ünder (#48), Suat Mamat (#50), Selçuk Şahin (#54), Zeki Çelik (#58), Gökhan Ünal (#60), Ümit Karan (#65), Enes Ünal (#66), Cüneyt Tanman (#84), Şükrü Gülesin (#86), Uğur Tütüneker (#91), Engin İpekoğlu (#93).

**Kısa listenin dışında kalanlar (46).** Bunlar bekleyen aday olarak `pilot/review/spor-futbolcu.review.csv` içinde duruyor ama 100’lük listeye girmedi. Çoğunun sebebi maç sayısının Wikidata’da olmaması:

| Ad | Wikidata | A milli maç (Wikidata) | Doğum | Neden kısa listede değil |
| --- | --- | --- | --- | --- |
| Semih Kılıçsoy | Q116920755 | — | 2005 | Wikidata’da maç sayısı yok |
| Yunus Akgün | Q56043430 | — | 2000 | Wikidata’da maç sayısı yok |
| Oğuz Aydın | Q109282705 | — | 2000 | Wikidata’da maç sayısı yok |
| Halil Dervişoğlu | Q53252754 | — | 1999 | Wikidata’da maç sayısı yok |
| Mert Müldür | Q53394040 | — | 1999 | Wikidata’da maç sayısı yok |
| Salih Özcan | Q26965570 | — | 1998 | Wikidata’da maç sayısı yok |
| İrfan Can Kahveci | Q17708749 | — | 1995 | Wikidata’da maç sayısı yok |
| Kaan Ayhan | Q3191617 | — | 1994 | Wikidata’da maç sayısı yok |
| Okay Yokuşlu | Q1373065 | — | 1994 | Wikidata’da maç sayısı yok |
| Gökhan Töre | Q61655 | — | 1992 | Wikidata’da maç sayısı yok |
| Tolga Ciğerci | Q264949 | — | 1992 | Wikidata’da maç sayısı yok |
| Emre Çolak | Q1339629 | — | 1991 | Wikidata’da maç sayısı yok |
| Mehmet Ekici | Q60841 | — | 1990 | Wikidata’da maç sayısı yok |
| Caner Erkin | Q946447 | — | 1988 | Wikidata’da maç sayısı yok |
| Volkan Babacan | Q2037568 | — | 1988 | Wikidata’da maç sayısı yok |
| Mevlüt Erdinç | Q440846 | — | 1987 | Wikidata’da maç sayısı yok |
| Volkan Şen | Q787409 | — | 1987 | Wikidata’da maç sayısı yok |
| Colin Kazim-Richards | Q313145 | — | 1986 | Wikidata’da maç sayısı yok |
| Umut Bulut | Q946473 | — | 1983 | Wikidata’da maç sayısı yok |
| Hakan Balta | Q31564 | — | 1983 | Wikidata’da maç sayısı yok |
| Fahri Tatan | Q178148 | — | 1983 | Wikidata’da maç sayısı yok |
| Tolga Zengin | Q277568 | — | 1983 | Wikidata’da maç sayısı yok |
| Can Uzun | Q118799181 | 4 | 2005 | Türkçe işaretleri ilk 93’e yetmedi |
| Bertuğ Yıldırım | Q108304158 | 3 | 2002 | Türkçe işaretleri ilk 93’e yetmedi |
| Ozan Kabak | Q53280628 | 26 | 2000 | Türkçe işaretleri ilk 93’e yetmedi |
| Abdülkadir Ömür | Q27832286 | 14 | 1999 | Türkçe işaretleri ilk 93’e yetmedi |
| Kenan Karaman | Q15901932 | 25 | 1994 | Türkçe işaretleri ilk 93’e yetmedi |
| Ömer Toprak | Q279436 | 27 | 1989 | Türkçe işaretleri ilk 93’e yetmedi |
| Emre Güngör | Q441580 | 4 | 1984 | Türkçe işaretleri ilk 93’e yetmedi |
| Hasan Kabze | Q719346 | 7 | 1982 | Türkçe işaretleri ilk 93’e yetmedi |
| Yıldıray Baştürk | Q76322 | 49 | 1978 | Türkçe işaretleri ilk 93’e yetmedi |
| Ahmet Dursun | Q401817 | 3 | 1978 | Türkçe işaretleri ilk 93’e yetmedi |
| Tolga Seyhan | Q1384117 | 18 | 1977 | Türkçe işaretleri ilk 93’e yetmedi |
| Muzzy Izzet | Q740385 | 9 | 1974 | Türkçe işaretleri ilk 93’e yetmedi |
| Ömer Çatkıç | Q297526 | 19 | 1974 | Türkçe işaretleri ilk 93’e yetmedi |
| Hasan Vezir | Q6094502 | 15 | 1962 | Türkçe işaretleri ilk 93’e yetmedi |
| Erdoğan Arıca | Q1313472 | 30 | 1954 | Türkçe işaretleri ilk 93’e yetmedi |
| Sedat Özden | Q1696213 | 34 | 1953 | Türkçe işaretleri ilk 93’e yetmedi |
| Rasim Kara | Q444939 | 9 | 1950 | Türkçe işaretleri ilk 93’e yetmedi |
| Mehmet Oğuz | Q6094848 | 19 | 1949 | Türkçe işaretleri ilk 93’e yetmedi |
| Ziya Şengül | Q207010 | 21 | 1944 | Türkçe işaretleri ilk 93’e yetmedi |
| Fevzi Zemzem | Q727163 | 18 | 1941 | Türkçe işaretleri ilk 93’e yetmedi |
| Ayhan Elmastaşoğlu | Q6092562 | 19 | 1941 | Türkçe işaretleri ilk 93’e yetmedi |
| Uğur Köken | Q4006864 | 12 | 1937 | Türkçe işaretleri ilk 93’e yetmedi |
| Nedim Günar | Q2480100 | 2 | 1932 | Türkçe işaretleri ilk 93’e yetmedi |
| Recep Adanır | Q7302343 | 10 | 1929 | Türkçe işaretleri ilk 93’e yetmedi |

### 6c. Ne yapılabilir (karar sizde)

1. **Önce 5. bölüm:** mevcut cevaplara tam ad ve belirsiz olmayan tek ad yazılışlarını bağlamak, yeni aday eklemekten daha çok oyuncuyu etkiler.
2. **İlk 30’dan teknik direktörler:** Şenol Güneş gibi adlar geçerli; ama sorunun ruhu “futbolcu” ise ayrı bir not ya da düşük öncelik isteyebilir.
3. **Maç verisi boşluğu:** 6b’deki son kuşak oyuncular (İrfan Can Kahveci, Okay Yokuşlu, Kaan Ayhan, Mert Müldür…) ancak maç sayısı ikinci bir kaynaktan (ör. TFF) eklenirse adil sıralanır. Bu bir veri kaynağı kararı, kod değişikliği gerektirir; şimdilik yapılmadı.
4. **Kadın milli takımı:** kapsam kararı. Wikidata verisi tek başına yetersiz.

---
Bu rapor pilot çıktılarından tek seferlik bir betikle üretildi. Pilot kodu, oyun verisi ve oyunun kendisi değişmedi. Sayfa görüntüleme API’sine istek yapılmadı.
