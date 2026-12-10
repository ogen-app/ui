import type { QueryClient } from '@tanstack/react-query'
import { campaignKey } from '@/hooks/useCampaigns'
import { getActiveWorkspaceId } from '@/lib/activeWorkspace'
import { registerPendingSave } from '@/lib/pendingSaves'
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
 *
 * The writes belong to the workspace they were queued in. The queue is a
 * pending save while it runs, so switching workspace waits for it
 * (`flushAllPendingSaves`), and a write whose turn comes after the switch
 * anyway is dropped rather than sent with the new workspace's header, as is
 * an answer that lands after it.
 */
const queues = new Map<string, Promise<unknown>>()

/** Refuses a write queued in a workspace the tab has since left. */
export class WorkspaceChangedError extends Error {
  constructor() {
    super('The workspace changed before the campaign was saved')
    this.name = 'WorkspaceChangedError'
  }
}

export function queueCampaignWrite<T extends Campaign>(
  qc: QueryClient,
  campaign: Campaign,
  write: (latest: Campaign) => Promise<T>,
): Promise<T> {
  const workspace = getActiveWorkspaceId()
  const before = queues.get(campaign.id) ?? Promise.resolve()
  const run = before
    .catch(() => {})
    .then(async () => {
      if (getActiveWorkspaceId() !== workspace)
        throw new WorkspaceChangedError()
      const latest =
        qc.getQueryData<Campaign>(campaignKey(campaign.id)) ?? campaign
      const saved = await write(latest)
      if (getActiveWorkspaceId() === workspace)
        qc.setQueryData<Campaign>(campaignKey(campaign.id), saved)
      return saved
    })
  queues.set(campaign.id, run)
  const unregister = registerPendingSave(campaign.id, () =>
    run.then(
      () => {},
      () => {},
    ),
  )
  void run
    .finally(() => {
      unregister()
      if (queues.get(campaign.id) === run) queues.delete(campaign.id)
    })
    .catch(() => {})
  return run
}
