export type LanguageCode = 'en' | 'te' | 'hi' | 'ta' | 'kn' | 'ml' | 'mr';

export interface UserProfile {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  farmName: string;
  location: string;
  greenhouseSize: string;
  language: LanguageCode;
  createdAt: string;
}

export interface SensorHealth {
  dht22: boolean;
  bh1750: boolean;
  soil: boolean;
}

export interface SensorReading {
  temperature: number; // °C (DHT22)
  humidity: number; // % (DHT22)
  light: number; // lux (BH1750)
  soilMoisture: number; // % (Capacitive soil sensor)
  timestamp: string;
  sensorsOk: SensorHealth;
}

export interface EquipmentState {
  fan: boolean;
  pump: boolean;
  growLight: boolean;
}

export type ControlMode = 'auto' | 'manual';

export type Esp32ConnectionMode = 'live' | 'simulator';

export type Esp32ConnectionStatus = 'connected' | 'connecting' | 'disconnected' | 'simulated';

export type ReadingSource = 'supabase' | 'esp32' | 'simulator' | 'cache' | 'none';

export interface Esp32DataResponse {
  temperature: number;
  humidity: number;
  light: number;
  soilMoisture: number;
  fan: boolean;
  pump: boolean;
  growLight: boolean;
  mode: ControlMode;
  activeCrop: string;
  emergencyStop: boolean;
  pumpRuntimeSeconds: number;
  sensorsOk: SensorHealth;
  autoReason?: string;
  deviceId?: string;
  rssi?: number;
  uptimeSec?: number;
}

export interface Esp32ControlRequest {
  device: 'fan' | 'pump' | 'growLight' | 'emergencyStop';
  state: boolean;
  mode?: ControlMode;
}

export interface Esp32SettingsRequest {
  mode: ControlMode;
  activeCrop: string;
  minTemp: number;
  maxTemp: number;
  minHumidity: number;
  maxHumidity: number;
  soilTarget: number;
  lightTarget: number;
  pumpMaxRuntimeSec: number;
  emergencyStop: boolean;
}

export interface AutoActionLog {
  id: string;
  equipment: 'fan' | 'pump' | 'growLight' | 'system';
  state: boolean;
  reasonKey: string;
  reasonFallback: string;
  timestamp: string;
}

export interface CropProfile {
  id: string;
  nameKey: string;
  defaultName: string;
  emoji: string;
  category: 'vegetable' | 'flower' | 'herb' | 'nursery';
  minTemp: number;
  maxTemp: number;
  minHumidity: number;
  maxHumidity: number;
  lightTarget: number; // lux
  soilTarget: number; // %
  tipKey: string;
  isCustom?: boolean;
}

export interface AutomationConfig {
  mode: ControlMode;
  minTemp: number;
  maxTemp: number;
  minHumidity: number;
  maxHumidity: number;
  soilTarget: number;
  lightTarget: number;
  pumpMaxRuntimeSec: number;
  emergencyStop: boolean;
}

export type AlertSeverity = 'normal' | 'warning' | 'critical';

export interface AlertItem {
  id: string;
  severity: AlertSeverity;
  titleKey: string;
  messageKey: string;
  messageParams?: Record<string, string | number>;
  timestamp: string;
  acknowledged: boolean;
  category: 'temperature' | 'humidity' | 'soil' | 'light' | 'device' | 'pump' | 'system';
}

export interface HistoryPoint {
  timestamp: string;
  label: string;
  temperature: number;
  humidity: number;
  light: number;
  soilMoisture: number;
  fanActiveMin: number;
  pumpActiveMin: number;
}

export interface Esp32EndpointSettings {
  baseUrl: string;
  connectionMode: Esp32ConnectionMode;
  pollIntervalMs: number;
  cloudSyncEnabled: boolean;
}
