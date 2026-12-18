# Önerilen üretim değişiklikleri (UYGULANMADI)

- **A + B onaylandı ve çalışma ağacına uygulandı** (commit yok). `matcher-AB.diff` artık uygulanan hâli gösteriyor. Onaylanan bir iyileştirme de içinde: kapalı listelerde başka sorunun cevabı bugünkü gibi `known-wrong` (“X bu sorunun cevabı değil.”) alır; nötr `known-elsewhere` yalnız açık (derlenmiş) listelerde.
- **16 yazım paketi onay bekliyor**; uygulanmadı. Plan, beklenen davranış ve testler için bkz. `pilot/out/implementation-plan-AB.md`.

| Dosya | Ne |
| --- | --- |
| `matcher-AB.diff` | Eşleştirici düzeltmeleri A (kelime başına hata bütçesi) ve B (başka sorunun cevabına nötr `known-elsewhere`). 5 kaynak dosya ve 4 test dosyası. |
| `spor-futbolcu.safe-aliases.diff` | `spor-futbolcu` için 16 güvenli yazım: `tools/bank-src/09-spor.mjs`, yeniden üretilmiş `data/questions/spor.json`, 1 test. |
| `spor-futbolcu.safe-aliases.json` | Aynı 16 yazım; her biri için kanıt ve belirsizlik notu ile. |

Uygulanabilirlik denetimi (repoyu değiştirmez):

```bash
git apply --check pilot/proposals/matcher-AB.diff
git apply --check pilot/proposals/spor-futbolcu.safe-aliases.diff
```

İki yama HEAD `d137720`’ye ayrı ayrı ve birlikte (iki sırada da) temiz uygulanıyor. Uygulandıktan sonra `node pilot/tools/verify-ab.mjs` 0 fark vermeli.

C (yakın cevaplarda gevşetme) bilerek bu klasörde yok; yalnız `pilot/tools/lib/match-proposal.mjs` içinde.
