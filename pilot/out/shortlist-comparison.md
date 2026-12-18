# İnceleme listeleri: karşılaştırma

Üretildi: 2026-12-18T18:41:55.620Z.

|  | `yer-antik` | `spor-futbolcu` | `tarih-osmanli-kisi` |
| --- | --- | --- | --- |
| Mevcut cevap | 49 | 56 | 38 |
| Kaynaklarda bulunan varlık | 2.678 | 770 | 16.286 |
| Yeni aday | 2.285 | 714 | 2.370 |
| Kural gereği elenen | 87 | 2 | 34 |
| Bekleyen (yüksek / orta / düşük) | 423 / 931 / 844 | 507 / 198 / 7 | 0 / 2336 / 0 |
| Kabul / ret (insan) | 0 / 0 | 0 / 0 | 0 / 0 |
| İnceleme listesi | 100 | 100 | 100 |
| — sorunlu mevcut | 7 | 0 | 7 |
| — güçlü yeni | 68 | 93 | 68 |
| — belirsiz | 25 | 7 | 25 |
| Ad çakışması (öneriden çıkan) | 95 | 0 | 68 |
| Türkçe madde uzunluğu bilinen | 1021 / 2247 | 722 / 768 | 741 / 2374 |
| Editör sırası ↔ dil sayısı (Spearman) | 0,65 | 0,31 | 0,52 |
| Editör sırası ↔ Türkçe işaretler | 0,29 | 0,27 | 0,27 |
| Editör sırası ↔ inceleme önceliği | 0,48 | 0,29 | 0,3 |
| Eşleştirici dizini (önerilen tam liste) | 511 ms | 177 ms | 2.603 ms |

Spearman değerleri yalnızca mevcut cevaplar üzerinde ve tutarlılık kontrolüdür; editör sırası da doğrulanmamış bir tahmindir.

## Yöntem

- İnceleme önceliği = 0.35 × soruyla ilgi + 0.55 × Türkçe işaretler + 0.1 × dil sayısı.
- Soruyla ilgi = geçerlilik güveni × bant çarpanı, her açık şüphe için −0,15.
- Türkçe işaretler = mevcut olanların ağırlıklı ortalaması: Türkçe madde uzunluğu 0.35, Türkçe kategori 0.25, alana özgü bilgi 0.25, Nadir’in başka sorularında geçme 0.15.
- Liste: önce sorunlu mevcut cevaplar, sonra şüphesiz yeni adaylar (önceliğe göre), sonra en fazla 25 belirsiz aday (Türkçe işaretlere göre). Toplam en fazla 100.
- Sayfa görüntüleme kullanılmadı; Wikimedia Pageviews API’ye istek yapılmadı.

