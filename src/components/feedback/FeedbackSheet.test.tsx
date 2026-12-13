import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/renderWithProviders'
import { useFeedbackStore } from '@/stores/feedbackStore'
import { FeedbackSheet } from './FeedbackSheet'

const CONFIG = {
  max_files: 5,
  max_file_bytes: 10 * 1024 * 1024,
  accepted_types: ['image/png', 'image/jpeg', 'application/pdf'],
  assistant_thumbs: true,
  prompts: true,
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn((input: RequestInfo) => {
    const url = String(input)
    if (url.endsWith('/api/feedback/config')) {
      return Promise.resolve(json(200, CONFIG))
    }
    if (url.endsWith('/api/feedback')) {
      return Promise.resolve(
        json(201, {
          id: 'f1',
          number: 7,
          display_id: 'FB-7',
          status: 'new',
          status_label: 'Received',
        }),
      )
    }
    return Promise.resolve(json(404, { error: 'not found' }))
  })
  vi.stubGlobal('fetch', fetchMock)
  useFeedbackStore.setState({
    open: false,
    opener: null,
    openCount: 0,
    openerSeq: 0,
    sending: false,
    queuedOpener: null,
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

async function openSheet(
  opener?: Parameters<
    ReturnType<typeof useFeedbackStore.getState>['openSheet']
  >[0],
) {
  await renderWithProviders(<FeedbackSheet />)
  act(() => useFeedbackStore.getState().openSheet(opener))
  await screen.findByRole('radiogroup', { name: 'What kind of feedback' })
}

/** Holds the POST until `release` is called, answering 201 then. */
function holdTheSend() {
  let release = () => {}
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  fetchMock.mockImplementation((input: RequestInfo) => {
    const url = String(input)
    if (url.endsWith('/api/feedback/config')) {
      return Promise.resolve(json(200, CONFIG))
    }
    if (url.endsWith('/api/feedback')) {
      return held.then(() =>
        json(201, {
          id: 'f1',
          number: 7,
          display_id: 'FB-7',
          status: 'new',
          status_label: 'Received',
        }),
      )
    }
    return Promise.resolve(json(404, { error: 'not found' }))
  })
  return () => act(() => release())
}

describe('FeedbackSheet sending', () => {
  it('lets an opener wait for a running send, then start the next message', async () => {
    const release = holdTheSend()
    await openSheet()
    fireEvent.change(screen.getByLabelText('What happened?'), {
      target: { value: 'The first one' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }))
    await waitFor(() =>
      expect(screen.getByLabelText('What happened?')).toBeDisabled(),
    )

    // "Send feedback" on an item while the send runs: what is being sent
    // doesn't change.
    act(() => useFeedbackStore.getState().openSheet({ prefill: 'Re: FB-3 · ' }))
    expect(screen.getByLabelText('What happened?')).toHaveValue('The first one')

    await release()
    await waitFor(() =>
      expect(screen.getByLabelText('What happened?')).toHaveValue(
        'Re: FB-3 · ',
      ),
    )
    expect(useFeedbackStore.getState().open).toBe(true)
  })

  it('keeps a draft another tab changed while the send ran', async () => {
    const release = holdTheSend()
    await openSheet()
    fireEvent.change(screen.getByLabelText('What happened?'), {
      target: { value: 'Sent from here' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }))
    await waitFor(() =>
      expect(screen.getByLabelText('What happened?')).toBeDisabled(),
    )
    const key = Object.keys(localStorage).find((k) =>
      k.startsWith('ogen.feedbackDraft.'),
    )!
    localStorage.setItem(
      key,
      localStorage.getItem(key)!.replace('Sent from here', 'Typed elsewhere'),
    )
    await release()

    await waitFor(() => expect(useFeedbackStore.getState().open).toBe(false))
    expect(localStorage.getItem(key)).toContain('Typed elsewhere')
  })

  it('finishes a send the tester closed the sheet on: the draft is gone', async () => {
    const release = holdTheSend()
    await openSheet()
    fireEvent.change(screen.getByLabelText('What happened?'), {
      target: { value: 'Sent, then closed' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }))
    act(() => useFeedbackStore.getState().closeSheet())
    await release()

    await waitFor(() => expect(localStorage.length).toBe(0))
    act(() => useFeedbackStore.getState().openSheet())
    expect(await screen.findByLabelText('What happened?')).toHaveValue('')
  })

  it('holds the form still while the send runs', async () => {
    const release = holdTheSend()
    await openSheet()
    fireEvent.change(screen.getByLabelText('What happened?'), {
      target: { value: 'One message' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }))

    await waitFor(() =>
      expect(screen.getByLabelText('What happened?')).toBeDisabled(),
    )
    expect(screen.getByRole('radio', { name: 'Idea' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Send feedback' })).toBeDisabled()
    await release()
    await waitFor(() => expect(useFeedbackStore.getState().open).toBe(false))
  })

  it('keeps an open form as it is when opened again', async () => {
    await openSheet()
    fireEvent.change(screen.getByLabelText('What happened?'), {
      target: { value: 'Half written' },
    })
    const { openCount } = useFeedbackStore.getState()
    act(() => useFeedbackStore.getState().openSheet())
    expect(useFeedbackStore.getState().openCount).toBe(openCount)

    // An opener changes the fields in place.
    act(() => useFeedbackStore.getState().openSheet({ prefill: 'Re: FB-3 · ' }))
    expect(useFeedbackStore.getState().openCount).toBe(openCount)
    expect(screen.getByLabelText('What happened?')).toHaveValue(
      'Re: FB-3 · Half written',
    )
  })
})

describe('FeedbackSheet edges', () => {
  it('sends nothing on ⌘Enter while What’s sent has uncommitted choices', async () => {
    await openSheet()
    fireEvent.change(screen.getByLabelText('What happened?'), {
      target: { value: 'Private errors' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'See what’s sent' }))
    const errors = await screen.findByRole('switch', { name: 'Recent errors' })
    fireEvent.click(errors)
    fireEvent.keyDown(errors, { key: 'Enter', metaKey: true })

    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(
      fetchMock.mock.calls.some(
        (c) => (c[1] as RequestInit | undefined)?.method === 'POST',
      ),
    ).toBe(false)
  })

  it('marks the message invalid when the server refuses it', async () => {
    fetchMock.mockImplementation((input: RequestInfo) =>
      String(input).endsWith('/api/feedback/config')
        ? Promise.resolve(json(200, CONFIG))
        : Promise.resolve(
            json(422, {
              code: 'invalid_feedback',
              error: 'message: is required',
              field: 'message',
            }),
          ),
    )
    await openSheet()
    const message = screen.getByLabelText('What happened?')
    fireEvent.change(message, { target: { value: 'Looks fine to me' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }))

    await waitFor(() => expect(message).toHaveAttribute('aria-invalid', 'true'))
    const error = screen.getByText('Write a message before sending.')
    expect(message.getAttribute('aria-describedby')).toContain(error.id)
  })

  it('leaves no send running when it goes away mid-send', async () => {
    holdTheSend()
    const { unmount } = await renderWithProviders(<FeedbackSheet />)
    act(() => useFeedbackStore.getState().openSheet())
    fireEvent.change(await screen.findByLabelText('What happened?'), {
      target: { value: 'Left behind' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }))
    await waitFor(() => expect(useFeedbackStore.getState().sending).toBe(true))
    act(() => useFeedbackStore.getState().openSheet({ prefill: 'Re: FB-1 · ' }))
    unmount()
    expect(useFeedbackStore.getState()).toMatchObject({
      sending: false,
      queuedOpener: null,
    })
  })
})

describe('FeedbackSheet', () => {
  it('opens on Bug with a bug’s fields', async () => {
    await openSheet()
    expect(screen.getByRole('radio', { name: 'Bug' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.getByLabelText('What happened?')).toBeInTheDocument()
    expect(
      screen.getByLabelText('What did you expect? (optional)'),
    ).toBeInTheDocument()
  })

  it('shows each type’s own fields and nothing else', async () => {
    await openSheet()

    fireEvent.click(screen.getByRole('radio', { name: 'Idea' }))
    expect(
      screen.getByLabelText('What would you like Ogen to do?'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Would save me time' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByLabelText('What did you expect? (optional)'),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Question' }))
    expect(screen.getByLabelText('What’s your question?')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Send question' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Would save me time' }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Praise' }))
    expect(screen.getByLabelText('What did you like?')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Love it' })).toBeInTheDocument()
    expect(
      screen.getByLabelText('Ogen can quote this, with my first name'),
    ).toBeInTheDocument()
  })

  it('puts the links’ words inside their buttons', async () => {
    await openSheet()
    expect(
      screen.getByRole('button', { name: 'Your feedback' }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'See what’s sent' }))
    expect(
      await screen.findByRole('heading', { name: 'What’s sent with it' }),
    ).toBeInTheDocument()
  })

  it('starts on the type an opener asks for, with its line', async () => {
    await openSheet({ type: 'idea', prefill: 'Re: FB-3 · ' })
    expect(screen.getByRole('radio', { name: 'Idea' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(
      screen.getByLabelText('What would you like Ogen to do?'),
    ).toHaveValue('Re: FB-3 · ')
  })

  it('sends only once there is a message, and closes on 201', async () => {
    await openSheet()
    const send = screen.getByRole('button', { name: 'Send feedback' })
    expect(send).toBeDisabled()

    fireEvent.change(screen.getByLabelText('What happened?'), {
      target: { value: 'The calendar froze' },
    })
    fireEvent.click(screen.getByRole('radio', { name: 'Praise' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Great' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }))

    await waitFor(() => expect(useFeedbackStore.getState().open).toBe(false))
    const post = fetchMock.mock.calls.find(
      (c) =>
        String(c[0]).endsWith('/api/feedback') &&
        (c[1] as RequestInit).method === 'POST',
    )!
    const body = JSON.parse(String((post[1] as RequestInit).body))
    expect(body).toMatchObject({
      type: 'praise',
      message: 'The calendar froze',
      rating: 4,
      source: 'form',
    })
    // The message goes as the message, never inside the context.
    expect(JSON.stringify(body.context)).not.toContain('calendar froze')
    expect(localStorage.length).toBe(0)
  })

  it('keeps the sheet and the message when sending fails', async () => {
    fetchMock.mockImplementation((input: RequestInfo) =>
      String(input).endsWith('/api/feedback/config')
        ? Promise.resolve(json(200, CONFIG))
        : Promise.reject(new TypeError('Failed to fetch')),
    )
    await openSheet()
    fireEvent.change(screen.getByLabelText('What happened?'), {
      target: { value: 'Lost in transit' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }))

    expect(await screen.findByText('Couldn’t send it')).toBeInTheDocument()
    expect(useFeedbackStore.getState().open).toBe(true)
    expect(screen.getByLabelText('What happened?')).toHaveValue(
      'Lost in transit',
    )
  })
})
