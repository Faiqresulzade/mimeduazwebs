import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { formatDateTime } from '../../../lib/format';
import type { ExamReport } from '../../../types';
import { Button } from '../../ui/Button';
import { ErrorNote } from '../../ui/ErrorNote';

/** Kataloqdakı sınaqlardan baxılmamış şikayətlər. Şikayət yoxdursa heç nə göstərmir. */
export function ExamReports() {
  const { toast } = useToast();
  const [reports, setReports] = useState<ExamReport[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .examReports()
      .then((data) => !cancelled && setReports(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Şikayətlər yüklənmədi.')));
    return () => {
      cancelled = true;
    };
  }, []);

  async function resolve(report: ExamReport, hide: boolean) {
    const question = hide
      ? `«${report.examName}» saytdan götürülsün? Müəllifə və şikayət edənə bildiriş gedəcək.`
      : 'Sınaq saytda qalsın, şikayət bağlansın? Şikayət edənə bildiriş gedəcək.';
    if (!window.confirm(question)) return;
    setBusy(true);
    try {
      await adminApi.resolveExamReport(report.id, hide);
      setReports((current) =>
        current.filter((item) => (hide ? item.examId !== report.examId : item.id !== report.id)),
      );
      toast(hide ? 'Sınaq saytdan götürüldü.' : 'Şikayət bağlandı.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Əməliyyat alınmadı.'));
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorNote message={error} />;
  if (reports.length === 0) return null;

  return (
    <div className="mb-10">
      <h2 className="font-heading text-xl font-bold text-brand-navy">Şikayətlər ({reports.length})</h2>
      <ul className="mt-4 space-y-3">
        {reports.map((report) => (
          <li key={report.id} className="card text-sm">
            <p className="font-heading text-[15px] font-semibold text-brand-navy">
              <Link to={`/sinaqlar/${report.examId}`} className="hover:text-brand-blue">
                {report.examName}
              </Link>
            </p>
            <p className="mt-1 text-brand-muted">Müəllif: {report.authorName}</p>
            <p className="mt-3 whitespace-pre-line break-words text-brand-ink">{report.text}</p>
            <p className="mt-2 text-xs text-brand-faint">
              Şikayət edən: {report.reporterName} ({report.reporterEmail}) · {formatDateTime(report.createdAt)}
            </p>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-brand-borderLight pt-4">
              <Button size="sm" variant="danger" disabled={busy} onClick={() => resolve(report, true)}>
                Sınağı gizlət
              </Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => resolve(report, false)}>
                Sınaq qalsın
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
