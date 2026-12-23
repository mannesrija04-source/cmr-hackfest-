import { motion } from 'framer-motion';
import {
  Activity,
  Bot,
  CheckCircle2,
  Hand,
  Loader2,
  OctagonAlert,
  Save,
  ShieldAlert,
  WifiOff,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { EquipmentCard } from '../components/EquipmentCard';
import { useGreenhouse } from '../hooks/useGreenhouse';
import { useLanguage } from '../hooks/useLanguage';
import { resolveTranslationKey } from '../utils/i18nPath';

export function AutomationPage() {
  const { t, format } = useLanguage();
  const {
    sensorReading,
    equipment,
    automation,
    connectionStatus,
    autoLogs,
    dbLoading,
    dbError,
    clearDbError,
    setControlMode,
    toggleEquipment,
    saveAutomationConfig,
    triggerEmergencyStop,
  } = useGreenhouse();

  const [draftOverride, setDraftOverride] = useState<typeof automation | null>(null);
  const [savedMsg, setSavedMsg] = useState('');

  const draft = draftOverride ?? automation;

  const handleSaveRules = async (e: FormEvent) => {
    e.preventDefault();
    await saveAutomationConfig(draft);
    setDraftOverride(null);
    setSavedMsg(t.automation.rulesSaved);
    window.setTimeout(() => setSavedMsg(''), 3500);
  };

  const sensors = [
    { name: 'DHT22 (Temp & Humidity)', ok: sensorReading.sensorsOk.dht22 },
    { name: 'BH1750 (Light Intensity)', ok: sensorReading.sensorsOk.bh1750 },
    { name: 'Capacitive Soil Moisture', ok: sensorReading.sensorsOk.soil },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm">
        <h1 className="text-2xl font-extrabold text-[#132A1E] sm:text-3xl">
          {t.automation.title}
        </h1>
        <p className="mt-1 text-sm text-emerald-950/70">{t.automation.subtitle}</p>
      </div>

      {dbLoading && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-semibold text-emerald-900">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Syncing automation settings with Supabase...</span>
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

      {savedMsg && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-bold text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          {savedMsg}
        </div>
      )}

      {/* Operating Mode Switch */}
      <section className="grid gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={() => void setControlMode('auto')}
          className={`flex items-start gap-4 rounded-3xl border p-5 text-left transition ${
            automation.mode === 'auto'
              ? 'border-[#1B4332] bg-[#1B4332] text-white shadow-md'
              : 'border-emerald-200 bg-white text-emerald-950 hover:bg-emerald-50'
          }`}
        >
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
              automation.mode === 'auto'
                ? 'bg-emerald-400 text-[#132A1E]'
                : 'bg-emerald-100 text-[#1B4332]'
            }`}
          >
            <Bot className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold">{t.automation.autoModeTitle}</h2>
            <p
              className={`mt-1 text-sm ${
                automation.mode === 'auto' ? 'text-emerald-100' : 'text-emerald-950/70'
              }`}
            >
              {t.automation.autoModeDesc}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => void setControlMode('manual')}
          className={`flex items-start gap-4 rounded-3xl border p-5 text-left transition ${
            automation.mode === 'manual'
              ? 'border-[#1B4332] bg-[#1B4332] text-white shadow-md'
              : 'border-emerald-200 bg-white text-emerald-950 hover:bg-emerald-50'
          }`}
        >
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
              automation.mode === 'manual'
                ? 'bg-emerald-400 text-[#132A1E]'
                : 'bg-emerald-100 text-[#1B4332]'
            }`}
          >
            <Hand className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold">{t.automation.manualModeTitle}</h2>
            <p
              className={`mt-1 text-sm ${
                automation.mode === 'manual' ? 'text-emerald-100' : 'text-emerald-950/70'
              }`}
            >
              {t.automation.manualModeDesc}
            </p>
          </div>
        </button>
      </section>

      {/* Threshold Configuration + Safety Controls */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={(e) => void handleSaveRules(e)}
          className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-extrabold text-[#132A1E]">{t.automation.thresholdsTitle}</h2>
          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-bold text-emerald-950">
                {t.automation.tempThreshold}
              </label>
              <input
                type="number"
                step="0.5"
                value={draft.maxTemp}
                onChange={(e) => setDraftOverride({ ...draft, maxTemp: Number(e.target.value) })}
                className="min-h-[48px] w-full rounded-2xl border border-emerald-200 px-4 text-base font-semibold"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-bold text-emerald-950">
                {t.automation.soilThreshold}
              </label>
              <input
                type="number"
                value={draft.soilTarget}
                onChange={(e) =>
                  setDraftOverride({ ...draft, soilTarget: Number(e.target.value) })
                }
                className="min-h-[48px] w-full rounded-2xl border border-emerald-200 px-4 text-base font-semibold"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-bold text-emerald-950">
                {t.automation.lightThreshold}
              </label>
              <input
                type="number"
                step={500}
                value={draft.lightTarget}
                onChange={(e) =>
                  setDraftOverride({ ...draft, lightTarget: Number(e.target.value) })
                }
                className="min-h-[48px] w-full rounded-2xl border border-emerald-200 px-4 text-base font-semibold"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-bold text-emerald-950">
                {t.automation.pumpMaxRuntime}
              </label>
              <input
                type="number"
                min={10}
                max={600}
                value={draft.pumpMaxRuntimeSec}
                onChange={(e) =>
                  setDraftOverride({ ...draft, pumpMaxRuntimeSec: Number(e.target.value) })
                }
                className="min-h-[48px] w-full rounded-2xl border border-emerald-200 px-4 text-base font-semibold"
              />
            </div>

            <button
              type="submit"
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1B4332] px-5 font-bold text-white shadow-sm hover:bg-[#143326]"
            >
              <Save className="h-5 w-5" />
              {t.automation.saveThresholds}
            </button>
          </div>
        </form>

        {/* Safety Controls & Sensor Health */}
        <div className="space-y-4">
          <div className="rounded-3xl border border-red-200 bg-red-50/70 p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <OctagonAlert className="mt-0.5 h-7 w-7 shrink-0 text-red-600" />
              <div className="flex-1">
                <h2 className="text-lg font-extrabold text-red-950">
                  {t.automation.emergencyOffTitle}
                </h2>
                <p className="mt-1 text-sm text-red-900/80">{t.automation.emergencyOffDesc}</p>
                <button
                  type="button"
                  onClick={() => void triggerEmergencyStop(!automation.emergencyStop)}
                  className={`mt-4 min-h-[52px] w-full rounded-2xl px-5 font-extrabold text-white shadow-sm transition ${
                    automation.emergencyStop
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {automation.emergencyStop
                    ? t.dashboard.resetEmergencyBtn
                    : t.dashboard.emergencyStopBtn}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#132A1E]">
              <ShieldAlert className="h-5 w-5 text-emerald-700" />
              {t.automation.safetyControlsTitle}
            </h2>

            <div className="mt-4 space-y-2.5">
              {sensors.map((s) => (
                <div
                  key={s.name}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-sm font-bold ${
                    s.ok
                      ? 'border-emerald-100 bg-emerald-50/60 text-emerald-950'
                      : 'border-red-200 bg-red-50 text-red-900'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Activity className="h-4 w-4" />
                    {s.name}
                  </span>
                  <span>{s.ok ? t.automation.sensorOk : t.automation.sensorFault}</span>
                </div>
              ))}

              <div
                className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-sm font-bold ${
                  connectionStatus === 'disconnected'
                    ? 'border-red-200 bg-red-50 text-red-900'
                    : 'border-emerald-100 bg-emerald-50/60 text-emerald-950'
                }`}
              >
                <span className="flex items-center gap-2">
                  <WifiOff className="h-4 w-4" />
                  {t.automation.deviceLink}
                </span>
                <span>
                  {connectionStatus === 'connected'
                    ? t.dashboard.espConnected
                    : connectionStatus === 'simulated'
                      ? t.dashboard.espSimulated
                      : t.dashboard.espDisconnected}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Direct Equipment Control */}
      <section>
        <h2 className="mb-3 text-xl font-extrabold text-[#132A1E]">
          {t.automation.manualControlsTitle}
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <EquipmentCard
            device="fan"
            title={t.dashboard.exhaustFan}
            isOn={equipment.fan}
            disabled={automation.emergencyStop}
            isAutoMode={automation.mode === 'auto'}
            onToggle={() => void toggleEquipment('fan')}
          />
          <EquipmentCard
            device="pump"
            title={t.dashboard.waterPump}
            isOn={equipment.pump}
            disabled={automation.emergencyStop}
            isAutoMode={automation.mode === 'auto'}
            onToggle={() => void toggleEquipment('pump')}
          />
          <EquipmentCard
            device="growLight"
            title={t.dashboard.growLight}
            isOn={equipment.growLight}
            disabled={automation.emergencyStop}
            isAutoMode={automation.mode === 'auto'}
            onToggle={() => void toggleEquipment('growLight')}
          />
        </div>
      </section>

      {/* Automatic Action Reason Log */}
      <section className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-extrabold text-[#132A1E]">{t.automation.actionLogTitle}</h2>
        {autoLogs.length === 0 ? (
          <p className="mt-3 text-sm text-emerald-950/65">{t.automation.noActionsYet}</p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {autoLogs.slice(0, 10).map((log) => (
              <li
                key={log.id}
                className="flex flex-col justify-between gap-1 rounded-2xl border border-emerald-100 bg-emerald-50/40 px-4 py-3 sm:flex-row sm:items-center"
              >
                <span className="text-sm font-semibold text-emerald-950">
                  {format(resolveTranslationKey(t, log.reasonKey), {
                    temp: sensorReading.temperature,
                    maxTemp: automation.maxTemp,
                    soil: sensorReading.soilMoisture,
                    target: automation.soilTarget,
                    light: sensorReading.light,
                    sec: automation.pumpMaxRuntimeSec,
                  })}
                </span>
                <span className="shrink-0 text-xs font-bold text-emerald-800/60">
                  {new Date(log.timestamp).toLocaleTimeString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </motion.div>
  );
}
