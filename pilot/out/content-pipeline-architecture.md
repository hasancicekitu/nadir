# Nadir içerik veri hattı: denetim, mimari önerisi, geçiş planı ve yol haritası

Hazırlandı: 2026-12-18. **Yalnız öneri.**

> **Ürün kararı (2026-12-18):** Sonraki geliştirme önceliği bu belgedeki yeniden kullanılabilir otomatik içerik hattıdır (Wikidata, Wikipedia ve alana uygun kaynaklar). Yabancı popüler kültür, spor, oyun, internet kültürü ve gündelik yaşam belirgin biçimde genişletilecek (hedef: turların %45’i yabancı). Karar günlüğü: `pilot/product-decisions.md`; devir notu: `pilot/HANDOVER.md`.

- Üretim dosyalarına dokunulmadı; commit, push ya da merge yok.
- Bu belge için iki salt okuma ölçüm yapıldı:
  - Bankadaki 3.653 cevabın Wikidata’da karşılığı var mı? 39 SPARQL isteği, önbellek `pilot/cache/`.
  - Cevap eklemek mevcut cevapların seviyesini değiştiriyor mu? Yerel hesap, ağ yok.
- Wikimedia Pageviews API’ye istek yapılmadı.

---

## 0. Özet

1. **Pilot kodunun çoğu yeniden kullanılabilir.** HTTP katmanı, Wikidata istemcisi, mevcut cevap bağlama, kanıt/bant motoru, ad çakışması, eşleştirici kuru çalıştırması ve insan kararını koruyan sayfalar soru bağımsız. Ölçeklenmeyen tek parça soru başına yazılmış `specs/*.mjs`. Bunların yerine **varlık profilleri** gelmeli (kişi, yer, film, şarkı, marka, yemek…). Soru tanımı bu profillere parametre verir.
2. **Her cevaba kalıcı bir kimlik verilebilir, ama ada bakarak değil.**
   - 3.653 cevabın %85’i (3.116) Türkçe ad ya da takma adıyla birebir bir Wikidata öğesine denk geliyor.
   - Yalnız %41’i (1.500) **tek** bir öğeye denk geliyor. İllerin hiçbiri tekil değil: “Ankara” hem il hem şehir hem ilçe.
   - Bağlama, sorunun varlık türü kısıtıyla yapılmalı.
   - %15 (537) için hiç eşleşme yok. Mutfakta oran %44. Bunlar editör kimliği (`ed:`) alır.
3. **Bankanın kaynağı yapılandırılmış veriye taşınmalı:**
   - cevap = varlık kimliği + soruya özel kabul edilen yazımlar + kaynak, karar ve tarih kayıtları;
   - oyunun yüklediği `data/questions/*.json` biçimi aynı kalır;
   - geçiş, “derleme çıktısı birebir aynı” kontrolüyle adım adım yapılır.
4. **Önemli bulgu: liste uzunluğu seviyeleri değiştiriyor.**
   - `build-bank` sıra → yüzde dönüşümünü listenin uzunluğuna göre yapıyor.
   - Her derlenmiş soruya yalnız 5 cevap eklemek 3.066 mevcut cevabın **113’ünün** seviyesini değiştiriyor; 20 cevap eklemek 347’sini.
   - Kayma iki yönde: liste 45 cevabı geçince eğrinin üssü değişiyor.
   - Yeni cevap eklemeden önce bir **seviye değişimi kapısı** ve tercihen listeden bağımsız bir nadirlik modeli gerekiyor.
5. **Sayfa görüntülemeleri faydalı ama yalnız bir sıralama yardımı.**
   - Okuma ilgisini ölçer, akla gelmeyi ölçmez.
   - Pilotta dil sayısının editör sırasıyla uyumu soruya göre çok değişti (Spearman 0,31–0,65).
   - Sinyaller insan puanlarına ve sonra oyuncu verisine göre kalibre edilmeden yüzde ya da seviye üretmemeli.
6. **Her şey çevrim dışı ve editoryal kalmalı.** Çalışma anında Wikidata/Wikipedia çağrısı yapılmamalı. Çalışma anına önerilebilecek tek şeyler, derleme sırasında dosyaya yazılan küçük alanlar (cevap kimliği, istenirse kaynak bağlantısı).
7. **Sessizce eskiyen kapalı listeler** en ucuz ve en acil iş.
   - 29 kapalı sorunun bir kısmı zamanla büyür: cumhurbaşkanları, NBA’de oynamış Türkler, UNESCO listesi, olimpiyat madalyalı dallar, Orhan Pamuk romanları, Eurovision. Bir kısmı yasa değişikliğiyle değişir: ilçe ve büyükşehir sayıları.
   - Bu listeler eksik kalırsa oyuncuya kesin “Bu listede yok” deniyor.

---

## 1. Denetim: bugünkü durum

### 1.1 Üretim içerik modeli

| Konu | Bugün |
| --- | --- |
| Kaynak | `tools/bank-src/NN-*.mjs`: elle yazılan dize `"Metin | yazım | yazım =ağırlık; …"`. Kategori başına bir modül. |
| Derleme | `tools/build-bank.mjs` → `data/questions/*.json`, `manifest.json`, `gazetteer.json` |
| Cevap alanları | `text`, `aliases`, `pop`, isteğe bağlı `note`. **Kimlik, kaynak, tarih ve doğrulama kaydı yok.** |
| `pop` | Editör tahmini: sıradaki konuma göre Zipf eğrisi (`100 / sıra^s`, `s` liste uzunluğuna göre 1,35 / 1,3 / 1,15), toplam 100’e ölçeklenir. İsteğe bağlı `=N` ile elle ağırlık. |
| Seviye | `pop` üzerinden `TIERS` (Yüzey … Hadal). Puan buna bağlı. |
| Gazetteer | 543 yer (il, ilçe, ülke, bölge), açıklamalı. Eşleştirici korumasında kullanılıyor. |
| Doğrulama | `tools/check-bank.mjs`: soru, kategori ve kalıp kuralları, çakışan yazım, her yazımın kendi cevabına gitmesi, yakın çiftler. |
| Çalışma anı | Statik JSON. `EstimateProvider` / `PlayerStatsProvider` (en az 200 örnek). `eventLog` olayları ileride `POST /answers` için hazır biçimde. |
| Ölçek | 111 soru (29 kapalı, 82 derlenmiş), 3.653 cevap, 10 kategori |

### 1.2 Pilot ne yaptı, ne öğrendik

| Soru | Mevcut | Bağlanan mevcut | Yeni aday | Öneride (yüksek/orta) | Ad çakışması | Spearman (editör sırası ↔ dil sayısı) |
| --- | --- | --- | --- | --- | --- | --- |
| yer-antik | 49 | 48/49 | 2.285 | 1.259 | 95 | 0,65 |
| spor-futbolcu | 56 | 56/56 | 714 | 705 | 0 | 0,31 |
| tarih-osmanli-kisi | 38 | 37/38 | 2.370 | 2.268 | 68 | 0,52 |

Öğrenilenler:

- **Keşif kolay, ayıklama zor.** Üç soru için ~5.400 aday çıktı. İnceleme sırası (kısa liste) ve kesin kurallar (hard fail) olmadan bu sayı işlenemez.
- **Tür kısıtı şart:**
  - Antik kentlerde “liste maddesi” ve “höyük” sınıfları ayrıştırılmak zorunda kaldı.
  - Osmanlı kişilerinde kaynaklar zayıf kaldı; bant en fazla “orta” ile sınırlandı.
  - Futbolcuda kadın oyuncular kural gereği dışarıda (karar sizin).
- **Bazı sorular editoryal karar ister:** Çatalhöyük antik kent mi, Ani sayılır mı… Bunlar kod değil, kayıt altına alınmış kararlar olmalı.
- **Eşleştirici etkisi gerçek:**
  - Ad eklemek, başka cevapların yazım toleransını bozabiliyor (Topuz/Topal örneği).
  - Her içerik değişikliği eşleştirici kuru çalıştırmasından geçmeli; pilotta bu var.
- **Sayfa görüntüleme API’si** genel istemcilere 1–2 istekte 429 döndü. İletişim bilgili User-Agent ister; bu karar size ait.

### 1.3 Ölçüm: bankadaki cevaplar Wikidata’ya bağlanabilir mi?

Her cevabın yazımları Wikidata Türkçe etiket ve takma adlarıyla birebir karşılaştırıldı. Anlam ayrımı, kategori ve liste sayfaları hariç tutuldu.

| Kategori | Cevap | En az bir öğe | Tek öğe | 4+ öğe (çok anlamlı) |
| --- | --- | --- | --- | --- |
| iller | 232 | 232 (%100) | 0 | 117 |
| yerler | 338 | 331 (%98) | 78 | 167 |
| doga | 397 | 344 (%87) | 132 | 108 |
| mutfak | 433 | 243 (%56) | 163 | 33 |
| tarih | 329 | 296 (%90) | 111 | 108 |
| edebiyat | 352 | 321 (%91) | 187 | 59 |
| sinema | 421 | 399 (%95) | 267 | 43 |
| muzik | 395 | 312 (%79) | 201 | 41 |
| spor | 328 | 298 (%91) | 192 | 40 |
| gundelik | 428 | 340 (%79) | 169 | 92 |
| **Toplam** | **3.653** | **3.116 (%85)** | **1.500 (%41)** | — |

Bu bir **üst sınır**. Ad eşleşmesi doğru öğe demek değil; “tek öğe” de yanlış öğe olabilir. Sonuç:

- Kimlik bağlamanın ağır yükü anlam ayrımı. Yaklaşık 1.600 cevap birden fazla öğeye denk geliyor.
- Mutfak ve gündelik yaşamın bir kısmı Wikidata’da hiç yok.

### 1.4 Ölçüm: cevap eklemek mevcut seviyeleri oynatıyor

Gerçek `buildQuestion()` ile, her derlenmiş sorunun sonuna sahte cevaplar eklenerek hesaplandı:

| Soru başına eklenen | Seviyesi değişen mevcut cevap (3.066’dan) | Daha derin seviyeye inen |
| --- | --- | --- |
| 5 | 113 | 28 |
| 20 | 347 | 25 |

Örnek: `yer-tatil` sorusunda Kızkalesi 0,48 → 0,63, Hadal → Abis.

- Liste 45’i geçince eğri yassılıyor (`s` 1,3 → 1,15). Bu yüzden kuyruktaki cevaplar **daha sık** görünmeye başlıyor.
- Yani pilotun önerdiği yüzlerce cevabı eklemek, oyuncunun bugün aldığı puanları da değiştirir.
- Bu, içerik hattında açık bir kontrol noktası gerektiriyor (§8.4).

---

## 2. Soru 1 — Pilotun hangi parçaları yeniden kullanılır?

| Pilot parçası | Görevi | Karar |
| --- | --- | --- |
| `lib/http.mjs` | Önbellek, hız sınırı, `Retry-After`, engelli alan adı, çevrim dışı mod, uydurma UA yok | **Olduğu gibi** çekirdeğe |
| `lib/wikidata.mjs` | SPARQL, Türkçe Vikipedi kategori yürüyüşü (mwapi), toplu `describe`, etiketler | **Olduğu gibi**. `describe` alanları profil tarafından seçilebilir olmalı. |
| `lib/link.mjs` + `pipeline.lookupByName` | Mevcut cevabı oyunun normalizasyonuyla varlığa bağlama (tam ad → takma ad → bir harf farkı → elle) | **Genelleştir**: bütün bankanın bağlayıcısı olur. Tür kısıtı eklenir (§4). |
| `lib/confidence.mjs` | Kanıt / kesin ret / işaret → güven ve bant | **Olduğu gibi**: genel doğrulama motoru. Kurallar profillere taşınır. |
| `lib/conflicts.mjs` | Aynı yazılan iki adın çözülmesi | **Olduğu gibi** |
| `lib/collisions.mjs` | Gerçek eşleştiriciyle kuru çalıştırma | **Olduğu gibi**. Her değişikliğin zorunlu kapısı. |
| `lib/sheets.mjs` | İnsan kararını hiç ezmeyen CSV birleştirme | **Olduğu gibi**. Ancak gerçek kayıt JSON’a taşınır, CSV/Sheets bir görünüm olur. |
| `lib/familiarity.mjs`, `lib/signals.mjs`, `lib/pageviews.mjs` | Türkçe makale boyu, kategori üyeliği, dil sayısı, sayfa görüntüleme (kapalı) | **Sinyal eklentisi** olarak. Sayfa görüntüleme varsayılan kapalı kalır. |
| `lib/shortlist.mjs`, `tools/shortlist.mjs` | İnceleme önceliği, ≤100 satırlık kısa liste | **İnceleme kuyruğu sıralayıcısı** olur |
| `lib/report.mjs` | Soru başına rapor | Genelleştir: “çalışma raporu” + “tazelik raporu” |
| `lib/pipeline.mjs` (`runQuestion`) | Uçtan uca tek soru | **Bölünür**: keşif → bağlama → tanım → doğrulama → çakışma → kuru çalıştırma → kuyruk aşamaları, ara durum diske yazılır |
| `specs/<id>.mjs` | Soru başına kaynak + kural kodu | **Ölçeklenmeyen parça.** Profil + parametre yapısına bölünür (§3.3). |
| `specs/spor-futbolcu.aliases.mjs` | Yazım önerileri (kod içinde veri) | Veriye taşınır (yazım kaydı, §5) |
| `matcher-lab`, `match-proposal`, `match-baseline`, `verify-ab` | Eşleştirici incelemesi | Tek seferlik inceleme araçları. **`verify-ab` yaklaşımı** (eski/yeni eşleştiriciyi aynı girdilerle karşılaştırma) içerik hattının regresyon kapısına dönüşür. |
| Testler (`logic`, `shortlist`, `net`, `matcher-proposal`) | Ağsız birim testleri | Çekirdekle birlikte taşınır |

---

## 3. Hedef mimari

### 3.1 İlke

**Oyunun yüklediği dosya biçimi değişmez.** İçerik hattı daha zengin bir kaynaktan bugünkü `data/` dosyalarını üretir. Çalışma anı, puanlama ve arayüz bu hattan habersizdir.

### 3.2 Katmanlar

```
┌──────────── çevrim dışı (editör makinesi / zamanlanmış iş) ─────────────────────┐
│                                                                                 │
│  Kaynak bağdaştırıcıları   Wikidata SPARQL · Wikidata varlık API · trwiki       │
│  (önbellekli, hız sınırlı) kategorileri ve liste maddeleri (mwapi) · editör     │
│                            listeleri (CSV) · [sonra] oyuncu "listede yok"       │
│                            özetleri                                             │
│            │                                                                    │
│            ▼                                                                    │
│  Varlık profilleri  kişi · yer · eser (film/dizi/kitap/şarkı) · grup/kulüp ·    │
│  (tür kuralları)    marka/kurum · yemek/ürün · kavram                           │
│            │  soru tanımı = profil + parametreler + üyelik kuralı               │
│            ▼                                                                    │
│  Aşamalar: keşif → bağlama → tanımlama → doğrulama → çakışma → eşleştirici kuru │
│            çalıştırması → seviye değişimi kontrolü → inceleme kuyruğu           │
│            │                                                                    │
│            ▼                                                                    │
│  İçerik deposu (git’te JSON)                                                    │
│   content/entities/   varlık kayıtları (kimlik, adlar, kaynaklar, tarihler)     │
│   content/questions/  soru tanımları (bugünkü bank-src alanları + profil)       │
│   content/answers/    soru başına üyelik (varlık, yazımlar, sıra, karar)        │
│   content/decisions/  değişmez karar günlüğü                                    │
│   (aday havuzları ve ham yanıtlar git’e girmez: üretilir, önbellektir)          │
│            │                                                                    │
│            ▼                                                                    │
│  Derleme + kapılar  build → data/*.json (bugünkü biçim) · check-bank ·          │
│                     içerik kontrolleri · eşleştirici regresyon karşılaştırması  │
└─────────────────────────────────────────────────────────────────────────────────┘
                     │  yalnız statik dosya
                     ▼
            Oyun (tarayıcı): değişmez. Yerel eşleştirici, statik veri.
```

### 3.3 Profil + soru tanımı (soru başına betik yerine)

```js
// content/profiles/person.mjs  (yeniden kullanılır)
export default {
  id: 'person',
  wikidata: { instanceOf: ['Q5'] },                // insan
  describe: ['P27', 'P106', 'P569', 'P570', 'P21'], // vatandaşlık, meslek, doğum, ölüm, cinsiyet
  names: { primary: 'trLabel', aliasFrom: ['trAliases', 'trTitle'], singleNames: 'question-level-only' },
  checks: ['has-turkish-name', 'not-disambiguation', 'not-list-article'],
};

// content/questions/spor-futbolcu.json  (yalnız parametre)
{
  "id": "spor-futbolcu", "prompt": "Türk milli takımında oynamış bir futbolcu söyle.",
  "setType": "curated", "profile": "person",
  "membership": {
    "rule": "plays-for-team", "team": "Q…(A milli takım)",
    "sex": "male",                                   // sizin kararınız (kadın futbolu dışarıda)
    "sources": ["wd:P54", "trwiki-category:…"]
  },
  "decisions": [{ "id": "women", "decision": "excluded", "by": "editör", "at": "2026-12-18" }]
}
```

- Yeni bir soru çoğu zaman **yeni kod yazmadan** eklenir: mevcut profil + parametre.
- Kod yalnız yeni bir varlık türü ya da yeni bir kural gerektiğinde yazılır. Örnek: “en az bir sezon Süper Lig’de oynamış” gibi tarih aralığı içeren kurallar.
- Profil kataloğu sınırlı: kişi, yer, eser, grup/kulüp, marka/kurum, yemek/ürün, kavram, olay. Bunlar bankadaki 111 sorunun hepsini karşılamaya yetiyor.

### 3.4 Depolama

- **Git’te JSON.** Bugünkü ölçek (3,6 bin cevap, birkaç bin varlık) için yeterli. Farklar okunabilir, inceleme PR üzerinden yapılır.
  - Aday havuzları büyük (3 soruda 5,4 bin; tüm oyunda 50–100 bin olabilir). Bunlar git dışında, `pilot/cache` gibi üretilen ve silinebilen bir alanda kalır.
  - Git’e yalnız **kabul edilen varlıklar ve kararlar** girer.
- İleride çok editörlü bir arayüz gerekirse SQLite ya da küçük bir veritabanı düşünülebilir. Şimdi gerek yok.

---

## 4. Soru 2 — Her cevaba kalıcı kimlik

**Kimlik biçimi:**

- `wd:Q…`: Wikidata öğesi varsa.
- `ed:<kategori>/<slug>`: öğe yoksa. Örnek: `ed:mutfak/kalem-boregi`.
  - Pilotta kullanılan `ed:<soru>:<sıra>` **sıraya bağlı olduğu için kalıcı değil.** Bırakılmalı.
- Kimlik **varlığı** gösterir, soruyu değil.
  - Sergen Yalçın hem futbolcu hem teknik direktör sorusunda aynı `wd:` kimliğiyle durur.
  - Bu, eşleştiricinin “başka sorunun cevabı” mantığını (B) ileride adlar yerine kimliklerle yapmayı da sağlar.

**Bağlama süreci (tür kısıtlı):**

1. Sorunun profili aday kümesini daraltır. Sınıf (P31/P279), ülke (P17/P27/P495), dönem gibi kısıtlar uygulanır. Ölçüm gösteriyor ki adla arama tek başına yetmez: illerde %0 tekil.
2. Daraltılmış küme içinde oyunun kendi normalizasyonuyla ad eşleşmesi aranır: tam ad → takma ad → bir harf farkı. Pilotun `link.mjs`’i bunu yapıyor.
3. Tek aday çıkarsa `linkedVia` kaydıyla önerilir. Birden çok aday ya da hiç aday yoksa inceleme kuyruğuna düşer. Her bağlantı **bir kez** insan onayından geçer; büyük kategorilerde rastgele örneklemeyle toplu onay yapılabilir.
4. Hiçbir öğeye bağlanmayan cevap `ed:` kimliği alır. Bu bir hata değil: mutfak ve gündelik kavramların bir kısmı Wikidata’da yok.

**Bilinen tuzaklar:**

- **Ayrıntı düzeyi:** il ↔ şehir ↔ belediye ↔ ilçe; yemek ↔ malzeme; grup ↔ üye; film ↔ dizi ↔ seri. Doğru düzeyi profil seçer, istisnalar karar olarak kaydedilir.
- **Birleşen ve silinen öğeler:** tazeleme işi yönlendirmeleri çözer, kimliği günceller, silineni işaretler (§9).
- **Tek varlık, iki cevap:** aynı sorudaki iki cevap tek öğeye bağlanırsa bu bir bulgudur (pilotta `sharedLinks`). Ya çift kayıt vardır ya ayrıntı düzeyi yanlıştır.

**Tahmini iş yükü:**

- ~1.500 cevap büyük olasılıkla otomatik ve tekil bağlanır; bunlar örneklemeyle onaylanır.
- ~1.600 cevap tür kısıtıyla çoğunlukla tekilleşir; kalanı tek tek bakılır.
- ~540 cevap `ed:` kimliği alır ya da elle bağlanır.

---

## 5. Soru 3 — Kaynaklar, yazımlar, köken ve doğrulama tarihleri

**Varlık kaydı** (`content/entities/…`):

```jsonc
{
  "id": "wd:Q315309",
  "type": "person",
  "names": { "tr": "İlhan Mansız", "en": "İlhan Mansız" },
  "entityAliases": [                              // varlığın gerçek adları (bağlamdan bağımsız)
    { "text": "İlhan Mansız", "lang": "tr", "source": "wikidata", "retrievedAt": "2026-12-18" }
  ],
  "facts": {                                      // her olgu kaynak ve tarihle
    "P54": [{ "value": "Q…", "source": "wikidata", "rev": 2345678901, "retrievedAt": "2026-12-18" }]
  },
  "links": {                                      // URL türetilir; kimlik ve başlık saklanır
    "wikidata": { "qid": "Q315309", "rev": 2345678901 },
    "trwiki": { "title": "İlhan Mansız", "pageId": 12345 },
    "enwiki": { "title": "İlhan Mansız" }
  },
  "lastVerified": { "at": "2026-12-18", "by": "refresh-job", "result": "unchanged" }
}
```

**Soru üyeliği** (`content/answers/<soru>.json`):

```jsonc
{
  "questionId": "spor-futbolcu",
  "ruleVersion": 3,                                // üyelik kuralı değişirse yeniden inceleme tetiklenir
  "answers": [{
    "entityId": "wd:Q…",
    "display": "Lefter Küçükandonyadis",
    "spellings": [                                 // eşleştiricinin kabul ettiği yazımlar: SORUYA özel
      { "text": "Lefter", "kind": "single-name", "status": "accepted", "decision": "d-2026-12-18-07" },
      { "text": "Küçükandonyadis", "kind": "surname", "status": "accepted", "decision": "d-2026-12-18-07" }
    ],
    "membershipEvidence": [{ "claim": "P54 = A milli takım", "source": "wikidata", "retrievedAt": "2026-12-18" }],
    "order": 9,                                    // editoryal sıra (nadirlik girdisi)
    "rarity": { "weightOverride": null, "locked": false },
    "status": "active",                            // active | retired
    "note": "…",                                   // kendi metnimiz (Vikipedi metni kopyalanmaz)
    "addedBy": "…", "addedAt": "…"
  }]
}
```

**İlkeler:**

- **İki tür takma ad ayrı tutulur:**
  - Varlığın gerçek adları: tam ad, eski yazım, yabancı ad.
  - Sorunun kabul ettiği yazımlar: “Tugay”, “Rüştü” gibi tek adlar.
  - Bugün uyguladığımız 16 yazım ikinci türden. Başka bir soruda aynı ad başka birini gösterebilir.
- **Her olgu ve yazım** kaynağıyla (`wikidata`, `trwiki`, `editör`), revizyon numarasıyla ve alınma tarihiyle saklanır. Böylece bir çalıştırma tekrarlanabilir.
- **URL saklanmaz, türetilir.** `qid`, `title` ve `pageId` saklanır; başlık değişse de sayfa kimliği kalır.
- **Lisans:**
  - Wikidata CC0: olgular serbestçe saklanabilir.
  - Vikipedi metni CC BY-SA: metin kopyalanmaz, yalnız başlık ve kimlik saklanır. Notlar kendi metnimizdir.
- **Karar günlüğü değişmez:** `content/decisions/` altında kim, ne zaman, neden. Yeniden çalıştırmalar bu kararları asla ezmez; pilotun CSV birleştirme kuralı aynen korunur.
- **`lastVerified`** hem varlıkta hem üyelikte tutulur. İkisi farklı şeyler: “olgu hâlâ böyle” ile “hâlâ bu sorunun cevabı”.

---

## 6. Soru 4 — Alanlar arasında aday keşfi

Keşif profil üzerinden yapılır: sınıf kümesi + kısıtlar + Türkçe bağlam + Türkçe Vikipedi kategorileri + gerekirse editör listesi. Alanların Wikidata ve Vikipedi kapsamı çok farklı:

| Alan | Bankadaki örnek | Wikidata yaklaşımı | trwiki / diğer | Beklenen kalite | Tuzaklar |
| --- | --- | --- | --- | --- | --- |
| Spor (yurt içi ve uluslararası) | spor-futbolcu, spor-nba, spor-olimpiyat, spor-kulup | Sporcu: meslek (P106) + takım (P54) + katılım (P1344, olimpiyat). Kulüp: lig (P118), ülke | Sporcu ve kulüp kategorileri | **Yüksek** | Spor vatandaşlığı ≠ vatandaşlık; kadın/erkek ayrımı soru kararıdır; ad çakışmaları |
| Müzik | muz-pop, muz-arabesk, muz-eurovision, muz-rap | Şarkıcı/grup: meslek, tür (P136), ülke. Şarkı: icracı (P175). Eurovision: katılım | Sanatçı kategorileri, Eurovision listeleri | Sanatçıda yüksek, **şarkıda düşük** | Sahne adı ↔ gerçek ad, grup ↔ üye, tür etiketleri tutarsız |
| Sinema / dizi | sin-yesilcam, sin-dizi, sin-film, sin-oyuncu, sin-karakter | Film (Q11424), dizi (Q5398426), köken ülke (P495), oyuncu (P161) | Film/dizi kategorileri | Film ve oyuncuda yüksek, **karakterde düşük** | Dizi adı değişir; karakter öğeleri seyrek; aynı ad farklı yıllarda |
| Oyun (dijital / geleneksel) | spor-oyun; dijital oyun kategorisi yok | Video oyunu (Q7889), platform | Geleneksel oyunlar için kategori ve liste maddeleri | Dijitalde orta, **geleneksel oyunda düşük** | “Türk oyuncunun bildiği” ≠ “Türk yapımı”; yeni kategori kararı gerekir |
| Markalar / kurumlar | gun-banka, gun-market, gun-otomobil, gun-kanal, gun-gazete | Marka (Q431289), işletme (Q4830453), sektör (P452), ülke, kapanış (P576) | Şirket kategorileri | Büyüklerde orta, **yerellerde düşük** | Kapanmış markalar, birleşmeler, unvan ↔ marka adı |
| Yemek | mutfak-* (13 soru) | Yemek öğeleri, köken ve mutfak özellikleri; kapsam zayıf (ölçüm: %56 adla eşleşme) | Türk mutfağı kategorileri (yemek ve malzeme karışık) | **Düşük–orta** | Genel adlar (“kuru fasulye”) ↔ yöresel yemek; yemek ↔ malzeme; çok sayıda `ed:` kimliği |
| Gündelik kültür | gun-giyim, gun-gelenek, gun-elsanati, gun-bayram | Seyrek; UNESCO somut olmayan miras listesi (P1435) gibi yapılandırılmış dilimler | Liste maddeleri, editör listeleri | **Düşük** | Çoğu kavram; editoryal liste ana kaynak olur |
| Yer (referans) | il-*, ilce-*, yer-*, doga-* | Çok iyi (idari birimler, coğrafya) | — | **Çok yüksek** | Ayrıntı düzeyi (il/şehir/ilçe); kapalı listelerin tam olması |

**Sonuç:**

- Spor, sinema, müzik ve yer Wikidata ile otomatikleşir.
- Mutfak, gündelik kültür ve yerel markalar için hat aynı kalır ama ana kaynak **editör listesi** olur. Hat bu listeleri de aynı doğrulama, çakışma ve kuru çalıştırma aşamalarından geçirir.

---

## 7. Soru 5 — Sayfa görüntülemeleri ve diğer sinyaller

**Kullanılabilecek sinyaller:**

| Sinyal | Ne söyler | Durum |
| --- | --- | --- |
| Türkçe Vikipedi aylık görüntüleme (kullanıcı ajanı, 24 ay medyan) | Türkçe okuyucunun ilgisi | Pilotta kapalı. UA kararı ve hız sınırı bekliyor. |
| Dil sayısı (sitelinks) | Uluslararası tanınırlık | Kullanılıyor. Futbolcuda zayıf (ρ = 0,31). |
| trwiki makale uzunluğu, kategori üyeliği | Türkçe bağlam derinliği | Kullanılıyor (kısa liste) |
| trwiki’de gelen bağlantı sayısı | Türkçe ansiklopedideki merkeziyet | Eklenebilir (mwapi) |
| Alana özel olgular (maç sayısı, UNESCO, dönem) | Soruya özel önem | Kullanılıyor |
| İnsan puanları (1–5, üç değerlendirici) | Kalibrasyon hedefi | Sayfalar hazır, boş |
| **Oyuncu verisi** (paylar, “listede yok” girdileri) | Asıl ölçü | Arka uç yok; `PlayerStatsProvider` hazır |

**Sayfa görüntülemenin sınırları:**

- **İlgiyi ölçer, akla gelmeyi ölçmez.** Bir futbolcunun sayfasına transfer haberiyle bakılır, ama 25 saniyede aklına gelen o olmayabilir.
- **Anlık sıçramalar:** ölüm, dizi yayını, transfer ve gündem medyanı da bozabilir. Tepe/medyan oranı ile pencere seçimi gerekir.
- **Konular arası karşılaştırılamaz.** Futbolcu ile antik kent görüntülemeleri aynı ölçekte değildir. Yalnız soru içinde sıralama için kullanılır.
- **Başlık sorunları:** yönlendirmeler ayrı sayılır, anlam ayrımı sayfaları ve başlık değişiklikleri görüntülemeyi böler. Kimlik ↔ başlık eşlemesi tarihsel olarak gerekir.
- **Makalesi olmayan şey sıfır görünür.** “Kalem böreği” gibi kavramların ayrı makalesi yok. Bu, tanınmamak demek değildir; mutfak ve gündelik kültürde sinyal sistematik olarak yanıltır.
- **Türkçe okuyucu İngilizce Vikipedi’yi de okur.** Bu kitle özellikle genç ve teknik okuyuculardan oluşur; yalnız trwiki eksik kalır.
- **Erişim engeli:** Vikipedi Türkiye’de Nisan 2017 – Aralık 2019 arasında engelliydi. 24 aylık pencere bunu dışarıda bırakır, ama uzun pencereler etkilenir.
- **Botlar:** “user” ajanı süzülür ama tam değildir.
- **Operasyon:** hız sınırı (pilotta 429), iletişim bilgili UA şartı, başlık başına bir istek. Toplu ve önbellekli çalışmak zorunlu.

**Doğru rol:**

- Sinyaller yalnız **soru içi bir sıralama yardımı** ve yeni bir cevabın sırada nereye girebileceğine dair öneridir.
- Kalibrasyon sırası:
  1. insan puanları (hazır sayfalar);
  2. sinyal sırası → puan için tek yönlü bir eşleme;
  3. ayrılmış örnekte doğrulama;
  4. sonra oyuncu verisi.
- Bu adımlar yapılmadan **yüzde ya da seviye üretilmez** ve oyuncuya hiçbir zaman sinyal tabanlı bir yüzde gösterilmez.
- Google Trends gibi resmî API’si olmayan kaynaklar dahil edilmez.

---

## 8. Soru 6 — İnsan incelemesi, çift kayıt, kategori doğrulama, seviye

### 8.1 İnceleme akışı

```
keşfedildi → otomatik kontroller → (kesin ret: elendi)
          → inceleme bekliyor → kabul | ret | ertelendi (sebep zorunlu)
kabul → sıra/nadirlik önerisi → seviye değişimi kontrolü → derlemeye girer
```

- **Toplu onay** yalnız `yüksek` bantta ve rastgele örneklemeyle (ör. %10) yapılır. Örneklemede hata çıkarsa toplu onay iptal edilir, tek tek bakılır.
- **Ret kalıcıdır.** Olgular değişmedikçe aday yeniden önerilmez. Üyelik kuralı değişirse (`ruleVersion`) yalnız etkilenenler yeniden kuyruğa girer.
- **Araç:**
  - Başlangıç: bugünkü CSV/Sheets sayfaları.
  - Sonra: depodaki JSON’u okuyup karar dosyası yazan küçük, çevrim dışı bir inceleme sayfası. Oyunun parçası olmaz.
- **Editoryal kararlar** (Çatalhöyük, Ani, kadın futbolu) soru tanımında kayıt olarak durur ve kurallara bağlanır.

### 8.2 Çift kayıt tespiti (katmanlı)

1. Aynı soruda **aynı kimlik** (pilotta `sharedLinks`).
2. Aynı **eşleştirici anahtarı**: aynı yazılan iki ad. `check-bank` + `conflicts.mjs`.
3. **Yakın çiftler** (≤2 harf): yazım toleransını kapatır. Raporlanır, eşleştirici kuru çalıştırmasında ölçülür.
4. **Ayrıntı düzeyi çakışması:** üst ve alt varlığın ikisinin birden listede olması (il ↔ il merkezi).
5. **Sorular arası örtüşme:** kimlikle görünür hâle gelir (Sergen Yalçın). Kasıtlı olabilir; raporlanır, engellenmez.
6. Wikidata’da **birleşen öğeler:** iki kimlik tek öğeye yönlenirse çift kayıttır.

### 8.3 Kategori doğrulama

- Üyelik kuralı kanıt üretir (pilotun `assess()` yapısı). Her tazelemede yeniden çalışır.
- Kural kodu sürümlüdür. Kanıtı düşen cevap silinmez; **inceleme kuyruğuna** düşer.
- Kapalı listeler için ek kontrol yapılır: “Kural tüm üyeleri üretiyor mu, liste tam mı?” (§9).

### 8.4 Nadirlik ve seviye ataması

- **Bugün:** seviye = editoryal sıra → Zipf → toplam 100 → `TIERS`. §1.4’teki ölçüm, bu modelde liste uzunluğunun herkesin seviyesini oynattığını gösteriyor.
- **Öneri (aşamalı):**
  1. **Seviye değişimi kapısı:** her içerik değişikliği, mevcut cevaplarda değişen seviyeleri listeler ve açık onay ister. Otomatik ret yok, görünürlük var.
  2. **Yeni cevaplar:** önce yalnız **sıra** önerilir. Sinyal, “şu iki mevcut cevabın arasına” gibi bir öneri üretir; editör onaylar. Yüzde ve seviye, mevcut derleme kuralıyla türetilir.
  3. **Listeden bağımsız nadirlik (karar gerektirir):** mevcut cevapların ağırlığı sabitlenip (`locked` / `=N`) yeni cevaplar kuyruğa eklenebilir; ya da eğri liste uzunluğu yerine sabit bir referans uzunluğa bağlanabilir. Bu bir oyun tasarımı kararı; ayrı değerlendirilmeli.
  4. **Oyuncu verisi:** `PlayerStatsProvider` için soru başına ≥200 örnek olunca gerçek paylar tahminin yerine geçer. Editör tahmini yalnız geri dönüş değeri olarak kalır.
- **Hiçbir aşamada** seviye ya da yüzde otomatik atanıp oyuna girmez.

---

## 9. Soru 7 — Eksik cevapları ve eskiyen bilgiyi düzenli bulmak

**Zamanlanmış çevrim dışı iş:** örneğin aylık. Yalnız Wikidata/Vikipedi’ye erişir, yalnız rapor ve kuyruk üretir.

1. **Yeni adaylar:** her sorunun keşfi yeniden çalışır. Kabul ve ret kümelerine göre fark alınır; yalnız gerçekten yeni olan kuyruğa girer.
2. **Bayatlama:** bağlı tüm varlıklar yeniden tanımlanır.
   - Etiket değişikliği, yönlendirme/birleşme, silinme.
   - Kuralı bozan olgu değişikliği: ölüm, kapanış (P576), ad değişikliği, yeni takım.
3. **Kapalı listelerin tamlığı.** En kritik kısım, çünkü oyuncuya kesin “Bu listede yok” deniyor. Bunun için kural tüm üyeleri üretmeli, ya da elle tutulan bir sayımla karşılaştırılmalı.
   - **Bankada zamanla büyüyen kapalı listeler:** `tarih-cumhurbaskani`, `spor-nba`, `yer-unesco`, `spor-dal` (olimpiyat madalyalı dallar), `edb-pamuk`, `muz-eurovision`.
   - **Yasa değişikliğiyle değişebilenler:** `il-buyuksehir`, `ilce-*` (ilçe sayıları soru metninde de yazılı).
   - **Sabit tarih aralığı olduğu için durağan:** `tarih-basbakan` (1923–2018), `tarih-padisah`, `tarih-selcuklu`.
   - Derlenmiş ama hızlı büyüyen: `spor-futbolcu` (yeni milli oyuncular).
4. **Değişkenliğe göre tazelik eşiği:**
   - durağan konular (antik kent, il): 12–24 ay;
   - değişken konular (milli takım, NBA, güncel diziler, markalar): 1–3 ay.
   - `lastVerified` bu eşiği geçerse raporda kırmızı görünür.
5. **Oyuncu tarafı:**
   - Arka uç geldiğinde `misses()` olayları (A+B ile artık başka sorunun cevapları da dahil) **toplu ve kişisel veri içermeden** sayılır.
   - Sık yazılan “listede yok” girdileri aday olur.
   - KVKK açısından yalnız toplu sayım, açık bilgilendirme ve gerekiyorsa onay.
6. **Çıktı:** tazelik raporu + inceleme kuyruğu. **Banka asla otomatik değişmez.**

---

## 10. Soru 8 — Çevrim dışı mı, çalışma anında mı?

| İş | Yer | Gerekçe |
| --- | --- | --- |
| Keşif, bağlama, doğrulama, sinyaller, inceleme, nadirlik, derleme, tazelik | **Çevrim dışı / editoryal** | İnceleme şart; hız sınırları; tekrarlanabilirlik |
| Cevap eşleştirme | Çalışma anı, **yerel** (bugünkü gibi) | Gecikme yok, ağ yok |
| Wikidata/Vikipedi çağrısı | **Çalışma anında yok** | Gizlilik (oyuncu girdisi üçüncü tarafa gitmez), erişilebilirlik, hız sınırı, incelemeyi atlama riski, lisans/atıf |
| Cevap kimliği (`id`) dosyada | İsteğe bağlı, derleme alanı | Olaylar metin yerine kimlikle tutulur; ad değişse de oyuncu verisi korunur. Arayüz etkisi yok. |
| “Kaynakta oku” bağlantısı (cevap gösteriminde) | İsteğe bağlı, derlemede üretilen statik URL | Çalışma anında API çağrısı yok; tıklayan oyuncu Vikipedi’ye gider. Tasarım kararı. |
| “Listede yok” özetleri | İleride arka uç, toplu | Eksik cevap keşfi için; kişisel veri yok |

**Hiçbir koşulda** çalışma anında yeni cevap kabul edilmez ya da bankaya yazılmaz.

---

## 11. Pilottan geçiş planı

Her adım bir **eşitlik kapısıyla** biter: aynı girdiyle eski ve yeni yol aynı çıktıyı üretmeli.

| Adım | İş | Eşitlik kapısı | Üretime etkisi |
| --- | --- | --- | --- |
| G1 | Çekirdek kütüphaneyi `pilot/tools/lib`’den `tools/content/` altına çıkar (http, wikidata, link, confidence, conflicts, collisions, sheets, signals). Testleri taşı. Pilot bu kütüphaneyle çalışsın. | 3 pilot sorusu önbellekten (`--offline`) yeniden çalışır; `candidates.json` birebir aynı | Yok (araç) |
| G2 | 3 spec’i profil + soru tanımına çevir (kişi + milli takım, yer + antik kent, kişi + Osmanlı dönemi) | `candidates.json` birebir aynı | Yok |
| G3 | İçerik deposu şeması v1. `build-bank` bugünkü `bank-src`’ye ek olarak bir **yan dosya** (`content/answers/<soru>.json`: kimlik, kaynak, tarih) okur. Önce yalnız doğrular, çıktıya bir şey eklemez. | `data/` farkı 0; `check-bank` geçer | Yok |
| G4 | Bütün bankada kimlik bağlama: önce tekilleşmesi kolay kategoriler (spor, sinema, edebiyat), sonra yer (tür kısıtıyla), en son mutfak ve gündelik (`ed:`) | Her cevap `wd:` ya da `ed:` kimlikli; `data/` farkı 0 | Yok |
| G5 | İnceleme akışı: karar günlüğü (JSON), kuyruk, toplu onay kuralı, **seviye değişimi kapısı**, takma ad politikası (varlık ↔ soru) | Mevcut 16 yazım ve A+B testleri geçer | Yok |
| G6 | İlk gerçek eklemeler: pilotun futbolcu kısa listesi yeni akıştan geçer | Eşleştirici regresyon karşılaştırması: yanlış kabul 0; seviye değişimleri onaylı | **Var** (içerik), onayla |
| G7 | Kaynağı yapılandırılmış dosyalara taşı: `bank-src` dizeleri → `content/questions` + `content/answers`, kategori kategori | Her kategori için derlenmiş `data/` birebir aynı | Yok |
| G8 | Tazelik işi + kapalı liste tamlık raporu | Rapor üretir, bankaya yazmaz | Yok |
| G9 | Sinyal kalibrasyonu; sayfa görüntüleme UA kararından sonra isteğe bağlı | Ayrılmış örnekte doğrulama | Yok |
| G10 (isteğe bağlı) | Çalışma anı: cevap `id` alanı ve/veya kaynak bağlantısı | Arayüz testleri | Küçük, onayla |

**Kod nerede yaşar:**

- `tools/content/`: hat kodu.
- `content/`: depo.
- Testler `npm test`’e karışmadan ayrı bir komutla, ağsız çalışır: `npm run test:content`.
- Oyun kodu (`src/`) bu hattı hiç içe aktarmaz.

---

## 12. Önceliklendirilmiş yol haritası

| Öncelik | İş | Değer | Efor | Risk | Bağımlılık |
| --- | --- | --- | --- | --- | --- |
| **P0** | Kapalı liste tamlık denetimi (29 kapalı soru; önce büyüyenler: cumhurbaşkanı, NBA, UNESCO, olimpiyat dalları, Pamuk romanları, Eurovision, büyükşehir/ilçe): her biri Wikidata ile karşılaştırılır, eksik/fazla raporlanır | Yüksek: oyuncuya yanlış “listede yok” deniyor olabilir | Küçük | Düşük (salt okuma) | Yok |
| **P0** | G1 + G2: çekirdeği çıkar, profillere çevir, eşitlik kapısı | Yeniden kullanılabilirliğin temeli | Orta | Düşük | Yok |
| **P0** | Seviye değişimi raporu: herhangi bir bank değişikliğinde kayan seviyeleri listeleyen araç (§1.4) | Puan bütünlüğü | Küçük | Düşük | Yok |
| **P1** | G3 + G4: şema v1 ve kimlik bağlama (spor, sinema, edebiyat ile başla) | Her şeyin anahtarı | Orta–büyük (inceleme emeği) | Düşük (çıktı değişmez) | G1 |
| **P1** | G5: inceleme akışı, karar günlüğü, takma ad politikası | Güvenli ekleme | Orta | Düşük | G3 |
| **P1** | Nadirlik modeli kararı (§8.4/3): sabitlenmiş ağırlık mı, referans uzunluk mu? | Eklemeleri mümkün kılar | Karar + küçük kod | Orta (oyun dengesi) | Seviye değişimi raporu |
| **P2** | G6: futbolcu, sonra antik kent ve Osmanlı adaylarının ilk eklemeleri | Görünür içerik büyümesi | Orta (inceleme) | Orta | G5, nadirlik kararı |
| **P2** | Spor, sinema ve müzik profilleri; yeni sorularda kullanım | Ölçek | Orta | Düşük | G2 |
| **P2** | G8: aylık tazelik işi | Bakım yükünü düşürür | Orta | Düşük | G4 |
| **P3** | Mutfak, gündelik ve marka: editör listesi + aynı hat | Zayıf kapsamlı alanlar | Orta | Düşük | G5 |
| **P3** | G9: puan sayfalarını doldur, kalibrasyon; sayfa görüntüleme kararı | Daha iyi sıralama | Orta | Düşük | İnsan puanları |
| **P3** | G7: kaynağı yapılandırılmış dosyalara taşı | Bakım, kimlik bütünlüğü | Orta | Düşük (eşitlik kapısı) | G4 |
| **P4** | Çalışma anı: `id` alanı, kaynak bağlantısı, toplu “listede yok” verisi (arka uç) | Uzun vadeli ölçüm | Orta | Orta (gizlilik) | Arka uç kararı |

---

## 13. Onayınızı bekleyen kararlar

1. **Depo:** git’te JSON (önerim) ya da veritabanı.
2. **Kaynak biçimi:** önce yan dosya, sonra yapılandırılmış dosyalara kategori kategori geçiş (önerim) ya da tek seferde geçiş.
3. **Nadirlik modeli:** listeye cevap eklemek mevcut seviyeleri değiştirmesin mi? Değiştirmemeli diyorsanız, sabitlenmiş ağırlık mı yoksa referans uzunluk mu?
4. **İnceleme:** kim onaylar; toplu onay eşiği (önerim: yalnız yüksek bant + %10 örnekleme).
5. **Sayfa görüntüleme:** iletişim bilgili User-Agent ile açılsın mı, ne zaman?
6. **Çalışma anı:** cevap kimliği ve/veya “kaynakta oku” bağlantısı oyuna girsin mi?
7. **Yeni kategoriler:** dijital oyunlar, uluslararası spor ve müzik gibi alanlar ayrı kategori mi olsun, yoksa mevcut kategorilere soru olarak mı eklensin? `check-bank` kategori başına 10–13 soru kuralı da buna göre düşünülmeli.
8. **İlk iş:** önerim P0’daki kapalı liste tamlık denetimi. Salt okuma, hızlı ve doğrudan oyuncu deneyimini etkiliyor.
