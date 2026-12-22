import { answerError, isOpen } from '../../../../lib/openAnswer';
import type { ExamContent, ExamSectionInput, OpenQuestionFields } from '../../../../types';

export interface QuestionContent extends OpenQuestionFields {
  questionText: string;
  image: { path: string; url: string } | null;
  options: string[];
  /** -1 — düzgün cavab hələ seçilməyib (fayldan oxunan sual). */
  correctOptionIndex: number;
}

export interface DraftQuestion extends QuestionContent {
  key: number;
  /** Fayldan oxunan sualın şəkli əl ilə əlavə olunmalıdır. */
  needsImage?: boolean;
}

export interface DraftSection {
  key: number;
  subject: string;
  questions: DraftQuestion[];
}

export interface ExamDraft {
  name: string;
  description: string;
  subject: string;
  grade: number | null;
  durationMinutes: string;
  passPercent: string;
  /** null — müəllim hələ seçməyib. */
  isPrivate: boolean | null;
  isPaid: boolean;
  price: string;
  sections: DraftSection[];
  nextKey: number;
}

export const letter = (index: number) => String.fromCharCode(65 + index);

export const emptyDraft = (): ExamDraft => ({
  name: '',
  description: '',
  subject: '',
  grade: null,
  durationMinutes: '45',
  passPercent: '50',
  isPrivate: null,
  isPaid: false,
  price: '5',
  sections: [{ key: 1, subject: '', questions: [] }],
  nextKey: 2,
});

export function draftFrom(content: ExamContent, copy: boolean): ExamDraft {
  let key = 1;
  const sections = content.sections.map((section) => ({
    key: key++,
    subject: section.subject,
    questions: section.questions.map((question) => ({
      key: key++,
      questionText: question.questionText,
      image: question.imagePath ? { path: question.imagePath, url: question.imageUrl ?? '' } : null,
      options: question.options,
      correctOptionIndex: question.correctOptionIndex,
      ...openFields(question),
    })),
  }));
  return {
    name: copy ? `${content.name} (nüsxə)`.slice(0, 200) : content.name,
    description: content.description,
    subject: content.subject,
    grade: content.grade,
    durationMinutes: String(content.durationMinutes),
    passPercent: String(content.passPercent),
    isPrivate: content.isPrivate,
    isPaid: content.isPaid,
    price: String(content.price || 5),
    sections,
    nextKey: key,
  };
}

export const openFields = ({ kind, correctAnswer, answerHint, orderMatters }: OpenQuestionFields): OpenQuestionFields =>
  isOpen(kind) ? { kind, correctAnswer, answerHint: answerHint?.trim() || null, orderMatters: Boolean(orderMatters) } : {};

/** Düzgün cavabı hələ yoxdur (fayldan oxunan sual). */
export const isUnanswered = (question: QuestionContent) =>
  isOpen(question.kind)
    ? answerError(question.kind, question.correctAnswer ?? '') !== null
    : question.correctOptionIndex < 0;

export const countQuestions = (draft: ExamDraft) =>
  draft.sections.reduce((sum, section) => sum + section.questions.length, 0);

/** Sınaqdakı sıra nömrələri: `test` şərtinə uyğun suallar. */
export function questionNumbers(draft: ExamDraft, test: (question: DraftQuestion) => boolean): number[] {
  return draft.sections
    .flatMap((section) => section.questions)
    .flatMap((question, index) => (test(question) ? [index + 1] : []));
}

export const toSections = (draft: ExamDraft): ExamSectionInput[] =>
  draft.sections
    .filter((section) => section.questions.length > 0)
    .map((section) => ({
      subject: section.subject.trim() || draft.subject.trim(),
      questions: section.questions.map((question) => ({
        questionText: question.questionText,
        imagePath: question.image?.path ?? null,
        options: question.options,
        correctOptionIndex: question.correctOptionIndex,
        ...openFields(question),
      })),
    }));

/* Qaralama yalnız bu brauzerdə qalır; yaddaş bağlıdırsa (gizli rejim) sadəcə saxlanmır. */
const storageKey = (userId: string, id: string) => `mimedu.examDraft.${userId}.${id}`;

export function loadDraft(userId: string, id: string): ExamDraft | null {
  try {
    const raw = localStorage.getItem(storageKey(userId, id));
    return raw ? ({ ...emptyDraft(), ...JSON.parse(raw) } as ExamDraft) : null;
  } catch {
    return null;
  }
}

export function storeDraft(userId: string, id: string, draft: ExamDraft | null) {
  try {
    if (draft) localStorage.setItem(storageKey(userId, id), JSON.stringify(draft));
    else localStorage.removeItem(storageKey(userId, id));
  } catch {
    // Saxlanmadısa redaktə davam edir.
  }
}
