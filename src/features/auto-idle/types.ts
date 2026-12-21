// Mirrors src-tauri/src/auto_idle/mod.rs's `AutoIdleEntry` (serde `rename_all = "camelCase"`).
export interface AutoIdleEntry {
  appId: number
  name: string
  enabled: boolean
}

// Mirrors src-tauri/src/auto_idle/settings.rs's `AutoIdleSettings`.
export interface AutoIdleSettings {
  // Minutes between rotations; 0 = never. Gamer tier - see AutoIdleSettingsTab.tsx.
  rotationIntervalMinutes: number
}
