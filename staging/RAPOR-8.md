# Görev 8: Nadir V0.2 paylaşılabilir beta

**Durum (2026-12-21):** beta uygulandı, yerelde üretime benzer koşullarda test edildi ve raporlandı. Commit, push, birleştirme, PR ya da dağıtım **yapılmadı**. Ücretli hizmet ya da hesap oluşturulmadı. Görev 9 başlamadı.

- **Beta, ayrı bir derlemedir.** `node tools/build-beta.mjs` komutu `beta/dist/` klasörünü üretir. İçinde yalnızca oyunun çalışması için gereken 67 dosya var: staging bankası (231 soru, 30.796 cevap, 226 rotasyonda), Görev 7 dengeli seçim, onaylı deneysel puanlama politikası ve analitik.
- **Üretim değişmedi ve geri dönüş yolu olarak duruyor.** `data/` dosyalarına, `SELECTION.mode = 'legacy'` ve `RARITY.mode = 'classic'` ayarlarına dokunulmadı. Depodaki `src/build-info.js` dosyası `BUILD = null` değerini taşır; bu yüzden depo kökünden açılan oyun bugünkü üretimdir: 111 soru, beta arayüzü yok, ağ isteği yok.
- **Puanlama ve eşleştirme değişmedi.** Klasik parmak izi `c43132ef1dd7116e`. Staging deneysel puanlama ve eşleştirme parmak izi, 30.796 cevabın tamamı üzerinde `aa2f9960f1806d54`; bu değer 8d990f3 ile ve yayına giden derlemeyle aynı.
- **Barındırma önerisi: Cloudflare Pages + Pages Functions + D1.** Ücretsiz katmanda kalır, özel depoyu destekler ve tek sağlayıcıdır. Tarayıcıda hiçbir anahtar yok. Hesap açma, veritabanı oluşturma ve gizli değer girme sahibin elle yapacağı adımlardır (§10).
- **Testler:**
  - `npm test` 204/204 (28 yeni beta testi dahil), pilot 49/49, pipeline 35/35, rarity 50/50; iki banka denetimi geçti.
  - Tarayıcı paketi gerçek beta derlemesinde 8 senaryoyu 0 sorunla geçti.
  - Functions, Cloudflare'in kendi çalışma zamanında (wrangler 4 / workerd + yerel D1) tam bir oyunla doğrulandı.
  - Temiz bir checkout üzerinde de her şey geçti.

---

## 1. Mimari

```
tarayıcı (beta/dist, statik)                      Cloudflare Pages Functions        D1 (SQLite)
 index.html → src/main.js                          /api/collect   ─┐
   profile.js  ← build-info.js (derlemede yazılır)  /api/feedback  ─┼→ server/handler.js → events, feedback, limits
   analytics.js (izin, giden kutusu, toplu gönderim) /api/admin/*   ─┘   server/schema.js    v_rounds, v_question_stats,
   playtest.js  (oyun olayları → analitik olaylar)                                          v_answer_stats
   beta.js / betaText.js (etiket, izin, gizlilik, paylaşım, bildirim)
```

**Beta anahtarı.** `src/data/profile.js` içindeki `resolveProfile(BUILD)` fonksiyonu beta profilini yalnızca `profile: 'beta'` damgalı bir derlemede döndürür. Bu damga `src/build-info.js` dosyasına yazılır; dosyanın depodaki hâli `null`, `beta/dist` içindeki kopyası damgalıdır.

Beta profili şu ayarları sabitler; adres çubuğundaki parametrelerin hiçbirini okumaz (`?dev`, `?bank=` ve `?rarity=` etkisizdir):
- banka: staging, içerik özetli (hash'li) klasörden okunur;
- puanlama: `experimental`, dev kapalı;
- seçim: `balanced` (35/35/25/5), rotasyon dışı sorular kapalı.

Dev görünümleri (`src/ui/dev.js`) artık yalnızca dinamik olarak yüklenir. Derleme betiği bunları, `pilot/`, `pipeline/`, `staging/` raporlarını ve inceleme kuyruklarını beyaz liste dışında bırakır; statik bir import bunları yayına sokmaya çalışırsa derleme hata verir.

**Derleme** (`tools/build-beta.mjs`):
- Staging bankasını küçültür ve soruların editoryal `meta` alanlarını çıkarır. Cevaplar staging ile birebir aynıdır; derleme bunu doğrular.
- Banka `bank/<hash12>/`, puanlama veri seti `rarity/<hash12>.json` yoluna yazılır. İçerik değişirse adres de değişir; bu yüzden bu dosyalar bir yıl süreyle `immutable` olarak önbelleğe alınabilir.
- `index.html`: başlık "Nadir · V0.2 Beta", `noindex` meta etiketi, her modül için `modulepreload`, banka ve veri seti dosyaları için `preload`, eski tarayıcılar için `nomodule` uyarısı.
- `_headers`: CSP (yalnızca `'self'`), `X-Robots-Tag: noindex`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy`; banka ve veri seti için `immutable`, fontlar için 30 günlük önbellek.
- `robots.txt` (`Disallow: /`), Türkçe `404.html`.

**Arayüz eklemeleri** (görsel kimlik korundu; yeniden tasarım ya da buzdağı teması yok):
- Logonun üstünde küçük "NADİR V0.2 BETA" etiketi.
- Yardım penceresinde bir beta paragrafı.
- Altbilgide "Gizlilik" ve "Oyunu paylaş".
- Menüde kapatılabilir bir izin kartı.
- Ayarlarda veri paylaşımı satırı.
- Sonuç ekranında "Cevabımı da ekle" kutusu (varsayılan kapalı).
- Tur sonucunun altında isteğe bağlı bildirimler.
- Yükleme durumları: yavaş bağlantı notu (6 sn) ve hata ekranında "Tekrar dene".

**Mobil.**
- Klavye açıkken (görünür yükseklik 430 px) giriş kutusu, soru ve süre aynı anda görünür.
- 320×568 ve 390×844 ekranlarda menü, soru ve geri bildirim yatay taşma yapmaz.
- Türkçe karakterler (İ, ş, ğ) fontun latin-ext alt kümesiyle önceden yüklenir.

**Tekrar oynama.** "Tekrar dal" aynı uzunluğu korur. Çift dokunuş tek oyun başlatır (600 ms kilit). Menüye dönünce kilit sıfırlanır; bilinçli yeni bir oyun engellenmez.

## 2. Barındırma önerisi

Depoda var olan bir arka uç yok: GitHub Pages ayarı, sunucu kodu, veritabanı, `wrangler`, `vercel` ya da `netlify` yapılandırması bulunmadı. Bu yüzden basit ve ücretsiz bir çözüm önerildi.

| | Cloudflare Pages + D1 (**öneri**) | Vercel Hobby + harici DB | Netlify + harici DB | GitHub Pages | Supabase (yalnız arka uç) |
|---|---|---|---|---|---|
| Ücret | Ücretsiz katman yeterli | Ücretsiz; Hobby planı ticari olmayan kişisel kullanım içindir | Ücretsiz katman | Ücretsiz, ama özel depodan yayın ücretli plan ister | Ücretsiz; hareketsiz projeyi bir süre sonra duraklatır |
| Özel depo | Evet (GitHub bağlantısı) | Evet | Evet | Ücretli planla | — |
| Sunucu kodu + DB | Aynı sağlayıcıda, aynı köken; D1 sunucu tarafı bağlantı, anahtar yok | Fonksiyon var; DB ayrı sağlayıcı ve ayrı anahtar | Fonksiyon var; DB ayrı | Yok | Tarayıcıya anon anahtar + RLS gerekir |
| Başlıklar / noindex | `_headers` | `vercel.json` | `_headers` | Yok (yalnız meta etiketi) | — |
| Sıkıştırma | Otomatik (brotli) | Otomatik | Otomatik | gzip | — |
| Geri alma | Panelde tek tıkla eski dağıtıma dönüş | Var | Var | Git ile | — |

Neden Cloudflare:
- Statik dosyalar, fonksiyonlar ve veritabanı tek yerde ve aynı kökendedir: CORS yok, tarayıcıda anahtar yok.
- D1, sunucu tarafında bir bağlantıdır (binding). Dışarıdan doğrudan erişilebilen bir veritabanı adresi yoktur.
- Statik istekler ücretsiz ve sınırsızdır. Fonksiyonlar yalnızca `/api/*` adreslerinde çalışır.
- Türkiye'de mobil ağlar için geniş CDN ağı var.

Vercel ve Netlify de olurdu. Ama veritabanı için ikinci bir sağlayıcı ve ikinci bir anahtar gerekirdi. Supabase tek başına tarayıcıda bir anahtar ve kusursuz RLS kuralları ister; görev, gizli anahtarların sunucuda kalmasını istiyor.

*Not: Vercel, Netlify ve Supabase hakkındaki maddeler genel bilgidir; bu görevde fiyat sayfaları ayrıca doğrulanmadı. Cloudflare sınırları §11'de kaynağıyla verildi.*

## 3. Analitik uygulaması

**İzin (opt-in).**
- Varsayılan durum kapalıdır.
- İzin verilmeden hiçbir oyun olayı gönderilmez ve cihazda katılımcı kodu oluşturulmaz.
- İzin verilince cihazda rastgele bir katılımcı kodu üretilir (`nadir.consent`: 16 bayt, base64url).
- İzin geri alınınca kod ve gönderilmeyi bekleyen olaylar silinir.

**Olaylar** (oyun motorunun anlamıyla):

| Olay | Ne zaman | Alanlar |
|---|---|---|
| `game_started` | Oyun başlar | mod, uzunluk, tekrar mı |
| `replay_started` | "Tekrar dal" | mod, uzunluk |
| `question_shown` | Soru ekranda | tur, qid, kategori, kapsam, tür |
| `answer_rejected` | Sayılan, reddedilen her deneme | tur, qid, deneme no, neden (miss / known-wrong / known-elsewhere / ambiguous / hint), ms |
| `answer_accepted` | Kabul | tur, qid, deneme no, **aid** (kanonik cevap kimliği), eşleşme yolu, kademe, puan, kademe kaynağı, ms |
| `question_timeout` | Süre doldu | tur, qid, deneme sayısı |
| `game_completed` | Sonuç ekranı | tur, puan, doğru, süre dolan |
| `game_abandoned` | Çıkış ya da sayfa kapandı | tur, açık soru var mı, neden (`quit` / `closed`) |
| `feedback_submitted` | Bildirim gönderildi | tur, qid, tür |

- "answer_submitted", `answer_rejected` ile `answer_accepted` olaylarının birleşimidir; ayrı bir olay yazılmaz, böylece aynı deneme iki kez sayılmaz.
- Boş giriş ve aynı metnin tekrarı motorda zaten sayılmaz, analitikte de sayılmaz.
- **Ortak bağlam** (her pakette bir kez): uygulama sürümü, banka özeti (`staging-58eae3e64338`), puanlama sürümü (`experimental/0.2.0-exp.3+757699d031da/default-policy`, deneysel veri seti yüklenemezse `classic/editorial`) ve seçim modu.
- Her olayda ayrıca istemci zaman damgası, rastgele olay kimliği ve rastgele oyun kimliği bulunur.
- **Kanonik cevap kimliği (aid):** cevap metninin FNV-1a 32 bit özeti, 8 hex karakter (`answerKey`). Her sorunun içinde çakışmasız olduğu test edildi. Oyuncunun yazdığı metin değil, listedeki cevabın kimliği gönderilir.

**Gönderim** (`src/data/analytics.js`):
- Olaylar `localStorage`'daki bir giden kutusunda tutulur (`nadir.outbox`: en fazla 300 olay, en fazla 7 gün).
- `track()` çağrısından 4 sn sonra 25'lik paketler halinde gönderilir. Sonuç ekranında, çıkışta ve açılışta hemen; sayfa gizlenince ya da kapanınca `sendBeacon` ile gönderilir.
- 200, 400 ve 413 yanıtlarında paket silinir (geçersiz veri yeniden denenmez). Ağ hatası, 429 ve 5xx yanıtlarında üstel bekleme uygulanır. 404, 405 ve 501 yanıtlarında o sayfa için gönderim kapatılır.
- Hiçbir analitik çağrısı oyunu bekletmez: `track()` senkron ve hatasızdır, depolama hataları yutulur.
- Ölçüm (§7): oyun oynanabilir hale gelmeden önce 0 API isteği.

**Çift kayıt önleme** (dört katman):
1. Olay başına oyun içinde tek seferlik kilit (`playtest.js`).
2. Giden kutusunda olay kimliği.
3. Sunucuda birincil anahtar (`INSERT OR IGNORE`).
4. Anlamsal tekil indeks: oyun başına tek başlangıç, bitiş ya da terk; tur başına tek gösterim, kabul ya da süre dolması; deneme başına tek ret.

## 4. Veritabanı şeması

Şema `beta/schema.sql` dosyasındadır. Yeniden çalıştırmak güvenlidir: tablolar `IF NOT EXISTS` ile kurulur, görünümler silinip yeniden oluşturulur.

- **`events`** (WITHOUT ROWID; anahtar: istemci olay kimliği). 34 sütun: `sid`, `gid`, `type`, `client_ts`, `received_at`, `app`, `bank`, `scoring`, `selection`, `mode`, `length`, `replay`, `round`, `qid`, `cat`, `scope`, `kind`, `attempt`, `reason`, `aid`, `via`, `tier`, `points`, `src`, `ms`, `attempts`, `rounds`, `score`, `correct`, `timeouts`, `open`, `end_reason`, `fb_kind`.
  - Tekil indeks `ux_events_semantic`: `(gid, type, tur, ret ise deneme no)`.
- **`feedback`**: `kind` (`missing_answer` | `score`), `qid`, `aid`, `tier`, `direction` (`rarer` | `more_common`), `reason`, `text`, `text_key`, sürüm alanları, `received_at`, `status` (`new` | `accepted` | `rejected` | `duplicate`).
  - Tekil indeks `ux_feedback_once`: oyuncu, tür, soru ve cevap ya da metin başına tek kayıt.
- **`limits`**: günlük sayaçlar. Anahtarlar katılımcı kodu, soru kimliği ya da `global` olur; **IP adresi hiç yazılmaz.**
- **Kalibrasyon görünümleri** (yalnız okuma, sahip kullanımı; Görev 9'un girdisi):
  - `v_rounds`: gösterilen her tur için bir satır. Sonuç `accepted`, `timeout` ya da `skipped`. Deneme sayısı; ilk denemenin sonucu, cevabı, nedeni ve süresi.
  - `v_question_stats`: soru başına `rounds_shown` (payda), `accepted`, `timeouts`, `skipped`, `first_attempt_accepted`, `avg_attempts`, `avg_accept_ms`, `avg_first_attempt_ms`, `players`, `games`.
  - `v_answer_stats`: soru ve cevap başına `final_count`, `first_count`, `final_freq` ve `first_freq` (ikisinin de paydası gösterilen tur), `players`, `tier_min` ve `tier_max`, `avg_ms`.

**Görevin istediği ölçüler** (soru başına):

| İstenen | Karşılığı |
|---|---|
| Gösterilen tur | `rounds_shown` (payda) |
| Geçerli tamamlanan cevap | `accepted` |
| İlk gönderilen cevabın sıklığı | `first_count / rounds_shown` |
| Son kabul edilen cevabın sıklığı | `final_count / rounds_shown` |
| Süre dolan ve atlanan turlar | `timeouts`, `skipped` |
| Deneme | `avg_attempts` |
| Ortalama süre | `avg_accept_ms`, `avg_first_attempt_ms` |
| Cevap düzeyinde gözlenen sıklık | `v_answer_stats` |

Tekrarlanan gönderimler sıklığı şişirmez: payda gösterilen turdur ve bir turda en fazla bir kabul olur. Bu kurallar testte bilinen sayılarla doğrulandı (`tests/beta-server.test.mjs`, "calibration views").

## 5. Gizlilik

**Toplanmayanlar:** ad, e-posta, telefon, kesin konum, reklam kimliği, cihaz parmak izi, user-agent. IP adresi de toplanmaz: sunucu, ani istek sınırı için IP'yi yalnızca bellekte, en fazla 1 dakika tutar ve hiçbir yere yazmaz. Reddedilen cevapların metni otomatik olarak saklanmaz.

- Sunucu şeması her olay türü için bir alan beyaz listesi uygular. Fazladan alan gelirse (örneğin yazılan metin ya da cihaz bilgisi) olay reddedilir; bu testle doğrulandı.
- Bildirimlerdeki metin önce temizlenir (görünmez karakterler atılır, en fazla 60 karakter). E-posta, bağlantı, 7 ve üzeri rakam ya da HTML içeren metin hem tarayıcıda hem sunucuda reddedilir.

**Türkçe gizlilik metni** (`src/ui/betaText.js`, altbilgide "Gizlilik"):
- veri paylaşımının isteğe bağlı olduğu ve kapalıyken oyunun aynen çalıştığı;
- toplananlar ve toplanmayanlar; amacı (gerçek nadirliği ölçmek; satış ve reklam yok, puanlar otomatik değişmez);
- 180 günlük saklama ve barındırıcının bağlantı sırasında IP'yi gördüğü;
- iznin geri alınması ve katılımcı koduyla silme talebi.

Menüdeki kısa izin kartında "Evet, katılıyorum", "Hayır, teşekkürler" ve "Ayrıntılar" seçenekleri var.

**Saklama.** Sunucu, isteklerin yaklaşık %1'inde 180 günden eski olayları, bildirimleri ve eski sayaçları siler (`RETENTION_DAYS` ile değiştirilebilir). Belirli bir katılımcı kodunun verisi sahip uç noktasıyla silinir: `DELETE /api/admin/session?sid=`.

**Kayıtlar (loglar).**
- Uygulama kodu hiçbir şey loglamaz (`console` çağrısı yok).
- Cloudflare panelinde Workers/Pages günlüklerini ya da Logpush'u açmamanızı öneririm.
- Cloudflare kendi altyapısında bağlantı IP'sini işler; panelde toplu istek analitikleri görünür. Bu, oyunun veritabanının dışındadır ve gizlilik metninde belirtildi.

**Sahibin dikkat etmesi gerekenler** (hukuki görüş değildir):
1. **Veri sorumlusu ve iletişim.** `src/config.js` içinde `BETA.contact` şu an `null`. Bağlantıyı paylaşmadan önce bir iletişim adresi yazın. Boşken metin "oyunu seninle paylaşan kişi" der.
2. **KVKK.** Katılımcı kodu takma addır, ama takma adlı veri de kişisel veri sayılabilir. Opt-in izin ve aydınlatma metni hazır. Kapsam ve dil için bir uzmana bakılması iyi olur.
3. **Yurt dışına aktarım.** D1 verisi Cloudflare'in yurt dışındaki altyapısında tutulur. KVKK'nın yurt dışına aktarım kurallarını sahibin değerlendirmesi gerekir.
4. Bildirimler, izin verilmese de oyuncu açıkça "Gönder"e basarsa gönderilir. Bu durumda katılımcı kodu yoktur (`sid = null`). Gönderilecek her şey düğmeden önce gösterilir.
5. **Yalnız bağlantıyla erişim, kimlik doğrulama değildir.** Bağlantı başkalarına iletilebilir. Arama motorları dizinlemez (`noindex` + `robots.txt`), ama adres gizli değildir. Gerçek erişim kısıtı gerekiyorsa Cloudflare Access kullanılabilir.

## 6. Geri bildirim akışı

**(A) Reddedilen cevap: "Bu cevap kabul edilmeliydi."**
- Tur sonucunda "Kabul edilmeyen denemelerin" listesi çıkar (en fazla 3, en son yazılanlar). İletişim bilgisine benzeyen denemeler listelenmez.
- Oyuncu bir denemede bağlantıya basınca önizleme açılır: **soru metni ve cevabın tırnak içinde, tam olarak gönderileceği hâliyle.**
- Önizlemenin altında başka neyin gittiği yazar: sürüm bilgisi, ret nedeni ve izin varsa katılımcı kodu.
- "Gönder" ya da "Vazgeç". Hiçbir şey kendiliğinden gönderilmez.

**(B) Kabul edilen cevap: "Bu cevabın puanı adil değil."**
- İki seçenek: "Daha nadir olmalıydı." ya da "Daha yaygın olmalıydı."
- Kaydedilenler: `qid`, kanonik `aid`, kademe, yön, sürümler. Gönderilecek bilgi seçeneklerin altında yazar.

**Kurallar.**
- Otomatik kabul yok, puan değişmez. Kayıt `status = 'new'` olarak editör incelemesine düşer; sahip `POST /api/admin/feedback-status` ile durumu işaretler.
- **Çift kayıt:** istemci aynı soru ve cevap ya da metni bir kez gönderir (`nadir.reports`), sunucuda tekil indeks var. Tekrar gönderimde "Bunu zaten bildirmiştin." yazar.
- **Kötüye kullanıma karşı:**
  - istemcide: iki bildirim arasında en az 2 sn, günde en fazla 30;
  - sunucuda, günlük: oturum başına 40, soru başına 300, toplam 2.000;
  - IP başına dakikada 240 istek (yalnız bellekte); en fazla 32 KB gövde; aynı köken denetimi; katı şema.
- Hata durumunda oyuna dokunmayan, kısa Türkçe bir mesaj gösterilir ("Şu an gönderilemiyor. Oyun etkilenmez.").

## 7. Performans

Ölçüm, gerçek `beta/dist` derlemesi üzerinde yapıldı. Sunucu üretime benzer bir yerel sunucuydu (`tools/serve-beta.mjs`): brotli, `_headers`, ETag/304, SQLite üzerinde API.

- Chromium; profil başına 5 soğuk yüklemenin medyanı; önbellek boş.
- Analitik kapalı ve açık olarak ayrı ayrı ölçüldü; sonuçlar arasında anlamlı fark yok.
- Betik: scratchpad `t8/perf8.cjs`.

| Profil | Hazır (menü) | İlk oynanabilir soru | Cevap → sonuç ekranı | Önbellekli yeniden yükleme |
|---|---|---|---|---|
| Masaüstü | 0,33 sn | **0,40 sn** | 8 ms | 0,30 sn |
| Orta mobil (4× CPU, Fast 4G) | 3,15 sn | **3,4 sn** | 34–37 ms | 2,1 sn |
| Zayıf mobil (6× CPU, Slow 4G) | 9,4 sn | **9,8–9,9 sn** | 61–63 ms | 5,4–5,6 sn |

- **İlk aktarım: 609 KB** (sıkıştırılmış): banka 329, font 166, JS 73, puanlama veri seti 24, CSS 13, HTML 5. Görev 7'nin dev yolunda bu değer 747 KB'tı.
- **Önbellekli yeniden yükleme: 26 KB.** Banka ve veri seti `immutable` olduğu için yeniden indirilmez; JS ve CSS yalnızca 304 ile doğrulanır.
- Zayıf mobilde yeniden yüklemenin hâlâ 5,5 sn sürmesinin sebebi aktarım değil, 562 ms gidiş-dönüş gecikmesi ve 6× yavaş işlemcide bankanın ayrıştırılmasıdır.
- **Eşleştirme gecikmesi** (oyunun kendi eşleştiricisi, 231 sorunun tamamında 693 deneme):

  | Profil | Medyan | p95 | En kötü |
  |---|---|---|---|
  | Masaüstü | 0,1 ms | 2,6 ms | 5 ms |
  | Orta mobil | 0,2 ms | 10–11 ms | 17 ms |
  | Zayıf mobil | 0,5 ms | 17–19 ms | 31 ms |

  Soru dizini soru ekrana gelmeden, süre başlamadan kurulur.
- **Bellek:** çöp toplamadan sonra oyunun JS yığını **14,7 MB**.
- **Ağ:** oynarken 0 harici istek; oyun hazır olmadan önce 0 API isteği. Tüm analitik istekleri oyun akışının dışında gider.
- **Arka uç yokken ya da hata verirken** (tarayıcı paketi, C ve D senaryoları): 7 soruluk oyun eksiksiz biter. Olaylar giden kutusunda bekler (17 olay). 404 yanıtında gönderim kapanır, 503 yanıtında beklemeyle yeniden denenir.

## 8. Testler

| Paket | Sonuç |
|---|---|
| `npm test` (tüm `tests/*.test.mjs`) | **204/204** (Görev 7'de 176; +28 beta testi) |
| `tests/beta.test.mjs` | 18/18 |
| `tests/beta-server.test.mjs` | 10/10 |
| pilot / pipeline / rarity | 49/49 · 35/35 · 50/50 |
| `check-bank` üretim / staging | Bank OK / Bank OK |
| `build-selection --check` · `check:rarity` | güncel · güncel |
| Klasik parmak izi | `c43132ef1dd7116e` (değişmedi) |
| Staging deneysel parmak izi (yayın derlemesinden) | `aa2f9960f1806d54` (8d990f3 ile aynı) |

**Beta birim ve entegrasyon testleri şunları kapsar:**
- beta profili ve üretim yedeği;
- derleme beyaz listesi (dev, pilot ve rapor dosyaları yok), `_headers`;
- dört uzunluk ve Sonsuz modda dengeli seçim ve deneysel puanlama;
- `aid` tekilliği;
- izin, ret ve geri alma; eşzamanlı gönderim;
- arka uç hataları: istisna, 503, 404, bozuk depolama;
- yeniden yükleme, giden kutusu sınırı, `sendBeacon`;
- oyun olayları, çıkış ve tekrar;
- bildirim HTML'i ve gönderici; paylaşım metni; gizlilik metni.

**Sunucu testleri şunları kapsar:**
- şema; tekilleştirme (IP yazılmadığı dahil); köken, boyut ve tür reddi;
- günlük sınırlar ve ani istek sınırı; saklama temizliği;
- bildirimler ve sınırları; sahip uç noktaları;
- depolama arızasında JSON 503;
- kalibrasyon görünümlerinin bilinen sayılarla doğrulanması.

**Tarayıcı paketi** (gerçek `beta/dist`, sıkıştırmalı sunucu, scratchpad `t8/play8.cjs`): **0 sorun.**
- **A (masaüstü, izinli):**
  - 5, 7, 10 ve 15 soruluk tam oyunlar; tur sayısı ve en yüksek puan doğru; oyun içinde tekrar yok.
  - Paylaşım metni bağlantıyı içeriyor, cevabı yalnızca kutu işaretliyse içeriyor.
  - Tekrar oynama 7'yi koruyor; çift tıklama tek oyun başlatıyor.
  - Sonsuz modda soru ekrandayken çıkış (atlanan tur); oyun ortasında yeniden yükleme (terk, `closed`).
  - İki bildirim türü; önizleme tam metni gösteriyor.
  - Arka uçta beklenen sayılar ve görünümler: 44 gösterim, 40 kabul, 1 süre dolması, 3 atlama.
  - 0 konsol hatası, 0 harici istek.
- **B (izin reddedildi):** 0 olay gönderildi; yalnızca oyuncunun açıkça gönderdiği bildirim gitti.
- **C (arka uç yok) ve D (arka uç 503):** oyun eksiksiz; kısa hata mesajı gösterildi.
- **E (Pixel 7, klavye açık):** giriş, soru ve süre görünür.
- **F (320×568 ve 390×844):** taşma yok.
- **G (yüklemeden sonra çevrimdışı):** oyun oynandı; olaylar yeniden yüklemede teslim edildi.
- **H (üretim yedeği):** 111 soru, beta arayüzü yok, 0 API isteği, `localStorage` boş.

**Cloudflare çalışma zamanında doğrulama** (wrangler 4.176.2, `pages dev`, workerd + yerel D1, depoya hiçbir dosya yazılmadan):
- Functions derlendi; API ve başlık denetimleri geçti.
- İzinli tam bir 7 soruluk oyun oynandı: 7 gösterim, 7 kabul, 1 ret; 0 hata.

**Temiz checkout:** 8d990f3 üzerinde yeni bir worktree'ye yalnızca değişen ve yeni dosyalar kopyalandı. Derleme, `npm test` 204/204, pilot, pipeline ve rarity 134/134 ile tüm denetimler geçti; `beta/dist` yalnızca derleme damgasında farklı. Worktree sonra silindi.

## 9. Dağıtım talimatları

Bu adımlar sahibin açık onayından sonra yapılacak; ben dağıtım yapmadım.

1. Değişiklikler onaylanıp dala push edilir.
2. Cloudflare panelinde: Workers & Pages → Create → Pages → GitHub'a bağlan → özel `nadir` deposu.
   - Üretim dalı: `claude/wizardly-knuth-4sml24` ya da sahibin seçeceği bir beta dalı.
   - Kök dizin `beta`, derleme komutu `node ../tools/build-beta.mjs`, çıktı dizini `dist`.
   - Ortam değişkeni `NODE_VERSION=22`.
3. D1 → Create database → `nadir-beta`. Şemayı uygulayın:
   ```bash
   npx wrangler d1 execute nadir-beta --remote --file=beta/schema.sql
   ```
   Alternatif olarak panelin D1 konsoluna `schema.sql` yapıştırılabilir.
4. Pages projesi → Settings → Bindings → D1 → değişken adı `DB` → `nadir-beta`.
5. Settings → Variables and Secrets → **Secret** `ADMIN_TOKEN`: en az 32 karakterlik rastgele bir değer, örneğin `openssl rand -base64 36` çıktısı.
6. İsteğe bağlı değişkenler: `ALLOWED_ORIGINS` (özel alan adı kullanılırsa), `RETENTION_DAYS`, `GLOBAL_EVENTS_PER_DAY` vb.
7. `src/config.js` içinde `BETA.contact` doldurulur.
8. İlk dağıtımdan sonra kontrol:
   ```bash
   curl -sI https://<proje>.pages.dev/ | grep -i x-robots-tag
   ```
   ```bash
   curl -s -H "Authorization: Bearer $ADMIN_TOKEN" https://<proje>.pages.dev/api/admin/summary
   ```
9. Bağlantıyı küçük bir grupla paylaşın.

Bilinçli olarak `wrangler.toml` eklenmedi. Dosya varsa Pages bağlantıları panel yerine dosyadan okur ve uydurma bir `database_id` yayını bozar. Ayrıntı: `beta/README.md`.

Yerelde aynısı:
```bash
node tools/build-beta.mjs
```
```bash
NADIR_ADMIN_TOKEN=<32+ karakter> node tools/serve-beta.mjs --port=8788
```

## 10. Elle yapılması gereken yapılandırma

1. Cloudflare hesabı (ücretsiz) ve GitHub bağlantısı. Özel depoya erişim için Cloudflare GitHub uygulamasının bu depoya yetkilendirilmesi gerekir.
2. Pages projesi, D1 veritabanı, `DB` bağlantısı ve `ADMIN_TOKEN` gizli değeri (§9).
3. Şemanın uygulanması.
4. `BETA.contact` alanının doldurulması; KVKK ve yurt dışına aktarım değerlendirmesi (§5).
5. **Önizleme dağıtımları:** Pages her dal ve commit için herkese açık bir önizleme adresi üretir (bunlara `noindex` başlığı kendiliğinden eklenir). Gerekirse önizlemeler kapatılabilir ya da Cloudflare Access ile korunabilir.
6. İsteğe bağlı, yalnız özel alan adı kullanılırsa: `/api/*` için bir WAF hız sınırı kuralı. Bu kurallar alan adı (zone) üzerinde çalışır, `*.pages.dev` adresinde çalışmaz. Uygulama kendi sınırlarını zaten uyguluyor.
7. Pages Functions günlük sınırı aşıldığında davranış: **fail open** önerilir. Bu durumda statik oyun çalışmaya devam eder, yalnızca analitik durur; istemci bunu zaten tolere eder.
8. Workers/Pages log ve Logpush ayarlarını kapalı tutmak.
9. Özel alan adı kullanılırsa `ALLOWED_ORIGINS` değişkeni.

## 11. Maliyet ve ücretsiz katman sınırları

Kaynak: developers.cloudflare.com, D1 fiyatlandırma ve sınırlar sayfaları, Pages Functions fiyatlandırması, Workers sınırları (2026-12'de okundu).

| Kaynak | Ücretsiz sınır | Beta kullanımı (tahmini) |
|---|---|---|
| Statik istekler | Ücretsiz, sınırsız | — |
| Functions istekleri | 100.000/gün (00:00 UTC'de sıfırlanır) | 7 soruluk oyun başına ~3–4 istek |
| CPU | 10 ms/çağrı | Doğrulama + tek toplu yazma; küçük |
| D1 yazılan satır | 100.000/gün (indeksler de sayılır) | Olay başına ~2 satır + paket başına 2 sayaç ≈ **oyun başına ~40 satır → günde ~2.500 oyun** |
| D1 okunan satır | 5 milyon/gün | Sayaç okumaları + sahip sorguları; küçük |
| D1 depolama | 500 MB/veritabanı, toplam 5 GB | Olay başına ~300 bayt → 1 milyon olay ≈ 300 MB; 180 günlük saklama büyümeyi sınırlar |
| Sorgu | 50/çağrı | En fazla ~10 |

- Cloudflare, **2026-09-01 itibarıyla** ücretsiz D1'de günlük sınır aşılınca sorguları başarısız yapıyor. Bu durumda sunucu JSON 503 döner (testli), istemci bekleyip yeniden dener ve oyun etkilenmez.
- Uygulamanın kendi günlük toplam sınırı **15.000 olay** (yaklaşık 30.000 satır yazma). Bu sınır, D1 sınırına varmadan devreye girer.
- **Beklenen maliyet: 0 TL.** Ücretli plan, kart ya da ücretli kaynak gerekmez. Ben hiçbir kaynak oluşturmadım.

## 12. Geri alma

- **Beta:** Pages → Deployments → önceki dağıtım → "Rollback to this deployment" (anında). Betayı tamamen kapatmak için Pages projesi silinir ya da bağlantıyı paylaşmayı bırakmak yeterlidir.
- **Yalnız analitiği kapatmak:** `DB` bağlantısını kaldırın. API 503 döner, oyun aynen çalışır. Alternatif olarak `GLOBAL_EVENTS_PER_DAY=1` verin.
- **Üretim:** etkilenmez. Beta ayrı bir derlemedir (`beta/dist`). Depo kökü ve `data/` üretimi değişmedi; `BUILD = null` iken her şey eski yoldan çalışır (H senaryosu).
- **Kod:** tüm Görev 8 değişiklikleri 8d990f3 üzerinde commit edilmemiş durumda. Paylaşılan dosyalardaki değişiklikler küçüktür ve üretimde etkisizdir; `git checkout` ile geri alınabilir:
  - `src/main.js`: beta kancaları; dev modülü artık dinamik import ediliyor;
  - `src/ui/format.js`: `shareText` seçenekleri; varsayılan çıktı aynı;
  - `src/ui/screens/results.js`: isteğe bağlı `onShare`;
  - `src/config.js`: `BETA` bloğu;
  - `.gitignore`.
- **Veri:** sahip `export` ile dışa aktarır. Veritabanı silinirse beta veri olmadan çalışmaya devam eder.

## 13. Görev 9'a hazırlık

**Hazır olanlar:**
- Soru ve cevap düzeyinde gözlenen sıklık görünümleri (§4). İlk ve son cevap ayrımı var; payda gösterilen turdur.
- Her kayıtta banka, puanlama ve uygulama sürümü bulunur; puanlama değişirse veriler sürüme göre ayrılabilir.
- Kademe kaynağı (`src`: `estimate`, `model`, `tier-estimate`, `players`) kaydedilir; editoryal yedek ile model tahmini ayrı izlenebilir.
- Dışa aktarma: `GET /api/admin/export?table=events|feedback&after=<ts>:<id>&limit=5000` sayfalı JSON verir.

**Bilinen yanlılıklar** (Görev 9 analizinde ele alınmalı):
- **Seçim yanlılığı:** yalnızca izin veren oyuncular var; oyuncular sahibin arkadaş çevresinden ve muhtemelen daha meraklı ve daha genç. Bu, Görev 3'teki "editoryal değerler gerçek değildir" uyarısını tersinden de geçerli kılar: oyuncu sıklığı da bütün nüfusu temsil etmez.
- **Eksik oturumlar:** terk edilen oyunlar `skipped` ve `game_abandoned` olarak görünür. Sayfa kapanırken `sendBeacon` her zaman ulaşmayabilir; teslim edilmeyen olaylar giden kutusunda 7 gün bekler, sonra düşer. Bir soru için "gösterildi ama sonucu yok" kayıtları normaldir.
- **Seçim motoru:** sorular eşit gösterilmez (35/35/25/5 dağılımı, açılış ve kapanış ağırlıkları, son 100 sorunun hafızası). Soru başına örneklem farklı olacaktır.
- **Öğrenme etkisi:** aynı oyuncu bir soruyu tekrar görürse ilk cevabı değişebilir. `players` ve `sid` ile oyuncu başına ilk karşılaşma ayrılabilir.
- **Bildirimler** rastgele bir örneklem değildir; yalnızca editör incelemesine girdi olarak kullanılmalı.

**Yapılmayanlar** (görev gereği): nadirlik, puan ya da kademe hiçbir zaman otomatik güncellenmez. Örneklem eşikleri, güven aralıkları, editoryal tahminle birleştirme ve yeniden kalibrasyon Görev 9'un işidir.

**Görev 9'u başlatmadan önce öneri:** en az 2–3 hafta beta verisi toplanması ve soru başına en az ~30 gösterilen tur. Bu bir eşik önerisidir, karar değildir.

---

### Dosyalar

| Yeni | Amaç |
|---|---|
| `tools/build-beta.mjs` | Beta derlemesi ve doğrulaması |
| `tools/serve-beta.mjs` | Üretime benzer yerel sunucu (brotli, `_headers`, ETag, API, SQLite) |
| `beta/functions/api/*` | Pages Functions giriş noktaları |
| `beta/server/handler.js`, `schema.js`, `d1-sqlite.mjs` | İstek işleme, doğrulama, testler için D1 uyumlu katman |
| `beta/schema.sql`, `beta/static/*`, `beta/README.md` | Şema, statik dosyalar, kurulum |
| `src/build-info.js` | Depoda `BUILD = null` (üretim) |
| `src/data/profile.js`, `analytics.js`, `playtest.js` | Profil, izin ve gönderim, oyun olayları |
| `src/core/reportText.js` | Bildirim metni temizleme ve denetimi (tarayıcı ve sunucu ortak) |
| `src/ui/beta.js`, `betaText.js`, `css/beta.css` | Beta arayüzü |
| `tests/beta.test.mjs`, `tests/beta-server.test.mjs` | 28 test |

Değişen: `src/config.js` (`BETA`), `src/main.js`, `src/ui/format.js`, `src/ui/screens/results.js`, `.gitignore` (`beta/dist/`, `beta/.wrangler/`, `beta/local*.sqlite`).
