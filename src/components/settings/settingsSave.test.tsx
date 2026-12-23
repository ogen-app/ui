import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  createBrowserHistory,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { expect, it, vi } from 'vitest'
import { leavePage } from '@/lib/leavePage'
import {
  SettingsSaveBar,
  SettingsSaveProvider,
  useRegisterSettingsSave,
} from './settingsSave'

const save = vi.fn(() => Promise.resolve())

function Field({ dirty }: { dirty: boolean }) {
  useRegisterSettingsSave('field', dirty, save)
  return <p>The settings</p>
}

async function openSettings(
  dirty: boolean,
  history = createMemoryHistory({ initialEntries: ['/settings'] }),
) {
  const root = createRootRoute({ component: Outlet })
  const settings = createRoute({
    getParentRoute: () => root,
    path: '/settings',
    component: () => (
      <SettingsSaveProvider>
        <Field dirty={dirty} />
        <SettingsSaveBar />
      </SettingsSaveProvider>
    ),
  })
  const elsewhere = createRoute({
    getParentRoute: () => root,
    path: '/elsewhere',
    component: () => <p>Elsewhere</p>,
  })
  const router = createRouter({
    routeTree: root.addChildren([settings, elsewhere]),
    history,
  })
  render(<RouterProvider router={router as never} />)
  await screen.findByText('The settings')
  const go = (to: string) =>
    act(async () => {
      void router.navigate({ to } as never)
    })
  return { go }
}

it('asks before leaving with unsaved edits, and stays', async () => {
  const { go } = await openSettings(true)
  await go('/elsewhere')
  expect(await screen.findByText('Leave without saving?')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(screen.queryByText('Leave without saving?')).toBeNull()
  expect(screen.getByText('The settings')).toBeInTheDocument()
})

it('leaves once they are discarded', async () => {
  const { go } = await openSettings(true)
  await go('/elsewhere')
  await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))
  expect(await screen.findByText('Elsewhere')).toBeInTheDocument()
})

it('says nothing when only the hash moves', async () => {
  const dirty = await openSettings(true)
  await dirty.go('/settings#help')
  expect(screen.queryByText('Leave without saving?')).toBeNull()
})

it('lets a clean page go', async () => {
  const { go } = await openSettings(false)
  await go('/elsewhere')
  expect(await screen.findByText('Elsewhere')).toBeInTheDocument()
})

it('asks before a page load too, unless the page can’t go on', async () => {
  const assign = vi.fn()
  window.history.replaceState(null, '', '/settings')
  // Only a browser history hears the page unload.
  await openSettings(true, createBrowserHistory())
  vi.stubGlobal('location', { ...window.location, assign })
  const unload = () => {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
  }
  expect(unload()).toBe(true)
  leavePage('/')
  expect(assign).toHaveBeenCalledWith('/')
  expect(unload()).toBe(false)
  vi.unstubAllGlobals()
})
