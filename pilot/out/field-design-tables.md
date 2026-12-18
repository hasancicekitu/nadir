# Saha tasarımı: dağıtım, süre ve kesinlik tabloları

Üretildi: 2026-12-18 — `node pilot/tools/field-design.mjs`. Varsayımlar (soft launch’ta ölçülecek): tasarım etkisi 1.3, uydurma adlarda yanlış alarm %10, döner adların %40’ine “biliyorum”.

## Alan başına alt bloklar

| Alan | Çapa | Alt blok 1 | Alt blok 2 | Alt blok 3 | Alt blok 4 | Alt blok 5 |
| --- | --- | --- | --- | --- | --- | --- |
| futbol-tr | 1 | 7 (1 uyd.) | 8 (1 uyd.) | 7 (1 uyd.) | 7 (1 uyd.) | 7 (1 uyd.) |
| sinema-guncel | 1 | 7 (1 uyd.) | 7 (1 uyd.) | 7 (1 uyd.) | 7 (1 uyd.) | 8 (1 uyd.) |
| muzik | 1 | 8 (1 uyd.) | 8 (1 uyd.) | 8 (1 uyd.) | 8 (1 uyd.) | 7 (1 uyd.) |
| tarih | 1 | 9 (1 uyd.) | 9 (1 uyd.) | 9 (1 uyd.) | 9 (1 uyd.) | 9 (1 uyd.) |
| yesilcam | 1 | 8 (1 uyd.) | 7 (1 uyd.) | 7 (1 uyd.) | 7 (1 uyd.) | 7 (1 uyd.) |
| internet | 0 | 4 (1 uyd.) | 4 (1 uyd.) | 3 (1 uyd.) | 3 (1 uyd.) | 3 (1 uyd.) |
| gundelik | 1 | 5 (1 uyd.) | 5 (1 uyd.) | 5 (1 uyd.) | 4 (1 uyd.) | 5 (1 uyd.) |

## Formlar (her form bir katılımcı grubunun gördüğü set)

| Form | FUT | SIN | MUZ | TAR | YES | INT | GUN | Tanıma maddesi | Uydurma | Doğrulama | Süre dk (alt / merkez / üst) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 16 [1,2] | 16 [1,5] | 16 [2,5] | 19 [4,5] | 16 [1,4] | 7 [2,4] | 11 [3,5] | 103 | 14 | 8 | 12.6 / 16.4 / 21.5 |
| 2 | 15 [1,3] | 15 [2,3] | 17 [3,4] | 19 [1,2] | 16 [1,5] | 7 [2,5] | 10 [4,5] | 101 | 14 | 8 | 12.5 / 16.2 / 21.3 |
| 3 | 15 [1,4] | 15 [2,4] | 16 [3,5] | 19 [1,3] | 15 [2,3] | 6 [3,4] | 11 [1,2] | 99 | 14 | 8 | 12.4 / 16.1 / 21.2 |
| 4 | 15 [1,5] | 16 [2,5] | 16 [4,5] | 19 [1,4] | 15 [2,4] | 6 [3,5] | 11 [1,3] | 100 | 14 | 8 | 12.4 / 16.2 / 21.2 |
| 5 | 16 [2,3] | 15 [3,4] | 17 [1,2] | 19 [1,5] | 15 [2,5] | 6 [4,5] | 10 [1,4] | 100 | 14 | 8 | 12.4 / 16.2 / 21.2 |
| 6 | 16 [2,4] | 16 [3,5] | 17 [1,3] | 19 [2,3] | 15 [3,4] | 8 [1,2] | 11 [1,5] | 104 | 14 | 8 | 12.6 / 16.4 / 21.5 |
| 7 | 16 [2,5] | 16 [4,5] | 17 [1,4] | 19 [2,4] | 15 [3,5] | 7 [1,3] | 11 [2,3] | 103 | 14 | 8 | 12.6 / 16.4 / 21.5 |
| 8 | 15 [3,4] | 15 [1,2] | 16 [1,5] | 19 [2,5] | 15 [4,5] | 7 [1,4] | 10 [2,4] | 99 | 14 | 8 | 12.4 / 16.1 / 21.2 |
| 9 | 15 [3,5] | 15 [1,3] | 17 [2,3] | 19 [3,4] | 16 [1,2] | 7 [1,5] | 11 [2,5] | 102 | 14 | 8 | 12.5 / 16.3 / 21.4 |
| 10 | 15 [4,5] | 15 [1,4] | 17 [2,4] | 19 [3,5] | 16 [1,3] | 7 [2,3] | 10 [3,4] | 101 | 14 | 8 | 12.5 / 16.2 / 21.3 |

## Ad başına kesinlik (adı gerçekten gören katılımcı sayısına göre)

Yarı genişlik, %95 Wilson aralığı, ± yüzde puan; tasarım etkisi dahil.

| Senaryo | Madde türü | Gören (18–24 / 18–20 / 21–24 / 25–34) | p=%50 (18–24 / 18–20 / 25–34) | p=%20 | p=%5 | p=%50, düzeltilmiş | Uydurma tabanından ayrılan en küçük tanıma | Tek ad yaş farkı (18–24 vs 25–34) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| alt | döner (%40) | 180 / 52 / 128 / 60 | 8.2 / 14.8 / 13.9 | 6.6 / 12.1 / 11.3 | 3.8 / 7.6 / 7 | 9.1 | +7.8 | 23.8 |
| alt | çapa (%100) | 450 / 130 / 320 / 150 | 5.2 / 9.6 / 9 | 4.2 / 7.8 / 7.2 | 2.3 / 4.5 / 4.2 | 5.8 | +4.9 | 15 |
| merkez | döner (%40) | 240 / 70 / 170 / 60 | 7.1 / 12.9 / 13.9 | 5.7 / 10.5 / 11.3 | 3.2 / 6.4 / 7 | 7.9 | +6.8 | 23 |
| merkez | çapa (%100) | 600 / 175 / 425 / 150 | 4.5 / 8.3 / 9 | 3.6 / 6.7 / 7.2 | 2 / 3.8 / 4.2 | 5 | +4.3 | 14.6 |
| ust | döner (%40) | 300 / 90 / 210 / 80 | 6.4 / 11.5 / 12.1 | 5.1 / 9.3 / 9.9 | 2.9 / 5.5 / 5.9 | 7.1 | +6.1 | 20.1 |
| ust | çapa (%100) | 750 / 225 / 525 / 200 | 4.1 / 7.4 / 7.8 | 3.3 / 5.9 / 6.3 | 1.8 / 3.4 / 3.6 | 4.6 | +3.8 | 12.7 |

## Serbest hatırlama ilk cevap payı (herkes her soruyu görür; %95 Wilson aralığı, %)

| Senaryo | pay %30 | %10 | %5 | %2 | %0,5 |
| --- | --- | --- | --- | --- | --- |
| alt | 25.41–35.03 | 7.27–13.61 | 3.16–7.83 | 0.97–4.09 | 0.13–1.96 |
| merkez | 26–34.33 | 7.58–13.08 | 3.36–7.39 | 1.06–3.73 | 0.15–1.67 |
| ust | 26.4–33.86 | 7.81–12.72 | 3.5–7.1 | 1.14–3.5 | 0.17–1.49 |

## Ön kayıt

| Dosya | SHA-256 |
| --- | --- |
| pilot/tools/recognition-sim.mjs | `096ae979431af7a4…` |
| pilot/out/recognition-sim.json | `5e5b9428bbde123c…` |
| pilot/out/recognition-features.json | `7dec6b89ba7292c9…` |
| pilot/tools/field-design.mjs | `4245fe4393107da9…` |
| pilot/tools/lib/field-forms.mjs | `b009fd5039e99893…` |
| pilot/review/calibration-review.json | `0abc4846f92d3ab6…` |

Madde listesi özeti: `3c8d39113832d388…`
