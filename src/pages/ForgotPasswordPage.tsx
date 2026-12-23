import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LanguageSelector } from '../components/LanguageSelector';
import { useLanguage } from '../hooks/useLanguage';
import {
  authService,
  getPhoneOtpCooldownSeconds,
  normalizePhoneToE164,
} from '../services/authService';
import { resolveTranslationKey } from '../utils/i18nPath';

type ResetMethod = 'phone' | 'email';

function maskE164Phone(e164: string): string {
  if (e164.length <= 6) return e164;
  return `${e164.slice(0, 3)} ${'•'.repeat(Math.max(4, e164.length - 7))}${e164.slice(-4)}`;
}

export function ForgotPasswordPage() {
  const { t, format } = useLanguage();
  const navigate = useNavigate();

  const [method, setMethod] = useState<ResetMethod>('phone');

  // Email reset state
  const [email, setEmail] = useState('');
  const [emailSent, setEmailSent] = useState(false);

  // Phone OTP reset state
  const [phone, setPhone] = useState('');
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [phoneOtpStep, setPhoneOtpStep] = useState(false);
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [phoneInfoMsg, setPhoneInfoMsg] = useState('');
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(() =>
    getPhoneOtpCooldownSeconds(),
  );

  // Shared UI state
  const [phoneAuthEnabled, setPhoneAuthEnabled] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');

  const submitLockRef = useRef(false);
  const resendLockRef = useRef(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    let active = true;
    void authService.isPhoneAuthEnabled().then((enabled) => {
      if (active) setPhoneAuthEnabled(enabled);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const switchMethod = (nextMethod: ResetMethod) => {
    setMethod(nextMethod);
    setError('');
    setEmailSent(false);
    setPhoneInfoMsg('');
  };

  const handleSendEmailReset = async (e: FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;
    setError('');
    setEmailSent(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(t.auth.errInvalidEmail);
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const res = await authService.sendPasswordReset(trimmedEmail);
      if (res.ok) {
        setEmailSent(true);
      } else {
        setError(res.errorMessage || 'Unable to send reset link. Please try again.');
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSendPhoneOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;
    setError('');
    setPhoneInfoMsg('');

    const e164 = normalizePhoneToE164(phone);
    if (!e164) {
      setError(t.auth.errInvalidPhone);
      return;
    }

    if (cooldownSeconds > 0) {
      setError(t.auth.errSmsRateLimit);
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const res = await authService.sendPhonePasswordResetOtp(phone);
      if (!res.errorKey && !res.errorMessage) {
        setNormalizedPhone(e164);
        setPhoneOtpStep(true);
        setDigits(['', '', '', '', '', '']);
        setCooldownSeconds(res.retryAfterSeconds ?? 60);
        setPhoneInfoMsg(t.auth.phoneOtpSent);
        window.setTimeout(() => {
          inputRefs.current[0]?.focus();
        }, 50);
      } else {
        if (res.isRateLimited) {
          setCooldownSeconds(res.retryAfterSeconds ?? 60);
        }
        setError(
          res.errorMessage ||
            resolveTranslationKey(t, res.errorKey ?? 'auth.errPhoneProviderDisabled'),
        );
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      const nextDigits = ['', '', '', '', '', ''];
      for (let i = 0; i < 6; i++) {
        nextDigits[i] = cleaned[i] ?? '';
      }
      setDigits(nextDigits);
      const focusIdx = Math.min(5, cleaned.length);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const nextDigits = ['', '', '', '', '', ''];
    for (let i = 0; i < 6; i++) {
      nextDigits[i] = pasted[i] ?? '';
    }
    setDigits(nextDigits);
    inputRefs.current[Math.min(5, pasted.length - 1)]?.focus();
  };

  const otpValue = digits.join('');

  const handleVerifyPhoneOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;
    setError('');
    setPhoneInfoMsg('');

    if (otpValue.length !== 6) {
      setError(t.auth.errOtpRequired);
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const res = await authService.verifyPhoneResetOtp(phone, otpValue);
      if (!res.errorKey && !res.errorMessage) {
        navigate('/reset-password', { replace: true });
      } else {
        if (res.isRateLimited) {
          setCooldownSeconds(res.retryAfterSeconds ?? 60);
        }
        setError(
          res.errorMessage || resolveTranslationKey(t, res.errorKey ?? 'auth.errInvalidOtp'),
        );
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleResendPhoneOtp = async () => {
    if (resendLockRef.current || resending || cooldownSeconds > 0) return;
    setError('');
    setPhoneInfoMsg('');

    resendLockRef.current = true;
    setResending(true);
    try {
      const res = await authService.sendPhonePasswordResetOtp(phone);
      if (!res.errorKey && !res.errorMessage) {
        setCooldownSeconds(res.retryAfterSeconds ?? 60);
        setPhoneInfoMsg(t.auth.phoneOtpSent);
      } else {
        if (res.isRateLimited) {
          setCooldownSeconds(res.retryAfterSeconds ?? 60);
        }
        setError(
          res.errorMessage ||
            resolveTranslationKey(t, res.errorKey ?? 'auth.errPhoneProviderDisabled'),
        );
      }
    } finally {
      resendLockRef.current = false;
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F4FAF6] via-white to-[#E6F4EA] px-4 py-6 sm:px-6">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
        <Link
          to="/login"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-white px-4 py-2 text-sm font-bold text-emerald-950 shadow-xs transition hover:bg-emerald-50"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.auth.backToLogin}
        </Link>
        <LanguageSelector />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto mt-10 max-w-md rounded-3xl border border-emerald-100 bg-white p-6 shadow-xl sm:p-8"
      >
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-[#1B4332]">
            {method === 'phone' ? (
              <Phone className="h-7 w-7" />
            ) : (
              <KeyRound className="h-7 w-7" />
            )}
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#132A1E]">{t.auth.forgotTitle}</h1>
          <p className="mt-1.5 text-sm text-emerald-950/70">
            {method === 'phone' ? t.auth.forgotPhoneDesc : t.auth.forgotDesc}
          </p>
        </div>

        {/* Method Switcher: Phone Number vs Email Address */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl bg-emerald-50/80 p-1.5">
          <button
            type="button"
            onClick={() => switchMethod('phone')}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition ${
              method === 'phone'
                ? 'bg-[#1B4332] text-white shadow-xs'
                : 'text-emerald-950/75 hover:bg-white/70'
            }`}
          >
            <Phone className="h-4 w-4 shrink-0" />
            <span>{t.auth.verifyWithPhone}</span>
          </button>
          <button
            type="button"
            onClick={() => switchMethod('email')}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition ${
              method === 'email'
                ? 'bg-[#1B4332] text-white shadow-xs'
                : 'text-emerald-950/75 hover:bg-white/70'
            }`}
          >
            <Mail className="h-4 w-4 shrink-0" />
            <span>{t.auth.verifyWithEmail}</span>
          </button>
        </div>

        {method === 'phone' && phoneAuthEnabled === false && !error && (
          <div
            role="status"
            className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-950"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p>{t.auth.errPhoneProviderDisabled}</p>
                <button
                  type="button"
                  onClick={() => switchMethod('email')}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-700"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {t.auth.switchToEmailReset}
                </button>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
          >
            <p>{error}</p>
            {method === 'phone' && (
              <button
                type="button"
                onClick={() => switchMethod('email')}
                className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#143326]"
              >
                <Mail className="h-3.5 w-3.5" />
                {t.auth.switchToEmailReset}
              </button>
            )}
          </div>
        )}

        {method === 'phone' && phoneInfoMsg && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <span>{phoneInfoMsg}</span>
          </div>
        )}

        {method === 'email' && emailSent && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <span>{t.auth.resetSent}</span>
          </div>
        )}

        {method === 'phone' ? (
          !phoneOtpStep ? (
            <form onSubmit={(e) => void handleSendPhoneOtp(e)} className="mt-6 space-y-4">
              <div>
                <label htmlFor="fp-phone" className="mb-1.5 block text-sm font-bold text-emerald-950">
                  {t.auth.phoneNumber}
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-700/70" />
                  <input
                    id="fp-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t.auth.phonePlaceholder}
                    className="min-h-[50px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/30 pl-11 pr-4 text-base outline-none focus:border-emerald-600 focus:bg-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || cooldownSeconds > 0}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-5 py-3 text-base font-bold text-white shadow-md transition hover:bg-[#143326] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-5 w-5 animate-spin" />}
                {submitting
                  ? t.auth.sendingOtp
                  : cooldownSeconds > 0
                    ? `${t.auth.sendPhoneOtpBtn} (${cooldownSeconds}s)`
                    : t.auth.sendPhoneOtpBtn}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleVerifyPhoneOtp(e)} className="mt-6 space-y-5">
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 text-center">
                <p className="text-xs font-semibold text-emerald-950/75">
                  {format(t.auth.phoneOtpHint, {
                    phone: maskE164Phone(normalizedPhone || phone),
                  })}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPhoneOtpStep(false);
                    setError('');
                    setPhoneInfoMsg('');
                  }}
                  className="mt-1.5 text-xs font-bold text-[#1B4332] hover:underline"
                >
                  {t.auth.changePhone}
                </button>
              </div>

              <div>
                <label className="mb-2 block text-center text-sm font-bold text-emerald-950">
                  {t.auth.otpCodeLabel}
                </label>
                <div className="flex justify-center gap-2 sm:gap-2.5">
                  {digits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        inputRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={index === 0 ? 'one-time-code' : 'off'}
                      maxLength={6}
                      value={digit}
                      onChange={(e) => handleDigitChange(index, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(index, e)}
                      onPaste={handlePaste}
                      aria-label={`OTP digit ${index + 1}`}
                      className="h-13 w-11 rounded-2xl border-2 border-emerald-200 bg-emerald-50/30 text-center text-xl font-extrabold text-[#132A1E] outline-none transition focus:border-emerald-600 focus:bg-white sm:h-14 sm:w-12"
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-5 py-3 text-base font-bold text-white shadow-md transition hover:bg-[#143326] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {t.auth.verifyingOtp}
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-5 w-5" />
                    {t.auth.verifyOtpBtn}
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={resending || cooldownSeconds > 0}
                onClick={() => void handleResendPhoneOtp()}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-white px-4 py-2.5 text-sm font-bold text-[#1B4332] transition hover:bg-emerald-50 disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${resending ? 'animate-spin' : ''}`} />
                {cooldownSeconds > 0
                  ? format(t.auth.resendOtpIn, { sec: cooldownSeconds })
                  : t.auth.resendOtpBtn}
              </button>
            </form>
          )
        ) : (
          <form onSubmit={(e) => void handleSendEmailReset(e)} className="mt-6 space-y-4">
            <div>
              <label htmlFor="fp-email" className="mb-1.5 block text-sm font-bold text-emerald-950">
                {t.auth.emailAddress}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-700/70" />
                <input
                  id="fp-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.auth.emailPlaceholder}
                  className="min-h-[50px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/30 pl-11 pr-4 text-base outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-5 py-3 text-base font-bold text-white shadow-md transition hover:bg-[#143326] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-5 w-5 animate-spin" />}
              {submitting ? t.common.loading : t.auth.sendResetBtn}
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-sm text-emerald-950/70">
          <Link to="/login" className="font-bold text-[#1B4332] hover:underline">
            {t.auth.backToLogin}
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
