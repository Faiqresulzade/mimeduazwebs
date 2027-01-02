import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { examsApi } from '../api';
import { apiErrorMessage } from '../hooks/useApiError';
import { ExamReview } from '../components/exams/ExamReview';
import { CertificateDownloadLinks } from '../components/certificates/CertificateDownloadLinks';
import { StatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ErrorNote } from '../components/ui/ErrorNote';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Spinner } from '../components/ui/Spinner';
import { dimScoreLabel, formatDim } from '../lib/dim';
import { formatPoints } from '../lib/openAnswer';
import { formatDateTime } from '../lib/format';
import { formatCountdown } from '../hooks/useExamCountdown';
import type { ExamResult } from '../types';

export default function ExamResultPage() {
  const { attemptId = '' } = useParams();
  const [result, setResult] = useState<ExamResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    examsApi
      .result(attemptId)
      .then((data) => !cancelled && setResult(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Nəticə tapılmadı.')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [attemptId]);

  if (loading) return <Spinner />;

  if (error || !result) {
    return (
      <div className="shell py-10 lg:py-14">
        <ErrorNote message={error ?? 'Nəticə tapılmadı.'} />
        <Link to="/sinaqlar" className="mt-4 inline-block text-sm font-semibold text-brand-blue">
          &larr; Bütün sınaqlar
        </Link>
      </div>
    );
  }

  const expired = result.status === 'Expired';
  /** Yazılı cavab yoxlanmayıbsa bal yekun deyil. */
  const pending = !expired && Boolean(result.pendingCount);

  return (
    <div className="page max-w-3xl">
      <Link
        to={result.cabinetId ? `/kabinet/${result.cabinetId}` : `/sinaqlar/${result.examId}`}
        className="text-sm font-semibold text-brand-blue"
      >
        &larr; {result.examName}
      </Link>

      <div
        className={`card mt-6 ${
          result.passed ? 'border-free-text' : expired ? 'border-danger-text' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p
              className={`font-heading text-4xl font-bold ${
                pending ? 'text-brand-navy' : result.passed ? 'text-free-text' : 'text-danger-text'
              }`}
            >
              {result.dimMax ? `${formatDim(result.points ?? 0)} / ${result.dimMax}` : `${result.scorePercent}%`}
            </p>
            {result.dimMax && (
              <p className="mt-1 text-sm font-semibold text-brand-navy">
                {dimScoreLabel(result.isGraduation)} ({result.scorePercent}%) · {result.wrongCount ?? 0} səhv qapalı cavab
              </p>
            )}
            <p className="mt-1 text-sm text-brand-muted">
              {result.correctCount} / {result.questionCount} doğru cavab · keçid balı{' '}
              {result.passPercent}%
            </p>
            {!result.dimMax && Boolean(result.maxPoints) && result.maxPoints !== result.questionCount && (
              <p className="mt-1 text-sm font-semibold text-brand-navy">
                {formatPoints(result.points ?? 0)} / {result.maxPoints} bal
              </p>
            )}
            {pending && (
              <p className="mt-2 text-sm font-medium text-brand-slate">
                Bu, hələlik nəticədir: {result.pendingCount} yazılı cavabınızı müəllim yoxlayacaq. Yoxlanandan sonra sayt
                bildirişi gələcək.
              </p>
            )}
          </div>
          <StatusBadge tone={pending ? 'info' : result.passed ? 'free' : 'danger'}>
            {pending ? 'Yoxlanılır' : expired ? 'Vaxt bitdi' : result.passed ? 'Keçdiniz' : 'Keçmədiniz'}
          </StatusBadge>
        </div>

        <p className="mt-4 text-xs text-brand-faint">
          Sərf olunan vaxt: {formatCountdown(result.elapsedSeconds)}
        </p>

        {result.certificateCode && (
          <div className="mt-5 rounded-xl bg-free-bg p-4">
            <p className="text-sm font-medium text-free-text">
              Sertifikat kodunuz: <strong>{result.certificateCode}</strong>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <CertificateDownloadLinks code={result.certificateCode} />
            </div>
          </div>
        )}
      </div>

      <section className="mt-8">
        <h2 className="font-heading text-xl font-bold text-brand-navy">Fənn üzrə nəticə</h2>
        <div className="mt-4 space-y-4">
          {result.sections.map((section) => (
            <div key={section.sectionId} className="card">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-heading font-semibold text-brand-navy">
                  {section.subject}
                </span>
                <span className="text-brand-muted">
                  {section.correctCount} / {section.questionCount} ·{' '}
                  <strong className="text-brand-navy">
                    {section.dimMax ? `${formatDim(section.points ?? 0)} / ${section.dimMax}` : `${section.scorePercent}%`}
                  </strong>
                </span>
              </div>
              <div className="mt-2">
                <ProgressBar value={section.scorePercent} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {result.sections.some((section) => section.questions.length > 0) ? (
        <section className="mt-8">
          <h2 className="font-heading text-xl font-bold text-brand-navy">Cavab açarı</h2>
          <div className="mt-4">
            <ExamReview sections={result.sections} />
          </div>
        </section>
      ) : (
        result.trainingId && (
          <p className="mt-8 rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-slate">
            İmtahanı yenidən verə bilərsiniz, ona görə düzgün cavablar hələ göstərilmir.
            {result.retryAt && ` Növbəti cəhd: ${formatDateTime(result.retryAt)}.`}
          </p>
        )
      )}

      <div className="mt-8">
        <Link to={result.cabinetId ? `/kabinet/${result.cabinetId}` : result.trainingId ? `/telimler/${result.trainingId}/dersler` : '/sinaqlar'}>
          <Button variant="secondary">{result.cabinetId ? 'Kabinetə qayıt' : result.trainingId ? 'Təlimə qayıt' : 'Bütün sınaqlar'}</Button>
        </Link>
      </div>
    </div>
  );
}
