import { api } from './client';
import { compressPoster } from '../lib/posterImage';
import type { Book, BookOrder, SaveBookRequest } from '../types';

export const booksApi = {
  async list() {
    const { data } = await api.get<Book[]>('/books');
    return data;
  },
  async get(id: string) {
    const { data } = await api.get<Book>(`/books/${id}`);
    return data;
  },

  /* Aşağıdakılar yalnız Admin. */
  async all() {
    const { data } = await api.get<Book[]>('/admin/books');
    return data;
  },
  async create(payload: SaveBookRequest) {
    const { data } = await api.post<Book>('/admin/books', payload);
    return data;
  },
  async update(id: string, payload: SaveBookRequest) {
    const { data } = await api.put<Book>(`/admin/books/${id}`, payload);
    return data;
  },
  async remove(id: string) {
    await api.delete(`/admin/books/${id}`);
  },
  /** Üz qabığı (jpg, png, webp; maks. 5 MB). */
  async uploadCover(id: string, file: File) {
    const form = new FormData();
    form.append('file', await compressPoster(file));
    const { data } = await api.post<Book>(`/admin/books/${id}/cover`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  async removeCover(id: string) {
    const { data } = await api.delete<Book>(`/admin/books/${id}/cover`);
    return data;
  },
  /** Ödənilmiş kitab sifarişləri: əvvəl göndərilməyənlər. */
  async orders() {
    const { data } = await api.get<BookOrder[]>('/admin/book-orders');
    return data;
  },
  async markShipped(orderId: string, trackingCode: string | null) {
    const { data } = await api.put<BookOrder>(`/admin/book-orders/${orderId}/shipped`, { trackingCode });
    return data;
  },
  async undoShipped(orderId: string) {
    const { data } = await api.delete<BookOrder>(`/admin/book-orders/${orderId}/shipped`);
    return data;
  },
};
