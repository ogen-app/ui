import type { PlatformValidationError } from '@/types/attachments'
import type { Campaign, PublisherAccount } from '@/types/campaigns'
import type { Asset } from '@/types/content'
import type { ContentFormatId } from '@/lib/contentFormats'

/**
 * `planned` is a post with theses and no body yet (CON-449): compiled from
 * ideas, it holds a title and its `draft_thesis` note, counts toward the goal,
 * and becomes a `draft` the moment it gains a body. It can only move to draft.
 */
export type PostStatus =
  | 'planned'
  | 'draft'
  | 'ready_for_publish'
  | 'scheduled'
  | 'scheduled_for_manual_publishing'
  | 'failed'
  | 'published'
  | 'not_published'

export type PostCTAType = 'link' | 'button' | 'none'

/**
 * One post of a message, as much of it as a calendar needs to draw the whole
 * message without loading every post (CON-632).
 */
export type PieceMember = {
  post_id: string
  platform_id: string
  social_account_id: string
  post_type: string
  status: PostStatus
  scheduled_at: string | null
  /** See `Post.behind_original` (CON-634). Absent from an older API. */
  behind_original?: boolean
  original_changed_at?: string | null
}

/**
 * A post's message — its original and the adaptations — as every post read
 * carries it (CON-632). `members` is the whole message whatever the read's
 * filters, in the server's member order; `ready` counts those that are
 * `ready_for_publish`, `scheduled` or `published`.
 */
export type PieceSummary = {
  id: string
  original_post_id: string
  /** Whether the post carrying this summary is the original. */
  is_original: boolean
  size: number
  ready: number
  members: PieceMember[]
}

/** Why a shift left a post of the message where it was (CON-633). */
export type ShiftSkipReason = 'published' | 'scheduled' | 'unscheduled'

/**
 * `POST /api/pieces/:id/shift`: which posts of the message moved and which
 * stayed. The server's answer, not a prediction — read what moved from here.
 */
export type ShiftResult = {
  moved: string[]
  skipped: { post_id: string; reason: ShiftSkipReason }[]
}

/** `GET /api/posts/:id/piece`: every post of the message, in member order. */
export type PieceDetail = {
  piece: {
    id: string
    campaign_id: string
    original_post_id: string
    created_at: string
  }
  posts: Post[]
}

/**
 * What became of a post's first comment (CON-360). Written by the publish
 * workers only, and `null` until the post goes live — or for good, when the
 * post went live without one.
 *
 * - `delegated` — it rode the publish request (delay 0) and Zernio posted it
 *   with the post. Zernio reports nothing further, so this is final.
 * - `pending` — the post is live and Ogen posts the comment once the delay
 *   has passed.
 * - `posted` / `failed` — the delayed comment's outcome.
 * - `skipped` — the post never went live, so neither did the comment.
 */
export type FirstCommentStatus =
  'pending' | 'delegated' | 'posted' | 'failed' | 'skipped'

/** The minutes after publish a first comment may wait. `0` is with the post. */
export const FIRST_COMMENT_DELAYS = [0, 1, 3, 5, 10] as const
export type FirstCommentDelay = (typeof FIRST_COMMENT_DELAYS)[number]

/**
 * One message of a thread (CON-284). Index 0 is the root and the rest become
 * replies in order.
 *
 * An object rather than a bare string because the column is `jsonb` and the
 * server reads `{content}` — per-message media is *not* in here, it is the
 * attachments' `segment_index`.
 */
export type ThreadSegment = { content: string }

/**
 * One message of a split the server has worked out but not stored
 * (`POST /api/posts/thread/preview`).
 *
 * `char_count` is code points, the platforms' own unit and the one
 * `max_content_chars` is measured in — so it is taken from the answer rather
 * than recounted here, where a different idea of a character would show a
 * count the publish gate disagrees with.
 */
export type ThreadPreviewSegment = {
  content: string
  char_count: number
  /**
   * Where the post sits in the submitted body (CON-553): code point offsets,
   * `end` exclusive, covering the post's own text and never a divider line.
   * The auto split re-joins pieces, so `content` can differ from the body's
   * text at `[start, end)`.
   */
  start: number
  end: number
  /**
   * Why the post ends here: at the author's divider, where the splitter cut
   * at the limit, or because it is the last one.
   */
  break: 'divider' | 'auto' | 'end'
  /**
   * The gate's failures for this post alone. The same errors are also in the
   * answer's top-level `errors`, which carries the whole-thread ones too.
   */
  errors: PlatformValidationError[]
}

/**
 * What a body would publish as, asked of the server before anything is saved
 * (CON-284 R2).
 *
 * The endpoint runs the same `SplitThread` the write path runs and then the
 * same publish gate, so this is not an approximation of the outcome — it *is*
 * the outcome, minus the persisting. Attachments are deliberately not
 * considered: a preview knows nothing about which message carries which file,
 * so per-message media rules stay this client's job (`lib/threadSequence`).
 */
export type ThreadPreview = {
  segments: ThreadPreviewSegment[]
  /**
   * The per-message ceiling the split was packed to. `0` means the server had
   * none to use — a draft with no platform picked yet — in which case the body
   * comes back whole unless it carries dividers.
   */
  limit: number
  /** The most posts a thread may have — Harbor's `max_thread_segments`. */
  max_segments: number
  valid: boolean
  errors: PlatformValidationError[]
}

/**
 * Advice on a pin that never blocks it (`GET /api/posts/:id/advice`,
 * CON-590). `code` decides the words; `message` is the server's English, kept
 * for a code this build doesn't know yet.
 */
export type PostAdvice = {
  code:
    | 'image_not_2_3'
    | 'alt_text_missing'
    | 'link_missing'
    | 'link_repeated'
    | (string & {})
  message: string
  /** The attachment it is about, for the image advice. */
  attachment_id?: string
  /** How many other pins share the link, for `link_repeated`. */
  count?: number
}

/** Whether generated work drew on the user's own material (CON-448). */
export type GroundingMode = 'grounded' | 'exploratory'

/**
 * A post's network switches (CON-589) — Telegram's, the only network that has
 * any today. Every key is optional: an absent one is the network's default,
 * and `link_preview` absent means on.
 */
export type PlatformOptions = {
  /** Sends the post without a sound. */
  disable_notification?: boolean
  /** A card for the first link; absent is on. */
  link_preview?: boolean
  /** Subscribers can't forward or save the post. */
  protect_content?: boolean
  /** A supergroup's forum topic; absent is General. */
  message_thread_id?: number
  /** Ogen's own name for the topic — Telegram can't list them. */
  message_thread_name?: string
  /** A pin's own settings (CON-590); only on a Pinterest post. */
  pinterest?: PinterestOptions
}

/**
 * A pin's board, cover and AI label (CON-590). Every key is optional: no board
 * is the campaign's default for the account, then the account's own.
 */
export type PinterestOptions = {
  board_id?: string
  /** Ogen's copy of the board's name, so a read can say it without a fetch. */
  board_name?: string
  /** Pinterest's "AI modified" label on the pin. */
  is_ai_generated?: boolean
  /** A Video Pin's cover: a frame, in milliseconds from the start… */
  cover_key_frame_ms?: number
  /** …or an image's address. */
  cover_url?: string
}

export type Post = {
  id: string
  campaign_id: string
  platform_id: string
  platform_post_type: string
  /**
   * Which of the platform's connected accounts this post publishes as
   * (CON-150). Empty when unspecified: the submit worker then auto-selects
   * the platform's single account, or refuses when there is more than one.
   */
  social_account_id: string
  title: string
  content: string
  /**
   * The ordered messages this post publishes as, when it is a thread (CON-284)
   * — `[]` for every ordinary post, and for a thread nobody has saved yet.
   *
   * **Read-only, and the server's own arithmetic.** The words live in
   * `content`, exactly as they do for every other post type; the server splits
   * that body on every write and stores the result here (R2's `SplitThread`).
   * Sending it back is not an error — it is *ignored* — so it is absent from
   * `PostPayload` altogether, which is the honest shape: there is no way for
   * this client to disagree with the server about where the breaks fall.
   *
   * What it is good for is reading: it is the only account of the split that
   * cannot drift, and `POST /api/posts/thread/preview` answers the same
   * question for a body that has not been saved yet. See
   * `docs/technical-decisions.md#thread-sequence`.
   */
  thread_segments: ThreadSegment[]
  media_urls: string[]
  /**
   * The picture a calendar card is backed by (CON-247): the post's first
   * attachment a browser can draw — the thread root first, then by position;
   * a PDF's rendered first page, a video's poster frame, an image itself.
   * Omitted when nothing qualifies (HEIC/TIFF, a video with no poster).
   *
   * **A presigned GET that expires in 15 minutes**, like an attachment's
   * `thumbnail_url` — CON-247 shipped it public and CON-368 signed it, because
   * the bucket serves no anonymous reads. So it is never stored anywhere, and
   * the lists that carry it refetch inside the window (`PRESIGN_REFRESH_MS`).
   * It is never read off a request either, so it is absent from `PostPayload`;
   * and an attachment write returns no post, so whoever adds, moves or removes
   * a file makes the post lists stale for the card to see the new cover
   * (`invalidatePostLists`).
   */
  cover_url?: string
  scheduled_at: string | null
  published_at: string | null
  status: PostStatus
  cta_type: PostCTAType
  cta_url: string
  target_audience_notes: string
  /**
   * The documents this post writes from — and the post assistant's entire
   * reading list, not a label (see `lib/postSources`). Generated posts arrive
   * with the subset of retrieved assets the model drew on (CON-118); the
   * Sources card is where a person changes it.
   */
  used_asset_ids: string[]
  campaign_type_phase_id: string | null
  /**
   * The publisher's own id for this post, set when it went out through a
   * publisher — either by auto-publish or by verifying a manual one
   * (CON-149). Absent means nothing links this post to the thing that was
   * actually posted, so its analytics can never resolve; that absence is
   * what the "add post link" affordance keys off.
   *
   * Read-only: the server owns it, and it is deliberately not in
   * `PostPayload` — an autosave must never write it back.
   */
  publisher_post_id?: string
  /**
   * Why the post failed to publish (CON-200): `<code>: <message>`, written by
   * the publishing worker. Omitted when empty. Read it through
   * `lib/postFailure`, never verbatim — the code is ours to word and the
   * message is Go prose.
   *
   * Read-only, like `publisher_post_id`, and **not cleared** when the post
   * leaves `failed` — so it means something only while the status says so.
   */
  failure_reason?: string
  /**
   * The platform permalink for the live post (CON-165) — `""` until there is
   * one. Written server-side from Zernio when a post publishes, and by the
   * manual `verify-external` path from the URL the user pasted.
   *
   * Unlike `publisher_post_id` this one *is* on `PostPayload`, and has to be:
   * the PUT is whole-resource and assigns the field unconditionally, so a
   * payload that omits it clears the permalink. It stays writable after
   * publish on purpose — recording a link is a post-publish act — which is
   * also why it is not among the fields CON-251's content lock freezes.
   */
  published_url: string
  /**
   * This post's own Brand voice and audience (CON-245), or `null` where it
   * takes the campaign's. `brand_voice_id` is also written *for* the post by
   * the generation flows — `content_plan` picks a voice per post as it plans —
   * so a post can arrive already bound without anyone having chosen here.
   *
   * Read-only through this type: both are written by `setPostBrand`
   * (`PUT /api/posts/:id/brand`) and deliberately absent from `PostPayload`.
   * The whole-post PUT reads them presence-aware, so an autosave that omits
   * them leaves the binding alone — which is the point of the targeted
   * endpoint, and why the picker never has to round-trip the post.
   */
  brand_voice_id: string | null
  brand_audience_id: string | null
  /**
   * Text posted under the live post (CON-360) — `""` for none — and how long
   * after publishing it goes out. Plain text, trimmed by the server.
   */
  first_comment: string
  first_comment_delay_minutes: FirstCommentDelay
  /**
   * The network switches (CON-589), or `null` when the post sets none.
   * Optional because an API older than the column sends no key; restated by
   * the autosave like `first_comment`, and inside CON-251's lock.
   */
  platform_options?: PlatformOptions | null
  /**
   * When the live post was deleted from its Telegram chat from Ogen. The post
   * stays `published` — that is history — and this says it is gone.
   */
  unpublished_at?: string
  /**
   * The last moment a published Telegram post can still be deleted from its
   * chat (a bot may delete its messages for 48 hours). Absent once it can't.
   */
  unpublish_until?: string
  /**
   * What is worth knowing before a Telegram post goes out but doesn't stop it
   * — `telegram_bot_sender`, `telegram_formatting_downgraded`. Server-worded
   * keys, read on a single post's read.
   */
  publish_notes?: string[]
  /**
   * The comment's outcome, written by the publish workers and never by this
   * client. The other three are **omitted** when empty rather than sent as
   * `null`.
   */
  first_comment_status: FirstCommentStatus | null
  first_comment_id?: string
  first_comment_posted_at?: string
  first_comment_error?: string
  /**
   * The rhetorical shape the post takes (CON-264/329) — one of
   * `lib/contentFormats`'s slugs, or `null` for none, which is the normal case.
   * Not `platform_post_type`: that is the container, this is the shape.
   *
   * A slug this build does not know can arrive from a newer one; it is read
   * through `normalizeContentFormat` wherever it is drawn, and restated as-is.
   */
  content_format: ContentFormatId | null
  /**
   * The ISO 639-1 language the body is written in (CON-612): set when a flow
   * writes the post, then what Post quality detects. Server-owned; empty when
   * unknown. Optional because a client-built post has none yet.
   */
  language?: string
  /**
   * The language the owner chose to keep although it isn't the campaign's;
   * empty when none. Quiets the mismatch notice until the body changes to yet
   * another language.
   */
  language_kept?: string
  /**
   * The series it was made for (CON-496) — set when it is compiled or drafted
   * from a series idea, `null` otherwise. Server-owned here: presence-aware on
   * the PUT, so `postToPayload` leaves it out and an autosave can't clear it.
   * Optional only because a post built on the client before the server
   * answered has none.
   */
  series_id?: string | null
  /**
   * Whether generation drew on the campaign's own documents (CON-448):
   * `exploratory` is written from general knowledge, and `null` is a post
   * nobody generated — unknown, never "not grounded". Written by the server
   * when the post is generated and carried through compile and clone; the PUT
   * starts from the stored row, so it is read-only here and absent from
   * `PostPayload`.
   */
  grounding_mode: GroundingMode | null
  /**
   * How many ideas it was made from (CON-485); 0 for one written directly.
   * Counted per read on the server, so it is read-only here.
   */
  idea_count?: number
  /**
   * The message this post carries with its other versions (CON-632): the
   * original and the posts adapted from it for other platforms, as the
   * calendar draws them together. `null` for a post in none. The screen has
   * no noun for it; the API calls it a piece.
   *
   * Read-only, and the server's own count — `ready` is never recomputed here.
   * Loaded per read like `cover_url`, so it is absent from `PostPayload`.
   * Optional because a streamed assistant draft and an older API carry none.
   */
  piece?: PieceSummary | null
  /**
   * The version of the original this adaptation was made from; `null` for an
   * original or a post in no message. Read-only, like `piece`.
   */
  adapted_from_version_id?: string | null
  /**
   * An adaptation whose original's text changed since it was made or last
   * caught up (CON-634). The server sends false for an original, a published
   * post and a post in no message; absent — an older API — reads as false.
   */
  behind_original?: boolean
  /** When the original changed, while `behind_original`; `null` otherwise. */
  original_changed_at?: string | null
  created_by: string
  created_at: string
  updated_at: string
  campaign: Campaign | null
  platform: {
    id: string
    name: string
    post_types: Record<string, string>
    cadence: string
    constraints: string
    created_at: string
    updated_at: string
  } | null
  /**
   * The chosen account, hydrated. Optional on the wire (`omitempty`), and
   * the server hydrates disconnected accounts too — so a post that already
   * went out can still name the account it went out as, long after that
   * account left the platform's connected list.
   */
  social_account?: PublisherAccount | null
  /**
   * `used_asset_ids`, hydrated by the server on every read and write. Free
   * detail: the editor names what it reads from without fetching the asset
   * list, which carries every document's full markdown.
   */
  used_assets: Asset[]
  campaign_type_phase: unknown | null
}

/**
 * The slim per-post projection behind the Campaigns list (CON-152) — exactly
 * the fields `lib/campaignReadiness` reads, and nothing else. No title, no
 * content, no hydrated relations: those are the payload, and the list only
 * ever renders counts derived from them.
 *
 * A full `Post` structurally satisfies this, which is the point. The readiness
 * rules are typed against `PostSummary`, so the Campaigns list can feed them
 * projections while the Overview screen keeps feeding them real posts — one
 * rule set, no divergence (docs/attention-rules.md).
 */
export type PostSummary = Pick<
  Post,
  | 'id'
  | 'campaign_id'
  | 'status'
  | 'scheduled_at'
  | 'published_at'
  | 'platform_id'
  | 'platform_post_type'
  | 'campaign_type_phase_id'
  | 'media_urls'
  | 'created_at'
  | 'updated_at'
>

/** One campaign's projected posts, as the server groups them. */
export type CampaignPostSummary = {
  campaign_id: string
  posts: PostSummary[]
}

/**
 * `GET /api/campaigns/summaries`. Campaigns with no posts are simply absent —
 * the client defaults them to an empty list rather than the server sending a
 * row per empty campaign.
 */
export type CampaignSummariesResponse = {
  summaries: CampaignPostSummary[]
  generated_at: string
}

export const DELETABLE_STATUSES: PostStatus[] = [
  'draft',
  'failed',
  'not_published',
]

export type PostPayload = {
  campaign_id: string
  platform_id?: string
  platform_post_type?: string
  social_account_id?: string
  title?: string
  content?: string
  media_urls?: string[]
  scheduled_at?: string | null
  published_at?: string | null
  status?: PostStatus
  cta_type?: PostCTAType
  cta_url?: string
  target_audience_notes?: string
  used_asset_ids?: string[]
  campaign_type_phase_id?: string | null
  /** Round-tripped, never omitted — see `Post.published_url`. */
  published_url?: string
  /**
   * Presence-aware (CON-360): omitted leaves the stored value alone, `""`
   * clears the comment. The delay must be one of `FIRST_COMMENT_DELAYS` —
   * anything else, `null` included, is a 400.
   */
  first_comment?: string
  first_comment_delay_minutes?: FirstCommentDelay
  /**
   * Presence-aware (CON-329): omitted leaves the stored value alone, `null`
   * clears it. `""` and an unknown slug are both a 400, and a change on a
   * `scheduled` or `published` post is a 409 — restating the stored value is
   * not a change.
   */
  content_format?: ContentFormatId | null
  /**
   * Presence-aware (CON-589): omitted keeps the stored switches, `null`
   * clears them. Restated by the autosave, which is their only writer. A new
   * account drops a pin's board on the server, a new platform all of them.
   */
  platform_options?: PlatformOptions | null
  /**
   * Presence-aware (CON-496): omitted keeps it, `null` clears it. Sent only
   * by a duplicate, which keeps the original's series as the server's clone
   * does.
   */
  series_id?: string | null
  /**
   * The version of the original this post now says what it says (CON-634):
   * sent once, on the save after a carry-over, which marks the adaptation
   * in step. Never restated — `usePost` adds it to one save only.
   */
  caught_up_to_version_id?: string
}
