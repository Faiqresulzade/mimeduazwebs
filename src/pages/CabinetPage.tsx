import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { cabinetsApi, examsApi } from '../api';
import { apiErrorMessage } from '../hooks/useApiError';
import { useToast } from '../hooks/useToast';
import { StatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorNote } from '../components/ui/ErrorNote';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Spinner } from '../components/ui/Spinner';
import { VideoEmbed } from '../components/ui/VideoEmbed';
import { formatDateTime } from '../lib/format';
import type { Cabinet, CabinetExam, CabinetLesson, CabinetSummary } from '../types/cabinet';

/** Bu faizdən aşağı nəticə «təkrar bax» siyahısına düşür. */
const WEAK_PERCENT = 60;

export default function CabinetPage() {
  const { id } = useParams();
  return id ? <CabinetView key={id} id={id} /> : <CabinetList />;
}

function CabinetList() {
  const [items, setItems] = useState<CabinetSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    cabinetsApi
      .list()
      .then((data) => !cancelled && setItems(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Kabinet açılmadı.')));
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <div className="page"><ErrorNote message={error} /></div>;
  if (!items) return <Spinner />;
  if (items.length === 1) return <Navigate to={`/kabinet/${items[0].id}`} replace />;

  return (
    <div className="page max-w-3xl">
      <h1 className="font-heading text-2xl font-bold text-brand-navy sm:text-3xl">Kabinetim</h1>
      <div className="mt-5 space-y-3">
        {items.length === 0 && (
          <EmptyState title="Hələ kabinetiniz yoxdur" text="Hazırlıq qrupuna əlavə olunanda dərsləriniz və sınaqlarınız burada görünəcək." />
        )}
        {items.map((item) => (
          <Link key={item.id} to={`/kabinet/${item.id}`} className="card card-hover block">
            <span className="font-heading text-lg font-semibold text-brand-navy">{item.name}</span>
            <span className="mt-1 block text-sm text-brand-muted">{item.lessonCount} dərs</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function CabinetView({ id }: { id: string }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [data, setData] = useState<Cabinet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      cabinetsApi
        .get(id)
        .then((result) => !cancelled && setData(result))
        .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Kabinet açılmadı.')));
    void load();
    // Səhifə açıq qalıbsa, dərsin linki və sınaq vaxtı çatanda özü görünsün.
    const timer = window.setInterval(load, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [id]);

  async function start(exam: CabinetExam) {
    setStarting(true);
    try {
      const run = await examsApi.start(exam.examId);
      navigate(`/sinaqlar/${exam.examId}/cehd/${run.attemptId}`);
    } catch (err) {
      toast(apiErrorMessage(err, 'Sınaq açılmadı.'));
      setStarting(false);
    }
  }

  if (!data) return error ? <div className="page"><ErrorNote message={error} /></div> : <Spinner />;

  const next = data.lessons.find((lesson) => !lesson.isPast && lesson.startsAt) ?? null;
  const past = data.lessons.filter((lesson) => lesson.isPast).reverse();
  const upcoming = data.lessons.filter((lesson) => !lesson.isPast && lesson !== next);
  const scored = data.lessons.filter((lesson) => lesson.exam?.scorePercent != null);
  const weak = scored.filter((lesson) => lesson.exam!.pendingCount === 0 && lesson.exam!.scorePercent! < WEAK_PERCENT);
  const average = scored.length
    ? Math.round(scored.reduce((sum, lesson) => sum + lesson.exam!.scorePercent!, 0) / scored.length)
    : null;

  return (
    <div className="page max-w-3xl">
      <h1 className="font-heading text-2xl font-bold text-brand-navy sm:text-3xl">{data.name}</h1>
      {!data.isOpen && (
        <p className="mt-3 rounded-xl bg-paid-bg px-4 py-3 text-sm font-medium text-paid-text">
          Bu kabineti hələ yalnız siz görürsünüz.
        </p>
      )}

      {next ? (
        <section className="mt-5 overflow-hidden rounded-2xl bg-brand-tile p-5 text-white shadow-card sm:p-6">
          <p className="text-sm font-semibold text-brand-yellow">{next.isLive ? 'İndi dərs vaxtıdır' : 'Növbəti dərs'}</p>
          <h2 className="mt-1 font-heading text-xl font-bold !text-white sm:text-2xl">{next.title}</h2>
          <p className="mt-1 text-sm">
            {next.subject} · {formatDateTime(next.startsAt)} · {next.durationMinutes} dəqiqə
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {next.isLive && data.meetUrl && (
              <a href={data.meetUrl} target="_blank" rel="noopener noreferrer">
                <Button>Dərsə qoşul</Button>
              </a>
            )}
            <ExamAction exam={next.exam} starting={starting} onStart={start} secondary={next.isLive && Boolean(data.meetUrl)} />
          </div>
          {!next.isLive && <p className="mt-3 text-sm">«Dərsə qoşul» düyməsi dərsə 1 saat qalmış burada açılacaq.</p>}
        </section>
      ) : (
        <p className="card mt-5 text-sm text-brand-muted">Növbəti dərsin vaxtı hələ yazılmayıb.</p>
      )}

      {average !== null && (
        <section className="card mt-6">
          <h2 className="font-heading text-lg font-bold text-brand-navy">Nəticələrim</h2>
          <p className="mt-1 text-sm text-brand-muted">
            {scored.length} sınaq, orta nəticə {average}%. Bu nəticələri yalnız siz və müəlliminiz görür.
          </p>
          <ul className="mt-4 space-y-4">
            {scored.map((lesson) => (
              <li key={lesson.id}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 text-brand-ink">{lesson.title}</span>
                  <strong className="text-brand-navy">{lesson.exam!.scorePercent}%</strong>
                </div>
                <ProgressBar value={lesson.exam!.scorePercent!} />
              </li>
            ))}
          </ul>
          {weak.length > 0 && (
            <div className="mt-5 rounded-xl bg-paid-bg px-4 py-3 text-sm text-paid-text">
              <p className="font-semibold">Bu bölmələrə yenidən baxın:</p>
              <ul className="mt-1 space-y-1">
                {weak.map((lesson) => (
                  <li key={lesson.id}>
                    <a href={`#ders-${lesson.id}`} className="underline">
                      {lesson.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <LessonSection title="Keçilmiş dərslər" lessons={past} starting={starting} onStart={start} />
      <LessonSection title="Qarşıdakı dərslər" lessons={upcoming} starting={starting} onStart={start} />
    </div>
  );
}

function LessonSection({
  title,
  lessons,
  starting,
  onStart,
}: {
  title: string;
  lessons: CabinetLesson[];
  starting: boolean;
  onStart: (exam: CabinetExam) => void;
}) {
  if (lessons.length === 0) return null;
  return (
    <section className="mt-8">
      <h2 className="font-heading text-lg font-bold text-brand-navy">{title}</h2>
      <ul className="mt-3 space-y-3">
        {lessons.map((lesson) => (
          <li key={lesson.id} id={`ders-${lesson.id}`} className="card scroll-mt-24">
            <p className="text-sm text-brand-muted">
              {lesson.subject}
              {lesson.startsAt && ` · ${formatDateTime(lesson.startsAt)}`}
            </p>
            <h3 className="mt-1 font-heading text-base font-semibold text-brand-navy">{lesson.title}</h3>
            {lesson.videoUrl && <VideoEmbed url={lesson.videoUrl} title={lesson.title} />}
            {lesson.exam && (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <ExamAction exam={lesson.exam} starting={starting} onStart={onStart} secondary />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ExamAction({
  exam,
  starting,
  onStart,
  secondary,
}: {
  exam: CabinetExam | null;
  starting: boolean;
  onStart: (exam: CabinetExam) => void;
  secondary?: boolean;
}) {
  if (!exam) return null;

  if (exam.status === 'Submitted') {
    return (
      <>
        <StatusBadge tone={exam.pendingCount > 0 ? 'info' : 'free'}>
          {exam.pendingCount > 0 ? `${exam.scorePercent}%, yazılı cavab yoxlanılır` : `Sınaq: ${exam.scorePercent}%`}
        </StatusBadge>
        <Link to={`/sinaq-neticesi/${exam.attemptId}`}>
          <Button size="sm" variant="secondary">
            Cavablara bax
          </Button>
        </Link>
      </>
    );
  }

  if (exam.status === 'Expired') return <StatusBadge tone="neutral">Sınağın vaxtı bitib</StatusBadge>;

  if (!exam.isOpen) {
    return (
      <span className="text-sm">
        {exam.opensAt ? `Bölmə sınağı ${formatDateTime(exam.opensAt)} açılacaq.` : 'Bölmə sınağı dərsdən bir gün əvvəl açılacaq.'}
      </span>
    );
  }

  return (
    <Button size={secondary ? 'sm' : 'md'} variant={secondary ? 'secondary' : 'primary'} disabled={starting} onClick={() => onStart(exam)}>
      {exam.status === 'InProgress'
        ? 'Sınağa davam et'
        : `Sınağa başla (${exam.questionCount} sual, ${exam.durationMinutes} dəq)`}
    </Button>
  );
}
