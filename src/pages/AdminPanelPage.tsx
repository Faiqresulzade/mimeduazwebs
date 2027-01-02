import { WorkspaceLayout } from '../layouts/WorkspaceLayout';
import type { WorkspaceTab } from '../components/workspace/TabBar';

const tabs: WorkspaceTab[] = [
  { to: '/admin/icmal', label: 'İcmal' },
  { to: '/admin/moderasiya', label: 'Moderasiya növbəsi' },
  { to: '/admin/sinaqlar', label: 'Sınaq moderasiyası' },
  { to: '/admin/muellim-tesdiqi', label: 'Müəllim təsdiqi' },
  { to: '/admin/telimler', label: 'Təlimlər' },
  { to: '/admin/kabinetler', label: 'Kabinetlər' },
  { to: '/admin/qovluqlar', label: 'Müəllim qovluqları' },
  { to: '/admin/kitablar', label: 'Kitablar' },
  { to: '/admin/xeberler', label: 'Xəbərlər' },
  { to: '/admin/istifadeciler', label: 'İstifadəçilər' },
  { to: '/admin/satis', label: 'Satış və komissiya' },
  { to: '/admin/odenisler', label: 'Müəllif ödənişləri' },
  { to: '/admin/sertifikatlar', label: 'Sertifikatlar' },
  { to: '/admin/ai-xerci', label: 'AI xərci' },
  { to: '/admin/loglar', label: 'Audit log' },
];

export default function AdminPanelPage() {
  return (
    <WorkspaceLayout
      title="Admin paneli"
      roleLabel="Administrator"
      tabs={tabs}
      crossLink={{ to: '/panel/telimlerim', label: 'Müəllim panelinə keç' }}
    />
  );
}
