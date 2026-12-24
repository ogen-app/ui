import { act, render, screen, waitFor } from '@testing-library/react'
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
import { useCallback, useState, type ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { leavePage } from '@/lib/leavePage'
import { mayLeavePage } from '@/lib/leaveQuestion'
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
  Extra: () => ReactNode = () => null,
) {
  const root = createRootRoute({ component: Outlet })
  const settings = createRoute({
    getParentRoute: () => root,
    path: '/settings',
    component: () => (
      <SettingsSaveProvider>
        <Field dirty={dirty} />
        <Extra />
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

/** A field whose save takes a while, and can be typed in meanwhile. */
function SlowField({ save }: { save: () => Promise<void> }) {
  const [value, setValue] = useState('')
  const [saved, setSaved] = useState('')
  // Memoized, as the forms' are: a new one each render registers each render.
  const persist = useCallback(
    () => save().then(() => setSaved(value)),
    [save, value],
  )
  useRegisterSettingsSave('slow', value !== saved, persist)
  return (
    <input
      aria-label="Name"
      value={value}
      onChange={(e) => setValue(e.target.value)}
    />
  )
}

async function saveSlowly() {
  let land = () => {}
  const slowly = () => new Promise<void>((resolve) => (land = resolve))
  const { go } = await openSettings(false, undefined, () => (
    <SlowField save={slowly} />
  ))
  await userEvent.type(screen.getByLabelText('Name'), 'One')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  return { go, land: () => act(async () => land()) }
}

it('waits for a save on its way, then goes', async () => {
  const { go, land } = await saveSlowly()
  await go('/elsewhere')
  expect(screen.queryByText('Leave without saving?')).toBeNull()
  expect(screen.getByLabelText('Name')).toBeInTheDocument()
  await land()
  expect(await screen.findByText('Elsewhere')).toBeInTheDocument()
})

it('asks about what was typed after Save was pressed', async () => {
  const { go, land } = await saveSlowly()
  await userEvent.type(screen.getByLabelText('Name'), ' more')
  await go('/elsewhere')
  await land()
  expect(await screen.findByText('Leave without saving?')).toBeInTheDocument()
})

it('asks about an edit Save would not take', async () => {
  const { go } = await openSettings(false, undefined, () => {
    useRegisterSettingsSave('emptied', false, save, true)
    return null
  })
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  await go('/elsewhere')
  expect(await screen.findByText('Leave without saving?')).toBeInTheDocument()
})

it('answers a move that has to know before it starts', async () => {
  await openSettings(true)
  const answers: boolean[] = []
  const ask = () =>
    act(async () => void mayLeavePage().then((a) => answers.push(a)))
  await ask()
  await userEvent.click(
    await screen.findByRole('button', { name: 'Keep editing' }),
  )
  await waitFor(() => expect(answers).toEqual([false]))
  await ask()
  await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))
  await waitFor(() => expect(answers).toEqual([false, true]))
})
