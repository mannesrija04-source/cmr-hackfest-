import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FloatingLeaves } from '../components/FloatingLeaves';
import { LanguageSelector } from '../components/LanguageSelector';
import { useLanguage } from '../hooks/useLanguage';
import {
  authService,
  getPendingVerifyEmail,
  getResendOtpCooldownSeconds,
  setPendingVerifyEmail,
} from '../services/authService';
import { resolveTranslationKey } from '../utils/i18nPath';

interface VerifyOtpLocationState {
  email?: string;
}

function maskEmail(rawEmail: string): string {
  const trimmed = rawEmail.trim().toLowerCase();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return trimmed;

  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const visibleStart = local.slice(0, Math.min(2, local.length));
  const maskedLocal =
    local.length <= 2
      ? `${local[0] ?? '*'}***`
      : `${visibleStart}${'*'.repeat(Math.min(5, Math.max(3, local.length - 2)))}${
          local.length > 4 ? local.slice(-1) : ''
        }`;

  return `${maskedLocal}@${domain}`;
}

export function VerifyEmailOtpPage() {
  const { t, format } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as VerifyOtpLocationState | null) ?? null;

  const [registeredEmail, setRegisteredEmail] = useState<string>(
    () => state?.email?.trim().toLowerCase() || getPendingVerifyEmail(),
  );
  const [hasKnownEmail] = useState<boolean>(() =>
    Boolean(state?.email?.trim() || getPendingVerifyEmail()),
  );
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [verified, setVerified] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(() =>
    getResendOtpCooldownSeconds(),
  );

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const verifyLockRef = useRef(false);
  const resendLockRef = useRef(false);

  useEffect(() => {
    if (state?.email) {
      setPendingVerifyEmail(state.email);
    }
  }, [state?.email]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const otpValue = digits.join('');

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

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (verifyLockRef.current || verifying || verified) return;

    setError('');
    setInfoMsg('');

    const cleanEmail = registeredEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(t.auth.errInvalidEmail);
      return;
    }

    if (otpValue.length !== 6) {
      setError(t.auth.errOtpRequired);
      return;
    }

    verifyLockRef.current = true;
    setVerifying(true);
    try {
      const res = await authService.verifyEmailOtp(cleanEmail, otpValue);
      if (!res.errorKey && !res.errorMessage) {
        setVerified(true);
        setInfoMsg(t.auth.otpVerifiedSuccess);
        window.setTimeout(() => {
          navigate('/login', {
            replace: true,
            state: { verifiedEmail: cleanEmail, emailVerifiedBanner: true },
          });
        }, 1600);
      } else {
        if (res.isRateLimited) {
          setCooldownSeconds(res.retryAfterSeconds ?? 60);
        }
        setError(
          res.errorMessage || resolveTranslationKey(t, res.errorKey ?? 'auth.errInvalidOtp'),
        );
      }
    } finally {
      verifyLockRef.current = false;
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (resendLockRef.current || resending || cooldownSeconds > 0 || verified) return;

    setError('');
    setInfoMsg('');

    const cleanEmail = registeredEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(t.auth.errInvalidEmail);
      return;
    }

    resendLockRef.current = true;
    setResending(true);
    try {
      const res = await authService.resendSignupOtp(cleanEmail);
      if (res.errorKey || res.errorMessage) {
        if (res.isRateLimited) {
          setCooldownSeconds(res.retryAfterSeconds ?? 60);
        }
        setError(
          res.errorMessage ||
            resolveTranslationKey(t, res.errorKey ?? 'auth.errEmailRateLimit'),
        );
      } else {
        setCooldownSeconds(res.retryAfterSeconds ?? 60);
        setInfoMsg(t.auth.otpResentSuccess);
      }
    } finally {
      resendLockRef.current = false;
      setResending(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#F4FAF6] via-white to-[#E6F4EA] px-4 py-6 sm:px-6">
      <FloatingLeaves />

      <div className="relative z-10 mx-auto flex max-w-5xl items-center justify-between gap-3">
        <Link
          to="/login"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-white px-4 py-2 text-sm font-bold text-emerald-950 shadow-xs transition hover:bg-emerald-50"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.auth.backToLogin}
        </Link>

        <div className="hidden items-center gap-2 sm:flex">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B4332] text-white shadow-xs">
            <Sprout className="h-5 w-5 text-emerald-300" />
          </div>
          <span className="text-base font-extrabold text-[#1B4332]">{t.brand.name}</span>
        </div>

        <LanguageSelector />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 mx-auto mt-8 max-w-md rounded-3xl border border-emerald-100 bg-white/95 p-6 shadow-xl backdrop-blur sm:p-8"
      >
        <div className="flex flex-col items-center text-center">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1B4332] to-[#2D6A4F] text-white shadow-md">
            <MailCheck className="h-8 w-8 text-emerald-200" aria-hidden="true" />
            <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400 text-[#132A1E] shadow-xs">
              <Sprout className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-xs font-extrabold uppercase tracking-wider text-emerald-700">
            {t.brand.name}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#132A1E]">
            {t.auth.verifyOtpTitle}
          </h1>
          <p className="mt-1.5 text-sm text-emerald-950/70">{t.auth.verifyOtpDesc}</p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
          >
            {error}
          </div>
        )}

        {infoMsg && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-bold text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <span>{infoMsg}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleVerify(e)} className="mt-6 space-y-5">
          {hasKnownEmail ? (
            <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm font-bold text-[#132A1E]">
              <Mail className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span className="truncate">{maskEmail(registeredEmail)}</span>
            </div>
          ) : (
            <div>
              <label
                htmlFor="otp-email"
                className="mb-1.5 block text-sm font-bold text-emerald-950"
              >
                {t.auth.emailAddress}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-700/70" />
                <input
                  id="otp-email"
                  type="email"
                  value={registeredEmail}
                  onChange={(e) => setRegisteredEmail(e.target.value)}
                  placeholder={t.auth.emailPlaceholder}
                  disabled={verified}
                  className="min-h-[48px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/30 pl-11 pr-4 text-base text-emerald-950 outline-none focus:border-emerald-600 focus:bg-white disabled:opacity-70"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-2 block text-center text-sm font-bold text-emerald-950">
              {t.auth.otpCodeLabel}
            </label>
            <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
              {digits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                  maxLength={6}
                  aria-label={`OTP digit ${idx + 1}`}
                  value={digit}
                  disabled={verified || verifying}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  onPaste={handlePaste}
                  className="h-12 w-full rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 text-center text-xl font-extrabold text-[#132A1E] outline-none transition focus:border-[#1B4332] focus:bg-white sm:h-14"
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={verifying || verified || otpValue.length !== 6}
            aria-busy={verifying}
            className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-5 py-3 text-base font-bold text-white shadow-md transition hover:bg-[#143326] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {verifying ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <ShieldCheck className="h-5 w-5" />
            )}
            {verifying ? t.auth.verifyingOtp : t.auth.verifyOtpBtn}
          </button>
        </form>

        <div className="mt-5 flex flex-col items-center gap-3 border-t border-emerald-100 pt-5">
          <button
            type="button"
            disabled={resending || cooldownSeconds > 0 || verified}
            onClick={() => void handleResend()}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-950 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {resending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            {cooldownSeconds > 0
              ? format(t.auth.resendOtpIn, { sec: cooldownSeconds })
              : t.auth.resendOtpBtn}
          </button>

          <Link to="/login" className="text-sm font-bold text-[#1B4332] hover:underline">
            {t.auth.backToLogin}
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
