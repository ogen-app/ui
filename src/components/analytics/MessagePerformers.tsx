import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { Card } from '@/components/ui/card'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Segmented } from '@/components/ui/segmented'
import { Skeleton } from '@/components/ui/skeleton'
import { PlatformStack } from '@/components/campaigns/calendar/PlatformStack'
import { counted, formatDate, formatList } from '@/lib/intl'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import type { EnvelopeResult } from '@/hooks/useMessageAnalytics'
import type {
  MessagePerformerRow,
  MessagePerformersBoard,
} from '@/types/analytics'
import { RankBar } from './charts'
import { formatCount, windowPhrase } from './format'
import { Basis, NotYet } from './shell'

export type PerformersGroup = 'post' | 'message'

/**
 * "Show: Each post | Each message" (CON-641), at the top of the Performers
 * card's body: what a row is, rather than how rows are ranked, so it sits
 * apart from the card's By picker.
 */
export function PerformersShow({
  value,
  onChange,
}: {
  value: PerformersGroup
  onChange: (next: PerformersGroup) => void
}) {
  const { t } = useTranslation()
  return (
    <Segmented
      size="sm"
      aria-label={t('analytics.performers.show')}
      value={value}
      onChange={onChange}
      options={[
        { value: 'post', label: t('analytics.performers.eachPost') },
        { value: 'message', label: t('analytics.performers.eachMessage') },
      ]}
      className="self-start"
    />
  )
}

/**
 * The Performers card by message (CON-641): an original and its adaptations
 * as one row, ranked on their interactions added up — by the server, which
 * groups and sums (`group=message`). No By picker, since a message ranks on
 * one thing, and no ticks: "make more like these" is about posts.
 */
export function MessagePerformersView({
  result,
  show,
  narrowedTo = [],
}: {
  result: EnvelopeResult<MessagePerformersBoard>
  /** The Each post | Each message switch, kept in every state. */
  show: ReactNode
  narrowedTo?: readonly string[]
}) {
  const { t } = useTranslation()
  const { data, isPending, isError, isUnavailable, isEmpty } = result

  // The switch stays while the first answer loads, so a reader can go back.
  if (isPending)
    return (
      <Card title={t('analytics.performers.title')}>
        {show}
        <Skeleton className="h-64 w-full" />
      </Card>
    )

  const withdrawn = isUnavailable ? (
    <NotYet title={t('analytics.performers.unavailableTitle')}>
      {t('analytics.performers.unavailableBody')}
    </NotYet>
  ) : isEmpty ? (
    narrowedTo.length > 0 ? (
      <NotYet
        title={t('analytics.performers.emptyNarrowedTitle', {
          platforms: formatList([...narrowedTo]),
        })}
      >
        {t('analytics.performers.emptyNarrowedBody')}
      </NotYet>
    ) : (
      <NotYet title={t('analytics.performers.emptyTitle')}>
        {t('analytics.performers.emptyBody')}
      </NotYet>
    )
  ) : isError || !data ? (
    <NotYet title={t('analytics.performers.errorTitle')}>
      {t('analytics.performers.errorBody')}
    </NotYet>
  ) : null

  if (withdrawn || !data)
    return (
      <Card title={t('analytics.performers.title')}>
        {show}
        {withdrawn}
      </Card>
    )

  const best = data.best ?? []
  const worst = data.worst ?? []
  // The post board's rule: two ends only once there are four rows to split.
  const split = worst.length > 0 && best.length + worst.length >= 4
  const leader = best[0]?.engagements ?? 0

  return (
    <Card
      title={t('analytics.performers.title')}
      qualifier={windowPhrase(t, data.window, result.dated)}
    >
      {show}
      {split ? (
        <>
          <MessageList
            heading={t('analytics.performers.best', { count: best.length })}
            rows={best}
            leader={leader}
          />
          <MessageList
            heading={t('analytics.performers.worst', { count: worst.length })}
            rows={worst}
            leader={leader}
          />
        </>
      ) : (
        <MessageList
          heading={t('analytics.performers.all', {
            count: best.length + worst.length,
          })}
          rows={[...best, ...worst]}
          leader={leader}
        />
      )}
      <Basis>{t('analytics.performers.messageNote')}</Basis>
    </Card>
  )
}

/** One end of the window, by message: the post board's columns. */
function MessageList({
  heading,
  rows,
  leader,
}: {
  heading: string
  rows: MessagePerformerRow[]
  leader: number
}) {
  const { t } = useTranslation()
  return (
    <div className="@container flex flex-col">
      <div className="flex items-end gap-3 border-b border-border pb-1.5">
        <h3 className="min-w-0 flex-1 text-sm font-medium">{heading}</h3>
        <span className="w-24 shrink-0 text-right text-xs leading-tight text-tertiary-foreground @lg:w-36">
          {t('analytics.measures.interactions.label')}
        </span>
        <span className="hidden w-28 shrink-0 text-right text-xs text-tertiary-foreground @md:block">
          {t('analytics.performers.publishedColumn')}
        </span>
      </div>
      <ul className="flex flex-col">
        {rows.map((row) => (
          <MessageRow
            key={row.piece_id ?? row.post_id}
            row={row}
            leader={leader}
          />
        ))}
      </ul>
    </div>
  )
}

/**
 * A message: its platforms, where it did best, its posts' interactions added
 * up and the original's date. A message counted from one post is that post,
 * and says what the post board says of it — its account and its reach — which
 * the server sends on exactly those rows (CON-658).
 */
function MessageRow({
  row,
  leader,
}: {
  row: MessagePerformerRow
  leader: number
}) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  // Each platform once. So one platform is not one post — two LinkedIn
  // accounts are one — and what says a row is one post is the server's
  // `account`, sent only on a message counted from one (CON-658). A lone post
  // it has no figures for comes without one, and names its platform.
  const platforms = row.platforms ?? []
  const nameOf = (id: string) => catalog.resolve(id)?.name ?? id
  const single = !!row.account || row.piece_id === null
  const only = platforms[0]

  const accountName =
    row.account && (row.account.display_name || row.account.username)
  const reach =
    row.reach === undefined
      ? undefined
      : row.reach_still_accruing
        ? t('analytics.performers.reachedCounting', {
            reach: formatCount(t, row.reach),
          })
        : t('analytics.performers.reached', {
            reach: formatCount(t, row.reach),
          })

  const line = single
    ? [accountName ?? (only && nameOf(only)), reach].filter(Boolean).join(' · ')
    : row.best_platform_id
      ? t('analytics.performers.messageLine', {
          ...counted(platforms.length),
          platform: nameOf(row.best_platform_id),
        })
      : formatList(platforms.map(nameOf))

  return (
    <li className="flex items-start gap-3 border-b border-border py-2.5 last:border-0">
      {/* Where the post board has a picture, so the titles line up. */}
      <span className="flex size-10 shrink-0 items-center justify-center">
        {row.account ? (
          <AccountAvatar
            src={row.account.avatar_url || undefined}
            name={accountName || ''}
            platform={only ? catalog.resolve(only) : undefined}
          />
        ) : (
          <PlatformStack
            members={platforms.map((id) => ({ post_id: id, platform_id: id }))}
          />
        )}
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link
          to="/campaigns/$campaignId/posts/$postId"
          params={{ campaignId: row.campaign_id, postId: row.post_id }}
          className="min-w-0 truncate text-sm hover:underline"
        >
          {row.title}
        </Link>
        <span className="truncate text-xs text-foreground">{line}</span>
      </div>

      <div className="flex w-24 shrink-0 flex-col items-end gap-1.5 @lg:w-36">
        <span className="text-sm tabular-nums">
          {formatCount(t, row.engagements)}
        </span>
        <RankBar
          fraction={leader === 0 ? 0 : Math.max(0, row.engagements) / leader}
          className="w-full"
        />
      </div>

      <div className="hidden w-28 shrink-0 justify-end @md:flex">
        <span className="text-sm">
          {formatDate(row.published_at, {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }) ?? ''}
        </span>
      </div>
    </li>
  )
}
