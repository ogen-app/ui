import { create } from 'zustand'
import type { ShortcutId, ShortcutScope } from '@/lib/shortcuts'

/**
 * What a mounted screen, list or dialog does with its shortcuts. Returning
 * `false` says "nothing to do here": the key goes on to the next claimant, or
 * keeps its native behaviour.
 */
export type ShortcutHandler = () => unknown
export type ShortcutHandlers = Partial<
  Record<ShortcutId, ShortcutHandler | undefined>
>

/**
 * One `useShortcutHandlers` call while it is mounted. The handlers are a ref,
 * so a screen re-rendering with fresh closures changes nothing here; only
 * mounting and unmounting do.
 */
export type ShortcutRegistration = {
  scope: ShortcutScope
  ids: ShortcutId[]
  handlers: { current: ShortcutHandlers }
}

/**
 * The keyboard shortcuts' state (CON-394, CON-582): whether the cheat sheet is
 * open — three places open it, `?` anywhere and the rows in the account and
 * Help menus, and none is under another — and which handlers are mounted,
 * newest last.
 * The sheet reads the second for its "On this page" marks.
 */
export const useShortcutsStore = create<{
  open: boolean
  setOpen: (open: boolean) => void
  registrations: ShortcutRegistration[]
  register: (registration: ShortcutRegistration) => void
  unregister: (registration: ShortcutRegistration) => void
}>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  registrations: [],
  register: (registration) =>
    set((s) => ({ registrations: [...s.registrations, registration] })),
  unregister: (registration) =>
    set((s) => ({
      registrations: s.registrations.filter((r) => r !== registration),
    })),
}))
