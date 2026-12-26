import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { i18next, loadLocaleResources } from '@/i18n'
import { renderWithProviders } from '@/test/renderWithProviders'
import ConnectLinkLandingPage from './page'

/**
 * The link's page in Ukrainian (CON-616): the copy comes from the catalogue,
 * so the English it was written in is nowhere on it.
 */

const BASE = '/api/public/connect-invites/tok'

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

beforeAll(async () => {
  await loadLocaleResources('uk')
  await i18next.changeLanguage('uk')
})

afterAll(async () => {
  vi.unstubAllGlobals()
  await i18next.changeLanguage('en')
})

describe('the link’s page in Ukrainian', () => {
  it('says it all from the catalogue', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url === BASE
          ? json(200, {
              workspaceName: 'Lumen Studio',
              senderName: 'Dana Reyes',
              platform: 'linkedin',
              kind: 'connect',
              recipientFirstName: 'Anna',
              note: '',
              expiresAt: '2026-12-31T12:00:00Z',
            })
          : json(204),
      ),
    )
    await renderWithProviders(<ConnectLinkLandingPage />, {
      path: '/connect/$token/',
      entry: '/connect/tok/',
    })
    expect(
      await screen.findByText('Підключіть LinkedIn до Lumen Studio'),
    ).toBeTruthy()
    expect(screen.getByText('Запит на підключення')).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Продовжити з LinkedIn' }),
    ).toBeTruthy()
    expect(
      screen.queryByText(/Connect request|Continue with|Not expecting/),
    ).toBeNull()
  })
})
