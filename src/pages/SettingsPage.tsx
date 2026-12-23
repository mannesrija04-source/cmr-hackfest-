import { motion } from 'framer-motion';
import { CheckCircle2, Cpu, Radio, Save, Trash2, Wifi, WifiOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useGreenhouse } from '../hooks/useGreenhouse';
import { useLanguage } from '../hooks/useLanguage';
import { esp32Service } from '../services/esp32Service';
import type { Esp32ConnectionMode } from '../types';

export function SettingsPage() {
  const { t } = useLanguage();
  const { espSettings, updateEspSettings, clearOfflineData } = useGreenhouse();

  const [mode, setMode] = useState<Esp32ConnectionMode>(espSettings.connectionMode);
  const [baseUrl, setBaseUrl] = useState(espSettings.baseUrl);
  const [pollMs, setPollMs] = useState(espSettings.pollIntervalMs);
  const [cloudSync, setCloudSync] = useState(espSettings.cloudSyncEnabled);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<'ok' | 'fail' | null>(null);
  const [savedNotice, setSavedNotice] = useState('');

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    updateEspSettings({
      connectionMode: mode,
      baseUrl: baseUrl.trim() || 'http://192.168.4.1',
      pollIntervalMs: pollMs,
      cloudSyncEnabled: cloudSync,
    });
    setSavedNotice(t.settings.settingsSaved);
    window.setTimeout(() => setSavedNotice(''), 3000);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const ok = await esp32Service.testConnection(baseUrl);
    setTestResult(ok ? 'ok' : 'fail');
    setTesting(false);
  };

  const handleClearCache = () => {
    clearOfflineData();
    setSavedNotice(t.settings.cacheCleared);
    window.setTimeout(() => setSavedNotice(''), 3000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto max-w-3xl space-y-6"
    >
      <div className="rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm">
        <h1 className="text-2xl font-extrabold text-[#132A1E] sm:text-3xl">
          {t.settings.title}
        </h1>
        <p className="mt-1 text-sm text-emerald-950/70">{t.settings.subtitle}</p>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-bold text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          {savedNotice}
        </div>
      )}

      <form
        onSubmit={(e) => handleSave(e)}
        className="space-y-5 rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm"
      >
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#132A1E]">
          <Radio className="h-5 w-5 text-emerald-700" />
          {t.settings.espSection}
        </h2>

        <div>
          <label className="mb-2 block text-sm font-bold text-emerald-950">
            {t.settings.espMode}
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode('live')}
              className={`flex min-h-[54px] items-center gap-3 rounded-2xl border px-4 text-left text-sm font-bold transition ${
                mode === 'live'
                  ? 'border-[#1B4332] bg-[#1B4332] text-white'
                  : 'border-emerald-200 bg-emerald-50/40 text-emerald-950'
              }`}
            >
              <Wifi className="h-5 w-5 shrink-0" />
              <span>{t.settings.liveHardware}</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('simulator')}
              className={`flex min-h-[54px] items-center gap-3 rounded-2xl border px-4 text-left text-sm font-bold transition ${
                mode === 'simulator'
                  ? 'border-[#1B4332] bg-[#1B4332] text-white'
                  : 'border-emerald-200 bg-emerald-50/40 text-emerald-950'
              }`}
            >
              <Cpu className="h-5 w-5 shrink-0" />
              <span>{t.settings.simulatorMode}</span>
            </button>
          </div>
          <p className="mt-2 text-xs text-emerald-900/70">
            Simulator mode generates demo sensor readings locally and will never overwrite your
            real ESP32 or Supabase readings.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-bold text-emerald-950">
            {t.settings.espUrl}
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="http://192.168.4.1"
              className="min-h-[48px] flex-1 rounded-2xl border border-emerald-200 px-4 text-base font-medium"
            />
            <button
              type="button"
              onClick={() => void handleTest()}
              disabled={testing}
              className="min-h-[48px] rounded-2xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-bold text-emerald-950 hover:bg-emerald-100"
            >
              {testing ? t.settings.testing : t.settings.testConnection}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-emerald-900/65">{t.settings.espUrlHelp}</p>

          {testResult === 'ok' && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              {t.settings.connectionOk}
            </p>
          )}
          {testResult === 'fail' && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-red-700">
              <WifiOff className="h-4 w-4" />
              {t.settings.connectionFail}
            </p>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-bold text-emerald-950">
            {t.settings.pollInterval}
          </label>
          <select
            value={pollMs}
            onChange={(e) => setPollMs(Number(e.target.value))}
            className="min-h-[48px] w-full rounded-2xl border border-emerald-200 px-4 text-base font-semibold"
          >
            <option value={2000}>2 {t.common.seconds}</option>
            <option value={4000}>4 {t.common.seconds}</option>
            <option value={8000}>8 {t.common.seconds}</option>
            <option value={15000}>15 {t.common.seconds}</option>
          </select>
        </div>

        <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 text-sm font-bold text-emerald-950">
          <input
            type="checkbox"
            checked={cloudSync}
            onChange={(e) => setCloudSync(e.target.checked)}
            className="h-4 w-4 accent-[#1B4332]"
          />
          <span>{t.settings.cloudSync}</span>
        </label>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-6 font-bold text-white shadow-sm hover:bg-[#143326]"
          >
            <Save className="h-5 w-5" />
            {t.settings.saveSettings}
          </button>

          <button
            type="button"
            onClick={handleClearCache}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-5 text-sm font-bold text-red-700 hover:bg-red-100"
          >
            <Trash2 className="h-4 w-4" />
            {t.settings.clearCache}
          </button>
        </div>
      </form>

      {/* ESP32 Endpoint Summary */}
      <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-extrabold text-[#132A1E]">{t.settings.apiDocsTitle}</h2>
        <div className="mt-3 space-y-2.5 font-mono text-xs text-emerald-950">
          <div className="rounded-xl bg-emerald-50 p-3">
            <strong>GET /data</strong> — DHT22 (temp, humidity), BH1750 (light), Soil Moisture,
            Relays (fan, pump, growLight), Mode, SensorsOk
          </div>
          <div className="rounded-xl bg-emerald-50 p-3">
            <strong>POST /control</strong> —{' '}
            {`{ "device": "fan" | "pump" | "growLight" | "emergencyStop", "state": true }`}
          </div>
          <div className="rounded-xl bg-emerald-50 p-3">
            <strong>POST /settings</strong> —{' '}
            {`{ "mode": "auto", "activeCrop": "tomato", "maxTemp": 29, "soilTarget": 65, "lightTarget": 18000, "pumpMaxRuntimeSec": 45 }`}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
