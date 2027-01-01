import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { getPlatformByZernioId } from '@/lib/platformDictionary'
import type {
  MessagePerformerRow,
  MessagePerformersBoard,
} from '@/types/analytics'
import { MessagePerformersView } from './MessagePerformers'

/**
 * The Performers card by message (CON-641): what a message row says, and that
 * the switch back to posts survives every state.
 */

vi.mock('@tanstack/react-router', async () => {
  const { forwardRef } = await import('react')
  return {
    Link: forwardRef<
      HTMLAnchorElement,
      {
        children: ReactNode
        to: string
        params: { campaignId: string; postId: string }
      }
    >(function Link({ children, to: _to, params, ...props }, ref) {
      return (
        <a ref={ref} href={`#${params.campaignId}/${params.postId}`} {...props}>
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

const row = (over: Partial<MessagePerformerRow>): MessagePerformerRow => ({
  piece_id: 'pc1',
  post_id: 'li1',
  campaign_id: 'c1',
  title: 'Spring launch',
  platforms: ['linkedin', 'facebook', 'twitter'],
  engagements: 1_000,
  interactions: 1_200,
  published_at: '2026-12-15T09:00:00Z',
  best_platform_id: 'linkedin',
  ...over,
})

const board = (best: MessagePerformerRow[]): MessagePerformersBoard => ({
  window: { from: '2026-12-01', to: '2026-12-28', days: 28 },
  updated_at: '2026-12-28T10:00:00Z',
  by: 'interactions',
  group: 'message',
  total_posts: 5,
  total_messages: best.length,
  best,
  worst: [],
})

const SHOW = <div role="radiogroup" aria-label="Show" />

function show(over: Record<string, unknown>) {
  return render(
    <MessagePerformersView result={{ ...SETTLED, ...over }} show={SHOW} />,
  )
}

describe('MessagePerformersView', () => {
  it('says how many platforms a message went to and where it did best', () => {
    show({
      data: board([
        row({}),
        row({
          piece_id: 'pc2',
          post_id: 'li2',
          title: 'Two pages',
          platforms: ['linkedin'],
          engagements: 350,
          interactions: 400,
        }),
        row({
          piece_id: null,
          post_id: 'th1',
          title: 'A note',
          platforms: ['threads'],
          engagements: 250,
          interactions: 300,
          best_platform_id: 'threads',
          account: { display_name: 'Northwind News', avatar_url: '' },
        }),
        row({
          piece_id: null,
          post_id: 'ig1',
          title: 'A picture',
          platforms: ['instagram'],
          engagements: 120,
          interactions: 150,
          best_platform_id: 'instagram',
          account: { display_name: 'Northwind', avatar_url: '' },
          reach: 4_000,
          reach_still_accruing: true,
        }),
      ]),
    })
    const [first, twoPages, second, third] = screen.getAllByRole('listitem')

    expect(within(first).getByRole('link')).toHaveAttribute('href', '#c1/li1')
    expect(
      within(first).getByText('3 platforms · best on LinkedIn'),
    ).toBeInTheDocument()
    expect(within(first).getByText('1,200')).toBeInTheDocument()

    // Two LinkedIn accounts: one platform, but a message, not a post.
    expect(
      within(twoPages).getByText('1 platform · best on LinkedIn'),
    ).toBeInTheDocument()

    // A message of one post: its platform and account, no reach (7.1-B,
    // CON-675), under the account's picture.
    expect(
      within(second).getByText('Threads · Northwind News'),
    ).toBeInTheDocument()
    expect(within(third).getByText('Instagram · Northwind')).toBeInTheDocument()
    expect(within(third).queryByText(/reached/)).not.toBeInTheDocument()

    // One list, ranked on interactions, dated without the year.
    expect(screen.getByText('Top by interactions')).toBeInTheDocument()
    expect(screen.queryByText(/^Best /)).not.toBeInTheDocument()
    // Day and short month in the language's order ("Dec 15" in en).
    expect(within(first).getByText(/^(Dec 15|15 Dec)$/)).toBeInTheDocument()

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(
      screen.getByText(
        'A message ranks on its posts added up. Its date is the original’s.',
      ),
    ).toBeInTheDocument()
  })

  it('keeps the switch while loading, when there is nothing to rank, or a failure', () => {
    for (const over of [
      { isPending: true },
      { isEmpty: true },
      { isUnavailable: true },
      { isError: true },
    ]) {
      const { unmount } = show(over)
      expect(screen.getByRole('radiogroup', { name: 'Show' })).toBeVisible()
      unmount()
    }
  })
})
