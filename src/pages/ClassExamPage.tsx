import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { classExamsApi } from '../api';
import { ApiError } from '../api/client';
import { dimScoreLabel, dimTitle, formatDim } from '../lib/dim';
import { apiErrorMessage } from '../hooks/useApiError';
import { formatCountdown, useExamCountdown } from '../hooks/useExamCountdown';
import { AnswerPhotos } from '../components/exams/AnswerPhotos';
import { ExamPassage } from '../components/exams/ExamPassage';
import { ExamQuestionCard } from '../components/exams/ExamQuestionCard';
import { ExamReview } from '../components/exams/ExamReview';
import { Button } from '../components/ui/Button';
import { ErrorNote } from '../components/ui/ErrorNote';
import { Input } from '../components/ui/Input';
import { Spinner } from '../components/ui/Spinner';
import type { ClassAttempt, ClassExam, ExamAnswers } from '../types';

const SAVE_DELAY_MS = 2_000;
const RETRY_MS = 5_000;

/* Cəhdin açarı bu cihazda qalır: səhifə yenilənsə, şagird eyni yerdən davam edir. */
const tokenKey = (code: string) => `mimedu.class.${code}`;
function readToken(code: string) {
  try {
    return localStorage.getItem(tokenKey(code));
  } catch {
    return null;
  }
}
function writeToken(code: string, token: string | null) {
  try {
    if (token) localStorage.setItem(tokenKey(code), token);
    else localStorage.removeItem(tokenKey(code));
  } catch {
    // Gizli rejim: sınaq işləyir, sadəcə yenilənəndə bərpa olunmur.
  }
}

/** Sinif kodu ilə sınaq — şagird üçün, hesabsız. `/sinif` kod soruşur, `/sinif/KOD` sınağı açır. */
export default function ClassExamPage() {
  const { code } = useParams();
  return code ? <ClassExamRoom key={code.toUpperCase()} code={code.toUpperCase()} /> : <CodeEntry />;
}

function CodeEntry() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');

  function open(event: FormEvent) {
    event.preventDefault();
    const clean = code.replace(/[^a-z0-9]/gi, '').toUpperCase();
    if (clean) navigate(`/sinif/${clean}`);
  }

  return (
    <div className="page flex justify-center">
      <form onSubmit={open} className="card w-full max-w-md space-y-4">
        <h1 className="font-heading text-[22px] font-bold text-brand-navy">Sinif kodu</h1>
        <p className="text-sm text-brand-muted">Müəllimin verdiyi 6 simvollu kodu yaz.</p>
        <Input
          name="classCode"
          aria-label="Sinif kodu"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={10}
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          className="text-center font-heading !text-2xl font-bold tracking-[.2em]"
        />
        <Button type="submit" fullWidth disabled={!code.trim()}>
          Sınağı aç
        </Button>
      </form>
    </div>
  );
}

function ClassExamRoom({ code }: { code: string }) {
  const navigate = useNavigate();
  const [exam, setExam] = useState<ClassExam | null>(null);
  const [attempt, setAttempt] = useState<ClassAttempt | null>(null);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const token = readToken(code);
      if (token) {
        try {
          setAttempt(await classExamsApi.attempt(token));
        } catch (err) {
          // Müəllim cəhdi silib — şagird yenidən başlaya bilər. Şəbəkə xətasında açar qalır.
          if (!(err instanceof ApiError) || err.status !== 404) throw err;
          writeToken(code, null);
        }
      }
      setExam(await classExamsApi.get(code));
    } catch (err) {
      setLoadError(apiErrorMessage(err, 'Sınaq açılmadı. İnterneti yoxla.'));
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    void load();
  }, [load]);

  async function start(event: FormEvent) {
    event.preventDefault();
    if (name.trim().length < 2) return setError('Adını və soyadını yaz.');
    setStarting(true);
    setError(null);
    try {
      const started = await classExamsApi.start(code, name.trim());
      writeToken(code, started.token);
      setAttempt(started);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(apiErrorMessage(err, 'Sınaq başlamadı.'));
    } finally {
      setStarting(false);
    }
  }

  if (loading) return <Spinner />;

  if (attempt?.run) return <Run attempt={attempt} onFinish={setAttempt} />;

  if (attempt?.finish) {
    const { finish } = attempt;
    return (
      <div className="page mx-auto max-w-3xl">
        <div className="card text-center">
          <p className="text-sm text-brand-muted">
            {attempt.studentName} · {attempt.className}
          </p>
          {finish.pendingCount ? (
            <>
              <p className="mt-3 font-heading text-2xl font-bold text-brand-navy">Cavabların göndərildi</p>
              <p className="mt-2 text-base text-brand-slate">
                {finish.pendingCount} yazılı cavabını müəllim yoxlayacaq. Yekun balın ondan sonra bu səhifədə görünəcək.
              </p>
              <div className="mt-4">
                <Button variant="secondary" onClick={load}>
                  Balımı yoxla
                </Button>
              </div>
            </>
          ) : (
            <>
              {finish.dimMax ? (
                <p className="mt-3 font-heading text-6xl font-bold text-brand-navy">
                  {formatDim(finish.dimScore ?? 0)}
                  <span className="block text-lg text-brand-muted">{dimScoreLabel(finish.isGraduation)}, ən çox {finish.dimMax}</span>
                </p>
              ) : (
                <p className="mt-3 font-heading text-6xl font-bold text-brand-navy">{finish.scorePercent}%</p>
              )}
              <p className="mt-2 text-base text-brand-slate">
                {finish.questionCount} sualdan {finish.correctCount} düz cavab
                {finish.dimMax && `, ${finish.wrongCount ?? 0} səhv qapalı`}
              </p>
              <p className="mt-4 text-sm text-brand-muted">Nəticən müəlliminə göndərildi.</p>
            </>
          )}
          <div className="mt-5">
            <Button
              variant="secondary"
              onClick={() => {
                writeToken(code, null);
                setAttempt(null);
                setName('');
                window.scrollTo({ top: 0 });
              }}
            >
              Bu cihazda başqa şagird işləsin
            </Button>
          </div>
        </div>
        {finish.review && (
          <div className="mt-8">
            <h2 className="mb-4 font-heading text-xl font-bold text-brand-navy">Cavabların</h2>
            <ExamReview
              sections={finish.review.sections}
              pickLabel="Sənin cavabın"
              loadPhoto={(photoId) => classExamsApi.photo(attempt.token, photoId)}
            />
          </div>
        )}
      </div>
    );
  }

  if (loadError || !exam) {
    return (
      <div className="page mx-auto max-w-md space-y-4">
        <ErrorNote message={loadError ?? 'Sınaq tapılmadı.'} />
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => navigate('/sinif')}>Kodu yenidən yaz</Button>
          <Button variant="secondary" onClick={load}>
            Yenidən cəhd et
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="page flex justify-center">
      <form onSubmit={start} className="card w-full max-w-md space-y-4">
        <div>
          <p className="text-sm text-brand-muted">
            {exam.className} · {exam.teacherName}
          </p>
          <h1 className="mt-1 font-heading text-[22px] font-bold text-brand-navy">{exam.examName}</h1>
          <p className="mt-2 text-sm text-brand-slate">
            {exam.questionCount} sual · {exam.durationMinutes} dəqiqə
          </p>
          {exam.dimMax && (
            <p className="mt-3 rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-slate">
              {dimTitle(exam.isGraduation)}, ən çox {exam.dimMax} bal.{' '}
              {exam.isGraduation ? (
                'Səhv cavab düzü aparmır, ona görə heç bir sualı boş qoyma.'
              ) : (
                <>
                  <strong>4 səhv qapalı cavab 1 düzü aparır</strong>, boş buraxılan sual bal aparmır.
                </>
              )}
            </p>
          )}
        </div>
        {exam.isOpen ? (
          <>
            <Input
              name="studentName"
              label="Adın və soyadın"
              autoComplete="off"
              maxLength={60}
              value={name}
              onChange={(event) => setName(event.target.value)}
              hint="Adını və nəticəni yalnız müəllimin görəcək."
            />
            <ErrorNote message={error} />
            <Button type="submit" fullWidth disabled={starting}>
              {starting ? 'Açılır…' : 'Başla'}
            </Button>
            <p className="text-center text-[13px] text-brand-faint">Başlayandan sonra vaxt dayanmır.</p>
          </>
        ) : (
          <p className="rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-slate">
            Müəllim bu sınağı bağlayıb.
          </p>
        )}
      </form>
    </div>
  );
}

function Run({ attempt, onFinish }: { attempt: ClassAttempt; onFinish: (attempt: ClassAttempt) => void }) {
  const run = attempt.run!;
  const [answers, setAnswers] = useState<ExamAnswers>({ ...attempt.savedAnswers, ...attempt.savedTexts });
  const [photos, setPhotos] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(
      run.sections.flatMap((section) => section.questions.map((question) => [question.id, question.photos ?? []])),
    ),
  );
  const [uploading, setUploading] = useState(0);
  const [offline, setOffline] = useState(false);
  const [sending, setSending] = useState(false);
  const latest = useRef(answers);
  latest.current = answers;
  const pending = useRef(false);
  const finished = useRef(false);
  const retry = useRef<number | undefined>(undefined);

  const flush = useCallback(() => {
    if (!pending.current || finished.current) return;
    pending.current = false;
    classExamsApi.save(attempt.token, latest.current).then(
      () => setOffline(false),
      () => {
        pending.current = true;
        setOffline(true);
      },
    );
  }, [attempt.token]);

  // Cavablar gedişdə serverə yazılır: telefon sönsə də müəllimdə qalır.
  useEffect(() => {
    if (!pending.current) return;
    const timer = window.setTimeout(flush, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [answers, flush]);

  useEffect(() => {
    const timer = window.setInterval(flush, RETRY_MS);
    const onHide = () => document.hidden && flush();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(retry.current);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [flush]);

  const submit = useCallback(async () => {
    if (finished.current) return;
    finished.current = true;
    setSending(true);
    try {
      const done = await classExamsApi.submit(attempt.token, latest.current);
      onFinish(done);
      window.scrollTo({ top: 0 });
    } catch {
      // İnternet yoxdur: özü təkrar göndərir. Vaxtdan sonra gəlsə, saxlanmış cavablar sayılır.
      finished.current = false;
      setOffline(true);
      retry.current = window.setTimeout(submit, RETRY_MS);
    }
  }, [attempt.token, onFinish]);

  const remaining = useExamCountdown(run.remainingSeconds, submit);
  const answered = run.sections
    .flatMap((section) => section.questions)
    .filter(({ id }) => (answers[id] !== undefined && answers[id] !== '') || photos[id]?.length).length;
  const urgent = remaining <= 60;
  let number = 0;

  function setAnswer(questionId: string, value: number | string) {
    pending.current = true;
    setAnswers((current) => ({ ...current, [questionId]: value }));
  }

  function finish() {
    const left = run.questionCount - answered;
    if (left > 0 && !window.confirm(`${left} suala cavab verməmisən. Yenə də bitirək?`)) return;
    void submit();
  }

  return (
    <div className="page mx-auto max-w-3xl">
      <h1 className="font-heading text-[22px] font-bold text-brand-navy">{run.examName}</h1>
      <p className="mt-1 text-sm text-brand-muted">{attempt.studentName}</p>

      <div
        className={`sticky top-16 z-10 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-3 lg:top-20 ${
          urgent ? 'border-danger-text bg-danger-bg' : 'border-brand-border bg-brand-surface'
        }`}
      >
        <span className="text-sm text-brand-slate">
          {answered} / {run.questionCount} cavab
        </span>
        <span
          role="timer"
          aria-live={urgent ? 'assertive' : 'off'}
          className={`font-heading text-2xl font-bold tabular-nums ${urgent ? 'text-danger-text' : 'text-brand-navy'}`}
        >
          {formatCountdown(remaining)}
        </span>
        {run.dimMax && !run.isGraduation && (
          <p className="basis-full text-[13px] text-brand-muted">
            4 səhv 1 düzü aparır. Seçimi geri götürmək üçün ona yenidən toxun.
          </p>
        )}
        {offline && (
          <p className="basis-full text-[13px] font-medium text-danger-text">
            İnternet yoxdur. Səhifəni bağlama — cavabların özü göndəriləcək.
          </p>
        )}
      </div>

      <div className="mt-5 space-y-8">
        {run.sections.map((section) => (
          <section key={section.id}>
            {run.sections.length > 1 && (
              <h2 className="mb-3 font-heading text-lg font-bold text-brand-navy">{section.subject}</h2>
            )}
            <div className="space-y-4">
              {section.questions.map((question, position) => (
                <Fragment key={question.id}>
                <ExamPassage questions={section.questions} index={position} number={number + 1} scope={section.id} />
                <ExamQuestionCard
                  index={number++}
                  questionText={question.questionText}
                  imageUrl={question.imageUrl}
                  options={question.options}
                  selectedIndex={typeof answers[question.id] === 'number' ? Number(answers[question.id]) : null}
                  hasPhotos={Boolean(photos[question.id]?.length)}
                  photos={
                    question.kind === 'Written' ? (
                      <AnswerPhotos
                        ids={photos[question.id] ?? []}
                        load={(photoId) => classExamsApi.photo(attempt.token, photoId)}
                        edit={{
                          add: (image) => classExamsApi.addPhoto(attempt.token, question.id, image),
                          remove: (photoId) => classExamsApi.removePhoto(attempt.token, photoId),
                          onChange: (ids) => setPhotos((current) => ({ ...current, [question.id]: ids })),
                          onBusy: (busy) => setUploading((count) => count + (busy ? 1 : -1)),
                          disabled: sending,
                        }}
                      />
                    ) : undefined
                  }
                  disabled={sending}
                  onSelect={(index) => setAnswer(question.id, answers[question.id] === index ? '' : index)}
                  open={{
                    kind: question.kind,
                    hint: question.answerHint,
                    orderMatters: question.orderMatters,
                    matchKeys: question.matchKeys,
                    maxPoints: question.maxPoints,
                    dim: Boolean(run.dimMax),
                    text: typeof answers[question.id] === 'string' ? String(answers[question.id]) : '',
                    onChange: (text) => setAnswer(question.id, text),
                  }}
                />
                </Fragment>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-8">
        <Button fullWidth disabled={sending || uploading > 0} onClick={finish}>
          {uploading > 0 ? 'Şəkil yüklənir…' : sending ? 'Göndərilir…' : 'Bitir'}
        </Button>
      </div>
    </div>
  );
}
