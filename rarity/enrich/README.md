# rarity/enrich — tanınırlık verisi zenginleştirme (deneysel, salt okunur)

Oyuna, cevap bankasına ve pipeline'a hiçbir şey yazmaz. Çıktılar `rarity/enriched/`
altına, HTTP önbelleği `rarity/cache/http/` altına gider; ikisi de yeniden üretilebilir
ve `.gitignore` içindedir.

```bash
NODE_USE_ENV_PROXY=1 node rarity/enrich/run.mjs link     # bankanın tamamı için varlık bağlama
NODE_USE_ENV_PROXY=1 node rarity/enrich/run.mjs facts    # Wikidata olguları + kategori sinyalleri
NODE_USE_ENV_PROXY=1 node rarity/enrich/run.mjs views    # Wikimedia Pageviews (tr/en, 730 gün)
node rarity/cli.mjs simulate                              # zenginleştirilmiş veriyle simülasyon
node rarity/cli.mjs simulate --no-enrich --out=noenrich   # aynı motor, zenginleştirme yok
node rarity/enrich/compare.mjs                            # önce/sonra raporu -> rarity/out/zenginlestirme.md
```

Seçenekler: `--offline` yalnız önbellekten okur; `--only=ilce-,yer-semt` yalnız o soruları
yeniden bağlar; `--fresh` bağlama kontrol noktasını yok sayar.

## Adımlar

| Adım | Kaynak | Çıktı |
|---|---|---|
| link | Wikidata Query Service: etiket ve takma ad eşleme (tr/en/mul), tür denetimi (P31/P279), bağlam (ülke, vatandaşlık, meslek, idari üst birim) | `links.json` |
| facts | Wikidata Query Service: Vikipedi başlıkları, tarihler, ödüller, takipçi, hesaplar, futbolcu takım dönemleri ve lig düzeyi, eserler, tasvirler | `entities.json` |
| views | Wikimedia Pageviews REST API: günlük kullanıcı görüntülemesi, tr ve en Vikipedi | `entities.json` içinde `views` |

Bağlama kuralları `link-spec.mjs` içindedir. Her soru için yalnızca geçerli cevabın
*türü* tanımlanır (izinli sınıflar, bağlam, ad varyantları). Hiçbir cevap belirli bir
öğeye sabitlenmez. Durumlar:

- `linked`: tek güçlü aday.
- `prominent`: kanıt eşit, bilinirlik (sitelink) farkı en az 2 kat.
- `ambiguous`: kanıt eşit; en iyi aday kaydedilir ve işaretlenir.
- `untyped`: tek eşleşme, tür bilgisi yok.
- `unlinked`: kanıt yetersiz.

## Ağ davranışı

- Genel User-Agent kullanılır; iletişim bilgisi uydurulmaz.
- 429/503 yanıtlarında Retry-After'a uyulur. Sınırlı yeniden deneme yapılır (en çok 5 kez, en fazla 120 sn bekleme).
- Her istek 90 sn'de zaman aşımına uğrar. Kopan bağlantı en çok 2 kez yeniden denenir.
- Hızlar: query.wikidata.org için 1,5 sn'de bir sorgu; wikimedia.org için saniyede yaklaşık 10 istek (belgelenmiş sınır 100).
- www.wikidata.org eylem API'si genel istemcilere 429 döndürdüğü için engellidir ve kullanılmaz.
- Her yanıt önbelleğe yazılır. Yarıda kalan bir çalışma aynı isteği yeniden göndermez.
- `link` adımı her sorudan sonra `links.partial.json` kontrol noktası yazar. Kod değişmediyse kaldığı yerden devam eder.

## İlkeler

- Ölçülemeyen değer bilinmiyor olarak kalır, sıfır sayılmaz: madde yoksa, 404 dönerse ya da Wikidata'da kayıt yoksa.
- Sürekli görünürlük için medyan, geçici sıçrama için ayrı ölçüler kullanılır (`spikeRatio`, `top7Share365`).
- Geçerlilik, tanınırlık, hatırlama ve gerçek oynanma sıklığı ayrı tutulur. Bu modül yalnız tanınırlık girdilerini besler.

## Pageviews toplamayı sonra sürdürmek

Bu çalışmada Pageviews API'si genel User-Agent'ı kısıtladı: 7024 maddeden 60'ı ölçüldü.
Kalanlar `not-fetched` ya da `rate-limited` olarak kayıtlıdır; motor bunları bilinmiyor sayar.

1. Proje sahibi, iletişim adresi içeren bir User-Agent tanımlar (Wikimedia politikası).
   Değer depoya yazılmaz:
   `export NADIR_PILOT_UA="NadirPilot/0.1 (https://proje-adresi; iletisim@ornek.org)"`
2. Aynı çalışma kopyasında yalnız görüntüleme adımı çalıştırılır:
   ```bash
   NODE_USE_ENV_PROXY=1 node rarity/enrich/run.mjs views --budget-min=60 --interval-ms=500
   ```
   - Daha önce alınan her yanıt (200 ya da 404) `rarity/cache/http` önbelleğinden gelir ve
     yeniden istenmez. Yalnız eksik maddeler ağa gider.
   - Sıra: önce bankanın Türkçe maddeleri, sonra İngilizce maddeleri, sonra pipeline adayları.
   - Her 100 maddede `entities.json` kaydedilir.
   - Bütçe bitince ağa yeni istek gitmez; kalan maddeler yalnız önbellekten okunur, önbellekte
     yoksa bilinmiyor (`not-fetched`) kalır. Sunucunun reddettiği madde `rate-limited` olur.
     Aynı komut tekrar çalıştırılınca bunlar yeniden denenir, alınmış olanlar istenmez.
   - 429 yanıtında Retry-After'a uyulur ve o sunucuya giden bütün istekler duraklatılır.
3. Ardından `node rarity/cli.mjs simulate` ve `node rarity/enrich/compare.mjs` çalıştırılır.

Önbellek ve `rarity/enriched/` takip edilmez. Yeni bir klonda önce `link` ve `facts`
adımları çalıştırılmalıdır (yaklaşık 3000 SPARQL sorgusu, 1,5 sn aralıkla 1 saatten az).
`link` her sorudan sonra kontrol noktası yazar, `facts` yalnız yeni varlıkları sorgular.
O durumda bu çalışmada ölçülen 60 madde bir kez daha istenir.
