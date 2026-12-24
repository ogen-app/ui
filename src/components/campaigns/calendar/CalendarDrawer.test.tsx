import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useSettingsStore } from '@/stores/settingsStore'
import { CalendarDrawer } from './CalendarDrawer'

vi.mock('./CalendarSettingsPanel', () => ({
  CalendarSettingsPanel: () => <button>First day</button>,
}))
vi.mock('./NotScheduledPanel', () => ({
  NotScheduledPanel: () => null,
  WorkspaceNotScheduledPanel: () => null,
}))

afterEach(() => useSettingsStore.setState({ calendarDrawer: null }))

it('takes the closed panel out of the tab order while it stays drawn', () => {
  useSettingsStore.setState({ calendarDrawer: 'calendarSettings' })
  render(<CalendarDrawer />)
  const drawer = screen.getByRole('complementary')
  expect(drawer).not.toHaveAttribute('inert')

  act(() => useSettingsStore.setState({ calendarDrawer: null }))
  expect(screen.getByText('First day')).toBeInTheDocument()
  expect(drawer).toHaveAttribute('inert')
})
