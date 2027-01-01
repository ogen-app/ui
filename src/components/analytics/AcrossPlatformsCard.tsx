import { useEffect } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowDown01Icon } from '@hugeicons/core-free-icons'
import { Link, useLocation } from '@tanstack/react-router'
import { cn } from '@/lib'
import { counted, formatNumber } from '@/lib/intl'
import { usePieceAnalytics } from '@/hooks/useMessageAnalytics'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { postTypeLabel } from '@/components/campaigns/calendar/pieceCopy'
import { OriginalTag } from '@/components/campaigns/calendar/marks'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Card } from '@/components/ui/card'
import type { PieceStatsPost } from '@/types/analytics'
import type { Post } from '@/types/posts'
import { AgainstUsual, SwingBar } from './AgainstUsual'
import { RankBar } from './charts'
import { formatPercent, platformName } from './format'
import { gapReason, leadSentence } from './messageCopy'
import { Basis, FigureGrid, FigureTile, NotYet } from './shell'

/** Where CON-642's "Open the comparison" lands. */
export const ACROSS_PLATFORMS_ANCHOR = 'across-platforms'

/**
 * "Across platforms" (CON-641): the open post's message measured together,
 * above the post's own "What happened". Where it did best, the counts that
 * mean the same everywhere added up — reactions, comments, shares, link
 * clicks, interactions — and each platform's posts side by side, because who
 * saw a post is counted differently everywhere and is never added up.
 *
 * Shown only while another post of the message has gone out: with this one
 * the only post published, it would repeat "What happened". Drawn as 7.1-A
 * draws it (CON-675): the lead at the headline's size, the sub-heads in small
 * capitals, bars under the rates, the open post's row tinted.
 */
export function AcrossPlatformsCard({
  post,
  campaignId,
}: {
  post: Post
  campaignId: string
}) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  const catalog = usePlatformCatalog()
  const piece = post.piece
  const published = (piece?.members ?? []).filter(
    (m) => m.status === 'published',
  )
  const shows = published.some((m) => m.post_id !== post.id)
  const read = usePieceAnalytics(piece, shows, {
    postId: post.id,
    campaignId,
  })
  // "Open the comparison" from the assistant (CON-642) lands here by the
  // address's hash: the card loads after the screen, so it scrolls itself
  // into view once it has something to show — and again when the link is
  // followed with the screen already open.
  const { hash } = useLocation()
  const landed = hash === ACROSS_PLATFORMS_ANCHOR
  const drawn = !!read.data || read.isError || (!!piece && !shows && landed)
  useEffect(() => {
    if (hash === ACROSS_PLATFORMS_ANCHOR && drawn)
      document
        .getElementById(ACROSS_PLATFORMS_ANCHOR)
        ?.scrollIntoView({ block: 'start' })
  }, [hash, drawn])

  if (!piece) return null
  // "Open the comparison" from the assistant is offered for any post of a
  // message (CON-676); with no other post out yet there is nothing to set
  // side by side, and the card says so rather than be a link to nothing.
  if (!shows)
    return landed ? (
      <Card id={ACROSS_PLATFORMS_ANCHOR} title={t('analytics.across.title')}>
        <p className="text-sm">{t('analytics.across.othersNotOut')}</p>
      </Card>
    ) : null
  // Nothing to say yet, or nothing measured: the post's own section explains
  // its state, and a set gone meanwhile is simply no longer one.
  if (read.isPending || read.isUnavailable || read.isEmpty || read.gone)
    return null

  const title = t('analytics.across.title')
  // A label, not a control: every post is measured since it went out.
  const since = (count: number) => (
    <span className="inline-flex items-center gap-1">
      {t('analytics.across.since', counted(count, locale))}
      <HugeiconsIcon icon={ArrowDown01Icon} size={16} aria-hidden />
    </span>
  )
  if (read.isError || !read.data)
    return (
      <Card id={ACROSS_PLATFORMS_ANCHOR} title={title}>
        <NotYet title={t('analytics.across.failedTitle')}>
          {t('analytics.across.failedBody')}
        </NotYet>
      </Card>
    )

  const stats = read.data
  const posts = stats.posts ?? []
  const qualifier = t(
    'analytics.across.qualifier',
    counted(posts.length, locale),
  )
  if (posts.every((p) => p.metrics_state === 'awaiting_platform'))
    return (
      <Card
        id={ACROSS_PLATFORMS_ANCHOR}
        title={title}
        qualifier={qualifier}
        aside={since(posts.length)}
      >
        <p className="text-sm">{t('analytics.across.allWaiting')}</p>
      </Card>
    )

  // A platform carrying two of the message's accounts names each by account.
  const shared = (p: PieceStatsPost) =>
    posts.some(
      (o) =>
        o.platform_id === p.platform_id &&
        o.social_account_id !== p.social_account_id,
    )
  const platformOf = (p: PieceStatsPost) =>
    platformName(catalog.resolve(p.platform_id), t('posts.noPlatform'))
  const accountOf = (p: PieceStatsPost) => {
    const account = catalog.account(p.social_account_id)
    return account ? account.display_name || account.username : undefined
  }
  const named = (p: PieceStatsPost) => {
    const account = shared(p) ? accountOf(p) : undefined
    return account
      ? t('analytics.across.platformAccount', {
          platform: platformOf(p),
          account,
        })
      : platformOf(p)
  }

  const best = posts.find((p) => p.post_id === stats.best_post_id)
  const lead = best
    ? leadSentence(t, best, named(best), platformOf(best), locale)
    : null
  const readyRows = posts.filter((p) => p.metrics_state === 'ready')
  const ready = readyRows.length
  const unpublished = piece.members.length - published.length
  const { totals } = stats
  // What the bars are scaled to: the table's highest rate, and its largest
  // swing from usual either way.
  const topRate = Math.max(0, ...readyRows.map((p) => p.engagement_rate ?? 0))
  const maxSwing = Math.max(
    0,
    ...readyRows.map((p) =>
      p.against_typical === null ? 0 : Math.abs(p.against_typical - 1),
    ),
  )

  return (
    <Card
      id={ACROSS_PLATFORMS_ANCHOR}
      title={title}
      qualifier={qualifier}
      aside={since(posts.length)}
    >
      <div className="flex flex-col gap-5">
        {lead && (
          <p className="font-display text-xl text-foreground">
            <Trans
              i18nKey={lead.key}
              values={lead.values}
              count={
                typeof lead.values.count === 'number'
                  ? lead.values.count
                  : undefined
              }
              components={{ b: <b className="font-semibold" /> }}
            />
          </p>
        )}

        <section className="flex flex-col gap-2">
          <h3 className={SUBHEAD}>
            {t('analytics.across.addedUp', counted(ready, locale))}
          </h3>
          <FigureGrid min="7rem">
            <Figure
              label={t('analytics.measures.interactions.label')}
              value={totals.interactions}
              note={t('analytics.across.interactionsHint')}
            />
            <Figure
              label={t('analytics.across.reactions')}
              value={totals.reactions}
            />
            <Figure
              label={t('analytics.across.comments')}
              value={totals.comments}
            />
            <Figure
              label={t('analytics.across.shares')}
              value={totals.shares}
            />
            <Figure
              label={t('analytics.across.linkClicks')}
              value={totals.link_clicks}
            />
          </FigureGrid>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className={SUBHEAD}>{t('analytics.across.sideBySide')}</h3>
          {/* Wide tables scroll inside the card; the page never does. */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-sm">
              <caption className="sr-only">{title}</caption>
              <thead>
                <tr className="border-b border-border text-left text-xs text-secondary-foreground">
                  <th scope="col" className="py-2 pr-3 pl-2 font-normal">
                    {t('analytics.across.col.post')}
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-normal">
                    {t('analytics.across.col.seenBy')}
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-normal">
                    {t('analytics.across.col.interactions')}
                  </th>
                  <th scope="col" className="py-2 pr-3 pl-3 font-normal">
                    {t('analytics.across.col.rate')}
                  </th>
                  <th scope="col" className="py-2 pr-3 font-normal">
                    {t('analytics.across.col.against')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {posts.map((p) => (
                  <Row
                    key={p.post_id}
                    row={p}
                    name={named(p)}
                    platform={platformOf(p)}
                    accountName={accountOf(p)}
                    type={postTypeLabel(t, catalog.resolve(p.platform_id), {
                      platform_post_type:
                        piece.members.find((m) => m.post_id === p.post_id)
                          ?.post_type ?? '',
                      thread_segments: [],
                    })}
                    current={p.post_id === post.id}
                    campaignId={campaignId}
                    topRate={topRate}
                    maxSwing={maxSwing}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <Basis>
          {t('analytics.across.footnote')}
          {unpublished > 0 &&
            ` ${t('analytics.across.notOutYet', counted(unpublished, locale))}`}
        </Basis>
      </div>
    </Card>
  )
}

/** The card's sub-heads, in small grey capitals; the words stay sentence case. */
const SUBHEAD =
  'text-xs font-medium tracking-wide text-secondary-foreground uppercase'

/** One summed count. A zero is "0": a total is never hidden. */
function Figure({
  label,
  value,
  note,
}: {
  label: string
  value: number
  note?: string
}) {
  const { i18n } = useTranslation()
  return (
    <FigureTile>
      <span className="text-xs text-secondary-foreground">{label}</span>
      <span className="font-display text-2xl leading-none font-medium tabular-nums">
        {formatNumber(value, {}, i18n.language)}
      </span>
      {note && <span className="text-xs text-tertiary-foreground">{note}</span>}
    </FigureTile>
  )
}

/** One published post of the message, its own figures beside the others'. */
function Row({
  row,
  name,
  platform,
  accountName,
  type,
  current,
  campaignId,
  topRate,
  maxSwing,
}: {
  row: PieceStatsPost
  /** The platform, with its account where the message has two there. */
  name: string
  platform: string
  accountName?: string
  type: string
  current: boolean
  campaignId: string
  /** The table's highest rate, the rate bars' full width. */
  topRate: number
  /** The table's largest swing from usual, the swing bars' half-width. */
  maxSwing: number
}) {
  const { t, i18n } = useTranslation()
  const catalog = usePlatformCatalog()
  const account = catalog.account(row.social_account_id)
  const label = (
    <span className="flex min-w-0 items-center gap-2">
      <AccountAvatar
        src={account?.avatar_url}
        name={accountName ?? platform}
        platform={catalog.resolve(row.platform_id)}
        size="sm"
      />
      <span className="truncate">
        {t('analytics.across.kind', { platform: name, type })}
      </span>
      {row.is_original && <OriginalTag />}
      {/* The tint says it on screen; this says it to a reader. */}
      {current && (
        <span className="sr-only">{t('analytics.across.thisPost')}</span>
      )}
    </span>
  )
  const figures =
    row.metrics_state === 'ready' ? (
      <>
        <td className="py-2.5 pr-3 text-right tabular-nums">
          {row.seen_by ? (
            <>
              {formatNumber(row.seen_by.value, {}, i18n.language)}{' '}
              <span className="text-tertiary-foreground">
                {t(
                  `analytics.across.seenBy.${row.seen_by.metric}`,
                  counted(row.seen_by.value, i18n.language),
                )}
              </span>
            </>
          ) : (
            <span className="text-tertiary-foreground">—</span>
          )}
        </td>
        <td className="py-2.5 pr-3 text-right tabular-nums">
          {row.interactions === null
            ? '—'
            : formatNumber(row.interactions, {}, i18n.language)}
        </td>
        <td className="py-2.5 pr-3 pl-3 tabular-nums">
          {row.engagement_rate === null ? (
            <span
              title={t('analytics.across.noRate', { platform })}
              className="text-tertiary-foreground"
            >
              —
            </span>
          ) : (
            <span className="flex flex-col gap-1">
              {formatPercent(t, row.engagement_rate)}
              <RankBar
                fraction={topRate > 0 ? row.engagement_rate / topRate : 0}
              />
            </span>
          )}
        </td>
        <td className="py-2.5 pr-3">
          <span className="flex flex-col gap-1">
            <AgainstUsual
              multiple={row.against_typical}
              direction={row.direction}
              reason={gapReason(t, row, platform)}
            />
            {row.against_typical !== null && row.direction && (
              <SwingBar multiple={row.against_typical} maxSwing={maxSwing} />
            )}
          </span>
        </td>
      </>
    ) : (
      // Waiting or untracked: one quiet line, never a row of zeros.
      <td
        colSpan={4}
        className="py-2.5 pr-3 text-right text-xs text-tertiary-foreground"
      >
        {gapReason(t, row, platform)}
      </td>
    )
  return (
    <tr
      className={cn(
        'border-b border-border last:border-0',
        // The open post, tinted across the row (7.1-A), the one that isn't a
        // link.
        current && 'bg-accent/10',
      )}
    >
      <th scope="row" className="py-2.5 pr-3 pl-2 text-left font-normal">
        {current ? (
          label
        ) : (
          <Link
            to="/campaigns/$campaignId/posts/$postId"
            params={{ campaignId, postId: row.post_id }}
            className="hover:underline"
          >
            {label}
          </Link>
        )}
      </th>
      {figures}
    </tr>
  )
}
