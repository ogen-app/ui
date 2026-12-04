import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { QueryWrapper } from '@/test/queryWrapper'
import type { PostPerformanceView, PostSeriesPoint } from './types'
import { PostSeriesChart } from './charts'
import { PostMeasureCard } from './PostPerformance'

/**
 * The measure cards against the history CON-250 hands them: a flow that stayed
 * at zero, and an hour a platform revised a total down.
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
  percentile: null,
  metrics: [{ measure: 'clicks', value: 0 }],
  series: [{ measure: 'clicks', points: hours([0, 0, 0]) }],
  insight: null,
}

describe('PostMeasureCard', () => {
  it('draws a flow that stayed at zero, rather than the rate’s too-quiet note', () => {
    render(
      <QueryWrapper>
        <PostMeasureCard view={VIEW} measure="clicks" />
      </QueryWrapper>,
    )

    expect(
      screen.getByRole('img', {
        name: 'Running total since the post was published',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByText('No hour reached enough people to divide'),
    ).not.toBeInTheDocument()
  })
})

describe('PostSeriesChart', () => {
  it('draws a revision down as a column under the baseline', () => {
    const { container } = render(
      <PostSeriesChart
        points={hours([300, -20])}
        mode="interval"
        interval="hour"
      />,
    )
    const [gain, revision] = Array.from(container.querySelectorAll('rect'))
    const baseline =
      Number(gain.getAttribute('y')) + Number(gain.getAttribute('height'))

    // The gain stands on the baseline and the revision hangs from it.
    expect(Number(revision.getAttribute('y'))).toBeCloseTo(baseline)
    expect(Number(revision.getAttribute('height'))).toBeGreaterThan(0.75)
  })
})
