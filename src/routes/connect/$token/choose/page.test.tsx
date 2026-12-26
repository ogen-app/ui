import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '@/test/renderWithProviders'
import ConnectLinkChoosePage from './page'

/** A connect link's picker (CON-616), with no login. */

const PATH = '/connect/$token/choose/'
const BASE = '/api/public/connect-invites/tok'

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

type Answer = (init: RequestInit) => Response

function serve(routes: Record<string, Response | Answer>) {
  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const match = routes[url]
    if (!match) return json(404, { error: 'not found' })
    return typeof match === 'function' ? match(init) : match.clone()
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const PENDING = {
  platform: 'linkedin',
  signedInAs: { name: 'Anna Kim' },
  options: [
    {
      id: 't1',
      name: 'Lumen Studio',
      kind: 'organization',
      alreadyConnected: true,
    },
    {
      id: 't2',
      name: 'Lumen Labs',
      kind: 'organization',
      alreadyConnected: false,
    },
  ],
}

const PREVIEW = {
  workspaceName: 'Lumen Workspace',
  senderName: 'Dana Reyes',
  platform: 'linkedin',
  kind: 'connect',
  recipientFirstName: 'Anna',
  note: '',
  expiresAt: '2026-12-31T12:00:00Z',
}

const render = (search = '?c=s1') =>
  renderWithProviders(<ConnectLinkChoosePage />, {
    path: PATH,
    entry: `/connect/tok/choose/${search}`,
  })

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the link’s picker', () => {
  it('lists the pages, the ones already here disabled, and who signed in', async () => {
    serve({
      [`${BASE}/pending/s1`]: json(200, PENDING),
      [BASE]: json(200, PREVIEW),
    })
    await render()
    expect(await screen.findByText('Choose the page to connect')).toBeTruthy()
    expect(
      await screen.findByText('Already connected to Lumen Workspace'),
    ).toBeTruthy()
    const radios = screen.getAllByRole('radio') as HTMLInputElement[]
    expect(radios[0].disabled).toBe(true)
    expect(radios[1].disabled).toBe(false)
    expect(
      screen.getByText(
        'Signed in to LinkedIn as Anna Kim. This choice stays open for 15 minutes.',
      ),
    ).toBeTruthy()
  })

  it('connects the page picked and goes to the done page', async () => {
    const fetchMock = serve({
      [`${BASE}/pending/s1`]: json(200, PENDING),
      [BASE]: json(200, PREVIEW),
      [`${BASE}/pending/s1/select`]: json(200, {
        redirectTo: 'https://app.test/connect/tok/done',
      }),
    })
    const { router } = await render()
    fireEvent.click(await screen.findByText('Lumen Labs'))
    fireEvent.click(screen.getByRole('button', { name: 'Connect Lumen Labs' }))
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/connect/tok/done'),
    )
    const select = fetchMock.mock.calls.find(
      ([u]) => u === `${BASE}/pending/s1/select`,
    )
    expect(JSON.parse(select?.[1]?.body as string)).toEqual({ targetId: 't2' })
  })

  it('offers to start again once the choice has gone', async () => {
    serve({
      [`${BASE}/pending/s1`]: json(404, { error: 'connection_not_found' }),
      [BASE]: json(200, PREVIEW),
    })
    await render()
    expect(await screen.findByText('This choice has expired')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Start again' })).toBeTruthy()
  })

  it('says a dead link no longer works', async () => {
    serve({
      [`${BASE}/pending/s1`]: json(410, { error: 'link_unavailable' }),
      [BASE]: json(410, { error: 'link_unavailable' }),
    })
    await render()
    expect(await screen.findByText('This link no longer works')).toBeTruthy()
  })

  it('offers to try again when reading the choice failed for another reason', async () => {
    serve({
      [`${BASE}/pending/s1`]: json(500, { error: 'boom' }),
      [BASE]: json(200, PREVIEW),
    })
    await render()
    expect(await screen.findByText('We couldn’t open this link')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(screen.queryByText('This choice has expired')).toBeNull()
  })

  it('keeps an already-connected board from being picked', async () => {
    serve({
      [`${BASE}/pending/s1`]: json(200, {
        platform: 'pinterest',
        signedInAs: null,
        options: [
          { id: 'b1', name: 'Recipes', kind: 'board', alreadyConnected: true },
          { id: 'b2', name: 'Travel', kind: 'board', alreadyConnected: false },
        ],
      }),
      [BASE]: json(200, PREVIEW),
    })
    await render()
    await screen.findByText('Recipes')
    const radios = screen.getAllByRole('radio') as HTMLInputElement[]
    expect(radios[0].disabled).toBe(true)
    expect(radios[1].disabled).toBe(false)
  })

  it('goes to the done page when a pick connected but its answer was lost', async () => {
    serve({
      [`${BASE}/pending/s1`]: json(200, PENDING),
      [BASE]: json(200, PREVIEW),
      // The retry finds the link closed — by the pick that did go through.
      [`${BASE}/pending/s1/select`]: json(410, { error: 'link_unavailable' }),
      [`${BASE}/result`]: json(200, {
        status: 'connected',
        workspaceName: 'Lumen Workspace',
        platform: 'linkedin',
        accounts: [{ name: 'Lumen Labs', avatarUrl: '' }],
      }),
    })
    const { router } = await render()
    fireEvent.click(await screen.findByText('Lumen Labs'))
    fireEvent.click(screen.getByRole('button', { name: 'Connect Lumen Labs' }))
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/connect/tok/done'),
    )
  })

  it('says the choice expired when a refused pick connected nothing', async () => {
    serve({
      [`${BASE}/pending/s1`]: json(200, PENDING),
      [BASE]: json(200, PREVIEW),
      [`${BASE}/pending/s1/select`]: json(404, {
        error: 'connection_not_found',
      }),
      [`${BASE}/result`]: json(410, { error: 'link_unavailable' }),
    })
    await render()
    fireEvent.click(await screen.findByText('Lumen Labs'))
    fireEvent.click(screen.getByRole('button', { name: 'Connect Lumen Labs' }))
    expect(await screen.findByText('This choice has expired')).toBeTruthy()
  })

  it('goes to the done page on a reload after a pick that connected', async () => {
    serve({
      // The session is spent and the link closed — by the pick.
      [`${BASE}/pending/s1`]: json(410, { error: 'link_unavailable' }),
      [BASE]: json(410, { error: 'link_unavailable' }),
      [`${BASE}/result`]: json(200, {
        status: 'connected',
        workspaceName: 'Lumen Workspace',
        platform: 'linkedin',
        accounts: [{ name: 'Lumen Labs', avatarUrl: '' }],
      }),
    })
    const { router } = await render()
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/connect/tok/done'),
    )
  })

  it('asks again, rather than calling it over, when the result can’t be read', async () => {
    let results = 0
    serve({
      [`${BASE}/pending/s1`]: json(404, { error: 'connection_not_found' }),
      [BASE]: json(200, PREVIEW),
      [`${BASE}/result`]: () => {
        results += 1
        return results === 1
          ? json(503, { error: 'degraded' })
          : json(410, { error: 'link_unavailable' })
      },
    })
    await render()
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('This choice has expired')).toBeTruthy()
    expect(results).toBe(2)
  })
})
