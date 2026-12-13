import { apiJson, apiVoid } from './http'
import { ApiError } from './errors'
import { putToStorage } from './storageUpload'

/**
 * Beta feedback (CON-600/602): what a tester sends from the Send feedback
 * sheet, the prompt card and the Assistant's thumbs, and what they read back
 * on Your feedback.
 *
 * The server is the source of truth for every limit (`getFeedbackConfig`) and
 * for every status's words (`status_label`): the ui never names a status
 * itself, because a status means something different per type ("Fixed" for a
 * bug, "Shipped" for an idea).
 */

export type FeedbackType = 'bug' | 'idea' | 'question' | 'praise'

export type FeedbackStatus =
  | 'new'
  | 'in_review'
  | 'backlog'
  | 'in_development'
  | 'done'
  | 'rejected'
  | 'duplicate'

/** The list's filter: open is received, under review, accepted, in progress. */
export type FeedbackState = 'all' | 'open' | 'closed'

/** How much an idea would help. */
export type FeedbackImpact = 'nice_to_have' | 'saves_time' | 'blocking'

/** Why an Assistant answer was off. */
export type AssistantReason =
  'made_up' | 'off_brand' | 'ignored_request' | 'too_long' | 'other'

export type FeedbackAttachmentKind = 'image' | 'video' | 'file'

export type FeedbackConfig = {
  maxFiles: number
  maxFileBytes: number
  /** MIME types the upload area takes. */
  acceptedTypes: string[]
  /** Thumbs under Assistant replies. */
  assistantThumbs: boolean
  /** The milestone prompt card. */
  prompts: boolean
}

/**
 * What is sent with an item, in the wire's own shape (`feedback.ClientContext`
 * in the Go repo). References and environment only — never what is on the
 * screen: see `lib/feedbackContext`.
 */
export type FeedbackContext = {
  route?: string
  screen?: string
  campaign_id?: string
  post_id?: string
  ui_version?: string
  viewport?: string
  locale?: string
  tz?: string
  console_errors?: string[]
  sentry_trace_id?: string
  include_post: boolean
  include_errors: boolean
  include_recent_actions: boolean
  include_replay: boolean
}

export type FeedbackDetails = {
  /** Bug: what they expected instead. */
  expected?: string
  /** Idea: how much it would help. */
  impact?: FeedbackImpact
  /** Praise: Ogen may quote it with their first name. */
  quote_ok?: boolean
}

export type NewFeedback = {
  type: FeedbackType
  message: string
  details?: FeedbackDetails
  /** 1–5: praise's faces, or a faces prompt's answer. */
  rating?: number
  attachmentIds?: string[]
  context: FeedbackContext
  source?: 'form' | 'prompt'
  /** The prompt a `prompt` source answers. */
  promptKey?: string
}

export type CreatedFeedback = {
  id: string
  number: number
  /** `FB-1042`. */
  displayId: string
  status: FeedbackStatus
  statusLabel: string
}

export type FeedbackSummary = {
  id: string
  displayId: string
  type: FeedbackType
  /** The message's first line. */
  title: string
  status: FeedbackStatus
  statusLabel: string
  replyCount: number
  /** Public activity since the tester last opened it. */
  unread: boolean
  createdAt: string
  /** Its last public activity — what the list sorts by. */
  updatedAt: string
}

/** All the tester's items in the workspace, whatever the page's filter. */
export type FeedbackCounts = {
  all: number
  open: number
  closed: number
  unread: number
}

export type FeedbackPage = {
  items: FeedbackSummary[]
  counts: FeedbackCounts
  nextCursor: string | null
}

export type FeedbackAttachment = {
  id: string
  kind: FeedbackAttachmentKind
  name: string
  size: number
  /** Signed; null once purged. */
  url: string | null
  /** Removed after the retention period; the tile says so. */
  purged: boolean
}

export type FeedbackTimelineEntry = {
  kind: 'message' | 'status'
  /** A reply's text. */
  body?: string
  /** Who signed a reply — "Serhii · Ogen team". */
  authorLabel?: string
  fromLabel?: string
  toLabel?: string
  reasonLabel?: string
  at: string
}

export type FeedbackDetail = {
  id: string
  displayId: string
  type: FeedbackType
  message: string
  details: FeedbackDetails
  rating: number | null
  status: FeedbackStatus
  statusLabel: string
  attachments: FeedbackAttachment[]
  timeline: FeedbackTimelineEntry[]
  /** The display id of the report this one was merged into. */
  mergedInto: string | null
  createdAt: string
}

export type FeedbackPrompt = {
  key: string
  question: string
  answer: 'faces' | 'text'
}

/** A finalized upload, ready to bind to an item by `id`. */
export type UploadedFeedbackFile = {
  id: string
  kind: FeedbackAttachmentKind
  name: string
  size: number
  previewUrl?: string
}

export type AssistantRating = {
  value: 'up' | 'down'
  /** The bug report a down vote with reasons or a comment opened. */
  feedbackDisplayId?: string
}

type Wire = Record<string, unknown>

export async function getFeedbackConfig(): Promise<FeedbackConfig> {
  const raw = await apiJson<Wire>(
    '/api/feedback/config',
    'Unable to load feedback settings',
  )
  return {
    maxFiles: Number(raw.max_files) || 0,
    maxFileBytes: Number(raw.max_file_bytes) || 0,
    acceptedTypes: Array.isArray(raw.accepted_types)
      ? raw.accepted_types.filter((t): t is string => typeof t === 'string')
      : [],
    assistantThumbs: raw.assistant_thumbs === true,
    prompts: raw.prompts === true,
  }
}

export async function createFeedback(
  input: NewFeedback,
): Promise<CreatedFeedback> {
  const raw = await apiJson<Wire>('/api/feedback', 'Unable to send feedback', {
    method: 'POST',
    body: {
      type: input.type,
      message: input.message,
      details: input.details,
      rating: input.rating,
      attachment_ids: input.attachmentIds?.length
        ? input.attachmentIds
        : undefined,
      context: input.context,
      source: input.source,
      prompt_key: input.promptKey,
    },
  })
  return {
    id: String(raw.id),
    number: Number(raw.number),
    displayId: String(raw.display_id),
    status: raw.status as FeedbackStatus,
    statusLabel: String(raw.status_label ?? ''),
  }
}

function summary(raw: Wire): FeedbackSummary {
  return {
    id: String(raw.id),
    displayId: String(raw.display_id),
    type: raw.type as FeedbackType,
    title: String(raw.title ?? ''),
    status: raw.status as FeedbackStatus,
    statusLabel: String(raw.status_label ?? ''),
    replyCount: Number(raw.reply_count) || 0,
    unread: raw.unread === true,
    createdAt: String(raw.created_at),
    updatedAt: String(raw.updated_at),
  }
}

export async function listFeedback(
  opts: { state?: FeedbackState; cursor?: string; limit?: number } = {},
): Promise<FeedbackPage> {
  const params = new URLSearchParams()
  if (opts.state && opts.state !== 'all') params.set('state', opts.state)
  if (opts.limit) params.set('limit', String(opts.limit))
  if (opts.cursor) params.set('cursor', opts.cursor)
  const query = params.toString()
  const raw = await apiJson<Wire>(
    `/api/feedback${query ? `?${query}` : ''}`,
    'Unable to load your feedback',
  )
  const counts = (raw.counts ?? {}) as Wire
  return {
    items: Array.isArray(raw.items) ? (raw.items as Wire[]).map(summary) : [],
    counts: {
      all: Number(counts.all) || 0,
      open: Number(counts.open) || 0,
      closed: Number(counts.closed) || 0,
      unread: Number(counts.unread) || 0,
    },
    nextCursor: typeof raw.next_cursor === 'string' ? raw.next_cursor : null,
  }
}

function attachment(raw: Wire): FeedbackAttachment {
  return {
    id: String(raw.id),
    kind: (raw.kind as FeedbackAttachmentKind) ?? 'file',
    name: String(raw.name ?? ''),
    size: Number(raw.size) || 0,
    url: typeof raw.url === 'string' ? raw.url : null,
    purged: raw.purged === true,
  }
}

function timelineEntry(raw: Wire): FeedbackTimelineEntry {
  const opt = (v: unknown) => (typeof v === 'string' && v ? v : undefined)
  return {
    kind: raw.kind === 'status' ? 'status' : 'message',
    body: opt(raw.body),
    authorLabel: opt(raw.author_label),
    fromLabel: opt(raw.from_label),
    toLabel: opt(raw.to_label),
    reasonLabel: opt(raw.reason_label),
    at: String(raw.at),
  }
}

/** One of the caller's items. Reading it marks it seen on the server. */
export async function getFeedback(id: string): Promise<FeedbackDetail> {
  const raw = await apiJson<Wire>(
    `/api/feedback/${encodeURIComponent(id)}`,
    'Unable to load this feedback',
  )
  const merged = raw.merged_into as Wire | undefined
  return {
    id: String(raw.id),
    displayId: String(raw.display_id),
    type: raw.type as FeedbackType,
    message: String(raw.message ?? ''),
    details: (raw.details ?? {}) as FeedbackDetails,
    rating: typeof raw.rating === 'number' ? raw.rating : null,
    status: raw.status as FeedbackStatus,
    statusLabel: String(raw.status_label ?? ''),
    attachments: Array.isArray(raw.attachments)
      ? (raw.attachments as Wire[]).map(attachment)
      : [],
    timeline: Array.isArray(raw.timeline)
      ? (raw.timeline as Wire[]).map(timelineEntry)
      : [],
    mergedInto:
      merged && typeof merged.display_id === 'string'
        ? merged.display_id
        : null,
    createdAt: String(raw.created_at),
  }
}

/** The finalize's "try again in a minute": the image service is down. */
export const PROCESSING_UNAVAILABLE = 'processing_unavailable'

/** How long a finalize waits before each retry of a 503: two retries. */
const FINALIZE_RETRY_DELAYS_MS = [1_000, 3_000]

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Stores one file's bytes: presign, then PUT straight to storage. Returns the
 * upload id `finalizeFeedbackUpload` turns into an attachment. Kept apart from
 * the finalize so a finalize that failed is retried on its own, without
 * sending the bytes again.
 */
export async function storeFeedbackFile(
  file: File,
  opts: { onProgress?: (percent: number) => void; signal?: AbortSignal } = {},
): Promise<string> {
  const presigned = await apiJson<Wire>(
    '/api/feedback/attachments/presign',
    'Unable to start the upload',
    {
      method: 'POST',
      body: { filename: file.name, content_type: file.type, size: file.size },
    },
  )
  await putToStorage(String(presigned.url), file, {
    headers: (presigned.headers ?? {}) as Record<string, string>,
    onProgress: opts.onProgress,
    signal: opts.signal,
  })
  return String(presigned.upload_id)
}

/**
 * Turns stored bytes into an attachment. A finalize the image service
 * couldn't run (503 `processing_unavailable`) is retried twice with backoff
 * before the error reaches the caller, whose tile then offers a retry.
 */
export async function finalizeFeedbackUpload(
  uploadId: string,
  retryDelays: number[] = FINALIZE_RETRY_DELAYS_MS,
): Promise<UploadedFeedbackFile> {
  for (let attempt = 0; ; attempt++) {
    try {
      const raw = await apiJson<Wire>(
        '/api/feedback/attachments/finalize',
        'Unable to process the file',
        { method: 'POST', body: { upload_id: uploadId } },
      )
      return {
        id: String(raw.attachment_id),
        kind: (raw.kind as FeedbackAttachmentKind) ?? 'file',
        name: String(raw.name ?? ''),
        size: Number(raw.size) || 0,
        previewUrl:
          typeof raw.preview_url === 'string' ? raw.preview_url : undefined,
      }
    } catch (err) {
      const retryable =
        err instanceof ApiError &&
        err.status === 503 &&
        attempt < retryDelays.length
      if (!retryable) throw err
      await wait(retryDelays[attempt])
    }
  }
}

/** The one prompt due now, or null. */
export async function getFeedbackPrompt(): Promise<FeedbackPrompt | null> {
  const raw = await apiJson<{ prompt: Wire | null }>(
    '/api/feedback/prompts',
    'Unable to load the prompt',
  )
  const p = raw.prompt
  if (!p || typeof p.key !== 'string') return null
  return {
    key: p.key,
    question: String(p.question ?? ''),
    answer: p.answer === 'text' ? 'text' : 'faces',
  }
}

export function markFeedbackPromptShown(key: string): Promise<void> {
  return apiVoid(
    `/api/feedback/prompts/${encodeURIComponent(key)}/shown`,
    'Unable to record the prompt',
    { method: 'POST' },
  )
}

export function dismissFeedbackPrompt(key: string): Promise<void> {
  return apiVoid(
    `/api/feedback/prompts/${encodeURIComponent(key)}/dismiss`,
    'Unable to dismiss the prompt',
    { method: 'POST' },
  )
}

/**
 * Rates an Assistant answer by its stored message id. A down vote with
 * reasons or a comment also files a bug report about the answer.
 */
export async function rateAssistantMessage(
  messageId: string,
  rating: {
    value: 'up' | 'down'
    reasons?: AssistantReason[]
    comment?: string
  },
): Promise<AssistantRating> {
  const raw = await apiJson<Wire>(
    `/api/assistant/messages/${encodeURIComponent(messageId)}/rating`,
    'Unable to rate this answer',
    {
      method: 'PUT',
      body: {
        value: rating.value,
        reasons: rating.reasons?.length ? rating.reasons : undefined,
        comment: rating.comment || undefined,
      },
    },
  )
  return {
    value: raw.value === 'down' ? 'down' : 'up',
    feedbackDisplayId:
      typeof raw.feedback_display_id === 'string' && raw.feedback_display_id
        ? raw.feedback_display_id
        : undefined,
  }
}

export function clearAssistantRating(messageId: string): Promise<void> {
  return apiVoid(
    `/api/assistant/messages/${encodeURIComponent(messageId)}/rating`,
    'Unable to clear the rating',
    { method: 'DELETE' },
  )
}
