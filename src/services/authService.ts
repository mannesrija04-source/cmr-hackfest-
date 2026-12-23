import type { LanguageCode, UserProfile } from '../types';
import { greenhouseDbService } from './greenhouseDbService';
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

export interface AuthActionResult {
  user?: UserProfile;
  errorKey?: string;
  errorMessage?: string;
  needsEmailConfirmation?: boolean;
  needsEmailVerification?: boolean;
  pendingEmail?: string;
  isRateLimited?: boolean;
  retryAfterSeconds?: number;
}

const SIGNUP_COOLDOWN_KEY = 'agrismart_signup_cooldown_until';
const RESEND_OTP_COOLDOWN_KEY = 'agrismart_otp_resend_cooldown_until';
const PHONE_OTP_COOLDOWN_KEY = 'agrismart_phone_otp_cooldown_until';
const PENDING_VERIFY_EMAIL_KEY = 'agrismart_pending_verify_email';

let signUpInFlight: Promise<AuthActionResult> | null = null;
let resendOtpInFlight: Promise<AuthActionResult> | null = null;
let resetInFlight: Promise<{ ok: boolean; errorMessage?: string }> | null = null;
let phoneOtpSendInFlight: Promise<AuthActionResult> | null = null;
let phoneOtpVerifyInFlight: Promise<AuthActionResult> | null = null;
let cachedPhoneAuthEnabled: { value: boolean; fetchedAt: number } | null = null;

function readDeadline(key: string): number {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

function writeDeadline(key: string, untilMs: number): void {
  try {
    sessionStorage.setItem(key, String(untilMs));
  } catch {
    // ignore storage restrictions
  }
}

export function getSignUpCooldownSeconds(): number {
  const remaining = readDeadline(SIGNUP_COOLDOWN_KEY) - Date.now();
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

export function getResendOtpCooldownSeconds(): number {
  const remaining = readDeadline(RESEND_OTP_COOLDOWN_KEY) - Date.now();
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

export function getPhoneOtpCooldownSeconds(): number {
  const remaining = readDeadline(PHONE_OTP_COOLDOWN_KEY) - Date.now();
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

/**
 * Normalizes a 10-digit Indian phone number (or E.164 input) to E.164 format (+91...).
 * Returns empty string if the input is not a valid phone number.
 */
export function normalizePhoneToE164(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('+')) {
    const cleaned = `+${trimmed.slice(1).replace(/\D/g, '')}`;
    return /^\+[1-9]\d{7,14}$/.test(cleaned) ? cleaned : '';
  }

  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }
  return '';
}

export function setPendingVerifyEmail(email: string | null): void {
  try {
    if (email) {
      sessionStorage.setItem(PENDING_VERIFY_EMAIL_KEY, email.trim().toLowerCase());
    } else {
      sessionStorage.removeItem(PENDING_VERIFY_EMAIL_KEY);
    }
  } catch {
    // ignore storage restrictions
  }
}

export function getPendingVerifyEmail(): string {
  try {
    return sessionStorage.getItem(PENDING_VERIFY_EMAIL_KEY) ?? '';
  } catch {
    return '';
  }
}

function isEmailRateLimitError(err: { status?: number; code?: string; message?: string }): boolean {
  const msg = (err.message ?? '').toLowerCase();
  return (
    err.status === 429 ||
    err.code === 'over_email_send_rate_limit' ||
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('email rate limit')
  );
}

export const authService = {
  isCloudAuth(): boolean {
    return isSupabaseConfigured && supabase !== null;
  },

  async getCurrentSessionUser(): Promise<UserProfile | null> {
    if (supabase) {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) return null;

      // Enforce email verification: never grant dashboard session to an unverified user
      const isVerified = Boolean(data.user.email_confirmed_at || data.user.confirmed_at);
      if (!isVerified) {
        await supabase.auth.signOut();
        return null;
      }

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
        farmName: profileRow?.farm_name ?? `${(profileRow?.full_name ?? meta.full_name ?? 'Farmer').split(' ')[0]}'s Greenhouse`,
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

  async signUp(payload: SignUpPayload): Promise<AuthActionResult> {
    if (signUpInFlight) {
      return signUpInFlight;
    }

    const remainingSec = getSignUpCooldownSeconds();
    if (remainingSec > 0) {
      return {
        errorKey: 'auth.errEmailRateLimit',
        isRateLimited: true,
        retryAfterSeconds: remainingSec,
      };
    }

    const runSignUp = async (): Promise<AuthActionResult> => {
      const cleanEmail = payload.email.trim().toLowerCase();
      const cleanPhone = payload.phone.replace(/\D/g, '').slice(-10);

      if (supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: payload.password,
          options: {
            emailRedirectTo: `${window.location.origin}/login`,
            data: {
              full_name: payload.fullName.trim(),
              phone: cleanPhone,
              language: payload.language,
            },
          },
        });
        if (error) {
          if (isEmailRateLimitError(error)) {
            writeDeadline(SIGNUP_COOLDOWN_KEY, Date.now() + 60_000);
            return {
              errorKey: 'auth.errEmailRateLimit',
              isRateLimited: true,
              retryAfterSeconds: 60,
            };
          }
          const lower = error.message.toLowerCase();
          if (lower.includes('already') || error.code === 'user_already_exists') {
            return { errorKey: 'auth.errDuplicateAccount', errorMessage: error.message };
          }
          return { errorKey: 'auth.errLoginFailed', errorMessage: error.message };
        }
        if (!data.user) return { errorKey: 'auth.errLoginFailed' };

        // Supabase returns empty identities array when email already exists and is confirmed
        if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          return { errorKey: 'auth.errDuplicateAccount' };
        }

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

        const isVerified = Boolean(data.user.email_confirmed_at || data.user.confirmed_at);

        // If Supabase returned an active verified session (only when autoconfirm is enabled)
        if (data.session && isVerified) {
          await supabase.from('profiles').upsert(
            {
              id: profile.id,
              full_name: profile.fullName,
              phone: profile.phone,
              email: profile.email,
              farm_name: profile.farmName,
              location: profile.location,
              greenhouse_size: profile.greenhouseSize,
              language: profile.language,
            },
            { onConflict: 'id' },
          );
          await greenhouseDbService.ensureUserSettings(profile.id);
          return { user: profile, needsEmailConfirmation: false };
        }

        if (data.session && !isVerified) {
          await supabase.auth.signOut();
        }

        setPendingVerifyEmail(cleanEmail);
        writeDeadline(RESEND_OTP_COOLDOWN_KEY, Date.now() + 60_000);
        return { needsEmailConfirmation: true, pendingEmail: cleanEmail };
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
    };

    signUpInFlight = runSignUp().finally(() => {
      signUpInFlight = null;
    });
    return signUpInFlight;
  },

  async login(
    identifier: string,
    password: string,
    rememberMe: boolean,
  ): Promise<AuthActionResult> {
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
          return {
            errorKey: 'auth.errLoginFailed',
            errorMessage: 'Please enter your registered email address to sign in.',
          };
        }
        emailToUse = profileByPhone.email;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailToUse,
        password,
      });
      if (error || !data.user) {
        const msg = (error?.message ?? '').toLowerCase();
        if (error?.code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
          setPendingVerifyEmail(emailToUse);
          return {
            errorKey: 'auth.emailNotVerifiedLogin',
            needsEmailVerification: true,
            pendingEmail: emailToUse,
          };
        }
        return {
          errorKey: 'auth.errLoginFailed',
          errorMessage: error?.message,
        };
      }

      if (!data.user.email_confirmed_at && !data.user.confirmed_at) {
        await supabase.auth.signOut();
        setPendingVerifyEmail(emailToUse);
        return {
          errorKey: 'auth.emailNotVerifiedLogin',
          needsEmailVerification: true,
          pendingEmail: emailToUse,
        };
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

  async verifyEmailOtp(email: string, otpCode: string): Promise<AuthActionResult> {
    if (!supabase) {
      return {
        errorMessage: 'Email OTP verification requires Supabase Authentication.',
      };
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanToken = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleanToken.length !== 6) {
      return { errorKey: 'auth.errOtpRequired' };
    }

    const { data, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type: 'signup',
    });

    if (error || !data.user) {
      if (error && isEmailRateLimitError(error)) {
        return {
          errorKey: 'auth.errEmailRateLimit',
          isRateLimited: true,
          retryAfterSeconds: 60,
        };
      }
      return { errorKey: 'auth.errInvalidOtp' };
    }

    // Initialize user's profile & greenhouse_settings rows while the verified session is active,
    // then sign out so the user logs in explicitly with email and password.
    if (data.session) {
      const meta = data.user.user_metadata ?? {};
      const fullName = (meta.full_name as string | undefined)?.trim() || 'Farmer';
      const phone = (meta.phone as string | undefined) || '';
      const lang = (meta.language as LanguageCode | undefined) || 'en';

      await supabase.from('profiles').upsert(
        {
          id: data.user.id,
          full_name: fullName,
          phone,
          email: data.user.email ?? cleanEmail,
          farm_name: `${fullName.split(' ')[0]}'s Greenhouse`,
          language: lang,
        },
        { onConflict: 'id' },
      );
      await greenhouseDbService.ensureUserSettings(data.user.id);
      await supabase.auth.signOut();
    }

    setPendingVerifyEmail(null);
    return { pendingEmail: cleanEmail };
  },

  async resendSignupOtp(email: string): Promise<AuthActionResult> {
    if (!supabase) {
      return { errorMessage: 'Supabase Authentication is not configured.' };
    }

    if (resendOtpInFlight) {
      return resendOtpInFlight;
    }

    const remainingSec = getResendOtpCooldownSeconds();
    if (remainingSec > 0) {
      return {
        errorKey: 'auth.errEmailRateLimit',
        isRateLimited: true,
        retryAfterSeconds: remainingSec,
      };
    }

    const cleanEmail = email.trim().toLowerCase();
    const runResend = async (): Promise<AuthActionResult> => {
      const { error } = await supabase!.auth.resend({
        type: 'signup',
        email: cleanEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/login`,
        },
      });

      if (error) {
        if (isEmailRateLimitError(error) || error.message.toLowerCase().includes('seconds')) {
          writeDeadline(RESEND_OTP_COOLDOWN_KEY, Date.now() + 60_000);
          return {
            errorKey: 'auth.errEmailRateLimit',
            isRateLimited: true,
            retryAfterSeconds: 60,
          };
        }
        return {
          errorMessage: error.message || 'Unable to resend OTP right now. Please try again later.',
        };
      }

      writeDeadline(RESEND_OTP_COOLDOWN_KEY, Date.now() + 60_000);
      return { retryAfterSeconds: 60 };
    };

    resendOtpInFlight = runResend().finally(() => {
      resendOtpInFlight = null;
    });
    return resendOtpInFlight;
  },

  async sendPasswordReset(
    email: string,
  ): Promise<{ ok: boolean; errorMessage?: string }> {
    if (resetInFlight) {
      return resetInFlight;
    }

    const runReset = async (): Promise<{ ok: boolean; errorMessage?: string }> => {
      const cleanEmail = email.trim().toLowerCase();
      if (supabase) {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) {
          // Never reveal whether an email is registered; only report generic throttling/network issues
          if (isEmailRateLimitError(error) || error.message.toLowerCase().includes('seconds')) {
            return {
              ok: false,
              errorMessage: 'Too many reset requests. Please wait a moment and try again.',
            };
          }
          return {
            ok: false,
            errorMessage: 'Unable to process reset request right now. Please try again later.',
          };
        }
        return { ok: true };
      }
      return { ok: true };
    };

    resetInFlight = runReset().finally(() => {
      resetInFlight = null;
    });
    return resetInFlight;
  },

  async isPhoneAuthEnabled(): Promise<boolean> {
    if (!supabase) return false;
    if (cachedPhoneAuthEnabled && Date.now() - cachedPhoneAuthEnabled.fetchedAt < 30_000) {
      return cachedPhoneAuthEnabled.value;
    }

    const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
    const supabaseUrl = rawUrl?.replace(/\/+$/, '');
    const supabaseKey = (
      (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ??
      (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)
    )?.trim();

    if (!supabaseUrl || !supabaseKey) return false;

    try {
      const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
        headers: { apikey: supabaseKey },
      });
      if (!res.ok) return false;
      const settings = (await res.json()) as { external?: { phone?: boolean } };
      const enabled = Boolean(settings.external?.phone);
      cachedPhoneAuthEnabled = { value: enabled, fetchedAt: Date.now() };
      return enabled;
    } catch {
      return false;
    }
  },

  async sendPhonePasswordResetOtp(phone: string): Promise<AuthActionResult> {
    if (phoneOtpSendInFlight) {
      return phoneOtpSendInFlight;
    }

    const e164Phone = normalizePhoneToE164(phone);
    if (!e164Phone) {
      return { errorKey: 'auth.errInvalidPhone' };
    }

    if (!supabase) {
      return { errorKey: 'auth.errPhoneProviderDisabled' };
    }

    const phoneEnabled = await authService.isPhoneAuthEnabled();
    if (!phoneEnabled) {
      return { errorKey: 'auth.errPhoneProviderDisabled' };
    }

    const remainingSec = getPhoneOtpCooldownSeconds();
    if (remainingSec > 0) {
      return {
        errorKey: 'auth.errSmsRateLimit',
        isRateLimited: true,
        retryAfterSeconds: remainingSec,
      };
    }

    const runSend = async (): Promise<AuthActionResult> => {
      const { error } = await supabase!.auth.signInWithOtp({
        phone: e164Phone,
        options: {
          shouldCreateUser: false,
        },
      });

      if (error) {
        const lower = error.message.toLowerCase();
        if (
          error.code === 'phone_provider_disabled' ||
          lower.includes('phone_provider_disabled') ||
          lower.includes('phone provider') ||
          lower.includes('unsupported phone provider') ||
          lower.includes('sms provider')
        ) {
          cachedPhoneAuthEnabled = { value: false, fetchedAt: Date.now() };
          return { errorKey: 'auth.errPhoneProviderDisabled' };
        }

        if (
          error.status === 429 ||
          error.code === 'over_sms_send_rate_limit' ||
          lower.includes('rate limit') ||
          lower.includes('too many requests') ||
          lower.includes('seconds')
        ) {
          writeDeadline(PHONE_OTP_COOLDOWN_KEY, Date.now() + 60_000);
          return {
            errorKey: 'auth.errSmsRateLimit',
            isRateLimited: true,
            retryAfterSeconds: 60,
          };
        }

        // Do not pretend an SMS was sent when Supabase rejected the OTP request
        if (
          error.code === 'otp_disabled' ||
          error.code === 'user_not_found' ||
          lower.includes('signups not allowed') ||
          lower.includes('user not found')
        ) {
          return { errorKey: 'auth.errPhoneOtpUnavailable' };
        }

        return {
          errorMessage: error.message || 'Unable to send SMS verification code right now.',
        };
      }

      writeDeadline(PHONE_OTP_COOLDOWN_KEY, Date.now() + 60_000);
      return { retryAfterSeconds: 60 };
    };

    phoneOtpSendInFlight = runSend().finally(() => {
      phoneOtpSendInFlight = null;
    });
    return phoneOtpSendInFlight;
  },

  async verifyPhoneResetOtp(phone: string, otpCode: string): Promise<AuthActionResult> {
    if (phoneOtpVerifyInFlight) {
      return phoneOtpVerifyInFlight;
    }

    if (!supabase) {
      return { errorKey: 'auth.errPhoneProviderDisabled' };
    }

    const e164Phone = normalizePhoneToE164(phone);
    if (!e164Phone) {
      return { errorKey: 'auth.errInvalidPhone' };
    }

    const cleanToken = otpCode.replace(/\D/g, '');
    if (cleanToken.length !== 6) {
      return { errorKey: 'auth.errOtpRequired' };
    }

    const runVerify = async (): Promise<AuthActionResult> => {
      const { data, error } = await supabase!.auth.verifyOtp({
        phone: e164Phone,
        token: cleanToken,
        type: 'sms',
      });

      if (error) {
        if (isEmailRateLimitError(error)) {
          return {
            errorKey: 'auth.errSmsRateLimit',
            isRateLimited: true,
            retryAfterSeconds: 60,
          };
        }
        const lower = error.message.toLowerCase();
        if (
          error.code === 'otp_expired' ||
          lower.includes('expired') ||
          lower.includes('invalid') ||
          lower.includes('token')
        ) {
          return { errorKey: 'auth.errInvalidOtp' };
        }
        return {
          errorMessage: error.message || 'Invalid or expired OTP code.',
        };
      }

      if (!data.session) {
        return { errorKey: 'auth.errInvalidOtp' };
      }

      return {};
    };

    phoneOtpVerifyInFlight = runVerify().finally(() => {
      phoneOtpVerifyInFlight = null;
    });
    return phoneOtpVerifyInFlight;
  },

  async updateRecoveryPassword(
    newPassword: string,
  ): Promise<{ ok: boolean; errorMessage?: string }> {
    if (!supabase) {
      return {
        ok: false,
        errorMessage: 'Supabase Authentication is not configured.',
      };
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      const lower = error.message.toLowerCase();
      if (lower.includes('session') || lower.includes('expired') || lower.includes('invalid')) {
        return {
          ok: false,
          errorMessage:
            'Your password reset link has expired or is invalid. Please request a new reset link.',
        };
      }
      return {
        ok: false,
        errorMessage: error.message || 'Unable to update password. Please try again.',
      };
    }

    // End the temporary recovery session so the user signs in cleanly with the new password
    await supabase.auth.signOut();
    return { ok: true };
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
