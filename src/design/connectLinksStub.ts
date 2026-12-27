/**
 * The design harness for connect links (CON-623) — design branch only, never
 * develop. A fetch stub answering every request the connect-link screens make
 * with the CON-616 boards' example: Lumen Studio, its owner Dana Reyes, and
 * Anna Kovalenko, who manages Bloom Coffee's LinkedIn.
 *
 * Installed by `main.tsx` on `/design/*` and on any page opened with
 * `?design`, so the public pages render at their real routes too.
 */
import { makePlatform } from '@/lib/platformFixtures'
import type { ConnectInvite } from '@/types/connectInvites'

const DAY = 86_400_000
const now = Date.now()
const iso = (offset: number) => new Date(now + offset).toISOString()

const WORKSPACE = {
  id: 'ws1',
  name: 'Lumen Studio',
  slug: 'lumen-studio',
  role: 'owner',
  created_at: iso(-90 * DAY),
  updated_at: iso(-90 * DAY),
  member_count: 3,
  is_default: true,
}

const account = (
  id: string,
  username: string,
  display_name: string,
  over: Record<string, unknown> = {},
) => ({
  id,
  username,
  display_name,
  avatar_url: '',
  is_active: true,
  connected_at: iso(-40 * DAY),
  connection_stage: '',
  ...over,
})

const publisher = (accounts: unknown[]) => ({
  id: 'zernio',
  name: 'Zernio',
  state: 'active',
  connected: accounts.length > 0,
  supported_post_types: [],
  accounts,
})

const PLATFORMS = [
  makePlatform({
    id: 'p-li',
    name: 'LinkedIn',
    zernio_id: 'linkedin',
    connect_mode: 'oauth',
    publishers: [
      publisher([
        account('acc-bloom', 'bloomcoffee', 'Bloom Coffee'),
        account('acc-roastery', 'bloomroastery', 'Bloom Roastery', {
          is_active: false,
          waiting_posts: 3,
        }),
        account('acc-lumen', 'lumenstudio', 'Lumen Studio', {
          connection_stage: 'expiring_soon',
        }),
      ]),
    ],
  }),
  makePlatform({
    id: 'p-x',
    name: 'X',
    zernio_id: 'twitter',
    sort_order: 1,
    publishers: [publisher([])],
  }),
  makePlatform({
    id: 'p-fb',
    name: 'Facebook',
    zernio_id: 'facebook',
    sort_order: 2,
    publishers: [publisher([])],
  }),
  makePlatform({
    id: 'p-ig',
    name: 'Instagram',
    zernio_id: 'instagram',
    sort_order: 3,
    publishers: [publisher([])],
  }),
]

const ZERNIO_ACCOUNTS = {
  accounts: [
    {
      id: 'acc-roastery',
      platform: 'linkedin',
      username: 'bloomroastery',
      displayName: 'Bloom Roastery',
      avatarUrl: '',
      isActive: false,
      connectedAt: iso(-44 * DAY),
      lastSyncedAt: iso(-1 * DAY),
      connectedVia: {
        inviteId: 'inv-old',
        recipientName: 'Anna Kovalenko',
        recipientEmail: 'anna@bloomcoffee.com',
        connectedAt: '2026-11-12T10:00:00Z',
      },
    },
  ],
}

const invite = (over: Partial<ConnectInvite>): ConnectInvite => ({
  id: 'inv',
  platform: 'linkedin',
  kind: 'connect',
  reconnectAccount: null,
  recipientName: 'Anna Kovalenko',
  recipientEmail: 'anna@bloomcoffee.com',
  note: 'Hi Anna, could you connect the Bloom Coffee LinkedIn page? It takes about a minute, and you won’t need an Ogen account.',
  status: 'pending',
  lastErrorCode: '',
  emailStatus: 'sent',
  createdBy: { id: 'u-dana', name: 'Dana Reyes' },
  createdAt: iso(-1 * DAY),
  expiresAt: iso(6 * DAY),
  openedAt: null,
  usedAt: null,
  account: null,
  ...over,
})

const INVITES: ConnectInvite[] = [
  invite({ id: 'inv-anna', status: 'opened', openedAt: iso(-2 * 3_600_000) }),
  invite({
    id: 'inv-ig',
    platform: 'instagram',
    status: 'connected',
    usedAt: iso(-2 * 3_600_000),
    account: {
      id: 'acc-ig',
      name: '@bloomcoffee',
      username: 'bloomcoffee',
      avatarUrl: '',
    },
  }),
  invite({
    id: 'inv-roastery',
    kind: 'reconnect',
    recipientEmail: '',
    emailStatus: '',
    reconnectAccount: {
      id: 'acc-roastery',
      name: 'Bloom Roastery',
      avatarUrl: '',
    },
    expiresAt: iso(13 * DAY),
  }),
  invite({
    id: 'inv-jon',
    platform: 'facebook',
    recipientName: 'Jon Park',
    recipientEmail: 'jon@bloomcoffee.com',
    status: 'failed',
    lastErrorCode: 'permission',
    expiresAt: iso(4 * DAY),
  }),
  invite({
    id: 'inv-marco',
    platform: 'twitter',
    recipientName: 'Marco Ruiz',
    recipientEmail: 'marco@bloomcoffee.com',
    status: 'expired',
    createdAt: iso(-10 * DAY),
    expiresAt: iso(-3 * DAY),
  }),
]

const OLDER = [
  ...INVITES,
  invite({
    id: 'inv-old1',
    status: 'revoked',
    recipientName: 'Sam Lee',
    createdAt: iso(-60 * DAY),
  }),
]

const DETAIL = {
  invite: invite({
    id: 'inv-done',
    status: 'connected',
    usedAt: iso(-1 * 3_600_000),
    account: {
      id: 'acc-bloom',
      name: 'Bloom Coffee',
      username: 'bloomcoffee',
      avatarUrl: '',
    },
  }),
  events: [
    { id: 'e1', type: 'created', createdAt: iso(-26 * 3_600_000) },
    { id: 'e2', type: 'emailed', createdAt: iso(-26 * 3_600_000) },
    { id: 'e3', type: 'opened', createdAt: iso(-3 * 3_600_000) },
    {
      id: 'e4',
      type: 'failed',
      code: 'permission',
      createdAt: iso(-3 * 3_600_000 + 60_000),
    },
    { id: 'e5', type: 'sign_in_started', createdAt: iso(-2 * 3_600_000) },
    { id: 'e6', type: 'connected', createdAt: iso(-1 * 3_600_000) },
  ],
}

const PREVIEW = {
  workspaceName: 'Lumen Studio',
  senderName: 'Dana Reyes',
  platform: 'linkedin',
  kind: 'connect',
  recipientFirstName: 'Anna',
  note: 'Hi Anna, could you connect the Bloom Coffee LinkedIn page? It takes about a minute, and you won’t need an Ogen account.',
  expiresAt: '2026-12-31T16:20:00Z',
}

const PENDING = {
  platform: 'linkedin',
  signedInAs: { name: 'Anna Kovalenko' },
  options: [
    {
      id: 't-coffee',
      name: 'Bloom Coffee',
      kind: 'organization',
      username: 'bloomcoffee',
      alreadyConnected: false,
    },
    {
      id: 't-roastery',
      name: 'Bloom Roastery',
      kind: 'organization',
      username: 'bloomroastery',
      alreadyConnected: true,
    },
    {
      id: 't-anna',
      name: 'Anna Kovalenko',
      kind: 'personal',
      alreadyConnected: false,
    },
  ],
}

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** The public link's answers, by token: one per board state. */
function publicLink(token: string, rest: string, method: string): Response {
  if (token === 'dead') return json(410, { error: 'link_unavailable' })
  if (rest === '/opened') return json(204)
  if (rest === '/result') {
    return token === 'already'
      ? json(200, {
          status: 'already_connected',
          workspaceName: 'Lumen Studio',
          platform: 'linkedin',
          accounts: [
            { name: 'Bloom Coffee', username: 'bloomcoffee', avatarUrl: '' },
          ],
        })
      : json(200, {
          status: 'connected',
          workspaceName: 'Lumen Studio',
          platform: 'linkedin',
          accounts: [
            { name: 'Bloom Coffee', username: 'bloomcoffee', avatarUrl: '' },
          ],
        })
  }
  if (rest.startsWith('/pending/')) return json(200, PENDING)
  if (rest === '/start' && method === 'POST') {
    return token === 'full'
      ? json(402, { error: 'limit_reached' })
      : json(200, { connectUrl: 'about:blank' })
  }
  if (token === 'recon') {
    return json(200, {
      ...PREVIEW,
      kind: 'reconnect',
      note: 'Hi Anna, LinkedIn asks us to renew the Bloom Roastery connection. Three posts are waiting on it.',
      reconnectAccount: {
        name: 'Bloom Roastery',
        avatarUrl: '',
        waitingPosts: 3,
      },
    })
  }
  return json(200, PREVIEW)
}

function answer(url: string, method: string): Response {
  const path = url.replace(/^https?:\/\/[^/]+/, '')
  const [p, query = ''] = path.split('?')
  const linkMatch = p.match(/^\/api\/public\/connect-invites\/([^/]+)(.*)$/)
  if (linkMatch) return publicLink(linkMatch[1], linkMatch[2], method)
  switch (p) {
    case '/api/current_user':
      // Signed out for the public pages; the harness route is exempt.
      return json(401, { error: 'unauthorized' })
    case '/api/tenants/current':
      return json(200, { ...WORKSPACE, setup: null })
    case '/api/workspaces':
      return json(200, [WORKSPACE])
    case '/api/platforms':
      return json(200, PLATFORMS)
    case '/api/integrations/zernio/health':
      return json(200, { enabled: true, state: 'ok', accountCount: 3 })
    case '/api/integrations/zernio/accounts':
      return json(200, ZERNIO_ACCOUNTS)
    case '/api/integrations/zernio/connect-invites':
      if (method === 'POST') {
        return window.location.search.includes('conflict')
          ? json(409, { error: 'pending_invite_exists', inviteId: 'inv-anna' })
          : json(201, {
              invite: INVITES[0],
              url: 'https://app.getogen.com/connect/k7Hq2mXw9pLs',
            })
      }
      return json(200, {
        items: query.includes('include=all') ? OLDER : INVITES,
      })
  }
  if (p.startsWith('/api/integrations/zernio/connect-invites/'))
    return json(200, DETAIL)
  return json(404, { error: 'not stubbed' })
}

export function installConnectLinksStub(): void {
  const real = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url
    if (!url.includes('/api/')) return real(input, init)
    return answer(url, (init?.method ?? 'GET').toUpperCase())
  }
}
