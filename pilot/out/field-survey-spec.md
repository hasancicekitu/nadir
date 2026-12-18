# Kalibrasyon paneli, 1. aşama: sahaya hazır anket spesifikasyonu

> **Ürün kararı (2026-12-18):** 750 katılımcılı profesyonel anket **isteğe bağlı, ileride yapılabilecek bir araştırma girişimidir.** Geliştirmenin ön koşulu değildir. Karar günlüğü: `pilot/product-decisions.md`.

Tarih: 2026-12-18. Durum: **sahaya hazır taslak; §12'deki insan kontrolleri yapılmadan sahaya çıkılmaz.** Anket yürütülmedi, panel firmalarıyla temas kurulmadı, para harcanmadı. Üretim kodu ve verisi değişmedi; bankaya aday eklenmedi.

> **Not (ürün revizyonu):** Madde seti ve kategori karışımı `product-calibration-plan.md` ile yeniden ele alındı (239 → önerilen 181 ad, yeni yabancı ve internet/oyun blokları, 10 hatırlama sorusundan kişi başına 6, kısa ürün modülü). Bu belgedeki mekanik (dağıtım, uydurma adlar, kalite kontrol, panel, analiz) geçerliliğini korur.

Bu belge `calibration-plan.md` belgesini (onaylanan 1. aşama tasarımı) uygulamaya döker ve yerine geçen kısımları açıkça belirtir.

Dosyalar:

| Dosya | İçerik |
| --- | --- |
| `pilot/out/field-spec.json` | Makinece okunur tam spesifikasyon: 239 madde, 10 form, alt bloklar, doğrulama soruları ve anahtarları, dikkat kontrolleri, zaman modeli, kesinlik, ön kayıt özetleri. Anket platformu buradan programlanır. |
| `pilot/out/field-items-review.md` | Ad ad inceleme tablosu: durum, gerekçe, doğrulama anahtarı, reddedilen 74 ad ve gerekçeleri. |
| `pilot/out/field-design-tables.md` | Alt bloklar, form başına madde sayısı ve süre, ad başına kesinlik tabloları. |
| `pilot/review/calibration-review.json` | Elle inceleme kararları (ret, tutma, ad düzeltme, işaret, doğrulama anahtarları, uydurma adlar). |
| `pilot/tools/field-design.mjs`, `pilot/tools/lib/field-forms.mjs` | Üretici araç ve dengeli blok matematiği (testli: `pilot/tests/field-forms.test.mjs`). |

**Etiketler.** Belgede her önemli nokta üç etiketten biriyle işaretlidir:

- **[K] Karar.** Bu spesifikasyonda sabitlendi. Değişirse ön kayıt yeniden üretilir.
- **[V] Varsayım.** Henüz doğrulanmadı; nasıl doğrulanacağı yanında yazılı (çoğu soft launch'ta).
- **[İ] İnsan kontrolü.** Sahadan önce bir kişinin yapması gereken somut iş (§12).

---

## 1. Özet

| Konu | Değer | Etiket |
| --- | --- | --- |
| Alanlar | Türk futbolu, güncel dizi/film, pop/rap müzik, tarihî kişiler (Osmanlı + Kurtuluş Savaşı), Yeşilçam, internet kültürü, gıda/market markaları | [K] |
| Madde sayısı | 239: 113 mevcut cevap, 91 yeni aday, 35 uydurma ad | [K] |
| Katılımcı başına | 8 serbest hatırlama sorusu + 99–104 tanıma maddesi (6 çapa, 14 uydurma, 2 dikkat kontrolü dahil) + en çok 8 doğrulama sorusu | [K] |
| Dağıtım | Alan başına 5 alt blok; her form her alandan 2 alt blok alır; 10 form = bütün ikililer. Her döner ad katılımcıların tam **%40**'ına, her çapa **%100**'üne gösterilir | [K] |
| Süre | Medyan ~16 dk (aralık 12–22 dk) | [V] soft launch |
| Örneklem (merkez) | 18–20: 175, 21–24: 425, 25–34: 150 geçerli tamamlanmış anket (toplam 750) | [K] öneri |
| Ad başına kesinlik | Döner ad, 18–24, p=%50: **±7,1 puan** (240 gören, tasarım etkisi dahil) | [V] tasarım etkisi |
| Uydurma tabanı | Bir adın uydurma adlardan ayrılması için gerçek tanımanın tabanın ~7 puan üstünde olması gerekir | [V] yanlış alarm %10 |

---

## 2. Katılımcı dağılımı: dengeli rastgele bloklar

### 2.1 Kimse 239 adın hepsini görmez [K]

Her alanın adları (çapa hariç) **5 alt bloğa** dağıtılır. Dağıtım, katmanlama sırasına göre yapılır: önce uydurma adlar, sonra mevcut cevaplar kademeye göre, sonra adaylar sinyal katmanına göre. Ardışık adlar farklı bloklara düşer. Sonuç:

- her alt blokta **tam bir uydurma ad** bulunur;
- her alt blokta Yüzey'den Hadal'a ve düşük katmandan zirveye karışık bir set vardır;
- alt blok büyüklükleri en çok 1 farklıdır.

Bir **form**, her alandan **2 alt blok** alır. 5 bloktan 2'si 10 farklı biçimde seçilebilir; 10 formun her biri bu ikililerden birini kullanır. Böylece:

| Özellik | Sonuç | Kanıt |
| --- | --- | --- |
| Döner adın gösterim payı | Her ad için **tam olarak 4/10 = %40** | `field-forms.test.mjs`, `field-spec.json → items[].exposure` |
| Çapa adı | %100 (her formda) | aynı |
| Alan içi alt blok ikilileri | Her ikili tam olarak 1 formda birlikte | test |
| Alanlar arası | Alanların ikilileri formlar arasında kaydırılır (alan başına 3 adım), yani aynı ikili her alanda birlikte gezmez | test |

Çapalar (her alandan bir, herkese): **Arda Turan, Kıvanç Tatlıtuğ, Tarkan, Mustafa Kemal, Kemal Sunal, Ülker** [K]. Bu adlar hem kesin tahmin edilir hem de kalite kontrolünde "neredeyse herkesin tanıdığı" referans işlevi görür (§7). İnternet alanında güvenilir bir çapa adayı yok, bu yüzden çapası yok [K].

### 2.2 Katılımcıların formlara atanması [K]

Her kota hücresi (yaş bandı × cinsiyet) içinde **dengeli rastgele atama** yapılır: 10 formluk karıştırılmış bloklar sırayla doldurulur (permuted blocks), ya da platformun "en az dolan" (least-fill) seçeneği kullanılır. Sonuç:

- her form, her yaş bandında yaklaşık aynı sayıda katılımcı alır (±1 blok);
- dolayısıyla **her ad, her yaş bandının aynı payına gösterilir**. Yaş karşılaştırması adlar arasında dengelidir.
- Elenen (§7) katılımcıların formu da kaydedilir. Panel firması yerine kişi getirirken aynı hücre ve form dengesi korunur.

### 2.3 Neden %40 [K]

| Seçenek | Katılımcı başına tanıma maddesi | Tahmini medyan süre | Döner ad, 18–24, p=%50 |
| --- | --- | --- | --- |
| 2/5 alt blok (**seçilen**) | ~101 | ~16,2 dk | ±7,1 |
| 3/5 alt blok | ~148 | ~19,0 dk | ±5,9 |
| Hepsi | ~241 | ~24,4 dk | ±4,6 |

%40'tan %60'a çıkmak kesinliği ~1,2 puan artırır ama süreyi yaklaşık 3 dakika uzatır ve anketi yorgunluk sınırına (~20 dk) taşır. Tanıma maddelerinin hepsinin gösterilmesi ise 24 dakikayı aşar. Kesinliği artırmanın daha ucuz yolu katılımcı sayısıdır (§4).

### 2.4 Önceki plana göre değişenler [K]

| Konu | `calibration-plan.md` | Bu spesifikasyon | Gerekçe |
| --- | --- | --- | --- |
| Ad sunumu | Bütün adlar karışık, bağlamsız | **Alan blokları:** her alan bir başlıkla tanıtılır ("Şimdi Yeşilçam oyuncuları göreceksin"); blok sırası ve blok içi sıra rastgele | (1) Oyunda kategori her zaman verilir; bağlam içinde tanıma, oyuna daha yakındır. (2) Kolera, Ceza, Hadise, File, Sek gibi sıradan sözcük olan adlar bağlamsız gösterilirse ölçüm bozulur. (3) Alan değiştirmek bilişsel yük getirir ve süreyi uzatır. |
| Doğrulama | "Hangi alanda?" | **Alana özgü soru:** futbolda ilk millî maç dönemi; oyuncularda oynadığı yapım; müzikte tür; tarihte rol; markalarda ürün türü | Alan başlıkla verildiği için "hangi alan" sorusu bilgi taşımaz. |
| Yeşilçam | 2. aşama | **1. aşamada** | Türk kültürel içeriğinin ve "önem ≠ tanınma" ayrımının en net görüleceği alan (§5). |
| Kurtuluş Savaşı | yok | Tarih alanına 9 mevcut cevap ve ayrı bir hatırlama sorusu eklendi | Tarihî kişilerin yalnız Osmanlı'yla temsil edilmesini önlemek için (§5). |
| Uluslararası spor | 3. öncelik | **2. aşamaya** bırakıldı | Bankada karşılığı olan soru yok; Türk kültürü önceliği. |
| Uydurma ad | Alan başına 4, otomatik | Alan başına **5** (alt blok başına 1); elle seçildi ve kontrol edildi | Kişi başına 14 uydurma ad, kişi düzeyinde aşırı beyan tahmini için gerekli. |
| Katılımcıya bilgi | — | "Listede gerçek olmayan birkaç ad da var; bilmediğin bir adı biliyormuş gibi işaretleme" | Okuma/yazar tanıma testlerinde standart uygulama; aşırı beyanı azaltır. Analiz ayrıca düzeltir. |

---

## 3. Süre ve yorgunluk

### 3.1 Zaman modeli [V]

Saniye cinsinden varsayımlar `field-spec.json → assumptions.time` içindedir. Soft launch'ta gerçek süreler ölçülür.

| Bölüm | Adet | Alt | Merkez | Üst | Not |
| --- | --- | --- | --- | --- | --- |
| Onay ve tarama | 1 | 60 sn | 90 sn | 120 sn | KVKK metni, yaş, il |
| Serbest hatırlama | 8 soru | 30 sn | 40 sn | 55 sn | İlk cevap + en çok 3 ek kutu; mobil klavye |
| Alan başlık ekranı | 7 | 4 sn | 5 sn | 6 sn | |
| Tanıma maddesi | 99–104 | 2,8 sn | 3,5 sn | 4,5 sn | Ekranda tek ad, dokununca ilerler |
| Doğrulama sorusu | en çok 8 | 6 sn | 7 sn | 9 sn | |
| Profil soruları | 1 blok | 90 sn | 120 sn | 150 sn | |
| **Toplam (form başına)** | | **12,4–12,6 dk** | **16,1–16,4 dk** | **21,2–21,5 dk** | `field-design-tables.md` |

Formlar arasındaki fark en çok 0,3 dakikadır. Bu da formlar arasında süreye bağlı bir yanlılık beklenmediğini gösterir.

### 3.2 Bölümlerin sırası ve dağılımı [K]

1. **Serbest hatırlama önce gelir.** Hiçbir ad gösterilmeden yapılır; geri dönmek kapalıdır. Anketin en çok emek isteyen bölümüdür ve katılımcı en dinç olduğunda gelir.
2. **Tanıma: 7 alan bloğu**, sırası katılımcı başına rastgele. Her blok 7–19 maddedir. Böylece yorgunluk etkisi bütün alanlara eşit dağılır ve gösterim sırası kaydedildiği için analizde düzeltilebilir.
3. **Uydurma adlar** her alan bloğunun içinde rastgele konumdadır: kişi başına 14 (her alandan 2). Bu nedenle anketin başı, ortası ve sonu boyunca dağılırlar. Yanlış alarm oranının anket ilerledikçe artıp artmadığı (yorgunluk göstergesi) ölçülebilir.
4. **Dikkat kontrolleri:** ikinci alan bloğunun ortasında ve son alan bloğunun ortasında birer adet. Normal madde görünümündedirler.
5. **Doğrulama sorusu,** "biliyorum" yanıtından hemen sonra ve rastgele %30 olasılıkla gelir; kişi başına en çok 8. Böylece süreyi şişirmez.
6. **Ara ekran:** üçüncü alan bloğundan sonra "Yarıyı geçtin" ekranı ve ilerleme çubuğu.
7. **Profil soruları en sonda.** Panel firmasının profil verisinden alınabilen değişkenler (yaş, cinsiyet, bölge, eğitim) yeniden sorulmaz, firmadan eklenir. Bu kısalma tekliflerde sorulur (§9).

### 3.3 Yorgunluk önlemleri [K]

- Mobil öncelikli tasarım: büyük dokunma alanları, matris ya da ızgara soru yok, ekranda tek ad.
- "Geri" düğmesi kapalıdır (hatırlama ve tanıma verisi kirlenmesin).
- Gösterim sırası, ekran başına süre ve cihaz türü kaydedilir.

### 3.4 Soft launch sonrası süre için önceden belirlenmiş geri adımlar [K]

Soft launch medyanı **18 dakikayı** aşarsa aşağıdaki sırayla uygulanır. Uygulanan adım ön kayda not edilir.

1. Doğrulama sorusu üst sınırı 8 → 5.
2. Kurtuluş hatırlama sorusu kaldırılır (8 → 7 soru; tanıma maddeleri kalır).
3. Ek hatırlama kutuları 3 → 2.
4. Ancak hâlâ aşıyorsa: internet alanı 2. aşamaya taşınır (kişi başına ~7 madde eksilir).

Medyan **12 dakikanın altındaysa** hızlı geçiş şüphesi doğar: §7 eşikleri gözden geçirilir. Süre uzatılmaz.

---

## 4. Ad başına kesinlik (adı gerçekten gören katılımcıya göre)

### 4.1 Hesap [K]

Her ad için güven aralığı **paneldeki toplam kişi sayısıyla değil, o adı gören kişi sayısıyla** hesaplanır. Bu sayı döner adlarda katılımcıların %40'ı, çapalarda %100'üdür.

- Aralık türü %95 **Wilson aralığı**dır. Küçük oranlarda (%2–5) normal yaklaşımın aksine sıfırın altına inmez.
- Ağırlıklandırma kesinliği düşürür. Bu etki etkin örneklem ile hesaba katılır: n_etkin = n / tasarım etkisi. Tasarım etkisi **1,3 varsayıldı [V]**; sahadan sonra Kish formülüyle gerçek değer hesaplanır.

| Senaryo | Madde | Gören (18–24 / 18–20 / 21–24 / 25–34) | p=%50: 18–24 / 18–20 / 25–34 | p=%20 | p=%5 |
| --- | --- | --- | --- | --- | --- |
| alt (450+150) | döner | 180 / 52 / 128 / 60 | ±8,2 / ±14,8 / ±13,9 | ±6,6 / ±12,1 / ±11,3 | ±3,8 / ±7,6 / ±7,0 |
| **merkez (600+150)** | **döner** | **240 / 70 / 170 / 60** | **±7,1 / ±12,9 / ±13,9** | ±5,7 / ±10,5 / ±11,3 | ±3,2 / ±6,4 / ±7,0 |
| merkez | çapa | 600 / 175 / 425 / 150 | ±4,5 / ±8,3 / ±9,0 | ±3,6 / ±6,7 / ±7,2 | ±2,0 / ±3,8 / ±4,2 |
| üst (750+200) | döner | 300 / 90 / 210 / 80 | ±6,4 / ±11,5 / ±12,1 | ±5,1 / ±9,3 / ±9,9 | ±2,9 / ±5,5 / ±5,9 |

### 4.2 Bu sayılar ne anlama gelir

- **18–24 çekirdeğinde döner ad ±7 puan.** "Çoğunluk tanıyor / azınlık tanıyor / neredeyse kimse" ayrımı ve endeks doğrulaması için gereken Spearman sıralaması bu kesinlikle yapılabilir. İki adın tanıması arasında 20 puandan büyük farklar güvenle ayrılır.
- **Aşırı beyan düzeltmesi aralığı genişletir.** Düzeltilmiş tanıma (H − FA)/(1 − FA) olarak hesaplanır; aralık 1/(1 − FA) kadar büyür. FA=%10 iken merkez senaryoda ±7,1 → **±7,9**.
- **Uydurma tabanı.** Uydurma adların yanlış alarm oranı her alanda 5 ad × 240 gösterimle ölçülür. Bir adın gerçek tanıması bu tabandan en az **~7 puan** yüksek değilse "tanınmıyor"dan ayırt edilemez (%80 güç).
- **18–20 alt bandı tek başına ad düzeyinde zayıftır:** ±13 puan. Bu band ad düzeyinde değil, alan ya da madde grubu düzeyinde raporlanır.
- **25–34 referansı ad düzeyinde zayıftır:** ±14 puan. Tek bir adın 18–24 ile 25–34 arasındaki farkı ancak **~23 puan** ve üstünde saptanabilir. Yaş karşılaştırmaları bu yüzden **madde grupları üzerinden** yapılır: 40 maddelik bir grupta ~3 puanlık fark saptanabilir (`calibration-plan.md` §2).
- **Serbest hatırlama** herkese sorulur, yani N'nin tamamı kullanılır. %10 pay için %95 aralığı merkez senaryoda %7,6–13,1'dir. %0,5 pay için %0,15–1,7 aralığı **Abis ile Hadal'ı ayıramaz**; bu ayrım oyun verisinin işidir (plan §6).

### 4.3 Sınırlılıklar

1. **Panel ≠ nüfus.** Çevrimiçi panel üyeleri ortalamadan daha "çevrimiçi"dir; düzey tahminleri (özellikle internet alanı) yukarı yanlı olabilir. Ağırlıklandırma yalnız gözlenen değişkenleri düzeltir. Bu nedenle birincil hedef **sıralama ve endeks doğrulaması**dır, mutlak düzey değil.
2. **Beyan, bilgi değildir.** "Biliyorum" beyanı doğrulama sorusunun yalnız bir alt kümesinde sınanır; doğruluk oranı alan düzeyinde bir "gerçek bilgi katsayısı" olarak raporlanır.
3. **Bağlam etkisi.** Alan başlığı bazı adları kolaylaştırır. Oyunda da kategori verildiği için bu kabul edilir, ama bağlamsız tanıma oranlarıyla doğrudan karşılaştırılamaz.
4. **Tek ad düzeyinde yaş karşılaştırması güçsüzdür** (yukarıda). Hakan Şükür–Arda Güler karşılaştırması (H2) ancak fark büyükse sonuç verir; belirsiz çıkarsa bu da raporlanır.
5. **Kuyruk.** Panel, %2'nin altındaki hatırlama paylarını tek cevap düzeyinde ayıramaz.
6. **Aday havuzları Wikidata'ya bağımlıdır.** İnternet havuzu zayıftır (70 kişi, çoğu 0–7 sitelink). Bu alandaki adaylar "gençlerin tanıdığı internet kişileri"ni temsil etmez; keşif amaçlıdır ve asıl aday kaynağı serbest hatırlamadır.

---

## 5. Kategori dengesi

### 5.1 Katılımcı başına alan dağılımı [K]

Değerler 10 formun ortalamasıdır; aralık formlar arasıdır.

| Alan | Öncelik | Toplam madde | Kişi başına (ortalama) | Kişi başına uydurma | Hatırlama sorusu |
| --- | --- | --- | --- | --- | --- |
| Tarihî kişiler (Osmanlı + Kurtuluş) | 1 | 46 | **19,0** | 2 | 2 |
| Pop ve rap müzik | 1 | 40 | 16,6 | 2 | 1 |
| Türk futbolu | 1 | 37 | 15,4 | 2 | 1 |
| Güncel dizi ve film | 1 | 37 | 15,4 | 2 | 1 |
| Yeşilçam | 1. aşamaya alındı | 37 | 15,4 | 2 | 1 |
| Gıda ve market markaları | 2 | 25 | 10,6 | 2 | 1 |
| İnternet kültürü | 2 (keşif) | 17 | 6,8 | 2 | 1 |

- **Öncelikli dört grup korunur.** Her birinde mevcut cevaplar kademe kotasıyla temsil edilir. Ayrıca her birinde 16 aday vardır; tek istisna müzik (15), çünkü zirve katmanı 10 addan oluşuyor ve pop/rap ölçütüne yalnız 3'ü uydu.
- **Tarih en büyük alandır.** Kişi başına 19 maddeyle tarih, yalnız Osmanlı'dan değil Kurtuluş Savaşı'ndan da temsil edilir (9 mevcut cevap; Mustafa Kemal'den Tayyar Rahmiye'ye kadar her kademeden). Bu alanın 2 hatırlama sorusu vardır.
- **Türk kültürel içeriği** (tarih, Yeşilçam, gıda/market) kişi başına ~45 maddedir, yani tanıma bölümünün yaklaşık **%45**'i.
- **Kademe dengesi.** Her alanda mevcut cevaplar kademe başına en çok 4 adla seçildi. Bu yüzden kuyruk (Abis, Hadal) baş kadar temsil edilir: kişi başına ~4–5 Abis/Hadal adı.

### 5.2 Önem ile tanınma ayrı kalır [K]

Tarih ve Yeşilçam alanlarında yalnız **tanınma** ölçülür. Hiçbir soru önemi sormaz; ankette "önemli", "ünlü" ya da "değerli" gibi sözcükler geçmez. "Önemli ama gençlerce tanınmayan" adlar ayrı bir tabloda içerik ekibine bilgi olarak verilir. Bu tablo bir puanlama kararı değildir (plan §8).

---

## 6. Elle inceleme: belirsiz adlar, yanlış kategoriler, uydurma adlar

### 6.1 Süreç [K]

1. **Başlangıç noktası taslak seçimdir.** Taslakta (`calibration-items.json`) seçilen adlar, kurallardan geçtikleri sürece korunur.
2. **Otomatik kurallar** (Wikidata, önbellekli). Aday adlar ret alır, mevcut cevaplar işaret alır:
   - Etikette ayırt edici parantez var (ör. "Mikael Nilsson (1978 doğumlu futbolcu)").
   - Tek kelimelik ve yaygın bir kişi adı (Emir, Atiye).
   - Futbolda cinsiyet kaydı erkek değil: soru A Millî Erkek Takımı ile sınırlı.
   - Tarihte doğum yılı 1885'ten sonra.
   - Oyuncu alanlarında meslek kaydında oyunculuk yok.
   - Müzikte pop ya da rap türü doğrulanamıyor.
   - İnternette internet kişiliği olduğu doğrulanamıyor.
   - Aynı Türkçe etiketli, daha görünür bir adaş var.
   - Aynı kategorideki bir banka cevabı farklı yazımla zaten var (ör. "Mustafa Kemal Atatürk" ↔ "Mustafa Kemal").
3. **Elle kararlar** (`calibration-review.json`):
   - ret ve tutma, gerekçeleriyle;
   - görünen ad düzeltmeleri;
   - işaretler;
   - doğrulama anahtarları;
   - uydurma adlar.
4. **Değiştirme.** Reddedilen adın yerine aynı sinyal katmanından (adaylar) ya da aynı kademeden (mevcut cevaplar), alana özgü sabit bir rastgele sırayla yeni ad çekilir. Yeni ad da aynı kurallardan geçer. Bir alandaki değişiklik başka alanın seçimini değiştirmez.
5. Bu döngü, bütün seçili adlar ya kuralları geçene ya da somut bir insan kontrolüyle işaretlenene kadar tekrarlandı (4 tur).

### 6.2 Sonuç [K]

**74 aday reddedildi:** 35'i yalnız otomatik kurallarla, 39'u elle kararla (bir kısmında otomatik gerekçe de var). Gerekçe türleri:

| Gerekçe | Örnekler |
| --- | --- |
| Belirsiz ad | Mehmet Ali, Emir, Atiye, Şehzade Murad, Ayşe Nene ("Nene", aynı ankette yer alan Nene Hatun ile karışabilir) |
| Birincil kimlik başka alan | Gökhan Keser, Burcu Esmersoy, Azra Akın (sunucu, model, şarkıcı); Esin Engin, Dario Moreno, Bülent Oran, Semiha Berksoy (besteci, şarkıcı, senarist, opera) |
| Tür dışı müzik | Ferman Akgül, Harun Tekin (rock), Helin Bölek (siyasi halk müziği), Nilüfer Yanya (Britanya) ve pop/rap türü doğrulanamayan 18 ad (çoğu oyuncu ya da tür kaydı yok) |
| Kategoriye uymayan | Nazan Eckes (Almanya'da TV sunucusu); Emir Adil Bey (Candaroğlu beyi, Osmanlı değil); Yunus Emre (Osmanlı öncesi); Şeyh Şamil; 1885 sonrası doğumlu 14 kişi |
| Osmanlı sonrası devletin ulusal simgesi | Venizelos, Andranik, Levski, Botev, İskender Bey, Avlonyalı İsmail Kemal, I. Faysal, Hüseyin bin Ali, Gomidas, Rupen Sevag, Kavafis ve diğerleri |
| İnternet alanına uyduğu doğrulanamayan | Tuba Geçkil, Melodi Kızılgün, Cemal Can Canseven, Gizem Güven |
| Türkçe yazım belirsiz | Yashaw Adem |

**"Osmanlı sonrası devletin ulusal simgesi" kuralı.** Tarih adaylarının en görünür katmanı, Osmanlı sonrası devletlerin ulusal figürlerinden oluşuyordu. Kural bu yüzden açıkça yazıldı: *kişi esas olarak Osmanlı sonrası bir devletin ulusal kimliğinin simgesi olarak tanınıyorsa (kurucu, ulusal hareket lideri, ulusal sanatçı), oyundaki "ünlü bir Osmanlı" cevabının kapsamı dışında sayılır.* Kural Arnavut, Yunan, Arap, Bulgar, Ermeni, İsrail ve Sırp figürlere **eşit** uygulandı. Osmanlı devlet hizmetiyle tanınan gayrimüslim Osmanlılar (Kostaki Musurus Paşa, Yenaki Mavrokordato) tutuldu. Bu bir değer yargısı değil, cevap kapsamı kararıdır. İsterseniz kural değiştirilip yeniden çekiliş yapılabilir.

**Görünen ad düzeltmeleri** (4):

| Önce | Sonra | Neden |
| --- | --- | --- |
| Naîmâ | Naima | şapkalı yazım yerine yaygın yazım |
| Said Nursî | Said Nursi | şapkalı yazım yerine yaygın yazım |
| Koca Mehmed Nizâmüddin Paşa | Koca Mehmed Nizamüddin Paşa | şapkalı yazım yerine yaygın yazım |
| Kızılay | Kızılay Maden Suyu | Kızılay derneğiyle karışmaması için; ölçülen marka |

Bir düzeltme daha yapıldı (Muhyî-i Gülşenî → Muhyi-i Gülşeni).

**Tutulan sınır vakaları** (gerekçesi yazılı):

- Naz Göktan, Nur Fettahoğlu, Özge Gürel, Ceyda Düvenci, Sinem Kobal, Mehmet Günsür: manken, sunucu ya da şarkıcı kaydı da var, ama oyuncu olarak tanınıyorlar.
- Arif Erkin Güzelbeyoğlu: müzisyen kaydı var, oyuncu olarak tanınıyor.
- Okan Buruk: bugün teknik direktör; mevcut cevap ve millî futbolcu.

**Uydurma adlar.** Taslaktaki 27 otomatik uydurma adın hepsi bırakıldı. Bunların yerine alan başına 5, toplam 35 ad elle seçildi. Kurallar [K]:

1. Sözcükler yalnız düşük görünürlüklü gerçek adlardan alınır. Bankada ya da daha görünür adlarda geçen sözcükler alınmaz. Tarihte "Paşa, Çelebi, Reis, Efe, Ağa" unvanları serbesttir.
2. Hiçbir sözcük iki uydurma adda birden geçmez (bütün alanlar boyunca).
3. Futbolda yalnız erkek adı kullanılır ("Ayfer Kovi" tipi karışıklık olmaz). Tarihte Osmanlı ad+unvan kalıbı kullanılır.
4. Wikidata'da (Türkçe/İngilizce etiket ya da takma ad) kayıt olmamalı. Bu kontrol 4 öneriyi eledi:
   - **Türker Gülsoy gerçek bir futbolcu çıktı** (Q141015754);
   - Şeyda Taygur kayıtlı çıktı;
   - Lezita kişi adı olarak kayıtlı;
   - Bolkent soyadı olarak kayıtlı.

   Hepsi değiştirildi.

Son liste:

| Alan | Uydurma adlar |
| --- | --- |
| Futbol | Candemir Özkasap, Rasih Mesci, Köksal Berkman, Mümin Soyuer, Celil Açıksöz |
| Dizi/film | Atakan Özyosun, Cansın Avanoğlu, Dağhan Kangı, Nihan Töker, Beril Göksever |
| Müzik | Jülide Kolivar, Gökalp Lermi, Ayşenur Geçit, Kubilay Dindar, Samira Norda |
| Tarih | Tacettin Paşa, Rebii Çelebi, Hüsamettin Reis, Seyfullah Efe, Feyzi Ağa |
| Yeşilçam | Mürüvvet Sayıner, Rüçhan Atav, Belkıs Erakalın, Vahit Çalışkur, Nurhan Toyon |
| İnternet | Barkın Özyurt, Selen Bayoğlu, Alihan Külegeç, Ayşecan Öngel, Olgun Taygur |
| Markalar | Tazemar, Kervanlı, Ovalım, Nefista, Yöremar |

### 6.3 Hâlâ işaretli olanlar [İ]

Ayrıntılar `field-items-review.md`'nin "Durum" sütunundadır.

| Ne | Kaç | Yapılacak |
| --- | --- | --- |
| Uydurma adlar | 35 | Web araması (bilinen bir kişi/hesap/marka var mı?). Markalar için ayrıca TÜRKPATENT marka araması. Wikidata'da olmamak, gerçekte olmamak demek değildir. |
| Aynur Aydan | 1 | Wikidata "oyuncu" diyor; şarkıcı olarak da biliniyor olabilir. Birincil tanınırlığı kontrol edilecek, gerekirse reddedilecek. |
| File | 1 | Yalnız marka başlığı altında gösterilecek (spesifikasyonda zaten öyle); ekran görüntüsünde kontrol edilecek. |
| Otomatik doğrulama anahtarları | 90 | 53 yapım anahtarı (Wikidata'da oynadığı yapımlardan en çok sitelink'i olan), 29 millî takım dönemi anahtarı ve 8 tür anahtarı. Wikidata'da küçük rollerle eşleşebilir (örneğin birkaç oyuncu için "Muhteşem Yüzyıl"). Her biri bir kişi tarafından doğrulanacak; yanlışsa `keys` içine elle anahtar yazılacak. Elle yazılan 74 anahtar (tarih rolleri, marka türleri, bazı yapımlar) da ikinci bir kişi tarafından gözden geçirilmeli. |
| Doğrulama anahtarı olmayan adlar | 8 | Doğrulama sorusu gösterilmez, tanıma ölçülür. Kabul edilebilir; istenirse anahtar elle eklenir. |

---

## 7. Kalite kontrol

Kurallar sahadan **önce** kaydedilir [K]. Elenenler ve işaretlenenler sayılarıyla raporlanır. Ana analiz elenmeyenlerle yapılır; işaretlilerin dahil edildiği ve dışlandığı iki duyarlılık analizi de verilir.

| Sorun | Gösterge | Eşik: **eleme** | Eşik: **işaret** | Etiket |
| --- | --- | --- | --- | --- |
| Hızlı geçiş | Toplam süre / formun medyanı | < %40 | %40–50 | [K] eşik, [V] soft launch'ta kalibre |
| Hızlı geçiş | Tanıma maddesi başına medyan süre | < 1,0 sn | 1,0–1,5 sn | [V] |
| Düz çizgi | Tanıma yanıtlarında aynı seçeneğin payı (çapalar hariç) | ≥ %95 | %90–95 | [K] |
| Dikkat | 2 talimatlı madde | ikisi de yanlış | biri yanlış | [K] |
| Aşırı tahmin | 14 uydurma addan "biliyorum" | ≥ 3 | 2 | [K] |
| Aşırı tahmin | 14 uydurma addan "biliyorum" + "duydum" | ≥ 7 (%50) | 4–6 | [K] |
| Rastgele yanıt | 6 çapadan "hiç duymadım" | ≥ 3 ve başka bir işaret | ≥ 3 tek başına | [K] |
| Rastgele yanıt | Kişi uyumu: kişinin yanıtları ile maddelerin genel tanıma oranları arasındaki korelasyon | < 0 ve başka bir işaret | < 0,1 | [V] dağılım soft launch'ta görülecek |
| Tutarsızlık | Serbest hatırlamada yazdığı ada tanımada "hiç duymadım" demesi | ≥ 2 | 1 | [K] |
| Tutarsızlık | Taramadaki yaş ile profildeki doğum yılı | > 1 yıl fark | — | [K] |
| Tutarsızlık | Doğrulamada doğruluk ("emin değilim" hariç, ≥ 4 yanıt) | — | ≤ %25 | [K] |
| Anlamsız metin | Hatırlama cevaplarında klavye dizisi, sesli harfsiz metin, aynı metnin her soruya yazılması | ≥ 3 soruda | 1–2 soruda | [K] |
| Yapıştırma | Hatırlama kutusuna yapıştırma olayı | — | ≥ 1 | [K] |
| Çift katılım | Panel üye kimliği (karma değer) tekrarı | ikincisi | — | [K] |
| Çift katılım | Firmanın cihaz parmak izi ya da IP tekrarı (firma uygular; IP bize gelmez) | firma eler | — | [K] |
| Çift katılım | Aynı formda tanıma vektörü ≥ %98 aynı ve hatırlama metinleri aynı | ikincisi | — | [K] |
| Bot | Görünmez bal tuzağı alanı dolu, ya da firma bot puanı | eleme | — | [K] |

**Sözleşme koşulu [K].** Elenen anketlerin yerine firma, aynı kota hücresi ve formdan yeni katılımcı getirir. Elenenler faturalanmaz (§9).

**Kişi düzeyi yerine grup düzeyi düzeltme [K].** Aşırı beyan düzeltmesi, eleme sonrası alan düzeyindeki uydurma yanlış alarm oranıyla yapılır. Kişi düzeyindeki yanlış alarm (14 uydurma ad) yalnız eleme ve duyarlılık analizi için kullanılır, çünkü 14 maddeyle tek bir kişinin oranı kaba bir tahmindir.

---

## 8. Panel bileşimi

### 8.1 Yaş bantları [K]

| Band | Merkez n | Aralık (öneri) | Rol |
| --- | --- | --- | --- |
| 18–20 | 175 | 130–225 | Hedef kitlenin en genç yetişkin dilimi; 13–17 için en yakın vekil |
| 21–24 | 425 | 320–525 | Hedef kitlenin gövdesi |
| 25–34 | 150 | 150–200 | Karşılaştırma ve kuşak eğimi |

Yaş, taramada tam yıl olarak sorulur. 18 yaş altı katılımcı ankete giremez.

### 8.2 Kotalar

| Değişken | Tür | Uygulama | Hedef kaynağı |
| --- | --- | --- | --- |
| Yaş bandı × cinsiyet | **Sert, birbirine bağlı** | Her yaş bandında kadın/erkek %50 ± 3 | [K] |
| Bölge (6 grup, İBBS-1 birleşimi) | **Yumuşak, en az dolum** | Her grup nüfus payının en az %70'i dolmalı | [V] Hedef: TÜİK ADNKS'ye göre 18–34 nüfusunun bölge payları (sahadan önce son tablo indirilecek) |
| Eğitim/öğrenci durumu | **Yumuşak, en az dolum** | "Lise ve altı, öğrenci değil" grubu en az hedefin %60'ı | [V] Hedef: TÜİK Hanehalkı İşgücü Anketi'ne göre yaş bandına özgü eğitim dağılımı |

Bölge grupları:

| Grup | İBBS-1 bölgeleri |
| --- | --- |
| İstanbul | TR1 |
| Marmara ve Ege | TR2, TR3, TR4 |
| Orta Anadolu | TR5, TR7 |
| Akdeniz | TR6 |
| Karadeniz | TR8, TR9 |
| Doğu ve Güneydoğu | TRA, TRB, TRC |

Neden bölge ve eğitim yumuşak kota:

- Çevrimiçi paneller Doğu/Güneydoğu'yu, kırsalı ve üniversite dışındaki gençleri eksik temsil eder. Bu hücreleri sert kotayla doldurmak süreyi ve maliyeti hızla artırır, ya da firmayı düşük kaliteli kaynaklara iter.
- Yumuşak kota ve en az dolum eşiği, ağırlıklandırmanın aşırı büyük ağırlıklar üretmesini önler.

### 8.3 Ağırlıklandırma [K]

- Raking (yinelemeli oransal uyum) üç boyutta yapılır: yaş bandı × cinsiyet, bölge (6), eğitim (3: lise ve altı / üniversite öğrencisi / üniversite mezunu).
- Ağırlıklar [0,3; 3,0] aralığında kırpılır. Kish tasarım etkisi raporlanır; **1,6'yı aşarsa** ağırlıklı ve ağırlıksız sonuçlar eşit önemde verilir.
- Çekirdek (18–24) ve referans (25–34) kendi nüfus hedeflerine ayrı ayrı ağırlıklandırılır. Örneklemde 18–20'nin payı nüfustan yüksektir (kasıtlı); 18–24 toplamı raporlanırken bu dilim nüfus payına indirilir.
- İleride oyuncu tabanının yaş ve cinsiyet dağılımı ölçülürse aynı veri bu dağılıma da yeniden ağırlıklandırılır (plan §6.3).

### 8.4 Saha izleme [K]

- Günlük doluluk raporu: hücre × form.
- Günlük kalite raporu: eleme oranları, süre dağılımı, uydurma yanlış alarm oranı.
- Uydurma yanlış alarm oranı **%25'i aşarsa** saha durdurulur ve talimat metni gözden geçirilir.

---

## 9. Maliyet ve fizibilite: firmalardan istenecek bilgiler

Bu aşamada **hiçbir firmayla temas kurulmadı.** Aşağıdakiler, teklif istendiğinde her firmaya **aynı spesifikasyon sayfasıyla** sorulacaklardır. Spesifikasyon sayfası: §1 özeti, §8 kotaları, §3 süresi ve §7 kalite kuralları.

### 9.1 Teklif isteğine eklenecek standart bilgiler [K]

- **Hedef:** 750 geçerli tamamlanmış anket; yaş bantları ve kotalar §8'deki gibi; senaryo aralığı 600–950.
- **Süre:** medyan ~16 dk; tavan senaryo 22 dk.
- **Cihaz:** mobil öncelikli.
- **Soft launch:** n≈50, ayrı fiyatlandırılır.
- **Saha süresi:** 2 hafta hedef.
- **Platform:** anketi biz mi barındırırız, firma mı? Gerekli özellikler §10.5'te listelidir.

### 9.2 Her firmadan istenecekler

| Konu | Soru | Neden önemli |
| --- | --- | --- |
| Erişim | Türkiye'de aktif üye sayısı: 18–20, 21–24 ve 25–34 için ayrı ayrı; son 3 ay içinde en az bir anket tamamlamış üye | 18–20 hücresinin doldurulabilirliği |
| Kaynak | Kendi paneli mi, başka panellerden mi (yüzde olarak)? Üye nasıl toplanıyor? | Karışık kaynak, kaliteyi ve tekrar katılımı etkiler |
| Fizibilite | §8 kotalarıyla, verilen sürede kaç tamamlanmış anket mümkün? Hangi hücre zor? | Bölge/eğitim en az dolumunun gerçekçiliği |
| Fiyat | Tamamlanmış anket başına fiyat (CPI), yaş bandı ve süre bandına göre (12, 16, 20, 22 dk) | Süre geri adımlarının maliyet etkisi |
| Fiyat | Kurulum, programlama (onlar barındırırsa), soft launch, kota yönetimi ücretleri | Toplam maliyet |
| Kalite | Tekrar katılım ve sahtekârlık tespiti (cihaz parmak izi, kimlik doğrulama), hızlı geçenlerin elenmesi | §7 ile örtüşme |
| Kalite | **Bizim kurallarımızla elenenlerin yerine ücretsiz yeni katılımcı getiriliyor mu? Üst sınır var mı?** | Geçerli anket başına gerçek maliyet |
| Profil verisi | Yaş, cinsiyet, il/bölge, eğitim, öğrenci durumu profil verisinden eklenebiliyor mu? Ne kadar güncel? | Anketi ~1 dk kısaltır |
| Teşvik | Katılımcıya ne veriliyor, ne kadar? | Yanıt kalitesi ve etik |
| Mevzuat | KVKK: veri sorumlusu ve işleyen rolleri, VERBİS kaydı, verinin tutulduğu ülke (yurt dışı aktarım), saklama ve silme süresi | Hukuki uygunluk |
| Standart | ISO 20252 sertifikası, ESOMAR üyeliği ve çevrimiçi örneklem alıcıları için soru listesine yanıtı, TÜAD üyeliği | Karşılaştırılabilir kalite güvencesi |
| Deneyim | Son 2 yılda 18–24 yaş grubuyla yapılmış benzer çalışmalar (gizli bilgi vermeden) | Genç panel performansı |
| Teslim | Ham veri biçimi (CSV/SPSS), değişken sözlüğü, para-veri (zaman damgaları, cihaz), günlük ara teslim | §10.6 veri sözlüğüyle uyum |
| 2. aşama | 13–17 yaş için veli onaylı örneklem mümkün mü, hangi süreçle, hangi fiyatla? | İleriki planlama |

### 9.3 Teklifleri adil karşılaştırma [K]

- **Karşılaştırma birimi geçerli anket başına toplam maliyettir,** tamamlanmış anket başına fiyat değil:

  (CPI × tamamlanan + sabit ücretler) / (tamamlanan × beklenen geçerlilik oranı)

  Beklenen geçerlilik oranı, firmanın beyan ettiği ve soft launch'ta ölçülen eleme oranından gelir.
- **Puanlama tablosu:**

  | Ölçüt | Ağırlık |
  | --- | --- |
  | Geçerli anket başına maliyet | %35 |
  | Fizibilite (özellikle 18–20 ve en az dolum hücreleri) | %25 |
  | Kalite güvencesi ve yerine koyma koşulu | %20 |
  | KVKK ve standartlar | %10 |
  | Teslim ve platform uyumu | %10 |

  Ağırlıklar [V]: karar verici tarafından onaylanmalıdır.
- **Elenme ölçütleri:** KVKK sorularına yazılı yanıt vermeyen ya da yurt dışı aktarımı açıklamayan firma değerlendirmeye alınmaz.

---

## 10. Sahaya hazır anket akışı

### 10.1 Ekranlar

| # | Ekran | Metin (Türkçe, katılımcıya) | Programlama |
| --- | --- | --- | --- |
| 1 | Aydınlatma ve onay | KVKK aydınlatma metni (hukuk tarafından yazılacak [İ]). "Türk popüler kültürü üzerine bir araştırma. Yaklaşık 15–20 dakika sürer. Doğru ya da yanlış cevap yok." | Onay yoksa çıkış. Nadir adı geçmez. |
| 2 | Yaş | "Kaç yaşındasınız?" (tam sayı) | < 18 → çıkış. Kota hücresi atanır. |
| 3 | İl | Liste | Bölge grubu türetilir. |
| 4 | Hatırlama tanıtımı | "Şimdi sana bazı sorular soracağız. Aklına ilk gelen cevabı yaz. Bilmiyorsan ‘Aklıma gelmiyor’u seç. İnternette arama yapma." | |
| 5–12 | 8 hatırlama sorusu | Bkz. §10.2 | Sıra rastgele. İlk kutu + "Başka?" ile en çok 3 kutu. Otomatik tamamlama ve yazım önerisi yok. Yapıştırma olayı ve süre kaydedilir. Geri dönüş yok. |
| 13 | Tanıma tanıtımı | "Şimdi bazı adlar göreceksin. Her biri için sana uyanı seç. **Listede gerçek olmayan birkaç ad da var**; tanımadığın bir adı tanıyormuş gibi işaretleme." | |
| 14+ | 7 alan bloğu | Başlık: "Şimdi: ⟨alan başlığı⟩". Her ad için 3 seçenek (§10.3) | Blok sırası rastgele. Blok içi sıra rastgele. Form maddeleri `field-spec.json → forms[f]`. Dikkat kontrolleri: 2. bloğun ortası ve son bloğun ortası. Gösterim sırası ve süre kaydedilir. |
| — | Doğrulama | "Biliyorum" sonrası %30 olasılıkla, kişi başına en çok 8 (uydurma adlarda ve anahtarı olmayanlarda hiç): §10.4 | Seçenek sırası rastgele; "Emin değilim" her zaman en sonda. |
| ara | "Yarıyı geçtin" | 3. bloktan sonra | |
| son | Profil | §10.5 | Firmanın profil verisinden gelenler sorulmaz. |
| bitiş | Teşekkür | "Katıldığın için teşekkürler. Bu ankette gerçek olmayan bazı adlar da vardı; bunlar dikkat ölçümü içindi." | Bilgilendirme (debrief). |

### 10.2 Serbest hatırlama soruları [K]

Bankada olan sorular bankadaki metinleriyle aynıdır.

| Alan | Soru |
| --- | --- |
| Futbol | Türk milli takımında oynamış bir futbolcu söyle. |
| Dizi/film | Günümüz Türk dizi ya da film oyuncusu söyle. |
| Müzik | Bir Türk pop şarkıcısı söyle. |
| Tarih | Padişah olmayan ünlü bir Osmanlı söyle. |
| Tarih | Kurtuluş Savaşı’nda öne çıkan bir isim söyle. |
| Yeşilçam | Bir Yeşilçam oyuncusu söyle. |
| İnternet | Bir Türk YouTuber’ı, yayıncı ya da sosyal medya fenomeni söyle. *(bankada yok; keşif)* |
| Markalar | Bir Türk gıda ya da içecek markası söyle. |

### 10.3 Tanıma yanıt seçenekleri [K]

1. Kim olduğunu biliyorum
2. Adını duydum ama kim olduğunu bilmiyorum
3. Hiç duymadım

Markalarda "kim" yerine "ne" kullanılır.

### 10.4 Doğrulama soruları [K]

Seçenekler aşağıdadır; doğru anahtarlar `field-spec.json → items[].verification.correct` içindedir. Birden çok doğru seçenek olabilir (ör. Barbaros: "Denizci" ve "Asker ya da komutan").

| Alan | Soru | Seçenekler (+ Emin değilim) |
| --- | --- | --- |
| Futbol | Millî takımda ilk kez hangi dönemde oynadı? | 1970 öncesi / 1970–1989 / 1990–2009 / 2010 ve sonrası. Sınıra ±2 yıl yakınsa iki komşu dönem de doğru sayılır. |
| Dizi/film, Yeşilçam | Aşağıdakilerden hangisinde oynadı? | 1 doğru yapım + aynı alandaki başka adların 3 yapımı |
| Müzik | Daha çok hangi türde tanınır? | Pop / Rap–hip hop / Rock / Arabesk–fantezi |
| Tarih | Daha çok ne olarak tanınır? | Mimar, sanatçı, bilgin ya da yazar / Denizci / Devlet adamı ya da paşa / Asker ya da komutan / Halk kahramanı / Saray kadını |
| Markalar | Daha çok ne ile tanınır? | Market zinciri / Süt ürünleri / Bisküvi–çikolata–atıştırmalık / İçecek / Yağ, et ve temel gıda |
| İnternet | — | Doğrulama yok: güvenilir anahtar kaynağı yok [K] |

### 10.5 Profil soruları ve platform gereksinimleri

**Profil soruları** (firmadan gelmeyenler) [K]:

- cinsiyet;
- doğum yılı (yaş tutarlılığı için);
- eğitim ve öğrenci durumu;
- yerleşim büyüklüğü;
- günlük medya kullanımı: dizi/TV, YouTube, TikTok, Instagram, X, Twitch, Spotify ("hiç / haftada birkaç kez / her gün");
- futbol ilgisi (0–3);
- bilgi yarışması ilgisi (0–3).

Tuttuğu takım **sorulmaz** (gereksiz kişisel veri) [K].

**Platform gereksinimleri** [K]:

- form değişkeni ve kota hücresi içinde en az dolan atama;
- blok ve madde sırasının rastgeleleştirilmesi ve kaydı;
- koşullu soru (doğrulama) ve kişi başına sayaç;
- ekran başına süre;
- yapıştırma olayı kaydı;
- görünmez bal tuzağı alanı;
- geri düğmesini kapatma;
- mobil tek madde ekranı.

### 10.6 Veri sözlüğü (teslim edilecek değişkenler) [K]

| Değişken grubu | İçerik |
| --- | --- |
| Kimlik ve atama | `resp_id` (karma, panel kimliği değil), `form` (1–10), `cell` (yaş bandı × cinsiyet), `device`, `start_ts`, `end_ts` |
| Hatırlama | Soru başına `recall_<alan>_1..4` (metin), `recall_<alan>_none`, `recall_<alan>_sec`, `recall_<alan>_paste` |
| Tanıma | Madde başına (`FUT-E01` …): `rec_<id>` (1/2/3), `pos_<id>` (gösterim sırası), `sec_<id>`. Formda olmayan maddeler boş (planlı eksik). |
| Doğrulama | `ver_<id>` (seçilen seçenek), `ver_<id>_correct` (analizde hesaplanır) |
| Kontroller | `att_1`, `att_2`, `honeypot` |
| Profil | §10.5 |
| Ağırlık | `w_rake` (analizde hesaplanır) |

### 10.7 Analiz yöntemi (ön kayıtlı) [K]

1. **Temizleme.** §7 kuralları uygulanır; eleme akış tablosu raporlanır.
2. **Hatırlama kodlama.**
   - Cevaplar üretimdeki eşleştiriciyle (A+B ve takma adlar) **çevrimdışı** eşlenir.
   - Eşleşmeyenler iki kişi tarafından bağımsız kodlanır. %10'luk ortak altkümede uyum Cohen κ ile raporlanır.
   - Sonuç: soru başına ilk cevap payı ve "herhangi bir sırada anılma" payı (ağırlıklı, Wilson aralıklı).
3. **Birincil tanıma tahmini (madde düzeyi).**
   - "Biliyorum" ve "biliyorum + duydum" için ağırlıklı oranlar.
   - Alan düzeyindeki uydurma yanlış alarm oranıyla düzeltilmiş tanıma: (H − FA)/(1 − FA).
   - Wilson aralığı, etkin örneklemle.
4. **İkincil model (duyarlılık).** Karışık etkili lojistik regresyon:
   - bağımlı değişken: "biliyorum";
   - sabit etkiler: madde, yaş bandı, gösterim sırası (yorgunluk), alan bloğunun sırası;
   - rastgele etki: kişi;
   - ağırlıklar dahil.

   Madde tahminleri birincil tahminle karşılaştırılır; büyük farklar raporlanır.
5. **Gerçek bilgi katsayısı.** Alan başına doğrulama doğruluğu ("emin değilim" ayrı raporlanır) ve bilinçli tanıma.
6. **Endeks doğrulaması** (plan §10):
   - Spearman ρ ve bootstrap aralığı (katılımcı düzeyinde yeniden örnekleme);
   - AUC ve izotonik kalibrasyon;
   - ablasyon;
   - H1–H6 hipotezleri;
   - kalibrasyon kapısı kararı (ayrılmış maddelerde ρ ≥ 0,4 ve alt sınır ≥ 0,2, ayrıca H6). Karar onaya sunulur.
7. **Yaş karşılaştırmaları** madde grupları üzerinden yapılır (§4.2). Tek madde farkları yalnız betimsel verilir.
8. **Çapalı ilke.** Hiçbir sonuç mevcut cevapların değerini ya da kademesini otomatik değiştirmez. Panelden çıkan her öneri sürümlü bir yeniden kalibrasyon önerisi olarak, fark raporu ve onayla gelir (plan §7). Adaylar bankaya eklenmez.

---

## 11. Kararlar ve doğrulanması gereken varsayımlar

| # | Konu | Durum | Nasıl doğrulanır / kim karar verir |
| --- | --- | --- | --- |
| 1 | 5 alt blok × 2, 10 form, %40 gösterim | **Karar** | — |
| 2 | Alan blokları + başlık; blok sırası rastgele | **Karar** | Soft launch'ta blok sırası etkisi betimsel olarak bakılır |
| 3 | Yeşilçam ve Kurtuluş 1. aşamada; uluslararası spor 2. aşamada | **Karar** | — |
| 4 | Örneklem 175 / 425 / 150 | **Karar (öneri)** | Firma fizibilitesi ve bütçe; tablo §4 kaybı gösterir |
| 5 | Yumuşak bölge ve eğitim kotası, hedefleri TÜİK'ten | Karar + **varsayım** (hedef değerler) | Sahadan önce son TÜİK tabloları indirilir [İ] |
| 6 | Tasarım etkisi 1,3 | **Varsayım** | Saha sonrası Kish deff |
| 7 | Uydurma yanlış alarm %10 | **Varsayım** | Soft launch |
| 8 | Madde başına 3,5 sn, hatırlama sorusu başına 40 sn, medyan ~16 dk | **Varsayım** | Soft launch; §3.4 geri adımları |
| 9 | "Biliyorum" payı %40 (doğrulama sayısı için) | **Varsayım** | Soft launch |
| 10 | Kalite eşikleri | Karar; iki süre eşiği **varsayım** | Soft launch dağılımlarıyla bir kez ayarlanır, sonra donar |
| 11 | "Osmanlı sonrası devletin ulusal simgesi" kuralı | **Karar (sizin onayınıza açık)** | Onaylamazsanız kural kaldırılır ve yeniden çekiliş yapılır |
| 12 | Doğum ≤ 1885 Osmanlı ölçütü | **Karar** | Kurtuluş kuşağının bir kısmı (1886–1890 doğumlu) dışarıda kalır; Kurtuluş mevcut cevaplarla temsil ediliyor |
| 13 | Otomatik doğrulama anahtarları | **Varsayım** | [İ] 90 anahtar elle kontrol |
| 14 | Uydurma adların gerçekte olmadığı | **Varsayım** | [İ] web ve TÜRKPATENT araması |
| 15 | Teklif puanlama ağırlıkları | **Varsayım** | Karar verici onayı |
| 16 | 18+ ile sınır, 13–17 2. aşamada | **Karar** | — |

---

## 12. Sahadan önce yapılacaklar (kontrol listesi) [İ]

1. 35 uydurma adın web araması ve 5 uydurma markanın TÜRKPATENT araması. Bulunanlar `calibration-review.json → foils` içinde değiştirilir ve araç yeniden çalıştırılır.
2. 90 otomatik doğrulama anahtarı ve 74 elle yazılmış anahtar ikinci bir kişi tarafından kontrol edilir.
3. Aynur Aydan'ın birincil tanınırlığı kontrol edilir.
4. Gösterilen 239 adın yazımı tek tek okunur. Bu adım ekran görüntüleri üzerinden, test bağlantısında yapılır.
5. KVKK aydınlatma ve açık rıza metni hukuk tarafından yazılır. Gerekirse kurum etik onayı alınır.
6. TÜİK hedef tabloları indirilir; §8.2 hedefleri doldurulur.
7. "Osmanlı sonrası ulusal simge" kuralı onaylanır ya da değiştirilir.
8. Bütün bu değişikliklerden sonra `node pilot/tools/field-design.mjs` son kez çalıştırılır. `field-spec.json → preregistration` özetleri donar ve tarihlenir. **Bu andan sonra her değişiklik sapma olarak raporlanır.**
9. Platform programlanır. Her form için test bağlantısıyla 10 deneme yapılır ve veri sözlüğü doğrulanır.
10. Soft launch (n≈50). §3.4 ve §7 eşikleri ayarlanır, ayar not edilir. Ardından tam saha başlar.

---

## Ek: yeniden üretim

```bash
NODE_USE_ENV_PROXY=1 node pilot/tools/field-design.mjs
```

```bash
node --test pilot/tests/field-forms.test.mjs
```

- Girdi:
  - `pilot/out/calibration-items.json` (taslak);
  - `pilot/review/calibration-review.json` (elle kararlar);
  - pilot aday dosyaları;
  - Wikidata (önbellekli).
- Genel User-Agent kullanılır; `wikimedia.org` engellidir; Pageviews API kullanılmaz.
- Elle kararlar değişince araç yeniden çalıştırılır. Reddedilen adın yerine aynı katmandan yeni ad çekilir ve o ad da incelenir.
