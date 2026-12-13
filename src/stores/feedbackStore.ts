import { create } from 'zustand'
import { getActiveSpan } from '@sentry/react'
import i18next from 'i18next'
import { isTelemetryEnabled } from '@/observability/sentry'
import {
  DEFAULT_SWITCHES,
  type ContextSnapshot,
  type FeedbackSwitches,
} from '@/lib/feedbackContext'
import type {
  AssistantRating,
  FeedbackImpact,
  FeedbackType,
  UploadedFeedbackFile,
} from '@/services/api/feedback'
import { useViewContextStore } from './viewContextStore'

/**
 * The Send feedback sheet (CON-602): whether it is open, what it was opened
 * with, and the Assistant ratings given this session.
 *
 * App-level rather than a page's, so it stays open across navigation; the
 * context is read when the tester sends, not when they opened it.
 */
type FeedbackSheetState = {
  open: boolean
  /** What the opener asked for: a type, or a line to start the message. */
  opener: { type?: FeedbackType; prefill?: string } | null
  /** Bumped on every open, so the form re-reads its draft and opener. */
  openCount: number
  openSheet: (opener?: { type?: FeedbackType; prefill?: string }) => void
  closeSheet: () => void
  /** Ratings given this session, by Assistant message id. */
  ratings: Record<string, AssistantRating>
  setRating: (messageId: string, rating: AssistantRating | null) => void
}

export const useFeedbackStore = create<FeedbackSheetState>()((set) => ({
  open: false,
  opener: null,
  openCount: 0,
  openSheet: (opener) =>
    set((s) => ({
      open: true,
      opener: opener ?? null,
      openCount: s.openCount + 1,
    })),
  closeSheet: () => set({ open: false, opener: null }),
  ratings: {},
  setRating: (messageId, rating) =>
    set((s) => {
      const ratings = { ...s.ratings }
      if (rating) ratings[messageId] = rating
      else delete ratings[messageId]
      return { ratings }
    }),
}))

/** Where the tester is now, for `buildFeedbackContext`. */
export function currentSnapshot(): ContextSnapshot {
  let traceId: string | undefined
  if (isTelemetryEnabled()) {
    try {
      traceId = getActiveSpan()?.spanContext().traceId
    } catch {
      traceId = undefined
    }
  }
  let timeZone: string
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    timeZone = ''
  }
  return {
    pathname: window.location.pathname,
    screen: useViewContextStore.getState().location.screen,
    locale: i18next.language,
    timeZone,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    uiVersion: import.meta.env.VITE_APP_RELEASE ?? '',
    traceId,
  }
}

/**
 * A message in progress, kept per user in this browser until it is sent.
 * Attachment ids are kept with when they were uploaded: the server deletes an
 * upload nobody sent within 24 hours, so an older one is dropped on restore.
 */
export type FeedbackDraft = {
  type: FeedbackType
  message: string
  expected: string
  impact: FeedbackImpact | null
  rating: number | null
  quoteOk: boolean
  attachments: (UploadedFeedbackFile & { uploadedAt: number })[]
  switches: FeedbackSwitches
}

export const EMPTY_DRAFT: FeedbackDraft = {
  type: 'bug',
  message: '',
  expected: '',
  impact: null,
  rating: null,
  quoteOk: false,
  attachments: [],
  switches: DEFAULT_SWITCHES,
}

/** How long an unsent upload lives on the server. */
export const UPLOAD_LIFETIME_MS = 24 * 60 * 60_000

const draftKey = (userId: string) => `ogen.feedbackDraft.${userId}`

/**
 * The user's draft, with uploads past their lifetime dropped; `expired` says
 * some were, for the sheet's note. Unreadable storage is an empty draft.
 */
export function loadDraft(
  userId: string,
  now = Date.now(),
): { draft: FeedbackDraft; expired: boolean } {
  let stored: Partial<FeedbackDraft> | null
  try {
    const raw = localStorage.getItem(draftKey(userId))
    stored = raw ? (JSON.parse(raw) as Partial<FeedbackDraft>) : null
  } catch {
    stored = null
  }
  if (!stored || typeof stored !== 'object') {
    return { draft: EMPTY_DRAFT, expired: false }
  }
  const draft: FeedbackDraft = {
    ...EMPTY_DRAFT,
    ...stored,
    switches: { ...DEFAULT_SWITCHES, ...stored.switches },
    attachments: Array.isArray(stored.attachments) ? stored.attachments : [],
  }
  const live = draft.attachments.filter(
    (a) => now - a.uploadedAt < UPLOAD_LIFETIME_MS,
  )
  return {
    draft: { ...draft, attachments: live },
    expired: live.length < draft.attachments.length,
  }
}

export function saveDraft(userId: string, draft: FeedbackDraft): void {
  try {
    localStorage.setItem(draftKey(userId), JSON.stringify(draft))
  } catch {
    // Storage full or blocked: the draft lives as long as the sheet does.
  }
}

export function clearDraft(userId: string): void {
  try {
    localStorage.removeItem(draftKey(userId))
  } catch {
    // Nothing to clear where nothing could be stored.
  }
}
