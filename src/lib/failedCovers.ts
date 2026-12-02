import { useSyncExternalStore } from 'react'

/**
 * The calendar covers that would not load, shared by the card that drops one
 * and the grid that budgets its height.
 *
 * A card that loses its cover draws no image band, so the column's rung ladder
 * must stop charging it the band too — otherwise a day is squeezed onto a
 * tighter rung for a picture nobody sees. Both read this one set so they
 * cannot disagree.
 *
 * Keyed by URL, and forgotten whenever a post list carrying the cover arrives
 * (`forgetFailedCovers`). A cover is a presigned GET signed against a
 * 10-minute window (CON-547), so a refetch inside the window brings the *same*
 * URL back: holding on to the failure until the URL changed would keep a
 * picture that failed on one dropped request off the card for the rest of the
 * window. Forgetting on arrival gives every cover one more try per refetch —
 * the interval, or the tab coming back — which is how often a re-signed URL
 * used to give it one.
 *
 * Module scope because it is a fact about URLs the browser tried, not about a
 * screen.
 */
let failed: ReadonlySet<string> = new Set()
const listeners = new Set<() => void>()

/** Records a cover that errored. A URL already recorded changes nothing. */
export function markCoverFailed(url: string) {
  if (failed.has(url)) return
  failed = new Set(failed).add(url)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * The failed set, re-rendering the caller when it grows. A new set each time,
 * so it can stand in a memo's dependency list.
 */
export function useFailedCovers(): ReadonlySet<string> {
  return useSyncExternalStore(
    subscribe,
    () => failed,
    () => failed,
  )
}

/**
 * Whether a cover will be drawn: present, non-empty and not known to fail.
 * Truthiness, as the card decides — a present-but-empty URL draws nothing.
 */
export function coverDrawable(
  url: string | undefined,
  failedCovers: ReadonlySet<string>,
): boolean {
  return url ? !failedCovers.has(url) : false
}

/**
 * Forgets the failures of these covers, so each gets one more try. Called with
 * the covers of each post list that arrives (`hooks/usePosts`) — only those, so
 * another campaign's list arriving does not retry a cover it does not carry.
 * With no argument, forgets every failure.
 */
export function forgetFailedCovers(urls?: Iterable<string | undefined>) {
  if (failed.size === 0) return
  let next: Set<string>
  if (urls === undefined) {
    next = new Set()
  } else {
    next = new Set(failed)
    for (const url of urls) if (url) next.delete(url)
    if (next.size === failed.size) return
  }
  failed = next
  for (const listener of listeners) listener()
}
