import { motion } from 'framer-motion';
import { CheckCircle2, Download, Loader2, X } from 'lucide-react';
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
import { useGreenhouse } from '../hooks/useGreenhouse';
import { useLanguage } from '../hooks/useLanguage';
import { buildPeriodDataset, exportHistoryToCsv } from '../services/historyService';

export function ReportsPage() {
  const { t } = useLanguage();
  const { history, dbLoading, dbError, clearDbError } = useGreenhouse();
  const [range, setRange] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [csvNotice, setCsvNotice] = useState('');

  const dataset = useMemo(() => buildPeriodDataset(history, range), [history, range]);

  const averages = useMemo(() => {
    if (dataset.length === 0) {
      return { temp: '—', hum: '—', light: '—', soil: '—' };
    }
    const count = dataset.length;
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
      temp: `${(sums.temp / count).toFixed(1)} °C`,
      hum: `${Math.round(sums.hum / count)} %`,
      light: `${Math.round(sums.light / count).toLocaleString()} lux`,
      soil: `${Math.round(sums.soil / count)} %`,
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

      {dbLoading && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-semibold text-emerald-900">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Loading historical greenhouse readings from Supabase...</span>
        </div>
      )}

      {dbError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-2xl border border-red-300 bg-red-50 p-3.5 text-sm font-semibold text-red-900"
        >
          <span>{dbError}</span>
          <button type="button" onClick={clearDbError} className="rounded-lg p-1 hover:bg-red-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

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
          <p className="mt-1 text-2xl font-extrabold text-rose-600">{averages.temp}</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-emerald-800/70">{t.reports.avgHumidity}</p>
          <p className="mt-1 text-2xl font-extrabold text-sky-600">{averages.hum}</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-emerald-800/70">{t.reports.avgLight}</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-600">{averages.light}</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-emerald-800/70">{t.reports.avgSoil}</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">{averages.soil}</p>
        </div>
      </div>

      {dataset.length === 0 ? (
        <div className="rounded-3xl border border-emerald-100 bg-white p-10 text-center shadow-sm">
          <p className="text-lg font-extrabold text-[#132A1E]">
            No greenhouse readings recorded yet
          </p>
          <p className="mt-2 text-sm text-emerald-950/70">
            Real readings from your ESP32 hardware or Supabase database will appear here
            automatically.
          </p>
        </div>
      ) : (
        <>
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

      {/* Historical Readings Table */}
      <section className="rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-extrabold text-[#132A1E]">
          Historical Sensor Readings
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-emerald-100 text-xs font-extrabold uppercase text-emerald-900/70">
                <th className="py-2.5 pr-4">Time</th>
                <th className="py-2.5 pr-4">{t.dashboard.temperature}</th>
                <th className="py-2.5 pr-4">{t.dashboard.humidity}</th>
                <th className="py-2.5 pr-4">{t.dashboard.lightIntensity}</th>
                <th className="py-2.5 pr-4">{t.dashboard.soilMoisture}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-50">
              {dataset
                .slice()
                .reverse()
                .slice(0, 15)
                .map((row) => (
                  <tr key={row.timestamp} className="hover:bg-emerald-50/40">
                    <td className="py-2.5 pr-4 font-medium text-emerald-950/80">
                      {new Date(row.timestamp).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-4 font-bold text-rose-600">{row.temperature} °C</td>
                    <td className="py-2.5 pr-4 font-bold text-sky-600">{row.humidity} %</td>
                    <td className="py-2.5 pr-4 font-bold text-amber-600">
                      {row.light.toLocaleString()} lux
                    </td>
                    <td className="py-2.5 pr-4 font-bold text-emerald-700">
                      {row.soilMoisture} %
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
        </>
      )}
    </motion.div>
  );
}
