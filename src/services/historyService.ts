import type { HistoryPoint } from '../types';
import { supabase } from './supabaseClient';

const HISTORY_STORAGE_PREFIX = 'agrismart_sensor_history_v1';

function getHistoryKey(userId?: string): string {
  return userId ? `${HISTORY_STORAGE_PREFIX}_${userId}` : HISTORY_STORAGE_PREFIX;
}

export function loadHistory(userId?: string): HistoryPoint[] {
  const key = getHistoryKey(userId);
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as HistoryPoint[]) : [];
  } catch {
    return [];
  }
}

export function saveHistory(points: HistoryPoint[], userId?: string): void {
  localStorage.setItem(getHistoryKey(userId), JSON.stringify(points.slice(-144)));
}

export function appendHistoryPoint(point: HistoryPoint, userId?: string): HistoryPoint[] {
  const current = loadHistory(userId);
  const updated = [...current.slice(-143), point];
  localStorage.setItem(getHistoryKey(userId), JSON.stringify(updated));
  return updated;
}

export async function syncPointToSupabase(
  userId: string,
  point: HistoryPoint,
  _cropId?: string,
): Promise<void> {
  if (!supabase || !userId || !navigator.onLine) return;
  try {
    await supabase.from('greenhouse_readings').insert({
      user_id: userId,
      temperature_c: point.temperature,
      humidity_pct: point.humidity,
      light_lux: Math.round(point.light),
      soil_moisture_pct: point.soilMoisture,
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
  if (livePoints.length === 0) {
    return [];
  }

  const nowMs = Date.now();
  const windowMs =
    range === 'daily'
      ? 24 * 3600 * 1000
      : range === 'weekly'
        ? 7 * 24 * 3600 * 1000
        : 30 * 24 * 3600 * 1000;

  const filtered = livePoints.filter((pt) => {
    const ts = new Date(pt.timestamp).getTime();
    return Number.isFinite(ts) && nowMs - ts <= windowMs;
  });

  if (range === 'daily') {
    return filtered.length > 0 ? filtered.slice(-24) : livePoints.slice(-24);
  }

  const source = filtered.length > 0 ? filtered : livePoints;
  return source.map((pt) => ({
    ...pt,
    label: new Date(pt.timestamp).toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
  }));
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
