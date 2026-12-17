import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, OctagonAlert, X } from 'lucide-react';
import { useGreenhouse } from '../context/GreenhouseContext';
import { useLanguage } from '../context/LanguageContext';
import { resolveTranslationKey } from '../utils/i18nPath';

export function ToastNotifications() {
  const { toastAlerts, dismissToast } = useGreenhouse();
  const { t, format } = useLanguage();

  return (
    <div
      className="pointer-events-none fixed right-4 top-20 z-50 flex w-full max-w-sm flex-col gap-2.5 px-2 sm:px-0"
      aria-live="polite"
    >
      <AnimatePresence>
        {toastAlerts.map((alert) => {
          const isCritical = alert.severity === 'critical';
          const isWarning = alert.severity === 'warning';
          const title = resolveTranslationKey(t, alert.titleKey);
          const msg = format(resolveTranslationKey(t, alert.messageKey), alert.messageParams);

          return (
            <motion.div
              key={alert.id}
              initial={{ opacity: 0, x: 50, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 50, scale: 0.95 }}
              transition={{ duration: 0.25 }}
              className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-lg backdrop-blur ${
                isCritical
                  ? 'border-red-300 bg-red-50/95 text-red-950'
                  : isWarning
                    ? 'border-amber-300 bg-amber-50/95 text-amber-950'
                    : 'border-emerald-300 bg-emerald-50/95 text-emerald-950'
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {isCritical ? (
                  <OctagonAlert className="h-5 w-5 text-red-600" />
                ) : isWarning ? (
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">{title}</p>
                <p className="mt-0.5 text-xs leading-relaxed opacity-90">{msg}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(alert.id)}
                className="rounded-lg p-1 opacity-60 transition hover:bg-black/5 hover:opacity-100"
                aria-label="Close notification"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
