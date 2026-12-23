import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  Clock,
  CloudUpload,
  Cpu,
  Droplet,
  Loader2,
  OctagonAlert,
  RefreshCw,
  ShieldAlert,
  Sprout,
  Sun,
  Thermometer,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EquipmentCard } from '../components/EquipmentCard';
import { SensorCard } from '../components/SensorCard';
import { useAuth } from '../hooks/useAuth';
import { useGreenhouse } from '../hooks/useGreenhouse';
import { useLanguage } from '../hooks/useLanguage';
import { isSpeechSupported, speakText, stopSpeaking } from '../services/speechService';
import type { AlertSeverity } from '../types';
import { resolveTranslationKey } from '../utils/i18nPath';

export function DashboardPage() {
  const { t, language, format } = useLanguage();
  const { user, isCloudAuth } = useAuth();
  const {
    sensorReading,
    hasReadings,
    readingSource,
    equipment,
    automation,
    activeCrop,
    espSettings,
    connectionStatus,
    lastUpdated,
    isInitialLoading,
    dbLoading,
    dbError,
    dbSyncedAt,
    alerts,
    autoLogs,
    history,
    toggleEquipment,
    setControlMode,
    triggerEmergencyStop,
    toggleSimulator,
    refreshNow,
    syncReadingNow,
    clearDbError,
  } = useGreenhouse();

  const [speaking, setSpeaking] = useState(false);

  const cropName = activeCrop.nameKey
    ? resolveTranslationKey(t, activeCrop.nameKey)
    : activeCrop.defaultName;

  const activeAlerts = useMemo(() => alerts.filter((a) => !a.acknowledged), [alerts]);

  const tempStatus: AlertSeverity = !hasReadings
    ? 'normal'
    : sensorReading.temperature > automation.maxTemp + 2
      ? 'critical'
      : sensorReading.temperature > automation.maxTemp || sensorReading.temperature < automation.minTemp
        ? 'warning'
        : 'normal';

  const humStatus: AlertSeverity = !hasReadings
    ? 'normal'
    : sensorReading.humidity < automation.minHumidity - 10
      ? 'critical'
      : sensorReading.humidity < automation.minHumidity || sensorReading.humidity > automation.maxHumidity
        ? 'warning'
        : 'normal';

  const lightStatus: AlertSeverity = !hasReadings
    ? 'normal'
    : sensorReading.light < automation.lightTarget * 0.4
      ? 'critical'
      : sensorReading.light < automation.lightTarget * 0.7
        ? 'warning'
        : 'normal';

  const soilStatus: AlertSeverity = !hasReadings
    ? 'normal'
    : sensorReading.soilMoisture < automation.soilTarget - 12
      ? 'critical'
      : sensorReading.soilMoisture < automation.soilTarget - 4
        ? 'warning'
        : 'normal';

  const recentPoints = history.slice(-14);

  const handleVoiceToggle = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const text = format(t.dashboard.voiceTemplate, {
      crop: cropName,
      temp: sensorReading.temperature,
      humidity: sensorReading.humidity,
      soil: sensorReading.soilMoisture,
      light: sensorReading.light,
      fan: equipment.fan ? t.dashboard.on : t.dashboard.off,
      pump: equipment.pump ? t.dashboard.on : t.dashboard.off,
      growLight: equipment.growLight ? t.dashboard.on : t.dashboard.off,
    });
    setSpeaking(true);
    speakText(text, language, () => setSpeaking(false));
  };

  const latestAutoReason = autoLogs[0];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* Top Action & Title Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-emerald-100 bg-white/95 p-5 shadow-sm md:flex-row md:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-[#132A1E] sm:text-3xl">
              {t.dashboard.title}
            </h1>
            {user && (
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                {user.farmName || user.fullName}
              </span>
            )}
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                readingSource === 'simulator'
                  ? 'bg-teal-100 text-teal-900'
                  : readingSource === 'esp32'
                    ? 'bg-emerald-600 text-white'
                    : readingSource === 'supabase'
                      ? 'bg-sky-100 text-sky-900'
                      : 'bg-slate-100 text-slate-700'
              }`}
            >
              {readingSource === 'simulator'
                ? 'Simulated Demo'
                : readingSource === 'esp32'
                  ? 'ESP32 Live'
                  : readingSource === 'supabase'
                    ? 'Supabase Cloud'
                    : readingSource === 'cache'
                      ? 'Cached Reading'
                      : 'Waiting for Readings'}
            </span>
          </div>
          <p className="mt-1 text-sm text-emerald-950/70">
            {t.dashboard.subtitle}
            {isCloudAuth && dbSyncedAt
              ? ` · Cloud synced ${new Date(dbSyncedAt).toLocaleTimeString()}`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isSpeechSupported() && (
            <button
              type="button"
              onClick={handleVoiceToggle}
              className={`inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold shadow-xs transition ${
                speaking
                  ? 'bg-amber-500 text-white hover:bg-amber-600'
                  : 'bg-emerald-100 text-emerald-950 hover:bg-emerald-200'
              }`}
            >
              {speaking ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              {speaking ? t.dashboard.stopSpeaking : t.dashboard.readAloud}
            </button>
          )}

          <button
            type="button"
            onClick={() => void refreshNow()}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-emerald-200 bg-white px-4 py-2.5 text-sm font-bold text-emerald-950 transition hover:bg-emerald-50"
          >
            <RefreshCw className="h-4 w-4" />
            {t.dashboard.refreshNow}
          </button>

          {isCloudAuth && (
            <button
              type="button"
              disabled={dbLoading || !hasReadings}
              onClick={() => void syncReadingNow()}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-950 transition hover:bg-emerald-100 disabled:opacity-60"
            >
              {dbLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CloudUpload className="h-4 w-4" />
              )}
              Save Reading
            </button>
          )}

          <button
            type="button"
            onClick={() => toggleSimulator(espSettings.connectionMode !== 'simulator')}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-bold transition ${
              espSettings.connectionMode === 'simulator'
                ? 'border-teal-600 bg-teal-600 text-white hover:bg-teal-700'
                : 'border-emerald-200 bg-white text-emerald-950 hover:bg-emerald-50'
            }`}
          >
            <Cpu className="h-4 w-4" />
            {espSettings.connectionMode === 'simulator' ? 'Simulator: ON' : 'Simulator: OFF'}
          </button>

          <button
            type="button"
            onClick={() => void triggerEmergencyStop(!automation.emergencyStop)}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-extrabold shadow-sm transition ${
              automation.emergencyStop
                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                : 'bg-red-600 text-white hover:bg-red-700'
            }`}
          >
            <OctagonAlert className="h-5 w-5" />
            {automation.emergencyStop ? t.dashboard.resetEmergencyBtn : t.dashboard.emergencyStopBtn}
          </button>
        </div>
      </div>

      {/* Supabase Loading / Error Feedback */}
      {dbLoading && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Syncing your greenhouse readings & settings with Supabase...</span>
        </div>
      )}

      {dbError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900"
        >
          <span>{dbError}</span>
          <button
            type="button"
            onClick={clearDbError}
            className="rounded-lg p-1 text-red-800 hover:bg-red-100"
            aria-label={t.common.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Emergency Stop Banner */}
      {automation.emergencyStop && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-900 shadow-xs">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-6 w-6 shrink-0 text-red-600" />
            <p className="text-sm font-extrabold sm:text-base">{t.dashboard.emergencyStopActive}</p>
          </div>
          <button
            type="button"
            onClick={() => void triggerEmergencyStop(false)}
            className="shrink-0 rounded-xl bg-red-700 px-3.5 py-2 text-xs font-bold text-white"
          >
            {t.dashboard.resetEmergencyBtn}
          </button>
        </div>
      )}

      {/* Offline Cached Data Banner — only shown when hardware dropped and no cloud readings exist */}
      {connectionStatus === 'disconnected' &&
        readingSource !== 'supabase' &&
        espSettings.connectionMode === 'live' &&
        !isCloudAuth && (
          <div className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
            <AlertTriangle className="h-6 w-6 shrink-0 text-amber-600" />
            <p className="text-sm font-semibold">{t.dashboard.offlineBanner}</p>
          </div>
        )}

      {/* Simulator Notice Banner */}
      {readingSource === 'simulator' && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/90 px-4 py-3 text-sm font-semibold text-teal-950">
          <span>
            Virtual Simulator is active for demo testing. Simulated values will not overwrite your
            real ESP32 or Supabase readings automatically.
          </span>
          <button
            type="button"
            onClick={() => toggleSimulator(false)}
            className="shrink-0 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800"
          >
            Disable
          </button>
        </div>
      )}

      {/* Summary Strip: Current Crop, Mode Switch, Last Update, Alerts */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          to="/crops"
          className="flex items-center gap-3.5 rounded-2xl border border-emerald-100 bg-white p-4 shadow-xs transition hover:border-emerald-300"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-2xl">
            {activeCrop.emoji}
          </div>
          <div>
            <p className="text-xs font-semibold text-emerald-800/70">{t.dashboard.currentCrop}</p>
            <p className="text-base font-extrabold text-[#132A1E]">{cropName}</p>
          </div>
        </Link>

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-[#1B4332]">
              <Sprout className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-emerald-800/70">
                {automation.mode === 'auto' ? t.dashboard.modeAuto : t.dashboard.modeManual}
              </p>
              <p className="text-sm font-extrabold text-[#132A1E]">
                {automation.mode === 'auto' ? 'AUTO' : 'MANUAL'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void setControlMode(automation.mode === 'auto' ? 'manual' : 'auto')}
            className="min-h-[40px] rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#1B4332] ring-1 ring-emerald-200 transition hover:bg-emerald-100"
          >
            {automation.mode === 'auto' ? t.dashboard.switchToManual : t.dashboard.switchToAuto}
          </button>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-emerald-100 bg-white p-4 shadow-xs">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Clock className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-emerald-800/70">{t.dashboard.lastUpdated}</p>
            <p className="text-sm font-extrabold text-[#132A1E]">
              {hasReadings ? new Date(lastUpdated).toLocaleTimeString() : '—'}
            </p>
          </div>
        </div>

        <Link
          to="/alerts"
          className={`flex items-center justify-between gap-3 rounded-2xl border p-4 shadow-xs transition ${
            activeAlerts.length > 0
              ? 'border-amber-200 bg-amber-50/70 hover:bg-amber-50'
              : 'border-emerald-100 bg-white hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                activeAlerts.length > 0
                  ? 'bg-amber-200/70 text-amber-900'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              <Bell className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-emerald-950/70">
                {t.dashboard.activeAlertsCount}
              </p>
              <p className="text-sm font-extrabold text-[#132A1E]">
                {activeAlerts.length > 0 ? `${activeAlerts.length}` : t.dashboard.allSystemsNormal}
              </p>
            </div>
          </div>
        </Link>
      </div>

      {/* Four Main Environmental Monitoring Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SensorCard
          title={t.dashboard.temperature}
          value={sensorReading.temperature}
          unit="°C"
          icon={Thermometer}
          status={tempStatus}
          variant="gauge"
          percent={((sensorReading.temperature - 10) / 35) * 100}
          sparklineData={recentPoints.map((p) => ({ value: p.temperature }))}
          accentColor="#E11D48"
          targetHint={`${automation.minTemp}–${automation.maxTemp}°C`}
          isLoading={isInitialLoading}
          hasValue={hasReadings}
        />

        <SensorCard
          title={t.dashboard.humidity}
          value={sensorReading.humidity}
          unit="%"
          icon={Droplet}
          status={humStatus}
          variant="ring"
          percent={sensorReading.humidity}
          sparklineData={recentPoints.map((p) => ({ value: p.humidity }))}
          accentColor="#0284C7"
          targetHint={`${automation.minHumidity}–${automation.maxHumidity}%`}
          isLoading={isInitialLoading}
          hasValue={hasReadings}
        />

        <SensorCard
          title={t.dashboard.lightIntensity}
          value={sensorReading.light}
          unit="lux"
          icon={Sun}
          status={lightStatus}
          variant="ring"
          percent={(sensorReading.light / 30000) * 100}
          sparklineData={recentPoints.map((p) => ({ value: p.light }))}
          accentColor="#D97706"
          targetHint={`≥ ${automation.lightTarget.toLocaleString()} lux`}
          isLoading={isInitialLoading}
          hasValue={hasReadings}
        />

        <SensorCard
          title={t.dashboard.soilMoisture}
          value={sensorReading.soilMoisture}
          unit="%"
          icon={Waves}
          status={soilStatus}
          variant="ring"
          percent={sensorReading.soilMoisture}
          sparklineData={recentPoints.map((p) => ({ value: p.soilMoisture }))}
          accentColor="#15803D"
          targetHint={`≥ ${automation.soilTarget}%`}
          isLoading={isInitialLoading}
          hasValue={hasReadings}
        />
      </div>

      {/* Equipment Control Section */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-[#132A1E]">
            {t.dashboard.equipmentControl}
          </h2>
        </div>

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

      {/* Latest Automatic Reason + Farmer Voice Guide */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-emerald-100 bg-white p-5 shadow-xs">
          <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
            {t.dashboard.recentAutoReason}
          </p>
          <p className="mt-2 text-sm font-semibold text-emerald-950">
            {latestAutoReason
              ? format(resolveTranslationKey(t, latestAutoReason.reasonKey), {
                  temp: sensorReading.temperature,
                  maxTemp: automation.maxTemp,
                  soil: sensorReading.soilMoisture,
                  target: automation.soilTarget,
                  light: sensorReading.light,
                  sec: automation.pumpMaxRuntimeSec,
                })
              : t.automation.noActionsYet}
          </p>
          {latestAutoReason && (
            <p className="mt-1.5 text-xs text-emerald-800/60">
              {new Date(latestAutoReason.timestamp).toLocaleTimeString()}
            </p>
          )}
        </div>

        <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-5 shadow-xs">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#1B4332]">
            {t.dashboard.voiceGuideTitle}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-emerald-950/85">
            {t.dashboard.voiceGuideText}
          </p>
        </div>
      </div>
    </motion.div>
  );
}
