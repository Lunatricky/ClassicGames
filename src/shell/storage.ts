import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_PREFIX = 'amstd.classicgames';
export const SETTINGS_KEY = `${STORAGE_PREFIX}.settings`;
export const SCHEMA_VERSION = 1;

export interface SettingsData {
  schemaVersion: number;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export const DEFAULT_SETTINGS: SettingsData = {
  schemaVersion: SCHEMA_VERSION,
  soundEnabled: true,
  hapticsEnabled: true,
};

export function leaderboardKey(gameId: string): string {
  return `${STORAGE_PREFIX}.leaderboard.${gameId}`;
}

export async function readJson<T>(key: string): Promise<{ ok: true; value: T | null } | { ok: false; error: string }> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw == null) return { ok: true, value: null };
    return { ok: true, value: JSON.parse(raw) as T };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Storage read failed' };
  }
}

export async function writeJson(key: string, value: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Storage write failed' };
  }
}

export async function removeKey(key: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await AsyncStorage.removeItem(key);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Storage delete failed' };
  }
}
