import type { TFunction } from 'i18next'
import { counted, formatDateRange } from '@/lib/intl'
import { POST_STATUSES } from '@/lib/postFilter'
import { statusCounts, type Fold } from '@/lib/postFold'
import type { Post } from '@/types/posts'

/** What a folded row's cells say (CON-640) — see `foldCells`. */

/**
 * "2 draft · 3 auto-publish": the members' statuses, in the order a post
 * moves through them. Read aloud, they run on with commas (`separator`).
 */
export function foldStatusLine(
  t: TFunction,
  fold: Fold,
  locale: string,
  separator = ' · ',
): string {
  return statusCounts(fold.members, POST_STATUSES)
    .map(({ status, count }) =>
      t(`postsTable.fold.status.${status}`, counted(count, locale)),
    )
    .join(separator)
}

/** The earliest and latest of the members' dates, or `null` with none. */
export function foldDates(
  fold: Fold,
  dateOf: (post: Post) => string | null,
): { first: string; last: string } | null {
  const dates = fold.members
    .map(dateOf)
    .filter((d): d is string => !!d)
    .sort((a, b) => Date.parse(a) - Date.parse(b))
  return dates.length
    ? { first: dates[0], last: dates[dates.length - 1] }
    : null
}

/** "15–17 Dec 2026", one date when they share a day. */
export function formatFoldDates(
  dates: { first: string; last: string },
  locale: string,
): string {
  return formatDateRange(
    new Date(dates.first),
    new Date(dates.last),
    { year: 'numeric', month: 'short', day: 'numeric' },
    locale,
  )
}
