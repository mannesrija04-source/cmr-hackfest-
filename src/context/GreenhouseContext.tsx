import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_CROPS } from '../data/crops';
import {
  clearEspCache,
  esp32Service,
  loadEspSettings,
  loadLastSavedEspData,
  saveEspSettings,
} from '../services/esp32Service';
import {
  appendHistoryPoint,
  loadHistory,
  syncPointToSupabase,
} from '../services/historyService';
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
  SensorReading,
} from '../types';
import { useAuth } from './AuthContext';

const CROPS_STORAGE_KEY = 'agrismart_crops_v1';
const ACTIVE_CROP_KEY = 'agrismart_active_crop_v1';
const AUTOMATION_KEY = 'agrismart_automation_v1';
const ALERTS_KEY = 'agrismart_alerts_v1';
const AUTOLOGS_KEY = 'agrismart_autologs_v1';

interface GreenhouseContextValue {
  sensorReading: SensorReading;
  equipment: EquipmentState;
  automation: AutomationConfig;
  crops: CropProfile[];
  activeCrop: CropProfile;
  espSettings: Esp32EndpointSettings;
  connectionStatus: Esp32ConnectionStatus;
  lastUpdated: string;
  isInitialLoading: boolean;
  alerts: AlertItem[];
  toastAlerts: AlertItem[];
  autoLogs: AutoActionLog[];
  history: HistoryPoint[];
  toggleEquipment: (device: 'fan' | 'pump' | 'growLight', nextState?: boolean) => Promise<void>;
  setControlMode: (mode: ControlMode) => Promise<void>;
  triggerEmergencyStop: (active: boolean) => Promise<void>;
  selectCrop: (cropId: string) => Promise<void>;
  saveCropRecipe: (updated: CropProfile) => Promise<void>;
  resetCropPreset: (cropId: string) => Promise<void>;
  addCustomCrop: (crop: Omit<CropProfile, 'id' | 'nameKey' | 'tipKey' | 'isCustom'>) => Promise<void>;
  saveAutomationConfig: (config: AutomationConfig) => Promise<void>;
  updateEspSettings: (settings: Esp32EndpointSettings) => void;
  refreshNow: () => Promise<void>;
  acknowledgeAllAlerts: () => void;
  clearReadAlerts: () => void;
  dismissToast: (id: string) => void;
  clearOfflineData: () => void;
}

const GreenhouseContext = createContext<GreenhouseContextValue | null>(null);

function loadStoredCrops(): CropProfile[] {
  try {
    const raw = localStorage.getItem(CROPS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CropProfile[]) : DEFAULT_CROPS;
  } catch {
    return DEFAULT_CROPS;
  }
}

function loadStoredAutomation(crop: CropProfile): AutomationConfig {
  try {
    const raw = localStorage.getItem(AUTOMATION_KEY);
    if (raw) return JSON.parse(raw) as AutomationConfig;
  } catch {
    // ignore
  }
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

function loadStoredAlerts(): AlertItem[] {
  try {
    const raw = localStorage.getItem(ALERTS_KEY);
    return raw ? (JSON.parse(raw) as AlertItem[]) : [];
  } catch {
    return [];
  }
}

function loadStoredLogs(): AutoActionLog[] {
  try {
    const raw = localStorage.getItem(AUTOLOGS_KEY);
    return raw ? (JSON.parse(raw) as AutoActionLog[]) : [];
  } catch {
    return [];
  }
}

export function GreenhouseProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [crops, setCrops] = useState<CropProfile[]>(loadStoredCrops);
  const [activeCropId, setActiveCropId] = useState<string>(
    () => localStorage.getItem(ACTIVE_CROP_KEY) ?? 'tomato',
  );

  const activeCrop = useMemo(
    () => crops.find((c) => c.id === activeCropId) ?? crops[0] ?? DEFAULT_CROPS[0],
    [activeCropId, crops],
  );

  const [automation, setAutomation] = useState<AutomationConfig>(() =>
    loadStoredAutomation(activeCrop),
  );
  const [espSettings, setEspSettings] = useState<Esp32EndpointSettings>(loadEspSettings);

  const cachedEsp = useMemo(() => loadLastSavedEspData(), []);

  const [sensorReading, setSensorReading] = useState<SensorReading>(() => ({
    temperature: cachedEsp?.temperature ?? 26.8,
    humidity: cachedEsp?.humidity ?? 65,
    light: cachedEsp?.light ?? 17200,
    soilMoisture: cachedEsp?.soilMoisture ?? 64,
    timestamp: new Date().toISOString(),
    sensorsOk: cachedEsp?.sensorsOk ?? { dht22: true, bh1750: true, soil: true },
  }));

  const [equipment, setEquipment] = useState<EquipmentState>(() => ({
    fan: cachedEsp?.fan ?? false,
    pump: cachedEsp?.pump ?? false,
    growLight: cachedEsp?.growLight ?? false,
  }));

  const [connectionStatus, setConnectionStatus] = useState<Esp32ConnectionStatus>('connecting');
  const [lastUpdated, setLastUpdated] = useState<string>(() => new Date().toISOString());
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [alerts, setAlerts] = useState<AlertItem[]>(loadStoredAlerts);
  const [toastAlerts, setToastAlerts] = useState<AlertItem[]>([]);
  const [autoLogs, setAutoLogs] = useState<AutoActionLog[]>(loadStoredLogs);
  const [history, setHistory] = useState<HistoryPoint[]>(loadHistory);

  const prevEquipmentRef = useRef<EquipmentState>(equipment);
  const lastAlertKeysRef = useRef<Record<string, number>>({});
  const lastHistoryAppendRef = useRef<number>(0);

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
      if (now - prevTime < 45_000) return; // avoid duplicate alert spam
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
        localStorage.setItem(ALERTS_KEY, JSON.stringify(next));
        return next;
      });
      setToastAlerts((prev) => [item, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToastAlerts((prev) => prev.filter((t) => t.id !== item.id));
      }, 5500);
    },
    [],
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
        localStorage.setItem(AUTOLOGS_KEY, JSON.stringify(next));
        return next;
      });
    },
    [],
  );

  const applyEspSnapshot = useCallback(
    (data: Esp32DataResponse, isSimulated: boolean) => {
      const nowIso = new Date().toISOString();
      setConnectionStatus(isSimulated ? 'simulated' : 'connected');
      setLastUpdated(nowIso);

      setSensorReading({
        temperature: data.temperature,
        humidity: data.humidity,
        light: data.light,
        soilMoisture: data.soilMoisture,
        timestamp: nowIso,
        sensorsOk: data.sensorsOk ?? { dht22: true, bh1750: true, soil: true },
      });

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

      // Threshold & sensor health alert evaluation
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

      // Record history point every 15 seconds max so charts stay smooth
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
        const updatedHist = appendHistoryPoint(pt);
        setHistory(updatedHist);
        if (espSettings.cloudSyncEnabled && user) {
          void syncPointToSupabase(user.id, pt, activeCrop.id);
        }
      }
    },
    [
      activeCrop.id,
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
      user,
    ],
  );

  const refreshNow = useCallback(async () => {
    try {
      const { data, isSimulated } = await esp32Service.getData(espSettings);
      applyEspSnapshot(data, isSimulated);
    } catch {
      setConnectionStatus('disconnected');
      pushAlert(
        'esp-offline',
        'critical',
        'alerts.espOfflineTitle',
        'alerts.espOfflineMsg',
        'device',
        { url: espSettings.baseUrl },
      );
    } finally {
      setIsInitialLoading(false);
    }
  }, [applyEspSnapshot, espSettings, pushAlert]);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void refreshNow();
    }, 0);
    const timer = window.setInterval(() => {
      void refreshNow();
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
        setAutomation((prev) => {
          const next = { ...prev, mode: 'manual' as ControlMode };
          localStorage.setItem(AUTOMATION_KEY, JSON.stringify(next));
          return next;
        });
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
    [equipment, espSettings],
  );

  const setControlMode = useCallback(
    async (mode: ControlMode) => {
      const nextConfig: AutomationConfig = { ...automation, mode };
      setAutomation(nextConfig);
      localStorage.setItem(AUTOMATION_KEY, JSON.stringify(nextConfig));
      try {
        await esp32Service.sendSettings(espSettings, {
          ...nextConfig,
          activeCrop: activeCrop.id,
        });
      } catch {
        setConnectionStatus('disconnected');
      }
    },
    [activeCrop.id, automation, espSettings],
  );

  const triggerEmergencyStop = useCallback(
    async (active: boolean) => {
      const nextConfig: AutomationConfig = { ...automation, emergencyStop: active };
      setAutomation(nextConfig);
      localStorage.setItem(AUTOMATION_KEY, JSON.stringify(nextConfig));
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
        setConnectionStatus('disconnected');
      }
    },
    [appendAutoLog, automation, espSettings],
  );

  const syncCropThresholds = useCallback(
    async (crop: CropProfile) => {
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
      localStorage.setItem(AUTOMATION_KEY, JSON.stringify(nextConfig));
      try {
        await esp32Service.sendSettings(espSettings, {
          ...nextConfig,
          activeCrop: crop.id,
        });
      } catch {
        // Still saved locally for offline resilience
      }
    },
    [automation, espSettings],
  );

  const selectCrop = useCallback(
    async (cropId: string) => {
      setActiveCropId(cropId);
      localStorage.setItem(ACTIVE_CROP_KEY, cropId);
      const found = crops.find((c) => c.id === cropId);
      if (found) {
        await syncCropThresholds(found);
      }
    },
    [crops, syncCropThresholds],
  );

  const saveCropRecipe = useCallback(
    async (updated: CropProfile) => {
      setCrops((prev) => {
        const next = prev.map((c) => (c.id === updated.id ? updated : c));
        localStorage.setItem(CROPS_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
      if (updated.id === activeCropId) {
        await syncCropThresholds(updated);
      }
    },
    [activeCropId, syncCropThresholds],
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
      setCrops((prev) => {
        const next = [...prev, newCrop];
        localStorage.setItem(CROPS_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
      setActiveCropId(id);
      localStorage.setItem(ACTIVE_CROP_KEY, id);
      await syncCropThresholds(newCrop);
    },
    [syncCropThresholds],
  );

  const saveAutomationConfig = useCallback(
    async (config: AutomationConfig) => {
      setAutomation(config);
      localStorage.setItem(AUTOMATION_KEY, JSON.stringify(config));
      try {
        await esp32Service.sendSettings(espSettings, {
          ...config,
          activeCrop: activeCrop.id,
        });
      } catch {
        setConnectionStatus('disconnected');
      }
    },
    [activeCrop.id, espSettings],
  );

  const updateEspSettings = useCallback((settings: Esp32EndpointSettings) => {
    setEspSettings(settings);
    saveEspSettings(settings);
    setConnectionStatus('connecting');
  }, []);

  const acknowledgeAllAlerts = useCallback(() => {
    setAlerts((prev) => {
      const next = prev.map((a) => ({ ...a, acknowledged: true }));
      localStorage.setItem(ALERTS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const clearReadAlerts = useCallback(() => {
    setAlerts((prev) => {
      const next = prev.filter((a) => !a.acknowledged);
      localStorage.setItem(ALERTS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToastAlerts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearOfflineData = useCallback(() => {
    clearEspCache();
  }, []);

  const value = useMemo<GreenhouseContextValue>(
    () => ({
      sensorReading,
      equipment,
      automation,
      crops,
      activeCrop,
      espSettings,
      connectionStatus,
      lastUpdated,
      isInitialLoading,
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
      refreshNow,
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
      clearOfflineData,
      clearReadAlerts,
      connectionStatus,
      crops,
      dismissToast,
      equipment,
      espSettings,
      history,
      isInitialLoading,
      lastUpdated,
      refreshNow,
      resetCropPreset,
      saveAutomationConfig,
      saveCropRecipe,
      selectCrop,
      sensorReading,
      setControlMode,
      toastAlerts,
      toggleEquipment,
      triggerEmergencyStop,
      updateEspSettings,
    ],
  );

  return <GreenhouseContext.Provider value={value}>{children}</GreenhouseContext.Provider>;
}

export function useGreenhouse(): GreenhouseContextValue {
  const ctx = useContext(GreenhouseContext);
  if (!ctx) throw new Error('useGreenhouse must be used within GreenhouseProvider');
  return ctx;
}
