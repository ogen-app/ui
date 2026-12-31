import { useEffect, useMemo, useRef } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Link, useParams, useRouterState } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  ArrowSquareOutIcon,
  CaretRightIcon,
  PlusIcon,
  XIcon,
} from '@phosphor-icons/react'
import { cn, formatTitle } from '@/lib'
import { ZIndex } from '@/config/zIndex'
import { formatDateRange } from '@/lib/intl'
import { postStatusLabel } from '@/lib/postStatusLabel'
import { cachedListRow, invalidatePostLists } from '@/lib/postCache'
import { coverDrawable, useFailedCovers } from '@/lib/failedCovers'
import { usePiece } from '@/hooks/usePosts'
import { useCampaign } from '@/hooks/useCampaigns'
import { useCalendarSettings } from '@/hooks/useCalendarSettings'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { useShortcutHandlers } from '@/hooks/useShortcuts'
import { ApiError } from '@/services/api/errors'
import { NOT_IN_PIECE } from '@/services/api/posts'
import { useCalendarPeekStore } from '@/stores/calendarPeekStore'
import { Button } from '@/components/ui/button'
import { KeyCap } from '@/components/layout/KeyCap'
import { useKeyCap } from '@/components/layout/useKeyCap'
import { AdaptDialog } from '@/components/posts/adaptations/AdaptDialog'
import type { PieceSummary, Post, PostStatus } from '@/types/posts'
import { OriginalTag, PlatformMark, PostStatusIcon } from './marks'
import { ReadinessRing } from './ReadinessRing'
import { formatPieceWhen, postTypeLabel, readinessLong } from './pieceCopy'

/** One row of the peek: a whole post once it has loaded, its summary before. */
type PeekRow = {
  id: string
  campaignId: string
  platformId: string
  status: PostStatus
  scheduledAt: string | null
  type: string
  original: boolean
  cover?: string
}

/**
 * Every post of a message, over the right of the calendar (CON-637) — Space
 * on a post, or its card's footer. A glance, not a place: non-modal, so the
 * grid stays live under it and a click outside both closes it and lands; it
 * covers the grid and the drawer rather than squeezing them, which is why it
 * is not the calendar's drawer. Its state is the page's
 * (`calendarPeekStore`), and it closes when the route changes.
 *
 * It draws at once from what the calendar already holds — the message's
 * summary and the rows in the list cache — and the full posts replace those
 * when `GET /api/posts/:id/piece` answers.
 *
 * Rendered by the two calendar pages, inside a positioned page container.
 */
export function PiecePeek() {
  const pieceId = useCalendarPeekStore((s) => s.pieceId)
  const close = useCalendarPeekStore((s) => s.close)
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  // Closed by a change of route — another week, a post opened from a row —
  // and by the page going away, so it never reopens on the next calendar.
  const shownOn = useRef(pathname)
  useEffect(() => {
    if (shownOn.current === pathname) return
    shownOn.current = pathname
    close()
  }, [pathname, close])
  useEffect(() => close, [close])

  // "Adapt to other platforms", from `a` or the peek's row (CON-639): the
  // calendar's, so it opens with the peek shut as well as over it.
  const adapting = useCalendarPeekStore((s) => s.adapting)
  const stopAdapting = useCalendarPeekStore((s) => s.stopAdapting)
  useEffect(() => stopAdapting, [stopAdapting])

  return (
    <>
      <DialogPrimitive.Root
        open={pieceId !== null}
        modal={false}
        onOpenChange={(open) => {
          if (!open) close()
        }}
      >
        {pieceId !== null && <PeekContent key={pieceId} />}
      </DialogPrimitive.Root>
      {adapting && (
        <AdaptDialog
          originalPostId={adapting.originalPostId}
          campaignId={adapting.campaignId}
          onClose={stopAdapting}
        />
      )}
    </>
  )
}

function PeekContent() {
  const { t, i18n } = useTranslation()
  const cap = useKeyCap()
  const qc = useQueryClient()
  const catalog = usePlatformCatalog()
  const failedCovers = useFailedCovers()
  const { card } = useCalendarSettings()
  const { view } = useParams({ strict: false })
  const pieceId = useCalendarPeekStore((s) => s.pieceId)!
  const fromPostId = useCalendarPeekStore((s) => s.fromPostId)!
  const fromRow = useCalendarPeekStore((s) => s.fromRow)
  const hover = useCalendarPeekStore((s) => s.hover)
  const close = useCalendarPeekStore((s) => s.close)
  const query = usePiece(pieceId, fromPostId)
  const content = useRef<HTMLDivElement>(null)

  // With pictures on — the calendar's own setting, for the view on screen —
  // rows lead with each post's picture, the place to compare what each
  // platform will show.
  const pictures = (view === 'month' ? card.month : card.week).image

  // A post that has left its message since the calendar drew it: there is
  // nothing to show, and the calendar is the one out of date.
  const gone =
    query.error instanceof ApiError &&
    query.error.status === 404 &&
    (query.error.code === NOT_IN_PIECE || query.error.code === 'post_not_found')
  useEffect(() => {
    if (!gone) return
    close()
    invalidatePostLists(qc)
  }, [gone, close, qc])

  // The message as the calendar holds it, until the full posts answer.
  const fromRowCached = cachedListRow(qc, fromPostId)
  const summary: PieceSummary | null | undefined =
    query.data?.posts.find((p) => p.piece)?.piece ?? fromRowCached?.piece

  const rows = useMemo<PeekRow[]>(() => {
    const original = summary?.original_post_id
    if (query.data) {
      return query.data.posts.map((post) => ({
        id: post.id,
        campaignId: post.campaign_id,
        platformId: post.platform_id,
        status: post.status,
        scheduledAt: post.scheduled_at,
        type: postTypeLabel(t, catalog.resolve(post.platform_id), post),
        original: post.id === query.data.piece.original_post_id,
        cover: post.cover_url,
      }))
    }
    return (summary?.members ?? []).map((member) => {
      const row = cachedListRow(qc, member.post_id)
      return {
        id: member.post_id,
        campaignId: row?.campaign_id ?? fromRowCached?.campaign_id ?? '',
        platformId: member.platform_id,
        status: member.status,
        scheduledAt: member.scheduled_at,
        type: postTypeLabel(
          t,
          catalog.resolve(member.platform_id),
          row ?? { platform_post_type: member.post_type, thread_segments: [] },
        ),
        original: member.post_id === original,
        cover: row?.cover_url,
      }
    })
  }, [query.data, summary, qc, t, catalog, fromRowCached])

  const originalId =
    query.data?.piece.original_post_id ?? summary?.original_post_id
  const originalPost: Pick<Post, 'title' | 'campaign_id'> | undefined =
    query.data?.posts.find((p) => p.id === originalId) ??
    (originalId ? cachedListRow(qc, originalId) : undefined)
  const campaignId =
    query.data?.piece.campaign_id ?? fromRowCached?.campaign_id ?? ''
  const campaignName = useCampaign(campaignId).data?.name

  const dated = rows
    .map((r) => r.scheduledAt)
    .filter((at): at is string => !!at)
    .map((at) => new Date(at).getTime())
  const range =
    dated.length > 0
      ? formatDateRange(
          new Date(Math.min(...dated)),
          new Date(Math.max(...dated)),
          { day: 'numeric', month: 'short' },
          i18n.language,
        )
      : null
  const readiness = summary ? readinessLong(t, summary) : null

  // ↑ ↓ move the peek's cursor, and the week greys the post under it.
  const peekRows = () =>
    Array.from(
      content.current?.querySelectorAll<HTMLElement>('[data-peek-row]') ?? [],
    )
  const move = (step: number) => {
    const all = peekRows()
    if (all.length === 0) return false
    const at = all.findIndex((r) => r === document.activeElement)
    const to = all[Math.min(all.length - 1, Math.max(0, at + step))]
    to.focus()
  }
  // Focus goes back where the peek was opened from. That element can be gone
  // by now — a teammate moved the post off this week and the grid redrew —
  // so then the post's row as drawn now, failing that the list's first, and
  // with no row left the grid itself (`CALENDAR_GRID`), which always is.
  const dismiss = () => {
    const opener = useCalendarPeekStore.getState().opener
    close()
    const back = opener?.isConnected
      ? opener
      : (document.querySelector<HTMLElement>(
          `[data-post-row="${CSS.escape(fromPostId)}"]`,
        ) ??
        document.querySelector<HTMLElement>('[data-list-row]') ??
        document.querySelector<HTMLElement>('[data-calendar-grid]'))
    back?.focus()
  }
  const adapt = useCalendarPeekStore((s) => s.adapt)
  const adaptOriginal =
    originalId && campaignId
      ? () => adapt({ originalPostId: originalId, campaignId })
      : undefined
  useShortcutHandlers('dialog', {
    'peek.next': () => move(1),
    'peek.previous': () => move(-1),
    'peek.adapt': () => (adaptOriginal ? adaptOriginal() : false),
    'peek.close': dismiss,
  })

  return (
    <DialogPrimitive.Content
      ref={content}
      aria-modal="false"
      aria-describedby={undefined}
      // Esc is the table's `peek.close`, and Radix hears it first: the same
      // `dismiss`, ahead of the list's Esc, which would clear the ticks. The
      // `preventDefault` is what keeps the table from running it again.
      onEscapeKeyDown={(e) => {
        e.preventDefault()
        dismiss()
      }}
      // On the row it was opened from, or the first.
      onOpenAutoFocus={(e) => {
        e.preventDefault()
        const all = peekRows()
        const own = fromRow
          ? all.find((r) => r.dataset.peekRow === fromPostId)
          : undefined
        ;(own ?? all[0])?.focus()
      }}
      // A click outside lands where it was aimed; focus goes with it.
      onCloseAutoFocus={(e) => e.preventDefault()}
      style={{ zIndex: ZIndex.peek }}
      className={cn(
        'absolute inset-y-0 right-0 flex flex-col border-l border-border bg-primary shadow-lg outline-none',
        pictures ? 'w-[420px]' : 'w-100',
        'max-w-full',
      )}
    >
      <div className="flex h-12 shrink-0 items-center gap-1 border-b border-border px-4 text-xs text-tertiary-foreground">
        <span className="truncate">{campaignName}</span>
        <CaretRightIcon aria-hidden className="size-3 shrink-0" />
        <span className="shrink-0">{t('calendar.adaptations.peek.crumb')}</span>
        <span className="ml-auto flex shrink-0 items-center gap-1">
          {originalId && campaignId && (
            <Button
              asChild
              variant="ghost"
              size="rowIcon"
              title={t('calendar.adaptations.peek.openOriginal')}
            >
              <Link
                to="/campaigns/$campaignId/posts/$postId"
                params={{ campaignId, postId: originalId }}
                aria-label={t('calendar.adaptations.peek.openOriginal')}
              >
                <ArrowSquareOutIcon className="size-4" />
              </Link>
            </Button>
          )}
          <Button
            variant="ghost"
            size="rowIcon"
            onClick={dismiss}
            aria-label={t('calendar.adaptations.peek.close')}
          >
            <XIcon className="size-4" />
          </Button>
        </span>
      </div>

      <div className="flex shrink-0 flex-col gap-1 border-b border-border px-4 py-4">
        <DialogPrimitive.Title className="text-lg font-medium text-foreground">
          {originalPost
            ? formatTitle(originalPost.title, t('posts.editor.untitled'))
            : ''}
        </DialogPrimitive.Title>
        {summary && readiness && (
          <p className="flex items-center gap-1.5 text-xs text-tertiary-foreground">
            <ReadinessRing ready={summary.ready} size={summary.size} />
            <span>
              {range
                ? t('calendar.adaptations.peek.summary', { readiness, range })
                : readiness}
            </span>
          </p>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Only a read that never answered is a failure here: a refresh that
            fails behind posts already shown keeps them. */}
        {query.isError && !query.data && !gone ? (
          <div className="flex flex-col items-start gap-3 px-4 py-6">
            <p className="text-sm text-foreground">
              {t('calendar.adaptations.peek.loadFailed')}
            </p>
            <Button variant="outline" onClick={() => void query.refetch()}>
              {t('common.tryAgain')}
            </Button>
          </div>
        ) : (
          <>
            <ul role="list" onPointerLeave={() => hover(null)}>
              {rows.map((row) => (
                <li key={row.id}>
                  <PeekRowLink
                    row={row}
                    pictures={pictures}
                    cover={
                      coverDrawable(row.cover, failedCovers)
                        ? row.cover
                        : undefined
                    }
                    onHover={() => hover(row.id)}
                  />
                </li>
              ))}
            </ul>
            {/* The message gets another post here too (CON-639). */}
            {adaptOriginal && (
              <button
                type="button"
                onClick={adaptOriginal}
                className="flex h-10 w-full items-center gap-2 px-4 text-sm text-secondary-foreground outline-none hover:bg-secondary hover:text-foreground focus-visible:bg-secondary"
              >
                <PlusIcon aria-hidden className="size-3.5" />
                <span>{t('posts.adaptations.section.adapt')}</span>
                <KeyCap size="sm">a</KeyCap>
              </button>
            )}
          </>
        )}
      </div>

      <div className="flex h-11 shrink-0 items-center gap-4 border-t border-border px-4 text-xs text-tertiary-foreground">
        <span className="flex items-center gap-1.5">
          <KeyCap size="sm">{`${cap('ArrowUp')}${cap('ArrowDown')}`}</KeyCap>
          {t('calendar.adaptations.peek.move')}
        </span>
        <span className="flex items-center gap-1.5">
          <KeyCap size="sm">{cap('Enter')}</KeyCap>
          {t('calendar.adaptations.open')}
        </span>
        <span className="flex items-center gap-1.5">
          <KeyCap size="sm">{cap('Escape')}</KeyCap>
          {t('calendar.adaptations.peek.close')}
        </span>
      </div>
    </DialogPrimitive.Content>
  )
}

function PeekRowLink({
  row,
  pictures,
  cover,
  onHover,
}: {
  row: PeekRow
  pictures: boolean
  cover: string | undefined
  onHover: () => void
}) {
  const { t, i18n } = useTranslation()
  const platform = usePlatformCatalog().resolve(row.platformId)
  const platformName = platform?.name ?? t('posts.noPlatform')
  // As the hover card says it: a bare weekday and day read "15 Tue" in
  // English, so the month goes with them.
  const when = row.scheduledAt
    ? formatPieceWhen(row.scheduledAt, i18n.language)
    : t('calendar.adaptations.notScheduled')
  const label =
    t('calendar.adaptations.peek.rowLabel', {
      platform: platformName,
      type: row.type,
      status: postStatusLabel(t, row.status),
      when,
    }) + (row.original ? t('calendar.adaptations.peek.originalSuffix') : '')
  return (
    <Link
      to="/campaigns/$campaignId/posts/$postId"
      params={{ campaignId: row.campaignId, postId: row.id }}
      data-peek-row={row.id}
      aria-label={label}
      onPointerEnter={onHover}
      onFocus={onHover}
      className={cn(
        'flex items-center gap-2 px-4 text-xs outline-none transition-colors',
        pictures ? 'h-12' : 'h-10',
        'hover:bg-quaternary focus-visible:bg-quaternary',
      )}
    >
      {pictures &&
        (cover ? (
          <img
            src={cover}
            alt=""
            loading="lazy"
            className="size-8 shrink-0 object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center bg-tertiary text-xs text-tertiary-foreground"
          >
            {t('calendar.adaptations.peek.textTile')}
          </span>
        ))}
      <PostStatusIcon status={row.status} className="size-3.5" />
      <PlatformMark platformId={row.platformId} className="size-3.5" />
      <span className="shrink-0 text-control font-medium text-foreground">
        {platformName}
      </span>
      <span className="min-w-0 truncate text-tertiary-foreground">
        {row.type}
      </span>
      <span className="ml-auto flex shrink-0 items-center gap-2">
        {row.original && <OriginalTag />}
        <span className="tabular-nums text-tertiary-foreground">{when}</span>
      </span>
    </Link>
  )
}
