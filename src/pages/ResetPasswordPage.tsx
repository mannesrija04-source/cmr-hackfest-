import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LanguageSelector } from '../components/LanguageSelector';
import { useLanguage } from '../hooks/useLanguage';
import { authService, validatePasswordStrength } from '../services/authService';
import { supabase } from '../services/supabaseClient';

type RecoveryStatus = 'verifying' | 'ready' | 'invalid' | 'success';

function parseUrlAuthError(): string | null {
  const searchParams = new URLSearchParams(window.location.search);
  const hashString = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashString);

  const errCode =
    searchParams.get('error_code') ||
    hashParams.get('error_code') ||
    searchParams.get('error') ||
    hashParams.get('error');
  const errDesc =
    searchParams.get('error_description') || hashParams.get('error_description');

  if (!errCode && !errDesc) return null;
  if (
    errCode === 'otp_expired' ||
    errCode === 'access_denied' ||
    errDesc?.toLowerCase().includes('expired') ||
    errDesc?.toLowerCase().includes('invalid')
  ) {
    return 'invalid_reset_link';
  }
  return errDesc || 'invalid_reset_link';
}

export function ResetPasswordPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [initialUrlError] = useState<string | null>(() => parseUrlAuthError());
  const [status, setStatus] = useState<RecoveryStatus>(() =>
    initialUrlError || !supabase ? 'invalid' : 'verifying',
  );
  const linkError =
    initialUrlError === 'invalid_reset_link'
      ? ''
      : (initialUrlError ??
        (!supabase ? 'Supabase Authentication is not configured.' : ''));
  const [formError, setFormError] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const strength = validatePasswordStrength(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  useEffect(() => {
    if (initialUrlError || !supabase) {
      return;
    }

    let active = true;
    const client = supabase;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setStatus('ready');
      }
    });

    const verifyRecoverySession = async () => {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const code = searchParams.get('code');

        const initial = await client.auth.getSession();
        if (!active) return;
        if (initial.data.session) {
          setStatus('ready');
          return;
        }

        if (code) {
          const exchanged = await client.auth.exchangeCodeForSession(code);
          if (!active) return;
          if (!exchanged.error && exchanged.data.session) {
            setStatus('ready');
            return;
          }
          setStatus('invalid');
          return;
        }

        // Wait briefly in case hash-based recovery event fires asynchronously
        await new Promise((r) => window.setTimeout(r, 700));
        if (!active) return;
        const retry = await client.auth.getSession();
        if (!active) return;
        setStatus(retry.data.session ? 'ready' : 'invalid');
      } catch {
        if (!active) return;
        setStatus('invalid');
      }
    };

    void verifyRecoverySession();

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [initialUrlError]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!newPassword || !confirmPassword) {
      setFormError(t.auth.errRequired);
      return;
    }

    if (!strength.isValid) {
      setFormError(t.auth.errPasswordRules);
      return;
    }

    if (newPassword !== confirmPassword) {
      setFormError(t.auth.errPasswordMismatch);
      return;
    }

    setSubmitting(true);
    try {
      const res = await authService.updateRecoveryPassword(newPassword);
      if (res.ok) {
        setStatus('success');
        window.setTimeout(() => {
          navigate('/login', { replace: true });
        }, 2000);
      } else {
        setFormError(res.errorMessage || t.auth.invalidResetLink);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const ruleList = [
    { ok: strength.minLength, label: t.auth.ruleLength },
    { ok: strength.hasUpper, label: t.auth.ruleUpper },
    { ok: strength.hasLower, label: t.auth.ruleLower },
    { ok: strength.hasNumber, label: t.auth.ruleNumber },
    { ok: strength.hasSpecial, label: t.auth.ruleSpecial },
    { ok: passwordsMatch, label: t.auth.ruleMatch },
  ];

  const strengthLabel =
    strength.score <= 2
      ? t.auth.strengthWeak
      : strength.score === 3
        ? t.auth.strengthFair
        : strength.score === 4
          ? t.auth.strengthGood
          : t.auth.strengthStrong;

  const strengthBarColor =
    strength.score <= 2
      ? 'bg-red-500'
      : strength.score === 3
        ? 'bg-amber-500'
        : strength.score === 4
          ? 'bg-lime-500'
          : 'bg-emerald-600';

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
            <KeyRound className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#132A1E]">{t.auth.forgotTitle}</h1>
        </div>

        {status === 'verifying' && (
          <div className="mt-6 flex flex-col items-center gap-3 py-6 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-700" />
            <p className="text-sm font-semibold text-emerald-950/75">
              {t.auth.verifyingResetLink}
            </p>
          </div>
        )}

        {status === 'invalid' && (
          <div className="mt-6 space-y-4">
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <span>{linkError || t.auth.invalidResetLink}</span>
            </div>
            <Link
              to="/forgot-password"
              className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-[#1B4332] px-5 font-bold text-white transition hover:bg-[#143326]"
            >
              {t.auth.requestNewResetLink}
            </Link>
          </div>
        )}

        {status === 'success' && (
          <div className="mt-6 space-y-4">
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-bold text-emerald-900"
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <span>{t.auth.passwordUpdated}</span>
            </div>
            <Link
              to="/login"
              className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-[#1B4332] font-bold text-white transition hover:bg-[#143326]"
            >
              {t.auth.backToLogin}
            </Link>
          </div>
        )}

        {status === 'ready' && (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            {formError && (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
              >
                {formError}
              </div>
            )}

            <div>
              <label htmlFor="rp-new" className="mb-1.5 block text-sm font-bold text-emerald-950">
                {t.auth.newPassword}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-700/70" />
                <input
                  id="rp-new"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className="min-h-[50px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/30 pl-11 pr-12 text-base outline-none focus:border-emerald-600 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((p) => !p)}
                  aria-label={showNew ? t.auth.hidePassword : t.auth.showPassword}
                  title={showNew ? t.auth.hidePassword : t.auth.showPassword}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl p-1.5 text-emerald-800 hover:bg-emerald-100"
                >
                  {showNew ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="rp-confirm"
                className="mb-1.5 block text-sm font-bold text-emerald-950"
              >
                {t.auth.confirmNewPassword}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-700/70" />
                <input
                  id="rp-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t.auth.confirmPlaceholder}
                  className="min-h-[50px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/30 pl-11 pr-12 text-base outline-none focus:border-emerald-600 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((p) => !p)}
                  aria-label={showConfirm ? t.auth.hidePassword : t.auth.showPassword}
                  title={showConfirm ? t.auth.hidePassword : t.auth.showPassword}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl p-1.5 text-emerald-800 hover:bg-emerald-100"
                >
                  {showConfirm ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3.5">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-950">
                <span>{t.auth.passwordStrength}</span>
                <span>{newPassword ? strengthLabel : '—'}</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                <div
                  className={`h-full transition-all duration-300 ${strengthBarColor}`}
                  style={{ width: `${(strength.score / 5) * 100}%` }}
                />
              </div>

              <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {ruleList.map((rule) => (
                  <div
                    key={rule.label}
                    className={`flex items-center gap-1.5 text-xs font-semibold ${
                      rule.ok ? 'text-emerald-800' : 'text-emerald-950/55'
                    }`}
                  >
                    {rule.ok ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : (
                      <X className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    )}
                    <span>{rule.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-5 py-3 text-base font-bold text-white shadow-md transition hover:bg-[#143326] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-5 w-5 animate-spin" />}
              {submitting ? t.common.loading : t.auth.updatePasswordBtn}
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}
