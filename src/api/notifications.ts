import { api } from './client';
import type { SellerStatus, UserNotification } from '../types';

export const notificationsApi = {
  /** Son 50 bildiriş, ən yenisi birinci. */
  async list() {
    const { data } = await api.get<UserNotification[]>('/notifications');
    return data;
  },

  async unreadCount() {
    const { data } = await api.get<{ count: number }>('/notifications/unread-count');
    return data.count;
  },

  async markAllRead() {
    await api.post('/notifications/read');
  },

  /** Admin → istifadəçi: sayt bildirişi və e-poçt. */
  async sendMessage(userId: string, text: string) {
    await api.post(`/admin/users/${userId}/message`, { text });
  },

  /** Admin → müəllim: ödənişli satış üçün ixtisas sənədi istəyir (24 saatda bir dəfə). */
  async requestVerification(userId: string) {
    const { data } = await api.post<SellerStatus>(`/admin/users/${userId}/request-verification`);
    return data;
  },

  async sellerStatuses() {
    const { data } = await api.get<SellerStatus[]>('/admin/seller-statuses');
    return data;
  },
};
