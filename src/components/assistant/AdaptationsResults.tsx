import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { ChartBarIcon } from '@phosphor-icons/react'
import { ACROSS_PLATFORMS_ANCHOR } from '@/components/analytics/AcrossPlatformsCard'
import { formatPercent, platformName } from '@/components/analytics/format'
import { signOf, signedPercent } from '@/components/analytics/messageCopy'
import { Button } from '@/components/ui/button'
import { PlatformMark } from '@/components/campaigns/calendar/marks'
import { formatAnchor } from '@/components/campaigns/calendar/date'
import { usePlatformCatalog, type PlatformCatalog } from '@/hooks/usePlatforms'
import { cn } from '@/lib/styles'
import { counted, dayFirst, formatDate, formatList } from '@/lib/intl'
import { getPostTypeLabel } from '@/lib/platformDictionary'
import type { PieceStatsPost } from '@/types/analytics'
import type {
  AdaptationsResults as Results,
  AdaptedPost,
  CarriedOver,
  PieceStatsAnswer,
  ThreadSubject,
} from '@/types/assistant'
import { ResultBlock, ResultRow, TEXT_ACTION_CLASS } from './blocks'
import { useMessageMembers } from './useMessageMembers'

/**
 * The post pack's results on a post and its adaptations (CON-642): the
 * drafts a confirmed adapt made, the adaptations a carry-over updated, and
 * how the post did on every platform. What a run left undone is
 * `OfferOutcome`'s PARTLY DONE, under these — and an adapt run that left any
 * draft unmade is reported there alone, once (CON-676).
 */
export function AdaptationsResults({
  results,
  subject,
}: {
  results: Results
  subject: ThreadSubject | undefined
}) {
  return (
    <>
      {results.made &&
        results.made.posts.length > 0 &&
        results.made.failed.length === 0 && (
          <MadeCard posts={results.made.posts} />
        )}
      {results.carried && results.carried.saved.length > 0 && (
        <CarriedCard carried={results.carried} subject={subject} />
      )}
      {results.stats?.data && (
        <StatsBlock stats={results.stats} subject={subject} />
      )}
    </>
  )
}

/**
 * DONE "Made 3 drafts": a row per draft, linked to its post screen, with its
 * day or "Not scheduled"; then the calendar at the first one's week.
 */
function MadeCard({ posts }: { posts: AdaptedPost[] }) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  const first = posts.find((p) => p.scheduledAt) ?? posts[0]
  return (
    <ResultBlock
      status={t('assistant.answered.done.word')}
      title={t('assistant.adaptations.adapt.made', counted(posts.length))}
    >
      {posts.map((post) => {
        const info = catalog.resolve(post.platformId)
        const name = platformName(info, t('posts.noPlatform'))
        const type = post.postType ? getPostTypeLabel(info, post.postType) : ''
        return (
          <ResultRow key={post.postId} className="flex items-center gap-2.5">
            <PlatformMark platformId={post.platformId} />
            <Link
              to="/campaigns/$campaignId/posts/$postId"
              params={{ campaignId: post.campaignId, postId: post.postId }}
              className="min-w-0 flex-1 truncate text-sm text-foreground hover:underline"
            >
              {type
                ? t('assistant.adaptations.adapt.row', { platform: name, type })
                : name}
            </Link>
            <span className="shrink-0 text-xs text-secondary-foreground">
              {/* "Wed 16 Dec", the day first in English (8.1-A). */}
              {post.scheduledAt
                ? formatDate(
                    post.scheduledAt,
                    { weekday: 'short', day: 'numeric', month: 'short' },
                    dayFirst(),
                  )
                : t('assistant.adaptations.adapt.unscheduled')}
            </span>
          </ResultRow>
        )
      })}
      {first?.campaignId && (
        <ResultRow>
          <Link
            to="/campaigns/$campaignId/calendar/$anchor/$view"
            params={{
              campaignId: first.campaignId,
              anchor: formatAnchor(
                first.scheduledAt ? new Date(first.scheduledAt) : new Date(),
              ),
              view: 'week',
            }}
            className={TEXT_ACTION_CLASS}
          >
            {t('assistant.adaptations.adapt.calendar')}
          </Link>
        </ResultRow>
      )}
    </ResultBlock>
  )
}

/** DONE "Updated 2 posts": a row per adaptation saved, linked, "version saved". */
function CarriedCard({
  carried,
  subject,
}: {
  carried: CarriedOver
  subject: ThreadSubject | undefined
}) {
  const { t } = useTranslation()
  const catalog = usePlatformCatalog()
  const members = useMessageMembers(subject)
  const campaignId = subject?.kind === 'post' ? subject.campaignId : undefined
  return (
    <ResultBlock
      status={t('assistant.answered.done.word')}
      title={t(
        'assistant.adaptations.carry.updated',
        counted(carried.saved.length),
      )}
    >
      {carried.saved.map((saved) => {
        const member = members.get(saved.postId)
        const name = member
          ? platformName(
              catalog.resolve(member.platform_id),
              t('posts.noPlatform'),
            )
          : t('posts.noPlatform')
        return (
          <ResultRow key={saved.postId} className="flex items-center gap-2.5">
            {member && <PlatformMark platformId={member.platform_id} />}
            {campaignId ? (
              <Link
                to="/campaigns/$campaignId/posts/$postId"
                params={{ campaignId, postId: saved.postId }}
                className="min-w-0 flex-1 truncate text-sm text-foreground hover:underline"
              >
                {name}
              </Link>
            ) : (
              <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
            )}
            {saved.versionNumber > 0 && (
              <span className="shrink-0 text-xs text-secondary-foreground">
                {t('assistant.adaptations.carry.versionSaved')}
              </span>
            )}
          </ResultRow>
        )
      })}
    </ResultBlock>
  )
}

/**
 * "How did this post do everywhere?" (CON-642), under the reply's prose, as
 * 8.1-B draws it: no status word and no title, a header row reading
 * "Engagement rate" over the platforms, then each platform's rate and how far
 * it was from its own usual — green for a rise, red for a fall, by the
 * figure's sign, the words for a reader so the colour is never the only cue.
 * Who saw the posts is never added up: a sentence says which platform counts
 * what. "Open the comparison" lands on the post screen's Across platforms
 * card (CON-641), offered whenever the post is in a set.
 */
function StatsBlock({
  stats,
  subject,
}: {
  stats: PieceStatsAnswer
  subject: ThreadSubject | undefined
}) {
  const { t, i18n } = useTranslation()
  const catalog = usePlatformCatalog()
  const posts = stats.data?.posts ?? []
  if (posts.length === 0) return null
  const named = platformNamer(t, catalog, posts)
  const caption = t('assistant.adaptations.stats.word')
  const reach = reachLine(t, catalog, posts)
  const comparable = !!stats.pieceId && subject?.kind === 'post'
  return (
    <div className="flex flex-col gap-3">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-xs text-secondary-foreground">
            <th scope="col" className="py-2 text-left font-normal">
              {t('assistant.adaptations.stats.rate')}
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-normal">
              {t('assistant.adaptations.stats.rateShort')}
            </th>
            <th scope="col" className="py-2 text-right font-normal">
              {t('assistant.adaptations.stats.vsUsual')}
            </th>
          </tr>
        </thead>
        <tbody>
          {posts.map((post) => (
            <tr key={post.post_id} className="border-t border-border">
              <th scope="row" className="py-2.5 text-left font-normal">
                <span className="flex items-center gap-2.5">
                  <PlatformMark platformId={post.platform_id} />
                  <span className="truncate text-foreground">
                    {named(post)}
                  </span>
                </span>
              </th>
              {post.metrics_state === 'ready' ? (
                <>
                  <td className="py-2.5 pr-4 text-right tabular-nums">
                    {post.engagement_rate === null
                      ? '—'
                      : formatPercent(t, post.engagement_rate)}
                  </td>
                  <td className="py-2.5 text-right tabular-nums">
                    <VsUsual post={post} locale={i18n.language} />
                  </td>
                </>
              ) : (
                <td
                  colSpan={2}
                  className="py-2.5 text-right text-xs text-tertiary-foreground"
                >
                  {t('assistant.adaptations.stats.waiting')}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {reach && <p className="text-sm text-foreground">{reach}</p>}
      {comparable && subject?.kind === 'post' && (
        <Button asChild variant="outline" size="sm" className="self-start">
          <Link
            to="/campaigns/$campaignId/posts/$postId"
            params={{ campaignId: subject.campaignId, postId: subject.postId }}
            hash={ACROSS_PLATFORMS_ANCHOR}
          >
            <ChartBarIcon aria-hidden />
            {t('assistant.adaptations.stats.open')}
          </Link>
        </Button>
      )}
    </div>
  )
}

/** "+92%" green, "−10%" red, a zero muted, by the sign; "—" with no multiple. */
function VsUsual({ post, locale }: { post: PieceStatsPost; locale: string }) {
  const { t } = useTranslation()
  const { against_typical: multiple, direction } = post
  if (multiple === null || !direction)
    return <span className="text-tertiary-foreground">—</span>
  const sign = signOf(multiple)
  return (
    <span
      className={cn(
        sign === 'rise'
          ? 'text-positive'
          : sign === 'fall'
            ? 'text-negative'
            : 'text-secondary-foreground',
      )}
    >
      {signedPercent(multiple, locale)}
      <span className="sr-only">
        {t(`assistant.adaptations.stats.usual.${direction}`)}
      </span>
    </span>
  )
}

/** A platform, with its account where two of the message's posts share it. */
function platformNamer(
  t: TFunction,
  catalog: PlatformCatalog,
  posts: PieceStatsPost[],
) {
  return (post: PieceStatsPost) => {
    const name = platformName(
      catalog.resolve(post.platform_id),
      t('posts.noPlatform'),
    )
    const shared = posts.some(
      (o) =>
        o.platform_id === post.platform_id &&
        o.social_account_id !== post.social_account_id,
    )
    const account = catalog.account(post.social_account_id)
    const accountName = account?.display_name || account?.username
    return shared && accountName
      ? t('assistant.adaptations.platformAccount', {
          platform: name,
          account: accountName,
        })
      : name
  }
}

/**
 * "I can't give you one reach figure: LinkedIn and X count impressions,
 * Facebook counts reach, and Threads counts views." — null when every platform
 * counts the same way.
 */
function reachLine(
  t: TFunction,
  catalog: PlatformCatalog,
  posts: PieceStatsPost[],
): string | null {
  const byMetric = new Map<string, string[]>()
  for (const post of posts) {
    if (!post.seen_by) continue
    const info = catalog.resolve(post.platform_id)
    if (!info) continue
    const name = platformName(info, '')
    const names = byMetric.get(post.seen_by.metric) ?? []
    if (!names.includes(name)) names.push(name)
    byMetric.set(post.seen_by.metric, names)
  }
  if (byMetric.size < 2) return null
  const parts = [...byMetric].map(([metric, names]) =>
    t('assistant.adaptations.stats.counts', {
      ...counted(names.length),
      platforms: formatList(names),
      metric: t(
        `assistant.adaptations.stats.metric.${metric as 'impressions' | 'reach' | 'views'}`,
      ),
    }),
  )
  return t('assistant.adaptations.stats.reach', { list: formatList(parts) })
}
