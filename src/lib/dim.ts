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

export const isDimFormat = (counts: ReturnType<typeof dimCounts>) =>
  counts.closed === DIM_FORMAT.closed && counts.coded === DIM_FORMAT.coded && counts.written === DIM_FORMAT.written;
