import { beforeEach, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/renderWithProviders'
import { answerDistill } from '@/services/api/brandDistill'
import { ApiError } from '@/services/api/errors'
import type { DistillRun } from '@/types/brandDistill'
import { childRunOf, useAnswerDistill } from './useBrandDistill'

vi.mock('@/services/api/brandDistill', async (actual) => ({
  ...(await actual<typeof import('@/services/api/brandDistill')>()),
  answerDistill: vi.fn(),
}))

const CHILD = { id: 'r2', status: 'pending' } as DistillRun

function Answer({ onAnswered }: { onAnswered?: (child: DistillRun) => void }) {
  const answer = useAnswerDistill('r1', { inPlace: onAnswered !== undefined })
  return (
    <button
      onClick={() =>
        answer.mutate([{ questionId: 'q1', question: 'Who?', answer: 'Us' }], {
          onSuccess: (child) => onAnswered?.(child),
        })
      }
    >
      answer
    </button>
  )
}

beforeEach(() => {
  vi.mocked(answerDistill).mockReset().mockResolvedValue(CHILD)
})

it('goes to the run the answers make, on Foundation', async () => {
  const { router } = await renderWithProviders(<Answer />, {
    path: '/foundation/read/r1',
  })
  await userEvent.setup().click(screen.getByRole('button', { name: 'answer' }))

  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/foundation/read/r2'),
  )
})

it('hands the run to a page that shows it in place', async () => {
  const onAnswered = vi.fn()
  const { router } = await renderWithProviders(
    <Answer onAnswered={onAnswered} />,
    { path: '/onboarding' },
  )
  await userEvent.setup().click(screen.getByRole('button', { name: 'answer' }))

  await waitFor(() => expect(onAnswered).toHaveBeenCalledWith(CHILD))
  expect(router.state.location.pathname).toBe('/onboarding')
})

it('reads the newer run off a refusal that names one', () => {
  const refusal = (code: string, body?: Record<string, unknown>) =>
    new ApiError(409, 'x', code, body)
  expect(childRunOf(refusal('run_superseded', { childRunId: 'r2' }))).toBe('r2')
  expect(childRunOf(refusal('distill_in_progress', { childRunId: 'r2' }))).toBe(
    'r2',
  )
  expect(childRunOf(refusal('distill_in_progress', { run: null }))).toBeNull()
  expect(childRunOf(refusal('run_not_ready', { childRunId: 'r2' }))).toBeNull()
  expect(childRunOf(new Error('x'))).toBeNull()
})
