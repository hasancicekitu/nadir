# Gündelik hayat ve çağrışım soruları (Task 6B)

Bu klasör, "Buzdolabında bulunabilecek bir şey söyle" türündeki açık uçlu gündelik soruların
**kaynağıdır**. Wikidata'dan gelmez: paylaşılan bir kavram sözlüğü, her sorunun o kavramlarla
ilişkisi ve bu ilişkiyi kademeye çeviren sürümlü bir kural vardır. Staging bankası
`node tools/stage-bank.mjs` ile bu dosyalardan kurulur (`tools/everyday.mjs`).

| Dosya | İçerik |
|---|---|
| `questions.mjs` | 50 soru: kimlik, kategori, alt kategori, istem, **kapsam notu**, ilgili konular |
| `registry/*.txt` | kavram sözlüğü: kararlı kimlik, Türkçe ad, eş anlamlılar, tanınırlık, özgüllük, gruplar |
| `relations/*.txt` | soru başına hangi kavram ya da grup, hangi düzeyde; dışlananlar; inceleme kuyruğu |
| `scoring.json` | ilişki → puan → kademe kuralı (sürümlü, geçici) |
| `signals/lexical-tr.json` | tek ölçülen sinyal: sözcük sıklığı (`pipeline/tools/everyday-lexical.mjs`) |
| `eval.json` | **dondurulmuş** değerlendirme girdileri (cevap listelerinden önce yazıldı; değiştirilmez) |

## 1. Kavram sözlüğü (`registry/*.txt`)

```
## mutfak-gerec | Mutfak gereçleri | ev/mutfak | fam=3 spec=2
Çatal
Kesme tahtası ~ Doğrama tahtası {fam=2}
Maşa {fam=2 spec=3}
+Bıçak
# yorum
```

- `## kimlik | ad | kategori/alt | fam=N spec=N` bir grup açar; satırdaki değerler grubun
  kavramları için varsayılandır.
- Kavram satırı: `Kanonik ad ~ eş anlamlı ~ eş anlamlı {fam= spec= id=}`.
  - Kimlik `kv:` + küçük harfli ad (boşluk `-`); Türkçe harfler korunur, böylece `kv:masa` ile
    `kv:maşa` ayrı kavramlardır. `id=` ile sabitlenebilir; bir kez yayımlanan kimlik değişmez.
  - `fam` (tanınırlık, 1–3): kavramın genel olarak ne kadar bilinen bir şey olduğu.
  - `spec` (özgüllük, 1–3): 1 = genel ad ("Meyve"), 3 = dar/uzman ad ("Kahve filtresi").
- `+Ad` var olan bir kavramı bu gruba da ekler (kavram yeniden tanımlanmaz).
- Her ad (kanonik ya da eş anlamlı) tek bir kavrama aittir; çakışma derleme hatasıdır.
  ASCII'ye katlanınca aynı olan kavramlar (Masa/Maşa) ikiz olarak işaretlenir ve **aynı soruda
  birlikte cevap olamaz** (eşleyici ayıramaz).
- Bir kavram bağlama özel kopyalanmaz ("Çöp kutusu park" gibi): aynı kavram bütün sorularda
  yeniden kullanılır; farkı ilişki taşır.

## 2. Soru-kavram ilişkileri (`relations/*.txt`)

```
@ ev-buzdolabi
core: Süt+; Yumurta; Peynir
typical: g:sut-urunleri -Margarin; Turşu
plausible: Maya?; Fare =Mouse — not
creative: İnsülin
remote: Oje
exclude: Kedi — canlı hayvan; Çorap
review: Krem — yüz kremi mi, krema mı?
ambiguous: Kart — kredi kartı mı, kimlik kartı mı?
```

- `@ soru-kimliği` bir blok açar. Bölümler: `core / typical / plausible / creative / remote`
  (ilişki düzeyi), `exclude`, `review`, `ambiguous`. Girintili satır önceki bölümü sürdürür; öğeler `;` ile
  ayrılır (notların içinde `;` kullanılmaz).
- Öğe biçimleri:
  - `Ad` – kavram; `Ad+` / `Ad-` bu soruda belirginliği bir adım artırır/azaltır;
  - `Ad?` – düşük güven (puan ortaya çekilir). Sözlükte olmayan `Ad?` derlemeyi bozmaz,
    **aday** olarak inceleme kuyruğuna gider; `?` olmadan bilinmeyen ad hatadır;
  - `Ad — not` – karar gerekçesi (karar kaydına yazılır);
  - `g:grup -Ad -Ad` – grubun bütün üyeleri, belirtilenler hariç;
  - `A =B` – "A, burada B demek": B kavramdır, A bu soruda B'nin ek yazımı olur
    (`Fare =Mouse` ofiste). A başka bir cevabın adıysa derleme hatası verir.
- `exclude:` sözlükte olmayan adları da kabul eder (reddedilen aday olarak kaydedilir).
  `review:` serbest metin alır.
- `ambiguous:` bu soruda birden çok cevaba uyan, kendisi cevap olmayan yazımları listeler
  ("Kart" torpidoda: Ruhsat mı, Kredi kartı mı?). Oyuncuya puan vermeyen bir ipucu döner
  ("Hangisini kastettin?"). Metin aynı soruda bir cevabın yazımıysa derleme hatası verir.
- Kapsam dışı ya da özelliği tipik olarak taşımayan adaylar (`kırmızı` sorusunda Sarı kart,
  `cam` sorusunda Kupa) silinmez, gerekçesiyle `exclude:`'a taşınır; karar kaydında kalır.
- Çakışma önceliği (uyarı olarak kaydedilir, sessizce çözülmez):
  **exclude > review > en güçlü açık düzey > en güçlü grup düzeyi**.
- Başka bir soruya da cevap olan kavram bu yüzden reddedilmez: geçerlilik soruya özeldir.

### Düzey ölçütü (`scoring.json` → `rubric`)

| Düzey | Anlamı |
|---|---|
| core | Bu bağlamın ilk akla gelen, neredeyse her zaman bulunan örneği |
| typical | Sık bulunan ya da kullanılan; çoğu oyuncunun düşünebileceği şey |
| plausible | Makul olarak bulunur ama tipik değildir |
| creative | Geçerli ama beklenmedik; gerçekçi bir senaryoda doğru |
| remote | Geçerli ama uzak çağrışım; gerçek ve savunulabilir |

Geçerlilik ölçütü: gerçek hayatta makul bir çağrışım ve sorunun kapsam notuna uygunluk.
Sınırda kalanlar `review:` ya da `?` ile inceleme kuyruğuna gider, bankaya girmez.

### Kalite denetimi kuralları (`rules.json`) ve editör kararları (`editorial-decisions.json`)

Sorunun sözü bütün sorulara aynı biçimde uygulanır; tek tek satır düzeltmesiyle değil:

- **Etiketler** kavrama ad ya da sözlük grubu üzerinden bağlanır. Örnekler:
  `ses-koku` (Kahkaha, Ölüm sessizliği), `sure-an` (Zaman, Uzatma dakikaları),
  `canli` (hayvan ve kişi grupları), `mulk-demirbas` (sayaçlar, musluk, kombi),
  `sebekeye-sabit` (metro, asansör).
- **Soru kuralları** bir etiketin hangi sorularda geçersiz olduğunu söyler:
  - "görebileceğin / görülen" → ses, koku ve süre sayılmaz;
  - nesne isteyen sorular → bunlara ek olarak jest ve etkinlik de sayılmaz;
  - "bir eşya söyle" → hayvan ve kişi sayılmaz;
  - taşınma → mülke ait demirbaş sayılmaz;
  - "prize takılarak" → şebekeye sabit sistem sayılmaz;
  - "pille çalışan" → pilin kendisi sayılmaz.
- **Kural ya da editör kararıyla dışlanan ilişki** bankaya girmez. Karar kaydında düzeyi,
  puanı ve kademesiyle durur (`decision: exclude`, `rule` ya da `editorial`).
- **Editör kararı** (`keep` / `exclude`) kim, ne zaman ve hangi gerekçeyle bilgisini taşır.
  `evalRulings` dondurulmuş değerlendirme setindeki bir girdi için sahibin hükmüdür: set ve ilk
  çalıştırma değişmez; sonuçta `pass` (ilk beklenti) ile `passWithRulings` yan yana durur.
- **İnceleme kuralları** kuyruktaki açık durumları çözer: marka, şaka/kurgu, istenmeyen, soyut/mecaz,
  bağlam dışı, kişi. Kavramı artık sözlükte olan eski notlar da kendiliğinden kapanır. Kalanlar bir
  risk sınıfıyla bekler: sözlükte olmayan aday, kavram eksik, kimlik/eşseslilik, kapsam sorusu.
- Adı geçen kavram, grup ya da soru bulunamazsa derleme hata verir; kurallar sessizce eskimez.
- `qc/sample-*.json`: yaratıcı ve uzak ilişkilerden tohumlu, katmanlı örneklem ve hükümleri
  (`pipeline/tools/everyday-qc-sample.mjs`).

## 3. Bağlamsal nadirlik (`scoring.json`)

Puan 0–100 (yüksek = bu soruda kolay akla gelen), yalnızca **o ilişkiye** bağlıdır:

```
puan = düzey tabanı (core 76, typical 58, plausible 42, creative 29, remote 16)
     + tanınırlık (fam3 +6, fam2 0, fam1 −6)
     + özgüllük (spec1 +5, spec2 0, spec3 −6)
     + belirginlik (her + / − için ±7)
     + sözcük sıklığı: clamp((log10(sayım) − 3.0) / 1.5, −1, 1) × 2   (ölçülmeyen: 0)
düşük güven (?): puan 50'ye (T4 ortası) doğru yarı yarıya çekilir
kademe: ≥80 T1, ≥68 T2, ≥56 T3, ≥47 T4, ≥24 T5, altı T6   (sürüm 0.2.1; T3 eşiği typical tabanının 2 puan altında, sözcük sıklığı orada kademe değiştiremez)
```

- Kademeler oyuncu payını anlatır (T1 ≥%20 … T6 <%0.5): 200 cevaplı bir soruda yalnızca birkaç
  cevap T1-T2 olabilir. 0.1.0 sürümü yaygın kademeleri şişiriyordu; ayar gerekçesi ve eski değerler
  `scoring.json → calibration.history` içinde.
- Editör girdileri (düzey, fam, spec, belirginlik, güven) ile ölçülen sinyal (sözcük sıklığı)
  karar kaydında ayrı alanlardır (`parts`, `evidence`).
- Sayfa görüntüleme, site bağlantısı ya da genel popülerlik kullanılmaz; oyuncu yüzdesi
  uydurulmaz. Kanıt yokluğu nadirlik sayılmaz: ölçülmeyen kavram 0 alır, düşük güven ortaya çeker.
- Bir kademe diğer cevaplara, sıraya ya da havuz büyüklüğüne bakmaz; testler karışık sıralı,
  ters sıralı ve yarıya indirilmiş havuzla kurulan bankalarda kademelerin aynı kaldığını doğrular.
- Bütün kademeler **geçicidir** (`meta.rarity.provisional: true`); oyuncu verisi gelince
  yeniden ayarlanacak (Task 7 değil).

## 4. Eşleme

Sorular `inflection: 'tr'` taşır: eşleyici, tam ve katlanmış eşleşme yoksa son sözcükteki
güvenli çoğul/iyelik eklerini dener ("Tabaklar" → Tabak, "Diş fırçaları" → Diş fırçası). Bu
yalnızca bilinen bir cevaba tam eşleşmeyle sonuçlanır; serbest bulanık ya da anlamsal eşleme yoktur.
Birden çok cevabın ortak sözcüğü ("Diş" → Diş fırçası / Diş macunu) cevap olmayan bir ipucu alır.

Sorular ayrıca `knownScope: 'category'` taşır. Eşleyicinin "bu yazım başka bir sorunun bilinen
cevabı, bulanık düzeltme yapma" koruması, gündelik cevaplar için yalnızca kendi kategorileri
içinde geçerlidir. Böylece binlerce gündelik kelime (Kart, Top, Saat...) eski 181 sorunun yazım
hatası düzeltmesini ya da bilinmeyen-cevap davranışını değiştirmez; eski sorular eskisi gibi çalışır.
Bu alanı taşımayan sorular için davranış değişmedi.

## 5. Çıktılar

`staging/meta/everyday-decisions.json` (her dahil/dışla/inceleme kararı, düzey, puan parçaları,
kaynak satırı), `everyday-review.json` (inceleme kuyruğu ve yazım uyarıları),
`everyday-eval.json` (ilk çalıştırma ve güncel çalıştırma), `summary.json → everyday`.
