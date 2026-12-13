import { useEffect, useLayoutEffect, useRef } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { keyOf, shouldFire } from '@/lib/hotkeys'
import {
  campaignIdOf,
  goTarget,
  GO_TIMEOUT_MS,
  shortcut,
  type ShortcutScope,
} from '@/lib/shortcuts'
import { useSettingsStore } from '@/stores/settingsStore'
import { useFeedbackStore } from '@/stores/feedbackStore'
import {
  useShortcutsStore,
  type ShortcutHandlers,
  type ShortcutRegistration,
} from '@/stores/shortcutsStore'

/** The assistant's composer, marked by `AssistantComposer`. */
const COMPOSER = '[data-assistant-composer]'

/** Who wins a key two claim: the open dialog, then the list, then the screen. */
const PRIORITY: Record<ShortcutScope, number> = {
  dialog: 0,
  list: 1,
  screen: 2,
  app: 3,
}

/**
 * Puts the cursor in the assistant's composer once the rail has drawn it —
 * two frames, because opening the rail is a state change and the composer
 * mounts on the render after.
 */
function focusComposer() {
  requestAnimationFrame(() =>
    requestAnimationFrame(() =>
      document.querySelector<HTMLTextAreaElement>(COMPOSER)?.focus(),
    ),
  )
}

/**
 * Says what this screen, list or dialog does with its shortcuts, for as long
 * as it is mounted. The shortcuts themselves — keys, scope, label — are
 * `lib/shortcuts`; this is only the doing.
 *
 * An **absent or undefined** handler, or one that returns `false`, is not the
 * same as a no-op: the key stays unclaimed and goes on to the next claimant or
 * its native behaviour, which is how a screen says "there is nothing in that
 * direction" without swallowing the keypress.
 *
 * ```ts
 * useShortcutHandlers('screen', {
 *   'step.previous': previous ? () => go(previous) : undefined,
 *   'step.next': next ? () => go(next) : undefined,
 * })
 * ```
 */
export function useShortcutHandlers(
  scope: ShortcutScope,
  handlers: ShortcutHandlers,
  enabled = true,
): void {
  /**
   * The handlers as of the last render. Held in a ref so the registration is
   * made once: callers build their handlers inline, so a fresh object arrives
   * every render and a dependency on it would re-register between keystrokes.
   */
  const latest = useRef(handlers)
  useLayoutEffect(() => {
    latest.current = handlers
  })
  const ids = Object.keys(handlers).sort().join(' ')

  useEffect(() => {
    if (!enabled) return
    const registration: ShortcutRegistration = {
      scope,
      ids: ids.split(' '),
      handlers: latest,
    }
    installListener()
    const { register, unregister } = useShortcutsStore.getState()
    register(registration)
    return () => unregister(registration)
  }, [scope, ids, enabled])
}

/**
 * Hands a keypress to the first mounted handler whose shortcut it is: the
 * scopes in priority order, and within one the newest registration first. A
 * handler that answers `false` passes it on. True when one took it.
 */
export function dispatchShortcut(
  event: KeyboardEvent,
  registrations: readonly ShortcutRegistration[],
  singleKeys: boolean,
): boolean {
  const key = keyOf(event)
  const ordered = registrations
    .map((registration, index) => ({ registration, index }))
    .sort(
      (a, b) =>
        PRIORITY[a.registration.scope] - PRIORITY[b.registration.scope] ||
        b.index - a.index,
    )
  for (const { registration } of ordered) {
    for (const id of registration.ids) {
      const handler = registration.handlers.current[id]
      const entry = shortcut(id)
      if (!handler || !entry) continue
      const combo = entry.keys.find((k) => k.key === key)
      if (!combo || !shouldFire(event, combo, entry, singleKeys)) continue
      if (handler() === false) continue
      event.preventDefault()
      return true
    }
  }
  return false
}

/** A key the next keypress is promised to — the letter after `g`. */
let awaiting: { take: (event: KeyboardEvent) => void; timer: number } | null =
  null

/**
 * Hands the next keypress, whatever it is, to `take` instead of the table —
 * for as long as `ms`. The second key of "g then a letter".
 */
function awaitNextKey(take: (event: KeyboardEvent) => void, ms: number) {
  if (awaiting) window.clearTimeout(awaiting.timer)
  awaiting = {
    take,
    timer: window.setTimeout(() => {
      awaiting = null
    }, ms),
  }
}

/** The one `keydown` listener every shortcut goes through. */
function onKeyDown(event: KeyboardEvent) {
  if (awaiting) {
    const { take, timer } = awaiting
    window.clearTimeout(timer)
    awaiting = null
    take(event)
    return
  }
  dispatchShortcut(
    event,
    useShortcutsStore.getState().registrations,
    useSettingsStore.getState().singleKeyShortcuts,
  )
}

/**
 * Puts the listener on `window` the first time anything registers, and leaves
 * it there: with nothing registered it does nothing. Installed by the first
 * handler rather than by the app's shell, so a screen's keys work wherever the
 * screen is rendered — in its tests too — and there is still only ever one.
 */
let installed = false
function installListener() {
  if (installed || typeof window === 'undefined') return
  installed = true
  window.addEventListener('keydown', onKeyDown)
}

/**
 * The app's keyboard shortcuts (CON-394, CON-582), for as long as a session is
 * open:
 *
 * - `[` toggles the left menu; `]` toggles the right rail, which is the
 *   assistant; `o` opens the assistant with the cursor in its composer; `?`
 *   opens the cheat sheet; `f` opens Send feedback.
 * - `g` then a letter goes to a place — inside a campaign, to its own
 *   (`lib/shortcuts`). The letter has a second; anything else, or the pause,
 *   cancels, and only a letter with somewhere to go is taken.
 *
 * Screens, lists and dialogs add theirs with `useShortcutHandlers`; when to
 * stay quiet is `shouldFire`'s.
 */
export function useShortcuts() {
  const navigate = useNavigate()

  useShortcutHandlers('app', {
    'go.start': () =>
      awaitNextKey((event) => {
        const singleKeys = useSettingsStore.getState().singleKeyShortcuts
        if (!shouldFire(event, { key: keyOf(event) }, {}, singleKeys)) return
        const target = goTarget(
          keyOf(event),
          campaignIdOf(window.location.pathname),
        )
        if (!target) return
        event.preventDefault()
        void navigate(target as Parameters<typeof navigate>[0])
      }, GO_TIMEOUT_MS),
    'panel.menu': () => useSettingsStore.getState().toggleSidebar(),
    'panel.right': () =>
      useSettingsStore.getState().toggleRightPanel('assistant'),
    'panel.assistant': () => {
      useSettingsStore.getState().openRightPanel('assistant')
      focusComposer()
    },
    'panel.sheet': () => useShortcutsStore.getState().setOpen(true),
    'panel.feedback': () => useFeedbackStore.getState().openSheet(),
  })
}
