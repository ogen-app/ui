import { useSyncExternalStore } from 'react'
import type { AssetListItem } from '@/types/assetList'
import { isLensWaiting } from './assetAnalysis'
import { retrievability } from './campaignSources'

/**
 * Re-reading a campaign's assets after its language changed (CON-613, board
 * 3 C). Saving a new language makes the server re-run every campaign lens at
 * once; the Assets page and the Overview say so until they have all landed.
 *
 * Which campaigns are being re-read is remembered for this session only, set
 * by the Strategy save that changed the language. A reload during a re-run
 * loses it: the strip is gone, and the per-asset "Analysing" states on the
 * Assets page are what still show the work going on. No event of its own is
 * needed — `asset.analysis.updated` already refreshes the asset lists.
 */

const rereads = new Map<string, string>()
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

/** Records that the campaign's assets are being re-read in `language`. */
export function markReread(campaignId: string, language: string) {
  rereads.set(campaignId, language)
  emit()
}

/** Stops showing the re-read, once every lens has landed. */
export function clearReread(campaignId: string) {
  if (rereads.delete(campaignId)) emit()
}

/** The language the campaign's assets are being re-read in, or null. */
export function useReread(campaignId: string): string | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => rereads.get(campaignId) ?? null,
  )
}

/**
 * How far the re-read has got over the campaign's asset rows: the rows with a
 * campaign lens, and those still on their way — an asset still being read, or
 * a lens pending or running.
 */
export function rereadProgress(
  rows: Pick<AssetListItem, 'status' | 'analysis_status'>[],
): { inFlight: number; total: number } {
  let inFlight = 0
  let total = 0
  for (const row of rows) {
    if (row.analysis_status == null) continue
    total++
    if (
      retrievability(row.status) === 'waiting' ||
      isLensWaiting({ status: row.analysis_status })
    ) {
      inFlight++
    }
  }
  return { inFlight, total }
}
