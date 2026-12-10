import { useTranslation } from 'react-i18next'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { TextButton } from '@/components/ui/text-button'
import { useSettingsStore } from '@/stores/settingsStore'
import { useShortcutsStore } from '@/stores/shortcutsStore'

/**
 * The single-key shortcuts' switch (CON-582, WCAG 2.1.4).
 *
 * `g` and its letters, `[ ] ? / o` and a list's `j k x` are one key each,
 * which a screen reader's quick keys or a voice-control user saying a word
 * can press without meaning to. Off, `shouldFire` refuses every shortcut that
 * is one printable key; arrows, Enter, Esc, Home and End stay. Per device, as
 * the store is, and applied the moment it moves — like the language, nothing
 * here waits on the Save bar.
 */
export function KeyboardSection() {
  const { t } = useTranslation()
  const on = useSettingsStore((s) => s.singleKeyShortcuts)
  const setOn = useSettingsStore((s) => s.setSingleKeyShortcuts)
  const openSheet = useShortcutsStore((s) => s.setOpen)

  return (
    <Card title={t('profile.keyboard.title')} capped>
      <div className="flex items-start justify-between gap-6">
        <div className="flex max-w-150 flex-col gap-1">
          <p className="text-sm font-medium">
            {t('profile.keyboard.singleKeys')}
          </p>
          <p className="text-sm text-foreground">
            {t('profile.keyboard.singleKeysBody')}
          </p>
          <TextButton
            className="self-start text-sm"
            onClick={() => openSheet(true)}
          >
            {t('profile.keyboard.showAll')}
          </TextButton>
        </div>
        <Switch
          checked={on}
          onCheckedChange={setOn}
          aria-label={t('profile.keyboard.singleKeys')}
          className="mt-1.5"
        />
      </div>
    </Card>
  )
}
