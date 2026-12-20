import { api } from './client';
import type { AdminFolder, FolderMembers, SaveFolderRequest, TeacherFolder } from '../types';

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

  /* Aşağıdakılar yalnız Admin. */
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
