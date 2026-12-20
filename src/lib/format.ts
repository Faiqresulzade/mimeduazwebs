import { MONTHS } from './trainingDates';
import type { ResourceType, TrainingFormat } from '../types';

/** Min ayırıcısı ilə: 1240 → "1 240" */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat('az-AZ').format(value).replace(/ /g, ' ');
}

/** Qiymət: 120 → "120 ₼", 35.5 → "35,5 ₼" */
export function formatPrice(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const text = Number.isInteger(rounded)
    ? formatNumber(rounded)
    : formatNumber(rounded).replace('.', ',');
  return `${text} ₼`;
}

/** "+994501234567" → "+994 50 123 45 67" (Excel də boşluqlu nömrəni rəqəmə çevirmir). */
export function formatPhone(phone: string): string {
  const match = /^\+994(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(phone);
  return match ? `+994 ${match.slice(1).join(' ')}` : phone.replace(/^(\+\d{2,3})(\d+)$/, '$1 $2');
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  // Ay adı əl ilə yazılır: Chrome-da Azərbaycan dili yoxdur və "2026 M12 20" göstərirdi.
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${formatDate(iso)}, ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** "Nigar Əliyeva" → "NƏ" */
export function initials(fullName: string | null | undefined): string {
  if (!fullName) return '?';
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export const resourceTypeLabels: Record<ResourceType, string> = {
  WorkSheet: 'İş vərəqi',
  Presentation: 'Təqdimat',
  Test: 'Test',
  MethodGuide: 'Metodik vəsait',
  Video: 'Video dərs',
  ExternalLink: 'Xarici link',
};

export const trainingFormatLabels: Record<TrainingFormat, string> = {
  Live: 'Canlı',
  Online: 'Onlayn',
  Video: 'Video',
  Hybrid: 'Hibrid',
};

export const trainingFormatClasses: Record<TrainingFormat, string> = {
  Live: 'bg-live-bg text-live-text',
  Online: 'bg-online-bg text-online-text',
  Video: 'bg-video-bg text-video-text',
  Hybrid: 'bg-paid-bg text-paid-text',
};

export function resourceTypeLabel(type: ResourceType): string {
  return resourceTypeLabels[type] ?? type;
}

export function trainingFormatLabel(format: TrainingFormat): string {
  return trainingFormatLabels[format] ?? format;
}
