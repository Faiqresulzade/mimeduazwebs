import type { ExamQuestionKind } from '../types';

/** DİM qəbul imtahanı (II mərhələ), fənn üzrə. Balı server hesablayır (`DimScoring`, ExamScore.cs). */
export const DIM_FORMAT = { closed: 22, coded: 5, written: 3 } as const;

/** Yazılı tapşırığın balı; düsturda ikiyə vurulur, ona görə tam cavab 2 xam baldır. */
export const DIM_WRITTEN_POINTS = 2;
export const DIM_MARKS = [
  { label: '0', points: 0 },
  { label: '1/3', points: 0.67 },
  { label: '1/2', points: 1 },
  { label: '2/3', points: 1.33 },
  { label: '1', points: 2 },
] as const;

export const dimMark = (points: number) =>
  DIM_MARKS.find((mark) => Math.abs(mark.points - points) < 0.02)?.label ?? String(points / 2).replace('.', ',');

/** DİM balı həmişə bir onluqla: 66,7. */
export const formatDim = (score: number) => score.toFixed(1).replace('.', ',');

export function dimCounts(kinds: (ExamQuestionKind | undefined)[]) {
  const closed = kinds.filter((kind) => !kind || kind === 'Closed').length;
  const written = kinds.filter((kind) => kind === 'Written').length;
  return { closed, written, coded: kinds.length - closed - written };
}

export interface DimFormat {
  closed: number;
  coded: number;
  written: number;
}

/** Buraxılış imtahanı (I mərhələ): hər fənn 100 baldır, səhv düzü aparmır. */
const GRADUATION: Record<number, Record<'dil' | 'riyaziyyat', DimFormat>> = {
  9: { dil: { closed: 26, coded: 0, written: 4 }, riyaziyyat: { closed: 15, coded: 6, written: 4 } },
  11: { dil: { closed: 20, coded: 0, written: 10 }, riyaziyyat: { closed: 13, coded: 5, written: 7 } },
};

export const GRADUATION_SUBJECTS = ['Az. dili', 'Rus dili', 'Riyaziyyat'];

/** null — bu sinif və ya fənn üçün buraxılış formatı yoxdur. */
export function graduationFormat(grade: number | null, subject: string): DimFormat | null {
  if (!GRADUATION_SUBJECTS.includes(subject)) return null;
  return GRADUATION[grade ?? 0]?.[subject === 'Riyaziyyat' ? 'riyaziyyat' : 'dil'] ?? null;
}

export const isDimFormat = (counts: DimFormat, format: DimFormat = DIM_FORMAT) =>
  counts.closed === format.closed && counts.coded === format.coded && counts.written === format.written;

export const formatParts = (format: DimFormat) =>
  [`${format.closed} qapalı`, format.coded > 0 && `${format.coded} kodlaşdırılan`, `${format.written} yazılı`]
    .filter(Boolean)
    .join(', ');

export const dimTitle = (isGraduation?: boolean) => (isGraduation ? 'Buraxılış sınağı' : 'DİM qəbul sınağı');
export const dimScoreLabel = (isGraduation?: boolean) => (isGraduation ? 'Buraxılış balı' : 'DİM balı');
