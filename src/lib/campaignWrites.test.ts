import { describe, expect, it } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { campaignKey } from '@/hooks/useCampaigns'
import type { Campaign } from '@/types/campaigns'
import { queueCampaignWrite } from './campaignWrites'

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
