import { api } from './client';
import type {
  AccountType,
  AiQuota,
  AiLimits,
  AiUsageSummary,
  AdminDashboard,
  AdminUser,
  ExamDetail,
  ExamOrigin,
  ExamReport,
  ExamSalePermission,
  Order,
  PagedResult,
  RequestLog,
  RequestLogQuery,
  ResourceDetail,
  SalesSummary,
} from '../types';

export const adminApi = {
  /** AI xərci: bu gün / həftə / ay, müəllimlər üzrə istifadə və limitlər. */
  async aiUsage() {
    const { data } = await api.get<AiUsageSummary>('/admin/ai-usage');
    return data;
  },

  /** Ümumi AI limitləri və aylıq xərc həddi — yenilənmiş icmal qayıdır. */
  async updateAiLimits(payload: AiLimits) {
    const { data } = await api.put<AiUsageSummary>('/admin/ai-usage/limits', payload);
    return data;
  },

  /** Müəllim ↔ şagird. İstifadəçiyə bildiriş gedir. */
  async setAccountType(userId: string, accountType: AccountType) {
    await api.put(`/admin/users/${userId}/account-type`, { accountType });
  },

  /** Şifrəsini unutmuş istifadəçi üçün 24 saatlıq birdəfəlik kod. */
  async passwordReset(userId: string) {
    const { data } = await api.post<{ resetToken: string; expiresAt: string }>(
      `/admin/users/${userId}/password-reset`,
    );
    return data;
  },

  /** Müəllimə əlavə AI limiti (aylıq funksiyada yalnız bu ay, ümumidə daimi). */
  async grantAiQuota(payload: { email: string; feature: string; amount: number; note?: string }) {
    const { data } = await api.post<AiQuota>('/admin/ai-usage/grants', payload);
    return data;
  },

  /** Panelin baş səhifəsi — bütün icmal göstəriciləri tək sorğuda. */
  async dashboard() {
    const { data } = await api.get<AdminDashboard>('/admin/dashboard');
    return data;
  },

  /**
   * Moderasiya növbəsi. `ResourceDetailDto` qaytarır — moderator təsdiqdən
   * əvvəl linki və fayl adını görməlidir.
   */
  async pendingResources() {
    const { data } = await api.get<ResourceDetail[]>('/admin/resources/pending');
    return data;
  },

  /** Resursun faylı (istənilən statusda) — moderator təsdiqdən əvvəl açsın deyə. */
  async resourceFile(id: string) {
    const { data } = await api.get<Blob>(`/admin/resources/${id}/file`, { responseType: 'blob' });
    return data;
  },

  /** Fayl serverdə varmı və birbaşa ünvanı nədir. */
  async resourceFileInfo(id: string) {
    const { data } = await api.get<{ exists: boolean; url: string | null; fileName: string | null }>(
      `/admin/resources/${id}/file-info`,
    );
    return data;
  },

  async approveResource(id: string) {
    const { data } = await api.post<ResourceDetail>(`/admin/resources/${id}/approve`);
    return data;
  },

  async rejectResource(id: string, reason?: string) {
    const { data } = await api.post<ResourceDetail>(`/admin/resources/${id}/reject`, {
      reason,
    });
    return data;
  },

  async pendingExams() {
    const { data } = await api.get<ExamDetail[]>('/admin/exams/pending');
    return data;
  },

  async approveExam(id: string) {
    const { data } = await api.post<ExamDetail>(`/admin/exams/${id}/approve`);
    return data;
  },

  async rejectExam(id: string, reason?: string) {
    const { data } = await api.post<ExamDetail>(`/admin/exams/${id}/reject`, { reason });
    return data;
  },

  /** Oxşar suallar, şikayət sayı və müəllifin satış icazəsi. */
  async examOrigin(id: string) {
    const { data } = await api.get<ExamOrigin>(`/admin/exams/${id}/origin`);
    return data;
  },

  async examReports() {
    const { data } = await api.get<ExamReport[]>('/admin/exam-reports');
    return data;
  },

  /** `hide` — sınaq da kataloqdan çıxarılır. */
  async resolveExamReport(id: string, hide: boolean) {
    await api.post(`/admin/exam-reports/${id}/resolve`, null, { params: { hide } });
  },

  /** Müəllimə adi sınaqları satmaq icazəsi. */
  async setExamSales(userId: string, allowed: boolean) {
    const { data } = await api.put<ExamSalePermission>(`/admin/users/${userId}/exam-sales`, { allowed });
    return data;
  },

  async users() {
    const { data } = await api.get<AdminUser[]>('/admin/users');
    return data;
  },

  async sales() {
    const { data } = await api.get<SalesSummary>('/admin/sales');
    return data;
  },

  async orders() {
    const { data } = await api.get<Order[]>('/admin/orders');
    return data;
  },

  /** HTTP audit log — bütün sorğuların tarixçəsi. */
  async logs(query: RequestLogQuery = {}) {
    const { data } = await api.get<PagedResult<RequestLog>>('/admin/logs', {
      params: query,
    });
    return data;
  },
};
