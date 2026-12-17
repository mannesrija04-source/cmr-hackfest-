import { motion } from 'framer-motion';
import { AlertTriangle, CheckCheck, CheckCircle2, OctagonAlert, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useGreenhouse } from '../context/GreenhouseContext';
import { useLanguage } from '../context/LanguageContext';
import type { AlertSeverity } from '../types';
import { resolveTranslationKey } from '../utils/i18nPath';

export function AlertsPage() {
  const { t, format } = useLanguage();
  const { alerts, acknowledgeAllAlerts, clearReadAlerts } = useGreenhouse();
  const [filter, setFilter] = useState<'all' | AlertSeverity>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return alerts;
    return alerts.filter((a) => a.severity === filter);
  }, [alerts, filter]);

  const filterTabs: { id: 'all' | AlertSeverity; label: string }[] = [
    { id: 'all', label: t.alerts.filterAll },
    { id: 'critical', label: t.alerts.filterCritical },
    { id: 'warning', label: t.alerts.filterWarning },
    { id: 'normal', label: t.alerts.filterNormal },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[#132A1E] sm:text-3xl">{t.alerts.title}</h1>
          <p className="mt-1 text-sm text-emerald-950/70">{t.alerts.subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={acknowledgeAllAlerts}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-emerald-100 px-4 text-sm font-bold text-emerald-950 hover:bg-emerald-200"
          >
            <CheckCheck className="h-4 w-4" />
            {t.alerts.acknowledgeAll}
          </button>
          <button
            type="button"
            onClick={clearReadAlerts}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-emerald-200 bg-white px-4 text-sm font-bold text-emerald-950 hover:bg-emerald-50"
          >
            <Trash2 className="h-4 w-4" />
            {t.alerts.clearRead}
          </button>
        </div>
      </div>

      {/* Severity Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {filterTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[44px] rounded-2xl px-4 text-sm font-bold transition ${
              filter === tab.id
                ? 'bg-[#1B4332] text-white shadow-sm'
                : 'border border-emerald-200 bg-white text-emerald-950 hover:bg-emerald-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-emerald-100 bg-white p-10 text-center shadow-xs">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <p className="mt-3 text-base font-bold text-emerald-950">{t.alerts.noAlerts}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((alert) => {
            const isCritical = alert.severity === 'critical';
            const isWarning = alert.severity === 'warning';
            const title = resolveTranslationKey(t, alert.titleKey);
            const message = format(resolveTranslationKey(t, alert.messageKey), alert.messageParams);

            return (
              <div
                key={alert.id}
                className={`flex items-start gap-4 rounded-3xl border p-4 shadow-xs transition ${
                  isCritical
                    ? 'border-red-300 bg-red-50/90 text-red-950'
                    : isWarning
                      ? 'border-amber-300 bg-amber-50/90 text-amber-950'
                      : 'border-emerald-200 bg-emerald-50/80 text-emerald-950'
                } ${alert.acknowledged ? 'opacity-70' : ''}`}
              >
                <div className="mt-0.5 shrink-0">
                  {isCritical ? (
                    <OctagonAlert className="h-6 w-6 text-red-600" />
                  ) : isWarning ? (
                    <AlertTriangle className="h-6 w-6 text-amber-600" />
                  ) : (
                    <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-extrabold">{title}</h2>
                    <span className="text-xs font-bold opacity-75">
                      {new Date(alert.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed opacity-90">{message}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
