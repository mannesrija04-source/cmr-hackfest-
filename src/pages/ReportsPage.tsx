import { motion } from 'framer-motion';
import { CheckCircle2, Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useGreenhouse } from '../context/GreenhouseContext';
import { useLanguage } from '../context/LanguageContext';
import { buildPeriodDataset, exportHistoryToCsv } from '../services/historyService';

export function ReportsPage() {
  const { t } = useLanguage();
  const { history } = useGreenhouse();
  const [range, setRange] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [csvNotice, setCsvNotice] = useState('');

  const dataset = useMemo(() => buildPeriodDataset(history, range), [history, range]);

  const averages = useMemo(() => {
    const count = Math.max(1, dataset.length);
    const sums = dataset.reduce(
      (acc, p) => ({
        temp: acc.temp + p.temperature,
        hum: acc.hum + p.humidity,
        light: acc.light + p.light,
        soil: acc.soil + p.soilMoisture,
      }),
      { temp: 0, hum: 0, light: 0, soil: 0 },
    );
    return {
      temp: (sums.temp / count).toFixed(1),
      hum: Math.round(sums.hum / count),
      light: Math.round(sums.light / count).toLocaleString(),
      soil: Math.round(sums.soil / count),
    };
  }, [dataset]);

  const handleDownloadCsv = () => {
    exportHistoryToCsv(dataset, `agrismart-360-${range}-report.csv`);
    setCsvNotice(t.reports.csvSuccess);
    window.setTimeout(() => setCsvNotice(''), 3000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[#132A1E] sm:text-3xl">{t.reports.title}</h1>
          <p className="mt-1 text-sm text-emerald-950/70">{t.reports.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#1B4332] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#143326]"
        >
          <Download className="h-5 w-5" />
          {t.reports.downloadCsv}
        </button>
      </div>

      {csvNotice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-sm font-bold text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          {csvNotice}
        </div>
      )}

      {/* Timeframe Switch */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'daily', label: t.reports.daily },
            { id: 'weekly', label: t.reports.weekly },
            { id: 'monthly', label: t.reports.monthly },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setRange(tab.id)}
            className={`min-h-[44px] rounded-2xl px-4 text-sm font-bold transition ${
              range === tab.id
                ? 'bg-[#1B4332] text-white shadow-sm'
                : 'border border-emerald-200 bg-white text-emerald-950 hover:bg-emerald-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* KPI Averages */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-emerald-800/70">{t.reports.avgTemp}</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-600">{averages.temp} °C</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-emerald-800/70">{t.reports.avgHumidity}</p>
          <p className="mt-1 text-2xl font-extrabold text-sky-600">{averages.hum} %</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-emerald-800/70">{t.reports.avgLight}</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-600">{averages.light} lux</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-emerald-800/70">{t.reports.avgSoil}</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">{averages.soil} %</p>
        </div>
      </div>

      {/* Temperature & Humidity Chart */}
      <section className="rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-extrabold text-[#132A1E]">{t.reports.envTrends}</h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={dataset}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5EFE8" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey="temperature"
                name={`${t.dashboard.temperature} (°C)`}
                stroke="#E11D48"
                strokeWidth={2.5}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="humidity"
                name={`${t.dashboard.humidity} (%)`}
                stroke="#0284C7"
                strokeWidth={2.5}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Soil Moisture & Light History */}
      <section className="rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-extrabold text-[#132A1E]">{t.reports.soilLightTrends}</h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dataset}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5EFE8" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis yAxisId="left" tick={{ fontSize: 12 }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="soilMoisture"
                name={`${t.dashboard.soilMoisture} (%)`}
                stroke="#15803D"
                fill="#86EFAC"
                fillOpacity={0.35}
                strokeWidth={2.5}
              />
              <Area
                yAxisId="right"
                type="monotone"
                dataKey="light"
                name={`${t.dashboard.lightIntensity} (lux)`}
                stroke="#D97706"
                fill="#FDE68A"
                fillOpacity={0.3}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Fan & Pump Activity */}
      <section className="rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-extrabold text-[#132A1E]">
          {t.reports.equipmentActivity}
        </h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dataset}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5EFE8" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Bar
                dataKey="fanActiveMin"
                name={t.reports.fanMinutes}
                fill="#2D6A4F"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="pumpActiveMin"
                name={t.reports.pumpMinutes}
                fill="#0284C7"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </motion.div>
  );
}
