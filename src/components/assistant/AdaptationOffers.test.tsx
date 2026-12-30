import { fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { getPlatformByZernioId } from '@/lib/platformDictionary'
import { postKey } from '@/hooks/usePost'
import { useAssistantStore } from '@/stores/assistantStore'
import type {
  AssistantProposal,
  AssistantThread,
  ProposalRow,
} from '@/types/assistant'
import { ProposalCard } from './ProposalCard'

/**
 * The adapt and carry-over offers (CON-642), drawn from their rows' facts:
 * what each draft would be, what each adaptation's lines become, what was
 * left out and why, and the confirm named in full.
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
const ACCOUNTS: Record<string, { id: string; display_name: string }[]> = {
  linkedin: [
    { id: 'li-nw', display_name: 'Northwind' },
    { id: 'li-mk', display_name: 'Marta Kovalenko' },
  ],
}
vi.mock('@/hooks/usePlatforms', () => ({
  usePlatformCatalog: () => ({
    resolve: (id: string) => getPlatformByZernioId(id),
    view: (id: string) => ({ accounts: ACCOUNTS[id] ?? [{ id: `${id}-nw` }] }),
    account: (id: string) =>
      Object.values(ACCOUNTS)
        .flat()
        .find((a) => a.id === id),
  }),
}))
vi.mock('@/lib/platformDictionary', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/platformDictionary')>()),
  connectedAccounts: (view: { accounts: unknown[] }) => view.accounts,
}))

const adaptation = (
  platformId: string,
  over: Partial<NonNullable<ProposalRow['adaptation']>> = {},
): ProposalRow => ({
  kind: 'adaptation',
  value: platformId,
  adaptation: {
    platformId,
    socialAccountId: `${platformId}-nw`,
    accountName: 'Northwind',
    postType: 'text-post',
    parts: 0,
    scheduledAt: '',
    preview: 'We stopped writing briefs.',
    note: '',
    ...over,
  },
})

const ADAPT: AssistantProposal = {
  id: 'pr1',
  tool: 'createAdaptations',
  summary: 'Create 3 drafts adapted from the original',
  options: [],
  status: 'pending',
  card: {
    verb: 'Create 3 drafts',
    action: 'adapt',
    count: 3,
    sources: [],
    rows: [
      adaptation('threads', { postType: 'thread', parts: 3 }),
      adaptation('instagram', { postType: 'carousel', parts: 6 }),
      adaptation('pinterest', { note: 'needs_image' }),
      {
        kind: 'kept',
        value: 'Left out',
        skip: {
          code: 'account_already_in_piece',
          platformId: 'linkedin',
          socialAccountId: 'li-mk',
        },
      },
      {
        kind: 'kept',
        value: 'Not written',
        skip: { code: 'usage_limit_exceeded', platformId: 'twitter' },
      },
    ],
  },
}

const CARRY: AssistantProposal = {
  id: 'pr2',
  tool: 'applyCarryOver',
  summary: 'Carry the original’s change over to 2 posts',
  options: [],
  status: 'pending',
  card: {
    action: 'carry_over',
    count: 2,
    sources: [],
    rows: [
      {
        kind: 'carry',
        value: 'X: 1 line changes',
        carry: {
          postId: 'x1',
          platformId: 'twitter',
          socialAccountId: 'x-nw',
          accountName: 'Northwind',
          threadPosts: 4,
          changedPosts: [2],
          lines: [{ before: ['A short note.'], after: ['A one-page note.'] }],
        },
      },
      {
        kind: 'carry',
        value: 'Facebook: 1 line changes',
        carry: {
          postId: 'fb1',
          platformId: 'facebook',
          socialAccountId: 'fb-nw',
          accountName: 'Northwind',
          threadPosts: 0,
          changedPosts: [],
          lines: [{ before: ['Old.'], after: ['New.'] }],
        },
      },
      {
        kind: 'kept',
        value: 'Left as it is',
        skip: {
          code: 'published',
          platformId: 'linkedin',
          socialAccountId: 'li-mk',
          postId: 'li2',
        },
      },
      // A failed post's row names only the post: the platform is read off
      // the open post's message.
      {
        kind: 'kept',
        value: 'Not written',
        skip: { code: 'internal', postId: 'th1' },
      },
    ],
  },
}

function show(proposal: AssistantProposal) {
  const qc = new QueryClient()
  qc.setQueryData(postKey('li'), {
    id: 'li',
    piece: {
      members: [
        { post_id: 'th1', platform_id: 'threads', social_account_id: 'th-nw' },
      ],
    },
  })
  const confirm = vi.fn(async () => {})
  const askFor = vi.fn()
  useAssistantStore.setState({
    confirmProposal: confirm,
    askFor,
    threads: {
      t: {
        subject: { kind: 'post', postId: 'li', campaignId: 'c1' },
      } as unknown as AssistantThread,
    },
  })
  render(
    <QueryClientProvider client={qc}>
      <ProposalCard threadId="t" proposal={proposal} disabled={false} />
    </QueryClientProvider>,
  )
  return { confirm, askFor }
}

describe('the adapt offer (CON-642)', () => {
  it('lists each draft it would create, then what it left out and why', () => {
    show(ADAPT)
    // The headline is ours, the server's summary saying the count twice.
    expect(screen.getByText('New adaptations')).toBeTruthy()
    expect(screen.getByText('3 drafts')).toBeTruthy()
    const rows = screen.getAllByRole('listitem')
    expect(within(rows[0]).getByText('Threads · Thread · 3 posts')).toBeTruthy()
    expect(within(rows[0]).getByText('Not scheduled')).toBeTruthy()
    expect(within(rows[0]).getByText('We stopped writing briefs.')).toBeTruthy()
    expect(
      within(rows[1]).getByText('Instagram · Carousel · 6 slides'),
    ).toBeTruthy()
    // A platform's constraint is a note on its row, not a skip.
    expect(
      within(rows[2]).getByText('Needs an image before it can go out'),
    ).toBeTruthy()
    expect(
      screen.getByText(
        'Skipped: LinkedIn (Marta Kovalenko) (already adapted) and X (Twitter) (AI spending limit reached). Ask for any of them by name.',
      ),
    ).toBeTruthy()
  })

  it('creates exactly what it offered, or puts "Adapt this to …" in the composer', () => {
    const { confirm, askFor } = show(ADAPT)
    fireEvent.click(screen.getByRole('button', { name: 'Create 3 drafts' }))
    expect(confirm).toHaveBeenCalledWith('t', 'pr1')
    fireEvent.click(screen.getByRole('button', { name: 'Change platforms' }))
    expect(askFor).toHaveBeenCalledWith(
      't',
      'Adapt this to Threads, Instagram, and Pinterest',
    )
  })

  it('keeps the server’s prose on a card with no facts', () => {
    show({
      ...ADAPT,
      card: {
        verb: 'Create 1 draft',
        sources: [],
        rows: [{ kind: 'destination', value: 'Threads, as a thread' }],
      },
    })
    expect(screen.getByText('Threads, as a thread')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Create 1 draft' })).toBeTruthy()
  })
})

describe('the carry-over offer (CON-642)', () => {
  it('shows each adaptation’s lines, where they fall, and what it left alone', () => {
    show(CARRY)
    expect(screen.getByText('Carry the change over')).toBeTruthy()
    expect(screen.getByText('2 posts')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'X (Twitter) · post 2 of 4' }),
    ).toHaveAttribute('href', '#x1')
    expect(screen.getByRole('link', { name: 'Facebook' })).toBeTruthy()
    expect(screen.getByText('A short note.').tagName).toBe('DEL')
    expect(
      screen.getByText(
        'Only the changed lines are rewritten. Each post’s own wording elsewhere stays.',
      ),
    ).toBeTruthy()
    expect(
      screen.getByText('Not changed: LinkedIn (Marta Kovalenko) is published.'),
    ).toBeTruthy()
    expect(screen.getByText('Couldn’t rewrite Threads.')).toBeTruthy()
  })

  it('applies to the posts it names, or opens the first to review', () => {
    const { confirm } = show(CARRY)
    fireEvent.click(screen.getByRole('button', { name: 'Apply to 2 posts' }))
    expect(confirm).toHaveBeenCalledWith('t', 'pr2')
    expect(screen.getByRole('link', { name: 'Review each' })).toHaveAttribute(
      'href',
      '#x1',
    )
  })
})
