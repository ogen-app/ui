import { useMemo, useRef, useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WeeklyCalendar } from '@/components/campaigns/calendar/WeeklyCalendar'
import { MonthlyCalendar } from '@/components/campaigns/calendar/MonthlyCalendar'
import { PiecePeek } from '@/components/campaigns/calendar/PiecePeek'
import { CalendarSelectionContext } from '@/components/campaigns/calendar/calendarSelection'
import { usePieceKeys } from '@/components/campaigns/calendar/usePieceKeys'
import { MoveQuestionSlot } from '@/components/campaigns/calendar/MoveQuestion'
import {
  calendarRange,
  dayOnScreen,
} from '@/components/campaigns/calendar/date'
import { moveQuestionFor } from '@/lib/pieceMove'
import { useCalendarMoveStore } from '@/stores/calendarMoveStore'
import {
  DEFAULT_MONTH_FIELDS,
  DEFAULT_WEEK_FIELDS,
} from '@/components/campaigns/calendar/cardFields'
import { calendarSettingsKey } from '@/hooks/useCalendarSettings'
import { campaignKey } from '@/hooks/useCampaigns'
import { useListKeys } from '@/hooks/useListKeys'
import { pieceKey } from '@/lib/queryKeys'
import { cn } from '@/lib'
import type { Post } from '@/types/posts'
import {
  CAMPAIGN_ID,
  CAMPAIGN_NAME,
  MONTH_POSTS,
  PIECES,
  WEEK_POSTS,
  busy,
  moveAll,
  moveSome,
  readinessOf,
  singles,
} from './-fixtures'

const NONE_HIDDEN: number[] = []
/** The boards' week, for the move bar's "dashed lines" hint. */
const ON_SCREEN = dayOnScreen(
  calendarRange(new Date(2026, 11, 15), 'week', 0),
  [],
)
/** Tuesday and Wednesday only. */
const TUE_WED = [0, 1, 4, 5, 6]

/** The boards' week (Sun 13 – Sat 19 December 2026), and its month. */
const ANCHOR = new Date(2026, 11, 15)

/**
 * A query client per frame, seeded with everything the calendar reads, so
 * nothing waits on the API: the calendar settings (read without a user from
 * the `''` key), the campaign, and every message the peek can open.
 */
function seededClient(pictures: boolean, hiddenDays: number[]) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  qc.setQueryData(calendarSettingsKey(''), settingsFor(pictures, hiddenDays))
  qc.setQueryData(campaignKey(CAMPAIGN_ID), {
    id: CAMPAIGN_ID,
    name: CAMPAIGN_NAME,
    target_platforms: [],
  })
  for (const detail of PIECES) {
    qc.setQueryData(pieceKey(detail.piece.id), detail)
  }
  return qc
}

function settingsFor(pictures: boolean, hiddenDays: number[]) {
  return {
    firstDayOfWeek: 0,
    hiddenDays,
    imagePreviews: pictures,
    card: {
      week: { ...DEFAULT_WEEK_FIELDS, image: pictures },
      month: { ...DEFAULT_MONTH_FIELDS, image: pictures },
    },
  }
}

/**
 * A calendar as the campaign page draws it: the grid, ticking, the list keys
 * and — on the one frame that has it — the peek, over the frame's right.
 */
function Frame({
  posts,
  view = 'week',
  pictures = false,
  peek = false,
  ticked = [],
  height,
  width,
  hiddenDays = NONE_HIDDEN,
  move = false,
}: {
  posts: Post[]
  view?: 'week' | 'month'
  pictures?: boolean
  /** Weekdays left out, 0 = Sunday — to narrow a frame to the days it shows. */
  hiddenDays?: number[]
  peek?: boolean
  ticked?: string[]
  height: number
  width?: number
  /** The frame hosts the move question (CON-638). */
  move?: boolean
}) {
  const qc = useMemo(
    () => seededClient(pictures, hiddenDays),
    [pictures, hiddenDays],
  )
  return (
    <QueryClientProvider client={qc}>
      <FrameBody
        posts={posts}
        view={view}
        peek={peek}
        ticked={ticked}
        height={height}
        width={width}
        move={move}
      />
    </QueryClientProvider>
  )
}

function FrameBody({
  posts,
  view,
  peek,
  ticked,
  height,
  width,
  move,
}: {
  posts: Post[]
  view: 'week' | 'month'
  peek: boolean
  ticked: string[]
  height: number
  width?: number
  move: boolean
}) {
  const [selected, setSelected] = useState(() => new Set(ticked))
  const selection = useMemo(
    () => ({
      ticked: selected as ReadonlySet<string>,
      toggle: (id: string) =>
        setSelected((prev) => {
          const next = new Set(prev)
          if (!next.delete(id)) next.add(id)
          return next
        }),
    }),
    [selected],
  )
  const gridRef = useRef<HTMLDivElement>(null)
  const rowActions = usePieceKeys(posts, gridRef)
  useListKeys(gridRef, {
    selected: selected.size,
    onClear: () => setSelected(new Set()),
    pinned: 0,
    rowActions,
  })
  const Calendar = view === 'month' ? MonthlyCalendar : WeeklyCalendar
  return (
    <div
      className="relative flex overflow-hidden border border-border bg-primary"
      style={{ height, width }}
    >
      <div
        ref={gridRef}
        className="flex min-h-0 min-w-0 flex-1 flex-col px-3 pt-3"
      >
        <CalendarSelectionContext.Provider value={selection}>
          <Calendar campaignId={CAMPAIGN_ID} posts={posts} anchor={ANCHOR} />
        </CalendarSelectionContext.Provider>
      </div>
      {peek && <PiecePeek />}
      {move && <MoveQuestionSlot onScreen={ON_SCREEN} />}
    </div>
  )
}

function Section({
  n,
  title,
  children,
  note,
}: {
  n: string
  title: string
  note: string
  children: ReactNode
}) {
  return (
    <section className="flex flex-col gap-3" data-section={n}>
      <header className="flex flex-col gap-1">
        <h2 className="flex items-center gap-3 text-lg font-medium text-foreground">
          <span className="flex size-7 items-center justify-center border border-foreground text-sm">
            {n}
          </span>
          {title}
        </h2>
        <p className="max-w-3xl text-sm text-secondary-foreground">{note}</p>
      </header>
      {children}
    </section>
  )
}

function Toggle({
  on,
  onChange,
  label,
}: {
  on: boolean
  onChange: (on: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      className={cn(
        'h-8 border px-3 text-sm',
        on
          ? 'border-foreground bg-foreground text-primary'
          : 'border-border bg-primary text-foreground',
      )}
    >
      {label}
    </button>
  )
}

function MoveButtons() {
  const ask = useCalendarMoveStore((s) => s.ask)
  return (
    <div className="flex gap-2">
      <Toggle
        on={false}
        label="Ask: every adaptation can move"
        onChange={() =>
          ask(
            moveQuestionFor(
              moveAll.original,
              new Date(2026, 11, 15, 9),
              new Date(2026, 11, 16, 9),
            )!,
          )
        }
      />
      <Toggle
        on={false}
        label="Ask: two can't move"
        onChange={() =>
          ask(
            moveQuestionFor(
              moveSome.original,
              new Date(2026, 11, 11, 9),
              new Date(2026, 11, 14, 9),
            )!,
          )
        }
      />
    </div>
  )
}

export function CalendarAdaptationsHarness() {
  const [pictures, setPictures] = useState(false)
  const [month, setMonth] = useState(false)
  const standIn = useMemo(() => WEEK_POSTS.filter((p) => p.id !== 'li'), [])
  return (
    <div className="flex min-h-screen flex-col gap-12 bg-secondary p-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-medium text-foreground">
          CON-637 · An original and its adaptations on the calendar
        </h1>
        <p className="text-sm text-secondary-foreground">
          The real components on fixtures. Hover a post for its card; Space on a
          post, or its card&apos;s footer, peeks; ↑ ↓ in the peek, n / p on the
          week.
        </p>
      </header>

      <Section
        n="1"
        title="The week"
        note="Tuesday's LinkedIn original carries the message: Facebook folds in, the footer reads 3/5 with five platform marks. Threads, X and Instagram on Wed/Thu are slim lines."
      >
        <div className="flex gap-2">
          <Toggle on={pictures} onChange={setPictures} label="Pictures" />
          <Toggle on={month} onChange={setMonth} label="Month" />
        </div>
        <Frame
          key={`${pictures}-${month}`}
          posts={month ? MONTH_POSTS : WEEK_POSTS}
          view={month ? 'month' : 'week'}
          pictures={pictures}
          peek
          height={month ? 1320 : 620}
        />
      </Section>

      <Section
        n="1b"
        title="Moving the original (CON-638)"
        note="The LinkedIn original was dragged from Tuesday to Wednesday and saved. Ask with every adaptation movable for the bar and its landing lines (3.1-A), or with two locked for the dialog (3.1-C)."
      >
        <MoveButtons />
        <Frame posts={moveAll.after} height={620} move />
      </Section>

      <Section
        n="2"
        title="The original off screen"
        note="A search hides the LinkedIn original: the earliest post on screen carries the message, with a row back to the original. The footer still counts the whole message."
      >
        <Frame posts={standIn} height={460} />
      </Section>

      <Section
        n="3"
        title="Four or more on one day"
        note="Two folded lines and “2 more on this day”, which opens the peek."
      >
        <Frame posts={[...busy, ...singles]} height={460} />
      </Section>

      <Section
        n="4"
        title="Readiness, and ticks"
        note="0/5 an empty ring, 3/5 an arc, 5/5 a check. A ticked line keeps its own outline — the only outline on the calendar."
      >
        <div className="grid grid-cols-3 gap-4">
          {([0, 3, 5] as const).map((ready) => (
            <Frame
              key={ready}
              posts={readinessOf(ready)}
              ticked={ready === 3 ? ['r3-facebook'] : []}
              hiddenDays={TUE_WED}
              height={340}
            />
          ))}
        </div>
      </Section>
    </div>
  )
}
