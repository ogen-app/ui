import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import {
  ArrowElbowDownRightIcon,
  CaretRightIcon,
  StackIcon,
} from '@phosphor-icons/react'
import { cn, formatTitle } from '@/lib'
import { counted, formatNumber } from '@/lib/intl'
import type { Fold } from '@/lib/postFold'
import { foldStatusLine } from './foldText'
import { LIST_OPEN } from '@/hooks/useListKeys'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { usePublishingAccount } from '@/hooks/usePublishingAccount'
import { PlatformStack } from '@/components/campaigns/calendar/PlatformStack'
import { OriginalTag } from '@/components/campaigns/calendar/marks'
import { LanguageTag } from '@/components/language/LanguageTag'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import type { Post } from '@/types/posts'
import { TextCell } from '../TableCells'

/**
 * The posts list's folded rows (CON-640): an original and its adaptations as
 * one row, the posts under it once opened, and the mark a post in a message
 * carries when it stands alone. The screen has no noun for the message —
 * it says "Original", "adaptations", "On 5 platforms".
 */

/** The disc behind a stack's marks: the row's fill, hovered or not. */
const ROW_SURFACE = 'bg-table-row group-hover:bg-table-row-hover'

/** The same surface as the ring round a row-sized stack's discs. */
const ROW_RING = 'ring-table-row group-hover:ring-table-row-hover'

/**
 * A folded row's title: the caret that opens it, the lead's title as the
 * link to the lead (Enter opens it too), how many posts it holds, and the
 * language tag. The link names the whole row for a screen reader.
 */
export const FoldTitle = memo(function FoldTitle({
  fold,
  open,
  onToggle,
  campaignLanguage,
}: {
  fold: Fold
  open: boolean
  onToggle: () => void
  campaignLanguage: string | undefined
}) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  const { lead } = fold
  const title = formatTitle(lead.title)
  const others = fold.members.length - 1
  const hasOriginal = lead.id === lead.piece?.original_post_id
  const rowLabel = t('postsTable.fold.rowLabel', {
    title,
    members: hasOriginal
      ? t('postsTable.fold.withOriginal', counted(others, locale))
      : t(
          'postsTable.fold.adaptationsOnly',
          counted(fold.members.length, locale),
        ),
    statuses: foldStatusLine(t, fold, locale, ', '),
  })
  return (
    <div className="flex h-[34px] items-center gap-1 border-b-2 border-background pr-3 pl-1.5">
      <button
        type="button"
        // What → and ← press (the list keys, `foldKeys`).
        data-fold-toggle={`fold:${fold.pieceId}`}
        aria-expanded={open}
        aria-label={
          open
            ? t('postsTable.fold.collapse', { title })
            : t('postsTable.fold.expand', { ...counted(others, locale), title })
        }
        onClick={(e) => {
          e.stopPropagation()
          onToggle()
        }}
        className="flex size-6 shrink-0 items-center justify-center rounded-sm text-tertiary-foreground transition-colors hover:bg-secondary hover:text-foreground"
      >
        <CaretRightIcon
          weight="bold"
          className={cn('size-3 transition-transform', open && 'rotate-90')}
        />
      </button>
      <Link
        {...LIST_OPEN}
        to="/campaigns/$campaignId/posts/$postId"
        params={{ campaignId: lead.campaign_id, postId: lead.id }}
        aria-label={rowLabel}
        className="group/title flex min-w-0 flex-1 items-center gap-2 leading-8"
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <TextCell
            value={title}
            className="min-w-0 truncate group-hover/title:underline"
          />
          <FoldCount fold={fold} />
        </span>
        <LanguageTag
          language={lead.language}
          campaignLanguage={lead.campaign?.language ?? campaignLanguage}
        />
      </Link>
    </div>
  )
})

/** "5", or "3 of 5" when the filter leaves some out — always posts. */
function FoldCount({ fold }: { fold: Fold }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center gap-1 rounded-sm bg-tertiary px-1 text-xs leading-4 tabular-nums text-secondary-foreground"
    >
      <StackIcon weight="bold" className="size-3" />
      {fold.hidden > 0
        ? t('postsTable.fold.ofSize', {
            shown: formatNumber(fold.members.length, {}, locale),
            size: formatNumber(fold.size, {}, locale),
          })
        : formatNumber(fold.size, {}, locale)}
    </span>
  )
}

/**
 * A post under its folded row: indented, by the platform it goes out on —
 * and the account, where two posts of the message share a platform — with
 * the original tagged. Its title is the folded row's.
 */
export const MemberTitle = memo(function MemberTitle({
  post,
  fold,
  campaignLanguage,
}: {
  post: Post
  fold: Fold
  campaignLanguage: string | undefined
}) {
  const { t } = useTranslation()
  const info = usePlatformCatalog().resolve(post.platform_id)
  const account = usePublishingAccount(
    post.platform_id,
    post.social_account_id,
    post.social_account,
  )
  const platform = info?.name ?? post.platform?.name ?? t('posts.noPlatform')
  const shared =
    (post.piece?.members ?? []).filter(
      (m) => m.platform_id === post.platform_id,
    ).length > 1
  const name =
    shared && account.name
      ? t('calendar.adaptations.platformAccount', {
          platform,
          account: account.name,
        })
      : platform
  const isOriginal = post.id === post.piece?.original_post_id
  return (
    <Link
      {...LIST_OPEN}
      // Where ← goes back to: the folded row, this many rows up (`foldKeys`).
      data-fold-member={`fold:${fold.pieceId}`}
      data-fold-index={fold.members.findIndex((m) => m.id === post.id)}
      to="/campaigns/$campaignId/posts/$postId"
      params={{ campaignId: post.campaign_id, postId: post.id }}
      aria-label={
        isOriginal
          ? t('postsTable.fold.memberLink.original', { platform: name })
          : t('postsTable.fold.memberLink.adaptation', {
              platform: name,
              title: formatTitle(fold.lead.title),
            })
      }
      className="group/title flex h-[34px] items-center gap-2 border-b-2 border-background pr-3 pl-9 leading-8"
    >
      <ArrowElbowDownRightIcon
        aria-hidden
        className="size-3.5 shrink-0 text-tertiary-foreground"
      />
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <TextCell
          value={name}
          className="min-w-0 truncate group-hover/title:underline"
        />
        {isOriginal && <OriginalTag />}
      </span>
      <LanguageTag
        language={post.language}
        campaignLanguage={post.campaign?.language ?? campaignLanguage}
      />
    </Link>
  )
})

/**
 * Where a message's posts go out, as the folded row's account cell — every
 * post of it, the ones the filter leaves out too — in discs level with the
 * account avatars in the rows under it (6.1-A, CON-673).
 */
export function FoldPlatforms({ fold }: { fold: Fold }) {
  const members = fold.lead.piece?.members ?? []
  return (
    <div className="flex h-[34px] items-center border-b-2 border-background px-3">
      <PlatformStack members={members} size="row" surface={ROW_RING} />
    </div>
  )
}

/**
 * The mark after the title of a post in a message that has a row of its own
 * — folding is off, or the filter left the rest out: where the message goes
 * out, and on hover which post this is of it.
 */
export const LoneMark = memo(function LoneMark({ post }: { post: Post }) {
  const { t, i18n } = useTranslation()
  const catalog = usePlatformCatalog()
  const piece = post.piece
  if (!piece) return null
  const platforms = new Set(piece.members.map((m) => m.platform_id)).size
  const original = piece.members.find(
    (m) => m.post_id === piece.original_post_id,
  )
  const label = piece.is_original
    ? t('postsTable.fold.originalOn', counted(platforms, i18n.language))
    : t('postsTable.fold.adaptedFrom', {
        platform:
          (original && catalog.resolve(original.platform_id)?.name) ?? '',
      })
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="flex shrink-0 items-center">
          <PlatformStack members={piece.members} surface={ROW_SURFACE} />
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
})
