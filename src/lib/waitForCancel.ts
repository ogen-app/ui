import { getPost } from '@/services/api/posts'
import type { Post } from '@/types/posts'

/** How long to wait for the Zernio cancel job to land before giving up. */
const CANCEL_TIMEOUT_MS = 30_000
const POLL_INTERVAL_MS = 1_000

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Waits for the cancel worker to move a post out of `scheduled` after
 * `POST /cancel` — which answers 202 the moment it queues the job, while the
 * post stays `scheduled` until the worker confirms.
 *
 * Resolves with the post once it has left `scheduled`: in the cancel's target
 * when it landed, in anything else when the race was lost — it published
 * before the cancel did, or the publisher failed it. `'timeout'` when it is
 * still `scheduled` at the deadline, so the caller reports the post as
 * unconfirmed instead of as moved.
 *
 * Every read names `workspaceId`, the workspace the cancel was sent in: the
 * tab may switch while this waits, and the post isn't in the new one.
 */
export async function waitForCancel(
  id: string,
  workspaceId: string | undefined,
): Promise<Post | 'timeout'> {
  const deadline = Date.now() + CANCEL_TIMEOUT_MS
  while (Date.now() < deadline) {
    await sleep(POLL_INTERVAL_MS)
    const post = await getPost(id, workspaceId)
    if (post.status !== 'scheduled') return post
  }
  return 'timeout'
}
