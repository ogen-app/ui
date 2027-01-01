import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import {
  CaretRightIcon,
  DotsThreeVerticalIcon,
  LinkSimpleIcon,
  PlusIcon,
} from '@phosphor-icons/react'
import { cn } from '@/lib'
import { counted } from '@/lib/intl'
import { cachedListRow } from '@/lib/postCache'
import { postStatusLabel } from '@/lib/postStatusLabel'
import { SEQUENCE_SLUG } from '@/lib/threadSequence'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { usePublishingAccount } from '@/hooks/usePublishingAccount'
import { SideSection } from '@/components/page-primitives/SideColumn'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  OriginalTag,
  PostStatusIcon,
} from '@/components/campaigns/calendar/marks'
import { ReadinessRing } from '@/components/campaigns/calendar/ReadinessRing'
import {
  formatPieceWhen,
  postTypeLabel,
  readinessLong,
} from '@/components/campaigns/calendar/pieceCopy'
import type { PieceMember, PieceSummary, Post } from '@/types/posts'
import { MessageMenuItems } from './MessageMenuItems'
import type { MessageActions } from './useMessageActions'

/**
 * Overview's "On N platforms" (CON-639), on every post: a row for each post
 * of its message — each a way to it — and the two ways to add one, Adapt
 * and Link. A post in none reads "On 1 platform", its own row alone; this is
 * where Adapt and Link are found before there is a strip.
 */
export function AdaptationsSection({
  post,
  campaignId,
  actions,
  onAdapt,
  onLink,
}: {
  post: Post
  campaignId: string
  actions: MessageActions
  /** Opens the several-platforms dialog. */
  onAdapt?: () => void
  /** Opens the Link dialog. */
  onLink?: () => void
}) {
  const { t } = useTranslation()
  const piece = post.piece
  const members: PieceMember[] = piece?.members ?? [selfMember(post)]
  const platforms = new Set(members.map((m) => m.platform_id)).size
  return (
    <SideSection
      title={t('posts.adaptations.section.title', counted(platforms))}
      aside={piece && <Readiness piece={piece} />}
    >
      <ul className="flex flex-col">
        {members.map((member) => (
          <MemberRow
            key={member.post_id}
            member={member}
            piece={piece}
            post={post}
            campaignId={campaignId}
            actions={actions}
          />
        ))}
      </ul>
      {(onAdapt || onLink) && (
        <div className="flex flex-wrap items-center gap-2">
          {onAdapt && (
            <Button type="button" variant="outline" size="sm" onClick={onAdapt}>
              <PlusIcon />
              <span>{t('posts.adaptations.section.adapt')}</span>
            </Button>
          )}
          {onLink && (
            <Button type="button" variant="ghost" size="sm" onClick={onLink}>
              <LinkSimpleIcon />
              <span>{t('posts.adaptations.section.link')}</span>
            </Button>
          )}
        </div>
      )}
    </SideSection>
  )
}

/** A post in no message, as the one member it would be. */
function selfMember(post: Post): PieceMember {
  return {
    post_id: post.id,
    platform_id: post.platform_id,
    social_account_id: post.social_account_id,
    post_type: post.platform_post_type,
    status: post.status,
    scheduled_at: post.scheduled_at,
  }
}

function Readiness({ piece }: { piece: PieceSummary }) {
  const { t } = useTranslation()
  return (
    <span className="flex items-center gap-1.5 text-xs text-secondary-foreground">
      <ReadinessRing ready={piece.ready} size={piece.size} />
      {readinessLong(t, piece)}
    </span>
  )
}

/**
 * One post of the message: who it goes out as, on what, its tags and when.
 * A link to it unless it is this one; a ⋮ on hover or focus with what can
 * be done to its place in the message.
 */
function MemberRow({
  member,
  piece,
  post,
  campaignId,
  actions,
}: {
  member: PieceMember
  piece: PieceSummary | null | undefined
  post: Post
  campaignId: string
  actions: MessageActions
}) {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const info = usePlatformCatalog().resolve(member.platform_id)
  const current = member.post_id === post.id
  const account = usePublishingAccount(
    member.platform_id,
    member.social_account_id,
    current ? post.social_account : undefined,
  )
  // A thread's length: this post's own, the others' off the cached list.
  const row = current ? post : cachedListRow(qc, member.post_id)
  const platform = info?.name ?? t('posts.noPlatform')
  // "Thread · 3 posts" (4.1-A, CON-674): the plain type, then the thread's
  // length in posts — not the calendar card's bare "Thread · 3". A thread
  // with no saved split is just "Thread".
  const segments =
    member.post_type === SEQUENCE_SLUG ? (row?.thread_segments?.length ?? 0) : 0
  const plainType = postTypeLabel(t, info, {
    platform_post_type: member.post_type,
    thread_segments: [],
  })
  const type =
    segments > 0
      ? t('posts.adaptations.section.typeWithPosts', {
          type: plainType,
          posts: t('posts.adaptations.section.threadPosts', counted(segments)),
        })
      : plainType
  const original = member.post_id === piece?.original_post_id
  const status = postStatusLabel(t, member.status)
  const when = member.scheduled_at
    ? formatPieceWhen(member.scheduled_at, i18n.language)
    : t('posts.adaptations.section.noDate')

  const body = (
    <>
      <AccountAvatar
        src={account.avatarUrl}
        name={account.name ?? platform}
        platform={info}
        size="sm"
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-1.5 text-sm text-foreground">
          <span className="truncate">
            {t('posts.adaptations.section.kind', { platform, type })}
          </span>
          {original && <OriginalTag />}
          {current && (
            <span className="shrink-0 bg-tertiary px-1 text-xs leading-4 text-secondary-foreground">
              {t('posts.adaptations.section.thisPost')}
            </span>
          )}
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-tertiary-foreground">
          <span className="truncate">{when}</span>
          <PostStatusIcon status={member.status} />
          <span className="truncate">{status}</span>
        </span>
      </span>
    </>
  )
  const label = t(
    original
      ? 'posts.adaptations.strip.tabLabelOriginal'
      : 'posts.adaptations.strip.tabLabel',
    { platform, type, status },
  )
  const rowClass =
    'flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-sm px-2 py-1.5'
  return (
    <li
      className={cn(
        'group relative -mx-2 flex items-center rounded-sm hover:bg-secondary focus-within:bg-secondary',
        current && 'bg-secondary',
      )}
    >
      {current ? (
        <div aria-current="page" className={cn(rowClass, piece && 'pr-10')}>
          {body}
        </div>
      ) : (
        <Link
          to="/campaigns/$campaignId/posts/$postId"
          params={{ campaignId, postId: member.post_id }}
          aria-label={label}
          className={cn(
            rowClass,
            'outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
            piece && 'pr-10',
          )}
        >
          {body}
          <CaretRightIcon
            aria-hidden
            className="size-3.5 shrink-0 text-tertiary-foreground group-hover:opacity-0 group-focus-within:opacity-0"
          />
        </Link>
      )}
      {piece && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="xsIcon"
              aria-label={t('posts.adaptations.section.more', { platform })}
              className="absolute right-2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 group-focus-within:opacity-100 data-[state=open]:opacity-100"
            >
              <DotsThreeVerticalIcon weight="bold" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <MessageMenuItems
              postId={member.post_id}
              piece={piece}
              actions={actions}
            />
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  )
}
