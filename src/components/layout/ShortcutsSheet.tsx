import type { ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useRouterState } from '@tanstack/react-router'
import {
  ArrowLeftRightIcon,
  Compass01Icon,
  FilterHorizontalIcon,
  LeftToRightListBulletIcon,
  SidebarLeftIcon,
} from '@hugeicons/core-free-icons'
import type { IconSvgElement } from '@hugeicons/react'
import { NavIcon } from '@/components/layout/nav/NavIcon'
import { placeGlyph } from '@/components/layout/nav/placeGlyph'
import { ModalContainer } from '@/components/ui/modal'
import { SmallHeading } from '@/components/page-primitives/SmallHeading'
import { useShortcutHandlers } from '@/hooks/useShortcuts'
import type { Combo } from '@/lib/hotkeys'
import {
  campaignIdOf,
  GO_SHORTCUTS,
  rowKeys,
  shortcut,
  SHORTCUTS,
  SHORTCUT_GROUPS,
  type GoShortcut,
  type ShortcutGroup,
} from '@/lib/shortcuts'
import { useSettingsStore } from '@/stores/settingsStore'
import { useShortcutsStore } from '@/stores/shortcutsStore'

/** Each group's heading glyph, in ink: the sheet scans by shape. */
const GROUP_ICON: Record<ShortcutGroup, IconSvgElement> = {
  go: Compass01Icon,
  lists: LeftToRightListBulletIcon,
  panels: SidebarLeftIcon,
  step: ArrowLeftRightIcon,
  filter: FilterHorizontalIcon,
}

/**
 * The glyphs' sizes. The menu draws a place at 18px; at 16 the set's 1.5
 * stroke thins to a broken line, so the sheet draws the places a step larger
 * than the rail and the group heads at the rail's own size.
 */
const PLACE_GLYPH = 20
const GROUP_GLYPH = 18

/** Keys drawn as symbols rather than words. */
const SYMBOL: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
}
const WORD_KEYS = ['Enter', 'Escape', 'Home', 'End'] as const

/** A key, drawn as a tile. */
function Key({ children }: { children: string }) {
  return (
    <kbd className="inline-flex h-6 min-w-6 items-center justify-center bg-secondary px-1.5 font-sans text-control font-medium text-foreground">
      {children}
    </kbd>
  )
}

/** How a key's cap reads: a symbol, a word in the language, or the key. */
function useKeyCap() {
  const { t } = useTranslation()
  return (key: string) =>
    SYMBOL[key] ??
    ((WORD_KEYS as readonly string[]).includes(key)
      ? t(`shortcuts.key.${key as (typeof WORD_KEYS)[number]}`)
      : key)
}

/** Each way to press a shortcut, side by side; ⇧ is a tile of its own. */
function Combos({ combos }: { combos: Combo[] }) {
  const { t } = useTranslation()
  const cap = useKeyCap()
  const spoken = combos.map((c) =>
    c.shift ? t('shortcuts.withShift', { key: cap(c.key) }) : cap(c.key),
  )
  return (
    <span
      className="flex shrink-0 items-center gap-2"
      aria-label={spoken.reduce((first, second) =>
        t('shortcuts.either', { first, second }),
      )}
    >
      {combos.map((c) => (
        <span key={`${c.shift ? '⇧' : ''}${c.key}`} className="flex gap-1">
          {c.shift && <Key>⇧</Key>}
          <Key>{cap(c.key)}</Key>
        </span>
      ))}
    </span>
  )
}

/** "g then a letter": the two keys side by side. */
function Sequence({ letter }: { letter: string }) {
  const { t } = useTranslation()
  return (
    <span
      className="flex shrink-0 items-center gap-1"
      aria-label={t('shortcuts.sequence', { first: 'g', second: letter })}
    >
      <Key>g</Key>
      <Key>{letter}</Key>
    </span>
  )
}

/** The key's letter in a label: ink, semibold — no second accent. */
const MARK = <b className="font-semibold text-foreground" />

function Row({
  glyph,
  label,
  note,
  keys,
}: {
  glyph?: ReactNode
  label: ReactNode
  note?: string
  keys: ReactNode
}) {
  return (
    <li className="flex h-10 items-center justify-between gap-4 text-sm text-foreground">
      <span className="flex min-w-0 items-center gap-2">
        {glyph}
        <span className="min-w-0 truncate">
          {label}
          {note && (
            <span className="ml-2 text-xs text-secondary-foreground">
              {note}
            </span>
          )}
        </span>
      </span>
      {keys}
    </li>
  )
}

function Group({
  group,
  here,
  children,
}: {
  group: ShortcutGroup
  here: boolean
  children: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <section className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2 text-secondary-foreground">
        <NavIcon icon={GROUP_ICON[group]} size={GROUP_GLYPH} />
        <SmallHeading>{t(`shortcuts.group.${group}`)}</SmallHeading>
        {here && (
          <span className="ml-auto text-xs text-accent">
            {t('shortcuts.onThisPage')}
          </span>
        )}
      </div>
      {children}
    </section>
  )
}

/** A `g` row at the scope the sheet was opened in. */
function GoRow({
  entry,
  inCampaign,
}: {
  entry: GoShortcut
  inCampaign: boolean
}) {
  const { t } = useTranslation()
  const campaign =
    inCampaign && entry.campaign !== 'workspace' ? entry.campaign : null
  const label = campaign ? campaign.label : entry.label
  const place = campaign ? campaign.place : entry.place
  // The Campaigns list is the menu's Overview row with no campaign chosen,
  // so it is drawn with the Overview's glyph and hue.
  const glyph = placeGlyph(place === 'campaigns' ? 'overview' : place)
  return (
    <Row
      glyph={<NavIcon icon={glyph.icon} tone={glyph.tone} size={PLACE_GLYPH} />}
      label={<Trans i18nKey={`shortcuts.${label}`} components={{ k: MARK }} />}
      note={campaign?.narrowed ? t('shortcuts.thisCampaign') : undefined}
      keys={<Sequence letter={entry.keys[0].key} />}
    />
  )
}

/**
 * The keyboard shortcuts sheet (CON-394, CON-582), on `?` or the account
 * menu's row — drawn from `lib/shortcuts`, so a key added there is a row here.
 *
 * The app's own `Modal`, so it reads as every other overlay does. Two
 * columns: Go to on the left, with each place's glyph and hue as the menu
 * draws it, so the letter is tied to the row people already aim at; the other
 * groups on the right, each headed by its own glyph. A group whose keys the
 * page under the sheet has mounted says "On this page".
 *
 * Inside a campaign the places narrow as `g` does: the Inbox row becomes the
 * campaign's Overview, and the rest say "this campaign's".
 */
export function ShortcutsSheet() {
  const { t } = useTranslation()
  const open = useShortcutsStore((s) => s.open)
  const setOpen = useShortcutsStore((s) => s.setOpen)
  const registrations = useShortcutsStore((s) => s.registrations)
  const singleKeys = useSettingsStore((s) => s.singleKeyShortcuts)
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const inCampaign = campaignIdOf(pathname) !== null

  // `?` again closes it — the sheet's own key while it is open.
  useShortcutHandlers('dialog', { 'sheet.close': () => setOpen(false) }, open)

  // A group is on this page when a screen or a list under the sheet has
  // mounted handlers for it; the app's are everywhere.
  const here = new Set(
    registrations
      .filter((r) => r.scope === 'screen' || r.scope === 'list')
      .flatMap((r) => r.ids.map((id) => shortcut(id)?.group)),
  )

  const rowsOf = (group: ShortcutGroup) =>
    SHORTCUTS.filter(
      (s) => s.group === group && s.scope !== 'dialog' && !s.hidden,
    ).map((entry) => (
      <Row
        key={entry.id}
        label={t(`shortcuts.${entry.label}`)}
        keys={<Combos combos={rowKeys(entry)} />}
      />
    ))

  return (
    <ModalContainer
      isOpen={open}
      onClose={() => setOpen(false)}
      title={t('shortcuts.title')}
      size="xlarge"
    >
      {!singleKeys && (
        <p className="mb-6 text-sm text-foreground">
          {t('shortcuts.singleKeysOff')}
        </p>
      )}
      <div className="grid grid-cols-1 gap-x-11 gap-y-6 md:grid-cols-2">
        <Group group="go" here={false}>
          <p className="text-sm text-secondary-foreground">
            {t('shortcuts.goHint')}
          </p>
          <ul>
            {GO_SHORTCUTS.map((entry) => (
              <GoRow key={entry.id} entry={entry} inCampaign={inCampaign} />
            ))}
          </ul>
        </Group>

        <div className="flex flex-col gap-6">
          {SHORTCUT_GROUPS.filter((g) => g !== 'go').map((group) => (
            <Group key={group} group={group} here={here.has(group)}>
              <ul>{rowsOf(group)}</ul>
            </Group>
          ))}
        </div>
      </div>

      <p className="mt-6 flex items-center gap-1.5 text-sm text-secondary-foreground">
        <Trans
          i18nKey="shortcuts.foot"
          components={{ k1: <Key>?</Key>, k2: <Key>esc</Key> }}
        />
      </p>
    </ModalContainer>
  )
}
