import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AuthContext, type AuthContextValue } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { authService, type SignUpPayload } from '../services/authService';
import { supabase } from '../services/supabaseClient';
import type { LanguageCode, UserProfile } from '../types';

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

    if (!supabase) {
      return () => {
        active = false;
      };
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'SIGNED_OUT' || !session?.user) {
        setUser(null);
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        const path = window.location.pathname;
        if (path === '/verify-otp' || path === '/reset-password') {
          return;
        }
        void authService.getCurrentSessionUser().then((sessionUser) => {
          if (!active) return;
          setUser(sessionUser);
          if (sessionUser?.language) {
            setLanguage(sessionUser.language);
          }
        });
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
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
      return {
        ok: false,
        errorKey: res.errorKey,
        errorMessage: res.errorMessage,
        needsEmailVerification: res.needsEmailVerification,
        pendingEmail: res.pendingEmail,
      };
    },
    [setLanguage],
  );

  const signUp = useCallback(
    async (payload: SignUpPayload) => {
      const res = await authService.signUp(payload);
      if (res.user) {
        setUser(res.user);
        setLanguage(res.user.language);
        return { ok: true, needsEmailConfirmation: false };
      }
      if (res.needsEmailConfirmation) {
        return {
          ok: true,
          needsEmailConfirmation: true,
          pendingEmail: res.pendingEmail,
        };
      }
      return {
        ok: false,
        errorKey: res.errorKey,
        errorMessage: res.errorMessage,
        isRateLimited: res.isRateLimited,
        retryAfterSeconds: res.retryAfterSeconds,
      };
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
