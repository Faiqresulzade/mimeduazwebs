import { api, ApiError } from './client';
import { compressPoster } from '../lib/posterImage';
import type {
  AdminFolder,
  FolderLibrary,
  FolderMembers,
  SaveFolderRequest,
  TeacherFolder,
  TraceResult,
} from '../types';

export const foldersApi = {
  async list() {
    const { data } = await api.get<TeacherFolder[]>('/folders');
    return data;
  },
  /** Aldığım qovluqlar — müddəti bitənlər də. */
  async mine() {
    const { data } = await api.get<TeacherFolder[]>('/folders/mine');
    return data;
  },
  async get(id: string) {
    const { data } = await api.get<TeacherFolder>(`/folders/${id}`);
    return data;
  },
  /** Drive girişi veriləcək Google hesabı. */
  async setDriveEmail(id: string, email: string) {
    const { data } = await api.put<TeacherFolder>(`/folders/${id}/drive-email`, { email });
    return data;
  },

  /** Qovluğun sənədləri; parent boşdursa kök. */
  async library(id: string, parent?: string) {
    const { data } = await api.get<FolderLibrary>(`/folders/${id}/library`, { params: parent ? { parent } : {} });
    return data;
  },
  /** Müəllimin gizli izi olan nüsxə. */
  async downloadFile(id: string, fileId: string, format: string) {
    const response = await api.get<Blob>(`/folders/${id}/library/${encodeURIComponent(fileId)}/download`, {
      params: { format },
      responseType: 'blob',
      timeout: 180000,
      // Xəta cavabı da blob gəlir — mesajı özümüz oxuyuruq.
      validateStatus: () => true,
    });
    if (response.status >= 200 && response.status < 300) return response.data;
    let message = 'Fayl endirilmədi.';
    try {
      message = (JSON.parse(await response.data.text()) as { message?: string }).message ?? message;
    } catch {
      /* JSON deyil */
    }
    throw new ApiError(response.status, message);
  },

  /* Aşağıdakılar yalnız Admin. */
  async libraryStatus() {
    const { data } = await api.get<{ configured: boolean; serviceAccountEmail: string | null }>(
      '/admin/folders/library-status',
    );
    return data;
  },
  /** Yayılmış sənəd kimin nüsxəsidir. */
  async trace(file: File) {
    const form = new FormData();
    form.append('file', file);
    const { data } = await api.post<TraceResult>('/admin/folders/trace', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
    return data;
  },
  async traceText(text: string) {
    const { data } = await api.post<TraceResult>('/admin/folders/trace-text', { text });
    return data;
  },
  async all() {
    const { data } = await api.get<AdminFolder[]>('/admin/folders');
    return data;
  },
  async create(payload: SaveFolderRequest) {
    const { data } = await api.post<AdminFolder>('/admin/folders', payload);
    return data;
  },
  async update(id: string, payload: SaveFolderRequest) {
    const { data } = await api.put<AdminFolder>(`/admin/folders/${id}`, payload);
    return data;
  },
  async remove(id: string) {
    await api.delete(`/admin/folders/${id}`);
  },
  /** Poster şəkli (jpg, png, webp; maks. 5 MB). */
  async uploadPoster(id: string, file: File) {
    const form = new FormData();
    form.append('file', await compressPoster(file));
    const { data } = await api.post<AdminFolder>(`/admin/folders/${id}/poster`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  async removePoster(id: string) {
    const { data } = await api.delete<AdminFolder>(`/admin/folders/${id}/poster`);
    return data;
  },
  async members(id: string) {
    const { data } = await api.get<FolderMembers>(`/admin/folders/${id}/members`);
    return data;
  },
  async grant(id: string, email: string, days: number) {
    const { data } = await api.post<FolderMembers>(`/admin/folders/${id}/members`, { email, days });
    return data;
  },
  async removeMember(id: string, membershipId: string) {
    await api.delete(`/admin/folders/${id}/members/${membershipId}`);
  },
};
