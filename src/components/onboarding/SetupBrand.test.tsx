import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/renderWithProviders'
import { getBrand } from '@/services/api/brand'
import { answerDistill, commitDistill } from '@/services/api/brandDistill'
import { ApiError } from '@/services/api/errors'
import { useBrandDistillStore } from '@/stores/brandDistillStore'
import type { BrandData } from '@/components/brand/types'
import type { DistillRun } from '@/types/brandDistill'
import { SetupBrand, SetupBrandUnloaded } from './SetupBrand'

vi.mock('@/services/api/brand', async (actual) => ({
  ...(await actual<typeof import('@/services/api/brand')>()),
  getBrand: vi.fn(),
}))

vi.mock('@/services/api/brandDistill', async (actual) => ({
  ...(await actual<typeof import('@/services/api/brandDistill')>()),
  answerDistill: vi.fn(),
  commitDistill: vi.fn(),
}))

const RUN = {
  id: 'r1',
  status: 'ready',
  parentRunId: null,
  childRunId: null,
  coverage: {},
  reads: [],
  website: null,
  sources: [],
  answers: [],
  proposal: {
    voices: [
      {
        proposalId: 'v1',
        name: 'House voice',
        whenToUse: '',
        isDefault: true,
        thin: false,
        samples: [],
        rules: {},
        channelNotes: {},
        evidence: [],
      },
    ],
    audiences: [],
    guardrails: {
      mayClaim: [],
      neverClaim: [],
      bannedWords: [],
      disclaimer: null,
    },
    facts: [],
    positioning: { statement: null, differentiators: [] },
    questions: [
      { id: 'q1', text: 'Who is it not for?', section: 'audiences', why: '' },
    ],
    coverage: {},
    dropped: { ungrounded: 0, duplicate: 0, limit: 0 },
  },
} as unknown as DistillRun

const CHILD = {
  ...RUN,
  id: 'r2',
  status: 'pending',
  parentRunId: 'r1',
  proposal: null,
} as unknown as DistillRun

/** The newer run, ready, as setup shows it once it has followed. */
const READY_CHILD = { ...RUN, id: 'r2', parentRunId: 'r1' } as DistillRun

const refusal = (code: string, body: Record<string, unknown> = {}) =>
  new ApiError(409, 'the run has no proposal waiting', code, { code, ...body })

/** Setup's part: the run shown, which `next run` swaps for the newer one. */
function Harness({
  onFollow,
  onDone,
}: {
  onFollow: (from: string, to: string) => void
  onDone: () => void
}) {
  const [run, setRun] = useState(RUN)
  return (
    <>
      <button onClick={() => setRun(READY_CHILD)}>next run</button>
      <SetupBrand
        run={run}
        name="Acme"
        onName={() => {}}
        onBack={() => {}}
        onDone={onDone}
        onFollow={onFollow}
      />
    </>
  )
}

function show() {
  const onFollow = vi.fn()
  const onDone = vi.fn()
  const rendered = renderWithProviders(
    <Harness onFollow={onFollow} onDone={onDone} />,
    { path: '/onboarding' },
  )
  return { onFollow, onDone, rendered }
}

beforeEach(() => {
  vi.mocked(getBrand).mockResolvedValue({ voices: [] } as unknown as BrandData)
  vi.mocked(answerDistill).mockReset()
  vi.mocked(commitDistill).mockReset()
  useBrandDistillStore.setState({ reviews: {}, closedQuestions: [] })
})

it('shows the run the gap answers make here, without leaving setup', async () => {
  vi.mocked(answerDistill).mockResolvedValue(CHILD)
  const { onFollow, rendered } = show()
  const { router } = await rendered
  const user = userEvent.setup()

  await user.type(screen.getByLabelText('Who is it not for?'), 'Families')
  await user.click(screen.getByRole('button', { name: /Ask again with these/ }))

  await waitFor(() => expect(onFollow).toHaveBeenCalledWith('r1', 'r2'))
  expect(router.state.location.pathname).toBe('/onboarding')
})

it('lets answers that land after the step is gone pass', async () => {
  let land: (run: DistillRun) => void = () => {}
  vi.mocked(answerDistill).mockReturnValue(
    new Promise((resolve) => (land = resolve)),
  )
  const { onFollow, rendered } = show()
  const { unmount } = await rendered
  const user = userEvent.setup()

  await user.type(screen.getByLabelText('Who is it not for?'), 'Families')
  await user.click(screen.getByRole('button', { name: /Ask again with these/ }))
  // Back, or Skip, while the answers are on their way.
  unmount()
  await act(async () => land(CHILD))

  expect(onFollow).not.toHaveBeenCalled()
})

describe('a refused save', () => {
  const keep = async () => {
    const user = userEvent.setup()
    await user.click(
      await screen.findByRole('button', { name: 'Save to the brand' }),
    )
  }

  it('follows the newer run a superseded run names, saying nothing', async () => {
    vi.mocked(commitDistill).mockRejectedValue(
      refusal('run_superseded', { childRunId: 'r2' }),
    )
    const { onFollow, onDone, rendered } = show()
    const { queryClient } = await rendered
    await keep()

    await waitFor(() => expect(onFollow).toHaveBeenCalledWith('r1', 'r2'))
    expect(onDone).not.toHaveBeenCalled()
    expect(screen.queryByText('The brand wasn’t saved. Try again.')).toBeNull()
    // The app-wide toast is left out: the step answers every refusal itself.
    expect(queryClient.getMutationCache().getAll()[0].meta).toEqual({
      errorToast: false,
    })
  })

  it('follows a newer run still being written', async () => {
    vi.mocked(commitDistill).mockRejectedValue(
      refusal('distill_in_progress', { childRunId: 'r2' }),
    )
    const { onFollow, rendered } = show()
    await rendered
    await keep()

    await waitFor(() => expect(onFollow).toHaveBeenCalledWith('r1', 'r2'))
  })

  it('takes a run saved elsewhere as no save of this draft', async () => {
    vi.mocked(commitDistill).mockRejectedValue(refusal('run_committed'))
    // This tab's choices — another tab may have saved different ones.
    useBrandDistillStore.getState().updateReview('r1', (r) => r)
    const { onFollow, onDone, rendered } = show()
    const { queryClient } = await rendered
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    await keep()

    // The brand, the run and the list are read again: the run comes back
    // committed, and the step says the read is over.
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: ['brandDistills', 'run', 'r1'],
      }),
    )
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['brand'] })
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['brandDistills', 'list'],
    })
    // Not taken for this tab's save: the draft stays, and setup stays put.
    expect(useBrandDistillStore.getState().reviews).toHaveProperty('r1')
    expect(onDone).not.toHaveBeenCalled()
    expect(onFollow).not.toHaveBeenCalled()
    expect(screen.queryByText('The brand wasn’t saved. Try again.')).toBeNull()
  })

  it.each(['run_not_ready', 'run_superseded', 'distill_in_progress'])(
    'asks for the run again on %s without a newer run named',
    async (code) => {
      vi.mocked(commitDistill).mockRejectedValue(refusal(code))
      const { onFollow, onDone, rendered } = show()
      const { queryClient } = await rendered
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
      await keep()

      await waitFor(() =>
        expect(invalidate).toHaveBeenCalledWith({
          queryKey: ['brandDistills', 'run', 'r1'],
        }),
      )
      expect(onFollow).not.toHaveBeenCalled()
      expect(onDone).not.toHaveBeenCalled()
      expect(
        screen.queryByText('The brand wasn’t saved. Try again.'),
      ).toBeNull()
    },
  )

  it('says anything else in the step, not in the server’s words', async () => {
    vi.mocked(commitDistill).mockRejectedValue(
      new ApiError(500, 'pq: connection reset'),
    )
    const { onDone, rendered } = show()
    await rendered
    await keep()

    expect(
      await screen.findByText('The brand wasn’t saved. Try again.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('pq: connection reset')).toBeNull()
    expect(onDone).not.toHaveBeenCalled()

    // The note is about that run's save, not the newer run shown next.
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'next run' }))
    expect(await screen.findByText('Save to the brand')).toBeInTheDocument()
    expect(screen.queryByText('The brand wasn’t saved. Try again.')).toBeNull()
  })
})

it('offers to try again when the run did not load', async () => {
  const onRetry = vi.fn()
  await renderWithProviders(
    <SetupBrandUnloaded onRetry={onRetry} retrying={false} onBack={() => {}} />,
  )
  expect(screen.getByText('The read didn’t load')).toBeInTheDocument()
  await userEvent
    .setup()
    .click(screen.getByRole('button', { name: 'Try again' }))
  expect(onRetry).toHaveBeenCalled()
})
