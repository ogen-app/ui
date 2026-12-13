import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AssistantThumbs } from './AssistantThumbs'

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

afterEach(() => vi.unstubAllGlobals())

describe('AssistantThumbs', () => {
  it('keeps the last choice when an earlier vote answers late', async () => {
    const answers: { value: string; release: () => void }[] = []
    const fetchMock = vi.fn((input: RequestInfo, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/api/feedback/config')) {
        return Promise.resolve(
          json(200, {
            max_files: 5,
            max_file_bytes: 1,
            accepted_types: [],
            assistant_thumbs: true,
            prompts: false,
          }),
        )
      }
      const { value } = JSON.parse(String(init?.body)) as { value: string }
      return new Promise<Response>((resolve) =>
        answers.push({ value, release: () => resolve(json(200, { value })) }),
      )
    })
    vi.stubGlobal('fetch', fetchMock)
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={client}>
        <AssistantThumbs messageId="m1" />
      </QueryClientProvider>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Good answer' }))
    fireEvent.click(screen.getByRole('button', { name: 'Bad answer' }))
    // The writes are queued: the down vote waits for the up vote's answer.
    await waitFor(() => expect(answers).toHaveLength(1))
    expect(answers[0].value).toBe('up')
    await act(async () => answers[0].release())
    await waitFor(() => expect(answers).toHaveLength(2))
    await act(async () => answers[1].release())

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Bad answer' }),
      ).toHaveAttribute('aria-pressed', 'true'),
    )
    expect(screen.getByRole('button', { name: 'Good answer' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(screen.getByText('What went wrong?')).toBeInTheDocument()
  })

  it('falls back to what was saved when every queued write fails', async () => {
    const answers: (() => void)[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo) => {
        if (String(input).endsWith('/api/feedback/config')) {
          return Promise.resolve(
            json(200, {
              max_files: 5,
              max_file_bytes: 1,
              accepted_types: [],
              assistant_thumbs: true,
              prompts: false,
            }),
          )
        }
        return new Promise<Response>((resolve) =>
          answers.push(() => resolve(json(500, { error: 'down' }))),
        )
      }),
    )
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={client}>
        <AssistantThumbs messageId="m2" />
      </QueryClientProvider>,
    )

    // An up vote, then taking it back, and both fail: nothing was ever
    // saved, so the reply shows unrated — not the unsaved up.
    const up = await screen.findByRole('button', { name: 'Good answer' })
    fireEvent.click(up)
    fireEvent.click(up)
    await waitFor(() => expect(answers).toHaveLength(1))
    await act(async () => answers[0]())
    await waitFor(() => expect(answers).toHaveLength(2))
    await act(async () => answers[1]())

    await waitFor(() =>
      expect(screen.getByText('Couldn’t save that. Try again.')).toBeVisible(),
    )
    expect(up).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Bad answer' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })
})
