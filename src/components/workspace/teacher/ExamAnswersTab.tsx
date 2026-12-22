import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { examsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import type { ExamResult } from '../../../types';
import { ExamReview } from '../../exams/ExamReview';
import { ErrorNote } from '../../ui/ErrorNote';
import { Spinner } from '../../ui/Spinner';

/** Müəllim bir şagirdin cavablarına baxır. */
export default function ExamAnswersTab() {
  const { id = '', kind = '', attemptId = '' } = useParams();
  const [result, setResult] = useState<ExamResult | null>(null);
  const [name, setName] = useState('');
  const [group, setGroup] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      kind === 'sinif' ? examsApi.classAttempt(attemptId) : examsApi.result(attemptId),
      examsApi.results(id),
    ])
      .then(([data, all]) => {
        if (cancelled) return;
        setResult(data);
        const row = all.rows.find((item) => item.id === attemptId);
        setName(row ? [row.name, row.className].filter(Boolean).join(' · ') : '');
        setGroup(row ? (row.classId ?? 'sayt') : '');
      })
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Nəticə açılmadı.')));
    return () => {
      cancelled = true;
    };
  }, [id, kind, attemptId]);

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
          <h2 className="mt-2 font-heading text-xl font-bold text-brand-navy">{name}</h2>
          <p className="mt-1 text-sm text-brand-muted">
            {result.examName} · <strong className="text-brand-navy">{result.scorePercent}%</strong> ·{' '}
            {result.correctCount} / {result.questionCount} düz cavab
          </p>
          <div className="mt-5">
            <ExamReview sections={result.sections} pickLabel="Şagirdin cavabı" />
          </div>
        </>
      )}
    </section>
  );
}
