import { create } from 'zustand'
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from 'zustand/middleware'
import type { NetworkId } from '@/components/visuals/formats'
import { NETWORKS } from '@/components/visuals/formats'
import type {
  BrandKit,
  Copy,
  Element,
  Focus,
  Template,
  Theme,
} from '@/components/visuals/model'
import { starters } from '@/components/visuals/templates'

/**
 * The visual studio's working state (CON-132 POC, behind `image-templates`).
 *
 * **Templates and the brand kit are stubs.** Both belong on the server — the
 * kit is the Brand module's Look, which `/api/brand` does not carry yet, and
 * templates have no endpoint at all — so they live in this browser until
 * they do (the JSON-seed convention, not a mock). A template is plain JSON on
 * purpose: what is stored here is the proposal for that contract.
 *
 * The photo is not kept: it is a dropped file, and holding megabytes in
 * localStorage is the wrong home for it. Neither is the selection.
 */

export const SEED_KIT: BrandKit = {
  name: 'Ogen',
  logo: null,
  colors: {
    primary: '#1E3A4C',
    accent: '#40A9A4',
    dark: '#0F1720',
    light: '#F6F3EC',
  },
  fonts: { display: 'Playfair Display', body: 'Inter' },
}

type VisualsState = {
  kit: BrandKit
  templates: Template[]
  templateId: string
  theme: Theme
  /** Null until the user types: the sample copy shows until then. */
  copy: Copy | null
  focus: Focus
  networks: NetworkId[]
  showSafe: boolean
  /** The element being edited, if any. */
  selected: string | null
  setKit: (update: (kit: BrandKit) => BrandKit) => void
  resetKit: () => void
  setTemplateId: (id: string) => void
  /** Replaces the current template; every edit goes through here. */
  editTemplate: (update: (template: Template) => Template) => void
  editElement: (id: string, update: (element: Element) => Element) => void
  addTemplate: (template: Template) => void
  removeTemplate: (id: string) => void
  restoreStarters: () => void
  setTheme: (theme: Theme) => void
  setCopy: (copy: Copy) => void
  setFocus: (focus: Focus) => void
  toggleNetwork: (network: NetworkId) => void
  setShowSafe: (show: boolean) => void
  select: (id: string | null) => void
}

const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    try {
      return localStorage.getItem(name)
    } catch {
      return null
    }
  },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value)
    } catch {
      // Over quota (a large picture) or storage off: kept in memory only.
    }
  },
  removeItem: (name) => {
    try {
      localStorage.removeItem(name)
    } catch {
      // Nothing to clear.
    }
  },
}

export const useVisualsStore = create<VisualsState>()(
  persist(
    (set) => ({
      kit: SEED_KIT,
      templates: starters(),
      templateId: 'overlay',
      theme: 'light',
      copy: null,
      focus: { x: 0.5, y: 0.5 },
      networks: [...NETWORKS],
      showSafe: true,
      selected: null,
      setKit: (update) => set((s) => ({ kit: update(s.kit) })),
      resetKit: () => set({ kit: SEED_KIT }),
      setTemplateId: (templateId) => set({ templateId, selected: null }),
      editTemplate: (update) =>
        set((s) => ({
          templates: s.templates.map((t) =>
            t.id === s.templateId ? update(t) : t,
          ),
        })),
      editElement: (id, update) =>
        set((s) => ({
          templates: s.templates.map((t) =>
            t.id === s.templateId
              ? {
                  ...t,
                  elements: t.elements.map((e) =>
                    e.id === id ? update(e) : e,
                  ),
                }
              : t,
          ),
        })),
      addTemplate: (template) =>
        set((s) => ({
          templates: [...s.templates, template],
          templateId: template.id,
          selected: null,
        })),
      removeTemplate: (id) =>
        set((s) => {
          const templates = s.templates.filter((t) => t.id !== id)
          const next = templates.length > 0 ? templates : starters()
          return {
            templates: next,
            templateId: s.templateId === id ? next[0]!.id : s.templateId,
            selected: null,
          }
        }),
      restoreStarters: () =>
        set((s) => {
          const fresh = starters()
          const ids = new Set(fresh.map((t) => t.id))
          return {
            templates: [...fresh, ...s.templates.filter((t) => !ids.has(t.id))],
            selected: null,
          }
        }),
      setTheme: (theme) => set({ theme }),
      setCopy: (copy) => set({ copy }),
      setFocus: (focus) => set({ focus }),
      toggleNetwork: (network) =>
        set((s) => ({
          networks: s.networks.includes(network)
            ? s.networks.filter((n) => n !== network)
            : NETWORKS.filter((n) => n === network || s.networks.includes(n)),
        })),
      setShowSafe: (showSafe) => set({ showSafe }),
      select: (selected) => set({ selected }),
    }),
    {
      name: 'ogen.visuals',
      // 2: templates became editable JSON; the Tier 1 shape is dropped.
      version: 2,
      migrate: () => ({}) as VisualsState,
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: ({ focus: _focus, selected: _selected, ...rest }) => rest,
    },
  ),
)

/** The template being edited — the first one if the id went missing. */
export function useCurrentTemplate(): Template {
  return useVisualsStore(
    (s) => s.templates.find((t) => t.id === s.templateId) ?? s.templates[0]!,
  )
}
