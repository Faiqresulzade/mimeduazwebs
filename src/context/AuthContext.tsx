import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  authApi,
  clearTokens,
  getRefreshToken,
  setSessionExpiredHandler,
  setTokens,
} from '../api';
import type {
  AccountType,
  BecomeAuthorRequest,
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  User,
} from '../types';

/** Google girişinin nəticəsi: ya daxil olundu, ya da yeni istifadəçidən hesab növü soruşulmalıdır. */
export type GoogleLoginResult =
  | { status: 'signedIn'; user: User }
  | { status: 'needsAccountType'; email: string | null; fullName: string | null };

export interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isTeacher: boolean;
  /** Resurs yükləmə icazəsi — backend-in `canPublishResources` sahəsindən. */
  canPublishResources: boolean;
  /** Məktəb şagirdi hesabı — yalnız sınaqlar və şagirdlərə açıq linklər. */
  isPupil: boolean;
  /** Rola görə panel ünvanı: Admin → /admin, digərləri → /panel */
  panelPath: string;
  loading: boolean;
  login: (payload: LoginRequest) => Promise<User>;
  register: (payload: RegisterRequest) => Promise<User>;
  loginWithGoogle: (
    idToken: string,
    accountType?: AccountType,
    acceptTerms?: boolean,
    phone?: string,
  ) => Promise<GoogleLoginResult>;
  becomeAuthor: (payload?: BecomeAuthorRequest) => Promise<User>;
  updatePhone: (phone: string) => Promise<void>;
  /** Şifrəni dəyişir; digər cihazlardakı sessiyalar bağlanır, bu cihazda giriş qalır. */
  changePassword: (payload: ChangePasswordRequest) => Promise<void>;
  logout: () => Promise<void>;
  /** Hesabı serverdə silir və sessiyanı bağlayır. Xəta olarsa atır (sessiya qalır). */
  deleteAccount: () => Promise<void>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Səhifə yenilənəndə refresh token ilə sessiyanı bərpa et.
  useEffect(() => {
    let cancelled = false;

    async function restore() {
      const refreshToken = getRefreshToken();
      if (!refreshToken) {
        setLoading(false);
        return;
      }

      try {
        // İlk sorğu 401 alacaq (access token yoxdur) və interceptor refresh edəcək.
        const me = await authApi.me();
        if (!cancelled) setUser(me);
      } catch {
        clearTokens();
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    restore();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      clearTokens();
      setUser(null);
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  const login = useCallback(async (payload: LoginRequest) => {
    const auth = await authApi.login(payload);
    setTokens(auth.accessToken, auth.refreshToken);
    setUser(auth.user);
    return auth.user;
  }, []);

  const register = useCallback(async (payload: RegisterRequest) => {
    const auth = await authApi.register(payload);
    setTokens(auth.accessToken, auth.refreshToken);
    setUser(auth.user);
    return auth.user;
  }, []);

  const loginWithGoogle = useCallback(
    async (idToken: string, accountType?: AccountType, acceptTerms?: boolean, phone?: string): Promise<GoogleLoginResult> => {
      const result = await authApi.google({ idToken, accountType, acceptTerms, phone });
      if (result.requiresAccountType || !result.auth) {
        return { status: 'needsAccountType', email: result.email, fullName: result.fullName };
      }
      setTokens(result.auth.accessToken, result.auth.refreshToken);
      setUser(result.auth.user);
      return { status: 'signedIn', user: result.auth.user };
    },
    [],
  );

  /**
   * Şagirddən müəllifə keçid. Yeni rol köhnə access token-də olmadığı üçün
   * dərhal refresh edilir (dəyişiklik sənədi §4) — əks halda `POST /resources`
   * hələ də 403 qaytarır.
   */
  const becomeAuthor = useCallback(async (payload: BecomeAuthorRequest = {}) => {
    await authApi.becomeAuthor(payload);

    const refreshToken = getRefreshToken();
    if (!refreshToken) throw new Error('Sessiya tapılmadı. Yenidən daxil olun.');

    const auth = await authApi.refresh(refreshToken);
    setTokens(auth.accessToken, auth.refreshToken);
    setUser(auth.user);
    return auth.user;
  }, []);

  const updatePhone = useCallback(async (phone: string) => {
    setUser(await authApi.updatePhone(phone));
  }, []);

  const changePassword = useCallback(async (payload: ChangePasswordRequest) => {
    const auth = await authApi.changePassword(payload);
    setTokens(auth.accessToken, auth.refreshToken);
    setUser(auth.user);
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch {
        // Server tərəfdə ləğv alınmasa da lokal sessiyanı bağlayırıq.
      }
    }
    clearTokens();
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async () => {
    await authApi.deleteAccount();
    clearTokens();
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const isAdmin = user?.roles?.includes('Admin') ?? false;
    return {
      user,
      isAuthenticated: Boolean(user),
      isAdmin,
      isTeacher: user?.roles?.includes('Teacher') ?? false,
      canPublishResources: user?.canPublishResources ?? false,
      isPupil: user?.isPupil ?? false,
      panelPath: isAdmin ? '/admin' : '/panel',
      loading,
      login,
      register,
      loginWithGoogle,
      becomeAuthor,
      updatePhone,
      changePassword,
      logout,
      deleteAccount,
    };
  }, [user, loading, login, register, loginWithGoogle, becomeAuthor, updatePhone, changePassword, logout, deleteAccount]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
