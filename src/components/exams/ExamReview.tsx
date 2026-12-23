import { Fragment, type ReactNode } from 'react';
import type { ExamResultQuestion, ExamResultSection } from '../../types';
import { examsApi } from '../../api';
import { AnswerPhotos } from './AnswerPhotos';
import { ExamPassage } from './ExamPassage';
import { ExamQuestionCard } from './ExamQuestionCard';

/** Sual-sual cavab açarı: iştirakçının nəticəsi, müəllimin baxışı və sinif sınağı üçün. */
export function ExamReview({
  sections,
  pickLabel,
  grading,
  loadPhoto = examsApi.answerPhoto,
}: {
  sections: ExamResultSection[];
  pickLabel?: string;
  /** Yazılı cavabın altında müəllimin bal xanası. */
  grading?: (question: ExamResultQuestion) => ReactNode;
  /** Hesabsız şagird şəklini cəhdin açarı ilə oxuyur. */
  loadPhoto?: (id: string) => Promise<Blob>;
}) {
  let number = 0;
  return (
    <div className="space-y-8">
      {sections.map((section) => (
        <div key={section.sectionId}>
          {sections.length > 1 && (
            <h3 className="mb-3 font-heading text-base font-bold text-brand-slate">{section.subject}</h3>
          )}
          <div className="space-y-4">
            {[...section.questions]
              .sort((a, b) => a.orderIndex - b.orderIndex)
              .map((question, position, all) => (
                <Fragment key={question.questionId}>
                <ExamPassage questions={all} index={position} number={number + 1} scope={section.sectionId} />
                <ExamQuestionCard
                  index={number++}
                  questionText={question.questionText}
                  imageUrl={question.imageUrl}
                  options={question.options}
                  selectedIndex={question.selectedIndex}
                  correctOptionIndex={question.correctOptionIndex}
                  pickLabel={pickLabel}
                  open={{
                    kind: question.kind,
                    text: question.answerText ?? '',
                    correctAnswer: question.correctAnswer,
                    isCorrect: question.isCorrect,
                    points: question.points,
                    maxPoints: question.maxPoints,
                    dim: Boolean(section.dimMax),
                  }}
                  hasPhotos={Boolean(question.photos?.length)}
                  photos={<AnswerPhotos ids={question.photos ?? []} load={loadPhoto} />}
                  grading={question.kind === 'Written' ? grading?.(question) : undefined}
                  disabled
                />
                </Fragment>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
