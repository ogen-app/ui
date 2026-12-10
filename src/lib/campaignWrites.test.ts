import { describe, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { campaignKey } from '@/hooks/useCampaigns'
import type { Campaign } from '@/types/campaigns'
import { setActiveWorkspaceId } from './activeWorkspace'
import {
  FLUSH_WAIT_MS,
  queueCampaignWrite,
  WorkspaceChangedError,
} from './campaignWrites'
import { flushAllPendingSaves } from './pendingSaves'

const base = { id: 'c1', name: 'Spring', tag_ids: [] } as unknown as Campaign

describe('queueCampaignWrite', () => {
  it('runs writes one at a time, each on the campaign the last one saved', async () => {
    const qc = new QueryClient()
    qc.setQueryData(campaignKey('c1'), base)
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const seen: string[] = []

    const first = queueCampaignWrite(qc, base, async (latest) => {
      seen.push(`first:${latest.name}`)
      await gate
      return { ...latest, name: 'Renamed' }
    })
    // Started while the first is still on its way, from the same stale read.
    const second = queueCampaignWrite(qc, base, async (latest) => {
      seen.push(`second:${latest.name}`)
      return { ...latest, tag_ids: ['t1'] }
    })

    release()
    await Promise.all([first, second])
    expect(seen).toEqual(['first:Spring', 'second:Renamed'])
    expect(qc.getQueryData<Campaign>(campaignKey('c1'))).toMatchObject({
      name: 'Renamed',
      tag_ids: ['t1'],
    })
  })

  it('drops a write whose turn comes after a workspace switch', async () => {
    const qc = new QueryClient()
    setActiveWorkspaceId('w1')
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    let started!: () => void
    const inFlight = new Promise<void>((r) => (started = r))
    const first = queueCampaignWrite(qc, base, async (latest) => {
      started()
      await gate
      return latest
    })
    let sent = false
    const second = queueCampaignWrite(qc, base, async (latest) => {
      sent = true
      return latest
    })
    // Switched while the first write is on its way.
    await inFlight
    setActiveWorkspaceId('w2')
    release()
    await first
    await expect(second).rejects.toBeInstanceOf(WorkspaceChangedError)
    expect(sent).toBe(false)
    // The first answer belongs to w1 and stays out of w2's cache.
    expect(qc.getQueryData(campaignKey('c1'))).toBeUndefined()
    setActiveWorkspaceId(null)
  })

  it('lets a flush go of a write that never settles, and forgets it', async () => {
    vi.useFakeTimers()
    try {
      const qc = new QueryClient()
      // A write held back offline and dropped by a switch: it never answers.
      void queueCampaignWrite(qc, base, () => new Promise<Campaign>(() => {}))
      await vi.advanceTimersByTimeAsync(0)
      const flushed = flushAllPendingSaves()
      await vi.advanceTimersByTimeAsync(FLUSH_WAIT_MS)
      await flushed
      // The next flush has nothing left to wait for.
      let done = false
      void flushAllPendingSaves().then(() => (done = true))
      await vi.advanceTimersByTimeAsync(0)
      expect(done).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('carries on after a refused write', async () => {
    const qc = new QueryClient()
    const failed = queueCampaignWrite(qc, base, async () => {
      throw new Error('409')
    })
    const next = queueCampaignWrite(qc, base, async (latest) => latest)
    await expect(failed).rejects.toThrow('409')
    await expect(next).resolves.toMatchObject({ id: 'c1' })
  })
})
