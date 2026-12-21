import type { AutoIdleSettings } from '../types'
import { useCallback, useState } from 'react'
import { useTabGatedLoad } from '@/features/settings/hooks/useTabGatedLoad'
import { getAccountKey, useSessionStore } from '@/shared/stores/sessionStore'
import { useSettingsModalStore } from '@/shared/stores/settingsModalStore'
import { logFrontendInfo } from '@/shared/utils/frontendLogging'
import { invoke } from '@/shared/utils/invoke'

// Backs the Automatic Idler tab in the (app-wide) SettingsModal - mirrors useInventorySettings.ts
// (per-account data in the app-wide modal, loaded only while its own tab is active). Nothing on the
// Auto Idle page reads these values, so unlike inventory-manager there's no second copy to refresh
// when the modal closes: the backend applies a save to a running auto-idle itself
// (`AutoIdleRuntime::settings_changed`).
export const useAutoIdleSettings = () => {
  const isOpen = useSettingsModalStore(state => state.isOpen)
  const activeTab = useSettingsModalStore(state => state.activeTab)
  const account = useSessionStore(state => state.account)
  const [settings, setSettings] = useState<AutoIdleSettings | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [loadErrorCode, setLoadErrorCode] = useState<string | null>(null)
  const [actionErrorCode, setActionErrorCode] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!account) return
    setIsLoading(true)
    setLoadErrorCode(null)
    try {
      setSettings(await invoke<AutoIdleSettings>('get_auto_idle_settings', { account }))
    } catch (error) {
      console.error('Error in (get_auto_idle_settings):', error)
      setLoadErrorCode(String(error))
    } finally {
      setIsLoading(false)
    }
  }, [account])

  useTabGatedLoad(isOpen && activeTab === 'autoIdle', account ? getAccountKey(account) : null, load)

  const save = useCallback(
    async (next: AutoIdleSettings) => {
      if (!account) return false
      setIsSaving(true)
      setActionErrorCode(null)
      try {
        setSettings(
          await invoke<AutoIdleSettings>('set_auto_idle_settings', { account, settings: next }),
        )
        const changedKeys = settings
          ? (Object.keys(next) as (keyof AutoIdleSettings)[]).filter(k => next[k] !== settings[k])
          : Object.keys(next)
        logFrontendInfo('useAutoIdleSettings', 'auto-idle settings saved', { changedKeys })
        return true
      } catch (error) {
        console.error('Error in (set_auto_idle_settings):', error)
        setActionErrorCode(String(error))
        return false
      } finally {
        setIsSaving(false)
      }
    },
    [account, settings],
  )

  return {
    settings,
    isLoading,
    isSaving,
    loadErrorCode,
    actionErrorCode,
    refresh: load,
    save,
  }
}
