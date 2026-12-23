import { useState } from 'react';
import { examsApi } from '../../../api';
import { fileUrl } from '../../../api/client';
import { apiErrorMessage } from '../../../hooks/useApiError';
import type { ExamContent } from '../../../types';
import { isOpen, isWritten, KIND_LABELS } from '../../../lib/openAnswer';
import { Button } from '../../ui/Button';
import { ErrorNote } from '../../ui/ErrorNote';
import { MathText } from '../../ui/MathText';
import { ExamPassage } from '../../exams/ExamPassage';

/** Moderator suallara baxmadan təsdiqləməsin: suallar, variantlar və işarələnmiş cavab. */
export function ExamQuestionsPreview({ examId }: { examId: string }) {
  const [content, setContent] = useState<ExamContent | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    if (open || content) return setOpen(!open);
    setLoading(true);
    setError(null);
    try {
      setContent(await examsApi.content(examId));
      setOpen(true);
    } catch (err) {
      setError(apiErrorMessage(err, 'Suallar açılmadı.'));
    } finally {
      setLoading(false);
    }
  }

  let number = 0;
  return (
    <div className="mt-3">
      <Button size="sm" variant="secondary" disabled={loading} onClick={toggle}>
        {loading ? 'Açılır…' : open ? 'Sualları gizlət' : 'Suallara bax'}
      </Button>
      <ErrorNote message={error} />
      {open && content && (
        <div className="mt-3 space-y-4 rounded-xl bg-brand-chipBg p-4 text-sm text-brand-ink">
          {content.sections.map((section, sectionIndex) => (
            <div key={sectionIndex} className="space-y-3">
              <p className="font-heading font-bold text-brand-slate">{section.subject}</p>
              {section.questions.map((question, index) => (
                <div key={index}>
                  <ExamPassage questions={section.questions} index={index} number={number + 1} scope={`baxis-${examId}-${sectionIndex}`} />
                  <p className="whitespace-pre-line font-medium text-brand-navy">
                    {++number}. <MathText text={question.questionText} />
                  </p>
                  {question.imageUrl && (
                    <img src={fileUrl(question.imageUrl)} alt="" className="mt-2 max-h-48 rounded-lg" />
                  )}
                  {isWritten(question.kind) && (
                    <p className="mt-1 whitespace-pre-line font-semibold text-brand-slate">
                      Yazılı cavab, {question.points} bal
                      {question.correctAnswer && (
                        <>
                          . Nümunə: <MathText text={question.correctAnswer} />
                        </>
                      )}
                    </p>
                  )}
                  {isOpen(question.kind) && (
                    <p className="mt-1 font-semibold text-free-text">
                      {KIND_LABELS[question.kind]}, düzgün cavab: {question.correctAnswer} ✓
                    </p>
                  )}
                  <ul className="mt-1 space-y-0.5">
                    {question.options.map((option, optionIndex) => (
                      <li
                        key={optionIndex}
                        className={optionIndex === question.correctOptionIndex ? 'font-semibold text-free-text' : ''}
                      >
                        {String.fromCharCode(65 + optionIndex)}) <MathText text={option} />
                        {optionIndex === question.correctOptionIndex && ' ✓'}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
