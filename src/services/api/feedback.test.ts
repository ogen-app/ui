import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './errors'
import {
  clearAssistantRating,
  createFeedback,
  dismissFeedbackPrompt,
  finalizeFeedbackUpload,
  getFeedback,
  getFeedbackConfig,
  getFeedbackPrompt,
  listFeedback,
  markFeedbackPromptShown,
  rateAssistantMessage,
} from './feedback'

/**
 * The CON-600 contract as the ui reads it: paths, methods, the snake_case
 * wire and the codes the sheet switches on.
 */

function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

function stubFetch(...responses: Response[]) {
  const fetchMock = vi.fn()
  for (const r of responses) fetchMock.mockResolvedValueOnce(r)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const bodyOf = (call: unknown[]) =>
  JSON.parse(String((call[1] as RequestInit).body))

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getFeedbackConfig', () => {
  it('reads the limits and switches', async () => {
    stubFetch(
      jsonResponse(200, {
        max_files: 5,
        max_file_bytes: 10485760,
        accepted_types: ['image/png', 'application/pdf'],
        assistant_thumbs: true,
        prompts: false,
      }),
    )
    await expect(getFeedbackConfig()).resolves.toEqual({
      maxFiles: 5,
      maxFileBytes: 10485760,
      acceptedTypes: ['image/png', 'application/pdf'],
      assistantThumbs: true,
      prompts: false,
    })
  })
})

describe('createFeedback', () => {
  it('posts the wire shape and reads the display id back', async () => {
    const fetchMock = stubFetch(
      jsonResponse(201, {
        id: 'f1',
        number: 1042,
        display_id: 'FB-1042',
        status: 'new',
        status_label: 'Received',
      }),
    )
    const created = await createFeedback({
      type: 'bug',
      message: 'It broke',
      details: { expected: 'It works' },
      attachmentIds: ['a1'],
      context: {
        route: '/ideas',
        include_post: false,
        include_errors: true,
        include_recent_actions: true,
        include_replay: false,
      },
      source: 'form',
    })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/feedback')
    expect((fetchMock.mock.calls[0][1] as RequestInit).method).toBe('POST')
    expect(bodyOf(fetchMock.mock.calls[0])).toEqual({
      type: 'bug',
      message: 'It broke',
      details: { expected: 'It works' },
      attachment_ids: ['a1'],
      context: {
        route: '/ideas',
        include_post: false,
        include_errors: true,
        include_recent_actions: true,
        include_replay: false,
      },
      source: 'form',
    })
    expect(created).toEqual({
      id: 'f1',
      number: 1042,
      displayId: 'FB-1042',
      status: 'new',
      statusLabel: 'Received',
    })
  })

  it('keeps a 429’s Retry-After for the sheet to say when', async () => {
    stubFetch(
      jsonResponse(
        429,
        { error: 'too much feedback', code: 'rate_limited' },
        { 'Retry-After': '900' },
      ),
    )
    const err = await createFeedback({
      type: 'idea',
      message: 'x',
      context: {
        include_post: false,
        include_errors: false,
        include_recent_actions: false,
        include_replay: false,
      },
    }).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).status).toBe(429)
    expect((err as ApiError).retryAfter).toBe(900)
    // Counted from the response, so a slow request doesn't shorten the wait.
    expect((err as ApiError).retryAt).toBeGreaterThanOrEqual(
      Date.now() + 899_000,
    )
  })

  it('names the refused field of an invalid_feedback', async () => {
    stubFetch(
      jsonResponse(422, {
        code: 'invalid_feedback',
        error: 'message: is required',
        field: 'message',
      }),
    )
    const err = (await createFeedback({
      type: 'bug',
      message: ' ',
      context: {
        include_post: false,
        include_errors: false,
        include_recent_actions: false,
        include_replay: false,
      },
    }).catch((e: unknown) => e)) as ApiError
    expect(err.code).toBe('invalid_feedback')
    expect(err.body?.field).toBe('message')
  })
})

describe('listFeedback', () => {
  it('filters, pages and reads the counts', async () => {
    const fetchMock = stubFetch(
      jsonResponse(200, {
        items: [
          {
            id: 'f1',
            display_id: 'FB-7',
            type: 'idea',
            title: 'Dark mode',
            status: 'backlog',
            status_label: 'Accepted',
            reply_count: 2,
            unread: true,
            created_at: '2026-12-01T09:00:00Z',
            updated_at: '2026-12-02T09:00:00Z',
          },
        ],
        counts: { all: 3, open: 2, closed: 1, unread: 1 },
        next_cursor: 'abc',
      }),
    )
    const page = await listFeedback({ state: 'open', cursor: 'xyz', limit: 20 })
    expect(fetchMock.mock.calls[0][0]).toBe(
      '/api/feedback?state=open&limit=20&cursor=xyz',
    )
    expect(page.counts).toEqual({ all: 3, open: 2, closed: 1, unread: 1 })
    expect(page.nextCursor).toBe('abc')
    expect(page.items[0]).toMatchObject({
      displayId: 'FB-7',
      statusLabel: 'Accepted',
      replyCount: 2,
      unread: true,
    })
  })

  it('leaves `all` out of the query, and reads a last page', async () => {
    const fetchMock = stubFetch(
      jsonResponse(200, {
        items: [],
        counts: { all: 0, open: 0, closed: 0, unread: 0 },
        next_cursor: null,
      }),
    )
    const page = await listFeedback({ state: 'all' })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/feedback')
    expect(page.nextCursor).toBeNull()
  })
})

describe('getFeedback', () => {
  it('reads the timeline, purged files and the merge', async () => {
    stubFetch(
      jsonResponse(200, {
        id: 'f1',
        display_id: 'FB-9',
        type: 'bug',
        message: 'Broken\nmore',
        details: { expected: 'Fine' },
        rating: null,
        status: 'duplicate',
        status_label: 'Merged',
        attachments: [
          {
            id: 'a1',
            kind: 'image',
            name: 'shot.png',
            size: 10,
            url: null,
            purged: true,
          },
        ],
        timeline: [
          {
            kind: 'status',
            from_label: 'Received',
            to_label: 'Merged',
            at: '2026-12-02T00:00:00Z',
          },
          {
            kind: 'message',
            body: 'Thanks!',
            author_label: 'Serhii · Ogen team',
            at: '2026-12-03T00:00:00Z',
          },
        ],
        merged_into: { display_id: 'FB-3' },
        created_at: '2026-12-01T00:00:00Z',
      }),
    )
    const item = await getFeedback('f1')
    expect(item.mergedInto).toBe('FB-3')
    expect(item.attachments[0]).toMatchObject({ purged: true, url: null })
    expect(item.timeline[0]).toMatchObject({
      kind: 'status',
      fromLabel: 'Received',
      toLabel: 'Merged',
    })
    expect(item.timeline[1]).toMatchObject({
      kind: 'message',
      authorLabel: 'Serhii · Ogen team',
    })
  })
})

describe('finalizeFeedbackUpload', () => {
  it('retries a 503 twice, then gives up', async () => {
    const unavailable = () =>
      jsonResponse(503, { code: 'processing_unavailable', error: 'down' })
    const fetchMock = stubFetch(unavailable(), unavailable(), unavailable())
    const err = await finalizeFeedbackUpload('u1', [0, 0]).catch(
      (e: unknown) => e,
    )
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect((err as ApiError).code).toBe('processing_unavailable')
  })

  it('returns the attachment once a retry gets through', async () => {
    stubFetch(
      jsonResponse(503, { code: 'processing_unavailable', error: 'down' }),
      jsonResponse(201, {
        attachment_id: 'a1',
        kind: 'image',
        name: 'shot.png',
        size: 12,
      }),
    )
    await expect(finalizeFeedbackUpload('u1', [0, 0])).resolves.toEqual({
      id: 'a1',
      kind: 'image',
      name: 'shot.png',
      size: 12,
      previewUrl: undefined,
    })
  })

  it('does not retry a refusal', async () => {
    const fetchMock = stubFetch(
      jsonResponse(422, { code: 'too_large', error: 'too large' }),
    )
    await expect(finalizeFeedbackUpload('u1', [0, 0])).rejects.toBeInstanceOf(
      ApiError,
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('prompts', () => {
  it('reads the due prompt, or none', async () => {
    stubFetch(
      jsonResponse(200, {
        prompt: { key: 'day_14', question: 'What one thing?', answer: 'text' },
      }),
      jsonResponse(200, { prompt: null }),
    )
    await expect(getFeedbackPrompt()).resolves.toEqual({
      key: 'day_14',
      question: 'What one thing?',
      answer: 'text',
    })
    await expect(getFeedbackPrompt()).resolves.toBeNull()
  })

  it('records shown and dismissed by key', async () => {
    const fetchMock = stubFetch(
      new Response(null, { status: 204 }),
      new Response(null, { status: 204 }),
    )
    await markFeedbackPromptShown('first_post')
    await dismissFeedbackPrompt('first_post')
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      '/api/feedback/prompts/first_post/shown',
      '/api/feedback/prompts/first_post/dismiss',
    ])
  })
})

describe('Assistant ratings', () => {
  it('sends a down vote’s reasons and reads the report it opened', async () => {
    const fetchMock = stubFetch(
      jsonResponse(200, { value: 'down', feedback_display_id: 'FB-12' }),
    )
    const saved = await rateAssistantMessage('m1', {
      value: 'down',
      reasons: ['made_up'],
      comment: 'Wrong date',
    })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/assistant/messages/m1/rating')
    expect((fetchMock.mock.calls[0][1] as RequestInit).method).toBe('PUT')
    expect(bodyOf(fetchMock.mock.calls[0])).toEqual({
      value: 'down',
      reasons: ['made_up'],
      comment: 'Wrong date',
    })
    expect(saved).toEqual({ value: 'down', feedbackDisplayId: 'FB-12' })
  })

  it('sends a bare up vote, and clears a rating', async () => {
    const fetchMock = stubFetch(
      jsonResponse(200, { value: 'up' }),
      new Response(null, { status: 204 }),
    )
    await rateAssistantMessage('m1', { value: 'up' })
    await clearAssistantRating('m1')
    expect(bodyOf(fetchMock.mock.calls[0])).toEqual({ value: 'up' })
    expect((fetchMock.mock.calls[1][1] as RequestInit).method).toBe('DELETE')
  })
})
