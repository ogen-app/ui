import { beforeEach, expect, it, vi } from 'vitest'
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryWrapper } from '@/test/queryWrapper'
import { getDistillRun } from '@/services/api/brandDistill'
import type { DistillRun } from '@/types/brandDistill'
import { setupPollInterval, useSetupRun } from './useSetupRun'

vi.mock('@/services/api/brandDistill', async (actual) => ({
  ...(await actual<typeof import('@/services/api/brandDistill')>()),
  getDistillRun: vi.fn(),
}))

const run = (patch: Partial<DistillRun>) =>
  ({
    id: 'r1',
    status: 'ready',
    parentRunId: null,
    childRunId: null,
    ...patch,
  }) as DistillRun

beforeEach(() => {
  vi.mocked(getDistillRun).mockReset()
})

it('keeps asking while answers write a newer run from the one shown', () => {
  expect(setupPollInterval(run({ status: 'composing' }))).toBe(5000)
  expect(setupPollInterval(run({ childRunId: 'r2' }))).toBe(5000)
  expect(setupPollInterval(run({}))).toBe(false)
  expect(setupPollInterval(run({ status: 'discarded' }))).toBe(false)
  expect(setupPollInterval(undefined)).toBe(false)
})

it('follows a run that turned superseded while shown, once', async () => {
  vi.mocked(getDistillRun).mockResolvedValue(
    run({ status: 'superseded', childRunId: 'r2' }),
  )
  const onFollow = vi.fn()
  const { result, rerender } = renderHook(() => useSetupRun('r1', onFollow), {
    wrapper: QueryWrapper,
  })

  await waitFor(() => expect(onFollow).toHaveBeenCalledWith('r1', 'r2'))
  expect(result.current.data?.status).toBe('superseded')
  rerender()
  expect(onFollow).toHaveBeenCalledTimes(1)
})

it('asks again on focus, for answers given in another tab', async () => {
  vi.mocked(getDistillRun).mockResolvedValue(run({}))
  // The app's own defaults: fresh for 30 s, and no refetch on focus.
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 30_000, refetchOnWindowFocus: false },
    },
  })
  const { result } = renderHook(() => useSetupRun('r1', vi.fn()), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
  await waitFor(() => expect(result.current.data?.status).toBe('ready'))
  expect(getDistillRun).toHaveBeenCalledTimes(1)

  // Back to the tab moments later: still asked, though the data is fresh.
  act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })
  await waitFor(() => expect(getDistillRun).toHaveBeenCalledTimes(2))
  focusManager.setFocused(undefined)
})

it('stays on a ready run', async () => {
  vi.mocked(getDistillRun).mockResolvedValue(run({}))
  const onFollow = vi.fn()
  const { result } = renderHook(() => useSetupRun('r1', onFollow), {
    wrapper: QueryWrapper,
  })

  await waitFor(() => expect(result.current.data?.status).toBe('ready'))
  expect(onFollow).not.toHaveBeenCalled()
})
