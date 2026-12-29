import { memo } from 'react'
import { Link } from '@tanstack/react-router'
import { cn } from '@/lib'
import { outsideCampaign } from '@/lib/campaignTarget'
import { LIST_OPEN } from '@/hooks/useListKeys'
import { OutsideCampaignMark } from '@/components/campaigns/OutsideCampaignMark'
import {
  selectPeekHovers,
  useCalendarPeekStore,
} from '@/stores/calendarPeekStore'
import type { CampaignPlatform } from '@/types/campaigns'
import type { Post } from '@/types/posts'
import { PlatformMark, PostStatusIcon } from './marks'
import { TickRow } from './TickRow'
import { useMemberFacts, useRowLink } from './memberRow'
import { PostHoverCard } from './PostHoverCard'
import { STATUS_ACCENT_COLOR } from './status'
import { useMemberDrag } from './useMemberDrag'

/**
 * An adaptation drawn away from the card that carries its message (CON-637):
 * on the week, a member on another day; on the month, every member but the
 * carrier. It leads with its platform and mutes the shared title, which is
 * what says "the X version of that post" — no stack glyph, no tint, no frame.
 *
 * Otherwise a card in every way that matters: a link to the post, a list row,
 * ticked and outlined on its own, dragged on its own post's terms.
 */
function SlimLineComponent({
  post,
  view,
  targets,
}: {
  post: Post
  view: 'week' | 'month'
  targets?: readonly CampaignPlatform[]
}) {
  const facts = useMemberFacts(post)
  const drag = useMemberDrag(post)
  const { rowProps, cursor, ticked } = useRowLink(post)
  const peekHovers = useCalendarPeekStore(selectPeekHovers(post.id))
  const outside = outsideCampaign(post, targets)
  return (
    <TickRow post={post} tickClassName="top-1/2 right-1.5 -translate-y-1/2">
      <PostHoverCard post={post}>
        <Link
          {...LIST_OPEN}
          {...rowProps}
          to="/campaigns/$campaignId/posts/$postId"
          params={{ campaignId: post.campaign_id, postId: post.id }}
          aria-label={facts.label}
          {...drag}
          className={cn(
            'flex w-full shrink-0 items-center gap-1 border-l-2 bg-primary px-2 text-xs',
            view === 'week' ? 'h-7' : 'h-6',
            STATUS_ACCENT_COLOR[post.status] ?? 'border-l-border',
            'cursor-pointer transition-colors hover:bg-quaternary',
            peekHovers && 'bg-quaternary',
            cursor,
            ticked && 'outline-2 -outline-offset-2 outline-foreground',
          )}
        >
          <PostStatusIcon status={post.status} problem={facts.problem} />
          {facts.time && (
            <span className="shrink-0 tabular-nums text-tertiary-foreground">
              {facts.time}
            </span>
          )}
          <PlatformMark platformId={post.platform_id} />
          <span
            className={cn(
              'font-medium text-foreground',
              view === 'week' ? 'shrink-0' : 'min-w-0 truncate',
            )}
          >
            {facts.platformName}
          </span>
          <OutsideCampaignMark outside={outside} compact />
          {view === 'week' && (
            <span className="min-w-0 flex-1 truncate text-tertiary-foreground">
              {facts.title}
            </span>
          )}
        </Link>
      </PostHoverCard>
    </TickRow>
  )
}

export const SlimLine = memo(SlimLineComponent)
