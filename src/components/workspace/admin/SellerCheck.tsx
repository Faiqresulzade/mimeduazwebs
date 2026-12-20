import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { notificationsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { formatDateTime } from '../../../lib/format';
import type { SellerStatus } from '../../../types';
import { Button } from '../../ui/Button';

/** Sənəd sorğuları və cavabları — müəllim üzrə. */
export function useSellerStatuses() {
  const [statuses, setStatuses] = useState<Record<string, SellerStatus>>({});

  useEffect(() => {
    let cancelled = false;
    notificationsApi
      .sellerStatuses()
      .then((data) => !cancelled && setStatuses(Object.fromEntries(data.map((item) => [item.userId, item]))))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const update = useCallback(
    (status: SellerStatus) => setStatuses((current) => ({ ...current, [status.userId]: status })),
    [],
  );
  return { statuses, update };
}

/** Ödənişli material təsdiqsiz müəllimindirsə: niyə təsdiqlənmir və sənəd istəmək düyməsi. */
export function SellerCheck({
  authorId,
  status,
  onRequested,
}: {
  authorId: string;
  status?: SellerStatus;
  onRequested: (status: SellerStatus) => void;
}) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  async function request() {
    setBusy(true);
    try {
      onRequested(await notificationsApi.requestVerification(authorId));
      toast('Sorğu müəllimə göndərildi.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Sorğu göndərilmədi.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl bg-paid-bg p-4 text-sm text-paid-text">
      {status?.verification === 'Pending' ? (
        <>
          <p className="font-semibold">Müəllim sənədini göndərib, baxmağınızı gözləyir.</p>
          <Link to="/admin/muellim-tesdiqi" className="mt-2 inline-block font-semibold text-brand-blue underline">
            Sənədə bax →
          </Link>
        </>
      ) : (
        <>
          <p className="font-semibold">Müəllim hələ təsdiqdən keçməyib.</p>
          <p className="mt-1">Ödənişli material yalnız diplom yoxlanandan sonra təsdiqlənir.</p>
          {status?.requestedAt && (
            <p className="mt-1">
              Sorğu göndərilib: {formatDateTime(status.requestedAt)} ·{' '}
              {status.seenAt ? `müəllim görüb (${formatDateTime(status.seenAt)})` : 'müəllim hələ görməyib'}
            </p>
          )}
          <Button size="sm" variant="secondary" className="mt-3" disabled={busy} onClick={request}>
            {status?.requestedAt ? 'Yenidən xatırlat' : 'Sənəd istə'}
          </Button>
        </>
      )}
    </div>
  );
}
