import { useEffect, useRef, useState, type ReactElement } from 'react'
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

/** Pointer or focus alike, how long a member is rested on before its card. */
const OPEN_DELAY = 400

/**
 * The card that names a post's original and its message's state, over any
 * member of a message on the calendar (CON-637): a card, a folded or slim
 * line, a Not scheduled card — the same card on each, key hints and all. A
 * post in no message gets none — `children` is returned as it is.
 *
 * It follows the pointer and the keyboard alike (CON-671): after 400ms on a
 * member reached by hover, by Tab, by the list cursor (`j` / `k`) or by `n` /
 * `p`, and it closes as the pointer or focus moves on, so stepping through
 * the week shows one card at a time. It never takes focus, stays out of the
 * tab order, and never opens during a drag.
 */
export function PostHoverCard({
  post,
  children,
}: {
  post: Post
  /** The member's own link — the trigger, given the card's handlers. */
  children: ReactElement
}) {
  const dragging = useCalendarPeekStore((s) => s.dragging)
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLAnchorElement>(null)
  const member = !!post.piece

  // A drag hides the card and leaves nothing open behind it: the press that
  // starts a drag also focuses the link, and that focus's timer must not
  // show the card once the drag is over (review on #380).
  const show = (next: boolean) =>
    setOpen(next && !useCalendarPeekStore.getState().dragging)
  const [wasDragging, setWasDragging] = useState(dragging)
  if (dragging !== wasDragging) {
    setWasDragging(dragging)
    if (dragging) setOpen(false)
  }

  // Radix opens on the link's own focus. Where the calendar ticks, the list
  // cursor lands on the row around the link (`TickRow`) instead, so the
  // card is told that row's focus too, after the same delay.
  useEffect(() => {
    const link = trigger.current
    const row = link?.closest<HTMLElement>('[data-list-row]')
    if (!member || !row || row === link) return
    let timer = 0
    const onFocus = () => {
      timer = window.setTimeout(() => {
        if (!useCalendarPeekStore.getState().dragging) setOpen(true)
      }, OPEN_DELAY)
    }
    const onBlur = () => {
      window.clearTimeout(timer)
      setOpen(false)
    }
    row.addEventListener('focus', onFocus)
    row.addEventListener('blur', onBlur)
    return () => {
      window.clearTimeout(timer)
      row.removeEventListener('focus', onFocus)
      row.removeEventListener('blur', onBlur)
    }
  }, [member])

  if (!member) return children
  return (
    <HoverCard
      open={open && !dragging}
      onOpenChange={show}
      openDelay={OPEN_DELAY}
    >
      <HoverCardTrigger asChild ref={trigger}>
        {children}
      </HoverCardTrigger>
      <HoverCardContent className="w-72 overflow-hidden p-0">
        <HoverCardBody post={post} />
      </HoverCardContent>
    </HoverCard>
  )
}

function HoverCardBody({ post }: { post: Post }) {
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
        <div className="flex items-center gap-1.5 text-xs text-tertiary-foreground">
          <KeyCap size="sm">{cap(' ')}</KeyCap>
          <span>{t('calendar.adaptations.peekAll', counted(piece.size))}</span>
          <span className="ml-auto flex items-center gap-1.5">
            <KeyCap size="sm">{cap('Enter')}</KeyCap>
            <span>{t('calendar.adaptations.open')}</span>
          </span>
        </div>
      </div>
    </div>
  )
}
