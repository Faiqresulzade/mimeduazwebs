# MIMEDU.AZ sayt — iş qaydaları

İstifadəçi ilə Azərbaycan dilində danışılır.

## Test və GitHub Actions

- **Test yazılmır, GitHub Actions istifadə olunmur** (istifadəçinin qərarı, dekabr 2026). Repoda workflow yoxdur — yenisini əlavə etmə.
- Dəyişiklik birbaşa `main`-ə push olunur; `main` Cloudflare ilə canlı sayta (mimedu.az) gedir.
- Push-dan əvvəl lokalda `npm run build` işlət (tip yoxlaması + build, bir neçə saniyə) — build sınıbsa sayt yayımlanmır, ona görə xətanı düzəltmədən push etmə.

## Qeydlər

- Bu repo (`mimeduazwebs`) Cloudflare-in yayımladığı repodur. İstifadəçinin kompüterindəki əsas repo
  `MimEduAzWeb`-dir və bu repo orada `cf` remote-u kimi qoşulub. Burada `main`-ə keçən dəyişiklikdən sonra
  istifadəçiyə xatırlat: `MimEduAzWeb`-də `git pull cf main`, yoxsa oradan edilən növbəti push dəyişikliyi geri qaytara bilər.
- API dəyişikliyi lazımdırsa: əvvəl backend `main`-ə keçir (Render deploy bitsin), sonra sayt.
- Sirləri (açar, şifrə, token) repoya yazma.

- **Müəllim Drive-ı görmür** (30.12): qovluq səhifəsində Drive linki və Gmail xanası yoxdur, sənədlər `FolderLibrary`-dən izlə endirilir.
- **Qovluq faylının yüklənməsi** (30.12): `foldersApi.prepareFile` → 10 dəqiqəlik adi link. Blob + `<a download>` işlətmə: iPhone-da Chrome/Google brauzeri onu saxlamır.
