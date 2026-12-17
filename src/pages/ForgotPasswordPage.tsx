import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { LanguageSelector } from '../components/LanguageSelector';
import { useLanguage } from '../context/LanguageContext';
import { authService, validatePasswordStrength } from '../services/authService';

export function ForgotPasswordPage() {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [canResetLocally, setCanResetLocally] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [error, setError] = useState('');

  const handleSendReset = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(t.auth.errInvalidEmail);
      return;
    }
    const res = await authService.sendPasswordReset(email);
    setSent(res.ok);
    setCanResetLocally(res.canResetLocally);
  };

  const handleLocalReset = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!validatePasswordStrength(newPassword).isValid) {
      setError(t.auth.errPasswordRules);
      return;
    }
    const ok = await authService.resetLocalPassword(email, newPassword);
    if (ok) {
      setUpdated(true);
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
            <KeyRound className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#132A1E]">{t.auth.forgotTitle}</h1>
          <p className="mt-1.5 text-sm text-emerald-950/70">{t.auth.forgotDesc}</p>
        </div>

        {error && (
          <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
            {error}
          </div>
        )}

        {sent && (
          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <span>{t.auth.resetSent}</span>
          </div>
        )}

        {!canResetLocally && !updated && (
          <form onSubmit={(e) => void handleSendReset(e)} className="mt-6 space-y-4">
            <div>
              <label htmlFor="fp-email" className="mb-1.5 block text-sm font-bold text-emerald-950">
                {t.auth.emailAddress}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-700/70" />
                <input
                  id="fp-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.auth.emailPlaceholder}
                  className="min-h-[50px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/30 pl-11 pr-4 text-base outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="min-h-[52px] w-full rounded-2xl bg-[#1B4332] px-5 py-3 text-base font-bold text-white shadow-md transition hover:bg-[#143326]"
            >
              {t.auth.sendResetBtn}
            </button>
          </form>
        )}

        {canResetLocally && !updated && (
          <form onSubmit={(e) => void handleLocalReset(e)} className="mt-6 space-y-4 border-t border-emerald-100 pt-5">
            <p className="text-xs font-medium text-emerald-800">{t.auth.localResetNote}</p>
            <div>
              <label htmlFor="fp-new" className="mb-1.5 block text-sm font-bold text-emerald-950">
                {t.auth.newPasswordLabel}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-700/70" />
                <input
                  id="fp-new"
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className="min-h-[50px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/30 pl-11 pr-12 text-base outline-none focus:border-emerald-600 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((p) => !p)}
                  aria-label={showNew ? t.auth.hidePassword : t.auth.showPassword}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl p-1.5 text-emerald-800 hover:bg-emerald-100"
                >
                  {showNew ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              className="min-h-[52px] w-full rounded-2xl bg-[#1B4332] px-5 py-3 text-base font-bold text-white"
            >
              {t.auth.updatePasswordBtn}
            </button>
          </form>
        )}

        {updated && (
          <div className="mt-6 space-y-4">
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-bold text-emerald-900">
              {t.auth.passwordUpdated}
            </div>
            <Link
              to="/login"
              className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-[#1B4332] font-bold text-white"
            >
              {t.auth.backToLogin}
            </Link>
          </div>
        )}
      </motion.div>
    </div>
  );
}
