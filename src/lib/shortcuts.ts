import type { LinkProps } from '@tanstack/react-router'
import type { PlaceId } from './campaignScope'
import type { Combo, KeyRule } from './hotkeys'

/**
 * Every keyboard shortcut in the app, declared once (CON-582).
 *
 * The one listener (`hooks/useShortcuts`) matches keypresses against this
 * table, the cheat sheet (`ShortcutsSheet`) is drawn from it, and the tests
 * check it: a key no screen claims twice, a label in every language, a place
 * for every `g` letter. A screen, a list or a dialog says what a shortcut
 * *does* with `useShortcutHandlers`; what the shortcut *is* lives only here.
 *
 * The rules the table keeps (`docs/conventions/navigation-and-layout.md`):
 * plain keys are Ogen's and ⌘ / Ctrl + a letter is the editor's and the
 * browser's; ← → step between periods or posts while ↑ ↓ and j k move within a
 * list; one key means one thing, narrowed by where you are.
 */

/**
 * Who a shortcut belongs to, which is also who wins when two claim a key: an
 * open dialog over a list, a list over its screen, a screen over the app.
 */
export type ShortcutScope = 'dialog' | 'list' | 'screen' | 'app'

/** Where the cheat sheet lists a shortcut, in the sheet's order. */
export const SHORTCUT_GROUPS = [
  'go',
  'lists',
  'panels',
  'step',
  'filter',
  'adaptations',
] as const
export type ShortcutGroup = (typeof SHORTCUT_GROUPS)[number]

type Place = { to: LinkProps['to']; params?: Record<string, string> }

type GoName =
  | 'inbox'
  | 'overview'
  | 'strategy'
  | 'ideas'
  | 'assets'
  | 'posts'
  | 'calendar'
  | 'analytics'
  | 'activity'
  | 'workspaceSettings'
  | 'settings'
  | 'campaigns'

/** The catalogue key of a shortcut's label, under `shortcuts.`. */
export type ShortcutLabel =
  | `go.${GoName}`
  | `action.${
      | 'toggleMenu'
      | 'toggleRight'
      | 'openAssistant'
      | 'openSheet'
      | 'sendFeedback'
      | 'step'
      | 'filterDetail'
      | 'next'
      | 'previous'
      | 'toggle'
      | 'range'
      | 'extend'
      | 'open'
      | 'clear'
      | 'ends'
      | 'peek'
      | 'adaptationStep'
      | 'foldRow'
      | 'adapt'
      | 'peekMove'
      | 'peekClose'}`

export type Shortcut = KeyRule & {
  id: string
  /** Each way to press it; the sheet shows them side by side. */
  keys: Combo[]
  scope: ShortcutScope
  group: ShortcutGroup
  label: ShortcutLabel
  /** Not a row in the sheet — `g` itself, the sheet's own `?`, a second key. */
  hidden?: boolean
  /**
   * A dialog's key that the sheet lists all the same. The sheet leaves out
   * every other dialog's keys: they are the dialog's own business (`?` to
   * shut the sheet, Esc on a question), while the peek's are how it is used.
   */
  inSheet?: boolean
}

/**
 * "g then a letter": the letter, and where it goes at each level. Inside a
 * campaign each place narrows to the campaign's own — the menu's campaign
 * filter again — except Campaigns, which is the workspace's at both levels.
 */
export type GoShortcut = Shortcut & {
  group: 'go'
  /** The place at workspace level, for its glyph (`placeGlyph`). */
  place: PlaceId | 'campaigns'
  workspace: Place
  campaign:
    | {
        to: LinkProps['to']
        place: PlaceId
        label: ShortcutLabel
        /** The row says "this campaign's" — the same place, narrowed. */
        narrowed: boolean
      }
    | 'workspace'
}

const go = (
  key: string,
  name: GoName,
  place: GoShortcut['place'],
  workspace: Place,
  campaign: GoShortcut['campaign'],
): GoShortcut => ({
  id: `go.${name}`,
  keys: [{ key }],
  scope: 'app',
  group: 'go',
  label: `go.${name}`,
  place,
  workspace,
  campaign,
})

const narrowed = (
  to: LinkProps['to'],
  place: PlaceId,
  label: ShortcutLabel,
) => ({ to, place, label, narrowed: true })

/** The `g` letters, in the menu's order. */
export const GO_SHORTCUTS: readonly GoShortcut[] = [
  go(
    'h',
    'inbox',
    'inbox',
    { to: '/tasks' },
    {
      to: '/campaigns/$campaignId/overview',
      place: 'overview',
      label: 'go.overview',
      narrowed: false,
    },
  ),
  go(
    't',
    'strategy',
    'strategy',
    { to: '/foundation' },
    narrowed('/campaigns/$campaignId/strategy', 'strategy', 'go.strategy'),
  ),
  go(
    'i',
    'ideas',
    'ideas',
    { to: '/ideas' },
    narrowed('/campaigns/$campaignId/ideas', 'ideas', 'go.ideas'),
  ),
  go(
    'a',
    'assets',
    'assets',
    { to: '/assets' },
    narrowed('/campaigns/$campaignId/assets', 'assets', 'go.assets'),
  ),
  go(
    'p',
    'posts',
    'posts',
    { to: '/posts' },
    narrowed('/campaigns/$campaignId/list', 'posts', 'go.posts'),
  ),
  // The bare calendars redirect to wherever each was last left — the date
  // and the granularity.
  go(
    'r',
    'calendar',
    'calendar',
    { to: '/calendar' },
    narrowed('/campaigns/$campaignId/calendar', 'calendar', 'go.calendar'),
  ),
  go(
    'n',
    'analytics',
    'analytics',
    { to: '/analytics' },
    narrowed('/campaigns/$campaignId/analytics', 'analytics', 'go.analytics'),
  ),
  go(
    'y',
    'activity',
    'activity',
    { to: '/activity' },
    narrowed('/campaigns/$campaignId/activity', 'activity', 'go.activity'),
  ),
  go(
    's',
    'workspaceSettings',
    'settings',
    { to: '/workspace-settings' },
    narrowed('/campaigns/$campaignId/settings', 'settings', 'go.settings'),
  ),
  go('c', 'campaigns', 'campaigns', { to: '/campaigns' }, 'workspace'),
]

/** The `[ ] ?` rule: typed with AltGr on some layouts, `?` with Shift. */
const LAYOUT_KEY = { altGr: true, shiftFree: true } satisfies KeyRule

export const SHORTCUTS: readonly Shortcut[] = [
  // "g then a letter" starts here; the letters are `GO_SHORTCUTS`.
  {
    id: 'go.start',
    keys: [{ key: 'g' }],
    scope: 'app',
    group: 'go',
    label: 'go.inbox',
    hidden: true,
  },
  ...GO_SHORTCUTS,

  {
    id: 'list.next',
    keys: [{ key: 'j' }, { key: 'ArrowDown' }],
    scope: 'list',
    group: 'lists',
    label: 'action.next',
    repeat: true,
  },
  {
    id: 'list.previous',
    keys: [{ key: 'k' }, { key: 'ArrowUp' }],
    scope: 'list',
    group: 'lists',
    label: 'action.previous',
    repeat: true,
  },
  {
    id: 'list.toggle',
    keys: [{ key: 'x' }],
    scope: 'list',
    group: 'lists',
    label: 'action.toggle',
  },
  {
    id: 'list.range',
    keys: [{ key: 'x', shift: true }],
    scope: 'list',
    group: 'lists',
    label: 'action.range',
  },
  {
    id: 'list.extendNext',
    keys: [
      { key: 'j', shift: true },
      { key: 'ArrowDown', shift: true },
    ],
    scope: 'list',
    group: 'lists',
    label: 'action.extend',
    repeat: true,
  },
  {
    id: 'list.extendPrevious',
    keys: [
      { key: 'k', shift: true },
      { key: 'ArrowUp', shift: true },
    ],
    scope: 'list',
    group: 'lists',
    label: 'action.extend',
    repeat: true,
    hidden: true,
  },
  {
    id: 'list.open',
    keys: [{ key: 'Enter' }],
    scope: 'list',
    group: 'lists',
    label: 'action.open',
  },
  {
    id: 'list.clear',
    keys: [{ key: 'Escape' }],
    scope: 'list',
    group: 'lists',
    label: 'action.clear',
  },
  {
    id: 'list.first',
    keys: [{ key: 'Home' }],
    scope: 'list',
    group: 'lists',
    label: 'action.ends',
  },
  {
    id: 'list.last',
    keys: [{ key: 'End' }],
    scope: 'list',
    group: 'lists',
    label: 'action.ends',
    hidden: true,
  },
  // A posts list's folded row (CON-640). Anywhere else they answer `false`
  // and fall through to the screen's step keys.
  {
    id: 'list.expand',
    keys: [{ key: 'ArrowRight' }],
    scope: 'list',
    group: 'lists',
    label: 'action.foldRow',
  },
  {
    id: 'list.collapse',
    keys: [{ key: 'ArrowLeft' }],
    scope: 'list',
    group: 'lists',
    label: 'action.foldRow',
    hidden: true,
  },

  {
    id: 'panel.menu',
    keys: [{ key: '[' }],
    scope: 'app',
    group: 'panels',
    label: 'action.toggleMenu',
    ...LAYOUT_KEY,
  },
  {
    id: 'panel.right',
    keys: [{ key: ']' }],
    scope: 'app',
    group: 'panels',
    label: 'action.toggleRight',
    ...LAYOUT_KEY,
  },
  {
    id: 'panel.assistant',
    keys: [{ key: 'o' }],
    scope: 'app',
    group: 'panels',
    label: 'action.openAssistant',
  },
  {
    id: 'panel.sheet',
    keys: [{ key: '?' }],
    scope: 'app',
    group: 'panels',
    label: 'action.openSheet',
    ...LAYOUT_KEY,
  },
  // Send feedback (CON-602), from anywhere a plain key reaches.
  {
    id: 'panel.feedback',
    keys: [{ key: 'f' }],
    scope: 'app',
    group: 'panels',
    label: 'action.sendFeedback',
  },
  // `?` again closes the sheet — its own, as an open dialog.
  {
    id: 'sheet.close',
    keys: [{ key: '?' }],
    scope: 'dialog',
    group: 'panels',
    label: 'action.openSheet',
    ...LAYOUT_KEY,
    dialog: true,
    hidden: true,
  },

  // A screen's own: the calendars' previous and next period, the post
  // screen's previous and next post.
  {
    id: 'step.previous',
    keys: [{ key: 'ArrowLeft' }],
    scope: 'screen',
    group: 'step',
    label: 'action.step',
  },
  {
    id: 'step.next',
    keys: [{ key: 'ArrowRight' }],
    scope: 'screen',
    group: 'step',
    label: 'action.step',
    hidden: true,
  },

  // The filter's "+ Add", on Ideas, Assets and the posts lists. `/` is
  // Shift + 7 on German layouts.
  {
    id: 'filter.add',
    keys: [{ key: '/' }],
    scope: 'screen',
    group: 'filter',
    label: 'action.filterDetail',
    shiftFree: true,
  },

  // An original and its adaptations on the calendars (CON-637), on the post
  // under the list's cursor: Space peeks at every post of its message, `n`
  // and `p` move to the next and previous of them drawn on screen.
  {
    id: 'adaptations.peek',
    keys: [{ key: ' ' }],
    scope: 'list',
    group: 'adaptations',
    label: 'action.peek',
  },
  {
    id: 'adaptations.next',
    keys: [{ key: 'n' }],
    scope: 'list',
    group: 'adaptations',
    label: 'action.adaptationStep',
  },
  {
    id: 'adaptations.previous',
    keys: [{ key: 'p' }],
    scope: 'list',
    group: 'adaptations',
    label: 'action.adaptationStep',
    hidden: true,
  },
  // "Adapt to other platforms" for the message of the post under the cursor,
  // and in the peek (CON-639).
  {
    id: 'adaptations.adapt',
    keys: [{ key: 'a' }],
    scope: 'list',
    group: 'adaptations',
    label: 'action.adapt',
  },
  {
    id: 'peek.adapt',
    keys: [{ key: 'a' }],
    scope: 'dialog',
    group: 'adaptations',
    label: 'action.adapt',
    dialog: true,
    hidden: true,
  },
  // The same on the post screen (CON-639), through the strip's posts. Hidden:
  // the calendar's row above already says what n and p do.
  {
    id: 'adaptations.screenNext',
    keys: [{ key: 'n' }],
    scope: 'screen',
    group: 'adaptations',
    label: 'action.adaptationStep',
    hidden: true,
  },
  {
    id: 'adaptations.screenPrevious',
    keys: [{ key: 'p' }],
    scope: 'screen',
    group: 'adaptations',
    label: 'action.adaptationStep',
    hidden: true,
  },
  // The calendar's move question (CON-638) while it is open: Esc means
  // "only this post", ahead of the list's Esc, which clears the ticks. Not a
  // dialog, but scoped as one so it comes first wherever focus is.
  {
    id: 'move.dismiss',
    keys: [{ key: 'Escape' }],
    scope: 'dialog',
    group: 'adaptations',
    label: 'action.clear',
    dialog: true,
    hidden: true,
  },
  // …and Enter means "move them too" (CON-672), ahead of the list's Enter,
  // which opens the card under the cursor.
  {
    id: 'move.confirm',
    keys: [{ key: 'Enter' }],
    scope: 'dialog',
    group: 'adaptations',
    label: 'action.open',
    dialog: true,
    hidden: true,
  },
  // The peek's own while it is open (CON-671): ↑ ↓ move its cursor, one
  // row in the sheet; Esc shuts it, ahead of the list's Esc, which only
  // clears once the peek is shut. The sheet lists all three.
  {
    id: 'peek.previous',
    keys: [{ key: 'ArrowUp' }],
    scope: 'dialog',
    group: 'adaptations',
    label: 'action.peekMove',
    dialog: true,
    repeat: true,
    inSheet: true,
  },
  {
    id: 'peek.next',
    keys: [{ key: 'ArrowDown' }],
    scope: 'dialog',
    group: 'adaptations',
    label: 'action.peekMove',
    dialog: true,
    repeat: true,
    hidden: true,
    inSheet: true,
  },
  {
    id: 'peek.close',
    keys: [{ key: 'Escape' }],
    scope: 'dialog',
    group: 'adaptations',
    label: 'action.peekClose',
    dialog: true,
    inSheet: true,
  },
]

export type ShortcutId = string

const BY_ID = new Map(SHORTCUTS.map((s) => [s.id, s]))

/** The table's entry for an id. */
export function shortcut(id: ShortcutId): Shortcut | undefined {
  return BY_ID.get(id)
}

/**
 * The keys a sheet row shows for a shortcut: its own, then those of the hidden
 * entries that share its label (`→` beside `←`, End beside Home).
 */
export function rowKeys(entry: Shortcut): Combo[] {
  const partners = SHORTCUTS.filter(
    (s) =>
      s.hidden &&
      s.label === entry.label &&
      s.group === entry.group &&
      s.scope === entry.scope,
  )
  return [entry, ...partners].flatMap((s) => s.keys)
}

/** Where `g` then `key` goes, or null where it goes nowhere. */
export function goTarget(key: string, campaignId: string | null): Place | null {
  const entry = GO_SHORTCUTS.find((s) => s.keys[0].key === key)
  if (!entry) return null
  if (campaignId && entry.campaign !== 'workspace')
    return { to: entry.campaign.to, params: { campaignId } }
  return entry.workspace
}

/**
 * The campaign a path is inside, or null. Every campaign route, the post
 * editor's included (`/campaigns/:id_/posts/:postId`), starts with the id;
 * the Campaigns list itself has none.
 */
export function campaignIdOf(pathname: string): string | null {
  const match = /^\/campaigns\/([^/]+)/.exec(pathname)
  return match ? decodeURIComponent(match[1]) : null
}

/** How long `g` waits for its letter. */
export const GO_TIMEOUT_MS = 1000
