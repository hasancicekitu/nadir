# Hedef kitle tanınırlığı: ölçüm ve simülasyon tabloları

Üretildi: 2026-12-18 — `node pilot/tools/recognition-sim.mjs` (çevrimdışı; girdi `pilot/out/recognition-features.json`, yoklama 2026-12-18).

Salt okuma. Bankada hiçbir değer değişmedi. “Önizleme” sütunları yalnız, onaylanmış bir yeniden kalibrasyonun bir insana sunacağı öneriyi gösterir; uygulanmadı.

Gençlik penceresi: 2012–2026 (2001–2012 doğumluların yaklaşık 8 yaşından beri izlediği yıllar). Ağırlıklar deneysel öncüllerdir.

## 1. Kaynak kapsamı (bağlanan cevaplar içinde)

| Soru | Tür | Cevap | Bağlı | Belirsiz | trwiki madde | 12 ay düzenleme | Instagram | X | TikTok | YouTube | Spotify | Takipçi anlık görüntüsü | Görüntü medyan yılı | Milli maç | Tarihli eser |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| spor-futbolcu | footballer | 56 | 56 | 0 | 56 | 0 | 27 | 16 | 0 | 1 | 0 | 13 | 2023 | 48 | 1 |
| spor-voleybol | athlete | 30 | 29 | 0 | 29 | 0 | 17 | 11 | 0 | 0 | 0 | 7 | 2023 | 0 | 0 |
| spor-hoca | coach | 37 | 37 | 1 | 37 | 0 | 11 | 3 | 0 | 0 | 0 | 3 | 2023 | 22 | 0 |
| sin-yesilcam | classic-actor | 47 | 46 | 2 | 46 | 0 | 7 | 2 | 1 | 0 | 3 | 2 | 2023 | 0 | 46 |
| sin-oyuncu | current-actor | 44 | 43 | 0 | 43 | 0 | 36 | 30 | 0 | 4 | 3 | 26 | 2023 | 0 | 40 |
| sin-komedyen | comedian | 36 | 34 | 1 | 34 | 0 | 17 | 14 | 1 | 2 | 1 | 13 | 2023 | 0 | 30 |
| muz-pop | musician | 51 | 50 | 0 | 50 | 0 | 47 | 45 | 16 | 41 | 49 | 45 | 2025 | 0 | 49 |
| muz-rap | musician | 39 | 34 | 2 | 30 | 0 | 31 | 22 | 5 | 27 | 31 | 28 | 2025 | 0 | 22 |
| muz-rock | musician | 42 | 34 | 1 | 34 | 0 | 22 | 21 | 2 | 14 | 28 | 21 | 2025 | 0 | 31 |
| tarih-osmanli-kisi | historical | 38 | 37 | 0 | 37 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | — | 0 | 0 |
| tarih-kurtulus | historical | 28 | 27 | 1 | 27 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | — | 0 | 0 |
| tarih-kadin | historical | 31 | 31 | 3 | 30 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | — | 0 | 1 |
| gun-gida | brand | 44 | 25 | 8 | 25 | 0 | 3 | 3 | 0 | 2 | 0 | 3 | 2021 | 0 | 0 |
| gun-giyim | brand | 36 | 19 | 2 | 13 | 0 | 6 | 14 | 0 | 1 | 0 | 12 | 2023 | 0 | 0 |
| gun-market | brand | 32 | 14 | 1 | 11 | 0 | 4 | 6 | 0 | 1 | 0 | 5 | 2023 | 0 | 0 |

## 2. Editör sırası, genel tanınırlık ve gençlik tanınırlığı (Spearman)

| Soru | Tür | Bağlı | Editör ~ gençlik | Editör ~ genel | Gençlik ~ genel | Ağırlık ±%50: medyan ρ | p05 ρ | Önizleme kademe değişimi (%50 karışım) | (yalnız gençlik) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| spor-futbolcu | footballer | 56/56 | -0.01 | 0.22 | 0.9 | 0.99 | 0.99 | 29 | 43 |
| spor-voleybol | athlete | 29/30 | 0.79 | 0.74 | 0.82 | 0.99 | 0.97 | 8 | 11 |
| spor-hoca | coach | 37/37 | 0.31 | 0.41 | 0.95 | 0.99 | 0.99 | 14 | 21 |
| sin-yesilcam | classic-actor | 46/47 | 0.57 | 0.54 | 0.98 | 1 | 0.99 | 15 | 24 |
| sin-oyuncu | current-actor | 43/44 | 0.21 | 0.6 | 0.65 | 0.99 | 0.96 | 25 | 30 |
| sin-komedyen | comedian | 34/36 | 0.32 | 0.54 | 0.41 | 0.99 | 0.96 | 12 | 21 |
| muz-pop | musician | 50/51 | 0.39 | 0.8 | 0.69 | 0.99 | 0.98 | 15 | 26 |
| muz-rap | musician | 34/39 | 0.39 | 0.57 | 0.82 | 0.99 | 0.98 | 14 | 21 |
| muz-rock | musician | 34/42 | 0.28 | 0.67 | 0.62 | 0.99 | 0.98 | 10 | 15 |
| tarih-osmanli-kisi | historical | 37/38 | 0.52 | 0.52 | 1 | 1 | 1 | 13 | 23 |
| tarih-kurtulus | historical | 27/28 | 0.59 | 0.59 | 1 | 1 | 1 | 6 | 11 |
| tarih-kadin | historical | 31/31 | 0.51 | 0.51 | 1 | 1 | 1 | 9 | 16 |

## 3. Hakan Şükür ve Arda Güler (spor-futbolcu)

| Cevap | Bugün % | Kademe | Editör sırası | Genel sıra | Gençlik sırası | L | C | G | S | M | Sitelink | trwiki bayt | 12 ay düzenleme | Milli maç | Milli dönem | Önizleme %50 | Önizleme gençlik |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hakan Şükür | 27.66 | Yüzey | 1 | 10 | 32 | 0.95 | 0.03 | 0 | 0.5 | 0.98 | 59 | — | — | 112 | 1993–2008 | 4.34 | 0.51 |
| Arda Güler | 12.46 | Resif | 2 | 8 | 13 | 0.98 | 1 | 0.62 | 0.64 | 0.29 | 67 | — | — | 38 | 2022–açık | 7.82 | 1.44 |
| Kenan Yıldız | 3.52 | Gece Yarısı | 6 | 20 | 27 | 0.76 | 1 | 0.53 | 0.5 | 0.16 | 47 | — | — | 31 | 2023–açık | 2.53 | 0.62 |
| Hakan Çalhanoğlu | 5.61 | Alacakaranlık | 4 | 2 | 3 | 0.95 | 1 | 0.98 | 0.5 | 0.96 | 59 | — | — | 108 | 2013–açık | 12.46 | 7.82 |
| Rüştü Reçber | 4.34 | Gece Yarısı | 5 | 12 | 34 | 0.91 | 0.06 | 0.02 | 0.1 | 1 | 56 | — | — | 120 | 1994–2012 | 1.95 | 0.47 |
| Lefter Küçükandonyadis | 2.21 | Gece Yarısı | 9 | 46 | 45 | 0.24 | 0 | 0 | — | 0.46 | 24 | — | — | 50 | 1948–1963 | 0.93 | 0.34 |
| Metin Oktay | 2.53 | Gece Yarısı | 8 | 50 | 51 | 0.19 | 0 | 0 | — | 0.21 | 23 | — | — | 36 | 1955–1968 | 0.88 | 0.3 |

Ağırlıklar ±%50 rastgele oynatıldığında (1.000 çekiliş) Arda Güler’in gençlik endeksi Hakan Şükür’ü geçme oranı: **100%**.

## Soru: spor-futbolcu (footballer)

Gençlik endeksinin editörden **daha yukarı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Abdülkerim Bardakcı | 0.28 | Hadal | 54 | 16 | 33 | 0.30 | 1.00 | 1.00 | 0.50 | — | 0.46 |
| Mehmet Topal | 0.35 | Hadal | 44 | 7 | 9 | 0.73 | 1.00 | 1.00 | 0.50 | 0.81 | 1.44 |
| Okan Buruk | 0.33 | Hadal | 46 | 12 | 13 | 0.52 | 1.00 | 1.00 | 0.50 | 0.57 | 0.71 |
| Orkun Kökçü | 0.28 | Hadal | 53 | 19 | 18 | 0.65 | 1.00 | 0.75 | 0.50 | 0.55 | 0.39 |
| Ozan Tufan | 0.38 | Hadal | 41 | 9 | 14 | 0.64 | 1.00 | 0.96 | 0.50 | — | 1.14 |
| Mert Günok | 0.29 | Hadal | 52 | 23 | 30 | 0.48 | 1.00 | 1.00 | 0.36 | 0.24 | 0.33 |

Gençlik endeksinin editörden **daha aşağı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Metin Oktay | 2.53 | Gece Yarısı | 8 | 51 | 50 | 0.19 | 0.00 | 0.00 | — | 0.21 | 0.88 |
| Lefter Küçükandonyadis | 2.21 | Gece Yarısı | 9 | 45 | 46 | 0.24 | 0.00 | 0.00 | — | 0.46 | 0.93 |
| Rıdvan Dilmen | 0.93 | Abis | 19 | 55 | 53 | 0.04 | 0.00 | 0.00 | 0.10 | 0.13 | 0.36 |
| Sergen Yalçın | 1.06 | Abis | 17 | 49 | 47 | 0.16 | 0.03 | 0.00 | 0.10 | 0.24 | 0.49 |
| Hakan Şükür | 27.66 | Yüzey | 1 | 32 | 10 | 0.95 | 0.03 | 0.00 | 0.50 | 0.98 | 4.34 |
| Metin Tekin | 0.79 | Abis | 22 | 53 | 56 | 0.00 | — | — | 0.10 | — | 0.34 |

## Soru: spor-voleybol (athlete)

Gençlik endeksinin editörden **daha yukarı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ayça Aykaç | 0.62 | Abis | 22 | 12 | 13 | 0.50 | 1.00 | 0.96 | 0.10 | — | 0.99 |
| Yasemin Güveli | 0.5 | Abis | 26 | 18 | 25 | 0.16 | — | — | 0.50 | — | 0.62 |
| Neriman Özsoy | 0.45 | Hadal | 28 | 20 | 12 | 0.64 | — | — | 0.10 | — | 0.52 |
| Simge Aköz | 1.44 | Abis | 12 | 6 | 10 | 0.64 | 1.00 | 1.00 | 0.50 | — | 2.1 |
| Hande Baladın | 2.1 | Gece Yarısı | 9 | 4 | 7 | 0.80 | 1.00 | 0.94 | 0.50 | — | 4.5 |
| Cansu Özbay | 1.83 | Abis | 10 | 5 | 8 | 0.75 | 1.00 | 0.96 | 0.50 | — | 2.44 |

Gençlik endeksinin editörden **daha aşağı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Saliha Şahin | 1.3 | Abis | 13 | 27 | 26 | 0.16 | — | — | 0.10 | — | 0.79 |
| Neslihan Demir | 2.91 | Gece Yarısı | 7 | 14 | 3 | 0.86 | — | — | 0.50 | — | 1.83 |
| Meliha İsmailoğlu | 2.44 | Gece Yarısı | 8 | 15 | 14 | 0.50 | — | — | 0.50 | — | 1.44 |
| Kübra Akman | 1.18 | Abis | 14 | 21 | 16 | 0.50 | — | — | 0.17 | — | 0.91 |
| Ebrar Karakurt | 14.84 | Resif | 2 | 7 | 6 | 0.89 | 1.00 | 0.85 | 0.50 | — | 6.02 |
| Naz Aydemir | 4.5 | Gece Yarısı | 5 | 9 | 5 | 0.80 | — | — | 0.67 | — | 3.55 |

## Soru: spor-hoca (coach)

Gençlik endeksinin editörden **daha yukarı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Kenan Koçak | 0.32 | Hadal | 37 | 6 | 16 | 0.26 | 1.00 | 1.00 | 0.10 | — | 1.05 |
| Emre Belözoğlu | 0.44 | Hadal | 29 | 2 | 2 | 0.99 | 1.00 | 1.00 | 0.50 | — | 2.38 |
| Volkan Demirel | 0.42 | Hadal | 30 | 3 | 4 | 0.94 | 1.00 | 1.00 | 0.50 | — | 2.04 |
| Özkan Sümer | 0.37 | Hadal | 33 | 12 | 20 | 0.33 | — | — | — | — | 0.68 |
| İsmail Kartal | 0.33 | Hadal | 36 | 17 | 13 | 0.72 | 0.00 | 0.00 | 0.50 | — | 0.51 |
| Ertuğrul Sağlam | 0.77 | Abis | 19 | 7 | 6 | 0.75 | 0.67 | 0.69 | 0.10 | — | 1.4 |

Gençlik endeksinin editörden **daha aşağı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Güvenç Kurtar | 0.96 | Abis | 16 | 35 | 36 | 0.08 | 0.00 | 0.00 | 0.10 | — | 0.57 |
| Hakan Kutlu | 0.83 | Abis | 18 | 36 | 34 | 0.03 | 0.02 | 0.00 | 0.10 | — | 0.46 |
| Ünal Karaman | 1.57 | Abis | 11 | 24 | 23 | 0.44 | 0.01 | 0.00 | 0.10 | — | 0.89 |
| Samet Aybaba | 1.26 | Abis | 13 | 26 | 24 | 0.38 | 0.00 | 0.00 | 0.50 | — | 0.77 |
| Mehmet Altıparmak | 0.68 | Abis | 21 | 34 | 32 | 0.08 | 0.02 | 0.00 | 0.10 | — | 0.41 |
| Mustafa Denizli | 8.53 | Alacakaranlık | 3 | 13 | 12 | 0.83 | 0.00 | 0.00 | 0.50 | — | 4.39 |

## Soru: sin-yesilcam (classic-actor)

Gençlik endeksinin editörden **daha yukarı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ferdi Tayfur | 0.35 | Hadal | 45 | 1 | 1 | 0.94 | 0.82 | 0.83 | — | 0.96 | 3.62 |
| Orhan Gencebay | 0.36 | Hadal | 44 | 10 | 11 | 0.78 | 0.06 | 0.02 | 0.10 | 0.84 | 0.81 |
| Zeki Müren | 0.38 | Hadal | 42 | 11 | 12 | 0.89 | 0.00 | 0.00 | — | 0.52 | 0.73 |
| Nebahat Çehre | 0.43 | Hadal | 38 | 19 | 17 | 0.91 | 0.00 | 0.00 | 0.50 | 0.11 | 0.61 |
| Yılmaz Güney | 1.09 | Abis | 17 | 3 | 6 | 1.00 | 0.00 | 0.00 | — | 0.98 | 3.03 |
| Emel Sayın | 0.37 | Hadal | 43 | 31 | 26 | 0.34 | 0.07 | 0.04 | 0.10 | 0.38 | 0.4 |

Gençlik endeksinin editörden **daha aşağı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hale Soygazi | 1.02 | Abis | 18 | 32 | 31 | 0.34 | 0.00 | 0.00 | 0.50 | 0.31 | 0.64 |
| Münir Özkul | 2.6 | Gece Yarısı | 8 | 20 | 21 | 0.62 | 0.00 | 0.00 | — | 0.58 | 1.48 |
| Ediz Hun | 1.36 | Abis | 14 | 26 | 23 | 0.46 | 0.20 | 0.20 | 0.10 | 0.31 | 1.09 |
| Belgin Doruk | 1.26 | Abis | 15 | 27 | 28 | 0.54 | 0.00 | 0.00 | — | 0.21 | 0.9 |
| Metin Akpınar | 0.81 | Abis | 22 | 34 | 32 | 0.23 | 0.02 | 0.00 | 0.10 | 0.42 | 0.56 |
| Göksel Arsoy | 0.64 | Abis | 27 | 39 | 36 | 0.19 | 0.02 | 0.00 | — | 0.16 | 0.5 |

## Soru: sin-oyuncu (current-actor)

Gençlik endeksinin editörden **daha yukarı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ata Demirer | 0.27 | Hadal | 41 | 4 | 20 | 0.07 | 1.00 | 1.00 | 1.00 | 0.83 | 1.24 |
| Şükrü Özyıldız | 0.26 | Hadal | 42 | 12 | 25 | 0.17 | 1.00 | 1.00 | 0.50 | 0.63 | 0.56 |
| Bergüzar Korel | 0.4 | Hadal | 30 | 7 | 4 | 0.79 | 1.00 | 1.00 | 0.50 | 0.17 | 0.87 |
| Birce Akalay | 0.3 | Hadal | 37 | 15 | 23 | 0.29 | 1.00 | 1.00 | 0.28 | 0.54 | 0.53 |
| Aras Bulut İynemli | 0.48 | Hadal | 26 | 8 | 13 | 0.62 | 1.00 | 1.00 | 0.52 | 0.37 | 1.03 |
| Barış Arduç | 0.34 | Hadal | 34 | 17 | 35 | 0.33 | 1.00 | 0.94 | 0.16 | 0.05 | 0.48 |

Gençlik endeksinin editörden **daha aşağı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Kenan İmirzalıoğlu | 8.36 | Alacakaranlık | 3 | 35 | 18 | 0.64 | 0.20 | 0.20 | 0.10 | 0.74 | 1.54 |
| Engin Altan Düzyatan | 2.33 | Gece Yarısı | 8 | 37 | 33 | 0.38 | 0.09 | 0.06 | 0.50 | 0.68 | 0.71 |
| Okan Yalabık | 0.71 | Abis | 19 | 42 | 32 | 0.45 | 0.17 | 0.15 | 0.00 | 0.79 | 0.35 |
| Engin Akyürek | 0.94 | Abis | 16 | 38 | 27 | 0.60 | 0.20 | 0.20 | 0.10 | 0.37 | 0.41 |
| Beren Saat | 14.17 | Resif | 2 | 23 | 8 | 1.00 | 0.25 | 0.25 | 0.36 | 0.54 | 3.39 |
| Binnur Kaya | 0.62 | Abis | 21 | 41 | 41 | 0.05 | 0.25 | 0.25 | 0.10 | 0.74 | 0.34 |

## Soru: sin-komedyen (comedian)

Gençlik endeksinin editörden **daha yukarı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Doğu Demirkol | 0.42 | Hadal | 29 | 4 | 25 | 0.15 | 1.00 | 0.75 | 0.50 | 0.24 | 1.79 |
| Kerem Alışık | 0.39 | Hadal | 30 | 14 | 16 | 0.73 | 0.20 | 0.20 | 0.50 | 0.09 | 0.64 |
| Eser Yenenler | 0.68 | Abis | 21 | 7 | 26 | 0.20 | — | — | 0.64 | — | 1.58 |
| Ozan Güven | 0.36 | Hadal | 32 | 18 | 10 | 0.88 | 0.30 | 0.31 | 0.10 | 0.52 | 0.42 |
| Güven Kıraç | 0.35 | Hadal | 33 | 19 | 15 | 0.44 | 0.09 | 0.06 | 0.50 | 0.97 | 0.37 |
| Mehmet Ali Erbil | 1.05 | Abis | 15 | 2 | 6 | 0.55 | 1.00 | 1.00 | 0.50 | 0.64 | 4.4 |

Gençlik endeksinin editörden **daha aşağı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Metin Akpınar | 1.79 | Abis | 10 | 32 | 22 | 0.36 | 0.02 | 0.00 | 0.10 | 0.84 | 0.83 |
| Levent Kırca | 1.41 | Abis | 12 | 31 | 17 | 0.55 | 0.04 | 0.00 | — | 0.24 | 0.72 |
| Müjdat Gezen | 1.15 | Abis | 14 | 29 | 13 | 0.55 | 0.11 | 0.08 | 0.10 | 0.64 | 0.68 |
| Kemal Sunal | 2.39 | Gece Yarısı | 8 | 22 | 4 | 0.94 | 0.00 | 0.00 | — | 1.00 | 1.41 |
| Zeki Alasya | 1.58 | Abis | 11 | 25 | 8 | 0.82 | 0.02 | 0.00 | — | 0.91 | 0.97 |
| Beyazıt Öztürk | 0.97 | Abis | 16 | 30 | 20 | 0.73 | 0.02 | 0.00 | 0.10 | 0.24 | 0.57 |

## Soru: muz-pop (musician)

Gençlik endeksinin editörden **daha yukarı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Melek Mosso | 0.32 | Hadal | 47 | 5 | 36 | 0.18 | — | — | 0.84 | — | 0.94 |
| Zeynep Bastık | 0.52 | Abis | 31 | 1 | 21 | 0.49 | 1.00 | 0.96 | 1.00 | 0.19 | 5.69 |
| Murat Dalkılıç | 0.31 | Hadal | 49 | 19 | 29 | 0.49 | 0.25 | 0.25 | 0.77 | 0.27 | 0.47 |
| Ferhat Göçer | 0.38 | Hadal | 41 | 12 | 24 | 0.42 | 0.45 | 0.47 | 0.78 | 0.65 | 0.72 |
| Mabel Matiz | 0.54 | Abis | 30 | 2 | 23 | 0.36 | 1.00 | 1.00 | 0.86 | 0.32 | 2.99 |
| Zerrin Özer | 0.47 | Hadal | 34 | 7 | 15 | 0.42 | 1.00 | 1.00 | 0.11 | 0.76 | 0.89 |

Gençlik endeksinin editörden **daha aşağı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ajda Pekkan | 7.93 | Alacakaranlık | 2 | 30 | 5 | 0.92 | 0.09 | 0.06 | 0.54 | 0.97 | 3.57 |
| Levent Yüksel | 0.89 | Abis | 19 | 45 | 45 | 0.18 | 0.02 | 0.00 | 0.50 | 0.19 | 0.5 |
| Nilüfer | 1.01 | Abis | 17 | 41 | 19 | 0.59 | 0.14 | 0.12 | 0.27 | 0.94 | 0.54 |
| Serdar Ortaç | 1.34 | Abis | 13 | 35 | 22 | 0.63 | 0.14 | 0.12 | 0.41 | 0.71 | 0.76 |
| Funda Arar | 0.69 | Abis | 24 | 44 | 32 | 0.49 | 0.17 | 0.15 | 0.22 | 0.41 | 0.44 |
| Mustafa Sandal | 3.57 | Gece Yarısı | 5 | 24 | 8 | 0.90 | 0.25 | 0.25 | 0.49 | 0.71 | 1.34 |

## Soru: muz-rap (musician)

Gençlik endeksinin editörden **daha yukarı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sefo | 0.31 | Hadal | 33 | 5 | 7 | 0.70 | — | — | 0.81 | — | 1.77 |
| Heijan | 0.33 | Hadal | 32 | 7 | 29 | 0.12 | — | — | 0.90 | — | 0.96 |
| Blok3 | 0.3 | Hadal | 34 | 16 | 17 | 0.45 | — | — | 0.42 | — | 0.44 |
| Anıl Piyancı | 0.44 | Hadal | 27 | 14 | 13 | 0.61 | 0.30 | 0.31 | 0.68 | 0.69 | 0.72 |
| Cakal | 0.56 | Abis | 23 | 11 | 15 | 0.45 | — | — | 0.58 | — | 0.88 |
| Massaka | 0.39 | Hadal | 30 | 18 | 22 | 0.45 | 0.30 | 0.31 | 0.62 | 0.05 | 0.46 |

Gençlik endeksinin editörden **daha aşağı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Joker | 1.04 | Abis | 14 | 31 | 27 | 0.26 | 0.11 | 0.08 | 0.50 | 0.38 | 0.51 |
| Uzi | 2.37 | Gece Yarısı | 8 | 21 | 21 | 0.61 | 0.30 | 0.11 | 0.54 | 0.05 | 1.56 |
| Fuat Ergin | 0.96 | Abis | 15 | 28 | 14 | 0.70 | 0.25 | 0.25 | 0.21 | 0.38 | 0.63 |
| Tepki | 0.63 | Abis | 21 | 34 | 34 | 0.05 | — | — | 0.10 | — | 0.39 |
| Dr. Fuchs | 0.67 | Abis | 20 | 32 | 30 | 0.12 | 0.25 | 0.25 | 0.08 | 0.38 | 0.4 |
| Server Uraz | 0.88 | Abis | 16 | 27 | 26 | 0.26 | 0.25 | 0.25 | 0.37 | 0.38 | 0.56 |

## Soru: muz-rock (musician)

Gençlik endeksinin editörden **daha yukarı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Aylin Aslım | 0.28 | Hadal | 33 | 9 | 13 | 0.70 | 0.07 | 0.04 | 0.94 | 0.40 | 0.48 |
| Adamlar | 0.37 | Hadal | 26 | 3 | 17 | 0.15 | 1.00 | 0.98 | 0.75 | 0.50 | 1.38 |
| Son Feci Bisiklet | 0.33 | Hadal | 29 | 8 | 28 | 0.15 | — | — | 0.58 | — | 0.56 |
| Cem Adrian | 0.53 | Abis | 19 | 4 | 8 | 0.77 | 0.30 | 0.31 | 1.00 | 0.83 | 1.55 |
| Hayko Cepkin | 0.5 | Abis | 20 | 5 | 6 | 0.85 | 0.25 | 0.25 | 1.00 | 0.70 | 0.95 |
| Ogün Sanlısoy | 0.27 | Hadal | 34 | 21 | 20 | 0.45 | 0.02 | 0.00 | 0.50 | 0.40 | 0.34 |

Gençlik endeksinin editörden **daha aşağı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Cem Karaca | 5.78 | Alacakaranlık | 2 | 24 | 4 | 0.94 | 0.01 | 0.00 | — | 0.88 | 2.01 |
| Barış Manço | 8.41 | Alacakaranlık | 1 | 22 | 2 | 1.00 | 0.00 | 0.00 | — | 1.00 | 3.41 |
| Vega | 0.76 | Abis | 15 | 32 | 29 | 0.30 | 0.01 | 0.00 | 0.10 | 0.08 | 0.42 |
| Kurban | 1.38 | Abis | 9 | 23 | 23 | 0.30 | 0.04 | 0.00 | 0.50 | 0.40 | 0.59 |
| Erkin Koray | 2.35 | Gece Yarısı | 5 | 18 | 9 | 0.85 | 0.01 | 0.00 | 0.42 | 0.97 | 1.25 |
| Mavi Sakal | 0.46 | Hadal | 22 | 34 | 30 | 0.05 | 0.02 | 0.00 | 0.10 | 0.25 | 0.29 |

## Soru: tarih-osmanli-kisi (historical)

Gençlik endeksinin editörden **daha yukarı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Nurbanu Sultan | 0.33 | Hadal | 35 | 10 | 10 | 0.76 | — | — | — | — | 0.89 |
| Hatice Turhan Sultan | 0.34 | Hadal | 34 | 14 | 14 | 0.64 | — | — | — | — | 0.57 |
| Namık Kemal | 0.39 | Hadal | 31 | 12 | 12 | 0.69 | — | — | — | — | 0.67 |
| Hadım Süleyman Paşa | 0.31 | Hadal | 37 | 24 | 24 | 0.36 | — | — | — | — | 0.34 |
| Fuzuli | 1.05 | Abis | 15 | 3 | 3 | 0.94 | — | — | — | — | 2.82 |
| Merzifonlu Kara Mustafa Paşa | 0.51 | Abis | 25 | 13 | 13 | 0.67 | — | — | — | — | 1.05 |

Gençlik endeksinin editörden **daha aşağı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Itri | 0.82 | Abis | 18 | 37 | 37 | 0.00 | — | — | — | — | 0.42 |
| Hezarfen Ahmed Çelebi | 1.77 | Abis | 10 | 26 | 26 | 0.31 | — | — | — | — | 1.26 |
| Lagari Hasan Çelebi | 1.57 | Abis | 11 | 27 | 27 | 0.28 | — | — | — | — | 1.14 |
| Matrakçı Nasuh | 1.4 | Abis | 12 | 28 | 28 | 0.24 | — | — | — | — | 0.96 |
| Nedim | 0.89 | Abis | 17 | 32 | 32 | 0.14 | — | — | — | — | 0.51 |
| Akşemseddin | 0.72 | Abis | 19 | 33 | 33 | 0.11 | — | — | — | — | 0.44 |

## Soru: tarih-kurtulus (historical)

Gençlik endeksinin editörden **daha yukarı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Mehmet Akif Ersoy | 0.53 | Abis | 25 | 4 | 4 | 0.88 | — | — | — | — | 1.84 |
| Nurettin Paşa | 0.7 | Abis | 21 | 8 | 8 | 0.73 | — | — | — | — | 1.31 |
| Çerkez Ethem | 0.62 | Abis | 23 | 14 | 14 | 0.52 | — | — | — | — | 0.8 |
| Kazım Özalp | 0.92 | Abis | 17 | 11 | 11 | 0.62 | — | — | — | — | 1 |
| Mürsel Bakü | 0.59 | Abis | 24 | 18 | 18 | 0.37 | — | — | — | — | 0.66 |
| Rauf Orbay | 1.63 | Abis | 11 | 7 | 7 | 0.77 | — | — | — | — | 2.93 |

Gençlik endeksinin editörden **daha aşağı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sütçü İmam | 2.47 | Gece Yarısı | 8 | 20 | 20 | 0.25 | — | — | — | — | 1.45 |
| Demirci Mehmet Efe | 0.86 | Abis | 18 | 27 | 27 | 0.00 | — | — | — | — | 0.59 |
| Şahin Bey | 2.11 | Gece Yarısı | 9 | 17 | 17 | 0.37 | — | — | — | — | 1.63 |
| Yörük Ali Efe | 1.09 | Abis | 15 | 22 | 22 | 0.13 | — | — | — | — | 0.75 |
| Refet Bele | 1.31 | Abis | 13 | 19 | 19 | 0.31 | — | — | — | — | 0.92 |
| Kara Fatma | 2.93 | Gece Yarısı | 7 | 12 | 12 | 0.58 | — | — | — | — | 2.47 |

## Soru: tarih-kadin (historical)

Gençlik endeksinin editörden **daha yukarı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Nakşidil Sultan | 0.52 | Abis | 26 | 11 | 11 | 0.67 | — | — | — | — | 0.79 |
| Mihrimah Sultan | 0.74 | Abis | 20 | 6 | 6 | 0.85 | — | — | — | — | 1.61 |
| Hatice Turhan Sultan | 0.69 | Abis | 21 | 7 | 7 | 0.80 | — | — | — | — | 1.29 |
| Halet Çambel | 0.65 | Abis | 22 | 10 | 10 | 0.70 | — | — | — | — | 1.07 |
| Fahrelnissa Zeid | 0.55 | Abis | 25 | 13 | 13 | 0.60 | — | — | — | — | 0.69 |
| Tomris Hatun | 1.61 | Abis | 11 | 2 | 2 | 0.97 | — | — | — | — | 6 |

Gençlik endeksinin editörden **daha aşağı** koyduğu cevaplar:

| Cevap | Bugün % | Kademe | Editör sırası | Gençlik sırası | Genel sıra | L | C | G | S | M | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Nene Hatun | 8.72 | Alacakaranlık | 3 | 22 | 22 | 0.30 | — | — | — | — | 2.89 |
| Kara Fatma | 4.49 | Gece Yarısı | 5 | 24 | 24 | 0.22 | — | — | — | — | 1.82 |
| Sabiha Sertel | 0.99 | Abis | 16 | 28 | 28 | 0.10 | — | — | — | — | 0.61 |
| Şerife Bacı | 0.91 | Abis | 17 | 29 | 29 | 0.05 | — | — | — | — | 0.58 |
| Safiye Ali | 1.43 | Abis | 12 | 20 | 20 | 0.35 | — | — | — | — | 0.99 |
| Afet İnan | 2.89 | Gece Yarısı | 7 | 14 | 14 | 0.55 | — | — | — | — | 2.09 |

## Tarihsel ya da kültürel önemi yüksek, gençlikte görünürlüğü düşük cevaplar

Ölçüt: sorunun içinde genel tanınırlık sırası ilk üçte birde, gençlik sırası alt yarıda (yalnız editör sırası ve kanıt karşılaştırması; hiçbir değer değişmedi).

| Soru | Cevap | Bugün % | Kademe | Editör sırası | Genel sıra | Gençlik sırası | Bağlı n | Önizleme %50 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| spor-futbolcu | Hakan Şükür | 27.66 | Yüzey | 1 | 10 | 32 | 56 | 4.34 |
| spor-futbolcu | Rüştü Reçber | 4.34 | Gece Yarısı | 5 | 12 | 34 | 56 | 1.95 |
| spor-futbolcu | Hamit Altıntop | 0.55 | Abis | 30 | 16 | 31 | 56 | 0.42 |
| sin-oyuncu | Beren Saat | 14.17 | Resif | 2 | 8 | 23 | 43 | 3.39 |
| sin-oyuncu | Tuba Büyüküstün | 2.78 | Gece Yarısı | 7 | 14 | 24 | 43 | 1.12 |
| sin-komedyen | Kemal Sunal | 2.39 | Gece Yarısı | 8 | 4 | 22 | 34 | 1.41 |
| sin-komedyen | Zeki Alasya | 1.58 | Abis | 11 | 8 | 25 | 34 | 0.97 |
| sin-komedyen | İlyas Salman | 1.27 | Abis | 13 | 9 | 26 | 34 | 0.77 |
| sin-komedyen | Ozan Güven | 0.36 | Hadal | 32 | 10 | 18 | 34 | 0.42 |
| muz-pop | Ajda Pekkan | 7.93 | Alacakaranlık | 2 | 5 | 30 | 50 | 3.57 |
| muz-pop | Candan Erçetin | 0.94 | Abis | 18 | 9 | 28 | 50 | 0.69 |
| muz-rock | Barış Manço | 8.41 | Alacakaranlık | 1 | 2 | 22 | 34 | 3.41 |
| muz-rock | Cem Karaca | 5.78 | Alacakaranlık | 2 | 4 | 24 | 34 | 2.01 |
| muz-rock | Erkin Koray | 2.35 | Gece Yarısı | 5 | 9 | 18 | 34 | 1.25 |

## Adaylar: kuyruk bütçesi (U) × inceleme sınırı duyarlılığı (spor-futbolcu, doğrulanmamış pilot havuzu)

Ölçek çapalardan (bankadaki 56 cevap) alınır ve donar: adayın yüzdeliği çapaların ham değerlerine göre hesaplanır. Çapalar değişmedi: evet (0 değişiklik).

**Uydurulan kalibrasyon başarısız:** ln(pop) = -0.199 + -0.059·gençlik; çapalarda Spearman -0.02. Bütün adaylar %0.78–%0.82 aralığına düşüyor. Editör değerleri ile gençlik sinyali uyuşmadığında, sinyal editör çapalarına göre kalibre edilemez; bağımsız kanıt (panel ya da oyuncu verisi) gerekir.

Aşağıdaki ızgara bu yüzden uydurma yerine **dilim eşlemesi** kullanır: adayın gençlik yüzdeliği çapalar içinde neyse, çapaların aynı yüzdelikteki değeri. Adayların %23’i Wikidata’ya göre “aktif” görünüyor; bitiş tarihi eksik kariyerler yüzünden bu oran şişkin.

| İnceleme sınırı | Sınır % | U % | Otomatik | İncelemeye | İndirim | Σ eklenen | Kademeler (Yüzey…Hadal) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| median | 0.59 | 2 | 667 | 38 | 0.009 | 2 | 0 / 0 / 0 / 0 / 0 / 667 |
| median | 0.59 | 5 | 667 | 38 | 0.022 | 5 | 0 / 0 / 0 / 0 / 0 / 667 |
| median | 0.59 | 10 | 667 | 38 | 0.045 | 10 | 0 / 0 / 0 / 0 / 0 / 667 |
| median | 0.59 | 20 | 667 | 38 | 0.09 | 20 | 0 / 0 / 0 / 0 / 0 / 667 |
| median | 0.59 | ∞ | 667 | 38 | 1 | 222.4 | 0 / 0 / 0 / 0 / 125 / 542 |
| p75 | 1.33 | 2 | 694 | 11 | 0.008 | 2 | 0 / 0 / 0 / 0 / 0 / 694 |
| p75 | 1.33 | 5 | 694 | 11 | 0.021 | 5 | 0 / 0 / 0 / 0 / 0 / 694 |
| p75 | 1.33 | 10 | 694 | 11 | 0.041 | 10 | 0 / 0 / 0 / 0 / 0 / 694 |
| p75 | 1.33 | 20 | 694 | 11 | 0.082 | 20 | 0 / 0 / 0 / 0 / 0 / 694 |
| p75 | 1.33 | ∞ | 694 | 11 | 1 | 243 | 0 / 0 / 0 / 0 / 152 / 542 |
| gece(2%) | 2 | 2 | 701 | 4 | 0.008 | 2 | 0 / 0 / 0 / 0 / 0 / 701 |
| gece(2%) | 2 | 5 | 701 | 4 | 0.02 | 5 | 0 / 0 / 0 / 0 / 0 / 701 |
| gece(2%) | 2 | 10 | 701 | 4 | 0.039 | 10 | 0 / 0 / 0 / 0 / 0 / 701 |
| gece(2%) | 2 | 20 | 701 | 4 | 0.079 | 20 | 0 / 0 / 0 / 0 / 0 / 701 |
| gece(2%) | 2 | ∞ | 701 | 4 | 1 | 253.9 | 0 / 0 / 0 / 0 / 159 / 542 |
| none | ∞ | 2 | 705 | 0 | 0.008 | 2 | 0 / 0 / 0 / 0 / 0 / 705 |
| none | ∞ | 5 | 705 | 0 | 0.019 | 5 | 0 / 0 / 0 / 0 / 0 / 705 |
| none | ∞ | 10 | 705 | 0 | 0.038 | 10 | 0 / 0 / 0 / 0 / 0 / 705 |
| none | ∞ | 20 | 705 | 0 | 0.076 | 20 | 0 / 0 / 0 / 0 / 0 / 705 |
| none | ∞ | ∞ | 705 | 0 | 1 | 263.1 | 0 / 0 / 0 / 4 / 159 / 542 |

Gençlik endeksi en yüksek 15 aday (bankada değil; kabul edilmedi):

| Aday | Bant | Aktif (Wikidata) | Milli maç | Sitelink | Gençlik endeksi | Çapa yüzdeliği | Dilim tahmini % | Uydurma tahmin % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hakan Balta | high | evet | — | 39 | 0.826 | 0.86 | 2.53 | 0.78 |
| Kaan Ayhan | medium | evet | — | 37 | 0.81 | 0.84 | 2.21 | 0.78 |
| Salih Özcan | medium | evet | — | 39 | 0.801 | 0.84 | 2.21 | 0.78 |
| İrfan Can Kahveci | medium | evet | — | 35 | 0.798 | 0.84 | 2.21 | 0.78 |
| Eren Albayrak | high | evet | — | 36 | 0.79 | 0.82 | 1.95 | 0.78 |
| Mevlüt Erdinç | high | evet | — | 33 | 0.779 | 0.80 | 1.75 | 0.78 |
| Cengiz Ünder | high | evet | 51 | 40 | 0.773 | 0.77 | 1.44 | 0.78 |
| Mert Müldür | medium | evet | — | 36 | 0.773 | 0.77 | 1.44 | 0.78 |
| Colin Kâzım-Richards | high | evet | — | 32 | 0.771 | 0.77 | 1.44 | 0.78 |
| Zeki Çelik | high | evet | 63 | 40 | 0.769 | 0.77 | 1.44 | 0.78 |
| Okay Yokuşlu | high | evet | — | 33 | 0.762 | 0.77 | 1.44 | 0.78 |
| Servet Çetin | high | evet | 59 | 31 | 0.746 | 0.71 | 1.14 | 0.78 |
| Semih Kaya | high | evet | — | 27 | 0.742 | 0.71 | 1.14 | 0.78 |
| Gökhan Töre | high | evet | — | 27 | 0.742 | 0.71 | 1.14 | 0.78 |
| İsmail Köybaşı | high | evet | — | 26 | 0.739 | 0.68 | 0.99 | 0.78 |
