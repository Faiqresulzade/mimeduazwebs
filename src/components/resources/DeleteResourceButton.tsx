import { useState } from 'react';
import { resourcesApi } from '../../api';
import { apiErrorMessage } from '../../hooks/useApiError';
import { useToast } from '../../hooks/useToast';
import { Button } from '../ui/Button';

interface Props {
  resourceId: string;
  resourceName: string;
  onDeleted: () => void;
  fullWidth?: boolean;
}

/** Resursu silmə düyməsi (müəllif və admin) — əvvəlcə təsdiq soruşur. */
export function DeleteResourceButton({ resourceId, resourceName, onDeleted, fullWidth }: Props) {
  const { toast } = useToast();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    try {
      await resourcesApi.remove(resourceId);
      toast('Resurs silindi.');
      onDeleted();
    } catch (err) {
      toast(apiErrorMessage(err, 'Resurs silinmədi.'));
      setBusy(false);
    }
  }

  if (!confirming) {
    return (
      <Button size="sm" variant="danger" fullWidth={fullWidth} onClick={() => setConfirming(true)}>
        Sil
      </Button>
    );
  }

  return (
    <div className="w-full rounded-xl bg-danger-bg p-4">
      <p className="text-sm font-medium text-danger-text">«{resourceName}» silinsin?</p>
      <p className="mt-1 text-[13px] text-danger-text">
        Resurs Bankından çıxacaq və geri qaytarılmır. Əvvəl alanlar materialı açmağa davam edəcək.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="danger" disabled={busy} onClick={remove}>
          {busy ? 'Silinir…' : 'Bəli, sil'}
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
          İmtina
        </Button>
      </div>
    </div>
  );
}
