import type { HistoryPoint } from '../types';
import { supabase } from './supabaseClient';

const HISTORY_STORAGE_KEY = 'agrismart_sensor_history_v1';

function buildSeedHistory(): HistoryPoint[] {
  const now = Date.now();
  const points: HistoryPoint[] = [];
  // Seed 24 hourly points so charts look meaningful immediately on first launch
  for (let i = 23; i >= 0; i--) {
    const t = new Date(now - i * 3600 * 1000);
    const hour = t.getHours();
    const sunCurve = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
    const temp = Number((21 + sunCurve * 9.5 + (Math.random() - 0.5) * 1.4).toFixed(1));
    const humidity = Math.round(78 - sunCurve * 20 + (Math.random() - 0.5) * 4);
    const light = Math.round(1500 + sunCurve * 23000 + Math.random() * 1200);
    const soilMoisture = Math.round(58 + Math.sin(i * 0.5) * 9 + (Math.random() - 0.5) * 3);
    const fanActiveMin = temp > 28 ? Math.round(20 + Math.random() * 25) : Math.round(Math.random() * 8);
    const pumpActiveMin = soilMoisture < 60 ? Math.round(4 + Math.random() * 8) : 0;

    points.push({
      timestamp: t.toISOString(),
      label: t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      temperature: temp,
      humidity,
      light,
      soilMoisture,
      fanActiveMin,
      pumpActiveMin,
    });
  }
  return points;
}

export function loadHistory(): HistoryPoint[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) {
      const seed = buildSeedHistory();
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as HistoryPoint[];
  } catch {
    return buildSeedHistory();
  }
}

export function appendHistoryPoint(point: HistoryPoint): HistoryPoint[] {
  const current = loadHistory();
  const updated = [...current.slice(-143), point];
  localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
  return updated;
}

export async function syncPointToSupabase(
  userId: string,
  point: HistoryPoint,
  cropId: string,
): Promise<void> {
  if (!supabase || !navigator.onLine) return;
  try {
    await supabase.from('sensor_history').insert({
      user_id: userId,
      crop_id: cropId,
      temperature: point.temperature,
      humidity: point.humidity,
      light_lux: point.light,
      soil_moisture: point.soilMoisture,
      fan_minutes: point.fanActiveMin,
      pump_minutes: point.pumpActiveMin,
      recorded_at: point.timestamp,
    });
  } catch {
    // Non-blocking cloud sync: offline operation always stays safe
  }
}

export function buildPeriodDataset(
  livePoints: HistoryPoint[],
  range: 'daily' | 'weekly' | 'monthly',
): HistoryPoint[] {
  if (range === 'daily') {
    return livePoints.slice(-24);
  }

  const count = range === 'weekly' ? 7 : 30;
  const result: HistoryPoint[] = [];
  const now = Date.now();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now - i * 86400 * 1000);
    const base = livePoints[i % livePoints.length] ?? livePoints[0];
    const jitter = Math.sin(i * 0.9) * 1.6;
    result.push({
      timestamp: d.toISOString(),
      label: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      temperature: Number((base.temperature + jitter).toFixed(1)),
      humidity: Math.round(Math.min(92, Math.max(38, base.humidity - jitter * 1.5))),
      light: Math.round(Math.max(2500, base.light + jitter * 1100)),
      soilMoisture: Math.round(Math.min(88, Math.max(40, base.soilMoisture + jitter * 2))),
      fanActiveMin: Math.max(0, Math.round(base.fanActiveMin * 6 + jitter * 15)),
      pumpActiveMin: Math.max(0, Math.round(base.pumpActiveMin * 4 + Math.abs(jitter) * 5)),
    });
  }
  return result;
}

export function exportHistoryToCsv(rows: HistoryPoint[], filename: string): void {
  const headers = [
    'Timestamp',
    'Label',
    'Temperature_C',
    'Humidity_Pct',
    'Light_Lux',
    'SoilMoisture_Pct',
    'Fan_Active_Min',
    'Pump_Active_Min',
  ];
  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.timestamp,
        `"${r.label}"`,
        r.temperature,
        r.humidity,
        r.light,
        r.soilMoisture,
        r.fanActiveMin,
        r.pumpActiveMin,
      ].join(','),
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
