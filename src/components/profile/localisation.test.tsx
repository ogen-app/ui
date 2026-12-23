import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { i18next, loadLocaleResources } from '@/i18n'
import { ApiError } from '@/services/api/errors'
import {
  getEmailPreferences,
  setMarketingEmails,
} from '@/services/api/emailPreferences'
import {
  getWorkspace,
  listMembers,
  listWorkspaces,
  removeMember,
} from '@/services/api/workspaces'
import { renderWithProviders } from '@/test/renderWithProviders'
import type { Tenant } from '@/types/tenant'
import type { User } from '@/types/user'
import { EmailPreferencesSection } from './EmailPreferencesSection'
import { LeaveWorkspaceDialog } from './LeaveWorkspaceDialog'

/**
 * Profile's email card and the leave dialog's refusals in Spanish: in English
 * a literal, the server's prose and a catalogue entry can't be told apart.
 */

vi.mock('@/services/api/emailPreferences', () => ({
  getEmailPreferences: vi.fn(),
  setMarketingEmails: vi.fn(),
}))
vi.mock('@/services/api/workspaces', () => ({
  getWorkspace: vi.fn(),
  listMembers: vi.fn(),
  listWorkspaces: vi.fn(),
  removeMember: vi.fn(),
}))

beforeAll(async () => {
  await loadLocaleResources('es')
  await i18next.changeLanguage('es')
})

afterAll(async () => {
  await i18next.changeLanguage('en')
})

beforeEach(() => vi.clearAllMocks())

describe('the email card in Spanish', () => {
  it('reads from the catalogue, the blocked warning included', async () => {
    vi.mocked(getEmailPreferences).mockResolvedValue({
      marketing: true,
      deliveryBlocked: true,
    } as Awaited<ReturnType<typeof getEmailPreferences>>)
    await renderWithProviders(<EmailPreferencesSection userId="u1" />)

    expect(
      await screen.findByRole('switch', { name: 'Correos de marketing' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/se marcaron como spam/)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(
      /Marketing emails|Onboarding tips|bounced/,
    )
    expect(setMarketingEmails).not.toHaveBeenCalled()
  })

  it('words a failed read itself', async () => {
    vi.mocked(getEmailPreferences).mockRejectedValue(
      new ApiError(403, 'forbidden'),
    )
    await renderWithProviders(<EmailPreferencesSection userId="u1" />)

    expect(
      await screen.findByText(
        'No hemos podido cargar tus preferencias de correo.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText('forbidden')).not.toBeInTheDocument()
  })
})

describe('a refused leave in Spanish', () => {
  const EMAIL = 'ada@acme.com'
  const leave = async (error: Error) => {
    vi.mocked(getWorkspace).mockResolvedValue({
      id: 'ws',
      name: 'Acme',
      slug: 'acme',
    } as Tenant)
    vi.mocked(listWorkspaces).mockResolvedValue([
      { id: 'ws', name: 'Acme', role: 'owner' },
    ] as Awaited<ReturnType<typeof listWorkspaces>>)
    vi.mocked(listMembers).mockResolvedValue([
      { id: 'm1', is_self: true },
    ] as Awaited<ReturnType<typeof listMembers>>)
    vi.mocked(removeMember).mockRejectedValue(error)
    const user = userEvent.setup()
    await renderWithProviders(
      <LeaveWorkspaceDialog
        user={{ id: 'u1', email: EMAIL } as User}
        isOpen
        onClose={() => {}}
      />,
    )
    await screen.findByText('¿Salir de Acme?')
    await user.type(screen.getByRole('textbox'), EMAIL)
    await user.click(
      screen.getByRole('button', { name: 'Salir de este espacio' }),
    )
  }

  it('tells the only owner what to do first', async () => {
    await leave(new ApiError(409, 'a workspace must have at least one owner'))
    expect(
      await screen.findByText(/Eres la única persona propietaria/),
    ).toBeInTheDocument()
    expect(screen.queryByText(/at least one owner/)).not.toBeInTheDocument()
  })

  it('says it didn’t happen for anything else', async () => {
    await leave(new ApiError(500, 'boom'))
    expect(
      await screen.findByText(/No hemos podido sacarte del espacio/),
    ).toBeInTheDocument()
    expect(screen.queryByText('boom')).not.toBeInTheDocument()
  })
})
