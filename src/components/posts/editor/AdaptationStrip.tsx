import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { CaretDownIcon } from '@phosphor-icons/react'
import { cn } from '@/lib'
import { counted, formatNumber } from '@/lib/intl'
import { cachedListRow } from '@/lib/postCache'
import { postStatusLabel } from '@/lib/postStatusLabel'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { usePublishingAccount } from '@/hooks/usePublishingAccount'
import { useShortcutHandlers } from '@/hooks/useShortcuts'
import {
  OriginalTag,
  PlatformMark,
  PostStatusIcon,
} from '@/components/campaigns/calendar/marks'
import { PlatformStack } from '@/components/campaigns/calendar/PlatformStack'
import { ReadinessRing } from '@/components/campaigns/calendar/ReadinessRing'
import {
  postTypeLabel,
  readinessLong,
} from '@/components/campaigns/calendar/pieceCopy'
import { KeyCap } from '@/components/layout/KeyCap'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import type { PieceMember, PieceSummary, Post } from '@/types/posts'

/**
 * The strip above a post's editor when it is an original or an adaptation
 * (CON-639): how much of the message is ready and where it goes out, then a
 * tab for each of its posts — a link to that post's own screen, so Back and
 * the pager keep working — and Adapt at the end. Too narrow for the tabs,
 * they fold into a menu of the same rows. `n` / `p` step through them.
 *
 * Its own framed box in the writing column, level with the editor card under
 * it (4.1-A, CON-674); the open post's tab is underlined along its foot.
 */
export function AdaptationStrip({
  post,
  campaignId,
  adapt,
}: {
  post: Post
  campaignId: string
  /** The Adapt menu's trigger, at the strip's end. */
  adapt?: ReactNode
}) {
  const { t } = useTranslation()
  const piece = post.piece!
  const rowRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const [folded, setFolded] = useState(false)

  // Folded when the tabs, laid out in full off screen, are wider than the
  // room the strip has for them.
  useLayoutEffect(() => {
    const row = rowRef.current
    const full = measureRef.current
    if (!row || !full) return
    const measure = () => setFolded(full.scrollWidth > row.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(row)
    observer.observe(full)
    return () => observer.disconnect()
  }, [])

  useStepKeys(piece, post.id, campaignId)

  const platforms = new Set(piece.members.map((m) => m.platform_id)).size
  return (
    <nav
      aria-label={t('posts.adaptations.strip.label')}
      className="flex h-11 shrink-0 items-stretch gap-2 rounded-md border border-border bg-primary pl-3 pr-1"
    >
      <span className="flex shrink-0 items-center gap-2">
        <Readiness piece={piece} />
        <PlatformStack members={piece.members} surface="bg-primary" />
        <span aria-hidden className="h-5 w-px bg-border" />
      </span>
      <div ref={rowRef} className="relative flex min-w-0 flex-1 items-stretch">
        {/* The tabs in full, never seen: what the strip would need — each in
            the same box as a real tab, padding and type, or it would
            measure narrower than they draw. */}
        <div
          ref={measureRef}
          aria-hidden
          className="invisible absolute left-0 flex items-center gap-0.5 whitespace-nowrap"
        >
          {piece.members.map((member) => (
            <span key={member.post_id} className={TAB_BOX}>
              <TabFace member={member} piece={piece} />
            </span>
          ))}
        </div>
        {folded ? (
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-1.5 self-center rounded-sm px-2 py-1.5 text-sm text-foreground outline-none hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring data-[state=open]:bg-secondary">
              <span>
                {t('posts.adaptations.strip.platforms', counted(platforms))}
              </span>
              <CaretDownIcon aria-hidden className="size-3" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" sideOffset={6}>
              {piece.members.map((member) => (
                <FoldedTab
                  key={member.post_id}
                  member={member}
                  piece={piece}
                  current={member.post_id === post.id}
                  campaignId={campaignId}
                />
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <div className="flex min-w-0 items-stretch gap-0.5">
            {piece.members.map((member) => (
              <Tab
                key={member.post_id}
                member={member}
                piece={piece}
                current={member.post_id === post.id}
                campaignId={campaignId}
              />
            ))}
          </div>
        )}
      </div>
      <span className="flex shrink-0 items-center">{adapt}</span>
    </nav>
  )
}

/**
 * A tab's box: what it measures as, folded or not. As tall as the strip, so
 * the open tab's underline runs along the strip's foot; the transparent top
 * edge keeps the words centred against it.
 */
const TAB_BOX =
  'flex shrink-0 items-center border-y-2 border-transparent px-2 text-sm'

/** The ring and "3/5", saying "3 of 5 ready" on hover and to a reader. */
function Readiness({ piece }: { piece: PieceSummary }) {
  const { t } = useTranslation()
  const long = readinessLong(t, piece)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className="flex shrink-0 items-center gap-1.5 text-xs tabular-nums text-foreground outline-none focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ReadinessRing ready={piece.ready} size={piece.size} />
          <span aria-hidden>
            {t('calendar.adaptations.ready', {
              ...counted(piece.size),
              ready: formatNumber(piece.ready),
            })}
          </span>
          <span className="sr-only">{long}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{long}</TooltipContent>
    </Tooltip>
  )
}

/** One post's tab: a link to it, current or not, with the step keys' hint. */
function Tab({
  member,
  piece,
  current,
  campaignId,
}: {
  member: PieceMember
  piece: PieceSummary
  current: boolean
  campaignId: string
}) {
  const { t } = useTranslation()
  const label = useTabLabel(member, piece)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to="/campaigns/$campaignId/posts/$postId"
          params={{ campaignId, postId: member.post_id }}
          aria-current={current ? 'page' : undefined}
          aria-label={label}
          className={cn(
            TAB_BOX,
            'text-foreground outline-none transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
            current && 'border-b-foreground',
          )}
        >
          <TabFace member={member} piece={piece} />
        </Link>
      </TooltipTrigger>
      <TooltipContent>
        <span className="flex items-center gap-1.5">
          {t('posts.adaptations.strip.stepHint')}
          <KeyCap size="sm">n</KeyCap>
          <KeyCap size="sm">p</KeyCap>
        </span>
      </TooltipContent>
    </Tooltip>
  )
}

/**
 * A tab folded into the menu: the same link and the same name for a reader
 * — behind the original included — underlined, not filled, when open.
 */
function FoldedTab({
  member,
  piece,
  current,
  campaignId,
}: {
  member: PieceMember
  piece: PieceSummary
  current: boolean
  campaignId: string
}) {
  const label = useTabLabel(member, piece)
  return (
    <DropdownMenuItem asChild>
      <Link
        to="/campaigns/$campaignId/posts/$postId"
        params={{ campaignId, postId: member.post_id }}
        aria-current={current ? 'page' : undefined}
        aria-label={label}
        className={cn(
          'border-b-2 border-transparent',
          current && 'border-foreground',
        )}
      >
        <TabFace member={member} piece={piece} />
      </Link>
    </DropdownMenuItem>
  )
}

/**
 * What a tab shows: the platform, which one is the original, the status at
 * the end, and — on a post behind its original, whichever post of the
 * message is open — an orange dot after it.
 */
function TabFace({
  member,
  piece,
}: {
  member: PieceMember
  piece: PieceSummary
}) {
  const name = usePlatformName(member, piece)
  return (
    <span className="flex items-center gap-1.5">
      <PlatformMark platformId={member.platform_id} />
      <span className="whitespace-nowrap">{name}</span>
      {member.post_id === piece.original_post_id && <OriginalTag />}
      <PostStatusIcon status={member.status} />
      {member.behind_original && (
        <span
          aria-hidden
          className="size-1.5 shrink-0 rounded-full bg-warning"
        />
      )}
    </span>
  )
}

/**
 * A member's platform by name — and its account, where another post of the
 * message goes out on the same platform.
 */
function usePlatformName(member: PieceMember, piece: PieceSummary): string {
  const { t } = useTranslation()
  const info = usePlatformCatalog().resolve(member.platform_id)
  const account = usePublishingAccount(
    member.platform_id,
    member.social_account_id,
  )
  const platform = info?.name ?? t('posts.noPlatform')
  const shared =
    piece.members.filter((m) => m.platform_id === member.platform_id).length > 1
  return shared && account.name
    ? t('calendar.adaptations.platformAccount', {
        platform,
        account: account.name,
      })
    : platform
}

/**
 * A tab's name for a reader: "X, Thread · 4 posts, Draft, original", and
 * ", behind the original" after it where the dot is.
 */
function useTabLabel(member: PieceMember, piece: PieceSummary): string {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const info = usePlatformCatalog().resolve(member.platform_id)
  const name = usePlatformName(member, piece)
  // A thread's length comes off the cached list row, when there is one.
  const row = cachedListRow(qc, member.post_id)
  const values = {
    platform: name,
    type: postTypeLabel(t, info, {
      platform_post_type: member.post_type,
      thread_segments: row?.thread_segments ?? [],
    }),
    status: postStatusLabel(t, member.status),
  }
  const label =
    member.post_id === piece.original_post_id
      ? t('posts.adaptations.strip.tabLabelOriginal', values)
      : t('posts.adaptations.strip.tabLabel', values)
  return member.behind_original
    ? `${label}, ${t('posts.adaptations.strip.behind')}`
    : label
}

/**
 * `n` / `p` on the post screen: the next and previous post of the message,
 * in member order, stopping at the ends. ← / → stay the campaign's.
 */
function useStepKeys(piece: PieceSummary, postId: string, campaignId: string) {
  const navigate = useNavigate()
  const step = (by: number) => {
    const at = piece.members.findIndex((m) => m.post_id === postId)
    const to = piece.members[at + by]
    if (at < 0 || !to) return false
    void navigate({
      to: '/campaigns/$campaignId/posts/$postId',
      params: { campaignId, postId: to.post_id },
    })
  }
  useShortcutHandlers('screen', {
    'adaptations.screenNext': () => step(1),
    'adaptations.screenPrevious': () => step(-1),
  })
}
