import type { Tag } from '@/types/content'
import type { GoalCadence } from '@/lib/postGoal'

export type CampaignPlatform = {
  id: string
  post_types: string[]
  /**
   * The campaign's defaults for its posts on this platform (CON-590) — today
   * only Pinterest's. Restated whole by every campaign PUT, so whatever
   * rebuilds `target_platforms` has to carry it over (`keepPlatformOptions`).
   */
  options?: CampaignPlatformOptions
}

export type CampaignPlatformOptions = {
  /** Pinterest account id → the board a pin from it goes to by default. */
  default_boards?: Record<string, string>
  /** The link a copy for this platform gets when its source has none. */
  default_link?: string
}

export type PublisherAccount = {
  id: string
  username: string
  display_name: string
  avatar_url: string
  is_active: boolean
  connected_at: string
  /**
   * A Telegram account's chat (CON-589): `channel`, `group` or `supergroup`.
   * Absent for every other network, and briefly for a Telegram chat whose
   * connect the sync has not mirrored yet.
   */
  chat_type?: TelegramChatType
  /**
   * Why posts through the account fail — today only
   * `telegram_bot_not_admin`, set by the last failed publish and cleared by the
   * next one that goes out or by connecting the chat again. Absent while
   * publishing works.
   */
  publish_issue?: string
  /**
   * Whether the connection needs its owner's attention, as the connection
   * health sweep would notify about it (CON-219, CON-628). Empty while it is
   * healthy, or before the first sweep.
   */
  connection_stage?: '' | 'expiring_soon' | 'action_required'
}

/** The Telegram chat an account posts to, as Zernio reports it. */
export type TelegramChatType = 'channel' | 'group' | 'supergroup'

export type PlatformPublisher = {
  id: string
  name: string
  state: string
  connected: boolean
  supported_post_types: string[]
  accounts: PublisherAccount[]
}

/**
 * The platform's text ceilings, seeded server-side (CON-91). Sibling of the
 * `image_constraints` / `pdf_constraints` / `video_constraints` objects on the
 * same row; `constraints` below stays the human-readable prose.
 *
 * `0` means unbounded, which is how the Go zero value reaches us — read these
 * through `contentLimitFor()` rather than directly.
 */
export type TextConstraints = {
  max_content_chars: number
  max_title_chars: number
  /** Per-post-type overrides of `max_content_chars`, keyed by slug. */
  per_post_type?: Record<string, number>
  /**
   * The network publishes the title (Pinterest, CON-590), so the publish gate
   * refuses a post without one. Absent means false.
   */
  requires_title?: boolean
  /**
   * The network takes a destination link in its own field — `cta_url`, sent
   * apart from the text and checked as https and not a short link.
   */
  destination_link?: boolean
}

/**
 * The platform's video rule set, seeded server-side (CON-148). Mirrors
 * `models.VideoConstraints`.
 *
 * Unlike the image and PDF rules — which the front end deliberately overrides
 * in `lib/platformMedia.ts` because their seeds disagree with what the
 * platforms accept — these are read straight off the wire. They were seeded by
 * CON-148 from Zernio's per-platform docs, not by the disputed CON-73 batch,
 * so there is nothing to correct here yet.
 *
 * An all-zero object is how "this platform does not take video" reaches us;
 * the individual duration/resolution fields are only enforced when non-zero,
 * so a platform can opt into just the checks it cares about. Read these
 * through `lib/platformVideo.ts`, never directly — the server's file-size
 * ceiling is not the one we upload against.
 */
export type VideoConstraints = {
  max_file_size_bytes: number
  /** Container names, not MIME types — `["mp4", "mov"]`. */
  allowed_formats: string[]
  max_duration_seconds: number
  /** Reels and Shorts have a floor as well as a ceiling. */
  min_duration_seconds: number
  /** `0` is unbounded, not "no pixels allowed". */
  max_width: number
  max_height: number
  allowed_aspect_ratios: string[]
  max_attachments_per_post: number
  /** YouTube rejects an untitled upload; feed platforms derive one. */
  requires_video_title: boolean
}

export type Platform = {
  /**
   * The row's sqid. Minted by the server — for a platform an operator adds in
   * Harbor it cannot be known at build time, which is why nothing in this app
   * is filed under it. It addresses a row; `zernio_id` identifies a network.
   */
  id: string
  name: string
  /**
   * Zernio's wire slug (`twitter`, `linkedin`, …) — the stable key every piece
   * of our own display metadata and per-network behaviour is filed under
   * (CON-292). See `lib/platformDictionary`.
   */
  zernio_id: string
  /**
   * Whether an operator has turned this platform on. The list endpoint already
   * filters to enabled rows, so this is `true` for everything we receive there
   * — it is on the type because the detail route does not filter, and because
   * a post scheduled before a platform was disabled still refers to it.
   */
  enabled: boolean
  /** Whether an account can be connected for it. */
  connect_supported: boolean
  /**
   * How an account is connected (CON-589): `oauth` is Zernio's sign-in
   * redirect, `telegram_bot` is Zernio's bot made an admin of a chat. Absent
   * from an API that predates the column, which means `oauth`.
   */
  connect_mode?: 'oauth' | 'telegram_bot'
  /**
   * `false` for a network that shares no post or follower numbers (Telegram);
   * the app then shows that instead of empty figures. Absent means `true`.
   */
  analytics_supported?: boolean
  /** A published post's text can still be changed from Ogen (Telegram). */
  live_edit_supported?: boolean
  post_types: Record<string, string>
  /**
   * The subset of `post_types` Zernio can actually publish — the operator's
   * choice, edited in Harbor. This is the platform's post-type vocabulary;
   * `lib/platformDictionary` only supplies wording and release flags for the
   * slugs it knows, and names the rest from `post_types` (CON-311).
   */
  supported_post_types: string[]
  /** Operator-controlled display order; the list endpoint is already sorted. */
  sort_order: number
  cadence: string
  /** Prose, shown as-is in workspace settings. Not machine-readable. */
  constraints: string
  text_constraints: TextConstraints
  video_constraints: VideoConstraints
  /**
   * Only the alt-text cap is read off the image rules — the rest are
   * overridden in `lib/platformMedia.ts`. Optional because an API older than
   * the cap sends no such key; read it through `altTextLimit()`.
   */
  image_constraints?: { max_alt_text_chars?: number }
  created_at: string
  updated_at: string
  publishers?: PlatformPublisher[]
}

export type CampaignTypePhase = {
  id: string
  campaign_type_id: string
  name: string
  purpose: string
  sequence: number
}

/**
 * `name` is the slug, and the only part of the row the UI reads for display —
 * it keys into `lib/campaignTypeDictionary` for the label, the sentence, and
 * the icon. The response also carries `label` and `description`; they are left
 * off this type on purpose, so nobody wires seeded copy back into the UI.
 */
export type CampaignType = {
  id: string
  name: string
  is_system: boolean
  phases?: CampaignTypePhase[]
}

export type Campaign = {
  id: string
  name: string
  description: string
  target_persona: string
  key_messages: string
  tone_guidelines: string
  /**
   * The Brand voice and audience this campaign writes in (CON-245), or `null`
   * where it has not chosen. Both supersede the legacy prose above rather than
   * joining it: the server injects a resolved voice *instead of*
   * `tone_guidelines`, and a resolved audience instead of `target_persona`, so
   * that a stale prose line cannot contradict the voice.
   *
   * Read them through `components/brand/binding`, never directly — a reference
   * to a deleted entry has to fall through to the level below it.
   */
  brand_voice_id: string | null
  brand_audience_id: string | null
  use_assets: boolean
  asset_ids: string[]
  target_platforms: CampaignPlatform[]
  campaign_type_id: string
  /**
   * The type can no longer change, because at least one post is planned
   * against one of its phases (CON-166). Computed, not latched: delete every
   * phased post and it unlocks. The PUT refuses a type change while it holds
   * (409 `campaign_type_locked`), so this only decides what the picker offers.
   */
  type_locked: boolean
  /**
   * When this campaign was put away, or null while it is in the active set
   * (CON-156). Archiving is the reversible half of the lifecycle that replaced
   * `status`, which is gone from the client entirely: `draft` and `active` both
   * meant active, the UI never showed either, and the server now creates every
   * campaign active.
   *
   * A deleted campaign is stamped rather than dropped server-side, but it is
   * excluded from every read — so `deleted_at` is deliberately not modelled
   * here. There is no screen that could ever receive one.
   */
  archived_at: string | null
  start_date: string | null
  end_date: string | null
  /**
   * The post goal's rate: posts per `goal_cadence` period, **not** a
   * whole-campaign total (CON-182 reinterpreted the column, and backfilled
   * every existing campaign to a monthly cadence). Read it through
   * `lib/postGoal`, never as a total.
   */
  estimated_post_count: number | null
  goal_cadence: GoalCadence
  /**
   * Scheduling settings (CON-181), which the content-plan flow places every
   * generated draft by. `publishing_time` is a zero-padded 24-hour "HH:MM" read
   * in `timezone`; `timezone` is an IANA name where `""` means UTC;
   * `publishing_days` is the enabled weekday set as lowercase `"mon"`…`"sun"`
   * tokens; `spread_minutes` is the ± jitter around the time. See
   * `lib/campaignScheduling`.
   */
  publishing_time: string
  timezone: string
  publishing_days: string[]
  spread_minutes: number
  language: string
  budget: number | null
  currency: string
  tag_ids: string[]
  tags: Tag[]
  platforms: Platform[]
  campaign_type?: CampaignType | null
  created_by: string
  created_at: string
  updated_at: string
}

export type CreateCampaignPayload = {
  name: string
  campaign_type_id: string
  description?: string
  target_persona?: string
  key_messages?: string
  tone_guidelines?: string
  /**
   * The Brand refs are **presence-aware** (CON-245), like the two document
   * fields below them and unlike everything else here: leaving one out keeps
   * whatever the campaign already has, sending `null` clears it.
   *
   * That is why `campaignToPayload` does not round-trip them the way it
   * round-trips the rest — an ordinary save omits them and cannot clobber a
   * binding written from another screen. Pass one as an override to change it,
   * which is the only thing that should ever set it.
   */
  brand_voice_id?: string | null
  brand_audience_id?: string | null
  /**
   * Deliberately no `use_assets` / `asset_ids`. The campaign's documents are
   * attached and detached through the CON-233 membership endpoints, which are
   * atomic and derive the flag from the set — and the PUT reads both fields as
   * presence-aware, so leaving them out is what preserves them. A payload that
   * could name them is one an autosave could restate a stale copy of.
   */
  target_platforms?: CampaignPlatform[]
  start_date?: string | null
  end_date?: string | null
  estimated_post_count?: number | null
  goal_cadence?: GoalCadence
  /**
   * Omitting any of these does not leave the stored value alone — the server
   * normalizes an absent field to its default (09:00 / UTC / every day / ±15),
   * so a partial payload silently resets the campaign's schedule. Build every
   * update through `campaignToPayload`, which round-trips them.
   */
  publishing_time?: string
  timezone?: string
  publishing_days?: string[]
  spread_minutes?: number
  budget?: number | null
  currency?: string
  language?: string
  tag_ids?: string[]
}

export type UpdateCampaignPayload = CreateCampaignPayload

/**
 * The PUT's answer: the campaign, plus whether the save threw away a
 * hand-edited phase plan (CON-166). A type change always does; a date change
 * does when it would leave a phase with no days. Absent when nothing was reset.
 */
export type UpdateCampaignResponse = Campaign & { phase_plan_reset?: boolean }

/**
 * Where a campaign's phase windows come from (CON-166): split evenly over its
 * dates, edited by hand, or nowhere yet because it has no dates.
 */
export type PhasePlanSource =
  | 'derived'
  | 'manual'
  | 'unscheduled'
  /**
   * No end date (CON-514): a type's one phase runs from the start date with
   * `end_date` null; a type with more has no dates until an end is set.
   */
  | 'open_ended'

/**
 * One phase of the campaign's type, with the window it runs in. Both dates
 * are inclusive `YYYY-MM-DD`, and both are null while the plan is
 * `unscheduled`.
 */
export type CampaignPhaseWindow = {
  phase_id: string
  sequence: number
  name: string
  purpose: string
  start_date: string | null
  end_date: string | null
  post_count: number
}

/**
 * `GET /api/campaigns/:id/phases`. Phases arrive ordered by `sequence`, and a
 * plan is only ever stored whole — there is no half-edited state.
 */
export type CampaignPhasePlan = {
  campaign_id: string
  campaign_type_id: string
  source: PhasePlanSource
  type_locked: boolean
  phases: CampaignPhaseWindow[]
}

/** One window of a `PUT …/phases`, which always carries every phase. */
export type PhaseWindowInput = {
  phase_id: string
  start_date: string
  end_date: string
}
