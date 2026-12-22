import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { examsApi } from '../../../api';
import { fileUrl } from '../../../api/client';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { buildExamXlsx, minutes, questionPercent, statusText } from '../../../lib/examExport';
import { formatDate } from '../../../lib/format';
import { safeFileName } from '../../../lib/ksqExport';
import type { Exam, ExamResultRow, ExamResults } from '../../../types';
import { Button } from '../../ui/Button';
import { Chip } from '../../ui/Chip';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorNote } from '../../ui/ErrorNote';
import { MathText } from '../../ui/MathText';
import { ProgressBar } from '../../ui/ProgressBar';
import { Spinner } from '../../ui/Spinner';
import { StatCard } from '../../ui/StatCard';
import { BecomeAuthorPrompt } from './BecomeAuthorPrompt';
import { ExamClasses } from './exams/ExamClasses';
import { ExamStatusBadge } from './exams/ExamStatusBadge';
import { useFileDelivery } from './ksq/FileDelivery';

const ALL = 'hamisi';
const ACCOUNTS = 'sayt';
const REFRESH_MS = 20_000;

/** Bir sınaq: sinfə vermək, kim neçə bal yığıb, hansı sual çətin olub. */
export default function ExamManageTab() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin, canPublishResources } = useAuth();
  const { toast } = useToast();
  const { deliver, panel } = useFileDelivery(toast);

  const [exam, setExam] = useState<Exam | null>(null);
  const [results, setResults] = useState<ExamResults | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [group, setGroup] = useState(ALL);
  const [byName, setByName] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => setResults(await examsApi.results(id)), [id]);

  useEffect(() => {
    if (!canPublishResources) return;
    let cancelled = false;
    Promise.all([examsApi.get(id), examsApi.results(id)])
      .then(([examData, resultData]) => {
        if (cancelled) return;
        setExam(examData);
        setResults(resultData);
      })
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Sınaq açılmadı.')));
    return () => {
      cancelled = true;
    };
  }, [id, canPublishResources]);

  // Dərsdə müəllim səhifəni açıq saxlayır — şagirdlər bitirdikcə siyahı özü yenilənir.
  const waiting = Boolean(results?.classes.some((item) => item.isOpen));
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => {
      if (!document.hidden) load().catch(() => undefined);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [waiting, load]);

  const rows = useMemo(() => {
    const list = (results?.rows ?? []).filter(
      (row) => group === ALL || (group === ACCOUNTS ? row.classId === null : row.classId === group),
    );
    return [...list].sort((a, b) =>
      byName
        ? a.name.localeCompare(b.name, 'az')
        : Number(b.status === 'Submitted') - Number(a.status === 'Submitted') ||
          b.scorePercent - a.scorePercent ||
          a.name.localeCompare(b.name, 'az'),
    );
  }, [results, group, byName]);

  if (!canPublishResources) return <BecomeAuthorPrompt />;
  if (error) return <ErrorNote message={error} />;
  if (!exam || !results) return <Spinner />;

  // Başqasının hazır sınağı: yalnız öz sinfinə vermək və öz şagirdlərinin nəticəsi.
  const mine = exam.authorId === user?.id;
  const canEdit = mine || isAdmin;
  const canAssign = canEdit ? exam.status !== 'Rejected' && !exam.trainingId : exam.status === 'Approved' && !exam.isPaid;
  const done = rows.filter((row) => row.status === 'Submitted');
  const average = done.length
    ? Math.round(done.reduce((sum, row) => sum + row.scorePercent, 0) / done.length)
    : null;
  const hasAccounts = results.rows.some((row) => row.classId === null);
  const groups = [
    { key: ALL, label: 'Hamısı' },
    ...results.classes.map((item) => ({ key: item.id, label: item.name })),
    ...(hasAccounts ? [{ key: ACCOUNTS, label: 'Saytdan işləyənlər' }] : []),
  ];

  async function exportExcel() {
    if (!results) return;
    setBusy(true);
    try {
      const label = group === ALL ? '' : ` ${groups.find((item) => item.key === group)?.label}`;
      const blob = await buildExamXlsx(results, rows, `${results.examName}${label} · nəticələr`);
      await deliver(blob, safeFileName(`${results.examName}${label} neticeler`, '.xlsx'), 'Excel faylı hazırdır.');
    } catch {
      toast('Fayl hazırlanmadı. Yenidən cəhd edin.');
    } finally {
      setBusy(false);
    }
  }

  async function removeExam() {
    const count = results?.rows.length ?? 0;
    if (!window.confirm(count ? `Sınaq və ${count} nəticə silinsin? Geri qaytarmaq olmur.` : 'Sınaq silinsin?')) return;
    try {
      await examsApi.remove(id, true);
      toast('Sınaq silindi.');
      navigate('/panel/sinaqlarim', { replace: true });
    } catch (err) {
      toast(apiErrorMessage(err, 'Sınaq silinmədi.'));
    }
  }

  async function removeAttempt(row: ExamResultRow) {
    if (!window.confirm(`${row.name}: nəticə silinsin? Şagird eyni adla yenidən işləyə biləcək.`)) return;
    try {
      await examsApi.removeClassAttempt(row.id);
      await load();
    } catch (err) {
      toast(apiErrorMessage(err, 'Silinmədi.'));
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <Link to="/panel/sinaqlarim" className="text-sm font-semibold text-brand-blue">
          &larr; Sınaqlarım
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h2 className="font-heading text-xl font-bold text-brand-navy">{exam.name}</h2>
          {canEdit && <ExamStatusBadge exam={exam} />}
        </div>
        <p className="mt-1 text-sm text-brand-muted">
          {!mine && `Müəllif: ${exam.authorName} · `}
          {exam.questionCount} sual · {exam.durationMinutes} dəq · keçid balı {exam.passPercent}%
        </p>
        {exam.status === 'Rejected' && exam.rejectionReason && (
          <p className="mt-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
            Rədd səbəbi: {exam.rejectionReason}
          </p>
        )}
        {canEdit && <div className="mt-3 flex flex-wrap gap-2">
          <Link to={`/panel/sinaqlarim/${id}/redakte`}>
            <Button size="sm" variant="secondary">
              Sınağı düzəlt
            </Button>
          </Link>
          <Link to={`/panel/sinaqlarim/yeni?nusxe=${id}`}>
            <Button size="sm" variant="secondary">
              Nüsxəsini çıxar
            </Button>
          </Link>
          <Button size="sm" variant="danger" disabled={hasAccounts} onClick={removeExam}>
            Sil
          </Button>
        </div>}
        {!canEdit && (
          <p className="mt-2 text-sm text-brand-muted">
            Hazır sınaqdır, suallarını yalnız müəllifi dəyişə bilər. Şagirdlərinizin nəticəsini yalnız siz görürsünüz.{' '}
            <Link to={`/sinaqlar/${id}`} className="font-semibold text-brand-blue">
              Sınağın səhifəsi
            </Link>
          </p>
        )}
        {hasAccounts && (
          <p className="mt-2 text-[13px] text-brand-faint">
            Saytdan hesabı ilə işləyənlər olduğu üçün sınaq silinmir.
          </p>
        )}
      </div>

      {!canAssign && !canEdit && (
        <p className="rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-slate">
          {exam.isPaid
            ? 'Müəllif bu sınağı ödənişli edib, yeni sinfə vermək olmur. Əvvəlki sinifləriniz və nəticələr qalır.'
            : 'Müəllif sınağı dəyişib. Yenidən təsdiqlənənə qədər yeni şagird başlaya bilmir, nəticələr qalır.'}
        </p>
      )}
      {(canAssign || results.classes.length > 0) && !exam.trainingId && exam.status !== 'Rejected' && (
        <ExamClasses
          examId={id}
          examName={exam.name}
          canAdd={canAssign}
          classes={results.classes}
          onChange={(classes) => setResults({ ...results, classes })}
          onRemoved={() => {
            setGroup(ALL);
            load().catch(() => undefined);
          }}
        />
      )}

      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-heading text-lg font-bold text-brand-navy">Nəticələr</h3>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => load().catch(() => toast('Yenilənmədi.'))}>
              Yenilə
            </Button>
            {rows.length > 0 && (
              <Button size="sm" variant="secondary" disabled={busy} onClick={exportExcel}>
                {busy ? 'Hazırlanır…' : 'Excel'}
              </Button>
            )}
          </div>
        </div>
        {panel && <div className="mt-3">{panel}</div>}

        {results.rows.length === 0 ? (
          <div className="mt-3">
            <EmptyState title="Hələ heç kim işləməyib" text={exam.trainingId ? 'Müəllimlər bitirdikcə nəticələr burada görünəcək.' : 'Şagirdlər bitirdikcə nəticələr burada görünəcək.'} />
          </div>
        ) : (
          <>
            {groups.length > 2 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {groups.map((item) => (
                  <Chip key={item.key} active={group === item.key} onClick={() => setGroup(item.key)}>
                    {item.label}
                  </Chip>
                ))}
              </div>
            )}
            <div className="mt-4 grid grid-cols-3 gap-3">
              <StatCard label="Bitirib" value={`${done.length} / ${rows.length}`} />
              <StatCard label="Orta bal" value={average === null ? '—' : `${average}%`} />
              <StatCard label="Keçib" value={String(done.filter((row) => row.passed).length)} />
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                className="min-h-[44px] text-sm font-semibold text-brand-blue"
                onClick={() => setByName((current) => !current)}
              >
                {byName ? 'Bala görə sırala' : 'Ada görə sırala'}
              </button>
            </div>
            <ul className="card !p-0">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center gap-3 border-b border-brand-borderLight px-5 py-3 last:border-b-0"
                >
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="font-heading text-[15px] font-semibold text-brand-navy">{row.name}</p>
                    <p className="text-[13px] text-brand-muted">
                      {row.className ?? 'Saytdan'} · {formatDate(row.startedAt)}
                      {row.status === 'Submitted' &&
                        ` · ${row.correctCount} / ${row.questionCount} düz · ${minutes(row.elapsedSeconds)} dəq`}
                    </p>
                  </div>
                  <span
                    className={`font-heading text-lg font-bold ${
                      row.status !== 'Submitted'
                        ? '!text-sm text-brand-faint'
                        : row.passed
                          ? 'text-free-text'
                          : 'text-danger-text'
                    }`}
                  >
                    {statusText(row)}
                  </span>
                  {row.status !== 'InProgress' && (
                    <Link to={`/panel/sinaqlarim/${id}/cavab/${row.classId ? 'sinif' : 'sayt'}/${row.id}`}>
                      <Button size="sm" variant="secondary">
                        Cavablar
                      </Button>
                    </Link>
                  )}
                  {row.classId && (
                    <Button size="sm" variant="ghost" onClick={() => removeAttempt(row)}>
                      Sil
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {done.length > 0 && (
        <div>
          <h3 className="font-heading text-lg font-bold text-brand-navy">Suallar üzrə</h3>
          <p className="mt-1 text-sm text-brand-muted">Düz cavab verənlərin faizi. Aşağı faiz — mövzunu təkrar edin.</p>
          <ol className="card mt-3 space-y-4">
            {results.questions.map((question, index) => {
              const percent = questionPercent(rows, index, question.correctOptionIndex) ?? 0;
              return (
                <li key={index}>
                  <div className="flex items-start justify-between gap-3 text-sm">
                    <span className="min-w-0 text-brand-ink">
                      <strong className="text-brand-blue">{index + 1}.</strong>{' '}
                      {question.questionText ? (
                        <MathText text={question.questionText} className="line-clamp-2" />
                      ) : (
                        question.imageUrl && (
                          <img src={fileUrl(question.imageUrl)} alt="" className="mt-1 max-h-16 rounded" />
                        )
                      )}
                    </span>
                    <strong className={percent < 50 ? 'text-danger-text' : 'text-brand-navy'}>{percent}%</strong>
                  </div>
                  <div className="mt-1.5">
                    <ProgressBar value={percent} />
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
