import { useTranslation } from 'react-i18next'
import { ArrowElbowDownRightIcon } from '@phosphor-icons/react'
import { useCalendarPeekStore } from '@/stores/calendarPeekStore'
import { counted, formatNumber } from '@/lib/intl'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import type { PieceSummary, Post } from '@/types/posts'
import { PlatformMark } from './marks'
import { PlatformStack } from './PlatformStack'
import { ReadinessRing } from './ReadinessRing'
import { formatPieceDay } from './pieceCopy'

/**
 * The foot of the card that carries a message (CON-637): one number worth
 * reading — how much of the message is ready, not how many posts it has — and
 * the platforms it goes out on. A button, because it opens the peek; its last
 * 8px are drawn into the card's bottom padding (`-mb-2`, see `cardRungs`).
 */
export function MessageFooter({ post }: { post: Post }) {
  const { t } = useTranslation()
  const open = useCalendarPeekStore((s) => s.open)
  const piece = post.piece!
  return (
    <button
      type="button"
      onClick={() => open(piece.id, post.id, false)}
      aria-label={t('calendar.adaptations.footerLabel', {
        ...counted(piece.size),
        ready: formatNumber(piece.ready),
      })}
      className="relative -mx-2 -mb-2 mt-0.5 flex h-[26px] cursor-pointer items-center gap-1.5 border-t border-border px-2 text-xs tabular-nums text-foreground outline-none transition-colors hover:bg-quaternary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-quaternary"
    >
      <ReadinessRing ready={piece.ready} size={piece.size} />
      <span>
        {t('calendar.adaptations.ready', {
          ...counted(piece.size),
          ready: formatNumber(piece.ready),
        })}
      </span>
      <PlatformStack members={piece.members} className="ml-auto" />
    </button>
  )
}

/**
 * A stand-in's line back to its original (CON-637): where the original is,
 * when the card drawing the message is not it — "↳ LinkedIn · Tue 15 Dec".
 */
export function BackRow({ piece }: { piece: PieceSummary }) {
  const { t, i18n } = useTranslation()
  const catalog = usePlatformCatalog()
  const original = piece.members.find(
    (m) => m.post_id === piece.original_post_id,
  )
  if (!original) return null
  const values = {
    platform:
      catalog.resolve(original.platform_id)?.name ?? t('posts.noPlatform'),
    when: original.scheduled_at
      ? formatPieceDay(original.scheduled_at, i18n.language)
      : t('calendar.adaptations.notScheduled'),
  }
  return (
    <div className="flex min-w-0 items-center gap-1 text-xs text-tertiary-foreground">
      <ArrowElbowDownRightIcon aria-hidden className="size-3 shrink-0" />
      <PlatformMark platformId={original.platform_id} />
      <span aria-hidden className="truncate">
        {t('calendar.adaptations.backRow', values)}
      </span>
      <span className="sr-only">
        {t('calendar.adaptations.backRowLabel', values)}
      </span>
    </div>
  )
}
