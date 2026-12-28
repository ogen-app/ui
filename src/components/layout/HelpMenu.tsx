import { useRef } from 'react'
import { QuestionIcon } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { ChromeMenuContent, ChromeMenuItem } from '@/components/layout/chrome'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useFeatureFlag } from '@/config/featureFlags'
import { usePageHelpArticle } from '@/hooks/useHelp'
import { useWhatsNew } from '@/hooks/useWhatsNew'
import { releaseEntry, useHelpStore } from '@/stores/helpStore'
import { selectActivePanel, useSettingsStore } from '@/stores/settingsStore'
import { useShortcutsStore } from '@/stores/shortcutsStore'

/**
 * The Help menu (CON-173, CON-652). Help for the screen you are on opens in
 * the column beside the page, in the assistant's place rather than a second
 * column; the article is the one the route names (`staticData.help`), and the
 * panel follows the page from then on (`HelpPanel`). What's new opens the
 * newest release in the same panel, and a dot sits on Help until the reader
 * has opened it (`useWhatsNew`). The panel closes from its own ×, which gives
 * the assistant back (`settingsStore.helpOpen`).
 *
 * White beside Work with Ogen's teal: help is a way of reading the screen, and
 * the bar keeps its one colour for the thing that does work.
 */
export function HelpMenu() {
  const enabled = useFeatureFlag('help-center')
  return enabled ? <Menu /> : null
}

function Menu() {
  const { t } = useTranslation()
  const on = useSettingsStore(selectActivePanel) === 'help'
  const pageArticle = usePageHelpArticle({ enabled: true })
  const { latest, unread } = useWhatsNew({ enabled: true })
  // The shortcuts sheet opens once the menu has closed, not from the row:
  // closing hands focus back to Help, which would pull it out of a sheet
  // already open — and a sheet opened from the row would remember the row,
  // gone by then, as where to put focus back. One-shot.
  const shortcutsNext = useRef(false)
  const trigger = useRef<HTMLButtonElement>(null)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button ref={trigger} variant="outline" size="bar" active={on}>
          <QuestionIcon className="size-5" />
          {t('nav.openHelp')}
          {unread && (
            <span
              aria-label={t('help.menu.unread')}
              className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-notification ring-2 ring-primary"
            />
          )}
        </Button>
      </DropdownMenuTrigger>
      <ChromeMenuContent
        align="end"
        onCloseAutoFocus={(event) => {
          if (!shortcutsNext.current) return
          shortcutsNext.current = false
          // Help first, so the sheet takes it as where focus goes back to.
          event.preventDefault()
          trigger.current?.focus()
          useShortcutsStore.getState().setOpen(true)
        }}
      >
        <ChromeMenuItem
          onSelect={() => useHelpStore.getState().open(pageArticle)}
        >
          {t('help.menu.page')}
        </ChromeMenuItem>
        {latest && (
          <ChromeMenuItem
            note={
              unread && (
                <span
                  aria-label={t('help.menu.unread')}
                  className="block size-2 rounded-full bg-notification"
                />
              )
            }
            onSelect={() =>
              useHelpStore.getState().open(releaseEntry(latest.number))
            }
          >
            <span className="flex min-w-0 flex-col">
              <span>{t('help.menu.whatsNew')}</span>
              <span className="truncate text-xs text-tertiary-foreground">
                {t('help.release.menuLine', {
                  number: latest.number,
                  title: latest.shortTitle || latest.title,
                })}
              </span>
            </span>
          </ChromeMenuItem>
        )}
        <ChromeMenuItem
          note="?"
          onSelect={() => {
            shortcutsNext.current = true
          }}
        >
          {t('shortcuts.menuItem')}
        </ChromeMenuItem>
      </ChromeMenuContent>
    </DropdownMenu>
  )
}
