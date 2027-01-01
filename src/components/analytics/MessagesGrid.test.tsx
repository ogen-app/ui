import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { getPlatformByZernioId } from '@/lib/platformDictionary'
import type { MessagesGrid, MessagesGridCell } from '@/types/analytics'
import { MessagesGridView } from './MessagesGrid'

/**
 * A campaign's "Where each message worked" (CON-641): what a cell says, what
 * a missing one says, and the line under it.
 */

vi.mock('@tanstack/react-router', async () => {
  const { forwardRef } = await import('react')
  return {
    Link: forwardRef<
      HTMLAnchorElement,
      { children: ReactNode; to: string; params: { postId: string } }
    >(function Link({ children, to: _to, params, ...props }, ref) {
      return (
        <a ref={ref} href={`#${params.postId}`} {...props}>
          {children}
        </a>
      )
    }),
  }
})
vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({
    resolve: (id: string) => getPlatformByZernioId(id),
  }),
}))

const SETTLED = {
  isPending: false,
  isError: false,
  isUnavailable: false,
  isEmpty: false,
}

const cell = (
  post_id: string,
  over: Partial<MessagesGridCell> = {},
): MessagesGridCell => ({
  post_id,
  against_typical: 1.4,
  direction: 'above',
  baseline: null,
  engagement_rate: 0.03,
  metrics_state: 'ready',
  ...over,
})

const GRID: MessagesGrid = {
  window: { from: '2026-12-01', to: '2026-12-28', days: 28 },
  updated_at: '2026-12-28T10:00:00Z',
  platforms: ['linkedin', 'facebook'],
  rows: [
    {
      piece_id: 'pc1',
      post_id: 'li1',
      title: 'Spring launch',
      published_at: '2026-12-15T09:00:00Z',
      cells: {
        linkedin: cell('li1'),
        facebook: cell('fb1', {
          against_typical: 0.6,
          direction: 'below',
        }),
      },
    },
    {
      piece_id: null,
      post_id: 'li2',
      title: 'Hiring',
      published_at: '2026-12-18T09:00:00Z',
      cells: {
        linkedin: cell('li2', {
          against_typical: null,
          direction: null,
          baseline: 'insufficient_history',
        }),
        facebook: null,
      },
    },
  ],
}

function show(over: Record<string, unknown>, platformsNarrowed = false) {
  return render(
    <MessagesGridView
      result={{ ...SETTLED, ...over }}
      campaignId="c1"
      platformsNarrowed={platformsNarrowed}
    />,
  )
}

describe('MessagesGridView', () => {
  it('sets each message against each platform’s usual, linked to its post', () => {
    show({ data: GRID })
    const [, launch, hiring] = screen.getAllByRole('row')

    expect(
      within(launch).getByRole('link', { name: 'Spring launch' }),
    ).toHaveAttribute('href', '#li1')
    const [li, fb] = within(launch).getAllByRole('cell')
    expect(li).toHaveTextContent('+40%')
    // The whole tile is the link, tinted by the result (7.1-C, CON-675).
    expect(within(li).getByRole('link')).toHaveClass('bg-positive/20')
    expect(within(fb).getByRole('link')).toHaveAttribute('href', '#fb1')
    expect(within(fb).getByRole('link')).toHaveClass('bg-negative/20')
    expect(fb).toHaveTextContent('−40%')
    expect(fb).toHaveTextContent('below usual')

    const [tooFew, missing] = within(hiring).getAllByRole('cell')
    expect(tooFew).toHaveTextContent(
      'Too few LinkedIn posts to compare with yet',
    )
    expect(within(tooFew).getByRole('link')).toHaveClass('bg-secondary')
    expect(within(missing).queryByRole('link')).not.toBeInTheDocument()
    expect(missing).toHaveTextContent('Not adapted for Facebook')
  })

  it('colours a fall the server calls about usual by its sign', () => {
    show({
      data: {
        ...GRID,
        rows: [
          {
            ...GRID.rows![0],
            cells: {
              linkedin: cell('li1', {
                against_typical: 0.95,
                direction: 'typical',
              }),
            },
          },
        ],
      },
    })
    const link = screen.getByRole('link', { name: /−5%/ })
    expect(link).toHaveClass('bg-negative/10')
    expect(link).toHaveTextContent('about usual')
  })

  it('says a failure in the Performers card’s words', () => {
    show({ isError: true, data: undefined })
    expect(screen.getByText("Couldn't load performers")).toBeInTheDocument()
  })

  it('says under it which platform did better and which worse', () => {
    show({ data: GRID }, true)
    expect(
      screen.getByText(
        'LinkedIn did better than usual on its only one; Facebook did worse on its only one.',
      ),
    ).toBeInTheDocument()
    // The platform-filter note is its own line.
    expect(
      screen.getByText('All platforms, whatever is chosen above.'),
    ).toBeInTheDocument()
  })

  it('says nothing went out, rather than drawing an empty grid', () => {
    show({ data: { ...GRID, platforms: [], rows: [] } })
    expect(
      screen.getByText('Nothing published in this period'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    show({ isEmpty: true })
    expect(
      screen.getAllByText('Nothing published in this period'),
    ).toHaveLength(2)
  })
})
