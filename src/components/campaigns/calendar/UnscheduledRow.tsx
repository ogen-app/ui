import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { counted } from '@/lib/intl'
import { cn, formatTitle } from '@/lib'
import { typeLabelWithPosts } from '@/lib/threadSequence'
import { NotGroundedMark } from '@/components/grounding/NotGroundedMark'
import { OutsideCampaignMark } from '@/components/campaigns/OutsideCampaignMark'
import { outsideCampaign } from '@/lib/campaignTarget'
import type { CampaignPlatform } from '@/types/campaigns'
import type { Post } from '@/types/posts'
import type { AccountGap } from '@/lib/publishingAccount'
import { PostHoverCard } from './PostHoverCard'
import { useMemberDrag } from './useMemberDrag'

/**
 * One post in the Not scheduled panel (CON-485): a card with the title, then
 * "Instagram · Carousel · from 1 idea" — smaller than the grid's, since the
 * panel is a pile to drag from rather than a calendar.
 * A draft just written in this tab leads, tinted, under a JUST WRITTEN
 * eyebrow. Dragged onto a day it is scheduled, as a calendar card is. A
 * member of a message names its original on hover or focus, as on the grid
 * (CON-637), and Space on it peeks at the message (`NotScheduledPanel`).
 */
export function UnscheduledRow({
  post,
  justWritten,
  showCampaign,
  targets,
  gap = null,
}: {
  post: Post
  justWritten: boolean
  /** On the workspace panel, whose post it is. */
  showCampaign: boolean
  targets?: readonly CampaignPlatform[]
  /** Why it has no account to publish as, in the panel's second group. */
  gap?: AccountGap | null
}) {
  const { t } = useTranslation()
  const platform = usePlatformCatalog().resolve(post.platform_id)
  const type = post.platform_post_type
    ? typeLabelWithPosts(
        t,
        platform?.postTypes?.find((pt) => pt.slug === post.platform_post_type)
          ?.label ?? post.platform_post_type,
        post,
      )
    : t('posts.postType.auto')
  const ideas = post.idea_count ?? 0
  const meta = [
    platform?.name ?? t('posts.noPlatform'),
    type,
    ideas > 0 && t('calendar.fromIdeas', counted(ideas)),
    showCampaign && post.campaign?.name,
  ].filter((part): part is string => !!part)
  const drag = useMemberDrag(post)
  const draggable = drag.draggable
  const outside = outsideCampaign(post, targets)
  return (
    <PostHoverCard post={post}>
      <Link
        to="/campaigns/$campaignId/posts/$postId"
        params={{ campaignId: post.campaign_id, postId: post.id }}
        {...unscheduledData(post)}
        {...drag}
        // A card, as on the grid, because it is the thing dragged onto it — and
        // the grab cursor says so before the drag does.
        className={cn(
          'flex flex-col gap-0.5 border border-border bg-primary p-3 transition-shadow hover:shadow-md',
          draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
          justWritten && 'bg-accent/5',
        )}
      >
        {justWritten && (
          <span className="text-xs font-semibold tracking-[0.08em] text-accent-ink">
            {t('calendar.justWritten')}
          </span>
        )}
        <span className="text-sm font-medium text-foreground">
          {formatTitle(post.title)}
        </span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-tertiary-foreground">
          <span>{meta.join(' · ')}</span>
          <NotGroundedMark mode={post.grounding_mode} />
          <OutsideCampaignMark outside={outside} />
          {gap && (
            <span className="text-warning">
              {t(`calendar.accountGap.${gap}`)}
            </span>
          )}
        </span>
      </Link>
    </PostHoverCard>
  )
}

/**
 * Who a Not scheduled card is, for Space: the post, and its message when it
 * has one. Not the grid's `rowData` — the panel is no list, and `n` / `p`
 * walk only what the grid draws.
 */
function unscheduledData(post: Post) {
  return {
    'data-unscheduled-post': post.id,
    ...(post.piece && { 'data-piece-id': post.piece.id }),
  }
}
