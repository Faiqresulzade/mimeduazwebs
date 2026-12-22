import type { ExamResultSection } from '../../types';
import { ExamQuestionCard } from './ExamQuestionCard';

/** Sual-sual cavab açarı: iştirakçının nəticəsi, müəllimin baxışı və sinif sınağı üçün. */
export function ExamReview({ sections, pickLabel }: { sections: ExamResultSection[]; pickLabel?: string }) {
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
              .map((question) => (
                <ExamQuestionCard
                  key={question.questionId}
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
                  }}
                  disabled
                />
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
