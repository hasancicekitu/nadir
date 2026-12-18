# Kapalı listeler: tamlık bulguları ve otomasyon sınıflandırması

Hazırlandı: 2026-12-18. **Salt okuma:**

- Bankaya cevap eklenmedi.
- Üretim dosyası ve kaynak dosyası değişmedi.
- A+B ve 16 yazım değişiklikleri olduğu gibi duruyor.

Ham karşılaştırma tablosu `closed-lists-audit.md` (araç çıktısı) dosyasında; bu belge onun yorumu.

**Araç:**

- `pilot/tools/closed-audit.mjs` + `pilot/specs/closed-lists.mjs`.
- Soru başına kod yok: 29 kapalı sorunun her biri tek bir bildirimsel kayıt (kaynak sorgusu + ad temizliği + not).
- Kaynak üyeleri bankaya oyunun kendi eşleştiricisiyle bağlanıyor.
- Ağ: yalnız Wikidata Query Service, önbellekli (~30 sorgu). Sayfa görüntüleme yok.

## 1. Sonuç tablosu

| Soru | Banka | Durum | Gerçek bulgu | Otomasyon |
| --- | --- | --- | --- | --- |
| `il-herhangi` | 81 | Wikidata ile birebir | — | Tam |
| `il-k`, `il-b` | 13, 10 | Birebir (il listesinden türetildi) | — | Tam |
| `il-plaka` | 20 | Birebir (plaka kodu P395) | — | Tam |
| `il-buyuksehir` | 30 | Birebir | — | Tam |
| `il-sinir` | 15 | Birebir | — | Kısmi (komşuluk verisi tutarsız girilebilir) |
| `il-kiyi` | 10 | Birebir | — | Kısmi (kıyı verisi tutarsız girilebilir) |
| `ilce-ankara`, `ilce-izmir`, `ilce-bursa` | 25, 30, 17 | Birebir | — | Tam |
| `ilce-istanbul` | 39 | **Banka tam** | Wikidata’da 4 ilçe (Eyüpsultan, Şile, Gaziosmanpaşa, Çekmeköy) ilçe sınıfında ya da İstanbul’a bağlı görünmüyor; 2 etiketsiz öğe | Tam (kaynak gürültüsü süzülerek) |
| `ilce-antalya` | 19 | **Banka tam** | Wikidata’da Muratpaşa, Konyaaltı, Döşemealtı eksik; kaldırılmış “Merkez” ilçesi ve 4 etiketsiz öğe fazla | Tam (süzgeçle) |
| `ilce-mugla` | 13 | **Banka tam** | Kaldırılmış eski “Muğla (merkez) ilçesi” fazla; Kavaklıdere kaynakta yok | Tam (süzgeçle) |
| `tarih-padisah` | 36 | **Banka tam** | 9 fazla: fetret dönemi şehzadeleri (İsa, Musa Çelebi), Cem Sultan, 1922 sonrası hanedan reisleri. Hepsi kaynak gürültüsü. | Tam (tarih süzgeciyle) |
| `tarih-basbakan` | 27 | **Banka tam** | 1 fazla: vekil başbakan Ali Bozer (1989) | Tam (vekil kuralı) |
| `tarih-cumhurbaskani` | 12 | **Banka tam** (vekiller hariç) | 3 vekil cumhurbaşkanı (Atasagun 1966, Arıburun 1973, Çağlayangil 1980). Sayılıp sayılmayacakları **editoryal karar**. | Tam (vekil kuralı) |
| `edb-pamuk` | 11 | **Banka tam** (11 roman) | 24 fazla: deneme, anı kitapları ve baskı kayıtları; soru yalnız romanları istiyor | Tam (tür süzgeciyle) |
| `tarih-selcuklu` | 14 | Banka bilinçli olarak birleştirilmiş | 26 fazla: soru “aynı adlı hükümdarlar tek cevap” diyor, kaynak hepsini ayrı sayıyor; Irak Selçukluları da var. **Eşleştirici hatası bulundu (§2).** | Kısmi |
| `yer-unesco` | 21 | **Güncel değil** | **Sardis ve Bin Tepe Lidya Tümülüsleri 12 Temmuz 2025’te listeye girdi**; Türkiye’nin alan sayısı 22. Soru bilgisi “21 alan (2023 itibarıyla)”. Diğer 5 fark aynı alanların farklı adları. | Kısmi (alan kimliğiyle bağlanmalı) |
| `spor-nba` | 13 | **Eksik olabilir** | **Shane Larkin**: Türk vatandaşı, Türkiye adına oynuyor, NBA geçmişi var → güçlü aday. Pachulia ve Fotsis Türk vatandaşı ama Gürcistan/Yunanistan adına oynuyor; Winslow’un spor ülkesi kayıtlı değil → kural gerekli. Adem Bona Wikidata’da NBA takımı olmadan kayıtlı (kaynak eksiği). | Tam (spor vatandaşlığı kuralıyla) |
| `muz-eurovision` | 35 | Büyük ölçüde tam | 1991’de İzel’le sahneye çıkan **Reyhan Karaca ve Can Uğurluer** bankada ayrı cevap değil (editoryal aday). Mor ve Ötesi üyeleri (grup ↔ üye kararı). “Sürpriz” Almanya’yı temsil etti → kaynak gürültüsü. 6 banka cevabı Wikidata’da kayıtlı değil. | Kısmi (resmî katılım listesiyle) |
| `edb-sabahattinali` | 11 | **Tanım belirsiz** | Soru “bir eserini” diyor. Kaynak tek tek öyküleri (Çilli, Gramofon Avrat, Hanende Melek…), bir güfteyi (“Eşkıya Dünyaya Hükümdar Olmaz”) ve deneme derlemesini de veriyor; bankada öykü kitapları ve bir oyun var. Kapalı liste için “eser” tanımı dar ya da belirsiz. | Kısmi |
| `il-karadeniz`, `il-ege`, `il-dogu`, `il-icanadolu` | 18, 8, 14, 13 | Doğrulanamadı | Wikidata il → coğrafi bölge ilişkisini neredeyse tutmuyor (bölge başına 2–4 bağlantı) | **Yok**. Bölgeler sabit (1941); tek seferlik editör listesi yeterli. |
| `spor-dal` | 9 | Doğrulanamadı | Madalya dalları Wikidata’da tutarlı değil | **Yok**. IOC/Olympedia madalya tablosu; her yaz oyunlarından sonra kontrol. |
| `mutfak-bakliyat` | 13 | Doğrulanamadı | “Bakliyat” botanik değil mutfak sınıfı | **Yok**. Editör listesi; aslında derlenmiş liste olmaya daha uygun. |
| `gun-bayram` | 10 | Doğrulanamadı | Resmî tatiller kanunla belirlenir | **Yok**. 2429 sayılı Kanun; değişince editör günceller. |

**Özet sayılar (29 kapalı liste):**

- **10** liste Wikidata ile birebir aynı.
- **8** listede banka tam, farklar kaynağın gürültüsü ya da eksiği.
- **5** listede gerçek ya da olası eksik ya da tanım sorunu: `yer-unesco`, `spor-nba`, `muz-eurovision`, `edb-sabahattinali`, `tarih-selcuklu` (eşleştirici).
- **6** liste için yapılandırılmış kaynak yok ya da yetersiz: 4 bölge, `spor-dal`, `mutfak-bakliyat`, `gun-bayram`. Bunlardan 4 bölge ve `gun-bayram` neredeyse hiç değişmiyor.

## 2. Ek bulgu: Selçuklu sorusunda doğru cevaplar reddediliyor

Soru bilgisi “Aynı adı taşıyanlar (I., II. Kılıç Arslan…) tek cevap sayılır” diyor. Ama bugün:

| Yazılan | Sonuç |
| --- | --- |
| II. Kılıç Arslan | kabul (yazım olarak listede) |
| I. Keyhüsrev, II. Keyhüsrev | **Bu listede yok** |
| I. Keykavus, II. Keykubad, II. Mesud, II. Süleyman Şah | **Bu listede yok** |
| III. Kılıçarslan | **Bu listede yok** |
| Keyhüsrev | kabul |

- Kural yalnız birkaç cevap için yazım olarak girilmiş; genel değil.
- Çözüm iki yoldan biri olabilir:
  - soruya sıra sayılarını yok sayan bir kural (eşleştiricide `ordinals` benzeri bir “sıra sayısını at” seçeneği);
  - eksik yazımların eklenmesi.
- Bu ayrı bir onay gerektirir; şimdi bir şey değiştirilmedi.

## 3. Hangi listeler otomatik sürdürülebilir?

| Sınıf | Listeler | Neden |
| --- | --- | --- |
| **Tam otomatik** (kaynak + kural tanımlı, fark çıkarsa gerçek bulgu) | `il-herhangi`, `il-k`, `il-b`, `il-plaka`, `il-buyuksehir`, `ilce-*` (6), `tarih-padisah`, `tarih-cumhurbaskani`, `tarih-basbakan`, `edb-pamuk`, `spor-nba` | Wikidata listeyi tanımlıyor. Kaynak gürültüsü genel süzgeçlerle temizlenebiliyor: kaldırılmış (P576), etiketsiz, baskı kaydı, vekil görev, tarih aralığı, spor vatandaşlığı. |
| **Kısmi** (Wikidata + ikinci kaynak ya da editoryal kural) | `il-sinir`, `il-kiyi`, `yer-unesco`, `tarih-selcuklu`, `edb-sabahattinali`, `muz-eurovision` | Veri var ama eksik ya da tutarsız; bağlama kimlikle yapılmalı (UNESCO alan kimliği); sorunun tanımı editoryal birleştirme içeriyor. |
| **Farklı kaynak gerekir** | 4 bölge, `spor-dal`, `mutfak-bakliyat`, `gun-bayram` | Resmî metin (kanun), spor veritabanı ya da sabit editör listesi. Çoğu çok seyrek değişir. |

## 4. Ortak içerik hattı için çıkan dersler

1. **Bildirimsel tanım yetiyor.** 29 listenin 22’si için kaynak yalnız birkaç kalıptan oluşuyor:
   - sınıf + konum;
   - pozisyon + tarih;
   - yazar + tür;
   - katılım + ülke;
   - özellik değeri aralığı.

   Soru başına betik gerekmedi. Bu, profil yaklaşımını (mimari belge §3.3) doğruluyor.
2. **Ad yerine kimlikle bağlamak şart.**
   - UNESCO’da 5 alan, ilçelerde birkaç kayıt yalnız ad farkı yüzünden “bulunamadı” göründü.
   - Banka cevaplarında kalıcı kimlik (QID, UNESCO alan kimliği) olsaydı fark sıfır olurdu.
   - Mimari belgedeki G3/G4 (kimlik bağlama) bu yüzden öncelikli.
3. **Kaynak gürültüsü süzgeçleri yeniden kullanılabilir.** Kaldırılmış öğe, etiketsiz öğe, baskı/sürüm kaydı, vekil/naip görev, tarih aralığı ve spor vatandaşlığı süzgeçleri her alanda tekrar ediyor; profillerin parçası olmalı.
4. **Kaynak, editoryal kararları görünür kılıyor:** vekil cumhurbaşkanı, grup ↔ üye, sahnedeki ortak icracı, sonradan vatandaş olan oyuncu, “eser” tanımı. Bunlar soru tanımında karar kaydı olarak tutulmalı ve her tazelemede yeniden sorulmamalı.
5. **Zamanla bozulma gerçek:** `yer-unesco` 2025’te eskidi. Aylık tazelik işi (mimari §9) bu tür değişiklikleri kendiliğinden yakalar.
6. **Bu araç hattın ilk ortak parçası olabilir.** Aynı karşılaştırma derlenmiş sorular için de çalışır. Fark tek: derlenmiş sorularda “kaynakta var, bankada yok” bir hata değil, aday havuzudur.

## 5. Sonraki adım için öneri

Sizin belirlediğiniz yön, elle cevap araştırmak yerine ortak hattı kurmak. Buna göre önerdiğim sıra:

1. **Nadirlik modeli kararı (ön koşul).**
   - Bugün listeye cevap eklemek mevcut cevapların seviyesini değiştiriyor (mimari §1.4: 5 cevapta 113 kayma).
   - Büyük havuzlardan önce mevcut cevapların ağırlığını sabitleyen bir model seçilmeli: ör. sabit referans uzunluk ya da kilitlenmiş ağırlıklar. Ardından bir “seviye değişimi kapısı” kurulmalı.
   - Önce seçenekleri ölçümleriyle birlikte bir öneri olarak getiririm. Oyun dengesini etkilediği için karar sizin.
2. **Hattın çekirdeği (G1–G2):** pilot kütüphanesini ortak bir modüle çıkarmak ve bu denetimi ilk kullanıcısı yapmak. Eşitlik kapısıyla.
3. **Kimlik bağlama (G3–G4):** kapalı listelerle başlanabilir. 10 liste zaten birebir eşleşiyor ve kimlik eklemek risksiz.

Bulunan eksikler (Sardis, Shane Larkin, Eurovision ortak icracıları, Selçuklu yazımları, vekil kararları) **eklenmedi**. Ortak hat ve inceleme akışı kurulduğunda onun üzerinden işlenmesi önerilir.
