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
  FeedbackImpact,
  FeedbackType,
  UploadedFeedbackFile,
} from '@/services/api/feedback'
import { useViewContextStore } from './viewContextStore'

/** What an opener asks for: a type, or a line to start the message. */
export type FeedbackOpener = { type?: FeedbackType; prefill?: string }

/**
 * The Send feedback sheet (CON-602): whether it is open and what it was
 * opened with.
 *
 * App-level rather than a page's, so it stays open across navigation; the
 * context is read when the tester sends, not when they opened it.
 */
type FeedbackSheetState = {
  open: boolean
  opener: FeedbackOpener | null
  /**
   * Bumped when the sheet opens from closed, so the form starts again from
   * the draft. Opening an open sheet never bumps it: that would remount the
   * form and abort its uploads.
   */
  openCount: number
  /** Bumped when an opener reaches the open sheet, which the form applies. */
  openerSeq: number
  /**
   * A send is running. An opener arriving meanwhile waits in
   * `queuedOpener`: the form is frozen, and what is being sent must stay
   * what gets cleared.
   */
  sending: boolean
  queuedOpener: FeedbackOpener | null
  openSheet: (opener?: FeedbackOpener) => void
  closeSheet: () => void
  setSending: (sending: boolean) => void
}

export const useFeedbackStore = create<FeedbackSheetState>()((set) => ({
  open: false,
  opener: null,
  openCount: 0,
  openerSeq: 0,
  sending: false,
  queuedOpener: null,
  openSheet: (opener) =>
    set((s) => {
      if (opener && s.sending) return { open: true, queuedOpener: opener }
      if (!s.open) {
        return {
          open: true,
          opener: opener ?? null,
          openCount: s.openCount + 1,
        }
      }
      // Already open: a plain open has nothing to change.
      return opener ? { opener, openerSeq: s.openerSeq + 1 } : s
    }),
  closeSheet: () => set({ open: false, opener: null }),
  setSending: (sending) => set({ sending }),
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

/** The stored draft as it is now, to tell later whether it changed. */
export function draftMark(userId: string): string | null {
  try {
    return localStorage.getItem(draftKey(userId))
  } catch {
    return null
  }
}

/**
 * Clears the draft only if it is still `mark`: a draft changed since — an
 * opener's line, another tab's edit — is newer work, and stays.
 */
export function clearDraftIfUnchanged(userId: string, mark: string | null) {
  if (draftMark(userId) === mark) clearDraft(userId)
}
