import { motion } from 'framer-motion';
import { CheckCircle2, MapPin, Save, ShieldCheck, Sprout, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../i18n/languages';
import type { LanguageCode } from '../types';

export function ProfilePage() {
  const { t } = useLanguage();
  const { user, isCloudAuth, updateProfile, syncLanguageToProfile } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [farmName, setFarmName] = useState(user?.farmName ?? '');
  const [location, setLocation] = useState(user?.location ?? '');
  const [greenhouseSize, setGreenhouseSize] = useState(user?.greenhouseSize ?? '');
  const [preferredLang, setPreferredLang] = useState<LanguageCode>(user?.language ?? 'en');
  const [savedBanner, setSavedBanner] = useState('');

  if (!user) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await updateProfile({
      ...user,
      fullName: fullName.trim() || user.fullName,
      phone: phone.trim(),
      farmName: farmName.trim() || user.farmName,
      location: location.trim(),
      greenhouseSize: greenhouseSize.trim(),
      language: preferredLang,
    });
    await syncLanguageToProfile(preferredLang);
    setSavedBanner(t.profile.savedSuccess);
    window.setTimeout(() => setSavedBanner(''), 3500);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto max-w-3xl space-y-6"
    >
      <div className="rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1B4332] text-white">
            <User className="h-7 w-7 text-emerald-300" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#132A1E]">{t.profile.title}</h1>
            <p className="mt-0.5 text-sm text-emerald-950/70">{t.profile.subtitle}</p>
          </div>
        </div>
      </div>

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-bold text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          {savedBanner}
        </div>
      )}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-4 rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-bold text-emerald-950">
              {t.auth.fullName}
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="min-h-[48px] w-full rounded-2xl border border-emerald-200 px-4 text-base"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-emerald-950">
              {t.auth.phoneNumber}
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="min-h-[48px] w-full rounded-2xl border border-emerald-200 px-4 text-base"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-emerald-950">
              {t.auth.emailAddress}
            </label>
            <input
              type="email"
              value={user.email}
              disabled
              className="min-h-[48px] w-full rounded-2xl border border-emerald-100 bg-emerald-50/50 px-4 text-base text-emerald-900/70"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-emerald-950">
              {t.nav.language}
            </label>
            <select
              value={preferredLang}
              onChange={(e) => setPreferredLang(e.target.value as LanguageCode)}
              className="min-h-[48px] w-full rounded-2xl border border-emerald-200 px-4 text-base font-semibold"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName} ({l.name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-emerald-950">
              <Sprout className="h-4 w-4 text-emerald-700" />
              {t.profile.farmName}
            </label>
            <input
              type="text"
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              className="min-h-[48px] w-full rounded-2xl border border-emerald-200 px-4 text-base"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-emerald-950">
              <MapPin className="h-4 w-4 text-emerald-700" />
              {t.profile.location}
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="min-h-[48px] w-full rounded-2xl border border-emerald-200 px-4 text-base"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-bold text-emerald-950">
            {t.profile.greenhouseSize}
          </label>
          <input
            type="text"
            value={greenhouseSize}
            onChange={(e) => setGreenhouseSize(e.target.value)}
            className="min-h-[48px] w-full rounded-2xl border border-emerald-200 px-4 text-base"
          />
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-emerald-50/70 p-3.5 text-xs font-bold text-emerald-900">
          <ShieldCheck className="h-5 w-5 text-emerald-700" />
          <span>
            {t.profile.authProvider}:{' '}
            {isCloudAuth ? t.profile.supabaseMode : t.profile.localMode}
          </span>
        </div>

        <button
          type="submit"
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-6 font-bold text-white shadow-sm hover:bg-[#143326]"
        >
          <Save className="h-5 w-5" />
          {t.profile.saveProfile}
        </button>
      </form>
    </motion.div>
  );
}
