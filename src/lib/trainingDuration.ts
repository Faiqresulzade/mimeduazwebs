import type { Training } from '../types';

/** Başlama–bitmə tarixlərinə görə gün sayı (hər ikisi daxil). Tarix yoxdursa null. */
export function daysBetween(startDate?: string | null, endDate?: string | null): number | null {
  if (!startDate) return null;
  if (!endDate) return 1;
  const days = (Date.parse(endDate) - Date.parse(startDate)) / 86_400_000 + 1;
  return Number.isFinite(days) && days >= 1 ? Math.round(days) : null;
}

/** "5 gün 10 saat" → 5. Gün yazılmayıbsa (məs. "18 dərs") null. */
export function daysFromLabel(label: string): number | null {
  const match = /(\d+)\s*gün/i.exec(label);
  return match ? Number(match[1]) : null;
}

export function buildDurationLabel(days: number, hours: number): string {
  return `${days} gün · ${hours} saat`;
}

/** Gün və ümumi saat bir yerdə: "5 gün · 10 saat". Saat iki dəfə yazılmır. */
export function trainingDuration({
  metaLabel,
  durationHours,
}: Pick<Training, 'metaLabel' | 'durationHours'>): string {
  const days = daysFromLabel(metaLabel);
  if (days) return buildDurationLabel(days, durationHours);
  return /saat/i.test(metaLabel) ? metaLabel : `${metaLabel} · ${durationHours} saat`;
}
