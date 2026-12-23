import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { i18next, loadLocaleResources } from '@/i18n'
import { renderWithProviders } from '@/test/renderWithProviders'
import * as api from '@/services/api/series'
import { seriesPlan } from '@/lib/seriesPlan'
import { planLine, rhythmLine, supplyLine } from './format'
import type { ContentSeries } from '@/types/series'
import type { Campaign } from '@/types/campaigns'

/**
 * Two things about Series that an ordinary English test cannot tell you.
 *
 * **That the flag is free.** With `series` off the feature must not merely
 * render nothing — it must not *ask* for anything. The card sits on the
 * campaign's Strategy page and the series' marks on the idea and post lists,
 * ordinary screens people open all day, so an unconditional query there would
 * open a request for something that cannot be shown.
 *
 * **That the screens are actually converted.** In English a literal in a
 * component and a catalogue entry are the same string, so only rendering in
 * another language can tell them apart — hence the Spanish cases below, which
 * assert both that the Spanish copy is there and that the English words that
 * would have been literals are not. Spanish being gated off in `i18n/config.ts`
 * does not matter: the gate is on the entry points that choose a locale, never
 * on i18next.
 */

vi.mock('@/config/featureFlags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/featureFlags')>()
  return { ...actual, useFeatureFlag: vi.fn(() => false) }
})

const { useFeatureFlag } = await import('@/config/featureFlags')
const { useCampaignSeries, useSeriesLibrary } =
  await import('@/hooks/useSeries')
const { SeriesSection } = await import('./SeriesSection')
const { SeriesMark } = await import('./SeriesMark')
const { CampaignSeriesCard } = await import('./CampaignSeriesCard')
const { RhythmPicker } = await import('./RhythmPicker')

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.mocked(useFeatureFlag).mockReturnValue(false)
})

describe('with the flag off', () => {
  it('names no series on an idea or a post, and asks for nothing (CON-508)', () => {
    const list = vi.spyOn(api, 'listSeries')
    const { container } = render(<SeriesMark seriesId="s1" />, { wrapper })
    expect(container).toBeEmptyDOMElement()
    expect(list).not.toHaveBeenCalled()
  })

  it('asks the library for nothing', async () => {
    const list = vi.spyOn(api, 'listSeries')

    const { result } = renderHook(() => useSeriesLibrary(), { wrapper })

    expect(list).not.toHaveBeenCalled()
    // Not merely "no data" — the query never runs, so nothing is pending
    // either. A screen branching on `isPending` must not sit on a spinner for
    // a feature that is switched off.
    expect(result.current.fetchStatus).toBe('idle')
  })

  it("asks a campaign's page for nothing", () => {
    const get = vi.spyOn(api, 'getCampaignSeries')

    renderHook(() => useCampaignSeries('c1'), { wrapper })

    expect(get).not.toHaveBeenCalled()
  })

  it('still runs when a caller overrides the default', async () => {
    // The override exists so a harness and these tests can exercise the query
    // without switching the build's flag. If it stopped working the guard
    // above would be untestable, and an untested guard is the one that rots.
    vi.spyOn(api, 'listSeries').mockResolvedValue([])

    const { result } = renderHook(() => useSeriesLibrary({ enabled: true }), {
      wrapper,
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })
})

const DIGEST: ContentSeries = {
  id: 's1',
  name: 'Resumen semanal',
  promise: 'La semana en un minuto.',
  recipe: 'Empieza por lo más importante.',
  supply: 'self',
  formatId: 'digest',
  defaultRhythm: { times: 1, per: 'week' },
  scope: { kind: 'workspace' },
  usage: { drafts: 2, published: 5 },
  updatedAt: '2026-01-01T00:00:00.000Z',
}

describe('in Spanish', () => {
  beforeAll(async () => {
    await loadLocaleResources('es')
    await i18next.changeLanguage('es')
  })

  afterAll(async () => {
    await i18next.changeLanguage('en')
  })

  it('draws a series card from the catalogue', () => {
    vi.mocked(useFeatureFlag).mockReturnValue(true)

    render(<SeriesSection series={[DIGEST]} />)

    expect(
      screen.getByText('Una vez por semana', { exact: false }),
    ).toBeInTheDocument()
    expect(screen.getByText('Aporta su propio tema')).toBeInTheDocument()
    expect(screen.getByText('Añadir serie')).toBeInTheDocument()
    // The words that would still be here if any of this were a literal.
    expect(
      screen.queryByText('Once a week', { exact: false }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Add series')).not.toBeInTheDocument()
  })

  it('offers the starters in Spanish on an empty library', () => {
    vi.mocked(useFeatureFlag).mockReturnValue(true)

    render(<SeriesSection series={[]} />)

    expect(screen.getByText('Tres para empezar')).toBeInTheDocument()
    expect(screen.getByText('Resumen semanal de noticias')).toBeInTheDocument()
    expect(screen.queryByText('Weekly news digest')).not.toBeInTheDocument()
  })

  /**
   * The pure formatters, which only come out in Spanish because they take `t`
   * rather than closing over a label map — the rule `analytics/format.ts` is
   * the worked example for. A module-level constant here would have frozen
   * English at import and gone on serving it after the switch.
   */
  it('produces its words in the active language', () => {
    expect(rhythmLine(i18next.t, null)).toBe('Ocasional')
    expect(rhythmLine(i18next.t, { times: 3, per: 'month' })).toBe(
      '3 veces al mes',
    )
    expect(supplyLine(i18next.t, 'idea')).toBe('Espera una idea')
  })

  it('words a rhythm that skips weeks and names its day (CON-496)', () => {
    expect(
      rhythmLine(i18next.t, {
        times: 1,
        per: 'week',
        every: 2,
        weekday: 'tuesday',
      }),
    ).toBe('Cada 2 semanas, el martes')
    expect(
      rhythmLine(i18next.t, { times: 1, per: 'week', weekday: 'tuesday' }),
    ).toBe('Cada martes')
    expect(rhythmLine(i18next.t, { times: 2, per: 'month', every: 3 })).toBe(
      '2 veces cada 3 meses',
    )
  })

  it('offers how often and which day beside the rate', async () => {
    await renderWithProviders(
      <RhythmPicker
        value={{ times: 1, per: 'week', every: 2, weekday: 'tuesday' }}
        onChange={() => {}}
      />,
    )
    expect(screen.getByText('Una vez por semana')).toBeInTheDocument()
    expect(screen.getByText('cada 2 semanas')).toBeInTheDocument()
    expect(screen.getByText('el martes')).toBeInTheDocument()
    expect(screen.queryByText('every 2 weeks')).not.toBeInTheDocument()
  })

  /**
   * The card CON-305 moved onto Strategy. Worth its own case because the move
   * gave it a heading, a hint line and the house row styling it did not have as
   * a band — new copy, which in English is indistinguishable from a literal.
   */
  it("draws a campaign's series card from the catalogue", async () => {
    vi.mocked(useFeatureFlag).mockReturnValue(true)
    vi.spyOn(api, 'listSeries').mockResolvedValue([DIGEST])
    vi.spyOn(api, 'getCampaignSeries').mockResolvedValue({
      campaignId: 'c1',
      runs: [{ seriesId: DIGEST.id, rhythm: { times: 1, per: 'week' } }],
    })

    await renderWithProviders(
      <CampaignSeriesCard
        campaign={
          {
            id: 'c1',
            start_date: '2026-01-01T00:00:00Z',
            end_date: '2026-01-28T00:00:00Z',
          } as Campaign
        }
      />,
    )

    // Four weeks of a weekly series, on the run's row — the arithmetic the
    // share line under the post goal sums, and the only number this card
    // states.
    expect(
      await screen.findByText(/4 publicaciones en esta campaña/),
    ).toBeInTheDocument()
    expect(screen.getByText('Añadir serie')).toBeInTheDocument()
    // The words that would still be here if any of this were a literal.
    expect(
      screen.queryByText(/4 posts in this campaign/),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Add series')).not.toBeInTheDocument()

    // The row's caret opens the run: the recipe it runs on, how often here,
    // and the way out — none of them on the row any more.
    fireEvent.click(screen.getByRole('link', { name: /Resumen semanal/ }))
    expect(
      await screen.findByText(/empieza por lo más importante/),
    ).toBeInTheDocument()
    expect(screen.getByText('Aporta su propio tema')).toBeInTheDocument()
    expect(screen.getByText('Con qué frecuencia')).toBeInTheDocument()
    expect(screen.getByText('Dejar de ejecutar')).toBeInTheDocument()
    expect(screen.queryByText('Stop running')).not.toBeInTheDocument()
  })

  it('states the plan in Spanish, including the oversubscribed case', () => {
    const over = seriesPlan({
      postsPerPeriod: 2,
      cadence: 'month',
      startDate: '2026-01-01T00:00:00Z',
      endDate: '2026-01-28T00:00:00Z',
      runs: [{ seriesId: 's1', rhythm: { times: 1, per: 'week' } }],
    })

    const line = planLine(i18next.t, over)
    expect(line).toContain('reclaman 4')
    expect(line).not.toContain('claim')
  })
})

describe('a series made in a campaign, once stopped', () => {
  /**
   * Stop running ends the run and nothing else: the series stays, bound to
   * its campaign, in no other list. Unless Add series offers it again it is
   * lost — the library leaves it out because it is local, and the card
   * because nothing runs it.
   */
  it('is offered again by Add series, and only in its own campaign', async () => {
    vi.mocked(useFeatureFlag).mockReturnValue(true)
    const stopped: ContentSeries = {
      ...DIGEST,
      id: 's2',
      name: 'Client spotlight',
      scope: { kind: 'campaign', campaignId: 'c1' },
    }
    const elsewhere: ContentSeries = {
      ...DIGEST,
      id: 's3',
      name: 'Launch countdown',
      scope: { kind: 'campaign', campaignId: 'c2' },
    }
    vi.spyOn(api, 'listSeries').mockResolvedValue([DIGEST, stopped, elsewhere])
    vi.spyOn(api, 'getCampaignSeries').mockResolvedValue({
      campaignId: 'c1',
      runs: [],
    })
    const attach = vi
      .spyOn(api, 'attachSeries')
      .mockResolvedValue({ campaignId: 'c1', runs: [] })

    await renderWithProviders(
      <CampaignSeriesCard campaign={{ id: 'c1' } as Campaign} />,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Add series' }))

    const options = screen.getAllByRole('radio')
    expect(options).toHaveLength(2)
    expect(options[0]).toHaveTextContent('Client spotlight')
    expect(options[0]).toHaveTextContent(/made in this campaign/)
    expect(options[1]).toHaveTextContent('Resumen semanal')
    expect(screen.queryByText('Launch countdown')).not.toBeInTheDocument()

    fireEvent.click(options[0])
    // The card's button and the dialog's confirm share the label; the
    // dialog's comes last.
    const adds = screen.getAllByRole('button', { name: 'Add series' })
    fireEvent.click(adds[adds.length - 1])
    await waitFor(() => expect(attach).toHaveBeenCalled())
    expect(attach.mock.calls[0]).toContain('s2')
  })
})

describe('adding a series that is refused', () => {
  const RUNNING = {
    campaignId: 'c1',
    runs: [{ seriesId: DIGEST.id, rhythm: DIGEST.defaultRhythm }],
  }

  /** Add series, with the digest picked and `Occasional` chosen for it. */
  async function pickDigest() {
    vi.mocked(useFeatureFlag).mockReturnValue(true)
    vi.spyOn(api, 'listSeries').mockResolvedValue([DIGEST])
    vi.spyOn(api, 'getCampaignSeries').mockResolvedValue({
      campaignId: 'c1',
      runs: [],
    })
    const view = await renderWithProviders(
      <CampaignSeriesCard campaign={{ id: 'c1' } as Campaign} />,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Add series' }))
    fireEvent.click(screen.getByRole('radio'))
    // By keyboard: jsdom has no pointer capture for the select to open with,
    // nor a scrollIntoView for it to land on its value.
    Element.prototype.scrollIntoView ??= () => {}
    fireEvent.keyDown(screen.getAllByRole('combobox')[0], { key: 'Enter' })
    fireEvent.keyDown(
      await screen.findByRole('option', { name: 'Occasional' }),
      {
        key: 'Enter',
      },
    )
    return view
  }
  const confirm = () => {
    const adds = screen.getAllByRole('button', { name: 'Add series' })
    fireEvent.click(adds[adds.length - 1])
  }

  it('keeps the dialog and its choice when the series itself is', async () => {
    const attach = vi
      .spyOn(api, 'attachSeries')
      .mockRejectedValue(new Error('no'))
    const setRhythm = vi.spyOn(api, 'setSeriesRhythm')
    await pickDigest()
    confirm()
    await waitFor(() => expect(attach).toHaveBeenCalled())
    // Vitest fails the run on a rejection nobody handled, given a beat to
    // surface.
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(screen.getByRole('radio')).toBeChecked()
    expect(screen.getAllByRole('combobox')[0]).toHaveTextContent('Occasional')
    expect(setRhythm).not.toHaveBeenCalled()
  })

  it('opens the run, at the rhythm it has, when only the rhythm is', async () => {
    vi.spyOn(api, 'attachSeries').mockResolvedValue(RUNNING)
    vi.spyOn(api, 'setSeriesRhythm').mockRejectedValue(new Error('no'))
    await pickDigest()
    confirm()

    const dialog = await screen.findByRole('dialog', { name: DIGEST.name })
    expect(
      within(dialog).getByRole('button', { name: 'Stop running' }),
    ).toBeInTheDocument()
    // Not the refused one.
    expect(within(dialog).getAllByRole('combobox')[0]).not.toHaveTextContent(
      'Occasional',
    )
  })

  it('still sets the rhythm chosen when the page is left meanwhile', async () => {
    let land = () => {}
    vi.spyOn(api, 'attachSeries').mockImplementation(
      () => new Promise((resolve) => (land = () => resolve(RUNNING))),
    )
    const setRhythm = vi
      .spyOn(api, 'setSeriesRhythm')
      .mockResolvedValue(RUNNING)
    const { unmount } = await pickDigest()
    confirm()
    await waitFor(() => expect(api.attachSeries).toHaveBeenCalled())
    unmount()
    land()
    await waitFor(() => expect(setRhythm).toHaveBeenCalled())
  })
})
