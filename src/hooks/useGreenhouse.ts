import { createContext, useContext } from 'react';
import type {
  AlertItem,
  AutoActionLog,
  AutomationConfig,
  ControlMode,
  CropProfile,
  EquipmentState,
  Esp32ConnectionStatus,
  Esp32EndpointSettings,
  HistoryPoint,
  ReadingSource,
  SensorReading,
} from '../types';

export interface GreenhouseContextValue {
  sensorReading: SensorReading;
  hasReadings: boolean;
  readingSource: ReadingSource;
  equipment: EquipmentState;
  automation: AutomationConfig;
  crops: CropProfile[];
  activeCrop: CropProfile;
  espSettings: Esp32EndpointSettings;
  connectionStatus: Esp32ConnectionStatus;
  lastUpdated: string;
  isInitialLoading: boolean;
  dbLoading: boolean;
  dbError: string | null;
  dbSyncedAt: string | null;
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
  toggleSimulator: (enabled: boolean) => void;
  refreshNow: () => Promise<void>;
  syncReadingNow: () => Promise<void>;
  clearDbError: () => void;
  acknowledgeAllAlerts: () => void;
  clearReadAlerts: () => void;
  dismissToast: (id: string) => void;
  clearOfflineData: () => void;
}

export const GreenhouseContext = createContext<GreenhouseContextValue | null>(null);

export function useGreenhouse(): GreenhouseContextValue {
  const ctx = useContext(GreenhouseContext);
  if (!ctx) throw new Error('useGreenhouse must be used within GreenhouseProvider');
  return ctx;
}
