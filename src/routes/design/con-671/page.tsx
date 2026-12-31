import { useMemo, useRef, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WeeklyCalendar } from '@/components/campaigns/calendar/WeeklyCalendar'
import { PiecePeek } from '@/components/campaigns/calendar/PiecePeek'
import { UnscheduledRow } from '@/components/campaigns/calendar/UnscheduledRow'
import { CalendarSelectionContext } from '@/components/campaigns/calendar/calendarSelection'
import { usePieceKeys } from '@/components/campaigns/calendar/usePieceKeys'
import {
  DEFAULT_MONTH_FIELDS,
  DEFAULT_WEEK_FIELDS,
} from '@/components/campaigns/calendar/cardFields'
import { ShortcutsSheet } from '@/components/layout/ShortcutsSheet'
import { calendarSettingsKey } from '@/hooks/useCalendarSettings'
import { campaignKey } from '@/hooks/useCampaigns'
import { useListKeys } from '@/hooks/useListKeys'
import { pieceKey } from '@/lib/queryKeys'
import { useShortcutsStore } from '@/stores/shortcutsStore'
import {
  CAMPAIGN_ID,
  CAMPAIGN_NAME,
  PIECES,
  WEEK_POSTS,
  briefs,
} from '../calendar-adaptations/-fixtures'

const ANCHOR = new Date(2026, 11, 15)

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
  for (const d of PIECES) qc.setQueryData(pieceKey(d.piece.id), d)
  return qc
}

/** The Instagram carousel of the briefs message, waiting for a date. */
const UNSCHEDULED = { ...briefs[4], id: 'ig-unscheduled', scheduled_at: null }

function Body() {
  const [selected, setSelected] = useState(() => new Set<string>())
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
  const rowActions = usePieceKeys(WEEK_POSTS, gridRef)
  useListKeys(gridRef, {
    selected: selected.size,
    onClear: () => setSelected(new Set()),
    pinned: 0,
    rowActions,
  })
  return (
    <div className="flex min-h-screen gap-6 bg-secondary p-8">
      <div
        data-shot="calendar"
        className="relative flex overflow-hidden border border-border bg-primary"
        style={{ height: 620, width: 1060 }}
      >
        <div
          ref={gridRef}
          className="flex min-h-0 min-w-0 flex-1 flex-col px-3 pt-3"
        >
          <CalendarSelectionContext.Provider value={selection}>
            <WeeklyCalendar
              campaignId={CAMPAIGN_ID}
              posts={WEEK_POSTS}
              anchor={ANCHOR}
            />
          </CalendarSelectionContext.Provider>
        </div>
        <PiecePeek />
      </div>
      <div className="flex flex-col gap-4">
        <div
          data-shot="unscheduled"
          className="flex w-72 flex-col gap-2 border border-border bg-primary p-3"
        >
          <span className="text-sm font-medium text-foreground">
            Not scheduled
          </span>
          <UnscheduledRow
            post={UNSCHEDULED}
            justWritten={false}
            showCampaign={false}
          />
        </div>
        <button
          type="button"
          data-open-sheet
          onClick={() => useShortcutsStore.getState().setOpen(true)}
          className="h-8 self-start border border-border bg-primary px-3 text-sm"
        >
          Open the shortcuts sheet
        </button>
      </div>
      <ShortcutsSheet />
    </div>
  )
}

export function Con671Harness() {
  const qc = useMemo(seededClient, [])
  return (
    <QueryClientProvider client={qc}>
      <Body />
    </QueryClientProvider>
  )
}
