import type { FileResourceType, LinkResourceType, ResourceType, TeacherDocumentType } from '../types';

export const SUBJECTS = [
  'İbtidai sinif',
  'Riyaziyyat',
  'Az. dili',
  'Ədəbiyyat',
  'Kimya',
  'Fizika',
  'Biologiya',
  'Coğrafiya',
  'Azərbaycan tarixi',
  'Ümumi tarix',
  'İnformatika',
  'Təbiət',
  'Həyat bilgisi',
  'İngilis dili',
  'Rus dili',
  'Alman dili',
  'Fransız dili',
  'Texnologiya',
  'Təsviri incəsənət',
  'Musiqi',
  'Fiziki tərbiyə',
  'Çağırışaqədərki hazırlıq',
  'STEAM',
] as const;

/** Bazada və mobil tətbiqdə «Az. dili» saxlanılır, ekranda tam adı göstərilir. */
export function subjectLabel(subject: string): string {
  return subject === 'Az. dili' ? 'Azərbaycan dili' : subject;
}

export const GRADES = Array.from({ length: 11 }, (_, i) => i + 1);

/** Fayl yüklənən tiplər — `POST /resources` (multipart). */
export const FILE_RESOURCE_TYPE_OPTIONS: { value: FileResourceType; label: string }[] = [
  { value: 'WorkSheet', label: 'İş vərəqi' },
  { value: 'Presentation', label: 'Təqdimat' },
  { value: 'Test', label: 'Test / KSQ' },
  { value: 'MethodGuide', label: 'Metodik vəsait' },
];

/** Link saxlanan tiplər — `POST /resources/link` (JSON). */
export const LINK_RESOURCE_TYPE_OPTIONS: { value: LinkResourceType; label: string }[] = [
  { value: 'Video', label: 'Video dərs' },
  { value: 'ExternalLink', label: 'Xarici link' },
];

export const RESOURCE_TYPE_OPTIONS: { value: ResourceType; label: string }[] = [
  ...FILE_RESOURCE_TYPE_OPTIONS,
  ...LINK_RESOURCE_TYPE_OPTIONS,
];

/** Yeni ödənişli materialın qiymət həddi (₼) — backend `ResourcePriceLimits` ilə eynidir. */
export const RESOURCE_PRICE_MIN = 0.5;
export const RESOURCE_PRICE_MAX: Record<ResourceType, number> = {
  Test: 1.5,
  WorkSheet: 1.5,
  Presentation: 3,
  MethodGuide: 5,
  Video: 5,
  ExternalLink: 5,
};

/** Şifrə qaydaları backend Identity konfiqurasiyası ilə eyni olmalıdır. */
export const PASSWORD_MIN_LENGTH = 8;

export const ALL_FILTER = 'Hamısı';
export const ALL_GRADES = 'Bütün siniflər';

export const MAX_UPLOAD_MB = 25;
export const ACCEPTED_UPLOAD_TYPES = '.pdf,.docx,.pptx';

/** Müəllim təsdiqi üçün qəbul olunan sənədlər. */
export const TEACHER_DOCUMENT_OPTIONS: { value: TeacherDocumentType; label: string }[] = [
  { value: 'Diploma', label: 'Diplom' },
  { value: 'Certificate', label: 'Sertifikat' },
  { value: 'Employment', label: 'İş yerindən arayış' },
];
