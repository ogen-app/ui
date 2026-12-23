import { beforeEach, expect, it, vi } from 'vitest'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/renderWithProviders'
import {
  SettingsSaveBar,
  SettingsSaveProvider,
} from '@/components/settings/settingsSave'
import { useAuthStore } from '@/stores/authStore'
import { updateUser } from '@/services/api/users'
import type { User } from '@/types/user'
import { ProfileIdentitySection } from './ProfileIdentitySection'

vi.mock('@/services/api/users', () => ({ updateUser: vi.fn() }))

const USER = {
  id: 'u1',
  email: 'ada@acme.com',
  firstName: 'Adda',
  lastName: 'Byron',
} as User

function Screen() {
  const user = useAuthStore((s) => s.user)
  return (
    <SettingsSaveProvider>
      {user && <ProfileIdentitySection user={user} />}
      <SettingsSaveBar />
    </SettingsSaveProvider>
  )
}

const field = (name: string) => screen.getByLabelText(name)

beforeEach(() => {
  vi.mocked(updateUser).mockReset()
  useAuthStore.setState({ user: USER })
})

it('keeps what is typed while a save is on its way, still to be saved', async () => {
  let land: (user: User) => void = () => {}
  vi.mocked(updateUser).mockReturnValue(
    new Promise((resolve) => (land = resolve)),
  )
  const user = userEvent.setup()
  await renderWithProviders(<Screen />)

  await user.clear(field('Last name'))
  await user.type(field('Last name'), 'Lovelace')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await user.clear(field('First name'))
  await user.type(field('First name'), 'Ada')

  await act(async () => land({ ...USER, lastName: 'Lovelace' }))

  expect(field('Last name')).toHaveValue('Lovelace')
  expect(field('First name')).toHaveValue('Ada')
  expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
})

it('has nothing left to save once the save lands', async () => {
  vi.mocked(updateUser).mockResolvedValue({ ...USER, lastName: 'Lovelace' })
  const user = userEvent.setup()
  await renderWithProviders(<Screen />)

  await user.clear(field('Last name'))
  await user.type(field('Last name'), 'Lovelace')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull(),
  )
  expect(field('Last name')).toHaveValue('Lovelace')
})
