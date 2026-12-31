import type { TFunction } from 'i18next'
import { counted, formatDate, formatDateParts, formatNumber } from '@/lib/intl'
import { getPostTypeLabel, type PlatformInfo } from '@/lib/platformDictionary'
import { typeLabelWithPosts } from '@/lib/threadSequence'
import type { PieceSummary, Post } from '@/types/posts'

/**
 * What a post is on its platform, as a card's platform row says it — "Text
 * post", "Thread · 4 posts". A post with no type of its own is deciding for
 * itself (`lib/postTypeAuto`), and a list row can't say which format that came
 * out as — resolving needs the attachments — so it names the state instead.
 */
export function postTypeLabel(
  t: TFunction,
  platform: PlatformInfo | undefined,
  post: Pick<Post, 'platform_post_type' | 'thread_segments'>,
): string {
  if (!platform) return t('posts.noPlatform')
  if (!post.platform_post_type) return t('posts.postType.auto')
  return typeLabelWithPosts(
    t,
    getPostTypeLabel(platform, post.platform_post_type),
    post,
  )
}

/**
 * A message's readiness in words (CON-637): "3 of 5 ready", or "All 5
 * published" once every post has gone out. Never "scheduled" — a post ready
 * to go out by hand counts too, and the count is the server's.
 */
export function readinessLong(
  t: TFunction,
  piece: Pick<PieceSummary, 'ready' | 'size' | 'members'>,
): string {
  const published =
    piece.members.length > 0 &&
    piece.members.every((m) => m.status === 'published')
  return published
    ? t('calendar.adaptations.allPublished', counted(piece.size))
    : t('calendar.adaptations.readyLong', {
        ...counted(piece.size),
        ready: formatNumber(piece.ready),
      })
}

/** A post's day as the back row and the hover card say it: "Tue 15 Dec". */
export function formatPieceDay(at: string, locale?: string): string | null {
  return formatDate(at, PIECE_DAY, locale)
}

const PIECE_DAY = {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
} as const satisfies Intl.DateTimeFormatOptions

/**
 * The day a post was moved to, said after the day it came from (CON-672):
 * "Mon 14" after "Fri 11 Dec" — the month left out when it is the same, as
 * the move dialog's sentence says it, and the whole day otherwise. The month
 * is taken out of the language's own format, with the separator beside it,
 * so the weekday and the day keep their order.
 */
export function formatPieceDayAfter(
  at: Date,
  from: Date,
  locale?: string,
): string {
  const parts = formatDateParts(at, PIECE_DAY, locale)
  const sameMonth =
    at.getFullYear() === from.getFullYear() && at.getMonth() === from.getMonth()
  const month = parts.findIndex((p) => p.type === 'month')
  if (!sameMonth || month < 0) return parts.map((p) => p.value).join('')
  // The separator after the month, or before it when the month comes last.
  const separator = parts[month + 1]?.type === 'literal' ? month + 1 : month - 1
  return parts
    .filter((_, i) => i !== month && i !== separator)
    .map((p) => p.value)
    .join('')
    .trim()
}

/** The same with its time: "Tue 15 Dec, 09:00". */
export function formatPieceWhen(at: string, locale?: string): string | null {
  return formatDate(
    at,
    {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    },
    locale,
  )
}

/** A card's time slot, pinned to 24 hours like the card's own. */
export function formatPieceTime(at: string, locale?: string): string | null {
  return formatDate(
    at,
    { hour: '2-digit', minute: '2-digit', hour12: false },
    locale,
  )
}
