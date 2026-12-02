import { memo } from 'react'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { usePlatformCatalog } from '@/hooks/usePlatforms'
import { usePublishingAccount } from '@/hooks/usePublishingAccount'
import type { Post } from '@/types/posts'
import { TextCell } from '../TableCells'

/**
 * Who a post goes out as: the account's picture, badged with its network, and
 * its name (CON-550). Two posts on one network from different accounts read
 * apart without opening either.
 *
 * A post with a platform and no account says the platform, as the column did
 * before it named accounts — that is the state worth noticing, and the row's
 * warning mark says why.
 */
export const AccountCell = memo(function AccountCell({ post }: { post: Post }) {
  const info = usePlatformCatalog().resolve(post.platform_id)
  // Reads the cached platform list, like the calendar card — no fetch per row.
  const account = usePublishingAccount(
    post.platform_id,
    post.social_account_id,
    post.social_account,
  )

  if (!account.name) {
    return <TextCell value={post.platform?.name ?? null} />
  }
  return (
    <span className="flex min-w-0 items-center gap-2">
      <AccountAvatar
        src={account.avatarUrl}
        name={account.name}
        platform={info}
        size="sm"
      />
      <TextCell value={account.name} className="truncate" />
      {/* The badge is decoration to a screen reader, and no other cell in the
          row names the network — without this, two same-named accounts on
          different networks read as one. */}
      <span className="sr-only"> {info?.name ?? post.platform?.name}</span>
    </span>
  )
})
