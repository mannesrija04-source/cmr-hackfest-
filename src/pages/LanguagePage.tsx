import { motion } from 'framer-motion';
import { CheckCircle2, Globe, Volume2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../i18n/languages';
import { isSpeechSupported, speakText } from '../services/speechService';

export function LanguagePage() {
  const { language, t } = useLanguage();
  const { syncLanguageToProfile } = useAuth();

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-[#1B4332]">
            <Globe className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#132A1E] sm:text-3xl">
              {t.languagePage.title}
            </h1>
            <p className="mt-1 text-sm text-emerald-950/70">{t.languagePage.subtitle}</p>
          </div>
        </div>
        <p className="mt-3 text-xs font-bold text-emerald-700">{t.languagePage.savedNote}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SUPPORTED_LANGUAGES.map((lang) => {
          const selected = lang.code === language;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => void syncLanguageToProfile(lang.code)}
              className={`flex min-h-[92px] items-center justify-between rounded-3xl border p-5 text-left transition ${
                selected
                  ? 'border-[#1B4332] bg-[#1B4332] text-white shadow-md'
                  : 'border-emerald-100 bg-white text-emerald-950 hover:border-emerald-300 hover:bg-emerald-50/50'
              }`}
            >
              <div>
                <p className="text-2xl font-extrabold">{lang.nativeName}</p>
                <p
                  className={`mt-0.5 text-sm font-semibold ${
                    selected ? 'text-emerald-200' : 'text-emerald-800/70'
                  }`}
                >
                  {lang.name}
                </p>
              </div>
              {selected && <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-300" />}
            </button>
          );
        })}
      </div>

      {isSpeechSupported() && (
        <button
          type="button"
          onClick={() => speakText(`${t.brand.name}. ${t.brand.tagline}`, language)}
          className="inline-flex min-h-[52px] items-center gap-2.5 rounded-2xl bg-emerald-100 px-6 py-3 text-base font-bold text-emerald-950 transition hover:bg-emerald-200"
        >
          <Volume2 className="h-5 w-5" />
          {t.languagePage.speakSample}
        </button>
      )}
    </motion.div>
  );
}
