import type {
  KsqAiKeyVariant,
  KsqLetter,
  KsqOpenQuestion,
  KsqTest,
  KsqVariant,
  SaveKsqTestRequest,
} from '../types';
import { KSQ_LETTERS, KSQ_MAX_CLOSED, KSQ_MAX_OPEN, KSQ_PRESETS, normalize } from './ksq';

export const emptyOpenQuestion = (): KsqOpenQuestion => ({ sual: '', meyar: '', cavab: '' });

export function emptyDraft(): SaveKsqTestRequest {
  const preset = KSQ_PRESETS[0];
  return {
    name: '',
    closedPoints: [...preset.closed],
    openPoints: [...preset.open],
    keyA: normalize([], preset.closed.length, null),
    keyB: normalize([], preset.closed.length, null),
    closedStandards: normalize([], preset.closed.length, ''),
    openStandards: normalize([], preset.open.length, ''),
    openQuestions: preset.open.map(emptyOpenQuestion),
    fenn: '',
    ksqNo: '',
  };
}

export function toDraft(test: KsqTest): SaveKsqTestRequest {
  return {
    name: test.name,
    closedPoints: [...test.closedPoints],
    openPoints: [...test.openPoints],
    keyA: [...test.keyA],
    keyB: [...test.keyB],
    closedStandards: [...test.closedStandards],
    openStandards: [...test.openStandards],
    openQuestions: test.openQuestions.map((q) => ({ ...q })),
    fenn: test.fenn,
    ksqNo: test.ksqNo,
  };
}

export function toLetter(value: unknown): KsqLetter | null {
  const letter = String(value ?? '').trim().toUpperCase();
  return (KSQ_LETTERS as string[]).includes(letter) ? (letter as KsqLetter) : null;
}

/** Açarın bütün siyahılarını yeni sual sayına gətirir (artifaktdakı `resize`). */
export function resizeDraft(draft: SaveKsqTestRequest, closed: number, open: number): SaveKsqTestRequest {
  const lastClosed = draft.closedPoints[draft.closedPoints.length - 1] ?? 6;
  return {
    ...draft,
    closedPoints: normalize(draft.closedPoints, closed, lastClosed),
    openPoints: normalize(draft.openPoints, open, 10),
    keyA: normalize(draft.keyA, closed, null),
    keyB: normalize(draft.keyB, closed, null),
    closedStandards: normalize(draft.closedStandards, closed, ''),
    openStandards: normalize(draft.openStandards, open, ''),
    openQuestions: normalize(draft.openQuestions, open, emptyOpenQuestion()).map((q) => ({ ...q })),
  };
}

export interface AppliedKey {
  draft: SaveKsqTestRequest;
  variant: KsqVariant;
  filled: number;
  total: number;
  /** AI-ın əmin olmadığı və ya cavab tapmadığı suallar (0-dan indeks). */
  doubt: number[];
}

/**
 * AI-ın tapdığı bir variantı açara tətbiq edir — artifaktdakı `applyKeyResult` ilə eyni qayda:
 * sual sayı, ballar (hamısı göstərilibsə), cavablar, standartlar, açıq sualın mətni/meyarı/həlli, testin adı.
 */
export function applyKeyVariant(
  current: SaveKsqTestRequest,
  result: KsqAiKeyVariant,
  fallbackVariant: KsqVariant,
  /** true — AI meyarı qəbul edilmir (sual vərəqini həll edəndə meyar yalnız müəllimdən gəlir). */
  ignoreCriteria = false,
): AppliedKey | null {
  const closedList = (Array.isArray(result.qapali) ? result.qapali : [])
    .filter((q) => q && Number(q.n) > 0)
    .sort((a, b) => Number(a.n) - Number(b.n));
  if (closedList.length === 0) return null;

  const closedCount = Math.min(KSQ_MAX_CLOSED, Math.max(...closedList.map((q) => Number(q.n))));
  const openList = (Array.isArray(result.aciq) ? result.aciq : [])
    .filter((q) => q && Number(q.n) > 0)
    .slice(0, KSQ_MAX_OPEN);
  const variant: KsqVariant = result.variant === 'A' || result.variant === 'B' ? result.variant : fallbackVariant;

  let draft = current;
  if (draft.closedPoints.length !== closedCount || draft.openPoints.length !== openList.length) {
    draft = resizeDraft(draft, closedCount, openList.length);
  } else {
    draft = { ...draft, openQuestions: draft.openQuestions.map((q) => ({ ...q })) };
  }

  const byNumber = new Map(closedList.map((q) => [Number(q.n), q]));

  const closedPoints = draft.closedPoints.map((_, i) => Number(byNumber.get(i + 1)?.bal));
  if (closedPoints.every((b) => Number.isFinite(b) && b >= 0)) draft.closedPoints = closedPoints.map(Math.round);

  const openPoints = openList.map((q) => Number(q.bal));
  if (openPoints.length && openPoints.every((b) => Number.isFinite(b) && b >= 0)) {
    draft.openPoints = openPoints.map(Math.round);
  }

  const key = draft.closedPoints.map((_, i) => toLetter(byNumber.get(i + 1)?.cavab));
  if (variant === 'A') draft.keyA = key;
  else draft.keyB = key;

  const closedStd = draft.closedPoints.map((_, i) => String(byNumber.get(i + 1)?.standart ?? '').trim());
  if (closedStd.some(Boolean)) {
    draft.closedStandards = closedStd.map((s, i) => s || draft.closedStandards[i] || '');
  }

  const openStd = openList.map((q) => String(q.standart ?? '').trim());
  if (openStd.some(Boolean)) {
    draft.openStandards = draft.openPoints.map((_, j) => openStd[j] || draft.openStandards[j] || '');
  }

  openList.forEach((q, j) => {
    const target = draft.openQuestions[j];
    if (!target) return;
    // Meyar AI tərəfindən heç vaxt uydurulmur: yalnız sənəddə çap olunub köçürülənsə qəbul edilir.
    const fields = ignoreCriteria ? (['sual', 'cavab'] as const) : (['sual', 'meyar', 'cavab'] as const);
    fields.forEach((field) => {
      const text = String(q[field] ?? '').trim();
      if (text) target[field] = text;
    });
  });

  if (!draft.name.trim() && result.ad) draft.name = String(result.ad).trim().slice(0, 80);

  const doubt = closedList
    .filter((q) => (q.eminlik && q.eminlik !== 'yüksək') || !toLetter(q.cavab))
    .map((q) => Number(q.n) - 1)
    .filter((i) => i < closedCount);

  return { draft, variant, filled: key.filter(Boolean).length, total: closedCount, doubt };
}

/** Meyar mətnindəki "6 bal" kimi ifadələrin cəmi — sualın maksimumu ilə müqayisə üçün. */
export function criteriaSum(meyar: string): number {
  return (meyar.match(/(\d+(?:[.,]\d+)?)\s*bal/gi) ?? []).reduce(
    (total, part) => total + parseFloat(part.replace(',', '.')),
    0,
  );
}
