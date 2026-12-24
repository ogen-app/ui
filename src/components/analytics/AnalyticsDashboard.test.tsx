import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnalyticsSearch } from '@/lib/analyticsSearch'
import type { ViewPage } from '@/lib/viewContext'
import { QueryWrapper } from '@/test/queryWrapper'
import { AnalyticsDashboard } from './AnalyticsDashboard'

/**
 * The ticks for "make more like these" (CON-455) go with the next turn, so
 * they can only be rows the board is drawing: one that left it can be neither
 * seen nor taken off.
 */

const sent = vi.hoisted(() => ({
  page: null as ViewPage | null,
  /** The posts each board holds, by campaign and window. */
  boards: {} as Record<string, string[]>,
}))
vi.mock('@/hooks/useAssistantContext', () => ({
  useAssistantPage: (page: ViewPage | null) => {
    sent.page = page
  },
}))
vi.mock('@/hooks/useAnalyticsOverview.ts', () => ({
  DEFAULT_OVERVIEW_WINDOW: '28d',
  OVERVIEW_WINDOWS: [],
  useAnalyticsOverview: () => ({ platforms: [] }),
}))
vi.mock('@/hooks/useAnalyticsPerformers.ts', () => ({
  useAnalyticsPerformers: (
    period: { window: string },
    _by: string,
    _platforms: string[],
    campaignId: string,
  ) => ({
    platforms: [],
    view: {
      period: { from: '2026-09-01', to: '2026-09-28', days: 28 },
      best: sent.boards[`${campaignId} ${period.window}`].map((id) => ({
        id,
        title: id,
        account: { name: 'Hotel' },
      })),
      worst: [],
      insights: [],
    },
  }),
}))
vi.mock('@/hooks/useAnalyticsLearnings.ts', () => ({
  useAnalyticsLearnings: () => ({ platforms: [] }),
}))
vi.mock('@/hooks/usePlatforms.ts', () => ({
  usePlatformViews: () => [],
  usePlatformCatalog: () => ({ resolve: () => undefined }),
}))
vi.mock('@/components/page-primitives/PageHeader', () => ({
  PageHeader: () => null,
}))
vi.mock('./WorkspaceOverview', () => ({ WorkspaceOverviewView: () => null }))
vi.mock('./WorkspaceLearnings', () => ({ WorkspaceLearningsView: () => null }))
vi.mock('@/components/pinterest/PinterestAccountCards', () => ({
  PinterestAccountCards: () => null,
}))

const page = (campaign: string, search: AnalyticsSearch = {}) => (
  <AnalyticsDashboard
    title="Analytics"
    campaign={campaign}
    search={search}
    onSearchChange={() => {}}
  />
)
const tick = (title: string) =>
  fireEvent.click(screen.getByRole('checkbox', { name: new RegExp(title) }))
const picked = () => {
  const selection = sent.page?.selection
  return selection && 'ids' in selection ? selection.ids : undefined
}

beforeEach(() => {
  sent.page = null
  sent.boards = {
    'A 28d': ['a1', 'a2'],
    'A 7d': ['a2', 'a3'],
    'B 28d': ['b1'],
  }
})

describe('ticked performers', () => {
  it('are dropped on another campaign, where none of them is', () => {
    const { rerender } = render(page('A'), { wrapper: QueryWrapper })
    tick('a1')
    tick('a2')
    expect(picked()).toEqual(['a1', 'a2'])

    rerender(page('B'))
    expect(picked()).toBeUndefined()
    // For good: they don't come back with A's board.
    rerender(page('A'))
    expect(picked()).toBeUndefined()
  })

  it('keep only the rows another period still has', () => {
    const { rerender } = render(page('A'), { wrapper: QueryWrapper })
    tick('a1')
    tick('a2')

    rerender(page('A', { window: '7d' }))
    expect(picked()).toEqual(['a2'])
    expect(screen.getByRole('checkbox', { name: /a2/ })).toBeChecked()
  })
})
