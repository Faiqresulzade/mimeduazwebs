import { api } from './client';
import type {
  AuthResponse,
  BecomeAuthorRequest,
  ChangePasswordRequest,
  GoogleLoginRequest,
  GoogleLoginResponse,
  LoginRequest,
  RegisterRequest,
  User,
} from '../types';

export const authApi = {
  async login(payload: LoginRequest) {
    const { data } = await api.post<AuthResponse>('/auth/login', payload);
    return data;
  },

  async register(payload: RegisterRequest) {
    const { data } = await api.post<AuthResponse>('/auth/register', payload);
    return data;
  },

  async updatePhone(phone: string) {
    const { data } = await api.put<User>('/auth/me/phone', { phone });
    return data;
  },

  /** Google girişi qurulmayıbsa `clientId: null` — düymə göstərilmir. */
  async googleConfig() {
    const { data } = await api.get<{ clientId: string | null }>('/auth/google/config');
    return data;
  },

  async google(payload: GoogleLoginRequest) {
    const { data } = await api.post<GoogleLoginResponse>('/auth/google', payload);
    return data;
  },

  async me() {
    const { data } = await api.get<User>('/auth/me');
    return data;
  },

  async logout(refreshToken: string) {
    await api.post('/auth/logout', { refreshToken });
  },

  /** Bütün köhnə sessiyaları bağlayır — qayıdan yeni token-lər mütləq saxlanmalıdır. */
  async changePassword(payload: ChangePasswordRequest) {
    const { data } = await api.post<AuthResponse>('/auth/change-password', payload);
    return data;
  },

  /** emailAvailable false — saytda e-poçt göndərişi qurulmayıb, istifadəçi dəstəyə yazmalıdır. */
  async forgotPassword(email: string) {
    const { data } = await api.post<{ emailAvailable: boolean }>('/auth/forgot-password', { email });
    return data;
  },

  async resetPassword(token: string, newPassword: string) {
    await api.post('/auth/reset-password', { token, newPassword });
  },

  /** Hesabı həmişəlik silir (şəxsi data silinir, giriş bağlanır). Geri qaytarılmır. */
  async deleteAccount() {
    await api.delete('/auth/me');
  },

  /**
   * Şagird hesabını müəllif hesabına yüksəldir.
   * DİQQƏT: yeni rol mövcud access token-də olmur — çağırışdan sonra mütləq
   * `refresh()` edilməlidir, əks halda `POST /resources` hələ də 403 verir.
   */
  async becomeAuthor(payload: BecomeAuthorRequest = {}) {
    const { data } = await api.post<User>('/auth/become-author', payload);
    return data;
  },

  async refresh(refreshToken: string) {
    const { data } = await api.post<AuthResponse>('/auth/refresh', { refreshToken });
    return data;
  },
};
