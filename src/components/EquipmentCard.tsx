import { motion } from 'framer-motion';
import { Droplets, Fan, Lightbulb, Power } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface EquipmentCardProps {
  device: 'fan' | 'pump' | 'growLight';
  title: string;
  isOn: boolean;
  disabled?: boolean;
  isAutoMode: boolean;
  onToggle: () => void;
}

export function EquipmentCard({
  device,
  title,
  isOn,
  disabled = false,
  isAutoMode,
  onToggle,
}: EquipmentCardProps) {
  const { t } = useLanguage();

  const renderAnimatedIcon = () => {
    if (device === 'fan') {
      return (
        <div
          className={`flex h-14 w-14 items-center justify-center rounded-2xl transition-colors ${
            isOn ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25' : 'bg-emerald-100 text-emerald-800'
          }`}
        >
          <Fan className={`h-8 w-8 ${isOn ? 'animate-spin-fan' : ''}`} aria-hidden="true" />
        </div>
      );
    }

    if (device === 'pump') {
      return (
        <div
          className={`relative flex h-14 w-14 items-center justify-center rounded-2xl transition-colors ${
            isOn ? 'bg-sky-600 text-white shadow-md shadow-sky-600/25' : 'bg-sky-100 text-sky-800'
          }`}
        >
          <Droplets className={`h-8 w-8 ${isOn ? 'animate-water-drop' : ''}`} aria-hidden="true" />
        </div>
      );
    }

    return (
      <div
        className={`flex h-14 w-14 items-center justify-center rounded-2xl transition-colors ${
          isOn
            ? 'animate-light-glow bg-amber-500 text-white shadow-md shadow-amber-500/30'
            : 'bg-amber-100 text-amber-800'
        }`}
      >
        <Lightbulb className="h-8 w-8" aria-hidden="true" />
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex flex-col justify-between rounded-3xl border p-5 shadow-sm transition-all ${
        isOn
          ? 'border-emerald-300 bg-gradient-to-br from-white to-emerald-50/70'
          : 'border-emerald-100 bg-white'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          {renderAnimatedIcon()}
          <div>
            <h3 className="text-lg font-bold text-emerald-950">{title}</h3>
            <span
              className={`mt-0.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-extrabold tracking-wide ${
                isOn ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${isOn ? 'bg-emerald-500' : 'bg-slate-400'}`}
              />
              {isOn ? t.dashboard.on : t.dashboard.off}
            </span>
          </div>
        </div>
      </div>

      {isAutoMode && (
        <p className="mt-3 text-xs leading-relaxed text-emerald-900/65">
          {t.dashboard.autoControlledNote}
        </p>
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={onToggle}
        className={`mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-bold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
          isOn
            ? 'bg-emerald-800 text-white shadow-sm hover:bg-emerald-900'
            : 'border-2 border-emerald-600 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
        }`}
      >
        <Power className="h-5 w-5" aria-hidden="true" />
        {isOn ? t.dashboard.turnOff : t.dashboard.turnOn}
      </button>
    </motion.div>
  );
}
