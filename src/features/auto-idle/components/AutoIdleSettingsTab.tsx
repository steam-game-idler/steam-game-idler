import type { TranslationKey } from '@/i18n'
import type { AutoIdleSettings } from '../types'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessageKey } from '../utils/errorMessageKey'
import { Alert, Button, ListBox, Select, Skeleton, toast } from '@heroui/react'
import { SettingsRow } from '@/shared/components/SettingsRow'
import { TierBadge } from '@/shared/components/TierBadge'
import { useProModalStore } from '@/shared/stores/proModalStore'
import { useSubscriptionStore } from '@/shared/stores/subscriptionStore'
import { hasGamerAccess } from '@/shared/utils/subscriptionAccess'

interface AutoIdleSettingsTabProps {
  settings: AutoIdleSettings | null
  isLoading: boolean
  isSaving: boolean
  loadErrorCode: string | null
  actionErrorCode: string | null
  onRefresh: () => void
  onSave: (next: AutoIdleSettings) => Promise<boolean>
}

// Minutes; 0 = never. 30 is the backend's floor too (`MIN_ROTATION_INTERVAL_MINUTES`), since a
// rotation in CLI mode closes and relaunches up to 32 idle processes.
const ROTATION_INTERVALS = [0, 30, 60, 180, 360, 720, 1440]

// A separate typed constant - an explicit return-type annotation on an arrow function is banned
// project-wide (eslint's no-restricted-syntax), see errorMessageKey.ts.
const NEVER_KEY: TranslationKey = 'dashboard.autoIdle.settings.rotation.never'

// The Automatic Idler category of the (app-wide) SettingsModal - same draft-plus-auto-save shape as
// InventorySettingsTab.tsx (every field commits on change, reverting with a toast on failure).
//
// "Rotate games" is Gamer-tier, gated like CustomizationSettingsTab.tsx's font picker: the Select
// stays a real, usable control (never `isDisabled`), and picking anything but "Never" without the
// tier opens the upsell instead of saving, while `selectedKey` stays bound to the saved value.
// `useAutoIdleRotationProGuard` resets a saved interval to "Never" on a downgrade.
export const AutoIdleSettingsTab = ({
  settings,
  isLoading,
  loadErrorCode,
  actionErrorCode,
  onRefresh,
  onSave,
}: AutoIdleSettingsTabProps) => {
  const { t } = useTranslation()
  const subscriptionTier = useSubscriptionStore(state => state.subscriptionTier)
  const canRotate = hasGamerAccess(subscriptionTier)
  const openProModalWithTier = useProModalStore(state => state.openWithTier)
  const [draft, setDraft] = useState<AutoIdleSettings | null>(null)

  useEffect(() => {
    if (!isLoading && settings) {
      setDraft(settings)
    }
  }, [isLoading, settings])

  const commit = async (next: AutoIdleSettings) => {
    setDraft(next)
    const ok = await onSave(next)
    if (!ok) {
      setDraft(settings)
      if (actionErrorCode) {
        toast.danger(t(errorMessageKey(actionErrorCode), { code: actionErrorCode }))
      }
    }
    return ok
  }

  const intervalLabel = (minutes: number) => {
    if (minutes === 0) return t(NEVER_KEY)
    if (minutes < 60) {
      return t('dashboard.autoIdle.settings.rotation.minutes', { count: minutes })
    }
    return t('dashboard.autoIdle.settings.rotation.hours', { count: minutes / 60 })
  }

  if (loadErrorCode) {
    return (
      <div className='flex flex-col items-center gap-4 p-8 text-center'>
        <Alert className='max-w-md' status='danger'>
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{t('dashboard.settings.errors.title')}</Alert.Title>
            <Alert.Description>
              {t(errorMessageKey(loadErrorCode), { code: loadErrorCode })}
            </Alert.Description>
          </Alert.Content>
        </Alert>
        <Button variant='secondary' onPress={onRefresh}>
          {t('common.actions.tryAgain')}
        </Button>
      </div>
    )
  }

  if (isLoading || !draft) {
    return (
      <div className='flex flex-col gap-4'>
        {Array.from({ length: 1 }, (_, index) => (
          <Skeleton key={index} className='h-10 w-full rounded-lg' />
        ))}
      </div>
    )
  }

  // A hand-edited value that isn't one of the options still shows up as selected.
  const intervals = ROTATION_INTERVALS.includes(draft.rotationIntervalMinutes)
    ? ROTATION_INTERVALS
    : [...ROTATION_INTERVALS, draft.rotationIntervalMinutes].sort((a, b) => a - b)

  return (
    <div className='flex flex-col gap-4'>
      <SettingsRow
        description={t('dashboard.autoIdle.settings.rotation.description')}
        showDivider={false}
        title={
          <span className='flex items-center gap-2'>
            {t('dashboard.autoIdle.settings.rotation.title')}
            {!canRotate && <TierBadge tier='gamer' />}
          </span>
        }
      >
        <Select.Root
          aria-label={t('dashboard.autoIdle.settings.rotation.title')}
          className='w-40 shrink-0'
          selectedKey={String(draft.rotationIntervalMinutes)}
          onSelectionChange={key => {
            const minutes = Number(key)
            if (minutes === draft.rotationIntervalMinutes) return
            if (minutes !== 0 && !canRotate) {
              openProModalWithTier('gamer')
              return
            }
            commit({ ...draft, rotationIntervalMinutes: minutes })
          }}
        >
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox items={intervals.map(minutes => ({ id: String(minutes), minutes }))}>
              {item => (
                <ListBox.Item id={item.id} textValue={intervalLabel(item.minutes)}>
                  {intervalLabel(item.minutes)}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              )}
            </ListBox>
          </Select.Popover>
        </Select.Root>
      </SettingsRow>
    </div>
  )
}
