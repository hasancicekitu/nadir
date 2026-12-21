# Nadir V0.2 Beta — yayın klasörü

Paylaşılabilir beta sürümünün yayın kökü (Cloudflare Pages + Pages Functions + D1).
Ayrıntılı gerekçe, gizlilik, maliyet ve geri alma: `staging/RAPOR-8.md`.

```
beta/
  functions/api/      Pages Functions: /api/collect, /api/feedback, /api/admin/<işlem>
  server/             İstek işleyici + doğrulama şeması (Node testleriyle aynı kod)
  schema.sql          D1 tabloları, tekilleştirme indeksleri, kalibrasyon görünümleri
  static/             robots.txt, 404.html, eski tarayıcı uyarısı
  dist/               tools/build-beta.mjs çıktısı (git'e girmez)
```

## Yerel çalıştırma

```bash
node tools/build-beta.mjs
```

```bash
NADIR_ADMIN_TOKEN=<en az 32 karakterlik rastgele bir değer> node tools/serve-beta.mjs --port=8788 --db=beta/local.sqlite
```

`http://127.0.0.1:8788/` — sıkıştırma, `_headers` ve API, yayındakiyle aynı kodla çalışır.
`--api=off` arka uç yokken, `--api=fail` arka uç 503 dönerken oyunu dener.

## Cloudflare Pages ayarları (sahibin elle yapacağı)

| Ayar | Değer |
|---|---|
| Kök dizin (Root directory) | `beta` |
| Derleme komutu | `node ../tools/build-beta.mjs` |
| Çıktı dizini | `dist` |
| Ortam değişkeni | `NODE_VERSION=22` |
| D1 bağlantısı | değişken adı `DB` → `nadir-beta` veritabanı |
| Gizli değer (secret) | `ADMIN_TOKEN` (en az 32 karakter, rastgele) |

Veritabanı şeması bir kez uygulanır (sonraki şema değişikliklerinde de aynı komut güvenle yeniden çalışır):

```bash
npx wrangler d1 execute nadir-beta --remote --file=beta/schema.sql
```

Bu klasörde bilerek `wrangler.toml` yok: dosya varsa Pages, bağlantıları panel yerine dosyadan
okur ve sahte bir `database_id` yayını bozar. Bağlantılar panelden yapılır.

## Sahibin veri erişimi

```bash
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://<proje>.pages.dev/api/admin/summary
```

İşlemler: `summary`, `questions`, `answers?qid=`, `feedback?status=new`,
`export?table=events|feedback&after=&limit=`, `DELETE session?sid=`, `POST feedback-status`.
Belirteç yoksa ya da yanlışsa bu adresler 404 döner.
