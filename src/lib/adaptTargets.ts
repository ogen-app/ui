import type { DuplicateTarget } from '@/lib/threadSplit'
import type { PublisherAccount } from '@/types/campaigns'
import type { PieceSummary } from '@/types/posts'

/**
 * Where Adapt can make an adaptation (CON-639): every account the campaign
 * publishes to, worked out from `duplicateTargets` — which says per platform
 * what type the copy becomes — and then split per connected account, because
 * a message holds a post per *account*: two LinkedIn accounts can each carry
 * one. Telegram's other chats are other accounts of the same platform, so
 * they need no rule of their own here.
 */
export type AdaptMenuTarget = DuplicateTarget & {
  /** The account's name, where the platform has more than one to choose. */
  accountName?: string
  /** An account the message already has a post on. */
  already: boolean
}

export function adaptTargets({
  targets,
  accountsOf,
  piece,
  self,
}: {
  /** `duplicateTargets`, own platform first. */
  targets: readonly DuplicateTarget[]
  /** The connected accounts on a platform. */
  accountsOf: (platformId: string) => readonly PublisherAccount[]
  piece: PieceSummary | null | undefined
  /** The post the menu is on: its own account is no target. */
  self: { platformId: string; accountId: string }
}): AdaptMenuTarget[] {
  const taken = (platformId: string, accountId: string) =>
    (piece?.members ?? []).some(
      (m) => m.platform_id === platformId && m.social_account_id === accountId,
    ) ||
    (platformId === self.platformId && accountId === self.accountId)
  return targets.flatMap((target): AdaptMenuTarget[] => {
    const accounts = accountsOf(target.platformId)
    if (accounts.length === 0)
      return [{ ...target, already: taken(target.platformId, '') }]
    return accounts
      .filter(
        (a) =>
          // Its own account is this post: a copy there is a duplicate.
          !(target.platformId === self.platformId && a.id === self.accountId),
      )
      .map((a) => ({
        ...target,
        accountId: a.id,
        accountName:
          accounts.length > 1 || target.platformId === self.platformId
            ? a.display_name || a.username
            : undefined,
        already: taken(target.platformId, a.id),
      }))
  })
}
