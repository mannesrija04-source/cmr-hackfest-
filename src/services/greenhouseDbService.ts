import type {
  AutomationConfig,
  HistoryPoint,
  SensorReading,
} from '../types';
import { supabase } from './supabaseClient';

export interface GreenhouseSettingsRow {
  user_id: string;
  crop_name: string;
  min_temperature: number;
  max_temperature: number;
  automation_enabled: boolean;
  min_humidity: number;
  max_humidity: number;
}

export interface GreenhouseReadingRow {
  id?: number;
  user_id: string;
  temperature_c: number;
  humidity_pct: number;
  light_lux: number;
  soil_moisture_pct: number;
  recorded_at: string;
}

export interface DbResult<T> {
  data: T | null;
  error: string | null;
  isMissingSchema?: boolean;
}

const SETTINGS_COLUMNS =
  'user_id, crop_name, min_temperature, max_temperature, automation_enabled, min_humidity, max_humidity';

const READINGS_COLUMNS =
  'id, user_id, temperature_c, humidity_pct, light_lux, soil_moisture_pct, recorded_at';

function formatSupabaseError(err: { code?: string; message?: string } | null): {
  message: string;
  isMissingSchema: boolean;
} {
  if (!err) return { message: 'Unknown database error', isMissingSchema: false };
  if (err.code === 'PGRST205') {
    return {
      message:
        'Supabase tables not found. Please ensure greenhouse_settings and greenhouse_readings exist.',
      isMissingSchema: true,
    };
  }
  if (err.code === 'PGRST204') {
    return {
      message: `Database column mismatch: ${err.message || 'Unknown column'}`,
      isMissingSchema: true,
    };
  }
  if (err.code === '42501' || err.message?.toLowerCase().includes('row-level security')) {
    return {
      message: 'Access denied by Row Level Security. Please sign in to access your greenhouse.',
      isMissingSchema: false,
    };
  }
  return { message: err.message || 'Database request failed.', isMissingSchema: false };
}

export function readingRowToHistoryPoint(row: GreenhouseReadingRow): HistoryPoint {
  const dt = new Date(row.recorded_at);
  return {
    timestamp: row.recorded_at,
    label: dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    temperature: Number(row.temperature_c),
    humidity: Number(row.humidity_pct),
    light: Number(row.light_lux),
    soilMoisture: Number(row.soil_moisture_pct),
    fanActiveMin: 0,
    pumpActiveMin: 0,
  };
}

export const greenhouseDbService = {
  async fetchUserSettings(userId: string): Promise<DbResult<GreenhouseSettingsRow>> {
    if (!supabase || !userId) return { data: null, error: null };
    const { data, error } = await supabase
      .from('greenhouse_settings')
      .select(SETTINGS_COLUMNS)
      .eq('user_id', userId)
      .limit(1)
      .maybeSingle();

    if (error) {
      const formatted = formatSupabaseError(error);
      return { data: null, error: formatted.message, isMissingSchema: formatted.isMissingSchema };
    }
    return { data: (data as GreenhouseSettingsRow | null) ?? null, error: null };
  },

  /**
   * Ensures a settings row exists for the authenticated user without overwriting existing data
   * or creating duplicate user rows (safe whether or not user_id has a UNIQUE constraint).
   */
  async ensureUserSettings(
    userId: string,
    cropName = 'tomato',
    automation: Pick<
      AutomationConfig,
      'minTemp' | 'maxTemp' | 'mode' | 'minHumidity' | 'maxHumidity'
    > = {
      minTemp: 20,
      maxTemp: 29,
      mode: 'auto',
      minHumidity: 55,
      maxHumidity: 75,
    },
  ): Promise<DbResult<GreenhouseSettingsRow>> {
    if (!supabase || !userId) return { data: null, error: null };

    const existing = await this.fetchUserSettings(userId);
    if (existing.error || existing.data) {
      return existing;
    }

    const payload: GreenhouseSettingsRow = {
      user_id: userId,
      crop_name: cropName,
      min_temperature: automation.minTemp,
      max_temperature: automation.maxTemp,
      automation_enabled: automation.mode === 'auto',
      min_humidity: automation.minHumidity,
      max_humidity: automation.maxHumidity,
    };

    const insertRes = await supabase
      .from('greenhouse_settings')
      .insert(payload)
      .select(SETTINGS_COLUMNS)
      .limit(1);

    if (insertRes.error) {
      // Ignore conflict race if a concurrent trigger/request created the row
      if (insertRes.error.code === '23505') {
        return this.fetchUserSettings(userId);
      }
      const formatted = formatSupabaseError(insertRes.error);
      return { data: null, error: formatted.message, isMissingSchema: formatted.isMissingSchema };
    }

    const created = (insertRes.data as GreenhouseSettingsRow[] | null)?.[0] ?? payload;
    return { data: created, error: null };
  },

  async saveUserSettings(
    userId: string,
    cropName: string,
    automation: AutomationConfig,
  ): Promise<DbResult<GreenhouseSettingsRow>> {
    if (!supabase || !userId) return { data: null, error: null };

    const payload: GreenhouseSettingsRow = {
      user_id: userId,
      crop_name: cropName,
      min_temperature: automation.minTemp,
      max_temperature: automation.maxTemp,
      automation_enabled: automation.mode === 'auto',
      min_humidity: automation.minHumidity,
      max_humidity: automation.maxHumidity,
    };

    const upsertRes = await supabase
      .from('greenhouse_settings')
      .upsert(payload, { onConflict: 'user_id' })
      .select(SETTINGS_COLUMNS)
      .limit(1);

    if (!upsertRes.error) {
      const row = (upsertRes.data as GreenhouseSettingsRow[] | null)?.[0] ?? payload;
      return { data: row, error: null };
    }

    // Fallback when user_id has no UNIQUE constraint on the live table (PostgreSQL 42P10)
    if (upsertRes.error.code === '42P10') {
      const existing = await supabase
        .from('greenhouse_settings')
        .select('user_id')
        .eq('user_id', userId)
        .limit(1)
        .maybeSingle();

      if (existing.error) {
        const formatted = formatSupabaseError(existing.error);
        return { data: null, error: formatted.message, isMissingSchema: formatted.isMissingSchema };
      }

      const writeRes = existing.data
        ? await supabase
            .from('greenhouse_settings')
            .update(payload)
            .eq('user_id', userId)
            .select(SETTINGS_COLUMNS)
            .limit(1)
        : await supabase
            .from('greenhouse_settings')
            .insert(payload)
            .select(SETTINGS_COLUMNS)
            .limit(1);

      if (writeRes.error) {
        const formatted = formatSupabaseError(writeRes.error);
        return { data: null, error: formatted.message, isMissingSchema: formatted.isMissingSchema };
      }

      const row = (writeRes.data as GreenhouseSettingsRow[] | null)?.[0] ?? payload;
      return { data: row, error: null };
    }

    const formatted = formatSupabaseError(upsertRes.error);
    return { data: null, error: formatted.message, isMissingSchema: formatted.isMissingSchema };
  },

  async fetchUserReadings(
    userId: string,
    limit = 120,
  ): Promise<DbResult<GreenhouseReadingRow[]>> {
    if (!supabase || !userId) return { data: null, error: null };

    const { data, error } = await supabase
      .from('greenhouse_readings')
      .select(READINGS_COLUMNS)
      .eq('user_id', userId)
      .order('recorded_at', { ascending: false })
      .limit(limit);

    if (error) {
      const formatted = formatSupabaseError(error);
      return { data: null, error: formatted.message, isMissingSchema: formatted.isMissingSchema };
    }

    const rows = ((data as GreenhouseReadingRow[] | null) ?? []).slice().reverse();
    return { data: rows, error: null };
  },

  async insertReading(
    userId: string,
    reading: SensorReading,
  ): Promise<DbResult<GreenhouseReadingRow>> {
    if (!supabase || !userId || !navigator.onLine) return { data: null, error: null };

    const payload: Omit<GreenhouseReadingRow, 'id'> = {
      user_id: userId,
      temperature_c: reading.temperature,
      humidity_pct: reading.humidity,
      light_lux: Math.round(reading.light),
      soil_moisture_pct: reading.soilMoisture,
      recorded_at: reading.timestamp || new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('greenhouse_readings')
      .insert(payload)
      .select(READINGS_COLUMNS)
      .limit(1);

    if (error) {
      const formatted = formatSupabaseError(error);
      return { data: null, error: formatted.message, isMissingSchema: formatted.isMissingSchema };
    }

    const inserted = (data as GreenhouseReadingRow[] | null)?.[0] ?? payload;
    return { data: inserted, error: null };
  },

  subscribeToUserReadings(
    userId: string,
    onInsert: (row: GreenhouseReadingRow) => void,
  ): () => void {
    if (!supabase || !userId) return () => {};
    const channel = supabase
      .channel(`greenhouse-readings-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'greenhouse_readings',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          onInsert(payload.new as GreenhouseReadingRow);
        },
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  },
};
