import { api } from './client';
import type { CreateExamRequest } from '../types';
import type { Cabinet, CabinetImport, CabinetMember, CabinetSummary, SaveCabinetLesson } from '../types/cabinet';

type SaveCabinet = { name: string; isOpen: boolean; meetUrl: string | null };

/** Hazırlıq qrupunun kabineti. Siyahı müəllimə yalnız öz açıq qruplarını verir, adminə hamısını. */
export const cabinetsApi = {
  async list() {
    const { data } = await api.get<CabinetSummary[]>('/cabinets');
    return data;
  },

  async get(id: string) {
    const { data } = await api.get<Cabinet>(`/cabinets/${id}`);
    return data;
  },

  async create(payload: SaveCabinet) {
    const { data } = await api.post<Cabinet>('/cabinets', payload);
    return data;
  },

  async update(id: string, payload: SaveCabinet) {
    const { data } = await api.put<Cabinet>(`/cabinets/${id}`, payload);
    return data;
  },

  async saveLessons(id: string, lessons: SaveCabinetLesson[]) {
    const { data } = await api.put<Cabinet>(`/cabinets/${id}/lessons`, { lessons });
    return data;
  },

  async setExam(id: string, lessonId: string, exam: CreateExamRequest) {
    const { data } = await api.post<Cabinet>(`/cabinets/${id}/lessons/${lessonId}/exam`, exam);
    return data;
  },

  /** Drive qovluğundakı yeni sınaqları dərslərə indi bağlayır (server bunu 15 dəqiqədən bir özü də edir). */
  async importExams() {
    const { data } = await api.post<CabinetImport>('/cabinets/exams/import');
    return data;
  },

  /** İştirakçı yazıbsa 409. */
  async removeExam(id: string, lessonId: string) {
    const { data } = await api.delete<Cabinet>(`/cabinets/${id}/lessons/${lessonId}/exam`);
    return data;
  },

  async members(id: string) {
    const { data } = await api.get<CabinetMember[]>(`/cabinets/${id}/members`);
    return data;
  },

  async addMember(id: string, email: string) {
    const { data } = await api.post<CabinetMember[]>(`/cabinets/${id}/members`, { email });
    return data;
  },

  async removeMember(id: string, memberId: string) {
    await api.delete(`/cabinets/${id}/members/${memberId}`);
  },
};
