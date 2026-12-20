import { api } from './client';
import type { AdminTeacherVerification, TeacherDocumentType, TeacherVerification } from '../types';

export const verificationApi = {
  /** Öz müraciətim — göndərilməyibsə null (204). */
  async mine() {
    const response = await api.get<TeacherVerification | ''>('/verification/mine');
    return response.status === 204 || !response.data ? null : response.data;
  },

  async submit(input: {
    fullName: string;
    subject: string;
    school: string;
    note: string;
    documentType: TeacherDocumentType;
    file: File;
  }) {
    const form = new FormData();
    form.append('FullName', input.fullName);
    form.append('Subject', input.subject);
    form.append('School', input.school);
    form.append('Note', input.note);
    form.append('DocumentType', input.documentType);
    form.append('file', input.file);
    const { data } = await api.post<TeacherVerification>('/verification', form);
    return data;
  },

  async adminList() {
    const { data } = await api.get<AdminTeacherVerification[]>('/admin/verifications');
    return data;
  },

  /** Sənəd açıq ünvandan verilmir — yalnız admin girişi ilə oxunur. */
  async adminDocument(id: string) {
    const { data } = await api.get<Blob>(`/admin/verifications/${id}/file`, { responseType: 'blob' });
    return data;
  },

  async adminApprove(id: string) {
    const { data } = await api.post<AdminTeacherVerification>(`/admin/verifications/${id}/approve`);
    return data;
  },

  /** İkinci ixtisas fənləri. */
  async adminSubjects(id: string, extraSubjects: string[]) {
    const { data } = await api.put<AdminTeacherVerification>(`/admin/verifications/${id}/subjects`, { extraSubjects });
    return data;
  },

  /** Video zəng qeydi — onsuz müəllim qovluğu açılmır. */
  async adminVideoCheck(id: string, done: boolean) {
    const { data } = await api.put<AdminTeacherVerification>(`/admin/verifications/${id}/video-check`, { done });
    return data;
  },

  async adminReject(id: string, reason: string) {
    const { data } = await api.post<AdminTeacherVerification>(`/admin/verifications/${id}/reject`, { reason });
    return data;
  },
};
