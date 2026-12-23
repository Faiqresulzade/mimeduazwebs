import { answerError, isOpen, isWritten } from '../../../../lib/openAnswer';
import { DIM_WRITTEN_POINTS } from '../../../../lib/dim';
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
  /** Şəkli sistem səhifədən özü kəsib — müəllim baxmalıdır. */
  autoCropped?: boolean;
}

export interface DraftSection {
  key: number;
  subject: string;
  /** DİM sınağında fənnin ən yüksək balı (100/150). */
  dimMax?: number | null;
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
  /** Müəllim hər sualın balını özü seçir; yoxsa yazılıdan başqa hər sual 1 baldır. */
  customPoints: boolean;
  /** DİM qəbul sınağı: suallar 1, yazılı 2 xam baldır, 4 səhv 1 düzü aparır. */
  isDim: boolean;
  sections: DraftSection[];
  nextKey: number;
}

/** Yazılı sualın susmaya görə balı: açıq sual qapalıdan ağırdır. */
export const DEFAULT_POINTS = 2;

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
  customPoints: false,
  isDim: false,
  sections: [{ key: 1, subject: '', questions: [] }],
  nextKey: 2,
});

export function draftFrom(content: ExamContent, copy: boolean): ExamDraft {
  let key = 1;
  const sections = content.sections.map((section) => ({
    key: key++,
    subject: section.subject,
    dimMax: section.dimMax ?? null,
    questions: section.questions.map((question) => ({
      key: key++,
      questionText: question.questionText,
      image: question.imagePath ? { path: question.imagePath, url: question.imageUrl ?? '' } : null,
      options: question.options,
      correctOptionIndex: question.correctOptionIndex,
      ...openFields(question),
      points: question.points,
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
    isDim: content.sections.some((section) => section.dimMax),
    customPoints: content.sections.some((section) =>
      section.questions.some((question) => !isWritten(question.kind) && (question.points ?? 1) > 1),
    ),
    sections,
    nextKey: key,
  };
}

export const openFields = ({
  kind,
  correctAnswer,
  answerHint,
  orderMatters,
  points,
}: OpenQuestionFields): OpenQuestionFields =>
  isWritten(kind)
    ? { kind, correctAnswer: correctAnswer?.trim() || null, points: points ?? DEFAULT_POINTS }
    : isOpen(kind) ? { kind, correctAnswer, answerHint: answerHint?.trim() || null, orderMatters: Boolean(orderMatters) } : {};

/** Düzgün cavabı hələ yoxdur (fayldan oxunan sual). */
export const isUnanswered = (question: QuestionContent) =>
  isWritten(question.kind)
    ? false
    : isOpen(question.kind)
    ? answerError(question.kind, question.correctAnswer ?? '') !== null
    : question.correctOptionIndex < 0;

/** Sualın balı: seçim söndürülübsə yalnız yazılı sualın balı sayılır. */
export const pointsOf = (draft: ExamDraft, question: QuestionContent) =>
  draft.isDim ? (isWritten(question.kind) ? DIM_WRITTEN_POINTS : 1) : isWritten(question.kind) ? (question.points ?? DEFAULT_POINTS) : draft.customPoints ? (question.points ?? 1) : 1;

export const totalPoints = (draft: ExamDraft) =>
  draft.sections.reduce(
    (sum, section) => sum + section.questions.reduce((all, question) => all + pointsOf(draft, question), 0),
    0,
  );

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
      dimMax: draft.isDim ? (section.dimMax ?? null) : null,
      questions: section.questions.map((question) => ({
        questionText: question.questionText,
        imagePath: question.image?.path ?? null,
        options: question.options,
        correctOptionIndex: question.correctOptionIndex,
        ...openFields(question),
        points: pointsOf(draft, question),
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
