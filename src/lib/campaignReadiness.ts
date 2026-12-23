// Pure derivations behind the Campaign Overview screen (CON-120): each
// module's posture (empty → needs-attention → healthy) and the prioritized
// attention list. Everything here is a pure function of already-fetched data —
// no fetching, no stores — so the rules stay unit-testable and easy to evolve.
// Everything it says comes through the `t` it is handed (`campaigns.attention`).

import type { TFunction } from 'i18next'
import type { Campaign } from '@/types/campaigns'
import type { Post, PostStatus, PostSummary } from '@/types/posts'
import { localDay } from '@/lib/calendarDay'
import { isOpenEnded, needsEndDate } from '@/lib/campaignEnd'
import { campaignTypeInfo } from '@/lib/campaignTypeDictionary'
import {
  counted,
  formatDate,
  formatDateRange,
  formatList,
  formatNumber,
} from '@/lib/intl'
import { type PlatformView } from '@/lib/platformDictionary'
import { campaignDay } from '@/lib/postGoal'

/**
 * A targeted channel's name.
 *
 * A campaign can target a platform the API no longer returns — an operator
 * disabled it, or this build has no support for it — and that row has no view.
 * There is nothing left to name it with: since CON-292 the sqid the campaign
 * carries is only an address, and the table that used to answer from it is
 * filed under `zernio_id`, which the campaign does not store. So the row says
 * "Unknown channel", which is still actionable — the user can see there is one
 * to remove, just not which.
 */
function channelNameOf(t: TFunction, view: PlatformView | undefined): string {
  return view?.info.name ?? t('campaigns.unknownChannel')
}

// --- Brief ------------------------------------------------------------------

export type BriefField = 'description' | 'key_messages'

/** Brief fields inside a sentence: "description and key messages". */
export function briefFieldNames(t: TFunction, fields: BriefField[]): string {
  return formatList(fields.map((f) => t(`campaigns.briefField.${f}`)))
}

/**
 * What the brief asks for, now that Brand supplies the rest (CON-226 §8).
 *
 * The campaign row still carries `target_persona` and `tone_guidelines`, and
 * they are still round-tripped on save — but they are answered by the
 * campaign's audience and voice and no screen offers a box for them, so
 * counting them would report every campaign as permanently incomplete against
 * fields nobody can fill. `key_messages` stays: it is what *this* campaign
 * argues, which is not brand material.
 *
 * This does not count *having* a voice as part of readiness. It should — an
 * unbound campaign is exactly as incomplete as one with no tone written — but
 * the binding would make a pure derivation fetch, so it is the Overview's to-do
 * list's job rather than this one's.
 */
const BRIEF_FIELDS: BriefField[] = ['description', 'key_messages']

export type BriefPosture = {
  state: 'empty' | 'partial' | 'complete'
  missing: BriefField[]
}

export function briefPosture(campaign: Campaign): BriefPosture {
  const missing = BRIEF_FIELDS.filter((f) => campaign[f].trim() === '')
  const state =
    missing.length === BRIEF_FIELDS.length
      ? 'empty'
      : missing.length > 0
        ? 'partial'
        : 'complete'
  return { state, missing }
}

// --- Setup ------------------------------------------------------------------

/** Where an attention item / failed setup check sends the user to fix it. */
export type FixTarget =
  // One target where there were two: the brief's words and the campaign's
  // dates, goal and channels are one page now (`campaignStrategyForm`), so a
  // check that used to send the user to one of them sends them to the same
  // place regardless of which half it was reading. Settings is not a fix
  // target at all any more — nothing on it can make a campaign ready.
  | 'strategy'
  | 'workspace-settings'
  | 'posts'
  | 'assets'
  // No attention rule points here — analytics reports, it never asks for a
  // fix. It is a target so the Overview's Analytics card can use the same
  // header link as every other module.
  | 'analytics'

export type SetupCheck = {
  id: 'dates' | 'channels'
  ok: boolean
  /**
   * State-aware: the setting's name once it's set, the gap itself when it
   * isn't — "Campaign dates" vs "Campaign dates not set".
   */
  label: string
  /** What is configured, or — when nothing is — what the setting is for. */
  detail: string
  fix: FixTarget
}

const DATE_FORMAT: Intl.DateTimeFormatOptions = {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
}

export type ChannelReadiness = {
  /** Every channel the campaign selected, by display name. */
  selected: string[]
  /** Selected and backed by a connected account. */
  connected: string[]
  /** Selected, connected, and carrying at least one post type — can publish. */
  ready: string[]
  /** Connected but with no post type chosen, so nothing can go out on them. */
  missingPostTypes: string[]
}

/**
 * How much of the campaign's channel selection can actually publish.
 *
 * Read one way only: a channel the campaign didn't select is never reviewed,
 * and a selected channel with no connected account is a fact, not a fault —
 * whether to connect it is the user's call. Only "nothing can publish at all"
 * is a gap.
 */
export function channelReadiness(
  t: TFunction,
  campaign: Campaign,
  platformViews: PlatformView[],
): ChannelReadiness {
  const viewById = new Map(platformViews.map((v) => [v.platform.id, v]))
  const out: ChannelReadiness = {
    selected: [],
    connected: [],
    ready: [],
    missingPostTypes: [],
  }
  for (const tp of campaign.target_platforms) {
    // Unknown platform id (dictionary/API mismatch) counts as unconnected —
    // it certainly can't publish. So does a hidden one, which has no view.
    const view = viewById.get(tp.id)
    const name = channelNameOf(t, view)
    out.selected.push(name)
    if (!view || view.connectedPublishers.length === 0) continue
    out.connected.push(name)
    if (tp.post_types.length > 0) out.ready.push(name)
    else out.missingPostTypes.push(name)
  }
  return out
}

/**
 * The channels row, which carries the composite channel logic. One checkbox
 * answers "can this campaign publish anywhere at all" — leaving a selected
 * channel unconnected is not a fault, so the row names the gap only when
 * nothing at all can go out.
 */
function channelsCheck(t: TFunction, channels: ChannelReadiness): SetupCheck {
  const { selected, connected, ready, missingPostTypes } = channels

  if (selected.length === 0) {
    return {
      id: 'channels',
      ok: false,
      label: t('campaigns.attention.noChannels'),
      detail: t('campaigns.checks.noChannelsDetail'),
      fix: 'strategy',
    }
  }

  // Nothing connected is fixed in workspace settings; everything else — the
  // selection itself, the post types — on the campaign.
  if (connected.length === 0) {
    return {
      id: 'channels',
      ok: false,
      label: t('campaigns.checks.notConnected', {
        channels: formatList(selected),
      }),
      detail: t('campaigns.checks.notConnectedDetail'),
      fix: 'workspace-settings',
    }
  }

  if (ready.length === 0) {
    return {
      id: 'channels',
      ok: false,
      label: t('campaigns.attention.noPostTypes', {
        channels: formatList(missingPostTypes),
      }),
      detail: t('campaigns.checks.noPostTypesDetail'),
      fix: 'strategy',
    }
  }

  return {
    id: 'channels',
    ok: true,
    label: t('campaigns.checks.channels'),
    // The rest of the selection isn't a problem, but the count is worth
    // seeing — it's the difference between "as planned" and "one channel is
    // doing all the work".
    detail:
      ready.length === selected.length
        ? t('campaigns.checks.publishing', { channels: formatList(ready) })
        : t('campaigns.checks.publishingPartly', {
            channels: formatList(ready),
            notReady: formatNumber(selected.length - ready.length),
            total: formatNumber(selected.length),
          }),
    fix: 'strategy',
  }
}

export function setupChecks(
  t: TFunction,
  campaign: Campaign,
  platformViews: PlatformView[],
): SetupCheck[] {
  return [
    datesCheck(t, campaign),
    channelsCheck(t, channelReadiness(t, campaign, platformViews)),
  ]
}

/**
 * The campaign's dates. A start with no end date is a whole answer for a type
 * that can run on (CON-514); for one whose phases are laid out between the
 * two dates, the missing end is the gap.
 */
function datesCheck(t: TFunction, campaign: Campaign): SetupCheck {
  const { start_date: start, end_date: end } = campaign
  const check = (ok: boolean, label: string, detail: string): SetupCheck => ({
    id: 'dates',
    ok,
    label,
    detail,
    fix: 'strategy',
  })
  if (start && end)
    return check(
      true,
      t('campaigns.checks.dates'),
      formatDateRange(localDay(start), localDay(end), DATE_FORMAT),
    )
  if (start && !needsEndDate(campaign))
    return check(
      true,
      t('campaigns.checks.dates'),
      t('campaigns.checks.datesFrom', {
        date: formatDate(localDay(start), DATE_FORMAT),
      }),
    )
  if (start)
    return check(
      false,
      t('campaigns.checks.endDateNeeded'),
      t(
        'campaigns.checks.endDateNeededDetail',
        counted(campaign.campaign_type?.phases?.length ?? 0),
      ),
    )
  if (end)
    return check(
      false,
      t('campaigns.checks.datesIncomplete'),
      t('campaigns.checks.datesIncompleteDetail'),
    )
  return check(
    false,
    t('campaigns.checks.noDates'),
    t('campaigns.checks.noDatesDetail'),
  )
}

// --- Content ----------------------------------------------------------------

export const SCHEDULED_STATUSES: PostStatus[] = [
  'scheduled',
  'scheduled_for_manual_publishing',
]

export type ContentSnapshot<T extends PostSummary = Post> = {
  total: number
  byStatus: Record<PostStatus, number>
  /**
   * Written and cleared to publish: scheduled either way, or approved and
   * waiting for a slot. Nothing more has to happen to them by hand.
   */
  readyToGo: number
  /**
   * Still being written — the work left to do: drafts, and planned posts that
   * have their theses but no body yet (CON-449).
   */
  notReady: number
  /** Last published first, capped at `limit`. */
  recentlyPublished: T[]
  /** Soonest scheduled_at first, capped at `limit`. */
  upNext: T[]
}

/**
 * Generic in the post type, not merely widened to `PostSummary`: the counts
 * work off a projection, but `recentlyPublished` / `upNext` hand posts back
 * out, and the Overview renders their titles. Returning `T[]` lets the
 * Campaigns list pass slim rows for the counts while the Overview keeps the
 * full posts it puts on screen (CON-152).
 */
export function contentSnapshot<T extends PostSummary>(
  posts: T[],
  limit = 5,
): ContentSnapshot<T> {
  const byStatus: Record<PostStatus, number> = {
    planned: 0,
    draft: 0,
    ready_for_publish: 0,
    scheduled: 0,
    scheduled_for_manual_publishing: 0,
    failed: 0,
    published: 0,
    not_published: 0,
  }
  for (const p of posts) byStatus[p.status] += 1

  const recentlyPublished = posts
    .filter((p) => p.status === 'published')
    .sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? ''))
    .slice(0, limit)

  const upNext = posts
    .filter((p) => SCHEDULED_STATUSES.includes(p.status) && p.scheduled_at)
    .sort((a, b) => a.scheduled_at!.localeCompare(b.scheduled_at!))
    .slice(0, limit)

  return {
    total: posts.length,
    byStatus,
    readyToGo:
      byStatus.ready_for_publish +
      byStatus.scheduled +
      byStatus.scheduled_for_manual_publishing,
    notReady: byStatus.draft + byStatus.planned,
    recentlyPublished,
    upNext,
  }
}

// --- Attention list ---------------------------------------------------------

// The rule set is specified in docs/attention-rules.md — that file is the
// contract. Every rule below appears there with its severity, family, and
// trigger; add the rule to the doc before adding it here.

export type AttentionSeverity = 'alert' | 'risk' | 'todo' | 'info'

export type AttentionItem = {
  id: string
  /**
   * `alert` = already wrong · `risk` = wrong soon, on a clock ·
   * `todo` = a gap with no deadline · `info` = a hygiene nudge.
   */
  severity: AttentionSeverity
  label: string
  actionLabel: string
  fix: FixTarget
}

/**
 * Worst first. Exported because a list that merges several campaigns' items
 * has to order them by the same scale the Overview does, and a second copy of this
 * map is a second opinion waiting to drift.
 */
export const ATTENTION_SEVERITY_RANK: Record<AttentionSeverity, number> = {
  alert: 0,
  risk: 1,
  todo: 2,
  info: 3,
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/**
 * Absorbs normal publisher-worker latency and the in-flight window of a
 * `cancel` before we call an auto-publish slot missed. Reconcile with the
 * worker's poll interval when the backend confirms it.
 */
const AUTO_PUBLISH_GRACE = 15 * MINUTE
/** "Due today" is a rolling window, not a calendar day — no timezone to guess. */
const IMMINENT_WINDOW = 24 * HOUR
const PIPELINE_WINDOW = 7 * DAY
const SLOT_COLLISION_WINDOW = 15 * MINUTE
const STALE_DRAFT_AGE = 14 * DAY
/** Percentage points of "elapsed minus published" that count as behind pace. */
const PACE_LAG_POINTS = 25

function slotOf(post: PostSummary): number | null {
  return post.scheduled_at ? Date.parse(post.scheduled_at) : null
}

/** "48%", as the active language writes a percentage. */
function percent(points: number): string {
  return formatNumber(Math.round(points) / 100, { style: 'percent' })
}

/**
 * How much of the campaign's window is behind it, 0–1, for the pace. An
 * estimate over the days as UTC, so within hours of a campaign's own midnight
 * it can run past either end; it is held to the window there.
 */
function shareElapsed(startDay: string, endDay: string, nowMs: number): number {
  const start = Date.parse(startDay)
  // The end day counts in full.
  const end = Date.parse(endDay) + DAY
  return Math.min(1, Math.max(0, (nowMs - start) / (end - start)))
}

/** Still expecting to go out: anything the publisher hasn't finished with. */
function isOpen(status: PostStatus): boolean {
  return status !== 'published' && status !== 'not_published'
}

/**
 * The prioritized list behind the Overview's Warnings (`alert`, `risk`) and
 * To do (`todo`, `info`) cards, sorted by severity and,
 * within a severity, by the catalogue order of docs/attention-rules.md (the
 * order a user would naturally work through). `now` is a parameter, never read
 * from the clock in here, so every time-based rule stays testable.
 */
export function attentionItems(
  t: TFunction,
  campaign: Campaign,
  posts: PostSummary[],
  platformViews: PlatformView[],
  now: Date,
): AttentionItem[] {
  const items: AttentionItem[] = []
  const nowMs = now.getTime()
  const brief = briefPosture(campaign)
  const snapshot = contentSnapshot(posts)
  const viewById = new Map(platformViews.map((v) => [v.platform.id, v]))
  const channelName = (id: string) => channelNameOf(t, viewById.get(id))
  const channelNames = (ids: string[]) => formatList(ids.map(channelName))

  // The dates are calendar days in the campaign's timezone, both inclusive,
  // though they are stored as `T00:00:00Z`: a moment is inside the window by
  // the day it falls on there, never by comparing it with that instant.
  const startDay = campaign.start_date?.slice(0, 10) ?? null
  const endDay = campaign.end_date?.slice(0, 10) ?? null
  const today = campaignDay(now, campaign.timezone)
  // A campaign with no end date is live from its start on, unless its type
  // can't run that way and it is waiting on an end date.
  const runsOn = isOpenEnded(campaign) && !needsEndDate(campaign)
  const isLive =
    startDay != null &&
    today >= startDay &&
    (endDay != null ? today <= endDay : runsOn)

  // --- Delivery -------------------------------------------------------------

  if (snapshot.byStatus.failed > 0) {
    items.push({
      id: 'failed-posts',
      severity: 'alert',
      label: t(
        'campaigns.attention.failedPosts',
        counted(snapshot.byStatus.failed),
      ),
      actionLabel: t('campaigns.attention.action.reviewPosts'),
      fix: 'posts',
    })
  }

  // A task: the user has to go and publish these themselves.
  const manualDue = posts.filter((p) => {
    const slot = slotOf(p)
    return (
      p.status === 'scheduled_for_manual_publishing' &&
      slot != null &&
      slot <= nowMs
    )
  }).length
  if (manualDue > 0) {
    items.push({
      id: 'manual-publish-due',
      severity: 'alert',
      label: t('campaigns.attention.manualPublishDue', counted(manualDue)),
      actionLabel: t('campaigns.attention.action.publishNow'),
      fix: 'posts',
    })
  }

  // A symptom: the worker should have published these and didn't. Deliberately
  // worded without blaming the user — they can't fix it from the post editor.
  const autoOverdue = posts.filter((p) => {
    const slot = slotOf(p)
    return (
      p.status === 'scheduled' &&
      slot != null &&
      slot < nowMs - AUTO_PUBLISH_GRACE
    )
  }).length
  if (autoOverdue > 0) {
    items.push({
      id: 'auto-publish-overdue',
      severity: 'alert',
      label: t('campaigns.attention.autoPublishOverdue', counted(autoOverdue)),
      actionLabel: t('campaigns.attention.action.checkPosts'),
      fix: 'posts',
    })
  }

  if (snapshot.byStatus.not_published > 0) {
    items.push({
      id: 'not-published',
      severity: 'alert',
      label: t(
        'campaigns.attention.notPublished',
        counted(snapshot.byStatus.not_published),
      ),
      actionLabel: t('campaigns.attention.action.reviewPosts'),
      fix: 'posts',
    })
  }

  // Planned for the next 24h but never actually scheduled — the client-side
  // half of `publish-blocked-soon`, which needs server validation.
  const plannedUnscheduled = posts.filter((p) => {
    const slot = slotOf(p)
    return (
      (p.status === 'draft' || p.status === 'ready_for_publish') &&
      slot != null &&
      slot >= nowMs &&
      slot <= nowMs + IMMINENT_WINDOW
    )
  }).length
  if (plannedUnscheduled > 0) {
    items.push({
      id: 'planned-today-unscheduled',
      severity: 'risk',
      label: t(
        'campaigns.attention.plannedTodayUnscheduled',
        counted(plannedUnscheduled),
      ),
      actionLabel: t('campaigns.attention.action.schedulePosts'),
      fix: 'posts',
    })
  }

  let pipelineGap = false
  if (isLive && snapshot.total > 0) {
    const goingOutSoon = posts.some((p) => {
      const slot = slotOf(p)
      return (
        SCHEDULED_STATUSES.includes(p.status) &&
        slot != null &&
        slot >= nowMs &&
        slot <= nowMs + PIPELINE_WINDOW
      )
    })
    if (!goingOutSoon) {
      pipelineGap = true
      items.push({
        id: 'pipeline-gap',
        severity: 'risk',
        label: t('campaigns.attention.pipelineGap'),
        actionLabel: t('campaigns.attention.action.schedulePosts'),
        fix: 'posts',
      })
    }
  }

  const collisions = slotCollisions(posts)
  if (collisions.count > 0) {
    items.push({
      id: 'slot-collision',
      severity: 'info',
      label: t('campaigns.attention.slotCollision', {
        ...counted(collisions.count),
        channels: channelNames(collisions.platformIds),
      }),
      actionLabel: t('campaigns.attention.action.reviewPosts'),
      fix: 'posts',
    })
  }

  // --- Connectivity ---------------------------------------------------------
  // Leaving a selected channel unconnected is the user's business — they may
  // have picked it for later. It only becomes a problem once posts are queued
  // against it, or once it turns out nothing is connected at all.

  const blocked: { name: string; scheduled: number }[] = []
  const inactive: string[] = []
  const channels = channelReadiness(t, campaign, platformViews)

  for (const tp of campaign.target_platforms) {
    const view = viewById.get(tp.id)
    const name = channelNameOf(t, view)
    // Unknown platform id (dictionary/API mismatch) counts as unconnected —
    // it certainly can't publish.
    const connected = (view?.connectedPublishers.length ?? 0) > 0
    if (!connected) {
      const scheduled = posts.filter(
        (p) => p.platform_id === tp.id && SCHEDULED_STATUSES.includes(p.status),
      ).length
      if (scheduled > 0) blocked.push({ name, scheduled })
      continue
    }
    // An empty `accounts` array means the payload didn't say — only an
    // explicitly all-inactive publisher is a problem we can name.
    const allInactive = (view?.connectedPublishers ?? []).some(
      (pub) =>
        pub.accounts.length > 0 && pub.accounts.every((a) => !a.is_active),
    )
    if (allInactive) inactive.push(name)
  }

  if (blocked.length > 0) {
    const total = blocked.reduce((sum, b) => sum + b.scheduled, 0)
    items.push({
      id: 'accounts-missing-blocking',
      severity: 'alert',
      label:
        blocked.length === 1
          ? t('campaigns.attention.accountMissing', {
              ...counted(total),
              channel: blocked[0].name,
            })
          : t('campaigns.attention.accountsMissing', {
              ...counted(total),
              channels: formatList(blocked.map((b) => b.name)),
            }),
      actionLabel: t('campaigns.attention.action.connectAccounts'),
      fix: 'workspace-settings',
    })
  }

  if (inactive.length > 0) {
    items.push({
      id: 'account-inactive',
      severity: 'alert',
      label:
        inactive.length === 1
          ? t('campaigns.attention.accountInactive', { channel: inactive[0] })
          : t('campaigns.attention.accountsInactive', {
              channels: formatList(inactive),
            }),
      actionLabel: t('campaigns.attention.action.reconnect'),
      fix: 'workspace-settings',
    })
  }

  // Not "which channels are unconnected" — only "can anything publish".
  if (channels.selected.length > 0 && channels.connected.length === 0) {
    items.push({
      id: 'no-connected-channel',
      severity: 'todo',
      label: t('campaigns.attention.noConnectedChannel'),
      actionLabel: t('campaigns.attention.action.connectAccount'),
      fix: 'workspace-settings',
    })
  } else if (channels.connected.length > 0 && channels.ready.length === 0) {
    items.push({
      id: 'no-post-types',
      severity: 'todo',
      label: t('campaigns.attention.noPostTypes', {
        channels: formatList(channels.missingPostTypes),
      }),
      actionLabel: t('campaigns.attention.action.choosePostTypes'),
      fix: 'strategy',
    })
  }

  // --- Drift ----------------------------------------------------------------
  // The campaign was edited after its posts were made. Nothing reconciles the
  // two, and the publisher never consults `target_platforms` — it publishes the
  // post's own `platform_id`. So de-selecting a channel changes the plan, not
  // the queue, and the queue is the part that can still surprise the user.
  // Only open posts count: a published post under old settings is history.
  //
  // Suppressed with no channels selected — then everything is adrift and
  // `channels` is the row that says so.

  if (campaign.target_platforms.length > 0) {
    const selected = new Map(
      campaign.target_platforms.map((tp) => [tp.id, tp.post_types]),
    )

    // Same gap at two temperatures, one row per channel: a queue behind it
    // makes it an alert, no queue makes it cleanup.
    const droppedQueued = new Map<string, number>()
    const droppedOpen = new Map<string, number>()
    for (const p of posts) {
      if (!p.platform_id || selected.has(p.platform_id) || !isOpen(p.status)) {
        continue
      }
      const bucket = SCHEDULED_STATUSES.includes(p.status)
        ? droppedQueued
        : droppedOpen
      bucket.set(p.platform_id, (bucket.get(p.platform_id) ?? 0) + 1)
    }
    for (const id of droppedQueued.keys()) droppedOpen.delete(id)

    if (droppedQueued.size > 0) {
      const ids = [...droppedQueued.keys()]
      const total = [...droppedQueued.values()].reduce((a, b) => a + b, 0)
      items.push({
        id: 'channel-dropped-scheduled',
        severity: 'alert',
        label:
          ids.length === 1
            ? t('campaigns.attention.droppedScheduled', {
                ...counted(total),
                channel: channelName(ids[0]),
              })
            : t('campaigns.attention.droppedScheduledSeveral', {
                ...counted(total),
                channels: channelNames(ids),
              }),
        actionLabel: t('campaigns.attention.action.reviewPosts'),
        fix: 'posts',
      })
    }

    if (droppedOpen.size > 0) {
      const ids = [...droppedOpen.keys()]
      const total = [...droppedOpen.values()].reduce((a, b) => a + b, 0)
      items.push({
        id: 'channel-dropped',
        severity: 'todo',
        label:
          ids.length === 1
            ? t('campaigns.attention.dropped', {
                ...counted(total),
                channel: channelName(ids[0]),
              })
            : t('campaigns.attention.droppedSeveral', {
                ...counted(total),
                channels: channelNames(ids),
              }),
        actionLabel: t('campaigns.attention.action.reviewPosts'),
        fix: 'posts',
      })
    }

    // With no end date only the start bounds the schedule.
    if (startDay != null && (endDay != null || runsOn)) {
      const outside = posts.filter((p) => {
        const slot = slotOf(p)
        if (!isOpen(p.status) || slot == null || Number.isNaN(slot))
          return false
        const day = campaignDay(new Date(slot), campaign.timezone)
        return day < startDay || (endDay != null && day > endDay)
      }).length
      if (outside > 0) {
        items.push({
          id: 'scheduled-outside-window',
          severity: 'todo',
          label: t('campaigns.attention.outsideDates', counted(outside)),
          actionLabel: t('campaigns.attention.action.reviewPosts'),
          fix: 'posts',
        })
      }
    }

    // An empty `post_types` selection means "no restriction", not "none".
    const wrongType = posts.filter((p) => {
      const allowed = selected.get(p.platform_id)
      return (
        isOpen(p.status) &&
        allowed != null &&
        allowed.length > 0 &&
        !!p.platform_post_type &&
        !allowed.includes(p.platform_post_type)
      )
    }).length
    if (wrongType > 0) {
      items.push({
        id: 'post-type-dropped',
        severity: 'todo',
        label: t('campaigns.attention.postTypeDropped', counted(wrongType)),
        actionLabel: t('campaigns.attention.action.reviewPosts'),
        fix: 'posts',
      })
    }
  }

  // Phases belong to the campaign type, which is chosen in the brief — a type
  // with no phases (evergreen) is a normal setup, not a gap, so nothing here
  // fires for it. Switching type is what leaves posts pointing at phases the
  // plan no longer contains.
  const type = campaign.campaign_type
  const phases = type?.phases ?? []
  if (type && phases.length > 0) {
    const phaseIds = new Set(phases.map((ph) => ph.id))
    const orphaned = posts.filter(
      (p) =>
        isOpen(p.status) &&
        p.campaign_type_phase_id &&
        !phaseIds.has(p.campaign_type_phase_id),
    ).length
    if (orphaned > 0) {
      items.push({
        id: 'phase-orphaned',
        severity: 'todo',
        label: t('campaigns.attention.phaseOrphaned', {
          ...counted(orphaned),
          type: campaignTypeInfo(t, type.name).label,
        }),
        actionLabel: t('campaigns.attention.action.reassignPosts'),
        fix: 'posts',
      })
    }
  }

  // --- Setup ----------------------------------------------------------------

  if (brief.state === 'empty') {
    items.push({
      id: 'brief-empty',
      severity: 'todo',
      label: t('campaigns.attention.briefEmpty'),
      actionLabel: t('campaigns.attention.action.startBrief'),
      fix: 'strategy',
    })
  } else if (brief.state === 'partial') {
    items.push({
      id: 'brief-partial',
      severity: 'todo',
      label: t('campaigns.attention.briefPartial', {
        fields: briefFieldNames(t, brief.missing),
      }),
      actionLabel: t('campaigns.attention.action.completeBrief'),
      fix: 'strategy',
    })
  }

  // A missing end date is a gap only where the type's phases need one.
  if (!campaign.start_date) {
    items.push({
      id: 'dates',
      severity: 'todo',
      label: t('campaigns.attention.noDates'),
      actionLabel: t('campaignOverview.setup.strategy.action'),
      fix: 'strategy',
    })
  } else if (needsEndDate(campaign)) {
    items.push({
      id: 'dates',
      severity: 'todo',
      label: t('campaigns.attention.noEndDate'),
      actionLabel: t('campaigns.attention.action.setEndDate'),
      fix: 'strategy',
    })
  }

  // No channels at all is the parent gap — it suppresses the connectivity
  // rules above, which have nothing to report without a selection.
  if (campaign.target_platforms.length === 0) {
    items.push({
      id: 'channels',
      severity: 'todo',
      label: t('campaigns.attention.noChannels'),
      actionLabel: t('campaignOverview.setup.channels.action'),
      fix: 'strategy',
    })
  }

  // There is deliberately no rule about a campaign holding no documents. A
  // campaign writing from its brief alone is a finished setup, not a gap —
  // that is what most of them are, and nagging about it would make the
  // Overview ask for something the interviews never asked for (CON-210).

  // --- Content --------------------------------------------------------------
  // An empty campaign gets one row, not six: `no-posts` suppresses every other
  // content rule (and `pipeline-gap` above).

  if (snapshot.total === 0) {
    items.push({
      id: 'no-posts',
      severity: 'todo',
      label: t('campaignOverview.doors.posts.none'),
      actionLabel: t('campaigns.attention.action.addPosts'),
      fix: 'posts',
    })
  } else {
    if (snapshot.byStatus.ready_for_publish > 0) {
      items.push({
        id: 'ready-not-scheduled',
        severity: 'todo',
        label: t(
          'campaigns.attention.readyNotScheduled',
          counted(snapshot.byStatus.ready_for_publish),
        ),
        actionLabel: t('campaigns.attention.action.schedulePosts'),
        fix: 'posts',
      })
    }

    // `pipeline-gap` already said nothing is going out, and said it with a
    // deadline attached — don't say it twice in different words.
    const scheduledOrDone =
      snapshot.byStatus.scheduled +
      snapshot.byStatus.scheduled_for_manual_publishing +
      snapshot.byStatus.published
    if (!pipelineGap && scheduledOrDone === 0 && snapshot.byStatus.draft > 0) {
      items.push({
        id: 'nothing-scheduled',
        severity: 'todo',
        label: t(
          'campaigns.attention.nothingScheduled',
          counted(snapshot.byStatus.draft),
        ),
        actionLabel: t('campaigns.attention.action.schedulePosts'),
        fix: 'posts',
      })
    }

    // Only channels that could publish today: nagging about an empty channel
    // the user hasn't connected yet is asking for content with nowhere to go.
    const uncovered = campaign.target_platforms
      .filter(
        (tp) =>
          (viewById.get(tp.id)?.connectedPublishers.length ?? 0) > 0 &&
          !posts.some((p) => p.platform_id === tp.id),
      )
      .map((tp) => tp.id)
    if (uncovered.length > 0) {
      items.push({
        id: 'channel-uncovered',
        severity: 'todo',
        label: t('campaigns.attention.channelUncovered', {
          channels: channelNames(uncovered),
        }),
        actionLabel: t('campaigns.attention.action.addPosts'),
        fix: 'posts',
      })
    }

    // Pace is measured against the posts that exist. The campaign's own post
    // target is deliberately not consulted: it is being reworked into a goal
    // (CON-156) and nothing here may depend on it in the meantime.
    // A share of the way through needs an end to be a share of.
    if (isLive && endDay != null) {
      const planned = snapshot.total
      const elapsed = shareElapsed(startDay, endDay, nowMs) * 100
      const done = (snapshot.byStatus.published / planned) * 100
      if (elapsed - done > PACE_LAG_POINTS) {
        items.push({
          id: 'behind-pace',
          severity: 'risk',
          label: t('campaigns.attention.behindPace', {
            elapsed: percent(elapsed),
            done: percent(done),
          }),
          actionLabel: t('campaigns.attention.action.reviewPosts'),
          fix: 'posts',
        })
      }
    }
  }

  // --- Hygiene --------------------------------------------------------------

  if (endDay != null && today > endDay) {
    const open = posts.filter((p) => isOpen(p.status)).length
    if (open > 0) {
      items.push({
        id: 'campaign-ended-open-items',
        severity: 'todo',
        label: t('campaigns.attention.endedOpenItems', counted(open)),
        actionLabel: t('campaigns.attention.action.reviewPosts'),
        fix: 'posts',
      })
    }
  }

  const staleDrafts = posts.filter(
    (p) =>
      p.status === 'draft' &&
      Date.parse(p.updated_at) < nowMs - STALE_DRAFT_AGE,
  ).length
  if (staleDrafts > 0) {
    items.push({
      id: 'stale-drafts',
      severity: 'info',
      label: t('campaigns.attention.staleDrafts', counted(staleDrafts)),
      actionLabel: t('campaigns.attention.action.reviewDrafts'),
      fix: 'posts',
    })
  }

  // Stable sort: severity decides, catalogue order breaks ties.
  return items.sort(
    (a, b) =>
      ATTENTION_SEVERITY_RANK[a.severity] - ATTENTION_SEVERITY_RANK[b.severity],
  )
}

/**
 * Posts crowding the same channel: two or more open posts scheduled within
 * `SLOT_COLLISION_WINDOW` of each other. Returns how many posts are involved
 * and on which channels.
 */
function slotCollisions(posts: PostSummary[]): {
  count: number
  platformIds: string[]
} {
  const byPlatform = new Map<string, number[]>()
  for (const p of posts) {
    const slot = slotOf(p)
    if (!isOpen(p.status) || slot == null || Number.isNaN(slot)) continue
    const slots = byPlatform.get(p.platform_id) ?? []
    slots.push(slot)
    byPlatform.set(p.platform_id, slots)
  }

  let count = 0
  const platformIds: string[] = []
  for (const [platformId, slots] of byPlatform) {
    slots.sort((a, b) => a - b)
    const colliding = new Set<number>()
    for (let i = 1; i < slots.length; i++) {
      if (slots[i] - slots[i - 1] <= SLOT_COLLISION_WINDOW) {
        colliding.add(i - 1)
        colliding.add(i)
      }
    }
    if (colliding.size > 0) {
      count += colliding.size
      platformIds.push(platformId)
    }
  }
  return { count, platformIds }
}
