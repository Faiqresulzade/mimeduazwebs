import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { formatDate } from '../../../lib/format';
import type { ExamDetail, ExamOrigin as Origin } from '../../../types';
import { Button } from '../../ui/Button';

/** Moderator üçün: oxşar sınaqlar, əvvəlki şikayətlər və pullu sınaqda müəllimin satış icazəsi. */
export function ExamOrigin({ exam, onSalesAllowed }: { exam: ExamDetail; onSalesAllowed: (authorId: string) => void }) {
  const { toast } = useToast();
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const authorId = exam.authorId;
  const isPaid = exam.isPaid;

  useEffect(() => {
    let cancelled = false;
    adminApi
      .examOrigin(exam.id)
      .then((data) => {
        if (cancelled) return;
        setOrigin(data);
        if (data.sales.allowed) onSalesAllowed(authorId);
      })
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Oxşarlıq yoxlanmadı.')));
    return () => {
      cancelled = true;
    };
  }, [exam.id, authorId, onSalesAllowed]);

  async function allow() {
    if (!window.confirm(`${exam.authorName} adi sınaqlarını satmaq icazəsi alsın?`)) return;
    setBusy(true);
    try {
      const sales = await adminApi.setExamSales(authorId, true);
      setOrigin((current) => current && { ...current, sales });
      onSalesAllowed(authorId);
      toast('Satış icazəsi verildi.');
    } catch (err) {
      toast(apiErrorMessage(err, 'İcazə verilmədi.'));
    } finally {
      setBusy(false);
    }
  }

  if (error) return <p className="mt-3 text-sm text-danger-text">{error}</p>;
  if (!origin) return <p className="mt-3 text-sm text-brand-muted">Oxşar suallar axtarılır…</p>;

  return (
    <div className="mt-3 space-y-3 text-sm">
      {origin.reportCount > 0 && (
        <p className="font-semibold text-danger-text">Bu sınaqdan əvvəl {origin.reportCount} dəfə şikayət olunub.</p>
      )}
      {origin.similar.length === 0 ? (
        <p className="text-brand-muted">
          Saytdakı başqa müəllimlərin sınaqlarında oxşar sual tapılmadı. Kitabdan və ya DİM toplusundan köçürməni sayt görə
          bilmir.
        </p>
      ) : (
        <div className="rounded-xl bg-paid-bg p-4 text-paid-text">
          <p className="font-semibold">Oxşar suallar başqa müəllimin sınağında var</p>
          <ul className="mt-2 space-y-2">
            {origin.similar.map((item) => (
              <li key={item.examId}>
                <strong>
                  {origin.questionCount} sualdan {item.questions.length} sual
                </strong>{' '}
                bu sınaqda da var: «
                <Link to={`/sinaqlar/${item.examId}`} className="font-semibold underline">
                  {item.name}
                </Link>
                » ({item.authorName}, {formatDate(item.createdAt)}
                {item.isPrivate && ', öz sinfi üçün'}). Suallar: {item.questions.join(', ')}
              </li>
            ))}
          </ul>
        </div>
      )}
      {isPaid && !origin.sales.allowed && (
        <div className="rounded-xl bg-paid-bg p-4 text-paid-text">
          <p className="font-semibold">Bu müəllimin sınaq satışı icazəsi yoxdur.</p>
          <p className="mt-1">İcazə verməsəniz, pullu sınağı təsdiqləmək olmur.</p>
          <Button size="sm" variant="secondary" className="mt-3" disabled={busy} onClick={allow}>
            Satış icazəsi ver
          </Button>
        </div>
      )}
    </div>
  );
}
