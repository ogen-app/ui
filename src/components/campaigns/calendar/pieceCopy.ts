import type { TFunction } from 'i18next'
import { counted, formatDate, formatNumber } from '@/lib/intl'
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
  return formatDate(
    at,
    { weekday: 'short', day: 'numeric', month: 'short' },
    locale,
  )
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
