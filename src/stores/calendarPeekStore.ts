import { create } from 'zustand'

/**
 * The calendar's page state for an original and its adaptations (CON-637):
 * which message the peek is open on, which post is under the peek's cursor —
 * one state for the peek and the week, so the week greys the same post — and
 * whether a card is being dragged, which no hover card opens during.
 *
 * Page state, not the URL: a peek is a glance, not a place to link to, and it
 * closes when the route changes (`CalendarPeek`).
 */
type CalendarPeekState = {
  /** The message the peek shows, or `null` while it is closed. */
  pieceId: string | null
  /** The post it was opened from — the address `GET …/piece` takes. */
  fromPostId: string | null
  /**
   * Opened from the post's own row (Space, a hover hint) rather than from
   * the footer or "N more", which put the cursor on the first row instead.
   */
  fromRow: boolean
  /** The post under the peek's pointer or its ↑↓ cursor. */
  hoveredPostId: string | null
  /** A card or a line is being dragged somewhere on the calendar. */
  dragging: boolean
  /**
   * What had focus when the peek opened — Esc and the close button give it
   * back. Read at `open`, before the peek moves focus into itself.
   */
  opener: HTMLElement | null
  /**
   * The folded line that has focus, which stays drawn while it does — see
   * `foldedShown`. Set by the folded block, read by it and by the week's
   * ladder, so the two count the same lines.
   */
  heldFold: string | null
  /**
   * The original "Adapt to other platforms" is open on (CON-639) — from `a`
   * on a post or the peek's row — and its campaign, which the workspace
   * calendar has no other way to name.
   */
  adapting: { originalPostId: string; campaignId: string } | null
  open: (pieceId: string, fromPostId: string, fromRow: boolean) => void
  close: () => void
  hover: (postId: string | null) => void
  setDragging: (dragging: boolean) => void
  holdFold: (postId: string | null) => void
  adapt: (target: { originalPostId: string; campaignId: string }) => void
  stopAdapting: () => void
}

export const useCalendarPeekStore = create<CalendarPeekState>((set) => ({
  pieceId: null,
  fromPostId: null,
  fromRow: false,
  hoveredPostId: null,
  dragging: false,
  opener: null,
  heldFold: null,
  adapting: null,
  open: (pieceId, fromPostId, fromRow) =>
    set({
      pieceId,
      fromPostId,
      fromRow,
      hoveredPostId: null,
      opener:
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null,
    }),
  close: () =>
    set({
      pieceId: null,
      fromPostId: null,
      fromRow: false,
      hoveredPostId: null,
      opener: null,
    }),
  hover: (hoveredPostId) => set({ hoveredPostId }),
  setDragging: (dragging) => set({ dragging }),
  holdFold: (heldFold) => set({ heldFold }),
  adapt: (adapting) => set({ adapting }),
  stopAdapting: () => set({ adapting: null }),
}))

/** Whether the peek's cursor is on `postId`, for the week to grey it. */
export const selectPeekHovers =
  (postId: string) => (state: CalendarPeekState) =>
    state.hoveredPostId === postId
