import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { adminApi } from '../../api';
import { useAuth } from '../../hooks/useAuth';
import { useHasCabinet } from '../../hooks/useHasCabinet';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { MenuList, type MenuItem } from '../ui/MenuList';
import { PupilNote } from '../TeacherOnly';
import { BecomeAuthorPrompt } from './teacher/BecomeAuthorPrompt';

const learnerItems: MenuItem[] = [
  { key: 'trainings', label: 'Təlimlərim', icon: 'school-outline', to: '/panel/telimlerim' },
  { key: 'folders', label: 'Qovluqlarım', icon: 'folder-outline', to: '/panel/qovluqlarim' },
  { key: 'purchased', label: 'Aldıqlarım', icon: 'shopping-outline', to: '/panel/aldiqlarim' },
  { key: 'certs', label: 'Sertifikatlarım', icon: 'certificate', to: '/panel/sertifikatlarim' },
];

const authorItems: MenuItem[] = [
  {
    key: 'ksq',
    label: 'Test yoxlama',
    icon: 'camera-document',
    hint: 'Cavab kartlarını şəkil ilə yoxla',
    to: '/panel/ksq-yoxlama',
  },
  {
    key: 'resources',
    label: 'Resurslarım',
    icon: 'folder-outline',
    hint: 'Statuslar, endirmə və qazanc',
    to: '/panel/resurslarim',
  },
  {
    key: 'upload',
    label: 'Yüklə',
    icon: 'upload',
    hint: 'Fayl (PDF, DOCX, PPTX) və ya video/link',
    to: '/panel/yukle',
  },
  {
    key: 'quiz',
    label: 'İmtahanlar',
    icon: 'comment-question-outline',
    hint: 'Resurslarınıza imtahan əlavə edin',
    to: '/panel/imtahanlar',
  },
  {
    key: 'exams',
    label: 'Sınaqlarım',
    icon: 'timer-outline',
    hint: 'Vaxt limitli sınaq qurucusu',
    to: '/panel/sinaqlarim',
  },
  { key: 'earnings', label: 'Qazanc', icon: 'cash-multiple', to: '/panel/qazanc' },
  {
    key: 'verification',
    label: 'Müəllim təsdiqi',
    icon: 'check-decagram',
    hint: 'Ödənişli satış və nişan üçün',
    to: '/panel/tesdiq',
  },
];

const cabinetItem: MenuItem = {
  key: 'cabinet',
  label: 'Kabinetim',
  icon: 'school-outline',
  hint: 'Dərs cədvəli, bölmə sınaqları, nəticələr',
  to: '/kabinet',
};

/** Mobil tətbiqin «Müəllim paneli» ekranı. */
function TeacherPanelMenu() {
  const { canPublishResources, isPupil } = useAuth();
  const hasCabinet = useHasCabinet();
  const learning = hasCabinet ? [cabinetItem, ...learnerItems] : learnerItems;

  if (isPupil) {
    return (
      <div className="space-y-5">
        <MenuList
          items={learning.filter((item) => item.key === 'cabinet' || item.key === 'purchased' || item.key === 'certs')}
        />
        <PupilNote />
      </div>
    );
  }

  // Köhnə (təlim alan) hesab — əvvəlcə «Müəllif ol» təklifi.
  if (!canPublishResources) {
    return (
      <div className="space-y-5">
        <BecomeAuthorPrompt />
        <MenuList title="Öyrənmə" items={learning} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-[13px] text-brand-muted">Müəllim · müəllif</p>
      <MenuList title="Müəllif" items={authorItems} />
      <MenuList title="Öyrənmə" items={learning} />
    </div>
  );
}

/** Mobil tətbiqin «Admin paneli» ekranı. */
function AdminPanelMenu() {
  const [pending, setPending] = useState<{ resources: number; exams: number; verifications: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .dashboard()
      .then(
        (data) =>
          !cancelled &&
          setPending({
            resources: data.content.pendingResources,
            exams: data.exams.pendingExams,
            verifications: data.content.pendingVerifications ?? 0,
          }),
      )
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-5">
      <MenuList
        title="İdarəetmə"
        items={[
          { key: 'dash', label: 'İcmal', icon: 'view-dashboard-outline', to: '/admin/icmal' },
          {
            key: 'moderation',
            label: 'Moderasiya',
            icon: 'shield-check-outline',
            hint: pending ? `${pending.resources} resurs gözləyir` : undefined,
            to: '/admin/moderasiya',
          },
          {
            key: 'exams',
            label: 'Sınaq moderasiyası',
            icon: 'clipboard-text-outline',
            hint: pending ? `${pending.exams} sınaq gözləyir` : undefined,
            to: '/admin/sinaqlar',
          },
          {
            key: 'verifications',
            label: 'Müəllim təsdiqi',
            icon: 'check-decagram',
            hint: pending ? `${pending.verifications} müraciət gözləyir` : undefined,
            to: '/admin/muellim-tesdiqi',
          },
          { key: 'trainings', label: 'Təlimlər', icon: 'school-outline', to: '/admin/telimler' },
          { key: 'cabinets', label: 'Kabinetlər', icon: 'school-outline', hint: 'Hazırlıq qrupları, bölmə sınaqları', to: '/admin/kabinetler' },
          { key: 'folders', label: 'Müəllim qovluqları', icon: 'folder-outline', to: '/admin/qovluqlar' },
          { key: 'books', label: 'Kitablar', icon: 'bookshelf', hint: 'Kitablar və poçt sifarişləri', to: '/admin/kitablar' },
          { key: 'news', label: 'Xəbərlər', icon: 'newspaper', hint: 'Elan və rəsmi linkləri paylaş', to: '/admin/xeberler' },
          {
            key: 'users',
            label: 'İstifadəçilər',
            icon: 'account-group-outline',
            to: '/admin/istifadeciler',
          },
          { key: 'sales', label: 'Satış', icon: 'chart-line', to: '/admin/satis' },
          { key: 'payouts', label: 'Müəllif ödənişləri', icon: 'cash-multiple', to: '/admin/odenisler' },
          {
            key: 'certs',
            label: 'Sertifikatlar',
            icon: 'certificate-outline',
            to: '/admin/sertifikatlar',
          },
          {
            key: 'ai',
            label: 'AI xərci',
            icon: 'chart-line',
            hint: 'Test yoxlamanın xərci və müəllim limitləri',
            to: '/admin/ai-xerci',
          },
          { key: 'logs', label: 'Loglar', icon: 'text-box-search-outline', to: '/admin/loglar' },
        ]}
      />
      <MenuList
        items={[
          {
            key: 'teacher',
            label: 'Müəllim paneli',
            icon: 'briefcase-outline',
            to: '/panel',
          },
        ]}
      />
    </div>
  );
}

/**
 * Panelin kök ünvanı: masaüstündə ilk taba yönləndirir (yan menyu var),
 * mobildə isə tətbiqdəki kimi bölmələr siyahısını göstərir.
 */
export function PanelIndex({ kind }: { kind: 'teacher' | 'admin' }) {
  const isDesktop = useIsDesktop();
  const { isPupil } = useAuth();
  if (isDesktop) return <Navigate to={kind === 'admin' ? 'icmal' : isPupil ? 'aldiqlarim' : 'telimlerim'} replace />;
  return kind === 'admin' ? <AdminPanelMenu /> : <TeacherPanelMenu />;
}
