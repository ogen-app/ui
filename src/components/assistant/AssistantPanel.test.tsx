import { act, fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/renderWithProviders'
import { useAssistantStore } from '@/stores/assistantStore'
import type { AssistantThread, AssistantTurn } from '@/types/assistant'
import { AssistantPanel } from './AssistantPanel'

const thread = (
  id: string,
  subject: AssistantThread['subject'],
  changes: Partial<AssistantThread> = {},
): AssistantThread => ({
  id,
  subject,
  title: id,
  campaignTitle: 'Spring',
  turns: [{ id: 'm1', role: 'user', content: 'Hello' }],
  status: 'idle',
  runStartedAt: null,
  lastActiveAt: null,
  unread: false,
  loaded: true,
  streamedPosts: [],
  ...changes,
})

const CAMPAIGN = 'campaign:c1'
const POST = 'post:p1'

const send = vi.fn(async () => {})

beforeEach(() => {
  send.mockClear()
  useAssistantStore.getState().reset()
  useAssistantStore.setState({
    send,
    threads: {
      [CAMPAIGN]: thread(CAMPAIGN, { kind: 'campaign', campaignId: 'c1' }),
      [POST]: thread(POST, { kind: 'post', postId: 'p1', campaignId: 'c1' }),
    },
    activeThreadId: CAMPAIGN,
  })
})

const box = () => screen.getByRole('textbox')
const store = () => useAssistantStore.getState()

describe('a prefilled draft', () => {
  it('doesn’t follow into another thread', async () => {
    await renderWithProviders(<AssistantPanel />)
    act(() => store().askFor(CAMPAIGN, 'Fill April'))
    expect(box()).toHaveValue('Fill April')

    act(() => store().selectThread(POST))
    expect(box()).toHaveValue('')
  })

  it('doesn’t come back once it has been sent', async () => {
    await renderWithProviders(<AssistantPanel />)
    act(() => store().askFor(CAMPAIGN, 'Fill April'))
    fireEvent.keyDown(box(), { key: 'Enter' })
    expect(send).toHaveBeenCalledWith(CAMPAIGN, 'Fill April')

    // Out to the thread list, and back in.
    act(() => store().selectThread(null))
    act(() => store().selectThread(CAMPAIGN))
    expect(box()).toHaveValue('')
  })

  it('lands in the thread it was asked for, and again when asked again', async () => {
    await renderWithProviders(<AssistantPanel />)
    act(() => store().askFor(POST, 'Shorten it'))
    expect(box()).toHaveValue('Shorten it')

    fireEvent.change(box(), { target: { value: '' } })
    act(() => store().askFor(POST, 'Shorten it'))
    expect(box()).toHaveValue('Shorten it')
  })
})

describe('the newest turn', () => {
  const CLIENT = 400

  /** jsdom lays nothing out: the height is the test's to grow. */
  function measure(container: HTMLElement) {
    const el = container.querySelector<HTMLElement>('.overflow-y-auto')!
    let height = 1000
    Object.defineProperty(el, 'clientHeight', { get: () => CLIENT })
    Object.defineProperty(el, 'scrollHeight', { get: () => height })
    return {
      el,
      grow: (by: number) => (height += by),
      scrollTo: (top: number) => {
        el.scrollTop = top
        fireEvent.scroll(el)
      },
    }
  }

  const reply = (id: string, content: string): AssistantTurn => ({
    id,
    role: 'assistant',
    content,
    streaming: true,
  })

  const setTurns = (
    turns: AssistantTurn[],
    status: AssistantThread['status'] = 'running',
  ) =>
    act(() =>
      useAssistantStore.setState((s) => ({
        threads: {
          ...s.threads,
          [CAMPAIGN]: { ...s.threads[CAMPAIGN], turns, status },
        },
      })),
    )

  const asked: AssistantTurn = { id: 'm1', role: 'user', content: 'Hello' }

  it('is followed as it streams, while the reader is at the bottom', async () => {
    const { container } = await renderWithProviders(<AssistantPanel />)
    const { el, grow, scrollTo } = measure(container)
    setTurns([asked, reply('a1', 'One')])
    // A few pixels off is still the bottom.
    scrollTo(1000 - CLIENT - 10)
    grow(200)
    setTurns([asked, reply('a1', 'One two')])
    expect(el.scrollTop).toBe(1200)
  })

  it('leaves a reader who has scrolled up where they are', async () => {
    const { container } = await renderWithProviders(<AssistantPanel />)
    const { el, grow, scrollTo } = measure(container)
    setTurns([asked, reply('a1', 'One')])
    scrollTo(100)
    grow(200)
    setTurns([asked, reply('a1', 'One two')])
    expect(el.scrollTop).toBe(100)

    // Something the server added on its own is no reason to move them either.
    setTurns([asked, reply('a1', 'One two'), reply('a2', 'Ready')], 'idle')
    expect(el.scrollTop).toBe(100)
  })

  it('isn’t gone to when older turns load during a reply', async () => {
    const { container } = await renderWithProviders(<AssistantPanel />)
    const { el, scrollTo } = measure(container)
    setTurns([asked, reply('a1', 'One')])
    scrollTo(100)
    setTurns([
      { id: 'm0', role: 'user', content: 'Earlier' },
      asked,
      reply('a1', 'One'),
    ])
    expect(el.scrollTop).toBe(100)
  })

  it('is gone to when the user sends one, wherever they were', async () => {
    const { container } = await renderWithProviders(<AssistantPanel />)
    const { el, scrollTo } = measure(container)
    scrollTo(100)
    setTurns([
      asked,
      { id: 'm2', role: 'user', content: 'And May?' },
      reply('a1', ''),
    ])
    expect(el.scrollTop).toBe(1000)
  })

  it('is where another thread opens', async () => {
    const { container } = await renderWithProviders(<AssistantPanel />)
    const { el, scrollTo } = measure(container)
    scrollTo(100)
    act(() => store().selectThread(POST))
    expect(el.scrollTop).toBe(1000)
  })
})
