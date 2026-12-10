import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryWrapper } from '@/test/queryWrapper'
import type { PostPerformanceView, PostSeriesPoint } from './types'
import { PostHistoryChart } from './charts'
import { PostWhatHappened } from './PostPerformance'

/**
 * The post's "What happened" card (CON-562): one card, tiles that pick the
 * measure, one chart, and the sentences around it.
 */

function hours(values: number[]): PostSeriesPoint[] {
  return values.map((value, i) => ({
    at: new Date(Date.UTC(2026, 7, 30, 7 + i)).toISOString(),
    hour: i + 1,
    value,
  }))
}

const VIEW: PostPerformanceView = {
  maturity: 'counting',
  post: { title: 'A post', platform: 'linkedin', account: 'ogen', format: '' },
  measuredOver: '6 hours',
  percentile: null,
  metrics: [
    {
      measure: 'reach',
      value: 900,
      typical: 600,
      expected: { low: 400, high: 800 },
      againstTypical: 1.5,
      band: 'above',
    },
    { measure: 'clicks', value: 0 },
  ],
  series: [
    { measure: 'reach', points: hours([0, 500, 0, 400, 0, 0]) },
    { measure: 'clicks', points: hours([0, 0, 0]) },
  ],
  ageHours: 6,
  typical: [
    {
      measure: 'reach',
      points: [
        { hour: 0, low: 0, mid: 0, high: 0 },
        { hour: 6, low: 400, mid: 600, high: 800 },
      ],
    },
  ],
  compared: true,
  pace: { halfLife: 1, typicalHalfLife: 2, settledBy: 96 },
  insights: [],
  lastRefreshedAt: '1 hour ago',
}

function renderCard(view: PostPerformanceView = VIEW) {
  return render(
    <QueryWrapper>
      <PostWhatHappened view={view} />
    </QueryWrapper>,
  )
}

// The plot measures itself, and jsdom lays nothing out.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    width: 640,
    height: 176,
  } as DOMRect)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('PostWhatHappened', () => {
  it('opens on reach, as a running total, with its band and its sentences', () => {
    renderCard()

    expect(screen.getByText('What happened')).toBeInTheDocument()
    // The headline, with the span it turns on in bold.
    const lead = screen.getByText('the first hour').closest('p')
    expect(lead).toHaveTextContent(
      'Half of its reach so far came in the first hour, twice as fast as your usual post. It is still counting.',
    )
    expect(lead).toHaveClass('text-xl')
    expect(screen.getByText('the first hour').tagName).toBe('STRONG')
    expect(
      screen.getByRole('heading', { name: 'Cumulative reach' }),
    ).toBeInTheDocument()
    expect(screen.getByText('your usual range at this age')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Reach is above your usual range for a post this age: 900 against a typical 600.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/^Updated 1 hour ago · Still counting: your posts/),
    ).toBeInTheDocument()
    // One chart, not one per measure.
    expect(
      screen.getAllByRole('img', {
        name: 'Running total since the post was published',
      }),
    ).toHaveLength(1)
  })

  it('ends the running total on the figure in the tile', () => {
    renderCard()
    const tile = screen.getByRole('button', { pressed: true })

    expect(within(tile).getByText('900')).toBeInTheDocument()
    expect(within(tile).getByText('above')).toBeInTheDocument()
    expect(within(tile).getByText('1.5× typical')).toBeInTheDocument()
    // The tile's figure, and the same figure at the end of the line.
    expect(screen.getAllByText('900')).toHaveLength(2)
  })

  it('switches the chart when another tile is picked', () => {
    renderCard()

    fireEvent.click(screen.getByRole('button', { name: /Clicks/ }))

    expect(screen.getByRole('button', { name: /Clicks/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(
      screen.getByRole('heading', { name: 'Cumulative clicks' }),
    ).toBeInTheDocument()
    // No usual range for clicks, so no key for one.
    expect(
      screen.queryByText('your usual range at this age'),
    ).not.toBeInTheDocument()
    expect(screen.getByText('no typical yet')).toBeInTheDocument()
  })

  it('says nothing about pace when a half-life is missing', () => {
    renderCard({
      ...VIEW,
      pace: { halfLife: null, typicalHalfLife: 2, settledBy: null },
    })

    expect(screen.queryByText(/Half of its reach/)).not.toBeInTheDocument()
  })

  it('says once why there is nothing to compare with', () => {
    renderCard({
      ...VIEW,
      metrics: [
        { measure: 'reach', value: 900 },
        { measure: 'clicks', value: 0 },
      ],
      typical: [],
      pace: { halfLife: 1, typicalHalfLife: null, settledBy: null },
    })

    expect(screen.getByText(/^No usual range yet: too few/)).toBeInTheDocument()
    expect(screen.queryByText(/Half of its reach/)).not.toBeInTheDocument()
    expect(
      screen.queryByText('your usual range at this age'),
    ).not.toBeInTheDocument()
  })

  it('blames nothing when the comparison never arrived', () => {
    renderCard({
      ...VIEW,
      metrics: [{ measure: 'reach', value: 900 }],
      typical: [],
      compared: false,
    })

    expect(screen.queryByText(/No usual range yet/)).not.toBeInTheDocument()
  })

  it('leaves the line out while any measure has a range', () => {
    renderCard()

    expect(screen.queryByText(/No usual range yet/)).not.toBeInTheDocument()
  })

  it('draws a measure with no history as one dot at its age', () => {
    renderCard({
      ...VIEW,
      series: [],
    })

    expect(
      screen.getByText(/Reach was collected as a total/),
    ).toBeInTheDocument()
    expect(screen.getByText('now · 6 h')).toBeInTheDocument()
    // Only the total exists, so the switch cannot offer another picture.
    expect(
      screen.getByRole('heading', { name: 'Cumulative reach' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('combobox', { name: 'How to read it' }),
    ).toBeDisabled()
  })
})

describe('PostHistoryChart', () => {
  it('draws a revision down as a column under the baseline', () => {
    const { container } = render(
      <PostHistoryChart
        points={hours([300, -20])}
        mode="interval"
        interval="hour"
        ageHours={2}
        ticks={[]}
        fromZero
      />,
    )
    const [gain, revision] = Array.from(container.querySelectorAll('rect'))
    const baseline =
      Number(gain.getAttribute('y')) + Number(gain.getAttribute('height'))

    // The gain stands on the baseline and the revision hangs from it.
    expect(Number(revision.getAttribute('y'))).toBeCloseTo(baseline)
    expect(Number(revision.getAttribute('height'))).toBeGreaterThan(0.75)
  })

  it('labels its value axis on three round lines', () => {
    render(
      <PostHistoryChart
        points={hours([0, 900, 1817])}
        mode="cumulative"
        interval="hour"
        ageHours={6}
        ticks={[]}
        fromZero
        integer
      />,
    )

    for (const label of ['0', '1000', '2000']) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
  })

  it('draws the running total as steps, out to now', () => {
    const { container } = render(
      <PostHistoryChart
        points={hours([0, 300, 300])}
        mode="cumulative"
        interval="hour"
        ageHours={6}
        ticks={[]}
        fromZero
      />,
    )
    const line = container.querySelector('path.stroke-foreground')

    // Only horizontal and vertical moves, ending at the right edge.
    expect(line?.getAttribute('d')).not.toMatch(/L/)
    expect(line?.getAttribute('d')).toMatch(/H640$/)
  })
})
