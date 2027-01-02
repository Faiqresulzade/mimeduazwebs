import { WorkspaceLayout } from '../layouts/WorkspaceLayout';
import { useAuth } from '../hooks/useAuth';
import { useHasCabinet } from '../hooks/useHasCabinet';
import type { WorkspaceTab } from '../components/workspace/TabBar';

/** Şagird hesabı material satmır — müəllif bölmələri yalnız icazəsi olana göstərilir. */
const learnerTabs: WorkspaceTab[] = [
  { to: '/panel/telimlerim', label: 'Təlimlərim' },
  { to: '/panel/qovluqlarim', label: 'Qovluqlarım' },
  { to: '/panel/aldiqlarim', label: 'Aldıqlarım' },
  { to: '/panel/sertifikatlarim', label: 'Sertifikatlarım' },
];

const authorTabs: WorkspaceTab[] = [
  { to: '/panel/resurslarim', label: 'Resurslarım' },
  { to: '/panel/yukle', label: 'Yüklə' },
  { to: '/panel/imtahanlar', label: 'İmtahanlar' },
  { to: '/panel/sinaqlarim', label: 'Sınaqlarım' },
  { to: '/panel/ksq-yoxlama', label: 'Test yoxlama' },
  { to: '/panel/qazanc', label: 'Qazanc' },
  { to: '/panel/tesdiq', label: 'Müəllim təsdiqi' },
];

export default function TeacherPanelPage() {
  const { canPublishResources, isPupil } = useAuth();
  const hasCabinet = useHasCabinet();

  // "Yüklə" tabı köhnə təlim alan hesabda da qalır — orada "Müəllif ol" təklifi göstərilir.
  const tabs = isPupil
    ? learnerTabs.filter((tab) => tab.to === '/panel/aldiqlarim' || tab.to === '/panel/sertifikatlarim')
    : canPublishResources
      ? [...learnerTabs, ...authorTabs]
      : [...learnerTabs, { to: '/panel/yukle', label: 'Müəllif ol' }];

  return (
    <WorkspaceLayout
      title={canPublishResources ? 'Müəllim paneli' : 'Panelim'}
      roleLabel={canPublishResources ? 'Müəllim · müəllif' : isPupil ? 'Şagird' : 'İstifadəçi'}
      tabs={hasCabinet ? [{ to: '/kabinet', label: 'Kabinetim' }, ...tabs] : tabs}
    />
  );
}
