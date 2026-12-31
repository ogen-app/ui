import { useEffect, useMemo, useRef, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WeeklyCalendar } from '@/components/campaigns/calendar/WeeklyCalendar'
import { MonthlyCalendar } from '@/components/campaigns/calendar/MonthlyCalendar'
import { MoveQuestionSlot } from '@/components/campaigns/calendar/MoveQuestion'
import { CalendarSelectionContext } from '@/components/campaigns/calendar/calendarSelection'
import {
  DEFAULT_MONTH_FIELDS,
  DEFAULT_WEEK_FIELDS,
} from '@/components/campaigns/calendar/cardFields'
import { calendarSettingsKey } from '@/hooks/useCalendarSettings'
import { campaignKey } from '@/hooks/useCampaigns'
import { i18next, loadLocaleResources } from '@/i18n'
import { moveQuestionFor } from '@/lib/pieceMove'
import { useCalendarMoveStore } from '@/stores/calendarMoveStore'
import type { Post, PostStatus } from '@/types/posts'
import {
  CAMPAIGN_ID,
  CAMPAIGN_NAME,
  at,
  briefs,
  busy,
  habits,
  message,
  singles,
  teaser,
} from '../calendar-adaptations/-fixtures'

type State = 'bar' | 'dialog' | 'month' | 'fold' | 'uk'

function seededClient() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  qc.setQueryData(calendarSettingsKey(''), {
    firstDayOfWeek: 0,
    hiddenDays: [],
    imagePreviews: false,
    card: {
      week: { ...DEFAULT_WEEK_FIELDS, image: false },
      month: { ...DEFAULT_MONTH_FIELDS, image: false },
    },
  })
  qc.setQueryData(campaignKey(CAMPAIGN_ID), {
    id: CAMPAIGN_ID,
    name: CAMPAIGN_NAME,
    target_platforms: [],
  })
  return qc
}

/** The briefs message again, with its posts where and how a state needs them. */
function briefsAs(
  spec: Record<string, { status: PostStatus; when: string }>,
  only?: string[],
): Post[] {
  const posts = briefs
    .filter((p) => !only || only.includes(p.id))
    .map((p) => ({
      ...p,
      piece: null,
      status: spec[p.id]?.status ?? p.status,
      scheduled_at: spec[p.id]?.when ?? p.scheduled_at,
    }))
  return message('pc-briefs', posts)
}

const DRAFTS = {
  li: { status: 'ready_for_publish' as PostStatus, when: at(15, '09:00') },
  fb: { status: 'draft' as PostStatus, when: at(15, '12:30') },
  th: { status: 'draft' as PostStatus, when: at(16, '10:00') },
  x: { status: 'draft' as PostStatus, when: at(16, '16:00') },
  ig: { status: 'draft' as PostStatus, when: at(17, '11:00') },
}

/** What the grid shows once the original has been dropped, and the question. */
function scenario(state: State) {
  if (state === 'dialog') {
    // 3.1-C: a failed LinkedIn original dragged from Fri 11 to Mon 14.
    const before = briefsAs({
      li: { status: 'failed', when: at(11, '09:00') },
      fb: { status: 'published', when: at(11, '12:30') },
      th: { status: 'scheduled', when: at(12, '10:00') },
      x: { status: 'draft', when: at(13, '16:00') },
      ig: { status: 'scheduled_for_manual_publishing', when: at(13, '11:00') },
    })
    return drop(before, new Date(2026, 11, 11, 9), new Date(2026, 11, 14, 9), [
      ...teaser,
      ...singles,
    ])
  }
  if (state === 'uk') {
    const before = briefsAs(DRAFTS, ['li', 'x'])
    return drop(before, new Date(2026, 11, 15, 9), new Date(2026, 11, 16, 9), [
      ...teaser,
      ...singles,
    ])
  }
  if (state === 'fold') {
    // Every adaptation on Wednesday: back a day, all four land on the busy
    // Tuesday, more than the cell has room for after its density.
    const before = briefsAs({
      ...DRAFTS,
      fb: { status: 'draft', when: at(16, '09:30') },
      ig: { status: 'draft', when: at(16, '18:00') },
    })
    return drop(before, new Date(2026, 11, 15, 9), new Date(2026, 11, 14, 9), [
      ...teaser,
      ...singles,
      ...habits,
      ...busy,
    ])
  }
  const before = briefsAs(DRAFTS)
  if (state === 'month') {
    // Back a day: Threads and X would land on Tuesday, the busy day.
    return drop(before, new Date(2026, 11, 15, 9), new Date(2026, 11, 14, 9), [
      ...teaser,
      ...singles,
      ...habits,
      ...busy,
    ])
  }
  return drop(before, new Date(2026, 11, 15, 9), new Date(2026, 11, 16, 9), [
    ...teaser,
    ...singles,
  ])
}

function drop(message: Post[], from: Date, to: Date, rest: Post[]) {
  const original = message[0]
  const question = moveQuestionFor(original, from, to)!
  const moved = { ...original, scheduled_at: to.toISOString() }
  return { posts: [moved, ...message.slice(1), ...rest], question }
}

function Body({ state }: { state: State }) {
  const { posts, question } = useMemo(() => scenario(state), [state])
  const [ready, setReady] = useState(state !== 'uk')
  useEffect(() => {
    if (state !== 'uk') return
    void loadLocaleResources('uk')
      .then(() => i18next.changeLanguage('uk'))
      .then(() => setReady(true))
  }, [state])
  useEffect(() => {
    if (!ready) return
    // After the slot's first mount: StrictMode's rehearsal unmount of a slot
    // mounted later than this page dismisses whatever was asked meanwhile.
    const timer = window.setTimeout(
      () => useCalendarMoveStore.getState().ask(question),
      50,
    )
    return () => window.clearTimeout(timer)
  }, [ready, question])
  const selection = useMemo(
    () => ({ ticked: new Set<string>() as ReadonlySet<string>, toggle: () => {} }),
    [],
  )
  const grid = useRef<HTMLDivElement>(null)
  const Calendar =
    state === 'month' || state === 'fold' ? MonthlyCalendar : WeeklyCalendar
  if (!ready) return null
  return (
    <div className="min-h-screen bg-secondary p-8">
      <div
        data-shot="frame"
        className="relative flex overflow-hidden border border-border bg-primary"
        style={{
          height: state === 'month' || state === 'fold' ? 760 : 620,
          width: 1180,
        }}
      >
        <div ref={grid} className="flex min-h-0 min-w-0 flex-1 flex-col px-3 pt-3">
          <CalendarSelectionContext.Provider value={selection}>
            <Calendar
              campaignId={CAMPAIGN_ID}
              posts={posts}
              anchor={new Date(2026, 11, 15)}
            />
          </CalendarSelectionContext.Provider>
        </div>
        <MoveQuestionSlot />
      </div>
    </div>
  )
}

export function Con672Harness() {
  const qc = useMemo(seededClient, [])
  const state = (new URLSearchParams(window.location.search).get('state') ??
    'bar') as State
  return (
    <QueryClientProvider client={qc}>
      <Body state={state} />
    </QueryClientProvider>
  )
}
