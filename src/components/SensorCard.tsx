import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import { useLanguage } from '../hooks/useLanguage';
import type { AlertSeverity } from '../types';

interface SensorCardProps {
  title: string;
  value: number;
  unit: string;
  icon: LucideIcon;
  status: AlertSeverity;
  percent: number; // 0-100 for circular progress / gauge
  variant?: 'gauge' | 'ring';
  sparklineData: { value: number }[];
  accentColor: string;
  targetHint: string;
  isLoading?: boolean;
  hasValue?: boolean;
}

export function SensorCard({
  title,
  value,
  unit,
  icon: Icon,
  status,
  percent,
  variant = 'ring',
  sparklineData,
  accentColor,
  targetHint,
  isLoading = false,
  hasValue = true,
}: SensorCardProps) {
  const { t } = useLanguage();

  if (isLoading) {
    return (
      <div className="animate-pulse rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="h-10 w-10 rounded-2xl bg-emerald-100" />
          <div className="h-6 w-20 rounded-full bg-emerald-100" />
        </div>
        <div className="mt-4 h-8 w-28 rounded-xl bg-emerald-100" />
        <div className="mt-3 h-14 w-full rounded-xl bg-emerald-50" />
      </div>
    );
  }

  const clamped = hasValue ? Math.min(100, Math.max(0, percent)) : 0;
  const statusStyles: Record<AlertSeverity, { badge: string; dot: string; label: string }> = {
    normal: {
      badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      dot: 'bg-emerald-500',
      label: t.dashboard.statusNormal,
    },
    warning: {
      badge: 'bg-amber-50 text-amber-800 border-amber-200',
      dot: 'bg-amber-500',
      label: t.dashboard.statusWarning,
    },
    critical: {
      badge: 'bg-red-50 text-red-800 border-red-200',
      dot: 'bg-red-500',
      label: t.dashboard.statusCritical,
    },
  };

  const st = statusStyles[status];
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  // Semi-circle gauge for temperature
  const gaugeRadius = 30;
  const gaugeArc = Math.PI * gaugeRadius;
  const gaugeOffset = gaugeArc - (clamped / 100) * gaugeArc;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      whileHover={{ y: -2 }}
      className="flex flex-col justify-between rounded-3xl border border-emerald-100 bg-white/95 p-5 shadow-sm transition-shadow hover:shadow-md"
    >
      {/* Top row: Icon + Title + Status badge */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
            style={{ backgroundColor: `${accentColor}1A`, color: accentColor }}
          >
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-emerald-950/75">{title}</h3>
            <p className="text-xs text-emerald-800/55">{targetHint}</p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${st.badge}`}
        >
          <span className="relative flex h-2 w-2">
            <span
              className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${st.dot}`}
            />
            <span className={`relative inline-flex h-2 w-2 rounded-full ${st.dot}`} />
          </span>
          {st.label}
        </span>
      </div>

      {/* Middle row: Large reading + animated gauge / circular progress */}
      <div className="mt-4 flex items-center justify-between gap-3">
        <motion.div
          key={value}
          initial={{ scale: 0.96, opacity: 0.7 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.25 }}
          className="flex items-baseline gap-1.5"
        >
          <span className="text-3xl font-extrabold tracking-tight text-emerald-950 sm:text-4xl">
            {hasValue ? value.toLocaleString() : '—'}
          </span>
          <span className="text-base font-bold text-emerald-700">{hasValue ? unit : ''}</span>
        </motion.div>

        {variant === 'gauge' ? (
          <div className="relative flex h-12 w-20 items-end justify-center">
            <svg viewBox="0 0 72 42" className="h-12 w-20 overflow-visible">
              <path
                d="M 6 36 A 30 30 0 0 1 66 36"
                fill="none"
                stroke="#E5E7EB"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <motion.path
                d="M 6 36 A 30 30 0 0 1 66 36"
                fill="none"
                stroke={accentColor}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={gaugeArc}
                animate={{ strokeDashoffset: gaugeOffset }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
            </svg>
            <span className="absolute bottom-0 text-[11px] font-bold text-emerald-900/70">
              {Math.round(clamped)}%
            </span>
          </div>
        ) : (
          <div className="relative flex h-14 w-14 items-center justify-center">
            <svg className="h-14 w-14 -rotate-90" viewBox="0 0 60 60">
              <circle
                cx="30"
                cy="30"
                r={radius}
                fill="none"
                stroke="#E5E7EB"
                strokeWidth="6"
              />
              <motion.circle
                cx="30"
                cy="30"
                r={radius}
                fill="none"
                stroke={accentColor}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                animate={{ strokeDashoffset }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
            </svg>
            <span className="absolute text-[11px] font-bold text-emerald-900">
              {Math.round(clamped)}%
            </span>
          </div>
        )}
      </div>

      {/* Bottom: Mini historical sparkline */}
      <div className="mt-3 h-14 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={sparklineData}>
            <defs>
              <linearGradient id={`grad-${title.replace(/\s+/g, '')}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={accentColor} stopOpacity={0.35} />
                <stop offset="95%" stopColor={accentColor} stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <Area
              type="monotone"
              dataKey="value"
              stroke={accentColor}
              strokeWidth={2}
              fill={`url(#grad-${title.replace(/\s+/g, '')})`}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </motion.div>
  );
}
