import { api, API_BASE } from './client';
import type {
  AdminCertificate,
  Certificate,
  CertificateSeal,
  CertificateVerifyResult,
  TrainingCertificateText,
} from '../types';

export type SealKind = 'stamp' | 'signature';

/**
 * Sertifikat sənədinin publik linki — token tələb etmir, ona görə birbaşa
 * `<a href>` / `<img src>` kimi işlədilə bilər (cavab fayl axınıdır, JSON deyil).
 */
export function certificateDocumentUrl(code: string, format: 'png' | 'pdf' = 'png') {
  const path = `${API_BASE}/certificates/${encodeURIComponent(code)}/download`;
  return format === 'pdf' ? `${path}?format=pdf` : path;
}

export const certificatesApi = {
  async mine() {
    const { data } = await api.get<Certificate[]>('/certificates/mine');
    return data;
  },

  /** Publik — token tələb etmir. Kod tapılmasa da 200 + isValid:false qaytarır. */
  async verify(code: string) {
    const { data } = await api.get<CertificateVerifyResult>(
      `/certificates/verify/${encodeURIComponent(code)}`,
    );
    return data;
  },

  /** E-poçt ilə verilməsi tövsiyə olunur — eyni adlı hesablar qarışmasın. */
  async issue(who: string, trainingId: string) {
    const byEmail = who.includes('@');
    const { data } = await api.post<Certificate>('/certificates/issue', {
      userFullName: byEmail ? '' : who,
      userEmail: byEmail ? who : null,
      trainingId,
    });
    return data;
  },

  /* Aşağıdakılar yalnız Admin. */
  async all() {
    const { data } = await api.get<AdminCertificate[]>('/certificates/admin/all');
    return data;
  },
  async seal() {
    const { data } = await api.get<CertificateSeal>('/certificates/admin/seal');
    return data;
  },
  /** Fonsuz PNG, ən çox 2 MB. Şəkil repoya yox, qapalı bazaya gedir. */
  async uploadSeal(kind: SealKind, file: File) {
    const form = new FormData();
    form.append('file', file);
    const { data } = await api.post<CertificateSeal>(`/certificates/admin/seal/${kind}`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  async removeSeal(kind: SealKind) {
    const { data } = await api.delete<CertificateSeal>(`/certificates/admin/seal/${kind}`);
    return data;
  },
  async trainingText(trainingId: string) {
    const { data } = await api.get<TrainingCertificateText>(`/certificates/admin/trainings/${trainingId}/text`);
    return data;
  },
  async saveTrainingText(trainingId: string, text: string | null) {
    const { data } = await api.put<TrainingCertificateText>(`/certificates/admin/trainings/${trainingId}/text`, { text });
    return data;
  },
  /** Nümunə şəkli — mətn saxlanmır. */
  async preview(trainingId: string, text: string | null) {
    const { data } = await api.post<Blob>(
      `/certificates/admin/trainings/${trainingId}/preview`,
      { text },
      { responseType: 'blob' },
    );
    return data;
  },
};
