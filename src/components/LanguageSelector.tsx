import { Globe } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../i18n/languages';
import type { LanguageCode } from '../types';

export function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const { language } = useLanguage();
  const { syncLanguageToProfile } = useAuth();

  return (
    <label className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-white/95 px-3 py-2 shadow-sm transition hover:border-emerald-400">
      <Globe className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
      <select
        aria-label="Select Language"
        value={language}
        onChange={(e) => void syncLanguageToProfile(e.target.value as LanguageCode)}
        className={`cursor-pointer bg-transparent font-semibold text-emerald-950 outline-none ${
          compact ? 'text-sm' : 'text-sm sm:text-base'
        }`}
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.nativeName} ({lang.name})
          </option>
        ))}
      </select>
    </label>
  );
}
