import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { ThreadPreview } from '@/types/posts'
import { useThreadPreview } from './useThreadPreview'

/**
 * What the composer is told when asking fails (CON-556): the last answer is
 * kept as out of date — but only for the network it was about.
 */

const previewThread = vi.hoisted(() => vi.fn())
vi.mock('@/services/api/posts', () => ({ previewThread }))

const answer: ThreadPreview = {
  segments: [],
  limit: 280,
  max_segments: 25,
  valid: true,
  errors: [],
}

function harness() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(
    (props: { content: string; platformId: string }) =>
      useThreadPreview({ ...props, enabled: true }),
    { wrapper, initialProps: { content: 'One', platformId: 'x' } },
  )
}

describe('useThreadPreview', () => {
  it('keeps the last answer when asking about a new body fails', async () => {
    previewThread.mockReset()
    previewThread.mockResolvedValueOnce(answer)
    previewThread.mockRejectedValueOnce(new Error('down'))
    const hook = harness()
    await waitFor(() => expect(hook.result.current.preview).toBe(answer))

    hook.rerender({ content: 'One more', platformId: 'x' })
    await waitFor(() => expect(hook.result.current.failed).toBe(true))
    expect(hook.result.current.preview).toBe(answer)
  })

  it("never hands over another network's answer", async () => {
    previewThread.mockReset()
    previewThread.mockResolvedValueOnce(answer)
    previewThread.mockRejectedValueOnce(new Error('down'))
    const hook = harness()
    await waitFor(() => expect(hook.result.current.preview).toBe(answer))

    hook.rerender({ content: 'One', platformId: 'threads' })
    await waitFor(() => expect(hook.result.current.failed).toBe(true))
    expect(hook.result.current.preview).toBeUndefined()
  })

  it('names an empty body without asking', () => {
    previewThread.mockReset()
    const hook = harness()
    hook.rerender({ content: '  ', platformId: 'x' })
    expect(hook.result.current.idle).toBe('empty')
  })
})
