import { memo, useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Link } from '@tanstack/react-router'
import type { SortingState } from '@tanstack/react-table'
import { TrashIcon } from '@phosphor-icons/react'
import { DEFAULT_POSTS_SORT } from '@/hooks/usePostsTableSort'
import { VirtualTable } from '../VirtualTable'
import { TextCell } from '../TableCells'
import { AccountCell } from './AccountCell'
import type { ColumnConfig, TableGroup } from '../types'
import type { Post } from '@/types/posts'
import { DELETABLE_STATUSES } from '@/types/posts'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { LIST_OPEN } from '@/hooks/useListKeys'
import { formatTitle } from '@/lib'
import { formatDate as formatLocaleDate } from '@/lib/intl'
import { postStatusLabel } from '@/lib/postStatusLabel'
import { contentFormat, contentFormatLabel } from '@/lib/contentFormats'
import { useFeatureFlag } from '@/config/featureFlags'
import { SeriesMark } from '@/components/series/SeriesMark'
import { LanguageTag } from '@/components/language/LanguageTag'
import { useCampaign } from '@/hooks/useCampaigns'
import { PostWarningsMark } from '@/components/campaigns/postsList/PostWarningsMark'
import { usePostWarnings } from '@/hooks/usePostWarnings'
import { counted } from '@/lib/intl'
import { POST_STATUSES, type PostGrouping } from '@/lib/postFilter'
import {
  foldPosts,
  isLone,
  rowWeight,
  sharedFormat,
  type Fold,
  type PostRow as FoldedRow,
} from '@/lib/postFold'
import { FoldPlatforms, FoldTitle, LoneMark, MemberTitle } from './foldCells'
import { foldDates, foldStatusLine, formatFoldDates } from './foldText'

/**
 * A row of the table: a post, a folded row standing for a message's posts
 * (`fold`), or — under an open one — one of those posts (`memberOf`).
 */
type PostRow = FoldedRow & { memberOf?: Fold } & Record<string, unknown>

/** Stable identity for "no row open". */
const NONE_OPEN: ReadonlySet<string> = new Set()

/** A folded row's caret, inside a row. */
const caretOf = (row: HTMLElement) =>
  row.querySelector<HTMLElement>('[data-fold-toggle]')

/**
 * → and ← on the rows (CON-640): a folded row opens and closes, staying where
 * it is; a post under one goes back up to it. Any other row passes them on.
 */
const FOLD_KEYS = {
  'list.expand': (row: HTMLElement) => {
    const caret = caretOf(row)
    if (!caret) return false
    if (caret.getAttribute('aria-expanded') !== 'true') caret.click()
    return row
  },
  'list.collapse': (row: HTMLElement) => {
    const caret = caretOf(row)
    if (caret) {
      if (caret.getAttribute('aria-expanded') === 'true') caret.click()
      return row
    }
    if (!row.querySelector('[data-fold-member]')) return false
    for (
      let at = row.previousElementSibling;
      at;
      at = at.previousElementSibling
    )
      if (at instanceof HTMLElement && caretOf(at)) return at
    return false
  },
}

/** A row's id, and its key among the open ones: a folded row's is its message's. */
const rowIdOf = (row: PostRow) =>
  row.fold ? `fold:${row.fold.pieceId}` : row.id

type PostsTableProps = {
  posts: Post[]
  /**
   * The campaign the rows belong to, or `null` on the workspace's list, where
   * they come from every campaign. That null adds a Campaign column and makes
   * each row answer to its own campaign — the link to the post, and what it is
   * checked against for being outside its campaign's platforms.
   */
  campaignId: string | null
  onDelete: (id: string) => void
  /**
   * A row's warning mark was pressed: open the drawer listing that post's
   * warnings. `warningsOpenFor` is the post it is open for, so its mark reads
   * as pressed.
   */
  onShowWarnings: (postId: string) => void
  warningsOpenFor?: string | null
  loading?: boolean
  /** Ids currently ticked. Omitted entirely turns the select column off. */
  selectedIds?: Set<string>
  /**
   * The header box's name while it would tick: the match it ticks, counted
   * (CON-486). Defaults to plain "Select all posts".
   */
  selectAllLabel?: string
  onToggleRow?: (id: string) => void
  /**
   * Ticks every one of `ids`, or clears them all (`tick` false) — a folded
   * row's box, which stands for its posts. Required with `onToggleRow`.
   */
  onToggleRows?: (ids: readonly string[], tick: boolean) => void
  /** Ticks every row, or clears them all when none are missing. */
  onToggleAll?: () => void
  /** Esc's first job while something is ticked (the list keys). */
  onClearSelection?: () => void
  /**
   * The order to render in, and where a header click reports to. Supplied
   * together by a caller that persists the choice (`usePostsTableSort`);
   * omitted, the table keeps its own order starting from the schedule date.
   */
  sorting?: SortingState
  onSortingChange?: (next: SortingState) => void
  /**
   * Rows under a head per status, in the order a post moves through them, or
   * per campaign, by name. Omitted or `none`, one run of rows.
   */
  grouping?: PostGrouping
  /**
   * Each original and its adaptations — as many as the rows hold — as one
   * row until it is opened (CON-640). Off, every post is its own row, and a
   * post in a message carries a mark after its title.
   */
  folding?: boolean
  /**
   * What the open rows were opened under, typically the filter: a new value
   * closes them all, as does turning folding off and on.
   */
  foldScope?: string
}

/**
 * The date both date columns show and sort by: when the post is meant to go
 * out, or — for a published post that never had a slot, published straight
 * away — when it went out. The calendar places it the same way
 * (`PostCard`). Without the fallback a published post read "Not scheduled",
 * which is true of the field and meaningless about the post.
 */
function rowDate(row: Post): string | null {
  return (
    row.scheduled_at ?? (row.status === 'published' ? row.published_at : null)
  )
}

/** What a date cell says when `rowDate` has nothing. */
function noDate(row: Post, t: TFunction): string {
  // A published post with no date on record is not waiting to be scheduled.
  return row.status === 'published'
    ? t('postsTable.dateNotRecorded')
    : t('postsTable.notSet')
}

function formatDate(row: Post, t: TFunction, locale: string): string {
  return (
    formatLocaleDate(
      rowDate(row),
      { year: 'numeric', month: 'short', day: 'numeric' },
      locale,
    ) ?? noDate(row, t)
  )
}

/**
 * The same date as the column beside it, in the terms a person would use out
 * loud. Whole days apart, not hours: "Tomorrow" has to mean the next calendar
 * day whether the post goes out at 00:30 or 23:30.
 */
function formatRelativeDate(row: Post, t: TFunction): string {
  const dateStr = rowDate(row)
  return dateStr ? relativeDay(dateStr, t) : noDate(row, t)
}

function relativeDay(dateStr: string, t: TFunction): string {
  const now = new Date()
  const date = new Date(dateStr)
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  )
  const startOfTarget = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  )
  const diffDays = Math.round(
    (startOfTarget.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24),
  )

  if (diffDays === 0) return t('postsTable.today')
  if (diffDays === 1) return t('postsTable.tomorrow')
  if (diffDays === -1) return t('postsTable.yesterday')
  if (diffDays > 1) return t('postsTable.inDays', { count: diffDays })
  return t('postsTable.daysAgo', { count: Math.abs(diffDays) })
}

/** The Publish date cell: a folded row's is the span of its posts' dates. */
function dateCell(row: PostRow, t: TFunction, locale: string): string {
  if (!row.fold) return formatDate(row, t, locale)
  const dates = foldDates(row.fold, rowDate)
  return dates ? formatFoldDates(dates, locale) : t('postsTable.notSet')
}

/** The When cell: a folded row's counts to its earliest dated post. */
function whenCell(row: PostRow, t: TFunction): string {
  if (!row.fold) return formatRelativeDate(row, t)
  const dates = foldDates(row.fold, rowDate)
  return dates ? relativeDay(dates.first, t) : t('postsTable.notSet')
}

/**
 * A row's group head: its status, in the order a post moves through them, or
 * its campaign, by name.
 */
function groupOfFor(
  grouping: PostGrouping,
  t: TFunction,
): ((row: PostRow) => TableGroup) | undefined {
  if (grouping === 'status')
    return (row) => ({
      key: row.status,
      label: postStatusLabel(t, row.status),
      rank: POST_STATUSES.indexOf(row.status),
    })
  if (grouping === 'campaign')
    return (row) => ({
      key: row.campaign_id,
      label: row.campaign?.name ?? '',
      rank: 0,
    })
  return undefined
}

function PostsTableComponent({
  posts,
  campaignId,
  onDelete,
  onShowWarnings,
  warningsOpenFor = null,
  loading = false,
  selectedIds,
  selectAllLabel,
  onToggleRow,
  onToggleRows,
  onToggleAll,
  onClearSelection,
  sorting,
  onSortingChange,
  grouping = 'none',
  folding = false,
  foldScope = '',
}: PostsTableProps) {
  const rows = useMemo(
    () => foldPosts(posts, folding) as PostRow[],
    [posts, folding],
  )
  // The posts under each folded row, marked as such for their cells.
  const membersOf = useMemo(() => {
    const out = new Map<string, PostRow[]>()
    for (const row of rows)
      if (row.fold)
        out.set(
          row.fold.pieceId,
          row.fold.members.map(
            (m) => ({ ...m, memberOf: row.fold }) as PostRow,
          ),
        )
    return out
  }, [rows])

  // Which folded rows are open: in memory, and all closed again under a new
  // filter or a switch of folding. A row whose message has since gone just
  // isn't drawn.
  const scope = `${folding}:${foldScope}`
  const [opened, setOpened] = useState({ scope, ids: NONE_OPEN })
  const expanded = opened.scope === scope ? opened.ids : NONE_OPEN
  const toggleOpen = useCallback(
    (id: string, open?: boolean) =>
      setOpened((prev) => {
        const ids = new Set(prev.scope === scope ? prev.ids : NONE_OPEN)
        if (open ?? !ids.has(id)) ids.add(id)
        else ids.delete(id)
        return { scope, ids }
      }),
    [scope],
  )
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  const formats = useFeatureFlag('content-formats')
  const warningsOf = usePostWarnings(campaignId)
  // The language a row is tagged against: its own campaign's where the row
  // carries it, else the list's campaign — read once, from the cache.
  const listCampaignLanguage = useCampaign(campaignId ?? '').data?.language

  const selectable =
    !!selectedIds && !!onToggleRow && !!onToggleRows && !!onToggleAll
  // Against the rows on screen, not against the whole selection: the header
  // answers "is everything here ticked?", and a stale id from a deleted post
  // must not make it claim otherwise.
  const visibleSelected = useMemo(
    () => (selectedIds ? posts.filter((p) => selectedIds.has(p.id)).length : 0),
    [posts, selectedIds],
  )

  const columnConfigs = useMemo<ColumnConfig<PostRow>[]>(
    () => [
      ...(selectable
        ? [
            {
              id: 'select',
              header: () => (
                <div className="flex h-full items-center justify-center">
                  <Checkbox
                    checked={
                      visibleSelected === 0
                        ? false
                        : visibleSelected === posts.length
                          ? true
                          : 'indeterminate'
                    }
                    onCheckedChange={onToggleAll}
                    aria-label={
                      visibleSelected === posts.length
                        ? t('postsTable.clearSelection')
                        : (selectAllLabel ?? t('postsTable.selectAll'))
                    }
                  />
                </div>
              ),
              size: 44,
              minSize: 44,
              sortable: false,
              isControl: true,
              cell: (_value: unknown, row: PostRow) => {
                // A folded row's box stands for its posts: ticked when every
                // one is, partly when some are.
                const ids = row.fold?.members.map((m) => m.id) ?? [row.id]
                const ticked = ids.filter((id) => selectedIds!.has(id)).length
                return (
                  <div className="h-[34px] border-b-2 border-background px-3 flex items-center justify-center">
                    <Checkbox
                      checked={
                        ticked === 0
                          ? false
                          : ticked === ids.length
                            ? true
                            : 'indeterminate'
                      }
                      onCheckedChange={() =>
                        row.fold
                          ? onToggleRows!(ids, ticked !== ids.length)
                          : onToggleRow!(row.id)
                      }
                      aria-label={t(
                        row.fold
                          ? 'postsTable.fold.select'
                          : 'postsTable.selectPost',
                        { title: formatTitle(row.title) },
                      )}
                    />
                  </div>
                )
              },
            } satisfies ColumnConfig<PostRow>,
          ]
        : []),
      {
        id: 'title',
        accessorKey: 'title',
        header: t('postsTable.columnTitle'),
        isAutoSize: true,
        // What it keeps when the page is too narrow for every column — the
        // warnings drawer open, say — and the table scrolls sideways instead:
        // without it the title falls to the 50px default and reads as nothing.
        minSize: 240,
        cell: (_value, row) => {
          if (row.fold)
            return (
              <FoldTitle
                fold={row.fold}
                open={expanded.has(rowIdOf(row))}
                onToggle={() => toggleOpen(rowIdOf(row))}
                campaignLanguage={listCampaignLanguage}
              />
            )
          if (row.memberOf)
            return (
              <MemberTitle
                post={row}
                fold={row.memberOf}
                campaignLanguage={listCampaignLanguage}
              />
            )
          const displayTitle = formatTitle(row.title)
          return (
            <Link
              // What Enter opens from the row (the list keys).
              {...LIST_OPEN}
              to="/campaigns/$campaignId/posts/$postId"
              params={{ campaignId: row.campaign_id, postId: row.id }}
              className="flex h-[34px] items-center gap-2 border-b-2 border-background px-3 leading-8 hover:underline"
            >
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <TextCell value={displayTitle} className="min-w-0 truncate" />
                {isLone(row) && <LoneMark post={row} />}
              </span>
              <LanguageTag
                language={row.language}
                campaignLanguage={
                  row.campaign?.language ?? listCampaignLanguage
                }
              />
            </Link>
          )
        },
      },
      {
        // Only on the workspace's list (see `activeColumns`). The name leads to
        // that campaign's own list: the same posts with the filter applied.
        id: 'campaign',
        accessorFn: (row) => row.campaign?.name ?? '',
        header: t('postsTable.columnCampaign'),
        size: 200,
        minSize: 140,
        cell: (_value, row) => (
          <Link
            to="/campaigns/$campaignId/list"
            params={{ campaignId: row.campaign_id }}
            className="block h-[34px] border-b-2 border-background px-3 leading-8 hover:underline"
          >
            <TextCell value={row.campaign?.name ?? ''} />
          </Link>
        ),
      },
      {
        id: 'status',
        accessorKey: 'status',
        header: t('postsTable.columnStatus'),
        size: 170,
        minSize: 130,
        cell: (_value, row) => (
          <div className="h-[34px] border-b-2 border-background px-3 leading-8">
            <TextCell
              value={
                row.fold
                  ? foldStatusLine(t, row.fold, locale)
                  : postStatusLabel(t, row.status)
              }
            />
          </div>
        ),
      },
      {
        // The mark alone (`PostWarningsMark`): what is wrong is said in the
        // drawer it opens, so the row stays one line however much is wrong.
        // Read off the list payload only — see `lib/postWarnings`.
        id: 'warnings',
        accessorFn: (row) => warningsOf(row).length,
        header: t('postsTable.columnWarnings'),
        size: 110,
        minSize: 90,
        sortable: false,
        cell: (_value, row) => {
          if (row.fold) {
            // The posts with something wrong, counted; their own rows say
            // what, so the mark opens the row rather than the drawer.
            const each = row.fold.members
              .map(warningsOf)
              .filter((w) => w.length)
            return (
              <div className="flex h-[34px] items-center border-b-2 border-background px-3">
                <PostWarningsMark
                  warnings={each.flat()}
                  pressed={false}
                  label={t(
                    'postsTable.fold.warnings',
                    counted(each.length, locale),
                  )}
                  onPress={() => toggleOpen(rowIdOf(row), true)}
                />
              </div>
            )
          }
          const warnings = warningsOf(row)
          return (
            <div className="flex h-[34px] items-center border-b-2 border-background px-3">
              <PostWarningsMark
                warnings={warnings}
                pressed={warningsOpenFor === row.id}
                label={t('postsTable.warnings.open', {
                  ...counted(warnings.length, locale),
                  title: formatTitle(row.title),
                })}
                onPress={() => onShowWarnings(row.id)}
              />
            </div>
          )
        },
      },
      {
        // Names the account, badged with its network (CON-550). The id, the
        // sort and the grouping stay the platform's: they are the server's,
        // and a network is what the accounts on it are ordered by.
        id: 'platform',
        accessorFn: (row) => row.platform?.name ?? t('posts.noPlatform'),
        header: t('postsTable.columnAccount'),
        size: 190,
        minSize: 140,
        cell: (_value, row) =>
          row.fold ? (
            <FoldPlatforms fold={row.fold} />
          ) : row.platform ? (
            <div className="flex h-[34px] items-center border-b-2 border-background px-3">
              <AccountCell post={row} />
            </div>
          ) : (
            <div className="h-[34px] border-b-2 border-background px-3 leading-8">
              <span className="table-text text-tertiary-foreground">
                {t('posts.noPlatform')}
              </span>
            </div>
          ),
      },
      {
        id: 'format',
        // Unset sorts last in both directions, for the reason the date column
        // gives — "no format" is not the first format alphabetically.
        accessorFn: (row) =>
          contentFormat(row.content_format)
            ? contentFormatLabel(t, row.content_format)
            : undefined,
        sortUndefined: 'last',
        header: t('postsTable.columnFormat'),
        size: 140,
        minSize: 110,
        cell: (_value, row) => {
          // A folded row's posts share theirs, or say they don't.
          const format = row.fold
            ? sharedFormat(row.fold.members)
            : row.content_format
          return format !== 'mixed' && contentFormat(format) ? (
            <div className="h-[34px] border-b-2 border-background px-3 leading-8">
              <TextCell value={contentFormatLabel(t, format)} />
            </div>
          ) : (
            <div className="h-[34px] border-b-2 border-background px-3 leading-8">
              <span className="table-text text-tertiary-foreground">
                {format === 'mixed'
                  ? t('postsTable.fold.formatsMixed')
                  : t('formats.none')}
              </span>
            </div>
          )
        },
      },
      {
        id: 'series',
        // By id, which keeps a series' posts together; none sorts last.
        accessorFn: (row) => row.series_id ?? undefined,
        sortUndefined: 'last',
        header: t('postsTable.columnSeries'),
        size: 160,
        minSize: 110,
        cell: (_value, row) => (
          <div className="flex h-[34px] items-center border-b-2 border-background px-3 text-sm text-secondary-foreground">
            <SeriesMark seriesId={row.series_id} />
          </div>
        ),
      },
      {
        id: 'scheduled_at',
        // `null` becomes `undefined` so `sortUndefined` can take it: an
        // unscheduled post belongs at the bottom in both directions, not at
        // the top of an ascending sort as the epoch-adjacent value it would
        // otherwise compare as.
        accessorFn: (row) => rowDate(row) ?? undefined,
        sortUndefined: 'last',
        header: t('postsTable.columnPublishDate'),
        size: 160,
        minSize: 130,
        cell: (_value, row) => (
          <div className="h-[34px] border-b-2 border-background px-3 leading-8">
            <TextCell value={dateCell(row, t, locale)} />
          </div>
        ),
      },
      {
        id: 'relative_time',
        accessorFn: (row) => rowDate(row) ?? undefined,
        sortUndefined: 'last',
        header: t('postsTable.columnWhen'),
        size: 140,
        minSize: 110,
        cell: (_value, row) => (
          <div className="h-[34px] border-b-2 border-background px-3 leading-8">
            <TextCell value={whenCell(row, t)} />
          </div>
        ),
      },
      {
        id: 'actions',
        header: '',
        size: 60,
        minSize: 60,
        sortable: false,
        isControl: true,
        cell: (_value, row) => {
          // Delete is per post: a folded row has none of its own.
          const canDelete = !row.fold && DELETABLE_STATUSES.includes(row.status)
          if (!canDelete)
            return <div className="h-[34px] border-b-2 border-background" />
          return (
            <div className="h-[34px] border-b-2 border-background px-3 flex items-center justify-center">
              <Button
                variant="ghost"
                size="xsIcon"
                onClick={(e) => {
                  e.stopPropagation()
                  onDelete(row.id)
                }}
              >
                <TrashIcon className="size-4 text-tertiary-foreground hover:text-destructive" />
              </Button>
            </div>
          )
        },
      },
    ],
    [
      onDelete,
      onShowWarnings,
      warningsOpenFor,
      warningsOf,
      selectable,
      selectedIds,
      selectAllLabel,
      onToggleRow,
      onToggleRows,
      onToggleAll,
      posts,
      visibleSelected,
      expanded,
      toggleOpen,
      locale,
      listCampaignLanguage,
      t,
    ],
  )

  const groupOf = useMemo(() => groupOfFor(grouping, t), [grouping, t])

  const seriesOn = useFeatureFlag('series')
  const withSeries = seriesOn && posts.some((post) => post.series_id)

  const activeColumns = useMemo(
    () => [
      ...(selectable ? ['select'] : []),
      'title',
      ...(campaignId ? [] : ['campaign']),
      'status',
      'warnings',
      'platform',
      ...(formats ? ['format'] : []),
      // Only where some post was made for a series (CON-496): a column empty
      // on every row is noise on a campaign that runs none.
      ...(withSeries ? ['series'] : []),
      'scheduled_at',
      'relative_time',
      'actions',
    ],
    [selectable, formats, campaignId, withSeries],
  )

  const ticked = selectedIds?.size ?? 0
  const listKeys = useMemo(
    () => ({
      selected: ticked,
      onClear: onClearSelection,
      rowActions: FOLD_KEYS,
    }),
    [ticked, onClearSelection],
  )

  const subRowsOf = useCallback(
    (row: PostRow) => (row.fold ? membersOf.get(row.fold.pieceId) : undefined),
    [membersOf],
  )
  // What the filter left out of an open row's message — said, not fetched.
  const subRowsFootOf = useCallback(
    (row: PostRow) =>
      row.fold && row.fold.hidden > 0 ? (
        <span className={selectable ? 'pl-[68px]' : 'pl-6'}>
          {t('postsTable.fold.hidden', counted(row.fold.hidden, locale))}
        </span>
      ) : null,
    [selectable, t, locale],
  )

  return (
    <VirtualTable
      data={rows}
      columnConfigs={columnConfigs}
      activeColumns={activeColumns}
      initialSorting={DEFAULT_POSTS_SORT}
      sorting={sorting}
      onSortingChange={onSortingChange}
      estimatedRowHeight={34}
      overscan={5}
      showFooter={false}
      fillHeight={false}
      loading={loading}
      groupOf={groupOf}
      listKeys={listKeys}
      rowIdOf={rowIdOf}
      subRowsOf={subRowsOf}
      subRowsFootOf={subRowsFootOf}
      expanded={expanded}
      weightOf={rowWeight}
    />
  )
}

export const PostsTable = memo(PostsTableComponent)
