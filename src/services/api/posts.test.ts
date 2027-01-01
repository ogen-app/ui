import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  adaptPost,
  addPostAssets,
  clonePost,
  getPostPiece,
  linkToPiece,
  originalDiff,
  pieceSuggestions,
  NOT_IN_PIECE,
  postToPayload,
  shiftPiece,
  previewThread,
  removePostAsset,
  setPostBrand,
} from './posts'
import type { Post } from '@/types/posts'

function makePost(overrides: Partial<Post> = {}): Post {
  return {
    id: 'po1',
    campaign_id: 'c1',
    platform_id: 'p1',
    platform_post_type: 'text-post',
    social_account_id: '',
    title: 'Launch day',
    content: 'We shipped it.',
    thread_segments: [],
    media_urls: [],
    scheduled_at: null,
    published_at: '2026-09-01T10:00:00Z',
    published_url: 'https://linkedin.com/feed/update/123',
    brand_voice_id: null,
    brand_audience_id: null,
    status: 'published',
    cta_type: 'none',
    cta_url: '',
    target_audience_notes: '',
    used_asset_ids: [],
    campaign_type_phase_id: null,
    publisher_post_id: 'zern-1',
    created_by: 'u1',
    created_at: '2026-09-01T09:00:00Z',
    updated_at: '2026-09-01T10:00:00Z',
    campaign: null,
    platform: null,
    used_assets: [],
    campaign_type_phase: null,
    ...overrides,
  } as Post
}

function stubFetch(res: Response) {
  const fetchMock = vi.fn().mockResolvedValue(res)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

/**
 * The post PUT is whole-resource and the handler assigns every field from the
 * request, so anything this builder forgets is a field the next autosave
 * clears. `published_url` is the one that bites (CON-165): it is written
 * server-side, so nothing in the editor touches it, and an omission would only
 * show up as published posts quietly losing their permalink the first time
 * anyone edited them.
 *
 * `used_asset_ids` is the opposite case and the reason both are asserted side
 * by side: the server reads *it* presence-aware (CON-233), so listing it is the
 * bug and omitting it is the fix. One field must be named or it is lost, the
 * other must be absent or it is restated — and a builder that treats them the
 * same way is wrong about one of them.
 */
describe('postToPayload', () => {
  it('round-trips the permalink rather than dropping it', () => {
    const payload = postToPayload(makePost())
    expect(payload.published_url).toBe('https://linkedin.com/feed/update/123')
  })

  it('carries an empty permalink as empty, not as absent', () => {
    // Absent and "" mean the same thing to the server here, but only because
    // it defaults the field; asserting the shape keeps the intent explicit.
    const payload = postToPayload(makePost({ published_url: '' }))
    expect('published_url' in payload).toBe(true)
    expect(payload.published_url).toBe('')
  })

  it('leaves the sources out of the PUT entirely', () => {
    // Not `[]` and not the post's own list: the key must be *absent*, which is
    // what tells the server to leave the stored set — and the column — alone.
    // Sending it back would put every autosave in a race with an attach.
    const payload = postToPayload(makePost({ used_asset_ids: ['a1'] }))
    expect('used_asset_ids' in payload).toBe(false)
    expect(payload.content).toBe('We shipped it.')
  })

  it('leaves out the fields the API does not take', () => {
    const payload = postToPayload(makePost())
    expect('publisher_post_id' in payload).toBe(false)
    expect('id' in payload).toBe(false)
  })

  it("never sends the post's message back — the server writes it", () => {
    // CON-632: membership has its own endpoints; a whole-post PUT that
    // restated it would race a teammate's link.
    const payload = postToPayload(
      makePost({
        piece: {
          id: 'pc1',
          original_post_id: 'po1',
          is_original: true,
          size: 2,
          ready: 1,
          members: [],
        },
        adapted_from_version_id: null,
      }),
    )
    expect('piece' in payload).toBe(false)
    expect('adapted_from_version_id' in payload).toBe(false)
  })

  it('never sends drift back, nor a catch-up it was not asked for', () => {
    // CON-634: read-only, and `caught_up_to_version_id` rides one save only.
    const payload = postToPayload(
      makePost({ behind_original: true, original_changed_at: null }),
    )
    expect('behind_original' in payload).toBe(false)
    expect('original_changed_at' in payload).toBe(false)
    expect('caught_up_to_version_id' in payload).toBe(false)
  })

  /**
   * A fourth case (CON-360): presence-aware like the sources, but restated,
   * because the autosave is the only writer the comment has.
   */
  it('restates the first comment and its delay', () => {
    const payload = postToPayload(
      makePost({ first_comment: 'Link →', first_comment_delay_minutes: 3 }),
    )
    expect(payload.first_comment).toBe('Link →')
    expect(payload.first_comment_delay_minutes).toBe(3)
  })

  it('restates the format, and an unset one as null rather than ""', () => {
    // The same case for the same reason (CON-329). `null` clears and `""` is a
    // 400, so "no format" has to travel as the former.
    expect(
      postToPayload(makePost({ content_format: 'how-to' })).content_format,
    ).toBe('how-to')
    const unset = postToPayload(makePost({ content_format: null }))
    expect('content_format' in unset).toBe(true)
    expect(unset.content_format).toBeNull()
  })

  it('never sends the thread segments back', () => {
    // A third case, and a third reason (CON-284 R2). `published_url` must be
    // present or it is lost; `used_asset_ids` must be absent or it is
    // restated; `thread_segments` must be absent because it is *derived* —
    // the server splits `content` on every write and ignores what a client
    // sends. Under R1 this field had to be round-tripped instead, to stop a
    // calendar drag flattening a thread, so an old copy of this builder looks
    // deliberately wrong rather than merely out of date.
    const payload = postToPayload(
      makePost({
        platform_post_type: 'thread',
        thread_segments: [{ content: 'One' }, { content: 'Two' }],
      }),
    )
    expect('thread_segments' in payload).toBe(false)
    expect(payload.content).toBe('We shipped it.')
  })
})

/**
 * The composer's only account of where a body breaks, so the request shape is
 * worth pinning: it takes the body in the editor rather than a post id,
 * because the question is asked several keystrokes ahead of the stored row.
 */
describe('previewThread', () => {
  it('posts the body and the platform, and returns the split', async () => {
    const fetchMock = stubFetch(
      jsonResponse(200, {
        segments: [
          { content: 'One', char_count: 3 },
          { content: 'Two', char_count: 3 },
        ],
        limit: 280,
        valid: true,
        errors: [],
      }),
    )

    const result = await previewThread('One\n\n---\n\nTwo', 'p1')

    expect(result.segments).toHaveLength(2)
    expect(result.limit).toBe(280)
    expect(result.valid).toBe(true)

    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toContain('/api/posts/thread/preview')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual({
      content: 'One\n\n---\n\nTwo',
      platform_id: 'p1',
    })
  })

  it('carries the per-message failures back, with the message they name', async () => {
    // `segment` is what lets the composer point at the message that is wrong
    // rather than at the thread. Only reachable for a hand-broken body: with
    // no divider the split is made to fit, so nothing comes out over the
    // limit.
    stubFetch(
      jsonResponse(200, {
        segments: [
          { content: 'Short', char_count: 5 },
          { content: 'x'.repeat(400), char_count: 400 },
        ],
        limit: 280,
        valid: false,
        errors: [
          {
            platform: 'p1',
            attachment_id: '',
            rule: 'max_content_chars',
            expected: '280',
            actual: '400',
            message: 'segment 1 exceeds 280',
            segment: 1,
          },
        ],
      }),
    )

    const result = await previewThread('Short\n\n---\n\nlong', 'p1')

    expect(result.valid).toBe(false)
    expect(result.errors[0].segment).toBe(1)
  })

  /**
   * The mirror image of the permalink rule above, and the reason the two can
   * sit in one builder: `published_url` has to be *present* because the handler
   * assigns it unconditionally, and the brand refs have to be *absent* because
   * the handler reads them presence-aware (CON-245). Sending them would let an
   * autosave restate a binding the picker changed a moment ago — the same race
   * the targeted `/brand` endpoint exists to avoid.
   */
  it('leaves the brand refs out — the PUT reads them presence-aware', () => {
    const payload = postToPayload(
      makePost({ brand_voice_id: 'v1', brand_audience_id: 'a1' }),
    )
    expect('brand_voice_id' in payload).toBe(false)
    expect('brand_audience_id' in payload).toBe(false)
  })
})

describe('setPostBrand', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    fetchMock.mockReset()
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => makePost(),
    })
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('PUTs the targeted sub-action, not the whole post', async () => {
    await setPostBrand('po1', { brand_voice_id: 'v1' })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/posts/po1/brand')
    expect(init.method).toBe('PUT')
  })

  /**
   * The contract that makes the two controls independent: a voice change sends
   * only `brand_voice_id`, and the server leaves the audience alone. Sending
   * both every time would make "change the voice" clear an audience somebody
   * set in another tab.
   */
  it('sends only the ref that changed', async () => {
    await setPostBrand('po1', { brand_voice_id: 'v1' })
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body).toEqual({ brand_voice_id: 'v1' })
    expect('brand_audience_id' in body).toBe(false)
  })

  /** `null` is a value here, not an omission — it is how a reset clears one. */
  it('sends an explicit null to clear a ref', async () => {
    await setPostBrand('po1', { brand_audience_id: null })
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body).toEqual({ brand_audience_id: null })
  })
})

/**
 * The executable statement of CON-233's post half: path, method and body of the
 * membership endpoints, and the two answers the client has to read correctly.
 *
 * Worth pinning because the whole point of an endpoint like this is what it
 * *doesn't* send. A regression that reintroduced a whole-post payload would
 * still attach the document, and nothing on screen would differ until a field
 * it overwrote was noticed somewhere else.
 */
describe('post membership', () => {
  it('posts only the ids, to the post-scoped membership path', async () => {
    const fetchMock = stubFetch(
      jsonResponse(200, { id: 'p1', used_asset_ids: ['a1'], used_assets: [] }),
    )

    await addPostAssets('p1', ['a1'])

    expect(fetchMock.mock.calls[0][0]).toBe('/api/posts/p1/assets')
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.method).toBe('POST')
    // The body is the ids and nothing else — no `content`, no `status`, none of
    // the fields a whole-post PUT would have carried and could have reset.
    expect(JSON.parse(init.body as string)).toEqual({ asset_ids: ['a1'] })
  })

  it('returns the post the server wrote, hydrated', async () => {
    // `used_assets` riding along is what lets the sources card name the new
    // document without a second request for the asset list — which carries
    // every document's full markdown.
    stubFetch(
      jsonResponse(200, {
        id: 'p1',
        used_asset_ids: ['a1', 'a2'],
        used_assets: [{ id: 'a2', title: 'Brand guide' }],
      }),
    )

    const post = await addPostAssets('p1', ['a2'])

    expect(post.used_asset_ids).toEqual(['a1', 'a2'])
    expect(post.used_assets[0].title).toBe('Brand guide')
  })

  it('names the asset in the path on removal, with no body at all', async () => {
    const fetchMock = stubFetch(
      jsonResponse(200, { id: 'p1', used_asset_ids: [], used_assets: [] }),
    )

    await removePostAsset('p1', 'a1')

    expect(fetchMock.mock.calls[0][0]).toBe('/api/posts/p1/assets/a1')
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.method).toBe('DELETE')
    expect(init.body).toBeUndefined()
  })

  it("surfaces the submitted-post lock in the server's own words", async () => {
    // CON-251: sources are locked content, so the endpoint answers 409 exactly
    // as the PUT does. The caller toasts this message rather than a generic one
    // — "unschedule to edit" is the only part that says what to do about it.
    stubFetch(
      jsonResponse(409, {
        error:
          'post has been submitted (scheduled) and its content is locked; unschedule to edit',
      }),
    )

    await expect(addPostAssets('p1', ['a1'])).rejects.toThrow(
      'unschedule to edit',
    )
  })
})

describe('getPostPiece', () => {
  it('asks for the message through the post it was opened from', async () => {
    const detail = {
      piece: {
        id: 'pc1',
        campaign_id: 'c1',
        original_post_id: 'po1',
        created_at: '2026-12-01T09:00:00Z',
      },
      posts: [makePost()],
    }
    const fetchMock = stubFetch(jsonResponse(200, detail))
    await expect(getPostPiece('po2')).resolves.toEqual(detail)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/posts/po2/piece')
  })

  it('carries not_in_piece on the 404 for a post that left its message', async () => {
    stubFetch(
      jsonResponse(404, {
        error: 'the post is not in a set',
        code: NOT_IN_PIECE,
      }),
    )
    await expect(getPostPiece('po2')).rejects.toMatchObject({
      status: 404,
      code: NOT_IN_PIECE,
    })
  })
})

describe('the adaptations endpoints (CON-639)', () => {
  it('clones as an adaptation, leaving the title to the server', async () => {
    const fetchMock = stubFetch(jsonResponse(201, makePost({ id: 'po9' })))
    await clonePost('po1', {
      target_platform_id: 'twitter',
      target_post_type: 'thread',
      link: true,
      title: null,
    })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/posts/po1/clone')
    expect(JSON.parse(init.body)).toEqual({
      target_platform_id: 'twitter',
      target_post_type: 'thread',
      link: true,
      title: null,
    })
  })

  it('links several posts in one call', async () => {
    const fetchMock = stubFetch(
      jsonResponse(200, {
        id: 'pc1',
        original_post_id: 'po1',
        is_original: true,
        size: 3,
        ready: 0,
        members: [],
      }),
    )
    await linkToPiece('po1', ['po2', 'po3'])
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/posts/po1/piece/link')
    expect(JSON.parse(init.body)).toEqual({ post_ids: ['po2', 'po3'] })
  })

  it('carries the post a link refused on, with its code', async () => {
    stubFetch(
      jsonResponse(409, {
        error: 'in another set',
        code: 'in_another_piece',
        post_id: 'po3',
      }),
    )
    await expect(linkToPiece('po1', ['po3'])).rejects.toMatchObject({
      status: 409,
      code: 'in_another_piece',
      body: expect.objectContaining({ post_id: 'po3' }),
    })
  })

  it('unwraps the suggestions, and an empty answer is none', async () => {
    stubFetch(
      jsonResponse(200, {
        items: [
          { post: makePost(), reasons: ['same_title'], in_other_piece: false },
        ],
      }),
    )
    await expect(pieceSuggestions('po1')).resolves.toHaveLength(1)
    stubFetch(jsonResponse(200, { items: null }))
    await expect(pieceSuggestions('po1')).resolves.toEqual([])
  })

  it('fills what a run leaves out: a dry run makes no posts', async () => {
    const fetchMock = stubFetch(
      jsonResponse(200, {
        drafts: [
          {
            target: { platform_id: 'twitter' },
            content: 'x',
            thread_segments: [],
            scheduled_at: '2026-12-15T12:30:00Z',
          },
        ],
        failed: [],
      }),
    )
    const result = await adaptPost('po2', {
      targets: [{ platform_id: 'twitter' }],
      mode: 'copy',
      schedule: 'spread',
      dry_run: true,
    })
    expect(result.posts).toEqual([])
    expect(result.drafts[0].scheduled_at).toBe('2026-12-15T12:30:00Z')
    expect(fetchMock.mock.calls[0][0]).toBe('/api/posts/po2/adapt')
  })

  it('reads the diff as runs of lines, each with its paragraph, and who changed it (CON-668)', async () => {
    stubFetch(
      jsonResponse(200, {
        from_version_id: 'v1',
        to_version_id: 'v2',
        changed_by: { id: 'u1', name: 'Marta Kovalenko' },
        diff: [
          { before: ['old'], after: ['new'], paragraph: 2 },
          { before: ['gone'], after: [], paragraph: null },
          { before: [], after: [] },
        ],
      }),
    )
    await expect(originalDiff('po2')).resolves.toEqual({
      changes: [
        { before: ['old'], after: ['new'], paragraph: 2 },
        { before: ['gone'], after: [], paragraph: null },
      ],
      changed_by: { id: 'u1', name: 'Marta Kovalenko' },
    })
  })

  it('reads no author as none', async () => {
    stubFetch(jsonResponse(200, { diff: [], changed_by: null }))
    await expect(originalDiff('po2')).resolves.toEqual({
      changes: [],
      changed_by: null,
    })
  })
})

describe('shiftPiece', () => {
  it('moves the message by days, leaving out the post just moved', async () => {
    const answer = {
      moved: ['x'],
      skipped: [{ post_id: 'fb', reason: 'published' }],
    }
    const fetchMock = stubFetch(jsonResponse(200, answer))
    await expect(
      shiftPiece('pc1', { days: 1, except_post_id: 'li', tz: 'Europe/Kyiv' }),
    ).resolves.toEqual(answer)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/pieces/pc1/shift')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual({
      days: 1,
      except_post_id: 'li',
      tz: 'Europe/Kyiv',
    })
  })
})
