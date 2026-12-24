import type { Training } from '../types';

export const MONTHS = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr',
];

type Dated = Pick<Training, 'startDate' | 'endDate'>;

/** "2026-12-22" → gün sayı (saat qurşağından asılı deyil). */
function toDay(value: string): number {
  const [year, month, day] = value.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

/** Bakı vaxtı ilə bugünkü gün. */
function today(): number {
  return Math.floor((Date.now() + 4 * 3_600_000) / 86_400_000);
}

/**
 * Keçirilmiş təlimin satışda qalan videoyazısı. Keçirilmə tarixi müəllimə göstərilmir —
 * təlimin bitdiyini düşünməsin; tarixi yalnız admin panelində görünür.
 */
export function isRecording({ format, startDate }: Pick<Training, 'format' | 'startDate'>): boolean {
  return format === 'Video' && !!startDate && toDay(startDate) <= today();
}

/** Müəllimə göstərilən tarix. Tarix yoxdursa və ya təlim artıq videoyazıdırsa null. */
export function trainingDateLabel(training: Dated & Pick<Training, 'format'>): string | null {
  return isRecording(training) ? null : heldDateLabel(training);
}

/** "22–23 dekabr", "30 dekabr – 2 yanvar", "22 dekabr". Videoyazıda da qaytarır — yalnız admin üçün. */
export function heldDateLabel({ startDate, endDate }: Dated): string | null {
  if (!startDate) return null;
  const [, startMonth, startDay] = startDate.split('-').map(Number);
  if (!endDate || endDate === startDate) return `${startDay} ${MONTHS[startMonth - 1]}`;

  const [, endMonth, endDay] = endDate.split('-').map(Number);
  return startMonth === endMonth
    ? `${startDay}–${endDay} ${MONTHS[startMonth - 1]}`
    : `${startDay} ${MONTHS[startMonth - 1]} – ${endDay} ${MONTHS[endMonth - 1]}`;
}

export function isTrainingOver({ startDate, endDate }: Dated): boolean {
  const last = endDate ?? startDate;
  return !!last && toDay(last) < today();
}

/** "2 gün qalıb", "Sabah başlayır", "Bu gün başlayır", "Davam edir". Uzaqdırsa və ya bitibsə null. */
export function trainingCountdown(training: Dated & Pick<Training, 'format'>): string | null {
  if (!training.startDate || isTrainingOver(training) || isRecording(training)) return null;
  const left = toDay(training.startDate) - today();
  if (left < 0) return 'Davam edir';
  if (left === 0) return 'Bu gün başlayır';
  if (left === 1) return 'Sabah başlayır';
  return left <= 30 ? `${left} gün qalıb` : null;
}
