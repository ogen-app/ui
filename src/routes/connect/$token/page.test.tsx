import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '@/test/renderWithProviders'
import ConnectLinkLandingPage from './page'

/**
 * A connect link's page (CON-616), with no login. The fetch is stubbed per
 * route, so each state is reached the way the server reaches it.
 */

const { unauthorized } = vi.hoisted(() => ({ unauthorized: vi.fn() }))
vi.mock('@/lib/sessionExpiry', () => ({ handleUnauthorized: unauthorized }))

const PATH = '/connect/$token/'
const BASE = '/api/public/connect-invites/tok'

const PREVIEW = {
  workspaceName: 'Lumen Studio',
  senderName: 'Dana Reyes',
  platform: 'linkedin',
  kind: 'connect',
  recipientFirstName: 'Anna',
  note: 'Hi Anna, could you connect our page?',
  expiresAt: '2026-12-31T12:00:00Z',
}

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

const calls = (fetchMock: ReturnType<typeof serve>, url: string) =>
  fetchMock.mock.calls.filter(([u]) => u === url).length

const render = (search = '') =>
  renderWithProviders(<ConnectLinkLandingPage />, {
    path: PATH,
    entry: `/connect/tok/${search}`,
  })

let assign: ReturnType<typeof vi.fn>

beforeEach(() => {
  assign = vi.fn()
  vi.stubGlobal('location', { ...window.location, assign })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('the link’s page', () => {
  it('says who sent it and where it leads', async () => {
    serve({ [BASE]: json(200, PREVIEW), [`${BASE}/opened`]: json(204) })
    await render()
    expect(
      await screen.findByText('Connect LinkedIn to Lumen Studio'),
    ).toBeTruthy()
    expect(screen.getByText('Connect request')).toBeTruthy()
    expect(
      screen.getByText('Hi Anna, could you connect our page?'),
    ).toBeTruthy()
    expect(screen.getByText('Dana Reyes · Lumen Studio')).toBeTruthy()
    expect(screen.getByText('Lumen Studio will be able to')).toBeTruthy()
    expect(
      screen.getByText('Never see your password or read your messages'),
    ).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Continue with LinkedIn' }),
    ).toBeTruthy()
    expect(
      screen.getByText(
        'Not expecting this? Close the page and nothing happens.',
      ),
    ).toBeTruthy()
  })

  it('counts as opened once it has rendered, once', async () => {
    const fetchMock = serve({
      [BASE]: json(200, PREVIEW),
      [`${BASE}/opened`]: json(204),
    })
    await render()
    await screen.findByText('Connect LinkedIn to Lumen Studio')
    await waitFor(() => expect(calls(fetchMock, `${BASE}/opened`)).toBe(1))
  })

  it('never counts the sender’s own preview', async () => {
    const fetchMock = serve({
      [BASE]: json(200, PREVIEW),
      [`${BASE}/opened`]: json(204),
    })
    await render('?preview=1')
    await screen.findByText('Connect LinkedIn to Lumen Studio')
    expect(
      screen.getByText(
        'This is how your link looks to them. Opening it here doesn’t count as their visit.',
      ),
    ).toBeTruthy()
    expect(calls(fetchMock, `${BASE}/opened`)).toBe(0)
  })

  it('starts the sign-in and hands the window over', async () => {
    serve({
      [BASE]: json(200, PREVIEW),
      [`${BASE}/opened`]: json(204),
      [`${BASE}/start`]: json(200, { connectUrl: 'https://zernio.test/auth' }),
    })
    await render()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Continue with LinkedIn' }),
    )
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://zernio.test/auth'),
    )
  })

  it('shows the renewal, the account and its waiting posts for a reconnect', async () => {
    serve({
      [BASE]: json(200, {
        ...PREVIEW,
        kind: 'reconnect',
        reconnectAccount: {
          name: 'Lumen Page',
          avatarUrl: '',
          waitingPosts: 3,
        },
      }),
      [`${BASE}/opened`]: json(204),
    })
    await render()
    expect(await screen.findByText('Reconnect Lumen Page')).toBeTruthy()
    expect(screen.getByText('3 scheduled posts are waiting')).toBeTruthy()
    expect(
      screen.getByText(
        'Sign in with the LinkedIn account that manages Lumen Page. Your posts and settings in Lumen Studio stay as they are.',
      ),
    ).toBeTruthy()
    // A renewal grants nothing new, so it lists nothing.
    expect(screen.queryByText('Lumen Studio will be able to')).toBeNull()
  })

  it('says a dead link no longer works, naming no one', async () => {
    serve({ [BASE]: json(410, { error: 'link_unavailable' }) })
    await render()
    expect(await screen.findByText('This link no longer works')).toBeTruthy()
    expect(screen.queryByText(/Dana|Lumen/)).toBeNull()
  })

  it('says the same when the link died between reading and starting', async () => {
    serve({
      [BASE]: json(200, PREVIEW),
      [`${BASE}/opened`]: json(204),
      [`${BASE}/start`]: json(410, { error: 'link_unavailable' }),
    })
    await render()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Continue with LinkedIn' }),
    )
    expect(await screen.findByText('This link no longer works')).toBeTruthy()
  })

  it('never sends a visitor to log in on a 401', async () => {
    serve({ [BASE]: json(401, { error: 'unauthorized' }) })
    await render()
    expect(await screen.findByText('We couldn’t open this link')).toBeTruthy()
    expect(unauthorized).not.toHaveBeenCalled()
  })

  it('words a full workspace in place of starting', async () => {
    serve({
      [BASE]: json(200, PREVIEW),
      [`${BASE}/opened`]: json(204),
      [`${BASE}/start`]: json(402, { error: 'limit_reached' }),
    })
    await render()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Continue with LinkedIn' }),
    )
    expect(
      await screen.findByText(
        'Lumen Studio can’t add another account right now. Let Dana Reyes know.',
      ),
    ).toBeTruthy()
  })
})

describe('back from a failed sign-in', () => {
  const cases: [string, string, boolean][] = [
    ['permission', 'LinkedIn didn’t share a page', true],
    ['no_targets', 'LinkedIn didn’t share a page', true],
    ['upstream', 'We couldn’t reach LinkedIn', true],
    ['cancelled', 'We couldn’t reach LinkedIn', true],
    ['wrong_account', 'That’s a different LinkedIn account', true],
    ['limit_reached', 'This can’t be connected right now', false],
    ['something_new', 'We couldn’t reach LinkedIn', true],
  ]

  it.each(cases)(
    'words %s, with a retry only where it helps',
    async (code, title, retry) => {
      serve({ [BASE]: json(200, PREVIEW), [`${BASE}/opened`]: json(204) })
      await render(`?error=${code}`)
      expect(await screen.findByText(title)).toBeTruthy()
      expect(!!screen.queryByRole('button', { name: 'Try again' })).toBe(retry)
    },
  )

  it('says the sender was told of a failure the visitor can fix', async () => {
    serve({ [BASE]: json(200, PREVIEW), [`${BASE}/opened`]: json(204) })
    await render('?error=permission')
    expect(await screen.findByText(/Dana Reyes has been told\.$/)).toBeTruthy()
  })

  it('says what a wrong account left alone', async () => {
    serve({
      [BASE]: json(200, {
        ...PREVIEW,
        kind: 'reconnect',
        reconnectAccount: {
          name: 'Lumen Page',
          avatarUrl: '',
          waitingPosts: 0,
        },
      }),
      [`${BASE}/opened`]: json(204),
    })
    await render('?error=wrong_account')
    expect(await screen.findByText('Lumen Page wasn’t changed.')).toBeTruthy()
  })

  it('gives the full workspace’s line its sender', async () => {
    serve({ [BASE]: json(200, PREVIEW), [`${BASE}/opened`]: json(204) })
    await render('?error=limit_reached')
    expect(
      await screen.findByText(
        'Lumen Studio can’t add another account right now. Let Dana Reyes know.',
      ),
    ).toBeTruthy()
  })

  it('tries again by starting a new sign-in', async () => {
    serve({
      [BASE]: json(200, PREVIEW),
      [`${BASE}/opened`]: json(204),
      [`${BASE}/start`]: json(200, { connectUrl: 'https://zernio.test/again' }),
    })
    await render('?error=permission')
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://zernio.test/again'),
    )
  })
})
