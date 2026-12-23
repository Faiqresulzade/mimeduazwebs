import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { examsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useAuth } from '../../../hooks/useAuth';
import { draftSlot, EXAM_MODES, modeOf, type ExamMode } from './exams/draft';
import { ExamStatusBadge } from './exams/ExamStatusBadge';
import { PriceBadge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Chip } from '../../ui/Chip';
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
  const [filter, setFilter] = useState<ExamMode | null>(null);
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

  const used = EXAM_MODES.filter((item) => exams.some((exam) => modeOf(exam) === item.mode));
  const shown = filter ? exams.filter((exam) => modeOf(exam) === filter) : exams;

  return (
    <section>
      <h2 className="font-heading text-xl font-bold text-brand-navy">Yeni sınaq qurun</h2>
      <p className="mt-1.5 text-sm text-brand-muted">
        Növünü seçin, sualları əlavə edin, sinfə kod verin. Balı sayt özü hesablayır.
      </p>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {EXAM_MODES.map((item) => {
          const draft = user ? draftSlot(user.id, item.mode) : { id: 'yeni', exists: false };
          return (
            <div key={item.mode} className="card flex flex-col gap-3 !p-5">
              <div className="flex-1">
                <h3 className="font-heading text-base font-bold text-brand-navy">{item.title}</h3>
                <p className="mt-1.5 text-sm text-brand-muted">{item.hint}</p>
              </div>
              <Link to={`/panel/sinaqlarim/yeni?nov=${item.mode}&qaralama=${draft.id}`}>
                <Button fullWidth variant={draft.exists ? 'secondary' : 'primary'}>
                  {draft.exists ? 'Qaralamaya davam et' : 'Sınaq qur'}
                </Button>
              </Link>
            </div>
          );
        })}
      </div>

      <h2 className="mt-10 font-heading text-xl font-bold text-brand-navy">Sınaqlarım</h2>
      {used.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip active={filter === null} onClick={() => setFilter(null)}>
            Hamısı
          </Chip>
          {used.map((item) => (
            <Chip key={item.mode} active={filter === item.mode} onClick={() => setFilter(item.mode)}>
              {item.title}
            </Chip>
          ))}
        </div>
      )}

      <div className="mt-5">
        {exams.length === 0 ? (
          <EmptyState
            title="Hələ sınaq yaratmamısınız"
            text="Yuxarıda növünü seçib «Sınaq qur» basın. Yalnız öz sinfiniz üçün olan sınaq moderasiya gözləmir."
          />
        ) : (
          <ExamList exams={shown} />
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
                {exam.dimMax ? `${EXAM_MODES.find((item) => item.mode === modeOf(exam))?.short}, ${exam.dimMax} bal · ` : ''}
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
