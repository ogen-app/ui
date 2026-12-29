import { Link } from '@tanstack/react-router'
import { cn } from '@/lib'
import { LIST_OPEN } from '@/hooks/useListKeys'
import {
  selectPeekHovers,
  useCalendarPeekStore,
} from '@/stores/calendarPeekStore'
import { outsideCampaign } from '@/lib/campaignTarget'
import { OutsideCampaignMark } from '@/components/campaigns/OutsideCampaignMark'
import type { CampaignPlatform } from '@/types/campaigns'
import type { Post } from '@/types/posts'
import { PlatformMark, PostStatusIcon } from './marks'
import { TickRow } from './TickRow'
import { useMemberFacts, useRowLink } from './memberRow'
import { PostHoverCard } from './PostHoverCard'
import { useMemberDrag } from './useMemberDrag'

/**
 * A same-day member folded into the card that carries its message (CON-637,
 * the week only): its platform, its time and its status on one 24px line, on
 * the card's own fill. Its own link, list row, tick and drag — folding is
 * where it is drawn, never what it is.
 *
 * `-mx-2 px-2` takes it to the card's edges, so its hover grey is the card's
 * full width.
 */
export function FoldedLine({
  post,
  showAccount,
  targets,
}: {
  post: Post
  /** Another member is on the same platform, so the account tells them apart. */
  showAccount: boolean
  /** What the campaign targets, so a member left outside it is marked. */
  targets?: readonly CampaignPlatform[]
}) {
  const facts = useMemberFacts(post, { showAccount })
  const drag = useMemberDrag(post)
  const { isRow, rowProps, cursor, ticked } = useRowLink(post)
  const peekHovers = useCalendarPeekStore(selectPeekHovers(post.id))
  return (
    <TickRow
      post={post}
      className="-mx-2 w-auto"
      tickClassName="top-1/2 right-2 -translate-y-1/2"
    >
      <PostHoverCard post={post}>
        <Link
          {...LIST_OPEN}
          {...rowProps}
          to="/campaigns/$campaignId/posts/$postId"
          params={{ campaignId: post.campaign_id, postId: post.id }}
          aria-label={facts.label}
          {...drag}
          className={cn(
            'flex h-6 items-center gap-1 px-2 text-xs',
            // Inside a tick row the row has taken the bleed already.
            isRow ? '-mx-2' : 'w-full',
            'cursor-pointer transition-colors hover:bg-quaternary',
            peekHovers && 'bg-quaternary',
            cursor,
            ticked && 'outline-2 -outline-offset-2 outline-foreground',
          )}
        >
          <PlatformMark platformId={post.platform_id} />
          <span className="min-w-0 flex-1 truncate text-foreground">
            {facts.platformName}
          </span>
          <OutsideCampaignMark
            outside={outsideCampaign(post, targets)}
            compact
          />
          {facts.time && (
            <span className="shrink-0 tabular-nums text-tertiary-foreground">
              {facts.time}
            </span>
          )}
          <PostStatusIcon status={post.status} problem={facts.problem} />
        </Link>
      </PostHoverCard>
    </TickRow>
  )
}
