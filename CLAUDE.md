# MIMEDU.AZ sayt — iş qaydaları

İstifadəçi ilə Azərbaycan dilində danışılır.

## main-ə push qaydası (məcburi)

`main` budağı canlı sayta (mimedu.az) gedir. Ona görə **heç bir dəyişiklik birbaşa `main`-ə push olunmur.**
Hər dəyişiklik bu ardıcıllıqla gedir:

1. `main`-dən yeni budaq aç: `git checkout -b <qısa-ad>` (məs. `menyu-test-yoxlama`).
2. Dəyişikliyi et, commit et (mesaj Azərbaycanca, sonunda `Co-Authored-By` sətri).
3. Budağı push et: `git push -u origin <qısa-ad>`.
4. GitHub Actions-da **CI** workflow-u (`.github/workflows/ci.yml`) avtomatik işə düşür:
   - `npm ci`
   - `npm run lint` (oxlint — xəbərdarlıqlar keçir, xəta olsa dayanır)
   - `npm run build` (`tsc -b` tip yoxlaması + Vite production build)
5. Nəticəni gözlə: repo → **Actions** səhifəsi, və ya `gh run list --branch <qısa-ad>` / `gh run watch`.
6. **Yalnız CI yaşıl (uğurlu) olanda** budağı `main`-ə keçir:
   `git checkout main && git merge --ff-only <qısa-ad> && git push origin main`
   (və ya Pull Request açıb merge et). Sonra budağı sil.
7. CI qırmızıdırsa `main`-ə **heç nə** keçirilmir — xətanı budaqda düzəlt, yenidən push et, 4-cü addımdan təkrarla.
   İstifadəçiyə nəyin uğursuz olduğunu qısa bildir.

Push etməzdən əvvəl eyni yoxlamaları lokalda da işlətmək olar: `npm run lint && npm run build`.

## Qeydlər

- Saytda hələ unit test yoxdur; CI-də "test" = lint + tip yoxlaması + build. Test əlavə olunsa
  (`npm test` skripti), `ci.yml`-ə ayrıca addım kimi əlavə et.
- Bu repo (`mimeduazwebs`) Cloudflare-in yayımladığı repodur. İstifadəçinin kompüterindəki əsas repo
  `MimEduAzWeb`-dir və bu repo orada `cf` remote-u kimi qoşulub. Burada `main`-ə keçən dəyişiklikdən sonra
  istifadəçiyə xatırlat: `MimEduAzWeb`-də `git pull cf main`, yoxsa oradan edilən növbəti push dəyişikliyi geri qaytara bilər.
- Sirləri (açar, şifrə, token) repoya yazma.
