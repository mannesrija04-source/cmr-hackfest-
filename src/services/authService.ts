import type { LanguageCode, UserProfile } from '../types';
import { isSupabaseConfigured, supabase } from './supabaseClient';

const LOCAL_USERS_KEY = 'agrismart_local_users_v1';
const LOCAL_SESSION_KEY = 'agrismart_session_v1';
const REMEMBER_ME_KEY = 'agrismart_remember_identifier_v1';

interface StoredLocalUser {
  profile: UserProfile;
  saltHex: string;
  passwordHashHex: string;
}

export interface PasswordValidationResult {
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  score: number; // 0..5
  isValid: boolean;
}

export function validatePasswordStrength(password: string): PasswordValidationResult {
  const minLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const score = [minLength, hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;

  return {
    minLength,
    hasUpper,
    hasLower,
    hasNumber,
    hasSpecial,
    score,
    isValid: score === 5,
  };
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(hex.length / 2);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

/**
 * Derives a cryptographic PBKDF2-SHA256 hash so plain-text passwords are NEVER stored.
 */
async function hashPasswordPBKDF2(password: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

function readLocalUsers(): StoredLocalUser[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? (JSON.parse(raw) as StoredLocalUser[]) : [];
  } catch {
    return [];
  }
}

function writeLocalUsers(users: StoredLocalUser[]): void {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
}

export function getRememberedIdentifier(): string {
  return localStorage.getItem(REMEMBER_ME_KEY) ?? '';
}

export function setRememberedIdentifier(identifier: string | null): void {
  if (identifier) {
    localStorage.setItem(REMEMBER_ME_KEY, identifier);
  } else {
    localStorage.removeItem(REMEMBER_ME_KEY);
  }
}

export interface SignUpPayload {
  fullName: string;
  phone: string;
  email: string;
  password: string;
  language: LanguageCode;
}

export const authService = {
  isCloudAuth(): boolean {
    return isSupabaseConfigured && supabase !== null;
  },

  async getCurrentSessionUser(): Promise<UserProfile | null> {
    if (supabase) {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return null;
      const meta = data.user.user_metadata ?? {};
      const { data: profileRow } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();

      return {
        id: data.user.id,
        fullName: profileRow?.full_name ?? meta.full_name ?? 'Farmer',
        phone: profileRow?.phone ?? meta.phone ?? '',
        email: data.user.email ?? '',
        farmName: profileRow?.farm_name ?? 'My Smart Greenhouse',
        location: profileRow?.location ?? '',
        greenhouseSize: profileRow?.greenhouse_size ?? '500 sq.m',
        language: (profileRow?.language ?? meta.language ?? 'en') as LanguageCode,
        createdAt: data.user.created_at,
      };
    }

    const sessionId =
      localStorage.getItem(LOCAL_SESSION_KEY) ?? sessionStorage.getItem(LOCAL_SESSION_KEY);
    if (!sessionId) return null;
    const users = readLocalUsers();
    const match = users.find((u) => u.profile.id === sessionId);
    return match ? match.profile : null;
  },

  async signUp(payload: SignUpPayload): Promise<{ user?: UserProfile; errorKey?: string }> {
    const cleanEmail = payload.email.trim().toLowerCase();
    const cleanPhone = payload.phone.replace(/\D/g, '').slice(-10);

    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: payload.password,
        options: {
          data: {
            full_name: payload.fullName.trim(),
            phone: cleanPhone,
            language: payload.language,
          },
        },
      });
      if (error) {
        if (error.message.toLowerCase().includes('already')) {
          return { errorKey: 'auth.errDuplicateAccount' };
        }
        return { errorKey: 'auth.errLoginFailed' };
      }
      if (!data.user) return { errorKey: 'auth.errLoginFailed' };

      const profile: UserProfile = {
        id: data.user.id,
        fullName: payload.fullName.trim(),
        phone: cleanPhone,
        email: cleanEmail,
        farmName: `${payload.fullName.trim().split(' ')[0]}'s Greenhouse`,
        location: '',
        greenhouseSize: '500 sq.m',
        language: payload.language,
        createdAt: new Date().toISOString(),
      };

      await supabase.from('profiles').upsert({
        id: profile.id,
        full_name: profile.fullName,
        phone: profile.phone,
        email: profile.email,
        farm_name: profile.farmName,
        location: profile.location,
        greenhouse_size: profile.greenhouseSize,
        language: profile.language,
      });

      return { user: profile };
    }

    const users = readLocalUsers();
    const duplicate = users.some(
      (u) => u.profile.email === cleanEmail || (cleanPhone && u.profile.phone === cleanPhone),
    );
    if (duplicate) {
      return { errorKey: 'auth.errDuplicateAccount' };
    }

    const salt = new Uint8Array(new ArrayBuffer(16));
    crypto.getRandomValues(salt);
    const passwordHashHex = await hashPasswordPBKDF2(payload.password, salt);

    const profile: UserProfile = {
      id: crypto.randomUUID(),
      fullName: payload.fullName.trim(),
      phone: cleanPhone,
      email: cleanEmail,
      farmName: `${payload.fullName.trim().split(' ')[0]}'s Greenhouse`,
      location: '',
      greenhouseSize: '500 sq.m',
      language: payload.language,
      createdAt: new Date().toISOString(),
    };

    users.push({
      profile,
      saltHex: bytesToHex(salt),
      passwordHashHex,
    });
    writeLocalUsers(users);
    localStorage.setItem(LOCAL_SESSION_KEY, profile.id);
    return { user: profile };
  },

  async login(
    identifier: string,
    password: string,
    rememberMe: boolean,
  ): Promise<{ user?: UserProfile; errorKey?: string }> {
    const trimmed = identifier.trim();
    const normalizedEmail = trimmed.toLowerCase();
    const normalizedPhone = trimmed.replace(/\D/g, '').slice(-10);

    if (rememberMe) {
      setRememberedIdentifier(trimmed);
    } else {
      setRememberedIdentifier(null);
    }

    if (supabase) {
      let emailToUse = normalizedEmail;
      if (!trimmed.includes('@')) {
        const { data: profileByPhone } = await supabase
          .from('profiles')
          .select('email')
          .eq('phone', normalizedPhone)
          .maybeSingle();
        if (!profileByPhone?.email) {
          return { errorKey: 'auth.errLoginFailed' };
        }
        emailToUse = profileByPhone.email;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailToUse,
        password,
      });
      if (error || !data.user) {
        return { errorKey: 'auth.errLoginFailed' };
      }

      const user = await this.getCurrentSessionUser();
      return user ? { user } : { errorKey: 'auth.errLoginFailed' };
    }

    const users = readLocalUsers();
    const matched = users.find(
      (u) =>
        u.profile.email === normalizedEmail ||
        (normalizedPhone.length >= 10 && u.profile.phone === normalizedPhone),
    );
    if (!matched) {
      return { errorKey: 'auth.errLoginFailed' };
    }

    const saltBytes = hexToBytes(matched.saltHex);
    const candidateHash = await hashPasswordPBKDF2(password, saltBytes);
    if (candidateHash !== matched.passwordHashHex) {
      return { errorKey: 'auth.errLoginFailed' };
    }

    if (rememberMe) {
      localStorage.setItem(LOCAL_SESSION_KEY, matched.profile.id);
      sessionStorage.removeItem(LOCAL_SESSION_KEY);
    } else {
      sessionStorage.setItem(LOCAL_SESSION_KEY, matched.profile.id);
      localStorage.removeItem(LOCAL_SESSION_KEY);
    }

    return { user: matched.profile };
  },

  async sendPasswordReset(email: string): Promise<{ ok: boolean; canResetLocally: boolean }> {
    const cleanEmail = email.trim().toLowerCase();
    if (supabase) {
      await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/login`,
      });
      return { ok: true, canResetLocally: false };
    }
    const users = readLocalUsers();
    const exists = users.some((u) => u.profile.email === cleanEmail);
    return { ok: true, canResetLocally: exists };
  },

  async resetLocalPassword(email: string, newPassword: string): Promise<boolean> {
    if (supabase) return false;
    const cleanEmail = email.trim().toLowerCase();
    const users = readLocalUsers();
    const index = users.findIndex((u) => u.profile.email === cleanEmail);
    if (index === -1) return false;

    const salt = new Uint8Array(new ArrayBuffer(16));
    crypto.getRandomValues(salt);
    const passwordHashHex = await hashPasswordPBKDF2(newPassword, salt);
    users[index].saltHex = bytesToHex(salt);
    users[index].passwordHashHex = passwordHashHex;
    writeLocalUsers(users);
    return true;
  },

  async updateProfile(updated: UserProfile): Promise<UserProfile> {
    if (supabase) {
      await supabase.from('profiles').upsert({
        id: updated.id,
        full_name: updated.fullName,
        phone: updated.phone,
        email: updated.email,
        farm_name: updated.farmName,
        location: updated.location,
        greenhouse_size: updated.greenhouseSize,
        language: updated.language,
      });
      await supabase.auth.updateUser({
        data: {
          full_name: updated.fullName,
          phone: updated.phone,
          language: updated.language,
        },
      });
      return updated;
    }

    const users = readLocalUsers();
    const idx = users.findIndex((u) => u.profile.id === updated.id);
    if (idx !== -1) {
      users[idx].profile = updated;
      writeLocalUsers(users);
    }
    return updated;
  },

  async logout(): Promise<void> {
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(LOCAL_SESSION_KEY);
    sessionStorage.removeItem(LOCAL_SESSION_KEY);
  },
};
