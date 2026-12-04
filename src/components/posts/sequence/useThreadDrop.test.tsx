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

function harness(storedType: string, saved: Promise<boolean>) {
  const changeDoc = vi.fn()
  const saveNow = vi.fn(() => saved)
  const upload = vi.fn(async (_files: File[], _index?: number) => ({
    uploaded: 1,
    errors: [] as string[],
    ids: [] as string[],
  }))
  const hook = renderHook(() =>
    useThreadDrop({
      storedType,
      changeDoc,
      saveNow,
      policy: { max: null } as unknown as MediaPolicy,
      upload,
    }),
  )
  return { drop: hook.result.current, changeDoc, saveNow, upload }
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

  it('uploads nothing when the save failed', async () => {
    const { drop, upload } = harness('', Promise.resolve(false))
    await act(() => drop([file()], 1))
    expect(upload).not.toHaveBeenCalled()
  })

  it('sends no index, and pins nothing, for a drop on post 1', async () => {
    const { drop, changeDoc, upload } = harness('', Promise.resolve(true))
    await act(() => drop([file()], 0))
    expect(changeDoc).not.toHaveBeenCalled()
    expect(upload).toHaveBeenCalledWith([expect.any(File)], undefined)
  })

  it('uploads straight away on a thread the server already holds', async () => {
    const { drop, saveNow, upload } = harness('thread', Promise.resolve(true))
    await act(() => drop([file()], 2))
    expect(saveNow).not.toHaveBeenCalled()
    expect(upload).toHaveBeenCalledWith([expect.any(File)], 2)
  })
})
