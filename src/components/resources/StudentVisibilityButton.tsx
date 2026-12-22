import { useState } from 'react';
import { resourcesApi } from '../../api';
import { apiErrorMessage } from '../../hooks/useApiError';
import { useToast } from '../../hooks/useToast';
import type { Resource } from '../../types';
import { Button } from '../ui/Button';

interface Props {
  resource: Resource;
  onChange: (visible: boolean) => void;
  fullWidth?: boolean;
}

/** Videonu/linki şagird hesablarına açır (müəllif və admin). Fayl və ödənişli material açıla bilmir. */
export function StudentVisibilityButton({ resource, onChange, fullWidth }: Props) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  if (!resource.isLinkBased || resource.isPaid) return null;

  async function toggle() {
    const visible = !resource.visibleToStudents;
    setBusy(true);
    try {
      await resourcesApi.setStudentVisibility(resource.id, visible);
      onChange(visible);
      toast(visible ? 'Şagirdlərə açıldı.' : 'Şagirdlərə bağlandı.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Dəyişdirilmədi.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button size="sm" variant="secondary" fullWidth={fullWidth} disabled={busy} onClick={toggle}>
      {resource.visibleToStudents ? 'Şagirdlərə bağla' : 'Şagirdlərə aç'}
    </Button>
  );
}
