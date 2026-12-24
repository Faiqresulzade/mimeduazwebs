import { useEffect, useState } from 'react';
import { examsApi } from '../../../../api';
import { apiErrorMessage } from '../../../../hooks/useApiError';
import type { ExamSalePermission } from '../../../../types';
import { Button } from '../../../ui/Button';
import { ErrorNote } from '../../../ui/ErrorNote';

/** Diplomu təsdiqlənmiş müəllim sınaq satmaq üçün administratordan ayrıca icazə alır. */
export function ExamSaleGate({ onAllowed }: { onAllowed: (allowed: boolean) => void }) {
  const [permission, setPermission] = useState<ExamSalePermission | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    examsApi
      .salePermission()
      .then((data) => {
        if (cancelled) return;
        setPermission(data);
        onAllowed(data.allowed);
      })
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Satış icazəsi yoxlanmadı.')));
    return () => {
      cancelled = true;
    };
  }, [onAllowed]);

  async function request() {
    setBusy(true);
    setError(null);
    try {
      setPermission(await examsApi.requestSalePermission());
    } catch (err) {
      setError(apiErrorMessage(err, 'Sorğu göndərilmədi.'));
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorNote message={error} />;
  if (!permission) return null;
  if (permission.allowed)
    return (
      <p className="mt-3 text-[13px] text-brand-slate">
        Yalnız öz tərtib etdiyiniz sınağı satın. DİM toplusundan, kitabdan və ya başqa müəllimdən götürülmüş suallar satıla
        bilməz.
      </p>
    );

  return (
    <div className="mt-3 rounded-xl bg-paid-bg p-4 text-sm leading-relaxed text-paid-text">
      {permission.requestedAt ? (
        <p>
          Sorğunuz göndərilib. İcazə veriləndə bildiriş gələcək. Gözləmədən sınağı indi <strong>pulsuz</strong> paylaşa
          bilərsiniz.
        </p>
      ) : (
        <>
          <p>Sınaq satmaq üçün administratorun icazəsi lazımdır. Satışa yalnız öz tərtib etdiyiniz sınaqlar çıxır.</p>
          <Button size="sm" variant="secondary" className="mt-3" disabled={busy} onClick={request}>
            {busy ? 'Göndərilir…' : 'İcazə istə'}
          </Button>
        </>
      )}
    </div>
  );
}
