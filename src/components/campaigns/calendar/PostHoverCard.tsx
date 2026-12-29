import { useState, type FocusEvent, type ReactElement } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { ArrowElbowDownRightIcon } from '@phosphor-icons/react'
import { formatTitle } from '@/lib'
import { counted } from '@/lib/intl'
import {
  coverDrawable,
  markCoverFailed,
  useFailedCovers,
} from '@/lib/failedCovers'
import { postStatusLabel } from '@/lib/postStatusLabel'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { useCalendarPeekStore } from '@/stores/calendarPeekStore'
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card'
import { KeyCap } from '@/components/layout/KeyCap'
import { useKeyCap } from '@/components/layout/useKeyCap'
import type { Post } from '@/types/posts'
import { OriginalTag, PlatformMark, PostStatusIcon } from './marks'
import { PlatformStack } from './PlatformStack'
import { ReadinessRing } from './ReadinessRing'
import { formatPieceWhen, postTypeLabel, readinessLong } from './pieceCopy'

/**
 * The card that names a post's original and its message's state, over any
 * member of a message on the calendar (CON-637): a card, a folded or slim
 * line, an unscheduled row. A post in no message gets none — `children` is
 * returned as it is.
 *
 * Supplementary: everything in it is in the peek, which the keyboard opens
 * (Space, or the footer). So it opens for the pointer only — not as the list
 * cursor walks onto a row, which would put a card over the week at every
 * `j` — never takes focus, and never opens during a drag.
 */
export function PostHoverCard({
  post,
  keys = true,
  children,
}: {
  post: Post
  /**
   * Whether to hint Space and Enter. Off where the list keys don't reach —
   * the Not scheduled drawer — so the card never offers a key that does
   * nothing.
   */
  keys?: boolean
  /** The member's own link — the trigger, given the card's handlers. */
  children: ReactElement
}) {
  const dragging = useCalendarPeekStore((s) => s.dragging)
  const [open, setOpen] = useState(false)
  if (!post.piece) return children
  return (
    <HoverCard open={open && !dragging} onOpenChange={setOpen}>
      <HoverCardTrigger
        asChild
        // Radix opens on focus too; `preventDefault` is how it is told not to.
        onFocus={(e: FocusEvent) => e.preventDefault()}
      >
        {children}
      </HoverCardTrigger>
      <HoverCardContent className="w-72 overflow-hidden p-0">
        <HoverCardBody post={post} keys={keys} />
      </HoverCardContent>
    </HoverCard>
  )
}

function HoverCardBody({ post, keys }: { post: Post; keys: boolean }) {
  const { t, i18n } = useTranslation()
  const cap = useKeyCap()
  const catalog = usePlatformCatalog()
  const failedCovers = useFailedCovers()
  const piece = post.piece!
  const platform = catalog.resolve(post.platform_id)
  const original = piece.members.find(
    (m) => m.post_id === piece.original_post_id,
  )
  const originalWhen = original?.scheduled_at
    ? formatPieceWhen(original.scheduled_at, i18n.language)
    : t('calendar.adaptations.notScheduled')
  return (
    <div className="flex flex-col">
      {coverDrawable(post.cover_url, failedCovers) && (
        <img
          src={post.cover_url}
          alt=""
          // With the calendar's pictures off this may be the only place the
          // cover loads; a failure drops it here as it does on a card.
          onError={() => markCoverFailed(post.cover_url!)}
          className="h-[84px] w-full object-cover"
        />
      )}
      <div className="flex flex-col gap-1.5 p-3">
        <div className="flex items-center gap-1 text-xs text-tertiary-foreground">
          <PlatformMark platformId={post.platform_id} className="size-3.5" />
          <span className="truncate">
            {platform?.name ?? t('posts.noPlatform')} ·{' '}
            {postTypeLabel(t, platform, post)}
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-1">
            <PostStatusIcon status={post.status} />
            {postStatusLabel(t, post.status)}
          </span>
        </div>
        <p className="text-sm font-medium text-foreground">
          {formatTitle(post.title, t('posts.editor.untitled'))}
        </p>
        {piece.is_original ? (
          <OriginalTag className="self-start" />
        ) : (
          <p className="flex min-w-0 items-center gap-1 text-xs text-tertiary-foreground">
            <ArrowElbowDownRightIcon aria-hidden className="size-3 shrink-0" />
            <span className="truncate">
              <Trans
                i18nKey="calendar.adaptations.from"
                values={{
                  platform:
                    catalog.resolve(original?.platform_id ?? '')?.name ??
                    t('posts.noPlatform'),
                  when: originalWhen,
                }}
                components={{
                  mark: (
                    <PlatformMark
                      platformId={original?.platform_id ?? ''}
                      className="mx-1 inline-block align-[-2px]"
                    />
                  ),
                }}
              />
            </span>
          </p>
        )}
        <div className="mt-1 flex items-center gap-1.5 border-t border-border pt-2.5 text-xs text-foreground">
          <ReadinessRing ready={piece.ready} size={piece.size} />
          <span>{readinessLong(t, piece)}</span>
          <PlatformStack
            members={piece.members}
            surface="bg-popover"
            className="ml-auto"
          />
        </div>
        {keys && (
          <div className="flex items-center gap-1.5 text-xs text-tertiary-foreground">
            <KeyCap size="sm">{cap(' ')}</KeyCap>
            <span>
              {t('calendar.adaptations.peekAll', counted(piece.size))}
            </span>
            <span className="ml-auto flex items-center gap-1.5">
              <KeyCap size="sm">{cap('Enter')}</KeyCap>
              <span>{t('calendar.adaptations.open')}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
