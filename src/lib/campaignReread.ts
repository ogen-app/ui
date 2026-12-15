import { useSyncExternalStore } from 'react'
import type { AssetsState } from '@/services/api/content'

/**
 * Re-reading a campaign's assets after its language changed (CON-613, board
 * 3 C). Saving a new language makes the server re-run every campaign lens at
 * once; the Assets page and the Overview say so until they have all landed.
 *
 * Which campaigns are being re-read is remembered for this session only, set
 * by the Strategy save that changed the language. A reload during a re-run
 * loses it: the strip is gone, and the per-asset "Analysing" states on the
 * Assets page are what still show the work going on. The counts come from the
 * server's assets state for the campaign, never from loading the asset list.
 */

/** A re-read under way: its language, and when the change was saved. */
export interface Reread {
  language: string
  /** `Date.now()` at the save; only counts read from then on can end it. */
  since: number
}

const rereads = new Map<string, Reread>()
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

/** Records that the campaign's assets are being re-read in `language`. */
export function markReread(
  campaignId: string,
  language: string,
  now = Date.now(),
) {
  rereads.set(campaignId, { language, since: now })
  emit()
}

/** Stops showing the re-read, once every lens has landed. */
export function clearReread(campaignId: string) {
  if (rereads.delete(campaignId)) emit()
}

/** The campaign's re-read under way, or null. */
export function useReread(campaignId: string): Reread | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => rereads.get(campaignId) ?? null,
  )
}

/**
 * How far the re-read has got, from the server's counts of the campaign's
 * lenses (`GET /api/content-bank/assets-state?campaign_id=…`): every lens the
 * campaign has, and those still pending or running.
 */
export function rereadProgress(
  state: Pick<
    AssetsState,
    'analysed' | 'waiting' | 'analysing' | 'analysisFailed' | 'skipped'
  >,
): { inFlight: number; total: number } {
  const inFlight = state.waiting + state.analysing
  return {
    inFlight,
    total: inFlight + state.analysed + state.analysisFailed + state.skipped,
  }
}

/**
 * Whether the counts prove the re-read finished: read after the change was
 * saved, and nothing still pending or running. Counts cached from before the
 * change prove nothing — they describe the lenses in the old language.
 */
export function rereadFinished(
  reread: Reread,
  counts: { updatedAt: number; inFlight: number },
): boolean {
  return counts.updatedAt >= reread.since && counts.inFlight === 0
}
