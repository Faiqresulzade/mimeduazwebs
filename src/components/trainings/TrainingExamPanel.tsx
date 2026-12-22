import { Link } from 'react-router-dom';
import { formatDateTime } from '../../lib/format';
import type { TrainingExam } from '../../types';
import { Button } from '../ui/Button';

/** Təlimin sonundakı imtahan: açılıbsa başlamaq, keçməyibsə nə vaxt təkrar vermək olar. */
export function TrainingExamPanel({ exam, allLessonsDone }: { exam: TrainingExam; allLessonsDone: boolean }) {
  // Dərs elə indi bitirilibsə serverdən gələn «dərslərə baxın» səbəbi köhnəlib — son yoxlama yenə serverdədir.
  const locked = exam.lockedReason !== null && !(allLessonsDone && exam.lockedReason.includes('Tamamladım'));
  const waiting = exam.retryAt !== null && new Date(exam.retryAt).getTime() > Date.now();

  return (
    <section className="card mt-6">
      <h2 className="font-heading text-lg font-semibold text-brand-navy">Yekun imtahan</h2>
      <p className="mt-1.5 text-sm text-brand-muted">
        {exam.questionCount} sual · {exam.durationMinutes} dəqiqə · keçid balı {exam.passPercent}%. Keçən sertifikat alır.
      </p>
      {exam.scorePercent !== null && (
        <p className="mt-3 text-sm text-brand-slate">
          Nəticəniz: <strong>{exam.scorePercent}%</strong>
        </p>
      )}
      {!exam.passed && !exam.inProgress && (locked || waiting) && (
        <p className="mt-3 rounded-xl bg-brand-chipBg px-4 py-3 text-sm text-brand-slate">
          {locked ? exam.lockedReason : `Yenidən cəhd: ${formatDateTime(exam.retryAt)}.`}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {!exam.passed && (exam.inProgress || (!locked && !waiting)) && (
          <Link to={`/sinaqlar/${exam.examId}`}>
            <Button size="sm">{exam.inProgress ? 'Davam et' : exam.attemptId ? 'Yenidən ver' : 'İmtahana keç'}</Button>
          </Link>
        )}
        {exam.attemptId && !exam.inProgress && exam.scorePercent !== null && (
          <Link to={`/sinaq-neticesi/${exam.attemptId}`}>
            <Button size="sm" variant="secondary">
              Nəticəyə bax
            </Button>
          </Link>
        )}
      </div>
    </section>
  );
}
