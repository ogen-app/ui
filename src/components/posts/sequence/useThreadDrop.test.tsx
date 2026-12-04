import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { MediaPolicy } from '@/lib/postMedia'
import { useThreadDrop } from './useThreadDrop'

/**
 * A file dropped on a post of a thread (CON-557): on an automatic thread the
 * indexed upload waits for the type's save — every one of them — and never
 * goes on without it.
 */

vi.mock('@/lib/postMedia', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/postMedia')>()),
  checkFile: () => ({ ok: true }),
}))

const file = () => new File(['x'], 'a.png', { type: 'image/png' })

function deferred() {
  let resolve!: (ok: boolean) => void
  const promise = new Promise<boolean>((r) => (resolve = r))
  return { promise, resolve }
}

function harness(storedType: string, ...saves: Promise<boolean>[]) {
  const changeDoc = vi.fn()
  const saveNow = vi.fn(() => saves.shift() ?? Promise.resolve(true))
  const upload = vi.fn(async (_files: File[], _index?: number) => ({
    uploaded: 1,
    errors: [] as string[],
    ids: [] as string[],
  }))
  const hook = renderHook(
    ({ type }: { type: string }) =>
      useThreadDrop({
        storedType: type,
        changeDoc,
        saveNow,
        policy: { max: null } as unknown as MediaPolicy,
        upload,
      }),
    { initialProps: { type: storedType } },
  )
  return {
    drop: (files: File[], index: number) => hook.result.current(files, index),
    retype: (type: string) => hook.rerender({ type }),
    changeDoc,
    saveNow,
    upload,
  }
}

describe('useThreadDrop', () => {
  it('holds every indexed upload until the thread type is saved', async () => {
    const save = deferred()
    const { drop, changeDoc, saveNow, upload } = harness('', save.promise)
    let first!: Promise<void>
    let second!: Promise<void>
    act(() => {
      first = drop([file()], 1)
      second = drop([file()], 2)
    })
    // One pin and one save, however many drops.
    expect(changeDoc).toHaveBeenCalledOnce()
    expect(saveNow).toHaveBeenCalledOnce()
    await Promise.resolve()
    expect(upload).not.toHaveBeenCalled()

    await act(async () => {
      save.resolve(true)
      await Promise.all([first, second])
    })
    expect(upload.mock.calls.map((c) => c[1])).toEqual([1, 2])
  })

  it('uploads nothing when the save failed, and tries it again next time', async () => {
    const { drop, saveNow, upload } = harness(
      '',
      Promise.resolve(false),
      Promise.resolve(true),
    )
    await act(() => drop([file()], 1))
    expect(upload).not.toHaveBeenCalled()
    // The cache may still show the `thread` the server never took: the next
    // indexed drop saves it again rather than trusting it.
    await act(() => drop([file()], 1))
    expect(saveNow).toHaveBeenCalledTimes(2)
    expect(upload).toHaveBeenCalledWith([expect.any(File)], 1)
  })

  it('pins afresh after Auto is chosen again, even mid-save', async () => {
    const save = deferred()
    const { drop, retype, saveNow, upload } = harness('', save.promise)
    let first!: Promise<void>
    act(() => {
      first = drop([file()], 1)
    })
    retype('thread')
    // The author picks Auto again before the save lands.
    retype('')
    await act(async () => {
      save.resolve(true)
      await first
    })
    // The waiting drop keeps its file, without an index the server would
    // refuse on a post that is not a thread.
    expect(upload).toHaveBeenLastCalledWith([expect.any(File)], undefined)

    await act(() => drop([file()], 2))
    expect(saveNow).toHaveBeenCalledTimes(2)
    expect(upload).toHaveBeenLastCalledWith([expect.any(File)], 2)
  })

  it('sends no index, and pins nothing, for a drop on post 1', async () => {
    const { drop, changeDoc, upload } = harness('', Promise.resolve(true))
    await act(() => drop([file()], 0))
    expect(changeDoc).not.toHaveBeenCalled()
    expect(upload).toHaveBeenCalledWith([expect.any(File)], undefined)
  })

  it('uploads at once on a thread with nothing left to save', async () => {
    const { drop, changeDoc, upload } = harness('thread', Promise.resolve(true))
    await act(() => drop([file()], 2))
    expect(changeDoc).not.toHaveBeenCalled()
    expect(upload).toHaveBeenCalledWith([expect.any(File)], 2)
  })

  it('waits for a Thread picked by hand to be saved', async () => {
    // The picker writes the cache at once and the server a save later; a drop
    // in that window waits for the save rather than sending an index first.
    const save = deferred()
    const { drop, changeDoc, upload } = harness('thread', save.promise)
    let dropped!: Promise<void>
    act(() => {
      dropped = drop([file()], 1)
    })
    await Promise.resolve()
    expect(upload).not.toHaveBeenCalled()
    await act(async () => {
      save.resolve(true)
      await dropped
    })
    expect(changeDoc).not.toHaveBeenCalled()
    expect(upload).toHaveBeenCalledWith([expect.any(File)], 1)
  })

  it('sends nothing when that save failed', async () => {
    const { drop, upload } = harness('thread', Promise.resolve(false))
    await act(() => drop([file()], 1))
    expect(upload).not.toHaveBeenCalled()
  })
})
