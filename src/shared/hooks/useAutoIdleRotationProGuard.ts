import type { AutoIdleSettings } from '@/features/auto-idle/types'
import { useEffect } from 'react'
import { useSessionStore } from '@/shared/stores/sessionStore'
import { useSubscriptionStore } from '@/shared/stores/subscriptionStore'
import { invoke } from '@/shared/utils/invoke'
import { hasGamerAccess } from '@/shared/utils/subscriptionAccess'

// Mounted once in DashboardShell next to usePresenceProGuard, which this mirrors: auto-idle's
// rotation loop runs in Rust and reads `rotationIntervalMinutes` from the account's saved
// settings on every pass, including runs started from a backend next-task chain with no frontend
// round-trip. Blocking the control in AutoIdleSettingsTab isn't enough on its own - once a
// downgrade is confirmed, the saved interval itself is reset to "never" for every signed-in
// account, and the loop stops rotating at its next pass.
// Naturally idempotent, so re-running on every dependency change is safe.
export const useAutoIdleRotationProGuard = () => {
  const accounts = useSessionStore(state => state.accounts)
  const subscriptionTier = useSubscriptionStore(state => state.subscriptionTier)
  const isSubscribed = useSubscriptionStore(state => state.isSubscribed)

  useEffect(() => {
    if (isSubscribed === null || hasGamerAccess(subscriptionTier)) return

    Object.values(accounts).forEach(async account => {
      try {
        const settings = await invoke<AutoIdleSettings>('get_auto_idle_settings', { account })
        if (settings.rotationIntervalMinutes === 0) return

        await invoke('set_auto_idle_settings', {
          account,
          settings: { ...settings, rotationIntervalMinutes: 0 },
        })
      } catch (error) {
        console.error('Error in (set_auto_idle_settings) for auto-idle rotation pro-guard:', error)
      }
    })
  }, [accounts, isSubscribed, subscriptionTier])
}
