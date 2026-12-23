import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  Sprout,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LanguageSelector } from '../components/LanguageSelector';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { getSignUpCooldownSeconds, validatePasswordStrength } from '../services/authService';
import { resolveTranslationKey } from '../utils/i18nPath';

export function SignUpPage() {
  const { t, language } = useLanguage();
  const { signUp } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signupCompleted, setSignupCompleted] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(() => getSignUpCooldownSeconds());
  const submitLockRef = useRef(false);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const strength = validatePasswordStrength(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting || signupCompleted || cooldownSeconds > 0) {
      return;
    }

    setError('');
    setSuccessMsg('');

    if (!fullName.trim() || !phone.trim() || !email.trim() || !password || !confirmPassword) {
      setError(t.auth.errRequired);
      return;
    }

    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    if (!emailOk) {
      setError(t.auth.errInvalidEmail);
      return;
    }

    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setError(t.auth.errInvalidPhone);
      return;
    }

    if (!strength.isValid) {
      setError(t.auth.errPasswordRules);
      return;
    }

    if (password !== confirmPassword) {
      setError(t.auth.errPasswordMismatch);
      return;
    }

    if (!acceptedTerms) {
      setError(t.auth.errTerms);
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const res = await signUp({
        fullName,
        phone,
        email,
        password,
        language,
      });

      if (res.ok) {
        setSignupCompleted(true);
        if (res.needsEmailConfirmation) {
          const targetEmail = res.pendingEmail || email.trim().toLowerCase();
          setSuccessMsg(
            `${t.auth.signupSuccess} Please enter the 6-digit OTP sent to ${targetEmail}.`,
          );
          window.setTimeout(() => {
            navigate('/verify-otp', {
              state: { email: targetEmail },
            });
          }, 900);
        } else {
          setSuccessMsg(t.auth.signupSuccess);
          window.setTimeout(() => {
            navigate('/dashboard');
          }, 900);
        }
      } else {
        if (res.isRateLimited) {
          setCooldownSeconds(res.retryAfterSeconds ?? 60);
          setError(t.auth.errEmailRateLimit);
        } else {
          setError(
            res.errorMessage || resolveTranslationKey(t, res.errorKey ?? 'auth.errLoginFailed'),
          );
        }
      }
    } finally {
      submitLockRef.current = false;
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
        className="mx-auto mt-6 max-w-lg rounded-3xl border border-emerald-100 bg-white p-6 shadow-xl sm:p-8"
      >
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1B4332] text-white shadow-md">
            <Sprout className="h-8 w-8 text-emerald-300" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#132A1E]">{t.auth.signupTitle}</h1>
          <p className="mt-1.5 text-sm text-emerald-950/70">{t.auth.signupSubtitle}</p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
          >
            {error}
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mt-5 flex items-center gap-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            {successMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          <div>
            <label htmlFor="su-name" className="mb-1.5 block text-sm font-bold text-emerald-950">
              {t.auth.fullName}
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-700/70" />
              <input
                id="su-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t.auth.fullNamePlaceholder}
                className="min-h-[48px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/30 pl-11 pr-4 text-base text-emerald-950 outline-none focus:border-emerald-600 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="su-phone" className="mb-1.5 block text-sm font-bold text-emerald-950">
                {t.auth.phoneNumber}
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-700/70" />
                <input
                  id="su-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t.auth.phonePlaceholder}
                  className="min-h-[48px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/30 pl-11 pr-4 text-base text-emerald-950 outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="su-email" className="mb-1.5 block text-sm font-bold text-emerald-950">
                {t.auth.emailAddress}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-700/70" />
                <input
                  id="su-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.auth.emailPlaceholder}
                  className="min-h-[48px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/30 pl-11 pr-4 text-base text-emerald-950 outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
            </div>
          </div>

          {/* Create Password */}
          <div>
            <label htmlFor="su-pass" className="mb-1.5 block text-sm font-bold text-emerald-950">
              {t.auth.createPassword}
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-700/70" />
              <input
                id="su-pass"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="min-h-[48px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/30 pl-11 pr-12 text-base text-emerald-950 outline-none focus:border-emerald-600 focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                title={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl p-1.5 text-emerald-800 hover:bg-emerald-100"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div>
            <label htmlFor="su-confirm" className="mb-1.5 block text-sm font-bold text-emerald-950">
              {t.auth.confirmPassword}
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-700/70" />
              <input
                id="su-confirm"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t.auth.confirmPlaceholder}
                className="min-h-[48px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/30 pl-11 pr-12 text-base text-emerald-950 outline-none focus:border-emerald-600 focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((p) => !p)}
                aria-label={showConfirmPassword ? t.auth.hidePassword : t.auth.showPassword}
                title={showConfirmPassword ? t.auth.hidePassword : t.auth.showPassword}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl p-1.5 text-emerald-800 hover:bg-emerald-100"
              >
                {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Password Strength Indicator + Checklist */}
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3.5">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-950">
              <span>{t.auth.passwordStrength}</span>
              <span>{password ? strengthLabel : '—'}</span>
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

          <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-sm font-medium text-emerald-950">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-emerald-300 accent-[#1B4332]"
            />
            <span>{t.auth.acceptTerms}</span>
          </label>

          <button
            type="submit"
            disabled={submitting || signupCompleted || cooldownSeconds > 0}
            aria-busy={submitting}
            className="mt-2 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-5 py-3 text-base font-bold text-white shadow-md transition hover:bg-[#143326] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <UserPlus className="h-5 w-5" />
            )}
            {submitting
              ? t.auth.creatingAccount
              : cooldownSeconds > 0
                ? `${t.auth.signupBtn} (${cooldownSeconds}s)`
                : t.auth.signupBtn}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-emerald-950/75">
          {t.auth.haveAccount}{' '}
          <Link to="/login" className="font-extrabold text-[#1B4332] underline">
            {t.auth.loginLink}
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
