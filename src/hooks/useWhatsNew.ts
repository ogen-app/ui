import { useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getSetting, putSetting, userScopedKey } from '@/services/api/settings'
import { useAuthStore } from '@/stores/authStore'
import { useLatestRelease } from '@/hooks/useHelp'

/**
 * What's new (CON-652): the newest release, and whether this reader has
 * opened it yet.
 *
 * "Seen" is the number of the newest release the reader has opened, stored
 * as a personal preference in `/api/settings` (`whatsNew.<userId>`) rather
 * than in `localStorage`, so opening it on the laptop clears the dot on the
 * phone too. A user id is a membership of one workspace, so someone in two
 * workspaces clears it once in each — a second dot, never a missed one.
 */

const NAMESPACE = 'whatsNew'

export const releaseSeenKey = (userId: string) =>
  ['settings', NAMESPACE, userId] as const

/** The stored number, or null for one never written or not a release number. */
export function parseReleaseSeen(raw: string | null): number | null {
  const number = Number(raw)
  return raw && Number.isInteger(number) && number > 0 ? number : null
}

const readReleaseSeen = (userId: string) => async () =>
  parseReleaseSeen(await getSetting(userScopedKey(NAMESPACE, userId)))

function useReleaseSeen({ enabled }: { enabled: boolean }) {
  const userId = useAuthStore((s) => s.user?.id ?? '')
  return useQuery({
    queryKey: releaseSeenKey(userId),
    queryFn: readReleaseSeen(userId),
    enabled: enabled && !!userId,
    // Only this hook writes it, so the cache is authoritative once read.
    staleTime: Infinity,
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
 * forward: opening Ogen 7 from a link after reading Ogen 8 must not bring
 * Ogen 8's dot back.
 */
export function useMarkReleaseSeen() {
  const qc = useQueryClient()
  const userId = useAuthStore((s) => s.user?.id ?? '')

  return useCallback(
    async (number: number) => {
      if (!userId) return
      const queryKey = releaseSeenKey(userId)
      // The stored number first — joining a read already in flight — so a
      // release opened before it answered cannot write over a newer one.
      // Unreadable is "nothing seen": the write below is then the answer.
      const stored = await qc
        .ensureQueryData({ queryKey, queryFn: readReleaseSeen(userId) })
        .catch(() => null)
      if ((stored ?? 0) >= number) return
      qc.setQueryData(queryKey, number)
      // Nothing to tell the reader if it fails: the dot is cleared for this
      // visit, and the worst case is that it comes back on the next one.
      void putSetting(userScopedKey(NAMESPACE, userId), String(number)).catch(
        () => {},
      )
    },
    [qc, userId],
  )
}
