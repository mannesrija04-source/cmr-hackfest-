import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, LogIn, Mail, Sprout } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LanguageSelector } from '../components/LanguageSelector';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { getRememberedIdentifier } from '../services/authService';
import { resolveTranslationKey } from '../utils/i18nPath';

interface LoginLocationState {
  verifiedEmail?: string;
  emailVerifiedBanner?: boolean;
}

export function LoginPage() {
  const { t } = useLanguage();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = (location.state as LoginLocationState | null) ?? null;

  const [identifier, setIdentifier] = useState(
    () => locationState?.verifiedEmail || getRememberedIdentifier(),
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => Boolean(getRememberedIdentifier()));
  const [error, setError] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setUnverifiedEmail('');
    if (!identifier.trim() || !password) {
      setError(t.auth.errRequired);
      return;
    }

    setSubmitting(true);
    try {
      const res = await login(identifier, password, rememberMe);
      if (res.ok) {
        navigate('/dashboard');
      } else {
        if (res.needsEmailVerification) {
          setUnverifiedEmail(res.pendingEmail || identifier.trim());
        }
        setError(res.errorMessage || resolveTranslationKey(t, res.errorKey ?? 'auth.errLoginFailed'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F4FAF6] via-white to-[#E6F4EA] px-4 py-6 sm:px-6">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-white px-4 py-2 text-sm font-bold text-emerald-950 shadow-xs transition hover:bg-emerald-50"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.nav.home}
        </Link>
        <LanguageSelector />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto mt-8 max-w-md rounded-3xl border border-emerald-100 bg-white p-6 shadow-xl sm:p-8"
      >
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1B4332] text-white shadow-md">
            <Sprout className="h-8 w-8 text-emerald-300" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#132A1E]">{t.auth.loginTitle}</h1>
          <p className="mt-1.5 text-sm text-emerald-950/70">{t.auth.loginSubtitle}</p>
        </div>

        {locationState?.emailVerifiedBanner && !error && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <span>{t.auth.otpVerifiedSuccess}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-5 space-y-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
          >
            <p>{error}</p>
            {unverifiedEmail && (
              <Link
                to="/verify-otp"
                state={{ email: unverifiedEmail }}
                className="inline-block font-extrabold text-[#1B4332] underline"
              >
                {t.auth.goToVerifyOtp} →
              </Link>
            )}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-id" className="mb-1.5 block text-sm font-bold text-emerald-950">
              {t.auth.emailOrPhone}
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-700/70" />
              <input
                id="login-id"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={t.auth.emailOrPhonePlaceholder}
                className="min-h-[50px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/30 pl-11 pr-4 text-base text-emerald-950 outline-none transition focus:border-emerald-600 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-sm font-bold text-emerald-950">
              {t.auth.password}
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-700/70" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="min-h-[50px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/30 pl-11 pr-12 text-base text-emerald-950 outline-none transition focus:border-emerald-600 focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                title={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl p-1.5 text-emerald-800 hover:bg-emerald-100"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-emerald-950">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-emerald-300 accent-[#1B4332]"
              />
              {t.auth.rememberMe}
            </label>
            <Link
              to="/forgot-password"
              className="text-sm font-bold text-emerald-700 hover:underline"
            >
              {t.auth.forgotPassword}
            </Link>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-5 py-3 text-base font-bold text-white shadow-md transition hover:bg-[#143326] disabled:opacity-60"
          >
            <LogIn className="h-5 w-5" />
            {submitting ? t.common.loading : t.auth.loginBtn}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-emerald-950/75">
          {t.auth.noAccount}{' '}
          <Link to="/signup" className="font-extrabold text-[#1B4332] underline">
            {t.auth.createAccount}
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
