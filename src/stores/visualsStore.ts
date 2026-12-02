import { create } from 'zustand'
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from 'zustand/middleware'
import type { NetworkId } from '@/components/visuals/formats'
import { NETWORKS } from '@/components/visuals/formats'
import type { BrandKit, Copy, Focus } from '@/components/visuals/model'

/**
 * The visual studio's working state (CON-132 POC, behind `image-templates`).
 *
 * **The brand kit is a stub.** It is the Brand module's Look — logo, colours
 * by role, display and body faces — but `/api/brand` does not carry `look`
 * yet, so it lives in this browser until it does (the JSON-seed convention,
 * not a mock). It is shaped as the proposal for that field: four fixed colour
 * roles rather than `BrandLook`'s free palette, because a template has to ask
 * for a colour by what it does.
 *
 * The photo is not kept: it is a dropped file, and holding megabytes in
 * localStorage is the wrong home for it.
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
  templateId: string
  /** Null until the user types: the sample copy shows until then. */
  copy: Copy | null
  focus: Focus
  networks: NetworkId[]
  /** Hidden layer ids, per template. */
  hidden: Record<string, string[]>
  showSafe: boolean
  setKit: (update: (kit: BrandKit) => BrandKit) => void
  resetKit: () => void
  setTemplate: (id: string) => void
  setCopy: (copy: Copy) => void
  setFocus: (focus: Focus) => void
  toggleNetwork: (network: NetworkId) => void
  toggleLayer: (templateId: string, layerId: string) => void
  setShowSafe: (show: boolean) => void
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
      // Over quota (a large logo) or storage off: kept in memory only.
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
      templateId: 'overlay',
      copy: null,
      focus: { x: 0.5, y: 0.5 },
      networks: [...NETWORKS],
      hidden: {},
      showSafe: true,
      setKit: (update) => set((s) => ({ kit: update(s.kit) })),
      resetKit: () => set({ kit: SEED_KIT }),
      setTemplate: (templateId) => set({ templateId }),
      setCopy: (copy) => set({ copy }),
      setFocus: (focus) => set({ focus }),
      toggleNetwork: (network) =>
        set((s) => ({
          networks: s.networks.includes(network)
            ? s.networks.filter((n) => n !== network)
            : NETWORKS.filter((n) => n === network || s.networks.includes(n)),
        })),
      toggleLayer: (templateId, layerId) =>
        set((s) => {
          const current = s.hidden[templateId] ?? []
          return {
            hidden: {
              ...s.hidden,
              [templateId]: current.includes(layerId)
                ? current.filter((id) => id !== layerId)
                : [...current, layerId],
            },
          }
        }),
      setShowSafe: (showSafe) => set({ showSafe }),
    }),
    {
      name: 'ogen.visuals',
      storage: createJSONStorage(() => safeLocalStorage),
      // The focus belongs to the photo, which is not kept.
      partialize: ({ focus: _focus, ...rest }) => rest,
    },
  ),
)
