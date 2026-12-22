import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { examsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useAuth } from '../../../hooks/useAuth';
import { loadDraft } from './exams/draft';
import { ExamStatusBadge } from './exams/ExamStatusBadge';
import { PriceBadge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorNote } from '../../ui/ErrorNote';
import { Spinner } from '../../ui/Spinner';
import { BecomeAuthorPrompt } from './BecomeAuthorPrompt';
import type { Exam } from '../../../types';

/** Müəllimin sınaqları. Tərtib `ExamEditorTab`, sinif və nəticələr `ExamManageTab`-dadır. */
export default function ExamBuilderTab() {
  const { user, canPublishResources } = useAuth();
  const [exams, setExams] = useState<Exam[]>([]);
  const [assigned, setAssigned] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!canPublishResources) return;
    examsApi
      .mine()
      .then((data) => !cancelled && setExams(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Sınaqlar yüklənmədi.')))
      .finally(() => !cancelled && setLoading(false));
    examsApi
      .assigned()
      .then((data) => !cancelled && setAssigned(data))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [canPublishResources]);

  if (!canPublishResources) return <BecomeAuthorPrompt />;
  if (loading) return <Spinner />;
  if (error) return <ErrorNote message={error} />;

  const hasDraft = Boolean(user && loadDraft(user.id, 'yeni'));

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading text-xl font-bold text-brand-navy">Sınaqlarım</h2>
        <Link to="/panel/sinaqlarim/yeni">
          <Button>{hasDraft ? 'Qaralamaya davam et' : 'Yeni sınaq'}</Button>
        </Link>
      </div>
      <p className="mt-1.5 text-sm text-brand-muted">
        Sınaq qurun, sinfə kod verin, kimin neçə bal yığdığını görün.
      </p>

      <div className="mt-5">
        {exams.length === 0 ? (
          <EmptyState
            title="Hələ sınaq yaratmamısınız"
            text="«Yeni sınaq» düyməsindən başlayın. Yalnız öz sinfiniz üçün olan sınaq moderasiya gözləmir."
          />
        ) : (
          <ExamList exams={exams} />
        )}
      </div>

      <h2 className="mt-10 font-heading text-xl font-bold text-brand-navy">Sinfimə verdiyim hazır sınaqlar</h2>
      <p className="mt-1.5 text-sm text-brand-muted">
        Başqa müəllimin pulsuz sınağını da sinfinizə verə bilərsiniz.{' '}
        <Link to="/sinaqlar?qiymet=pulsuz" className="font-semibold text-brand-blue">
          Hazır sınaqlara bax
        </Link>
      </p>
      {assigned.length > 0 && (
        <div className="mt-5">
          <ExamList exams={assigned} shared />
        </div>
      )}
    </section>
  );
}

function ExamList({ exams, shared = false }: { exams: Exam[]; shared?: boolean }) {
  return (
    <ul className="card !p-0">
      {exams.map((exam) => (
        <li key={exam.id} className="border-b border-brand-borderLight last:border-b-0">
          <Link
            to={`/panel/sinaqlarim/${exam.id}`}
            className="flex flex-wrap items-center gap-3 px-5 py-4 hover:bg-brand-hoverBg"
          >
            <span className="min-w-0 flex-1 basis-48">
              <span className="block font-heading text-[15px] font-semibold text-brand-navy">{exam.name}</span>
              <span className="mt-0.5 block text-sm text-brand-muted">
                {shared && `${exam.authorName} · `}
                {exam.questionCount} sual · {exam.durationMinutes} dəq · {exam.attemptCount}{' '}
                {shared ? 'şagirdim işləyib' : 'nəfər işləyib'}
              </span>
            </span>
            {!shared && exam.isPaid && <PriceBadge isPaid price={exam.price} />}
            {!shared && <ExamStatusBadge exam={exam} />}
          </Link>
        </li>
      ))}
    </ul>
  );
}
