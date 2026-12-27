import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/renderWithProviders'
import ConnectLinkDonePage from './page'

/** Where a connect link ends (CON-616). */

const PATH = '/connect/$token/done/'
const RESULT = '/api/public/connect-invites/tok/result'

function json(status: number, body?: unknown): Response {
  return new Response(JSON.stringify(body ?? {}), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function serve(answer: Response) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url === RESULT ? answer.clone() : json(404, { error: 'not found' }),
    ),
  )
}

const render = (search = '') =>
  renderWithProviders(<ConnectLinkDonePage />, {
    path: PATH,
    entry: `/connect/tok/done/${search}`,
  })

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the done page', () => {
  it('names the account it connected', async () => {
    serve(
      json(200, {
        status: 'connected',
        workspaceName: 'Lumen Studio',
        platform: 'linkedin',
        accounts: [{ name: 'Lumen Page', username: 'lumen', avatarUrl: '' }],
      }),
    )
    await render()
    expect(await screen.findByText('Lumen Page is connected')).toBeTruthy()
    expect(
      screen.getByText(
        'Lumen Studio can now publish to this LinkedIn page. You can close this tab.',
      ),
    ).toBeTruthy()
    expect(screen.getByText('@lumen')).toBeTruthy()
    expect(
      screen.getByText(
        'To take Ogen’s access away later, remove it in your LinkedIn settings or ask Lumen Studio to disconnect it.',
      ),
    ).toBeTruthy()
  })

  it('says nothing changed when every page was already there', async () => {
    serve(
      json(200, {
        status: 'already_connected',
        workspaceName: 'Lumen Studio',
        platform: 'linkedin',
        accounts: [{ name: 'Lumen Page', avatarUrl: '' }],
      }),
    )
    await render('?already=1')
    expect(
      await screen.findByText('Lumen Page is already connected'),
    ).toBeTruthy()
    expect(
      screen.getByText('Lumen Page is already connected to Lumen Studio.'),
    ).toBeTruthy()
    expect(
      screen.getByText('There’s nothing more to do. You can close this tab.'),
    ).toBeTruthy()
  })

  it('trusts the result over the address', async () => {
    serve(
      json(200, {
        status: 'connected',
        workspaceName: 'Lumen Studio',
        platform: 'linkedin',
        accounts: [{ name: 'Lumen Page', avatarUrl: '' }],
      }),
    )
    await render('?already=1')
    expect(await screen.findByText('Lumen Page is connected')).toBeTruthy()
    expect(screen.queryByText(/already connected/)).toBeNull()
  })

  it('is the dead-link page once the answer has gone', async () => {
    serve(json(410, { error: 'link_unavailable' }))
    await render()
    expect(await screen.findByText('This link no longer works')).toBeTruthy()
  })
})
