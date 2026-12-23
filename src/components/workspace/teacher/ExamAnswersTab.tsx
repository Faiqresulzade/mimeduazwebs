import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { examsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { byName } from '../../../lib/examExport';
import { dimScoreLabel, formatDim } from '../../../lib/dim';
import { formatPoints } from '../../../lib/openAnswer';
import type { ExamResult, ExamResultQuestion, ExamResultRow } from '../../../types';
import { ExamReview } from '../../exams/ExamReview';
import { PointsPicker } from '../../exams/PointsPicker';
import { Button } from '../../ui/Button';
import { ErrorNote } from '../../ui/ErrorNote';
import { Spinner } from '../../ui/Spinner';

const answered = (question: ExamResultQuestion) => Boolean(question.answerText || question.photos?.length);

const writtenOf = (result: ExamResult | null) =>
  (result?.sections ?? []).flatMap((section) => section.questions).filter((question) => question.kind === 'Written');

/** Müəllim bir şagirdin cavablarına baxır və yazılı cavablara bal verir. */
export default function ExamAnswersTab() {
  const { id = '', kind = '', attemptId = '' } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const source = kind === 'sinif' ? 'sinif' : 'sayt';
  const [result, setResult] = useState<ExamResult | null>(null);
  const [rows, setRows] = useState<ExamResultRow[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const show = useCallback((data: ExamResult) => {
    setResult(data);
    setMarks(
      Object.fromEntries(
        writtenOf(data).map((question) => [
          question.questionId,
          answered(question) && typeof question.points === 'number' ? formatPoints(question.points) : '',
        ]),
      ),
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    setResult(null);
    setError(null);
    setSaveError(null);
    Promise.all([
      source === 'sinif' ? examsApi.classAttempt(attemptId) : examsApi.result(attemptId),
      examsApi.results(id),
    ])
      .then(([data, all]) => {
        if (cancelled) return;
        show(data);
        setRows(all.rows);
      })
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Nəticə açılmadı.')));
    return () => {
      cancelled = true;
    };
  }, [id, source, attemptId, show]);

  const row = rows.find((item) => item.id === attemptId);
  /** Eyni sinifdə yoxlanmamış növbəti şagird. */
  const next = useMemo(
    () =>
      row &&
      [...rows]
        .sort(byName)
        .find((item) => item.id !== attemptId && item.classId === row.classId && item.status === 'Submitted' && item.pendingCount),
    [rows, row, attemptId],
  );

  // Cavabsız qalan yazılı sual onsuz da 0 baldır.
  const toGrade = writtenOf(result).filter(answered);
  const canGrade = toGrade.length > 0 && result?.status === 'Submitted' && !result.certificateCode;

  async function save() {
    const grades: { questionId: string; points: number | null }[] = [];
    for (const question of toGrade) {
      const text = (marks[question.questionId] ?? '').trim().replace(',', '.');
      const points = text === '' ? null : Number(text);
      const max = question.maxPoints ?? 1;
      if (points !== null && !(points >= 0 && points <= max))
        return setSaveError(`Bal 0 ilə ${max} arasında olmalıdır.`);
      grades.push({ questionId: question.questionId, points });
    }
    setSaving(true);
    setSaveError(null);
    try {
      const data = await examsApi.grade(source, attemptId, grades);
      show(data);
      setRows((current) =>
        current.map((item) => (item.id === attemptId ? { ...item, pendingCount: data.pendingCount } : item)),
      );
      toast(
        data.pendingCount
          ? `Saxlanıldı. ${data.pendingCount} cavab hələ balsızdır.`
          : data.dimMax
            ? `${dimScoreLabel(data.isGraduation)}: ${formatDim(data.points ?? 0)} / ${data.dimMax}.`
            : `Yekun nəticə: ${data.scorePercent}%.`,
      );
    } catch (err) {
      setSaveError(apiErrorMessage(err, 'Ballar saxlanmadı.'));
    } finally {
      setSaving(false);
    }
  }

  const group = row ? (row.classId ?? 'sayt') : '';

  return (
    <section>
      <Link to={`/panel/sinaqlarim/${id}${group ? `?sinif=${group}` : ''}`} className="text-sm font-semibold text-brand-blue">
        &larr; Nəticələr
      </Link>
      {error ? (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      ) : !result ? (
        <Spinner />
      ) : (
        <>
          <h2 className="mt-2 font-heading text-xl font-bold text-brand-navy">
            {row ? [row.name, row.className].filter(Boolean).join(' · ') : ''}
          </h2>
          <p className="mt-1 text-sm text-brand-muted">
            {result.examName} ·{' '}
            {result.pendingCount ? (
              <strong className="text-paid-text">{result.pendingCount} yazılı cavab yoxlanmayıb</strong>
            ) : result.dimMax ? (
              <strong className="text-brand-navy">
                {dimScoreLabel(result.isGraduation)}: {formatDim(result.points ?? 0)} / {result.dimMax}
              </strong>
            ) : (
              <>
                <strong className="text-brand-navy">{result.scorePercent}%</strong>
                {result.maxPoints !== result.questionCount && ` · ${formatPoints(result.points ?? 0)} / ${result.maxPoints} bal`}
              </>
            )}{' '}
            · {result.correctCount} / {result.questionCount} düz cavab
            {result.dimMax && ` · ${result.wrongCount ?? 0} səhv qapalı`}
          </p>
          <div className="mt-5">
            <ExamReview
              sections={result.sections}
              pickLabel="Şagirdin cavabı"
              grading={(question) =>
                canGrade && answered(question) ? (
                  <PointsPicker
                    label={`Sual ${question.orderIndex + 1}`}
                    max={question.maxPoints ?? 1}
                    dim={Boolean(result.dimMax)}
                    value={marks[question.questionId] ?? ''}
                    onChange={(value) => setMarks((current) => ({ ...current, [question.questionId]: value }))}
                  />
                ) : undefined
              }
            />
          </div>
          {canGrade && (
            <div className="sticky bottom-20 z-10 mt-6 space-y-2 rounded-2xl border border-brand-border bg-white p-3 shadow-card lg:bottom-4">
              <ErrorNote message={saveError} />
              <div className="flex flex-wrap gap-2">
                <Button disabled={saving} onClick={save}>
                  {saving ? 'Saxlanılır…' : 'Balları saxla'}
                </Button>
                {!result.pendingCount && next && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      navigate(`/panel/sinaqlarim/${id}/cavab/${source}/${next.id}`);
                      window.scrollTo({ top: 0 });
                    }}
                  >
                    Növbəti: {next.name}
                  </Button>
                )}
              </div>
            </div>
          )}
          {writtenOf(result).length > 0 && result.certificateCode && (
            <p className="mt-6 rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-slate">
              Bu nəticəyə sertifikat verilib, balı dəyişmək olmur.
            </p>
          )}
        </>
      )}
    </section>
  );
}
