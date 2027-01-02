import { matchPath } from 'react-router-dom';

/** Alt tab bar bölmələri (`exams` yalnız şagird menyusunda var). */
export type TabKey = 'home' | 'exams' | 'trainings' | 'resources' | 'folders' | 'profile';

export interface RouteMeta {
  /** App bar başlığı (mobil `strings.titles`). */
  title: string;
  /** Tab kökü isə — alt tab bar görünür, geri düyməsi yoxdur. */
  tab?: TabKey;
  /** Tarixçə boşdursa (birbaşa link) geri düyməsinin apardığı ünvan. */
  back?: (params: Record<string, string | undefined>) => string;
  /** Sınaq icrası kimi ekranlarda geri düyməsi göstərilmir. */
  noBack?: boolean;
}

const to = (path: string) => () => path;

const routes: [pattern: string, meta: RouteMeta][] = [
  ['/', { title: 'mimedu.az', tab: 'home' }],
  ['/telimler', { title: 'Təlimlər', tab: 'trainings' }],
  ['/resurslar', { title: 'Resurs Bankı', tab: 'resources' }],
  ['/sinaqlar', { title: 'Sınaqlar', back: to('/') }],
  ['/profil', { title: 'Profil', tab: 'profile' }],

  ['/telimler/:id', { title: 'Təlim', back: to('/telimler') }],
  ['/telimler/:id/dersler', { title: 'Dərslər', back: (p) => `/telimler/${p.id}` }],
  ['/resurslar/:id', { title: 'Resurs', back: to('/resurslar') }],
  ['/qovluqlar', { title: 'Müəllim qovluqları', tab: 'folders' }],
  ['/qovluqlar/:id', { title: 'Müəllim qovluğu', back: to('/qovluqlar') }],
  ['/kitablar', { title: 'Kitablar', back: to('/') }],
  ['/kitablar/:id', { title: 'Kitab', back: to('/kitablar') }],
  ['/imtahan/:resourceId', { title: 'İmtahan', back: (p) => `/resurslar/${p.resourceId}` }],
  ['/muellif/:id', { title: 'Müəllif', back: to('/resurslar') }],
  ['/kabinet', { title: 'Kabinetim', back: to('/profil') }],
  ['/kabinet/:id', { title: 'Kabinetim', back: to('/profil') }],
  ['/sinaqlar/:id', { title: 'Sınaq', back: to('/sinaqlar') }],
  ['/sinaqlar/:id/cehd/:attemptId', { title: 'Sınaq', noBack: true }],
  ['/sinaq-neticesi/:attemptId', { title: 'Sınaq nəticəsi', back: to('/sinaqlar') }],
  // Gedən sınaqda təsadüfən çıxılmasın.
  ['/sinif/:code', { title: 'Sinif sınağı', noBack: true }],
  ['/sinif', { title: 'Sinif sınağı', back: to('/') }],
  ['/xeberler', { title: 'Xəbərlər', back: to('/') }],
  ['/xeberler/:id', { title: 'Xəbər', back: to('/xeberler') }],
  ['/blog/:id', { title: 'Blog', back: to('/') }],
  ['/promptlar', { title: 'Prompt Kitabxanası', back: to('/profil') }],
  ['/haqqimizda', { title: 'Haqqımızda', back: to('/profil') }],
  ['/sertifikat-yoxla', { title: 'Sertifikat yoxlama', back: to('/profil') }],
  ['/sertifikat-yoxla/:code', { title: 'Sertifikat yoxlama', back: to('/profil') }],
  ['/giris', { title: 'Giriş', back: to('/profil') }],
  ['/sebet', { title: 'Səbət', back: to('/profil') }],
  ['/bildirisler', { title: 'Bildirişlər', back: to('/profil') }],
  ['/sifre-unutdum', { title: 'Şifrənin bərpası', back: to('/giris') }],
  ['/sifre-berpa', { title: 'Yeni şifrə', back: to('/giris') }],
  ['/sifre', { title: 'Şifrəni dəyiş', back: to('/profil') }],
  ['/sifarisler', { title: 'Sifarişlərim', back: to('/profil') }],
  ['/odenis/ugurlu', { title: 'Ödəniş', back: to('/sifarisler') }],
  ['/odenis/ugursuz', { title: 'Ödəniş', back: to('/sebet') }],
  ['/istifade-sertleri', { title: 'İstifadə şərtləri', back: to('/profil') }],
  ['/geri-qaytarma', { title: 'Geri qaytarma', back: to('/profil') }],
  ['/xidmetin-teqdimi', { title: 'Xidmətin təqdimi', back: to('/profil') }],
  ['/odenis-tehlukesizliyi', { title: 'Ödəniş təhlükəsizliyi', back: to('/profil') }],
  ['/elaqe', { title: 'Əlaqə', back: to('/profil') }],

  ['/panel', { title: 'Müəllim paneli', back: to('/profil') }],
  ['/panel/telimlerim', { title: 'Təlimlərim', back: to('/profil') }],
  ['/panel/qovluqlarim', { title: 'Qovluqlarım', back: to('/profil') }],
  ['/panel/aldiqlarim', { title: 'Aldıqlarım', back: to('/profil') }],
  ['/panel/sertifikatlarim', { title: 'Sertifikatlarım', back: to('/profil') }],
  ['/panel/resurslarim', { title: 'Resurslarım', back: to('/panel') }],
  ['/panel/yukle', { title: 'Yüklə', back: to('/panel') }],
  ['/panel/imtahanlar', { title: 'İmtahanlar', back: to('/panel') }],
  ['/panel/sinaqlarim', { title: 'Sınaqlarım', back: to('/panel') }],
  ['/panel/sinaqlarim/yeni', { title: 'Yeni sınaq', back: to('/panel/sinaqlarim') }],
  ['/panel/sinaqlarim/:id', { title: 'Sınaq', back: to('/panel/sinaqlarim') }],
  ['/panel/sinaqlarim/:id/redakte', { title: 'Sınağı düzəlt', back: (p) => `/panel/sinaqlarim/${p.id}` }],
  [
    '/panel/sinaqlarim/:id/cavab/:kind/:attemptId',
    { title: 'Cavablar', back: (p) => `/panel/sinaqlarim/${p.id}` },
  ],
  ['/panel/tesdiq', { title: 'Müəllim təsdiqi', back: to('/panel') }],
  ['/panel/qazanc', { title: 'Qazanc', back: to('/panel') }],
  ['/panel/ksq-yoxlama', { title: 'Test yoxlama', back: to('/panel') }],

  ['/admin', { title: 'Admin paneli', back: to('/profil') }],
  ['/admin/icmal', { title: 'İcmal', back: to('/admin') }],
  ['/admin/moderasiya', { title: 'Moderasiya', back: to('/admin') }],
  ['/admin/sinaqlar', { title: 'Sınaq moderasiyası', back: to('/admin') }],
  ['/admin/telimler', { title: 'Təlimlər', back: to('/admin') }],
  ['/admin/kabinetler', { title: 'Kabinetlər', back: to('/admin') }],
  ['/admin/qovluqlar', { title: 'Müəllim qovluqları', back: to('/admin') }],
  ['/admin/kitablar', { title: 'Kitablar', back: to('/admin') }],
  ['/admin/muellim-tesdiqi', { title: 'Müəllim təsdiqi', back: to('/admin') }],
  ['/admin/istifadeciler', { title: 'İstifadəçilər', back: to('/admin') }],
  ['/admin/satis', { title: 'Satış', back: to('/admin') }],
  ['/admin/sertifikatlar', { title: 'Sertifikatlar', back: to('/admin') }],
  ['/admin/odenisler', { title: 'Müəllif ödənişləri', back: to('/admin') }],
  ['/admin/ai-xerci', { title: 'AI xərci', back: to('/admin') }],
  ['/admin/xeberler', { title: 'Xəbərlər', back: to('/admin') }],
  ['/admin/loglar', { title: 'Loglar', back: to('/admin') }],
];

export function resolveRouteMeta(pathname: string) {
  for (const [pattern, meta] of routes) {
    const match = matchPath(pattern, pathname);
    if (match) return { meta, params: match.params };
  }
  return { meta: { title: 'mimedu.az', back: to('/') } as RouteMeta, params: {} };
}

/**
 * Alt menyuda hansı bölmə seçili görünsün. Daxili səhifələrdə də alt menyu qalır ki,
 * istifadəçi bir toxunuşla ana səhifəyə və ya bölməyə qayıda bilsin.
 */
export function sectionOf(pathname: string, meta: RouteMeta): TabKey {
  if (meta.tab) return meta.tab;
  if (pathname.startsWith('/telimler')) return 'trainings';
  if (pathname.startsWith('/qovluqlar')) return 'folders';
  if (/^\/(sinaqlar|sinaq-neticesi)/.test(pathname)) return 'exams';
  if (/^\/(resurslar|muellif|imtahan)/.test(pathname)) return 'resources';
  if (/^\/(panel|kabinet|admin|profil|sebet|bildirisler|sifre|sifarisler|giris|odenis)/.test(pathname)) return 'profile';
  return 'home';
}
