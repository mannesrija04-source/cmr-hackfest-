import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authService, type SignUpPayload } from '../services/authService';
import type { LanguageCode, UserProfile } from '../types';
import { useLanguage } from './LanguageContext';

interface AuthContextValue {
  user: UserProfile | null;
  authLoading: boolean;
  isCloudAuth: boolean;
  login: (
    identifier: string,
    password: string,
    rememberMe: boolean,
  ) => Promise<{ ok: boolean; errorKey?: string }>;
  signUp: (payload: SignUpPayload) => Promise<{ ok: boolean; errorKey?: string }>;
  logout: () => Promise<void>;
  updateProfile: (updated: UserProfile) => Promise<UserProfile>;
  syncLanguageToProfile: (lang: LanguageCode) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const { setLanguage } = useLanguage();

  useEffect(() => {
    let active = true;
    authService
      .getCurrentSessionUser()
      .then((sessionUser) => {
        if (!active) return;
        setUser(sessionUser);
        if (sessionUser?.language) {
          setLanguage(sessionUser.language);
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, [setLanguage]);

  const login = useCallback(
    async (identifier: string, password: string, rememberMe: boolean) => {
      const res = await authService.login(identifier, password, rememberMe);
      if (res.user) {
        setUser(res.user);
        setLanguage(res.user.language);
        return { ok: true };
      }
      return { ok: false, errorKey: res.errorKey };
    },
    [setLanguage],
  );

  const signUp = useCallback(
    async (payload: SignUpPayload) => {
      const res = await authService.signUp(payload);
      if (res.user) {
        setUser(res.user);
        setLanguage(res.user.language);
        return { ok: true };
      }
      return { ok: false, errorKey: res.errorKey };
    },
    [setLanguage],
  );

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (updated: UserProfile) => {
    const saved = await authService.updateProfile(updated);
    setUser(saved);
    return saved;
  }, []);

  const syncLanguageToProfile = useCallback(
    async (lang: LanguageCode) => {
      setLanguage(lang);
      if (user && user.language !== lang) {
        const updated = { ...user, language: lang };
        setUser(updated);
        await authService.updateProfile(updated);
      }
    },
    [setLanguage, user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authLoading,
      isCloudAuth: authService.isCloudAuth(),
      login,
      signUp,
      logout,
      updateProfile,
      syncLanguageToProfile,
    }),
    [authLoading, login, logout, signUp, syncLanguageToProfile, updateProfile, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
