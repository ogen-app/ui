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
  PLATFORMS_KEY: ['platforms'],
  usePlatformCatalog: () => ({
    resolve: (id: string) => getPlatformByZernioId(id),
    view: (id: string) => ({ accounts: ACCOUNTS[id] ?? [{ id: `${id}-nw` }] }),
    account: (id: string) =>
      Object.values(ACCOUNTS)
        .flat()
        .find((a) => a.id === id),
  }),
}))
/** The plan as the client reads it; pending unless a test says. */
const plan = vi.hoisted(() => ({
  current: { state: 'pending' } as Record<string, unknown>,
  /** When the plan was last read. */
  readAt: 0,
}))
vi.mock('@/hooks/useEntitlements', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useEntitlements')>()),
  useEntitlement: () => plan.current,
  useWorkspacePlan: () => ({ dataUpdatedAt: plan.readAt }),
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
  const ui = (p: AssistantProposal) => (
    <QueryClientProvider client={qc}>
      <ProposalCard threadId="t" proposal={p} disabled={false} />
    </QueryClientProvider>
  )
  const view = render(ui(proposal))
  return {
    confirm,
    askFor,
    rerender: (p: AssistantProposal) => view.rerender(ui(p)),
  }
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
    // A platform's constraint is a muted note on its row, not a skip.
    expect(
      within(rows[2]).getByText('Needs an image before it can go out'),
    ).toHaveClass('text-secondary-foreground')
    // The first line is a muted quote on one line (8.1-A).
    expect(within(rows[0]).getByText('We stopped writing briefs.')).toHaveClass(
      'truncate',
    )
    // Each item one bracket, its reason; a second account named with it;
    // commas, not "and" (CON-676).
    expect(
      screen.getByText(
        'Skipped: Marta Kovalenko’s LinkedIn (already adapted), X (AI spending limit reached). Ask for any of them by name.',
      ),
    ).toBeTruthy()
  })

  it('has no box, no status word and no Dismiss (8.1-A)', () => {
    show(ADAPT)
    expect(screen.queryByText('Proposal')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull()
    // An outlined button beside the dark one, not a text action.
    expect(
      screen.getByRole('button', { name: 'Change platforms' }),
    ).toHaveClass('border')
  })

  it('skips Pinterest with no image on the original, and names a code it has no words for alone', () => {
    show({
      ...ADAPT,
      card: {
        ...ADAPT.card!,
        rows: [
          adaptation('threads', { postType: 'thread', parts: 3 }),
          {
            kind: 'kept',
            value: 'Pinterest',
            skip: { code: 'no_source_image', platformId: 'pinterest' },
          },
          {
            kind: 'kept',
            value: 'Instagram',
            skip: { code: 'source_changed', platformId: 'instagram' },
          },
        ],
      },
    })
    expect(
      screen.getByText(
        'Skipped: Pinterest (no image on the original yet), Instagram. Ask for any of them by name.',
      ),
    ).toBeTruthy()
    expect(screen.queryByText(/Pinterest ·/)).toBeNull()
  })

  it('keeps the offer open over a plan limit, saying so under its buttons (CON-670)', () => {
    show({
      ...ADAPT,
      limit: { feature: 'posts_total', limit: 50, current: 49 },
    })
    const line = screen.getByText(
      'Your plan’s limit stops these 3 drafts from being created.',
    )
    expect(
      screen.getByRole('button', { name: 'Create 3 drafts' }),
    ).toHaveAttribute('aria-describedby', line.id)
    // The upgrade dialog opens on the server's refusal, whatever the plan
    // as cached still allows.
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('closes the prompt once the plan, read again, covers the drafts', () => {
    // The plan as cached, read before the refusal, says there is room.
    plan.readAt = 1
    plan.current = {
      state: 'allowed',
      usage: { limit: 50, used: 40, reset: null, resetsAt: null },
    }
    const limited = {
      ...ADAPT,
      limit: { feature: 'posts_total', limit: 50, current: 49 },
    }
    const { rerender } = show(limited)
    // A read from before the refusal never overrules it.
    expect(screen.getByRole('dialog')).toBeTruthy()
    plan.readAt = Date.now() + 1_000
    // One more post allowed: not room for three, so it stays.
    plan.current = {
      state: 'allowed',
      usage: { limit: 50, used: 49, reset: null, resetsAt: null },
    }
    rerender(limited)
    expect(screen.getByRole('dialog')).toBeTruthy()
    // Upgraded elsewhere: unlimited.
    plan.current = {
      state: 'allowed',
      usage: { limit: null, used: 49, reset: null, resetsAt: null },
    }
    rerender(limited)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByText(/drafts from being created/)).toBeNull()
    plan.current = { state: 'pending' }
    plan.readAt = 0
  })

  it('shows no notice on a card with no facts, whose reply says it instead', () => {
    show({
      ...ADAPT,
      limit: { feature: 'posts_total' },
      card: {
        ...ADAPT.card!,
        rows: [{ kind: 'draft', value: 'Threads, as a thread' }],
      },
    })
    expect(screen.queryByText(/plan’s limit/)).toBeNull()
  })

  it('words a refused carry-over without a count of drafts', () => {
    show({ ...CARRY, limit: { feature: 'posts_total' } })
    expect(
      screen.getByText('Your plan’s limit stops this from going ahead.'),
    ).toBeTruthy()
    expect(screen.queryByText(/drafts from being created/)).toBeNull()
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
      screen.getByRole('link', { name: 'X · post 2 of 4' }),
    ).toHaveAttribute('href', '#x1')
    expect(screen.getByRole('link', { name: 'Facebook' })).toBeTruthy()
    // Struck on a red band, the new line on a green one (8.1-C).
    expect(screen.getByText('A short note.').tagName).toBe('DEL')
    expect(screen.getByText('A short note.')).toHaveClass('bg-negative/10')
    expect(screen.getByText('A one-page note.')).toHaveClass('bg-positive/10')
    expect(
      screen.getByText(
        'Only the changed lines are rewritten. Each post’s own wording elsewhere stays.',
      ),
    ).toBeTruthy()
    expect(
      screen.getByText('Not changed: Marta Kovalenko’s LinkedIn is published.'),
    ).toBeTruthy()
    // A code outside the carry-over's list is named with no reason.
    expect(screen.getByText('Not changed: Threads.')).toBeTruthy()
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
