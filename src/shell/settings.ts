import { DEFAULT_SETTINGS, readJson, SETTINGS_KEY, SettingsData, writeJson } from './storage';

export async function loadSettings(): Promise<SettingsData> {
  const result = await readJson<SettingsData>(SETTINGS_KEY);
  if (!result.ok || !result.value) return { ...DEFAULT_SETTINGS };
  return {
    schemaVersion: result.value.schemaVersion ?? DEFAULT_SETTINGS.schemaVersion,
    soundEnabled: result.value.soundEnabled !== false,
    hapticsEnabled: result.value.hapticsEnabled !== false,
  };
}

export async function saveSettings(settings: SettingsData): Promise<{ ok: true } | { ok: false; error: string }> {
  return writeJson(SETTINGS_KEY, { ...settings, schemaVersion: DEFAULT_SETTINGS.schemaVersion });
}
