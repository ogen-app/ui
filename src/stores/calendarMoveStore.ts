import { create } from 'zustand'
import type { MoveQuestion } from '@/lib/pieceMove'

/**
 * The calendar's open move question (CON-638): an original was just dragged
 * to another day and saved, and the calendar asks whether its adaptations
 * should move by the same days — a bar when every dated adaptation can, a
 * dialog when some can't.
 *
 * Page state: one question at a time, never timed out. A new drag replaces
 * it with none (`useMemberDrag`), and leaving the calendar drops it
 * (`MoveQuestion`); paging the week or month keeps it, and the landing
 * previews follow the days on screen.
 */
type CalendarMoveState = {
  question: MoveQuestion | null
  /** The shift is under way; the previews stay until its rows arrive. */
  moving: boolean
  /**
   * How many landing previews the grid on screen draws — one for every
   * movable adaptation whose landing day is on screen, a busy month cell's
   * after its density (CON-672) — so the bar only points at dashed lines
   * that are there.
   */
  drawn: number
  ask: (question: MoveQuestion) => void
  dismiss: () => void
  setMoving: (moving: boolean) => void
  setDrawn: (drawn: number) => void
}

export const useCalendarMoveStore = create<CalendarMoveState>((set) => ({
  question: null,
  moving: false,
  drawn: 0,
  ask: (question) => set({ question, moving: false }),
  dismiss: () => set({ question: null, moving: false }),
  setMoving: (moving) => set({ moving }),
  setDrawn: (drawn) => set((s) => (s.drawn === drawn ? {} : { drawn })),
}))
