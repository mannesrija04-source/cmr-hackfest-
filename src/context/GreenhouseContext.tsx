import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_CROPS } from '../data/crops';
import { useAuth } from '../hooks/useAuth';
import { GreenhouseContext, type GreenhouseContextValue } from '../hooks/useGreenhouse';
import {
  clearEspCache,
  esp32Service,
  loadEspSettings,
  saveEspSettings,
} from '../services/esp32Service';
import {
  greenhouseDbService,
  readingRowToHistoryPoint,
} from '../services/greenhouseDbService';
import {
  appendHistoryPoint,
  loadHistory,
  saveHistory,
} from '../services/historyService';
import { isSupabaseConfigured } from '../services/supabaseClient';
import type {
  AlertItem,
  AlertSeverity,
  AutoActionLog,
  AutomationConfig,
  ControlMode,
  CropProfile,
  EquipmentState,
  Esp32ConnectionStatus,
  Esp32DataResponse,
  Esp32EndpointSettings,
  HistoryPoint,
  ReadingSource,
  SensorReading,
} from '../types';

function scopedKey(base: string, userId?: string): string {
  return userId ? `${base}_${userId}` : base;
}

const CROPS_BASE = 'agrismart_crops_v1';
const ACTIVE_CROP_BASE = 'agrismart_active_crop_v1';
const AUTOMATION_BASE = 'agrismart_automation_v1';
const ALERTS_BASE = 'agrismart_alerts_v1';
const AUTOLOGS_BASE = 'agrismart_autologs_v1';

const EMPTY_READING: SensorReading = {
  temperature: 0,
  humidity: 0,
  light: 0,
  soilMoisture: 0,
  timestamp: '',
  sensorsOk: { dht22: true, bh1750: true, soil: true },
};

function loadStoredCrops(userId?: string): CropProfile[] {
  try {
    const raw = localStorage.getItem(scopedKey(CROPS_BASE, userId));
    return raw ? (JSON.parse(raw) as CropProfile[]) : DEFAULT_CROPS;
  } catch {
    return DEFAULT_CROPS;
  }
}

function defaultAutomationForCrop(crop: CropProfile): AutomationConfig {
  return {
    mode: 'auto',
    minTemp: crop.minTemp,
    maxTemp: crop.maxTemp,
    minHumidity: crop.minHumidity,
    maxHumidity: crop.maxHumidity,
    soilTarget: crop.soilTarget,
    lightTarget: crop.lightTarget,
    pumpMaxRuntimeSec: 45,
    emergencyStop: false,
  };
}

function loadStoredAutomation(crop: CropProfile, userId?: string): AutomationConfig {
  try {
    const raw = localStorage.getItem(scopedKey(AUTOMATION_BASE, userId));
    if (raw) return JSON.parse(raw) as AutomationConfig;
  } catch {
    // ignore
  }
  return defaultAutomationForCrop(crop);
}

function loadStoredAlerts(userId?: string): AlertItem[] {
  try {
    const raw = localStorage.getItem(scopedKey(ALERTS_BASE, userId));
    return raw ? (JSON.parse(raw) as AlertItem[]) : [];
  } catch {
    return [];
  }
}

function loadStoredLogs(userId?: string): AutoActionLog[] {
  try {
    const raw = localStorage.getItem(scopedKey(AUTOLOGS_BASE, userId));
    return raw ? (JSON.parse(raw) as AutoActionLog[]) : [];
  } catch {
    return [];
  }
}

export function GreenhouseProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return (
    <GreenhouseUserProvider key={user?.id ?? 'guest'} userId={user?.id}>
      {children}
    </GreenhouseUserProvider>
  );
}

function GreenhouseUserProvider({
  children,
  userId,
}: {
  children: ReactNode;
  userId?: string;
}) {
  const [crops, setCrops] = useState<CropProfile[]>(() => loadStoredCrops(userId));
  const [activeCropId, setActiveCropId] = useState<string>(
    () => localStorage.getItem(scopedKey(ACTIVE_CROP_BASE, userId)) ?? 'tomato',
  );

  const activeCrop = useMemo(
    () => crops.find((c) => c.id === activeCropId) ?? crops[0] ?? DEFAULT_CROPS[0],
    [activeCropId, crops],
  );

  const [automation, setAutomation] = useState<AutomationConfig>(() =>
    loadStoredAutomation(activeCrop, userId),
  );
  const [espSettings, setEspSettings] = useState<Esp32EndpointSettings>(loadEspSettings);

  const initialHistory = useMemo(() => loadHistory(userId), [userId]);
  const latestCachedPoint = initialHistory[initialHistory.length - 1];

  const [sensorReading, setSensorReading] = useState<SensorReading>(() =>
    latestCachedPoint
      ? {
          temperature: latestCachedPoint.temperature,
          humidity: latestCachedPoint.humidity,
          light: latestCachedPoint.light,
          soilMoisture: latestCachedPoint.soilMoisture,
          timestamp: latestCachedPoint.timestamp,
          sensorsOk: { dht22: true, bh1750: true, soil: true },
        }
      : EMPTY_READING,
  );
  const [hasReadings, setHasReadings] = useState<boolean>(() => Boolean(latestCachedPoint));
  const [readingSource, setReadingSource] = useState<ReadingSource>(() =>
    latestCachedPoint ? 'cache' : 'none',
  );

  const [equipment, setEquipment] = useState<EquipmentState>({
    fan: false,
    pump: false,
    growLight: false,
  });

  const [connectionStatus, setConnectionStatus] = useState<Esp32ConnectionStatus>(() =>
    espSettings.connectionMode === 'simulator' ? 'simulated' : 'connecting',
  );
  const [lastUpdated, setLastUpdated] = useState<string>(
    () => latestCachedPoint?.timestamp || new Date().toISOString(),
  );
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(() =>
    Boolean(userId && isSupabaseConfigured),
  );
  const [dbLoading, setDbLoading] = useState(() => Boolean(userId && isSupabaseConfigured));
  const [dbError, setDbError] = useState<string | null>(null);
  const [dbSyncedAt, setDbSyncedAt] = useState<string | null>(null);

  const [alerts, setAlerts] = useState<AlertItem[]>(() => loadStoredAlerts(userId));
  const [toastAlerts, setToastAlerts] = useState<AlertItem[]>([]);
  const [autoLogs, setAutoLogs] = useState<AutoActionLog[]>(() => loadStoredLogs(userId));
  const [history, setHistory] = useState<HistoryPoint[]>(initialHistory);

  const prevEquipmentRef = useRef<EquipmentState>(equipment);
  const lastAlertKeysRef = useRef<Record<string, number>>({});
  const lastHistoryAppendRef = useRef<number>(0);
  const connectionStatusRef = useRef<Esp32ConnectionStatus>(connectionStatus);
  const espModeRef = useRef(espSettings.connectionMode);

  useEffect(() => {
    connectionStatusRef.current = connectionStatus;
  }, [connectionStatus]);

  useEffect(() => {
    espModeRef.current = espSettings.connectionMode;
  }, [espSettings.connectionMode]);

  // Hydrate user-specific greenhouse_settings and greenhouse_readings from Supabase
  useEffect(() => {
    if (!userId || !isSupabaseConfigured) {
      return;
    }

    let active = true;
    const initialCrops = loadStoredCrops(userId);
    const initialCropId =
      localStorage.getItem(scopedKey(ACTIVE_CROP_BASE, userId)) ?? 'tomato';
    const initialCrop =
      initialCrops.find((c) => c.id === initialCropId) ?? initialCrops[0] ?? DEFAULT_CROPS[0];

    const hydrateFromSupabase = async () => {
      try {
        const [settingsRes, readingsRes] = await Promise.all([
          greenhouseDbService.fetchUserSettings(userId),
          greenhouseDbService.fetchUserReadings(userId, 120),
        ]);

        if (!active) return;

        if (settingsRes.error) {
          setDbError(settingsRes.error);
        } else if (settingsRes.data) {
          const s = settingsRes.data;
          const matchedCrop =
            initialCrops.find(
              (c) =>
                c.id.toLowerCase() === s.crop_name?.toLowerCase() ||
                c.defaultName.toLowerCase() === s.crop_name?.toLowerCase(),
            ) ?? initialCrop;
          const localAuto = loadStoredAutomation(matchedCrop, userId);
          const loadedAuto: AutomationConfig = {
            ...localAuto,
            mode: s.automation_enabled ? 'auto' : 'manual',
            minTemp: Number(s.min_temperature),
            maxTemp: Number(s.max_temperature),
            minHumidity: Number(s.min_humidity),
            maxHumidity: Number(s.max_humidity),
          };
          setActiveCropId(matchedCrop.id);
          setAutomation(loadedAuto);
          localStorage.setItem(scopedKey(ACTIVE_CROP_BASE, userId), matchedCrop.id);
          localStorage.setItem(scopedKey(AUTOMATION_BASE, userId), JSON.stringify(loadedAuto));
          setDbSyncedAt(new Date().toISOString());
        } else {
          // Initialize user's greenhouse_settings row safely on first login without duplicating
          const defaultAuto = loadStoredAutomation(initialCrop, userId);
          const initRes = await greenhouseDbService.ensureUserSettings(
            userId,
            initialCropId,
            defaultAuto,
          );
          if (!active) return;
          if (initRes.error) {
            setDbError(initRes.error);
          } else {
            setDbSyncedAt(new Date().toISOString());
          }
        }

        if (readingsRes.error) {
          setDbError(readingsRes.error);
        } else if (readingsRes.data) {
          if (readingsRes.data.length > 0) {
            const mappedHistory = readingsRes.data.map(readingRowToHistoryPoint);
            setHistory(mappedHistory);
            saveHistory(mappedHistory, userId);

            // Preserve real readings loaded from Supabase unless a live ESP32 hardware unit already connected
            if (connectionStatusRef.current !== 'connected') {
              const latestRow = readingsRes.data[readingsRes.data.length - 1];
              setSensorReading({
                temperature: Number(latestRow.temperature_c),
                humidity: Number(latestRow.humidity_pct),
                light: Number(latestRow.light_lux),
                soilMoisture: Number(latestRow.soil_moisture_pct),
                timestamp: latestRow.recorded_at,
                sensorsOk: { dht22: true, bh1750: true, soil: true },
              });
              setHasReadings(true);
              setReadingSource('supabase');
              setLastUpdated(latestRow.recorded_at);
              setDbSyncedAt(latestRow.recorded_at);
            }
          } else {
            // New user with 0 readings in Supabase: keep an explicit empty state (no fake data)
            setHistory([]);
            saveHistory([], userId);
            if (
              connectionStatusRef.current !== 'connected' &&
              espModeRef.current !== 'simulator'
            ) {
              setSensorReading(EMPTY_READING);
              setHasReadings(false);
              setReadingSource('none');
            }
          }
        }
      } finally {
        if (active) {
          setDbLoading(false);
          setIsInitialLoading(false);
        }
      }
    };

    void hydrateFromSupabase();

    const unsubscribe = greenhouseDbService.subscribeToUserReadings(userId, (row) => {
      if (!active) return;
      const point = readingRowToHistoryPoint(row);
      setHistory((prev) => {
        if (prev.some((p) => p.timestamp === point.timestamp)) return prev;
        const next = [...prev.slice(-143), point].sort(
          (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
        );
        saveHistory(next, userId);
        return next;
      });
      setDbSyncedAt(row.recorded_at);

      // Update live dashboard cards from Supabase Realtime when not actively receiving physical ESP32 packets or running simulator
      if (connectionStatusRef.current !== 'connected' && espModeRef.current !== 'simulator') {
        setSensorReading({
          temperature: Number(row.temperature_c),
          humidity: Number(row.humidity_pct),
          light: Number(row.light_lux),
          soilMoisture: Number(row.soil_moisture_pct),
          timestamp: row.recorded_at,
          sensorsOk: { dht22: true, bh1750: true, soil: true },
        });
        setHasReadings(true);
        setReadingSource('supabase');
        setLastUpdated(row.recorded_at);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [userId]);

  const persistSettingsToCloud = useCallback(
    async (nextCropId: string, nextAuto: AutomationConfig, _nextCrops?: CropProfile[]) => {
      if (!userId || !isSupabaseConfigured) return;
      const res = await greenhouseDbService.saveUserSettings(userId, nextCropId, nextAuto);
      if (res.error) {
        setDbError(res.error);
      } else {
        setDbError(null);
        setDbSyncedAt(new Date().toISOString());
      }
    },
    [userId],
  );

  const pushAlert = useCallback(
    (
      dedupeKey: string,
      severity: AlertSeverity,
      titleKey: string,
      messageKey: string,
      category: AlertItem['category'],
      messageParams?: Record<string, string | number>,
    ) => {
      const now = Date.now();
      const prevTime = lastAlertKeysRef.current[dedupeKey] ?? 0;
      if (now - prevTime < 45_000) return;
      lastAlertKeysRef.current[dedupeKey] = now;

      const item: AlertItem = {
        id: `${dedupeKey}-${now}`,
        severity,
        titleKey,
        messageKey,
        messageParams,
        timestamp: new Date().toISOString(),
        acknowledged: false,
        category,
      };

      setAlerts((prev) => {
        const next = [item, ...prev].slice(0, 60);
        localStorage.setItem(scopedKey(ALERTS_BASE, userId), JSON.stringify(next));
        return next;
      });
      setToastAlerts((prev) => [item, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToastAlerts((prev) => prev.filter((t) => t.id !== item.id));
      }, 5500);
    },
    [userId],
  );

  const appendAutoLog = useCallback(
    (
      equipmentName: AutoActionLog['equipment'],
      state: boolean,
      reasonKey: string,
      reasonFallback: string,
    ) => {
      const entry: AutoActionLog = {
        id: `${equipmentName}-${Date.now()}`,
        equipment: equipmentName,
        state,
        reasonKey,
        reasonFallback,
        timestamp: new Date().toISOString(),
      };
      setAutoLogs((prev) => {
        const next = [entry, ...prev].slice(0, 40);
        localStorage.setItem(scopedKey(AUTOLOGS_BASE, userId), JSON.stringify(next));
        return next;
      });
    },
    [userId],
  );

  const applyEspSnapshot = useCallback(
    (data: Esp32DataResponse, isSimulated: boolean) => {
      // Never let simulated readings overwrite active live ESP32 readings
      if (isSimulated && connectionStatusRef.current === 'connected') {
        return;
      }

      const nowIso = new Date().toISOString();
      setConnectionStatus(isSimulated ? 'simulated' : 'connected');
      setReadingSource(isSimulated ? 'simulator' : 'esp32');
      setHasReadings(true);
      setLastUpdated(nowIso);

      const nextReading: SensorReading = {
        temperature: data.temperature,
        humidity: data.humidity,
        light: data.light,
        soilMoisture: data.soilMoisture,
        timestamp: nowIso,
        sensorsOk: data.sensorsOk ?? { dht22: true, bh1750: true, soil: true },
      };
      setSensorReading(nextReading);

      const nextEquip: EquipmentState = {
        fan: data.fan,
        pump: data.pump,
        growLight: data.growLight,
      };
      const prevEquip = prevEquipmentRef.current;

      if (data.mode === 'auto') {
        if (nextEquip.fan !== prevEquip.fan) {
          appendAutoLog(
            'fan',
            nextEquip.fan,
            nextEquip.fan ? 'automation.reasonFanHighTemp' : 'automation.reasonFanNormalTemp',
            `Fan ${nextEquip.fan ? 'ON' : 'OFF'} at ${data.temperature}°C`,
          );
        }
        if (nextEquip.pump !== prevEquip.pump) {
          if (data.autoReason === 'reasonPumpMaxRuntime') {
            appendAutoLog(
              'pump',
              false,
              'automation.reasonPumpMaxRuntime',
              `Pump stopped after max runtime (${automation.pumpMaxRuntimeSec}s)`,
            );
            pushAlert(
              'pump-max-runtime',
              'warning',
              'alerts.pumpSafetyStopTitle',
              'alerts.pumpSafetyStopMsg',
              'pump',
            );
          } else {
            appendAutoLog(
              'pump',
              nextEquip.pump,
              nextEquip.pump ? 'automation.reasonPumpDrySoil' : 'automation.reasonPumpSoilOk',
              `Pump ${nextEquip.pump ? 'ON' : 'OFF'} at soil ${data.soilMoisture}%`,
            );
            if (nextEquip.pump) {
              pushAlert(
                'pump-activated',
                'normal',
                'alerts.pumpActivatedTitle',
                'alerts.pumpActivatedMsg',
                'pump',
              );
            }
          }
        }
        if (nextEquip.growLight !== prevEquip.growLight) {
          appendAutoLog(
            'growLight',
            nextEquip.growLight,
            nextEquip.growLight ? 'automation.reasonLightLow' : 'automation.reasonLightEnough',
            `Grow Light ${nextEquip.growLight ? 'ON' : 'OFF'} at ${data.light} lux`,
          );
        }
      }

      prevEquipmentRef.current = nextEquip;
      setEquipment(nextEquip);

      if (!data.sensorsOk?.dht22) {
        pushAlert(
          'sensor-dht22',
          'critical',
          'alerts.sensorDisconnectedTitle',
          'alerts.sensorDisconnectedMsg',
          'device',
          { sensor: 'DHT22' },
        );
      }
      if (!data.sensorsOk?.bh1750) {
        pushAlert(
          'sensor-bh1750',
          'critical',
          'alerts.sensorDisconnectedTitle',
          'alerts.sensorDisconnectedMsg',
          'device',
          { sensor: 'BH1750' },
        );
      }
      if (!data.sensorsOk?.soil) {
        pushAlert(
          'sensor-soil',
          'critical',
          'alerts.sensorDisconnectedTitle',
          'alerts.sensorDisconnectedMsg',
          'device',
          { sensor: 'Soil Moisture' },
        );
      }

      if (data.temperature > automation.maxTemp + 2) {
        pushAlert(
          'temp-critical',
          'critical',
          'alerts.tempHighTitle',
          'alerts.tempHighMsg',
          'temperature',
          { value: data.temperature, limit: automation.maxTemp },
        );
      } else if (data.temperature > automation.maxTemp) {
        pushAlert(
          'temp-warn',
          'warning',
          'alerts.tempHighTitle',
          'alerts.tempHighMsg',
          'temperature',
          { value: data.temperature, limit: automation.maxTemp },
        );
      } else if (data.temperature < automation.minTemp) {
        pushAlert(
          'temp-low',
          'warning',
          'alerts.tempLowTitle',
          'alerts.tempLowMsg',
          'temperature',
          { value: data.temperature, limit: automation.minTemp },
        );
      }

      if (data.humidity < automation.minHumidity) {
        pushAlert(
          'hum-low',
          'warning',
          'alerts.humidityLowTitle',
          'alerts.humidityLowMsg',
          'humidity',
          { value: data.humidity, limit: automation.minHumidity },
        );
      } else if (data.humidity > automation.maxHumidity) {
        pushAlert(
          'hum-high',
          'warning',
          'alerts.humidityHighTitle',
          'alerts.humidityHighMsg',
          'humidity',
          { value: data.humidity, limit: automation.maxHumidity },
        );
      }

      if (data.soilMoisture < automation.soilTarget - 12) {
        pushAlert(
          'soil-critical',
          'critical',
          'alerts.soilDryTitle',
          'alerts.soilDryMsg',
          'soil',
          { value: data.soilMoisture, limit: automation.soilTarget },
        );
      } else if (data.soilMoisture < automation.soilTarget - 4) {
        pushAlert(
          'soil-warn',
          'warning',
          'alerts.soilDryTitle',
          'alerts.soilDryMsg',
          'soil',
          { value: data.soilMoisture, limit: automation.soilTarget },
        );
      }

      if (data.light < automation.lightTarget * 0.45) {
        pushAlert(
          'light-low',
          'warning',
          'alerts.lightLowTitle',
          'alerts.lightLowMsg',
          'light',
          { value: data.light, limit: automation.lightTarget },
        );
      }

      // Only record & sync real ESP32 hardware readings into historical records (never auto-pollute with simulated values)
      if (!isSimulated) {
        const nowMs = Date.now();
        if (nowMs - lastHistoryAppendRef.current >= 15_000) {
          lastHistoryAppendRef.current = nowMs;
          const pt: HistoryPoint = {
            timestamp: nowIso,
            label: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }),
            temperature: data.temperature,
            humidity: data.humidity,
            light: data.light,
            soilMoisture: data.soilMoisture,
            fanActiveMin: data.fan ? 1 : 0,
            pumpActiveMin: data.pump ? 1 : 0,
          };
          const updatedHist = appendHistoryPoint(pt, userId);
          setHistory(updatedHist);

          if (userId && isSupabaseConfigured && espSettings.cloudSyncEnabled) {
            void greenhouseDbService.insertReading(userId, nextReading).then((res) => {
              if (res.error) {
                setDbError(res.error);
              } else if (res.data) {
                setDbSyncedAt(res.data.recorded_at);
              }
            });
          }
        }
      }
    },
    [
      appendAutoLog,
      automation.lightTarget,
      automation.maxHumidity,
      automation.maxTemp,
      automation.minHumidity,
      automation.minTemp,
      automation.pumpMaxRuntimeSec,
      automation.soilTarget,
      espSettings.cloudSyncEnabled,
      pushAlert,
      userId,
    ],
  );

  const refreshNow = useCallback(
    async (explicit = false) => {
      if (espSettings.connectionMode === 'simulator') {
        try {
          const { data, isSimulated } = await esp32Service.getData(espSettings);
          applyEspSnapshot(data, isSimulated);
        } finally {
          setIsInitialLoading(false);
        }
        return;
      }

      try {
        const { data, isSimulated } = await esp32Service.getData(espSettings);
        applyEspSnapshot(data, isSimulated);
      } catch {
        const wasConnected = connectionStatusRef.current === 'connected';
        setConnectionStatus('disconnected');
        // Preserve Supabase readings silently unless an active ESP32 link dropped or user manually clicked Refresh
        if (wasConnected || explicit || !isSupabaseConfigured) {
          pushAlert(
            'esp-offline',
            'critical',
            'alerts.espOfflineTitle',
            'alerts.espOfflineMsg',
            'device',
            { url: espSettings.baseUrl },
          );
        }
      } finally {
        setIsInitialLoading(false);
      }
    },
    [applyEspSnapshot, espSettings, pushAlert],
  );

  const syncReadingNow = useCallback(async () => {
    if (!userId || !isSupabaseConfigured || !hasReadings) return;
    setDbLoading(true);
    try {
      const res = await greenhouseDbService.insertReading(userId, sensorReading);
      if (res.error) {
        setDbError(res.error);
      } else if (res.data) {
        setDbError(null);
        setDbSyncedAt(res.data.recorded_at);
        const point = readingRowToHistoryPoint(res.data);
        setHistory((prev) => {
          if (prev.some((p) => p.timestamp === point.timestamp)) return prev;
          const next = [...prev.slice(-143), point];
          saveHistory(next, userId);
          return next;
        });
      }
    } finally {
      setDbLoading(false);
    }
  }, [hasReadings, sensorReading, userId]);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void refreshNow(false);
    }, 0);
    const timer = window.setInterval(() => {
      void refreshNow(false);
    }, Math.max(2000, espSettings.pollIntervalMs));
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, [espSettings.pollIntervalMs, refreshNow]);

  const toggleEquipment = useCallback(
    async (device: 'fan' | 'pump' | 'growLight', nextState?: boolean) => {
      const targetState = nextState ?? !equipment[device];
      try {
        const updated = await esp32Service.sendControl(espSettings, {
          device,
          state: targetState,
          mode: 'manual',
        });
        const nextAuto: AutomationConfig = { ...automation, mode: 'manual' };
        setAutomation(nextAuto);
        localStorage.setItem(scopedKey(AUTOMATION_BASE, userId), JSON.stringify(nextAuto));
        void persistSettingsToCloud(activeCrop.id, nextAuto, crops);

        setEquipment({ fan: updated.fan, pump: updated.pump, growLight: updated.growLight });
        prevEquipmentRef.current = {
          fan: updated.fan,
          pump: updated.pump,
          growLight: updated.growLight,
        };
      } catch {
        setConnectionStatus('disconnected');
      }
    },
    [activeCrop.id, automation, crops, equipment, espSettings, persistSettingsToCloud, userId],
  );

  const setControlMode = useCallback(
    async (mode: ControlMode) => {
      const nextConfig: AutomationConfig = { ...automation, mode };
      setAutomation(nextConfig);
      localStorage.setItem(scopedKey(AUTOMATION_BASE, userId), JSON.stringify(nextConfig));
      await persistSettingsToCloud(activeCrop.id, nextConfig, crops);
      try {
        await esp32Service.sendSettings(espSettings, {
          ...nextConfig,
          activeCrop: activeCrop.id,
        });
      } catch {
        if (espSettings.connectionMode === 'live') {
          setConnectionStatus('disconnected');
        }
      }
    },
    [activeCrop.id, automation, crops, espSettings, persistSettingsToCloud, userId],
  );

  const triggerEmergencyStop = useCallback(
    async (active: boolean) => {
      const nextConfig: AutomationConfig = { ...automation, emergencyStop: active };
      setAutomation(nextConfig);
      localStorage.setItem(scopedKey(AUTOMATION_BASE, userId), JSON.stringify(nextConfig));
      await persistSettingsToCloud(activeCrop.id, nextConfig, crops);
      if (active) {
        appendAutoLog(
          'system',
          false,
          'automation.reasonEmergencyStop',
          'Manual Emergency OFF triggered',
        );
      }
      try {
        const updated = await esp32Service.sendControl(espSettings, {
          device: 'emergencyStop',
          state: active,
        });
        setEquipment({ fan: updated.fan, pump: updated.pump, growLight: updated.growLight });
        prevEquipmentRef.current = {
          fan: updated.fan,
          pump: updated.pump,
          growLight: updated.growLight,
        };
      } catch {
        if (active) {
          setEquipment({ fan: false, pump: false, growLight: false });
        }
        if (espSettings.connectionMode === 'live') {
          setConnectionStatus('disconnected');
        }
      }
    },
    [activeCrop.id, appendAutoLog, automation, crops, espSettings, persistSettingsToCloud, userId],
  );

  const syncCropThresholds = useCallback(
    async (crop: CropProfile, nextCropsList: CropProfile[]) => {
      const nextConfig: AutomationConfig = {
        ...automation,
        minTemp: crop.minTemp,
        maxTemp: crop.maxTemp,
        minHumidity: crop.minHumidity,
        maxHumidity: crop.maxHumidity,
        soilTarget: crop.soilTarget,
        lightTarget: crop.lightTarget,
      };
      setAutomation(nextConfig);
      localStorage.setItem(scopedKey(AUTOMATION_BASE, userId), JSON.stringify(nextConfig));
      await persistSettingsToCloud(crop.id, nextConfig, nextCropsList);
      try {
        await esp32Service.sendSettings(espSettings, {
          ...nextConfig,
          activeCrop: crop.id,
        });
      } catch {
        // Still saved locally & in Supabase for offline resilience
      }
    },
    [automation, espSettings, persistSettingsToCloud, userId],
  );

  const selectCrop = useCallback(
    async (cropId: string) => {
      setActiveCropId(cropId);
      localStorage.setItem(scopedKey(ACTIVE_CROP_BASE, userId), cropId);
      const found = crops.find((c) => c.id === cropId);
      if (found) {
        await syncCropThresholds(found, crops);
      }
    },
    [crops, syncCropThresholds, userId],
  );

  const saveCropRecipe = useCallback(
    async (updated: CropProfile) => {
      const nextCrops = crops.map((c) => (c.id === updated.id ? updated : c));
      setCrops(nextCrops);
      localStorage.setItem(scopedKey(CROPS_BASE, userId), JSON.stringify(nextCrops));

      if (updated.id === activeCropId) {
        await syncCropThresholds(updated, nextCrops);
      } else {
        await persistSettingsToCloud(activeCropId, automation, nextCrops);
      }
    },
    [activeCropId, automation, crops, persistSettingsToCloud, syncCropThresholds, userId],
  );

  const resetCropPreset = useCallback(
    async (cropId: string) => {
      const original = DEFAULT_CROPS.find((c) => c.id === cropId);
      if (!original) return;
      await saveCropRecipe(original);
    },
    [saveCropRecipe],
  );

  const addCustomCrop = useCallback(
    async (crop: Omit<CropProfile, 'id' | 'nameKey' | 'tipKey' | 'isCustom'>) => {
      const id = `custom-${Date.now()}`;
      const newCrop: CropProfile = {
        ...crop,
        id,
        nameKey: '',
        tipKey: 'crops.tipTomato',
        isCustom: true,
      };
      const nextCrops = [...crops, newCrop];
      setCrops(nextCrops);
      localStorage.setItem(scopedKey(CROPS_BASE, userId), JSON.stringify(nextCrops));
      setActiveCropId(id);
      localStorage.setItem(scopedKey(ACTIVE_CROP_BASE, userId), id);
      await syncCropThresholds(newCrop, nextCrops);
    },
    [crops, syncCropThresholds, userId],
  );

  const saveAutomationConfig = useCallback(
    async (config: AutomationConfig) => {
      setAutomation(config);
      localStorage.setItem(scopedKey(AUTOMATION_BASE, userId), JSON.stringify(config));
      await persistSettingsToCloud(activeCrop.id, config, crops);
      try {
        await esp32Service.sendSettings(espSettings, {
          ...config,
          activeCrop: activeCrop.id,
        });
      } catch {
        if (espSettings.connectionMode === 'live') {
          setConnectionStatus('disconnected');
        }
      }
    },
    [activeCrop.id, crops, espSettings, persistSettingsToCloud, userId],
  );

  const updateEspSettings = useCallback(
    (settings: Esp32EndpointSettings) => {
      setEspSettings(settings);
      saveEspSettings(settings);
      setConnectionStatus(settings.connectionMode === 'simulator' ? 'simulated' : 'connecting');

      // When disabling simulator, restore latest real Supabase/cached reading instead of leaving simulated data on screen
      if (settings.connectionMode === 'live') {
        const latestReal = history[history.length - 1];
        if (latestReal) {
          setSensorReading({
            temperature: latestReal.temperature,
            humidity: latestReal.humidity,
            light: latestReal.light,
            soilMoisture: latestReal.soilMoisture,
            timestamp: latestReal.timestamp,
            sensorsOk: { dht22: true, bh1750: true, soil: true },
          });
          setHasReadings(true);
          setReadingSource(isSupabaseConfigured && userId ? 'supabase' : 'cache');
          setLastUpdated(latestReal.timestamp);
        } else {
          setSensorReading(EMPTY_READING);
          setHasReadings(false);
          setReadingSource('none');
        }
      }
    },
    [history, userId],
  );

  const toggleSimulator = useCallback(
    (enabled: boolean) => {
      updateEspSettings({
        ...espSettings,
        connectionMode: enabled ? 'simulator' : 'live',
      });
    },
    [espSettings, updateEspSettings],
  );

  const clearDbError = useCallback(() => {
    setDbError(null);
  }, []);

  const acknowledgeAllAlerts = useCallback(() => {
    setAlerts((prev) => {
      const next = prev.map((a) => ({ ...a, acknowledged: true }));
      localStorage.setItem(scopedKey(ALERTS_BASE, userId), JSON.stringify(next));
      return next;
    });
  }, [userId]);

  const clearReadAlerts = useCallback(() => {
    setAlerts((prev) => {
      const next = prev.filter((a) => !a.acknowledged);
      localStorage.setItem(scopedKey(ALERTS_BASE, userId), JSON.stringify(next));
      return next;
    });
  }, [userId]);

  const dismissToast = useCallback((id: string) => {
    setToastAlerts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearOfflineData = useCallback(() => {
    clearEspCache();
  }, []);

  const handleManualRefresh = useCallback(async () => {
    await refreshNow(true);
  }, [refreshNow]);

  const value = useMemo<GreenhouseContextValue>(
    () => ({
      sensorReading,
      hasReadings,
      readingSource,
      equipment,
      automation,
      crops,
      activeCrop,
      espSettings,
      connectionStatus,
      lastUpdated,
      isInitialLoading,
      dbLoading,
      dbError,
      dbSyncedAt,
      alerts,
      toastAlerts,
      autoLogs,
      history,
      toggleEquipment,
      setControlMode,
      triggerEmergencyStop,
      selectCrop,
      saveCropRecipe,
      resetCropPreset,
      addCustomCrop,
      saveAutomationConfig,
      updateEspSettings,
      toggleSimulator,
      refreshNow: handleManualRefresh,
      syncReadingNow,
      clearDbError,
      acknowledgeAllAlerts,
      clearReadAlerts,
      dismissToast,
      clearOfflineData,
    }),
    [
      acknowledgeAllAlerts,
      activeCrop,
      addCustomCrop,
      alerts,
      autoLogs,
      automation,
      clearDbError,
      clearOfflineData,
      clearReadAlerts,
      connectionStatus,
      crops,
      dbError,
      dbLoading,
      dbSyncedAt,
      dismissToast,
      equipment,
      espSettings,
      handleManualRefresh,
      hasReadings,
      history,
      isInitialLoading,
      lastUpdated,
      readingSource,
      resetCropPreset,
      saveAutomationConfig,
      saveCropRecipe,
      selectCrop,
      sensorReading,
      setControlMode,
      syncReadingNow,
      toastAlerts,
      toggleEquipment,
      toggleSimulator,
      triggerEmergencyStop,
      updateEspSettings,
    ],
  );

  return <GreenhouseContext.Provider value={value}>{children}</GreenhouseContext.Provider>;
}
