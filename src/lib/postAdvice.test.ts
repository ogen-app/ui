import { describe, expect, it } from 'vitest'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { postAdviceKey, refreshPostAdvice } from './postAdvice'

describe('refreshPostAdvice', () => {
  it('replaces an answer that was already on its way when the save landed', async () => {
    const qc = new QueryClient()
    let saved = false
    let releaseFirst!: () => void
    const firstRead = new Promise<void>((r) => (releaseFirst = r))
    let calls = 0
    const key = [...postAdviceKey('p1'), 'u1', 'a1:1']
    const observer = new QueryObserver(qc, {
      queryKey: key,
      queryFn: async () => {
        calls += 1
        // The first request reads the attachments before the save commits,
        // and answers after it.
        const sawAlt = saved
        if (calls === 1) await firstRead
        return sawAlt ? [] : ['alt_text_missing']
      },
    })
    const unsubscribe = observer.subscribe(() => {})

    saved = true
    const refreshed = refreshPostAdvice(qc, 'p1')
    releaseFirst()
    await refreshed

    expect(calls).toBe(2)
    expect(qc.getQueryData(key)).toEqual([])
    unsubscribe()
  })
})
