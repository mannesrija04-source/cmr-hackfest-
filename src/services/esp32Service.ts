import type {
  AutomationConfig,
  ControlMode,
  Esp32ControlRequest,
  Esp32DataResponse,
  Esp32EndpointSettings,
  Esp32SettingsRequest,
} from '../types';
import { isSupabaseConfigured } from './supabaseClient';

const ESP_SETTINGS_KEY = 'agrismart_esp32_settings_v1';
const LAST_SAVED_DATA_KEY = 'agrismart_last_esp32_data_v1';

export const DEFAULT_ESP_SETTINGS: Esp32EndpointSettings = {
  baseUrl: 'http://192.168.4.1',
  // Default to live hardware/cloud mode when Supabase is configured so simulated values never overwrite real readings
  connectionMode: isSupabaseConfigured ? 'live' : 'simulator',
  pollIntervalMs: 4000,
  cloudSyncEnabled: isSupabaseConfigured,
};

export function loadEspSettings(): Esp32EndpointSettings {
  try {
    const raw = localStorage.getItem(ESP_SETTINGS_KEY);
    if (!raw) return DEFAULT_ESP_SETTINGS;
    return { ...DEFAULT_ESP_SETTINGS, ...(JSON.parse(raw) as Partial<Esp32EndpointSettings>) };
  } catch {
    return DEFAULT_ESP_SETTINGS;
  }
}

export function saveEspSettings(settings: Esp32EndpointSettings): void {
  localStorage.setItem(ESP_SETTINGS_KEY, JSON.stringify(settings));
}

export function loadLastSavedEspData(): Esp32DataResponse | null {
  try {
    const raw = localStorage.getItem(LAST_SAVED_DATA_KEY);
    return raw ? (JSON.parse(raw) as Esp32DataResponse) : null;
  } catch {
    return null;
  }
}

export function saveLastEspData(data: Esp32DataResponse): void {
  localStorage.setItem(LAST_SAVED_DATA_KEY, JSON.stringify(data));
}

export function clearEspCache(): void {
  localStorage.removeItem(LAST_SAVED_DATA_KEY);
}

/**
 * Stateful in-memory virtual ESP32 firmware mirror for offline demos/testing without physical hardware.
 */
class VirtualEsp32Simulator {
  private state: Esp32DataResponse = {
    temperature: 27.4,
    humidity: 66,
    light: 17500,
    soilMoisture: 63,
    fan: false,
    pump: false,
    growLight: false,
    mode: 'auto',
    activeCrop: 'tomato',
    emergencyStop: false,
    pumpRuntimeSeconds: 0,
    sensorsOk: { dht22: true, bh1750: true, soil: true },
    autoReason: '',
    deviceId: 'ESP32-AGRI-SIM-01',
    rssi: -52,
    uptimeSec: 120,
  };

  private thresholds: AutomationConfig = {
    mode: 'auto',
    minTemp: 20,
    maxTemp: 29,
    minHumidity: 55,
    maxHumidity: 75,
    soilTarget: 65,
    lightTarget: 18000,
    pumpMaxRuntimeSec: 45,
    emergencyStop: false,
  };

  stepSimulation(): Esp32DataResponse {
    this.state.uptimeSec = (this.state.uptimeSec ?? 0) + 4;

    // Natural climate drift + equipment effect
    const tempDelta = this.state.fan ? -0.45 : (Math.random() - 0.36) * 0.65;
    const humDelta = this.state.fan ? -0.5 : this.state.pump ? 0.6 : (Math.random() - 0.5) * 0.9;
    const soilDelta = this.state.pump ? 1.8 : -(Math.random() * 0.45);
    const lightDelta = (Math.random() - 0.5) * 900;

    this.state.temperature = Number(
      Math.min(40, Math.max(12, this.state.temperature + tempDelta)).toFixed(1),
    );
    this.state.humidity = Math.round(
      Math.min(95, Math.max(30, this.state.humidity + humDelta)),
    );
    this.state.soilMoisture = Math.round(
      Math.min(92, Math.max(20, this.state.soilMoisture + soilDelta)),
    );
    this.state.light = Math.round(
      Math.min(35000, Math.max(2000, this.state.light + lightDelta)),
    );

    if (this.state.emergencyStop) {
      this.state.fan = false;
      this.state.pump = false;
      this.state.growLight = false;
      this.state.pumpRuntimeSeconds = 0;
      this.state.autoReason = 'reasonEmergencyStop';
      return { ...this.state };
    }

    if (this.state.pump) {
      this.state.pumpRuntimeSeconds += 4;
      if (this.state.pumpRuntimeSeconds >= this.thresholds.pumpMaxRuntimeSec) {
        this.state.pump = false;
        this.state.pumpRuntimeSeconds = 0;
        this.state.autoReason = 'reasonPumpMaxRuntime';
      }
    } else {
      this.state.pumpRuntimeSeconds = 0;
    }

    if (this.state.mode === 'auto') {
      // Fan rule
      if (this.state.temperature > this.thresholds.maxTemp && !this.state.fan) {
        this.state.fan = true;
        this.state.autoReason = 'reasonFanHighTemp';
      } else if (this.state.temperature <= this.thresholds.maxTemp - 1.5 && this.state.fan) {
        this.state.fan = false;
        this.state.autoReason = 'reasonFanNormalTemp';
      }

      // Pump rule
      if (this.state.soilMoisture < this.thresholds.soilTarget - 4 && !this.state.pump) {
        this.state.pump = true;
        this.state.autoReason = 'reasonPumpDrySoil';
      } else if (this.state.soilMoisture >= this.thresholds.soilTarget + 3 && this.state.pump) {
        this.state.pump = false;
        this.state.pumpRuntimeSeconds = 0;
        this.state.autoReason = 'reasonPumpSoilOk';
      }

      // Grow light rule
      if (this.state.light < this.thresholds.lightTarget - 2500 && !this.state.growLight) {
        this.state.growLight = true;
        this.state.autoReason = 'reasonLightLow';
      } else if (this.state.light >= this.thresholds.lightTarget + 1500 && this.state.growLight) {
        this.state.growLight = false;
        this.state.autoReason = 'reasonLightEnough';
      }
    }

    return { ...this.state };
  }

  applyControl(req: Esp32ControlRequest): Esp32DataResponse {
    if (req.mode) {
      this.state.mode = req.mode;
      this.thresholds.mode = req.mode;
    }
    if (req.device === 'emergencyStop') {
      this.state.emergencyStop = req.state;
      this.thresholds.emergencyStop = req.state;
      if (req.state) {
        this.state.fan = false;
        this.state.pump = false;
        this.state.growLight = false;
        this.state.pumpRuntimeSeconds = 0;
        this.state.autoReason = 'reasonEmergencyStop';
      }
      return { ...this.state };
    }

    if (this.state.emergencyStop) {
      return { ...this.state };
    }

    if (req.device === 'fan') this.state.fan = req.state;
    if (req.device === 'pump') {
      this.state.pump = req.state;
      if (!req.state) this.state.pumpRuntimeSeconds = 0;
    }
    if (req.device === 'growLight') this.state.growLight = req.state;
    return { ...this.state };
  }

  applySettings(req: Esp32SettingsRequest): Esp32DataResponse {
    this.state.mode = req.mode;
    this.state.activeCrop = req.activeCrop;
    this.state.emergencyStop = req.emergencyStop;
    this.thresholds = {
      mode: req.mode,
      minTemp: req.minTemp,
      maxTemp: req.maxTemp,
      minHumidity: req.minHumidity,
      maxHumidity: req.maxHumidity,
      soilTarget: req.soilTarget,
      lightTarget: req.lightTarget,
      pumpMaxRuntimeSec: req.pumpMaxRuntimeSec,
      emergencyStop: req.emergencyStop,
    };
    return { ...this.state };
  }

  getThresholds(): AutomationConfig {
    return { ...this.thresholds };
  }

  setMode(mode: ControlMode): void {
    this.state.mode = mode;
    this.thresholds.mode = mode;
  }
}

export const virtualEsp32 = new VirtualEsp32Simulator();

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 3500,
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export const esp32Service = {
  /**
   * GET /data — Reads live DHT22, BH1750, soil moisture and relay statuses from ESP32.
   */
  async getData(settings: Esp32EndpointSettings): Promise<{
    data: Esp32DataResponse;
    isSimulated: boolean;
  }> {
    if (settings.connectionMode === 'simulator') {
      const data = virtualEsp32.stepSimulation();
      saveLastEspData(data);
      return { data, isSimulated: true };
    }

    const cleanBase = settings.baseUrl.replace(/\/+$/, '');
    const res = await fetchWithTimeout(`${cleanBase}/data`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) {
      throw new Error(`ESP32 HTTP ${res.status}`);
    }

    const json = (await res.json()) as Esp32DataResponse;
    saveLastEspData(json);
    return { data: json, isSimulated: false };
  },

  /**
   * POST /control — Sends authorized manual relay or emergency stop command to ESP32.
   */
  async sendControl(
    settings: Esp32EndpointSettings,
    payload: Esp32ControlRequest,
  ): Promise<Esp32DataResponse> {
    if (settings.connectionMode === 'simulator') {
      const updated = virtualEsp32.applyControl(payload);
      saveLastEspData(updated);
      return updated;
    }

    const cleanBase = settings.baseUrl.replace(/\/+$/, '');
    const res = await fetchWithTimeout(`${cleanBase}/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error(`ESP32 control error HTTP ${res.status}`);
    }

    const updated = (await res.json()) as Esp32DataResponse;
    saveLastEspData(updated);
    return updated;
  },

  /**
   * POST /settings — Syncs crop climate recipe, thresholds, and mode to ESP32 NVS memory.
   */
  async sendSettings(
    settings: Esp32EndpointSettings,
    payload: Esp32SettingsRequest,
  ): Promise<Esp32DataResponse> {
    if (settings.connectionMode === 'simulator') {
      const updated = virtualEsp32.applySettings(payload);
      saveLastEspData(updated);
      return updated;
    }

    const cleanBase = settings.baseUrl.replace(/\/+$/, '');
    const res = await fetchWithTimeout(`${cleanBase}/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error(`ESP32 settings error HTTP ${res.status}`);
    }

    const updated = (await res.json()) as Esp32DataResponse;
    saveLastEspData(updated);
    return updated;
  },

  async testConnection(baseUrl: string): Promise<boolean> {
    try {
      const cleanBase = baseUrl.replace(/\/+$/, '');
      const res = await fetchWithTimeout(`${cleanBase}/data`, { method: 'GET' }, 3000);
      return res.ok;
    } catch {
      return false;
    }
  },
};
