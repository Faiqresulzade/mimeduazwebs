import type {
  KsqAiClassStudent,
  KsqLetter,
  KsqVariant,
  SaveKsqResultRequest,
  SaveKsqTestRequest,
} from '../types';
import { computeScore, keyReady, normalize, scoreFromWrong, variantKey } from './ksq';
import { toLetter } from './ksqAi';

/** Hazır nəticə siyahısında bir şagird (hələ saxlanmayıb). */
export interface ManualRow {
  id: string;
  ad: string;
  variant: KsqVariant;
  /** Səhv qapalı sualların nömrələri. `letters` verilibsə istifadə olunmur. */
  wrong: number[];
  /** Şagirdin cavabları sıra ilə ("ABD-C", tire — boş). null — səhv nömrələri ilə yazılır. */
  letters: string | null;
  aciq: (number | null)[];
  /** Şəkildə iki cür oxuna bilən nömrələr. */
  doubts: { n: number; other: number | null }[];
  /** Şəkildə yalnız ümumi bal və ya düz cavab sayı var — sualları müəllim özü qeyd etməlidir. */
  missing: boolean;
}

let counter = 0;

export function newRow(openCount: number, patch: Partial<ManualRow> = {}): ManualRow {
  counter += 1;
  return {
    id: `m${counter}`,
    ad: '',
    variant: 'A',
    wrong: [],
    letters: null,
    aciq: normalize<number | null>([], openCount, null),
    doubts: [],
    missing: false,
    ...patch,
  };
}

/** Heç nə yazılmamış sətir — saxlayanda nəzərə alınmır. */
export function isEmptyRow(row: ManualRow): boolean {
  return !row.ad.trim() && !row.wrong.length && !row.letters && row.aciq.every((v) => v === null);
}

/** Yazılan mətndən yalnız A–E və tire qalır. */
export function cleanLetters(raw: string, count: number): string {
  return raw
    .toUpperCase()
    .replace(/[–—_]/g, '-')
    .replace(/[^A-E-]/g, '')
    .slice(0, count);
}

export function lettersToAnswers(letters: string, count: number): (KsqLetter | null)[] {
  return normalize(letters.split('').map(toLetter), count, null);
}

type Draft = Pick<SaveKsqTestRequest, 'closedPoints' | 'openPoints' | 'keyA' | 'keyB'>;

export interface RowScore {
  bal: number;
  wrong: number[];
  /** Hərflər yazılıb, amma bu variantın düzgün cavabları yoxdur — bal hesablana bilmir. */
  needsKey: boolean;
}

export function rowScore(row: ManualRow, draft: Draft): RowScore {
  if (row.letters === null) {
    return { bal: scoreFromWrong(draft.closedPoints, draft.openPoints, row.wrong, row.aciq), wrong: row.wrong, needsKey: false };
  }
  const key = variantKey(draft, row.variant);
  const count = draft.closedPoints.length;
  if (!keyReady(key, count)) return { bal: 0, wrong: [], needsKey: true };
  const score = computeScore(draft.closedPoints, draft.openPoints, key, lettersToAnswers(row.letters, count), row.aciq);
  return { bal: score.bal, wrong: score.sehv, needsKey: false };
}

export function rowRequest(row: ManualRow, draft: Draft, testId: string, sinif: string): SaveKsqResultRequest {
  const base = { testId, sinif, ad: row.ad.trim(), variant: row.variant, kod: '', aciq: row.aciq };
  return row.letters === null
    ? { ...base, cavablar: [], sehv: row.wrong }
    : { ...base, cavablar: lettersToAnswers(row.letters, draft.closedPoints.length) };
}

function numbers(list: unknown, max: number): number[] | null {
  if (!Array.isArray(list)) return null;
  const valid = list.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= max);
  return [...new Set(valid)].sort((a, b) => a - b);
}

/** AI-ın oxuduğu şagirdi sətrə çevirir. Hər sahə yoxlanılır — modelin cavabına güvənilmir. */
export function rowFromAi(student: KsqAiClassStudent, closedPoints: number[], openPoints: number[]): ManualRow {
  const closed = closedPoints.length;
  const wrong = numbers(student.sehv, closed);
  const right = numbers(student.duz, closed);
  const letters = Array.isArray(student.cavablar)
    ? normalize(student.cavablar.map(toLetter), closed, null)
        .map((l) => l ?? '-')
        .join('')
    : null;
  const hasLetters = letters !== null && /[A-E]/.test(letters);

  const fromRight = right && right.length ? closedPoints.map((_, i) => i + 1).filter((n) => !right.includes(n)) : null;
  // Düz nömrələr siyahısında şübhə "səhv" siyahısına çevrilə bilmir — sadəcə yoxlamaq istənir.
  const useWrong = wrong !== null;

  const doubts = (Array.isArray(student.supheli) ? student.supheli : [])
    .map((d) => ({ n: Number(d?.n), other: d?.ola_biler == null ? null : Number(d.ola_biler) }))
    .filter((d) => Number.isInteger(d.n) && d.n >= 1 && d.n <= closed)
    .map((d) => ({
      n: d.n,
      other: useWrong && d.other !== null && Number.isInteger(d.other) && d.other >= 1 && d.other <= closed && d.other !== d.n ? d.other : null,
    }));

  return newRow(openPoints.length, {
    ad: String(student.ad ?? '').trim().slice(0, 200),
    variant: student.variant === 'B' ? 'B' : 'A',
    wrong: hasLetters ? [] : (wrong ?? fromRight ?? []),
    letters: hasLetters ? letters : null,
    aciq: openPoints.map((max, j) => {
      const raw = Array.isArray(student.aciq) ? student.aciq[j] : null;
      const value = raw === null || raw === undefined ? NaN : Number(raw);
      return Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : null;
    }),
    doubts,
    missing: !hasLetters && wrong === null && fromRight === null,
  });
}
