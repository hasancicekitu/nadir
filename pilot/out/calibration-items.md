# Kalibrasyon paneli: taslak madde seti ve kesinlik tabloları

Üretildi: 2026-12-18 — `node pilot/tools/calibration-design.mjs` (tohum 1812).

**Salt okuma. Bu liste bir anket taslağıdır, bankaya eklenen bir şey değildir.** Aday adlar ve uydurma adlar sahaya çıkmadan önce bir kişi tarafından kontrol edilmelidir.

Toplam 235 madde. Tasarım: grup başına mevcut kademe başına 4 cevap (her kademeye eşit kota), sinyal katmanı başına 3 aday (üç üçte birlik + en üst %2 “zirve”), kişi gruplarında 4 uydurma ad. Katılımcı başına 80 madde.

| Grup | Öncelik | Serbest hatırlama sorusu | Mevcut | Aday (havuz) | Uydurma |
| --- | --- | --- | --- | --- | --- |
| Türk futbolu | 1 | Türk milli takımında oynamış bir futbolcu söyle. | 16 | 12 (689) | 4 |
| Güncel sinema ve dizi | 1 | Günümüz Türk dizi ya da film oyuncusu söyle. | 16 | 12 (789) | 4 |
| Müzik | 1 | Bir Türk pop şarkıcısı söyle. | 20 | 12 (176) | 4 |
| Tarihî kişiler | 1 | Padişah olmayan ünlü bir Osmanlı söyle. | 16 | 12 (2193) | 4 |
| İnternet kültürü | 2 | Bir Türk YouTuber’ı, yayıncı ya da sosyal medya fenomeni söyle. (yeni soru, bankada yok) | 0 | 12 (70) | 3 |
| Gündelik kültür | 2 | Bir Türk gıda ya da içecek markası söyle. | 20 | 0 (0) | 0 |
| Yeşilçam | 3 | Bir Yeşilçam oyuncusu söyle. | 16 | 12 (255) | 4 |
| Uluslararası spor | 3 | Yabancı bir sporcu söyle (her dal). (yeni soru, bankada yok) | 20 | 12 (8226) | 4 |

## Kesinlik: tanıma oranı (madde başına, %95 güven aralığı ±puan)

| Çekirdek yaş n | Madde başına gösterim | p=%50 | p=%20 | p=%5 |
| --- | --- | --- | --- | --- |
| 300 | 102 | 9.7 | 7.8 | 4.2 |
| 450 | 153 | 7.9 | 6.3 | 3.5 |
| 600 | 204 | 6.9 | 5.5 | 3 |
| 900 | 306 | 5.6 | 4.5 | 2.4 |
| 1200 | 408 | 4.9 | 3.9 | 2.1 |

## Kesinlik: serbest hatırlama ilk cevap payı (soru başına bütün çekirdek katılımcılar)

| Çekirdek n | pay %30 | %10 | %5 | %2 | %0,5 | %0,5’te beklenen kişi |
| --- | --- | --- | --- | --- | --- | --- |
| 300 | 5.2 | 3.4 | 2.5 | 1.6 | 0.8 | 1.5 |
| 450 | 4.2 | 2.8 | 2 | 1.3 | 0.7 | 2.3 |
| 600 | 3.7 | 2.4 | 1.7 | 1.1 | 0.6 | 3 |
| 900 | 3 | 2 | 1.4 | 0.9 | 0.5 | 4.5 |
| 1200 | 2.6 | 1.7 | 1.2 | 0.8 | 0.4 | 6 |

## Yaş grupları arasında saptanabilir en küçük tanıma farkı (%80 güç, puan)

| Çekirdek | Referans | Gösterim (çekirdek/referans) | Tek madde | 40 maddelik grup toplamı |
| --- | --- | --- | --- | --- |
| 300 | 150 | 102/51 | 24 | 3.8 |
| 450 | 150 | 153/51 | 22.6 | 3.6 |
| 600 | 200 | 204/68 | 19.6 | 3.1 |
| 900 | 300 | 306/102 | 16 | 2.5 |

## Ön kayıt (tahminler donduruldu)

| Dosya | SHA-256 |
| --- | --- |
| pilot/tools/recognition-sim.mjs | `096ae979431af7a4…` |
| pilot/out/recognition-sim.json | `5e5b9428bbde123c…` |
| pilot/out/recognition-features.json | `7dec6b89ba7292c9…` |
| pilot/tools/calibration-design.mjs | `08fdf75ca49d8517…` |

Madde listesi özeti: `b8c09a4459dd1281…`

## Türk futbolu (`futbol-tr`)

| Tür | Madde | Soru / katman | Bugün % | Kademe | Sitelink | Gençlik sırası | Genel sıra |
| --- | --- | --- | --- | --- | --- | --- | --- |
| mevcut | Hakan Şükür | spor-futbolcu | 27.66 | Yüzey | 59 | 32 | 10 |
| mevcut | Arda Güler | spor-futbolcu | 12.46 | Resif | 67 | 13 | 8 |
| mevcut | Hakan Çalhanoğlu | spor-futbolcu | 5.61 | Alacakaranlık | 59 | 3 | 2 |
| mevcut | Arda Turan | spor-futbolcu | 7.82 | Alacakaranlık | 72 | 1 | 1 |
| mevcut | Metin Oktay | spor-futbolcu | 2.53 | Gece Yarısı | 23 | 51 | 50 |
| mevcut | Emre Belözoğlu | spor-futbolcu | 2.95 | Gece Yarısı | 52 | 4 | 4 |
| mevcut | Rüştü Reçber | spor-futbolcu | 4.34 | Gece Yarısı | 56 | 34 | 12 |
| mevcut | Kenan Yıldız | spor-futbolcu | 3.52 | Gece Yarısı | 47 | 27 | 20 |
| mevcut | Burak Yılmaz | spor-futbolcu | 0.65 | Abis | 52 | 2 | 5 |
| mevcut | Bülent Korkmaz | spor-futbolcu | 1.44 | Abis | 30 | 39 | 39 |
| mevcut | Tanju Çolak | spor-futbolcu | 0.99 | Abis | 29 | 47 | 45 |
| mevcut | Alpay Özalan | spor-futbolcu | 1.58 | Abis | 52 | 33 | 19 |
| mevcut | Ferdi Kadıoğlu | spor-futbolcu | 0.46 | Hadal | 34 | 30 | 34 |
| mevcut | Turgay Şeren | spor-futbolcu | 0.31 | Hadal | 23 | 46 | 48 |
| mevcut | Okan Buruk | spor-futbolcu | 0.33 | Hadal | 35 | 12 | 13 |
| mevcut | Mert Günok | spor-futbolcu | 0.29 | Hadal | 34 | 23 | 30 |
| aday | Yaşar Mumcuoğlu | düşük | — | — | 4 | — | — |
| aday | Seracettin Kırklar | düşük | — | — | 1 | — | — |
| aday | Altay Yavuzaslan | düşük | — | — | 2 | — | — |
| aday | Nedim Kaleci | orta | — | — | 7 | — | — |
| aday | Şenol Birol | orta | — | — | 7 | — | — |
| aday | Metin Kurt | orta | — | — | 8 | — | — |
| aday | Akgün Kaçmaz | yüksek | — | — | 16 | — | — |
| aday | Servet Çetin | yüksek | — | — | 31 | — | — |
| aday | Taylan Antalyalı | yüksek | — | — | 21 | — | — |
| aday | Mert Müldür | zirve | — | — | 36 | — | — |
| aday | Ozan Kabak | zirve | — | — | 36 | — | — |
| aday | Salih Özcan | zirve | — | — | 39 | — | — |
| uydurma | Ayfer Kovi | — | — | — | — | — | — |
| uydurma | Salim Tucaltan | — | — | — | — | — | — |
| uydurma | Zeynel Keskindemir | — | — | — | — | — | — |
| uydurma | Saim Ülük | — | — | — | — | — | — |

## Güncel sinema ve dizi (`sinema-guncel`)

| Tür | Madde | Soru / katman | Bugün % | Kademe | Sitelink | Gençlik sırası | Genel sıra |
| --- | --- | --- | --- | --- | --- | --- | --- |
| mevcut | Kıvanç Tatlıtuğ | sin-oyuncu | 34.91 | Yüzey | 47 | 18 | 9 |
| mevcut | Beren Saat | sin-oyuncu | 14.17 | Resif | 55 | 23 | 8 |
| mevcut | Kenan İmirzalıoğlu | sin-oyuncu | 8.36 | Alacakaranlık | 33 | 35 | 18 |
| mevcut | Haluk Bilginer | sin-oyuncu | 5.75 | Alacakaranlık | 48 | 10 | 1 |
| mevcut | Tuba Büyüküstün | sin-oyuncu | 2.78 | Gece Yarısı | 42 | 24 | 14 |
| mevcut | Çağatay Ulusoy | sin-oyuncu | 2 | Gece Yarısı | 35 | 1 | 3 |
| mevcut | Engin Altan Düzyatan | sin-oyuncu | 2.33 | Gece Yarısı | 23 | 37 | 33 |
| mevcut | Halit Ergenç | sin-oyuncu | 3.39 | Gece Yarısı | 42 | 11 | 2 |
| mevcut | Engin Akyürek | sin-oyuncu | 0.94 | Abis | 30 | 38 | 27 |
| mevcut | Fahriye Evcen | sin-oyuncu | 0.53 | Abis | 45 | 25 | 15 |
| mevcut | Özge Özpirinçci | sin-oyuncu | 0.56 | Abis | 18 | 27 | 38 |
| mevcut | Nejat İşler | sin-oyuncu | 0.87 | Abis | 18 | 9 | 16 |
| mevcut | Bergüzar Korel | sin-oyuncu | 0.4 | Hadal | 40 | 7 | 4 |
| mevcut | Cansu Dere | sin-oyuncu | 0.31 | Hadal | 35 | 36 | 24 |
| mevcut | Fatih Artman | sin-oyuncu | 0.41 | Hadal | 8 | 14 | 37 |
| mevcut | Barış Arduç | sin-oyuncu | 0.34 | Hadal | 22 | 17 | 35 |
| aday | Isabella Damla Güvenilir | düşük | — | — | 5 | — | — |
| aday | Onur Buldu | düşük | — | — | 3 | — | — |
| aday | Gözde Kaya | düşük | — | — | 5 | — | — |
| aday | Serra Arıtürk | orta | — | — | 7 | — | — |
| aday | Emre Kıvılcım | orta | — | — | 9 | — | — |
| aday | Naz Göktan | orta | — | — | 5 | — | — |
| aday | Burcu Esmersoy | yüksek | — | — | 10 | — | — |
| aday | Nazan Eckes | yüksek | — | — | 14 | — | — |
| aday | Furkan Andıç | yüksek | — | — | 17 | — | — |
| aday | Nur Fettahoğlu | zirve | — | — | 35 | — | — |
| aday | Deniz Çakır | zirve | — | — | 24 | — | — |
| aday | Özge Gürel | zirve | — | — | 27 | — | — |
| uydurma | Toygan Kavruk | — | — | — | — | — | — |
| uydurma | Tansel Seğmen | — | — | — | — | — | — |
| uydurma | Diren Krause | — | — | — | — | — | — |
| uydurma | Jamie Güngör | — | — | — | — | — | — |

## Müzik (`muzik`)

| Tür | Madde | Soru / katman | Bugün % | Kademe | Sitelink | Gençlik sırası | Genel sıra |
| --- | --- | --- | --- | --- | --- | --- | --- |
| mevcut | Ceza | muz-rap | 35.39 | Yüzey | 23 | 8 | 4 |
| mevcut | Tarkan | muz-pop | 28.06 | Yüzey | — | — | — |
| mevcut | Sagopa Kajmer | muz-rap | 14.37 | Resif | 16 | 1 | 1 |
| mevcut | Sezen Aksu | muz-pop | 12.64 | Resif | 53 | 13 | 1 |
| mevcut | Hadise | muz-pop | 5.69 | Alacakaranlık | 48 | 9 | 3 |
| mevcut | Ben Fero | muz-rap | 5.83 | Alacakaranlık | 8 | 10 | 10 |
| mevcut | Ajda Pekkan | muz-pop | 7.93 | Alacakaranlık | 37 | 30 | 5 |
| mevcut | Ezhel | muz-rap | 8.48 | Alacakaranlık | 14 | 9 | 8 |
| mevcut | Şanışer | muz-rap | 4.36 | Gece Yarısı | 9 | 13 | 9 |
| mevcut | Kenan Doğulu | muz-pop | 2.99 | Gece Yarısı | 22 | 20 | 17 |
| mevcut | Hande Yener | muz-pop | 2.56 | Gece Yarısı | 80 | 8 | 2 |
| mevcut | Sertab Erener | muz-pop | 4.4 | Gece Yarısı | 59 | 17 | 4 |
| mevcut | Server Uraz | muz-rap | 0.88 | Abis | 3 | 27 | 26 |
| mevcut | Dr. Fuchs | muz-rap | 0.67 | Abis | 2 | 32 | 30 |
| mevcut | Kolera | muz-rap | 0.82 | Abis | 5 | 25 | 12 |
| mevcut | Zeynep Bastık | muz-pop | 0.52 | Abis | 13 | 1 | 21 |
| mevcut | Kalben | muz-pop | 0.31 | Hadal | 7 | 27 | 46 |
| mevcut | Eypio | muz-rap | 0.48 | Hadal | 4 | 23 | 20 |
| mevcut | Mode XL | muz-rap | 0.37 | Hadal | — | — | — |
| mevcut | Petek Dinçöz | muz-pop | 0.37 | Hadal | 9 | 47 | 42 |
| aday | Nonna Bella | düşük | — | — | 3 | — | — |
| aday | Kamufle | düşük | — | — | 4 | — | — |
| aday | Bilge Kösebalaban | düşük | — | — | 3 | — | — |
| aday | Mehmet Seyitoğlu | orta | — | — | 4 | — | — |
| aday | Arzu Şahin | orta | — | — | 7 | — | — |
| aday | Emir | orta | — | — | 6 | — | — |
| aday | Çağla Akalın | yüksek | — | — | 9 | — | — |
| aday | Harun Tekin | yüksek | — | — | 10 | — | — |
| aday | Tuğba Ekinci | yüksek | — | — | 8 | — | — |
| aday | Tuvana Türkay | zirve | — | — | 19 | — | — |
| aday | Emina Sandal | zirve | — | — | 48 | — | — |
| aday | Helin Bölek | zirve | — | — | 16 | — | — |
| uydurma | Resul Krause | — | — | — | — | — | — |
| uydurma | Lil Karça | — | — | — | — | — | — |
| uydurma | Eren Özçelik | — | — | — | — | — | — |
| uydurma | Asuman Norda | — | — | — | — | — | — |

## Tarihî kişiler (`tarih`)

| Tür | Madde | Soru / katman | Bugün % | Kademe | Sitelink | Gençlik sırası | Genel sıra |
| --- | --- | --- | --- | --- | --- | --- | --- |
| mevcut | Mimar Sinan | tarih-osmanli-kisi | 35.49 | Yüzey | 140 | 1 | 1 |
| mevcut | Piri Reis | tarih-osmanli-kisi | 14.41 | Resif | 62 | 6 | 6 |
| mevcut | Barbaros Hayreddin Paşa | tarih-osmanli-kisi | 8.51 | Alacakaranlık | 79 | 4 | 4 |
| mevcut | Evliya Çelebi | tarih-osmanli-kisi | 5.85 | Alacakaranlık | 64 | 5 | 5 |
| mevcut | Pargalı İbrahim Paşa | tarih-osmanli-kisi | 2.82 | Gece Yarısı | 49 | 8 | 8 |
| mevcut | Hürrem Sultan | tarih-osmanli-kisi | 4.38 | Gece Yarısı | 87 | 2 | 2 |
| mevcut | Katip Çelebi | tarih-osmanli-kisi | 2.04 | Gece Yarısı | 37 | 15 | 15 |
| mevcut | Sokullu Mehmed Paşa | tarih-osmanli-kisi | 2.37 | Gece Yarısı | 46 | 11 | 11 |
| mevcut | Merzifonlu Kara Mustafa Paşa | tarih-osmanli-kisi | 0.51 | Abis | 44 | 13 | 13 |
| mevcut | Seydi Ali Reis | tarih-osmanli-kisi | 0.54 | Abis | 16 | 34 | 34 |
| mevcut | Turgut Reis | tarih-osmanli-kisi | 1.26 | Abis | 37 | 16 | 16 |
| mevcut | Mihrimah Sultan | tarih-osmanli-kisi | 1.14 | Abis | 48 | 9 | 9 |
| mevcut | Hatice Turhan Sultan | tarih-osmanli-kisi | 0.34 | Hadal | 43 | 14 | 14 |
| mevcut | Tiryaki Hasan Paşa | tarih-osmanli-kisi | 0.32 | Hadal | 8 | 36 | 36 |
| mevcut | Nevşehirli Damat İbrahim Paşa | tarih-osmanli-kisi | 0.46 | Hadal | 20 | 30 | 30 |
| mevcut | Nurbanu Sultan | tarih-osmanli-kisi | 0.33 | Hadal | 48 | 10 | 10 |
| aday | Mehmet Ali | düşük | — | — | 6 | — | — |
| aday | Meliha Ulaş | düşük | — | — | 6 | — | — |
| aday | Emir Adil Bey | düşük | — | — | 5 | — | — |
| aday | Naîmâ | orta | — | — | 13 | — | — |
| aday | Şahin Kolonya | orta | — | — | 8 | — | — |
| aday | Cafer Çağatay | orta | — | — | 9 | — | — |
| aday | Fevzi Selu | yüksek | — | — | 16 | — | — |
| aday | Koca Mehmed Nizâmüddin Paşa | yüksek | — | — | 14 | — | — |
| aday | Lala Mustafa Paşa | yüksek | — | — | 36 | — | — |
| aday | Tepedelenli Ali Paşa | zirve | — | — | 44 | — | — |
| aday | Eleftherios Venizelos | zirve | — | — | 66 | — | — |
| aday | Andranik Ozanyan | zirve | — | — | 48 | — | — |
| uydurma | Minas Koval | — | — | — | — | — | — |
| uydurma | Caleb Hintliyan | — | — | — | — | — | — |
| uydurma | Hüsamettin Ruacan | — | — | — | — | — | — |
| uydurma | Panagiotis Uzsoy | — | — | — | — | — | — |

## İnternet kültürü (`internet`)

| Tür | Madde | Soru / katman | Bugün % | Kademe | Sitelink | Gençlik sırası | Genel sıra |
| --- | --- | --- | --- | --- | --- | --- | --- |
| aday | Emre Uçar | düşük | — | — | 0 | — | — |
| aday | Sabri Can Onay Yontar | düşük | — | — | 0 | — | — |
| aday | Aytuğ Ergen | düşük | — | — | 0 | — | — |
| aday | Gökmen Dereli | orta | — | — | 0 | — | — |
| aday | Deniz Bağdaş | orta | — | — | 0 | — | — |
| aday | Tolunay Ören | orta | — | — | 0 | — | — |
| aday | Tuba Geçkil | yüksek | — | — | 1 | — | — |
| aday | Melodi Kızılgün | yüksek | — | — | 1 | — | — |
| aday | Cemal Can Canseven | yüksek | — | — | 1 | — | — |
| aday | Gizem Güven | zirve | — | — | 4 | — | — |
| aday | Jahrein | zirve | — | — | 7 | — | — |
| aday | Cem Korkmaz | zirve | — | — | 4 | — | — |
| uydurma | Şeyda Özyurt | — | — | — | — | — | — |
| uydurma | Selen Ergen | — | — | — | — | — | — |
| uydurma | Aytuğ Taygur | — | — | — | — | — | — |

## Gündelik kültür (`gundelik`)

| Tür | Madde | Soru / katman | Bugün % | Kademe | Sitelink | Gençlik sırası | Genel sıra |
| --- | --- | --- | --- | --- | --- | --- | --- |
| mevcut | BİM | gun-market | 36.24 | Yüzey | 12 | — | — |
| mevcut | Ülker | gun-gida | 34.91 | Yüzey | 32 | — | — |
| mevcut | Eti | gun-gida | 14.17 | Resif | 3 | — | — |
| mevcut | A101 | gun-market | 14.72 | Resif | 5 | — | — |
| mevcut | ŞOK | gun-market | 5.97 | Alacakaranlık | 3 | — | — |
| mevcut | Torku | gun-gida | 8.36 | Alacakaranlık | 2 | — | — |
| mevcut | Migros | gun-market | 8.68 | Alacakaranlık | — | — | — |
| mevcut | Pınar | gun-gida | 5.75 | Alacakaranlık | 8 | — | — |
| mevcut | Sütaş | gun-gida | 4.3 | Gece Yarısı | 3 | — | — |
| mevcut | Happy Center | gun-market | 2.08 | Gece Yarısı | — | — | — |
| mevcut | File | gun-market | 2.88 | Gece Yarısı | — | — | — |
| mevcut | Macrocenter | gun-market | 2.42 | Gece Yarısı | 1 | — | — |
| mevcut | Dimes | gun-gida | 0.71 | Abis | 1 | — | — |
| mevcut | Komili | gun-gida | 1.03 | Abis | — | — | — |
| mevcut | Tansaş | gun-market | 0.78 | Abis | 2 | — | — |
| mevcut | Kızılay | gun-gida | 1.74 | Abis | 17 | — | — |
| mevcut | Makromarket | gun-market | 0.47 | Hadal | — | — | — |
| mevcut | Fiskobirlik | gun-gida | 0.33 | Hadal | — | — | — |
| mevcut | Banvit | gun-gida | 0.4 | Hadal | 4 | — | — |
| mevcut | Sek | gun-gida | 0.48 | Hadal | 4 | — | — |

## Yeşilçam (`yesilcam`)

| Tür | Madde | Soru / katman | Bugün % | Kademe | Sitelink | Gençlik sırası | Genel sıra |
| --- | --- | --- | --- | --- | --- | --- | --- |
| mevcut | Kemal Sunal | sin-yesilcam | 28.41 | Yüzey | 24 | 7 | 9 |
| mevcut | Türkan Şoray | sin-yesilcam | 12.8 | Resif | 34 | 4 | 4 |
| mevcut | Tarık Akan | sin-yesilcam | 8.03 | Alacakaranlık | 24 | 5 | 5 |
| mevcut | Cüneyt Arkın | sin-yesilcam | 5.77 | Alacakaranlık | 33 | 2 | 2 |
| mevcut | Fatma Girik | sin-yesilcam | 2.01 | Gece Yarısı | 23 | 9 | 8 |
| mevcut | Kadir İnanır | sin-yesilcam | 4.46 | Gece Yarısı | 18 | 8 | 7 |
| mevcut | Hülya Koçyiğit | sin-yesilcam | 3.62 | Gece Yarısı | 19 | 13 | 15 |
| mevcut | Şener Şen | sin-yesilcam | 3.03 | Gece Yarısı | 16 | 15 | 14 |
| mevcut | Halit Akçatepe | sin-yesilcam | 0.9 | Abis | 21 | 14 | 10 |
| mevcut | Zeki Alasya | sin-yesilcam | 0.85 | Abis | 16 | 22 | 18 |
| mevcut | Öztürk Serengil | sin-yesilcam | 0.59 | Abis | 8 | 40 | 41 |
| mevcut | Cahit Irgat | sin-yesilcam | 0.52 | Abis | 6 | 38 | 39 |
| mevcut | İzzet Günay | sin-yesilcam | 0.47 | Hadal | 12 | 35 | 34 |
| mevcut | Nebahat Çehre | sin-yesilcam | 0.43 | Hadal | 29 | 19 | 17 |
| mevcut | Perihan Savaş | sin-yesilcam | 0.49 | Hadal | 13 | 24 | 24 |
| mevcut | Pakize Suda | sin-yesilcam | 0.33 | Hadal | — | — | — |
| aday | Aynur Aydan | düşük | — | — | 3 | — | — |
| aday | Hasan Ceylan | düşük | — | — | 3 | — | — |
| aday | Şirin Devrim | düşük | — | — | 3 | — | — |
| aday | Halide Pişkin | orta | — | — | 6 | — | — |
| aday | Kadir Savun | orta | — | — | 4 | — | — |
| aday | Leman Çıdamlı | orta | — | — | 6 | — | — |
| aday | Tamer Balcı | yüksek | — | — | 9 | — | — |
| aday | Esin Engin | yüksek | — | — | 15 | — | — |
| aday | Lale Oraloğlu | yüksek | — | — | 12 | — | — |
| aday | Çolpan İlhan | zirve | — | — | 15 | — | — |
| aday | Ayşe Nene | zirve | — | — | 16 | — | — |
| aday | Dario Moreno | zirve | — | — | 20 | — | — |
| uydurma | Kayhan Aydan | — | — | — | — | — | — |
| uydurma | Reşit Azeroğlu | — | — | — | — | — | — |
| uydurma | İnci Ertok | — | — | — | — | — | — |
| uydurma | Ülkü Çelikyan | — | — | — | — | — | — |

## Uluslararası spor (`spor-uluslararasi`)

| Tür | Madde | Soru / katman | Bugün % | Kademe | Sitelink | Gençlik sırası | Genel sıra |
| --- | --- | --- | --- | --- | --- | --- | --- |
| mevcut | Hidayet Türkoğlu | spor-nba | 31.65 | Yüzey | — | — | — |
| mevcut | Yusuf Dikeç | spor-olimpiyat | 22.85 | Yüzey | — | — | — |
| mevcut | Alperen Şengün | spor-nba | 25.32 | Yüzey | — | — | — |
| mevcut | Naim Süleymanoğlu | spor-olimpiyat | 32.64 | Yüzey | — | — | — |
| mevcut | Mehmet Okur | spor-nba | 18.99 | Resif | — | — | — |
| mevcut | Halil Mutlu | spor-olimpiyat | 5.38 | Alacakaranlık | — | — | — |
| mevcut | Mete Gazoz | spor-olimpiyat | 7.82 | Alacakaranlık | — | — | — |
| mevcut | Enes Kanter | spor-nba | 5.22 | Alacakaranlık | — | — | — |
| mevcut | Rıza Kayaalp | spor-olimpiyat | 2.6 | Gece Yarısı | — | — | — |
| mevcut | Hamza Yerlikaya | spor-olimpiyat | 4.02 | Gece Yarısı | — | — | — |
| mevcut | Ersan İlyasova | spor-nba | 2.52 | Gece Yarısı | — | — | — |
| mevcut | Busenaz Sürmeneli | spor-olimpiyat | 2.18 | Gece Yarısı | — | — | — |
| mevcut | Celal Atik | spor-olimpiyat | 0.52 | Abis | — | — | — |
| mevcut | Elvan Abeylegesse | spor-olimpiyat | 1.29 | Abis | — | — | — |
| mevcut | Gazanfer Bilge | spor-olimpiyat | 0.71 | Abis | — | — | — |
| mevcut | Hasan Gemici | spor-olimpiyat | 0.58 | Abis | — | — | — |
| mevcut | Hatice Akbaş | spor-olimpiyat | 0.44 | Hadal | — | — | — |
| mevcut | Yaşar Erkan | spor-olimpiyat | 0.49 | Hadal | — | — | — |
| mevcut | Ferhat Arıcan | spor-olimpiyat | 0.42 | Hadal | — | — | — |
| mevcut | Hüseyin Akbaş | spor-olimpiyat | 0.39 | Hadal | — | — | — |
| aday | Paweł Dawidowicz | düşük | — | — | 29 | — | — |
| aday | Roberto Jiménez Gago | düşük | — | — | 29 | — | — |
| aday | Mikael Nilsson (1978 doğumlu futbolcu) | düşük | — | — | 29 | — | — |
| aday | Sander Boschker | orta | — | — | 36 | — | — |
| aday | Avdija Vršajević | orta | — | — | 31 | — | — |
| aday | Dušan Basta | orta | — | — | 30 | — | — |
| aday | Rie Yamaki | yüksek | — | — | 39 | — | — |
| aday | Harry Kewell | yüksek | — | — | 50 | — | — |
| aday | Masahiro Ando | yüksek | — | — | 50 | — | — |
| aday | Éric Cantona | zirve | — | — | 81 | — | — |
| aday | Luís Figo | zirve | — | — | 80 | — | — |
| aday | Diego Costa | zirve | — | — | 73 | — | — |
| uydurma | Egor Niedermeier | — | — | — | — | — | — |
| uydurma | Meghann Zaki | — | — | — | — | — | — |
| uydurma | Philip Kawahara | — | — | — | — | — | — |
| uydurma | Ivor Morrison | — | — | — | — | — | — |
