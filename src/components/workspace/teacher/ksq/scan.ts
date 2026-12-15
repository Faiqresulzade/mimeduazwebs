import type { KsqLetter, KsqVariant } from '../../../../types';

export type ScanStatus = 'waiting' | 'processing' | 'done' | 'error';

/** Açıq sualın AI ilə meyara görə yoxlanması. */
export interface OpenCheck {
  status: 'run' | 'done' | 'nf' | 'err';
  bal?: number;
  eminlik?: string;
  oxunan?: string;
  qeyd?: string;
  err?: string;
  items?: { meyar: string; bal: number; max: number; izah: string }[];
  /** Müəllim AI-ın balını əl ilə dəyişib. */
  manual?: boolean;
}

/** Yoxla siyahısındakı bir kart. Şəkil yalnız brauzerdə qalır (önizləmə üçün). */
export interface Scan {
  id: string;
  /** null — kart əllə daxil edilib (şəkilsiz). */
  file: File | null;
  previewUrl: string;
  status: ScanStatus;
  error: string | null;
  ad: string;
  variant: KsqVariant;
  kod: string;
  cavablar: (KsqLetter | null)[];
  /** Şagird bu sualı boş buraxıb (0 bal, şübhəli deyil). */
  blank: boolean[];
  /** Açıq suallara bal (müəllimin yazdığı, kartda oxunan və ya AI-ın verdiyi). */
  aciq: (number | null)[];
  /** AI-ın açıq sual yoxlaması (sual üzrə). */
  checks: (OpenCheck | null)[];
  /** Açıq sualın cavabı başqa səhifədədirsə — əlavə şəkillər. */
  extra: File[];
  unsure: number[];
  eminlik: string | null;
  qeyd: string | null;
  saved: boolean;
  saving: boolean;
  expanded: boolean;
  /** Kartın yazılacağı sinif — kart əlavə olunanda götürülür, sonra sinif dəyişsə də qalır. */
  sinif?: string;
  /** Ad boşdur — "Adsız saxla" təsdiqi gözlənilir. */
  askName?: boolean;
}

/** Eyni anda neçə şəkil oxunur. Limit dəqiqədə 20 olduğu üçün 2 kifayətdir. */
export const SCAN_CONCURRENCY = 2;

export function hasAnyAnswer(scan: Scan) {
  return scan.cavablar.some((c) => c !== null) || scan.aciq.some((a) => a !== null) || scan.blank.some(Boolean);
}

export function gradingInProgress(scan: Scan) {
  return scan.checks.some((c) => c?.status === 'run');
}
