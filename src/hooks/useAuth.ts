import { createContext, useContext } from 'react';
import type { SignUpPayload } from '../services/authService';
import type { LanguageCode, UserProfile } from '../types';

export interface AuthContextValue {
  user: UserProfile | null;
  authLoading: boolean;
  isCloudAuth: boolean;
  login: (
    identifier: string,
    password: string,
    rememberMe: boolean,
  ) => Promise<{
    ok: boolean;
    errorKey?: string;
    errorMessage?: string;
    needsEmailVerification?: boolean;
    pendingEmail?: string;
  }>;
  signUp: (payload: SignUpPayload) => Promise<{
    ok: boolean;
    errorKey?: string;
    errorMessage?: string;
    needsEmailConfirmation?: boolean;
    pendingEmail?: string;
    isRateLimited?: boolean;
    retryAfterSeconds?: number;
  }>;
  logout: () => Promise<void>;
  updateProfile: (updated: UserProfile) => Promise<UserProfile>;
  syncLanguageToProfile: (lang: LanguageCode) => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
