import type { QueryClient } from '@tanstack/react-query'
import { campaignKey } from '@/hooks/useCampaigns'
import type { Campaign } from '@/types/campaigns'

/**
 * Whole-campaign writes made from one screen, one at a time (CON-591).
 *
 * A campaign PUT restates the whole resource, so two saves started from the
 * same read can undo each other: the settings page's header Save and its
 * Pinterest card both write `target_platforms`. Every write queued here waits
 * for the one before it, builds its payload from the newest campaign at its
 * turn — the cache, which each finished write updates with the server's
 * answer before the next one starts — and so never sends back a value an
 * earlier write in the queue has changed.
 */
const queues = new Map<string, Promise<unknown>>()

export function queueCampaignWrite<T extends Campaign>(
  qc: QueryClient,
  campaign: Campaign,
  write: (latest: Campaign) => Promise<T>,
): Promise<T> {
  const before = queues.get(campaign.id) ?? Promise.resolve()
  const run = before
    .catch(() => {})
    .then(async () => {
      const latest =
        qc.getQueryData<Campaign>(campaignKey(campaign.id)) ?? campaign
      const saved = await write(latest)
      qc.setQueryData<Campaign>(campaignKey(campaign.id), saved)
      return saved
    })
  queues.set(campaign.id, run)
  return run
}
