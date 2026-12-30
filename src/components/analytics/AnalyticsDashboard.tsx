import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/components/page-primitives/PageHeader'
import { GridCell, PageGrid } from '@/components/page-primitives/PageGrid'
import { WorkspaceScopeBar } from '@/components/analytics/WorkspaceScopeBar'
import { WorkspaceLearningsView } from '@/components/analytics/WorkspaceLearnings'
import { WorkspaceOverviewView } from '@/components/analytics/WorkspaceOverview'
import {
  PerformerSelection,
  WorkspacePerformersView,
} from '@/components/analytics/WorkspacePerformers'
import {
  MessagePerformersView,
  PerformersShow,
} from '@/components/analytics/MessagePerformers'
import { MessagesGridView } from '@/components/analytics/MessagesGrid'
import {
  useAnalyticsMessagePerformers,
  useAnalyticsMessages,
} from '@/hooks/useMessageAnalytics'
import {
  DEFAULT_OVERVIEW_WINDOW,
  OVERVIEW_WINDOWS,
  useAnalyticsOverview,
} from '@/hooks/useAnalyticsOverview.ts'
import { useAnalyticsPerformers } from '@/hooks/useAnalyticsPerformers.ts'
import { useAnalyticsLearnings } from '@/hooks/useAnalyticsLearnings.ts'
import { DEFAULT_PERFORMER_BASIS } from '@/lib/analyticsPerformersView'
import { DEFAULT_LEARNINGS_METRIC } from '@/lib/analyticsLearningsView'
import { usePlatformViews } from '@/hooks/usePlatforms.ts'
import { connectedAccounts } from '@/lib/platformDictionary.ts'
import { PinterestAccountCards } from '@/components/pinterest/PinterestAccountCards'
import type { LearningsMetric, PerformerSort } from '@/types/analytics'
import { useAssistantPage } from '@/hooks/useAssistantContext'
import { searchPlatforms, type AnalyticsSearch } from '@/lib/analyticsSearch'

/**
 * The analytics dashboard: what happened (CON-237), which posts did it
 * (CON-238), and what holds regardless (CON-239).
 *
 * One dashboard at both levels, because the campaign is a filter over it, and
 * that filter is the switcher's in the bar above: `/analytics` is every
 * campaign, and a campaign's Analytics is the same dashboard with the campaign
 * fixed by its address (`campaign`). The overview and
 * the board narrow to it on the server (`campaign_id`, CON-288); the lessons
 * card is the workspace's either way — the endpoint refuses a campaign — and
 * says so.
 *
 * **Controls in two places, because they are two different kinds of thing.**
 * The platforms and the period are the page's, in its header
 * (`WorkspaceScopeBar` as the header's actions). A card's own control sits in
 * that card's own header: the board chooses what "best" means, the lessons
 * card chooses what it mines on. Putting either up top would claim it governs
 * the page.
 *
 * The period does not quite govern the page either, which is what the cards
 * have to make visible. The first two repeat the window they resolved to in
 * their own headings; the third takes no window at all and says so under its
 * title. A card that quietly ignored the control above it would be the worst
 * of the three options. The platforms, by contrast, reach all three (CON-289)
 * — so no card has to disclaim them.
 *
 * The header is pinned rather than scrolling away, as a list's is: it carries
 * what the page is steered with.
 *
 * **One full-width card, then two halves** (`PageGrid`): what happened is the
 * page's headline and gets the row; the board and the lessons are the two
 * follow-ups and sit side by side under it, stacking on a narrow page in that
 * order. A campaign's adds a full-width row under them: its messages against
 * its platforms (CON-641), which only a campaign has.
 *
 * The period and the platforms are the address (CON-463), so the assistant can
 * set them and a link carries them; the page owns the address and hands it
 * in.
 */
export function AnalyticsDashboard({
  title,
  search,
  onSearchChange,
  campaign,
}: {
  /** The place's name, for the page header the dashboard draws. */
  title: string
  search: AnalyticsSearch
  onSearchChange: (next: AnalyticsSearch) => void
  /** A campaign's Analytics: the campaign the dashboard is narrowed to. */
  campaign?: string
}) {
  const range =
    search.from && search.to ? { from: search.from, to: search.to } : undefined
  const window = search.window ?? DEFAULT_OVERVIEW_WINDOW
  const period = range ?? { window }
  const campaignId = campaign
  // Zernio's wire slugs, which since CON-292 are the one identifier both ends
  // understand: the dictionary that draws the marks is filed under them, and
  // all three reads narrow by them (CON-289). Empty is every platform, and is
  // sent as no parameter at all.
  const selected = searchPlatforms(search)
  const setSelected = (next: string[]) =>
    onSearchChange({
      ...search,
      platform: next.length > 0 ? next.join(',') : undefined,
    })
  const setWindow = (next: string) =>
    onSearchChange({ ...search, window: next, from: undefined, to: undefined })
  // The board's own control, held here because it is a query parameter rather
  // than a view of what is already loaded — the server ranks and sends two
  // clamped ends, so re-ranking is a refetch.
  const [by, setBy] = useState<PerformerSort>(DEFAULT_PERFORMER_BASIS)
  // What a row on the board is, a post or a message (CON-641) — the address's,
  // so a link to the board by message opens it so.
  const byMessage = search.group === 'message'
  const setByMessage = (next: boolean) =>
    onSearchChange({ ...search, group: next ? 'message' : undefined })
  // The lessons card's own, and deliberately not passed the window: that read
  // is all-time and takes no date range at all.
  const [metric, setMetric] = useState<LearningsMetric>(
    DEFAULT_LEARNINGS_METRIC,
  )

  const { t } = useTranslation()
  const views = usePlatformViews()
  const platforms = views.map((view) => ({
    id: view.info.zernioId,
    label: view.info.name,
    accounts: connectedAccounts(view).length,
  }))
  // A platform that shares no numbers with apps (Telegram) is in no figure
  // here, so it is never counted and never a filter (CON-592).
  const silent = new Set(
    views
      .filter((view) => view.platform.analytics_supported === false)
      .map((view) => view.info.zernioId),
  )
  const silentConnected = platforms.some(
    (p) => p.accounts > 0 && silent.has(p.id),
  )

  // What is actually counted: only platforms the bar still draws a mark for.
  // One that lost its last account while chosen, or the only one left
  // connected, has no mark to switch it off with — and a filter nobody can see
  // must not be narrowing the numbers.
  const connected = platforms.filter((p) => p.accounts > 0 && !silent.has(p.id))
  const counted =
    connected.length > 1 ? connected.filter((p) => selected.includes(p.id)) : []
  const slugs = counted.map((p) => p.id)

  // Performers the reader ticked, for "make more like these" (CON-455).
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const performerSelection = useMemo(
    () => ({
      selected: picked,
      toggle: (id: string) =>
        setPicked((prev) => {
          const next = new Set(prev)
          if (!next.delete(id)) next.add(id)
          return next
        }),
    }),
    [picked],
  )

  const overview = useAnalyticsOverview(period, slugs, campaignId)
  const performers = useAnalyticsPerformers(
    period,
    by,
    slugs,
    campaignId,
    !byMessage,
  )
  const messagePerformers = useAnalyticsMessagePerformers(
    period,
    slugs,
    campaignId,
    byMessage,
  )

  // A tick lasts as long as its row is on the board. Another campaign, period,
  // platform or ranking brings other rows, and a tick on a post that isn't
  // among them couldn't be seen or taken off, yet would go with the next turn.
  // The board by message has no ticks, so it clears them.
  const board = performers.isError || byMessage ? undefined : performers.view
  const onBoard = new Set(
    [...(board?.best ?? []), ...(board?.worst ?? [])].map((row) => row.id),
  )
  if ([...picked].some((id) => !onBoard.has(id)))
    setPicked(new Set([...picked].filter((id) => onBoard.has(id))))

  // The assistant reads the period and platforms the overview on screen
  // answered for (CON-451) — the server's resolved dates, never ones worked out
  // here, so "this month" means what the card shows even near midnight UTC —
  // and the performers ticked.
  const answered = overview.range
  const answeredKey = overview.platforms.join(',')
  const answeredCampaign = overview.campaignId
  const answeredPreset = overview.preset
  useAssistantPage(
    useMemo(() => {
      if (!answered && picked.size === 0) return null
      return {
        ...(answered
          ? {
              window: {
                from: answered.from,
                to: answered.to,
                // The picker's span, so the rail names it as the picker does.
                ...(answeredPreset ? { preset: answeredPreset } : {}),
                ...(answeredKey ? { platforms: answeredKey.split(',') } : {}),
                ...(answeredCampaign ? { campaignId: answeredCampaign } : {}),
              },
            }
          : {}),
        ...(picked.size > 0
          ? {
              selection: {
                kind: 'post' as const,
                ids: [...picked],
                count: picked.size,
              },
            }
          : {}),
      }
    }, [answered, answeredKey, answeredCampaign, answeredPreset, picked]),
  )

  const learnings = useAnalyticsLearnings(metric, slugs)
  // A campaign's messages against its platforms (CON-641); off without one.
  const messages = useAnalyticsMessages(period, campaignId)

  // Each card names the platforms *its* answer counted, not the selection: a
  // card holds its last answer while the next is in flight, and the three
  // land at different moments.
  const namesOf = (shown: readonly string[]) =>
    shown.map((slug) => platforms.find((p) => p.id === slug)?.label ?? slug)

  const show = (
    <PerformersShow
      value={byMessage ? 'message' : 'post'}
      onChange={(next) => setByMessage(next === 'message')}
    />
  )

  /*
    What happened, then which posts did it, then what holds whatever the
    period. The order is the order the questions arrive in: the overview's
    five figures provoke exactly one follow-up and the board is it, and only
    once you have seen both is "so what should we do differently" a question
    rather than a slogan. It is last for a second reason — it is the one card
    the period above does not reach, and the reader meets it having already
    used it.
  */
  return (
    <div className="h-0 grow overflow-y-auto flex flex-col">
      <PageHeader
        title={title}
        actions={
          <WorkspaceScopeBar
            platforms={platforms}
            selected={selected}
            onSelectedChange={setSelected}
            window={window}
            windows={OVERVIEW_WINDOWS}
            onWindowChange={setWindow}
            range={range}
          />
        }
      />
      <div className="page-content-motion px-3 lg:px-6 pt-4 pb-10">
        <PageGrid>
          <GridCell span="full">
            <WorkspaceOverviewView
              {...overview}
              narrowedTo={namesOf(overview.platforms)}
            />
            {silentConnected && (
              <p className="mt-2 text-xs text-tertiary-foreground">
                {t('telegram.analytics.totalsNote')}
              </p>
            )}
          </GridCell>
          <GridCell span="half">
            {byMessage ? (
              <MessagePerformersView
                result={messagePerformers}
                show={show}
                narrowedTo={namesOf(messagePerformers.platforms)}
              />
            ) : (
              <PerformerSelection.Provider value={performerSelection}>
                <WorkspacePerformersView
                  result={performers}
                  by={by}
                  onChangeBasis={setBy}
                  narrowedTo={namesOf(performers.platforms)}
                  show={show}
                />
              </PerformerSelection.Provider>
            )}
          </GridCell>
          <GridCell span="half">
            <WorkspaceLearningsView
              result={learnings}
              metric={metric}
              onChangeMetric={setMetric}
              narrowedTo={namesOf(learnings.platforms)}
              campaignNarrowed={Boolean(campaignId)}
            />
          </GridCell>
          {campaignId && (
            <GridCell span="full">
              <MessagesGridView
                result={messages}
                campaignId={campaignId}
                platformsNarrowed={slugs.length > 0}
              />
            </GridCell>
          )}
          {/* An account's own Pinterest numbers, with the add-on (CON-591). */}
          {/* The period asked for when the address names one, else the one
              the overview resolved — never the server's own default. */}
          {/* Left out when the platforms chosen above don't include it. */}
          {(slugs.length === 0 || slugs.includes('pinterest')) && (
            <PinterestAccountCards range={range ?? overview.range} />
          )}
        </PageGrid>
      </div>
    </div>
  )
}
