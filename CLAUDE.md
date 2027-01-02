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
- **Ana səhifənin hərəkəti** (30.12): bölmələr `Reveal` ilə açılır, `SectionCards` kartları ekranda olduqca növbə ilə çevrilir, toxunanda dayanır. Hamısı `prefers-reduced-motion`-a baxır.
- **Qar** (30.12): `home/Snow.tsx`, 10.01.2027-nin sonunda özü sönür, «Qarı söndür» düyməsi də onunla gedir — sonra fayl silinə bilər.
- **EarnBand** (30.12): gəlir faizi yazılmır. Müəllif payı 70%, komissiya 30% (30.12), hesablama backend-də `Commission:*Percent`. Ödəniş açılanda «Satış tezliklə açılır» sətri silinməlidir.
- **«Hazır resurs»** rəqəmi 20-dən az olanda ana səhifədə görünmür.
- **Müəllimin nömrəsi** (30.12): qeydiyyatda (Google-da da) müəllim üçün məcburidir, şagirddən istənilmir. Köhnə müəllimdən bir dəfə soruşulur (`PhonePromptContext`). SMS kodu yoxdur.
- **Kabinet** (02.01.2027): `/kabinet` müəllim, `/admin/kabinetler` admin. Menyuda yalnız kabineti olana görünür (`useHasCabinet`). Sınaq JSON faylı admin paneldən yüklənir, repoya qoyulmur (repo publikdir).
- **Sertifikat** (02.01.2027): `/admin/sertifikatlar` — möhür və imza (PNG, yalnız bazada saxlanır, **repoya əlavə etmə**: repo publikdir), təlim üzrə mətn, nümunə və verilmiş sertifikatların siyahısı. Sertifikat şəkli backend-də çəkilir.
- **Təlimə əl ilə yazmaq** (02.01.2027): Admin → Təlimlər → qeydiyyatlar → «Müəllim əlavə et» (`TrainingEnrollmentsPanel`), ödəniş saytda açılana qədər.
