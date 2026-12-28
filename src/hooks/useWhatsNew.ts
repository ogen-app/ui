import { useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getActiveWorkspaceId } from '@/lib/activeWorkspace'
import { getSetting, putSetting, userScopedKey } from '@/services/api/settings'
import { useAuthStore } from '@/stores/authStore'
import { useLatestRelease } from '@/hooks/useHelp'

/**
 * What's new (CON-652): the newest release, and whether this reader has
 * opened it yet.
 *
 * "Seen" is the number of the newest release the reader has opened, stored
 * as a personal preference in `/api/settings` rather than in `localStorage`,
 * so opening it on the laptop clears the dot on the phone too. The settings
 * table is the workspace's, so someone in two workspaces clears it once in
 * each — a second dot, never a missed one.
 *
 * The key names the reader by **email** (`whatsNew.<email>`), not by
 * `user.id`: that id is the *default* workspace's membership, so it names a
 * different person to this workspace's settings whenever the default changes,
 * and the dot would come back. Identity across workspaces goes by email
 * (`docs/conventions/workspaces-and-api.md`), and members see each other's
 * anyway.
 */

const NAMESPACE = 'whatsNew'

/** Long enough to cost nothing, short enough that a release opened on another device clears here on the next look. */
const SEEN_STALE_TIME = 5 * 60 * 1000

const useReader = () => useAuthStore((s) => s.user?.email.toLowerCase() ?? '')

export const releaseSeenKey = (reader: string) =>
  ['settings', NAMESPACE, reader] as const

/** The stored number, or null for one never written or not a release number. */
export function parseReleaseSeen(raw: string | null): number | null {
  const number = Number(raw)
  return raw && Number.isInteger(number) && number > 0 ? number : null
}

const readReleaseSeen = (reader: string) => async () =>
  parseReleaseSeen(await getSetting(userScopedKey(NAMESPACE, reader)))

function useReleaseSeen({ enabled }: { enabled: boolean }) {
  const reader = useReader()
  return useQuery({
    queryKey: releaseSeenKey(reader),
    queryFn: readReleaseSeen(reader),
    enabled: enabled && !!reader,
    // Another device writes it too, and settings are not on the event
    // stream, so coming back to the tab is when to ask again.
    staleTime: SEEN_STALE_TIME,
    refetchOnWindowFocus: true,
    // A missing key already resolves null; a retry could only be masking a
    // real failure, and the answer to that is no dot rather than a late one.
    retry: false,
  })
}

/**
 * The newest release and its unread dot.
 *
 * Unread is "newer than the newest one opened" — a reader who has opened
 * nothing yet sees the dot too, which is the point the day a release ships.
 * Only once both reads have answered: a failed settings read shows no dot,
 * because nagging someone over a network fault is worse than a missed hint.
 */
export function useWhatsNew({ enabled }: { enabled: boolean }) {
  const { data: latest } = useLatestRelease({ enabled })
  const seen = useReleaseSeen({ enabled })
  const unread = !!latest && seen.isSuccess && (seen.data ?? 0) < latest.number
  return { latest: latest ?? null, unread }
}

/**
 * Records that the reader has opened release `number`. Only ever moves
 * forward: opening Ogen 7 from a link after reading Ogen 8 — here or on
 * another device — must not bring Ogen 8's dot back.
 */
export function useMarkReleaseSeen() {
  const qc = useQueryClient()
  const reader = useReader()

  return useCallback(
    async (number: number) => {
      if (!reader) return
      const queryKey = releaseSeenKey(reader)
      const workspace = getActiveWorkspaceId()
      // What is saved now, not what this tab read earlier: another device may
      // have moved it on since. A read already in flight is joined.
      let saved: number | null
      try {
        saved = await qc.fetchQuery({
          queryKey,
          queryFn: readReleaseSeen(reader),
          staleTime: 0,
        })
      } catch {
        // Writing blind could move it back; the next open tries again.
        return
      }
      // A switch while the read was out: the write would land in the
      // workspace switched to, which this reader never opened it in.
      if (getActiveWorkspaceId() !== workspace) return
      // Another open in this tab may have moved it on while we waited.
      const current = Math.max(
        saved ?? 0,
        qc.getQueryData<number | null>(queryKey) ?? 0,
      )
      if (current >= number) return
      qc.setQueryData(queryKey, number)
      // Nothing to tell the reader if it fails: the dot is cleared for this
      // visit, and the worst case is that it comes back on the next one.
      void putSetting(userScopedKey(NAMESPACE, reader), String(number)).catch(
        () => {},
      )
    },
    [qc, reader],
  )
}
