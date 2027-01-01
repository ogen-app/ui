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
import { formatCount, platformName, windowPhrase } from './format'
import { Basis, NotYet } from './shell'

export type PerformersGroup = 'post' | 'message'

/**
 * "Each post | Each message" (CON-641), the Performers card's header control
 * in both modes (7.1-B, CON-675): what a row is, rather than how rows are
 * ranked, so it sits apart from the By picker, which opens the body.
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
    />
  )
}

/**
 * The Performers card by message (CON-641): an original and its adaptations
 * as one row, ranked on their interactions added up — link clicks included,
 * the figure "Across platforms" shows (CON-669) — by the server, which groups
 * and sums (`group=message`). One list, "Top by interactions" (7.1-B): no By
 * picker, since a message ranks on one thing, and no ticks, since "make more
 * like these" is about posts.
 */
export function MessagePerformersView({
  result,
  show,
  narrowedTo = [],
}: {
  result: EnvelopeResult<MessagePerformersBoard>
  /** The Each post | Each message switch, the header's in every state. */
  show: ReactNode
  narrowedTo?: readonly string[]
}) {
  const { t } = useTranslation()
  const { data, isPending, isError, isUnavailable, isEmpty } = result

  // The switch stays while the first answer loads, so a reader can go back.
  if (isPending)
    return (
      <Card title={t('analytics.performers.title')} control={show}>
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
      <Card title={t('analytics.performers.title')} control={show}>
        {withdrawn}
      </Card>
    )

  const rows = data.best ?? []
  const leader = rows[0]?.interactions ?? 0

  return (
    <Card
      title={t('analytics.performers.title')}
      qualifier={windowPhrase(t, data.window, result.dated)}
      control={show}
    >
      <div className="@container flex flex-col">
        <div className="flex items-end gap-3 border-b border-border pb-1.5">
          <h3 className="min-w-0 flex-1 text-sm font-medium">
            {t('analytics.performers.topBy')}
          </h3>
          <span className="w-16 shrink-0 text-xs leading-tight text-tertiary-foreground @md:w-24 @lg:w-36">
            {t('analytics.measures.interactions.label')}
          </span>
          <span className="hidden w-20 shrink-0 text-right text-xs text-tertiary-foreground @md:block">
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
      <Basis>{t('analytics.performers.messageNote')}</Basis>
    </Card>
  )
}

/**
 * A message: its platforms, where it did best, its posts' interactions added
 * up and the original's date. A message counted from one post is that post:
 * its account's picture, and "LinkedIn · Northwind" (7.1-B) — the server
 * names the account from the post's own where the analytics row has none
 * (CON-669).
 */
function MessageRow({
  row,
  leader,
}: {
  row: MessagePerformerRow
  leader: number
}) {
  const { t, i18n } = useTranslation()
  const catalog = usePlatformCatalog()
  // Each platform once. So one platform is not one post — two LinkedIn
  // accounts are one — and what says a row is one post is the server's
  // `account`, sent only on a message counted from one (CON-658).
  const platforms = row.platforms ?? []
  const nameOf = (id: string) => platformName(catalog.resolve(id), id)
  const single = !!row.account || row.piece_id === null
  const only = platforms[0]
  const members = platforms.map((id) => ({ post_id: id, platform_id: id }))

  const accountName =
    row.account && (row.account.display_name || row.account.username)
  const line = single
    ? [only && nameOf(only), accountName].filter(Boolean).join(' · ')
    : row.best_platform_id
      ? t('analytics.performers.messageLine', {
          ...counted(platforms.length),
          platform: nameOf(row.best_platform_id),
        })
      : formatList(platforms.map(nameOf))

  return (
    <li className="flex items-start gap-3 border-b border-border py-2.5 last:border-0">
      {/* One slot for a picture or five marks, so the titles line up —
          narrower on a narrow card, where the marks drop to the calendar's
          size, so the title keeps its room. */}
      <span className="flex w-14 shrink-0 items-start @md:w-24">
        {single ? (
          <AccountAvatar
            src={row.account?.avatar_url || undefined}
            name={accountName || (only ? nameOf(only) : '')}
            platform={only ? catalog.resolve(only) : undefined}
          />
        ) : (
          <>
            <PlatformStack className="mt-1 @md:hidden" members={members} />
            <PlatformStack
              size="row"
              surface="ring-primary"
              className="hidden @md:flex"
              members={members}
            />
          </>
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

      <div className="flex w-16 shrink-0 flex-col gap-1.5 @md:w-24 @lg:w-36">
        <span className="text-sm tabular-nums">
          {formatCount(t, row.interactions)}
        </span>
        <RankBar
          fraction={leader === 0 ? 0 : Math.max(0, row.interactions) / leader}
          className="w-full"
        />
      </div>

      <div className="hidden w-20 shrink-0 justify-end @md:flex">
        <span className="text-sm">
          {formatDate(
            row.published_at,
            { day: 'numeric', month: 'short' },
            i18n.language,
          ) ?? ''}
        </span>
      </div>
    </li>
  )
}
