import {
  CaretDownIcon,
  PlusIcon,
  UserCircleIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { AccountAvatar } from '@/components/ui/account-avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { ChatTypePill } from '@/components/telegram/chat'
import { chatSubline } from '@/lib/telegramPost'
import type { PublishingAccount } from '@/hooks/usePublishingAccount'
import { accountLabel } from '@/lib/publishingAccount'
import { isGroupChat } from '@/lib/telegramText'
import { cn } from '@/lib'
import type { PublisherAccount } from '@/types/campaigns'
import { Mark, Marked, QuickBarTrigger, WarningHint } from './parts'

/**
 * The account the post publishes as, marked by its picture — and, where the platform has more than one connected
 * account, the picker that decides which (CON-150).
 *
 * Three shapes, matching the three the server distinguishes:
 *   - nothing connected → a warning; there is no choice to offer and no
 *     post can publish.
 *   - exactly one → plain text. The submit worker auto-selects it, so a
 *     one-item menu would be a decision the user doesn't have to make.
 *   - two or more → a real picker, required. The server rejects a
 *     scheduled post that names none of them, so leaving it unset is not a
 *     state the bar lets the user rest in.
 *
 * Once the post is scheduled or published the choice is read-only text —
 * the submission already carries the account (see canEditPublishingAccount).
 *
 * On Telegram every account is a chat (CON-592), so the menu is sorted into
 * Channels and Groups, each value carries its chat type, a chat whose bot has
 * lost its admin rights is dimmed but still selectable, and the menu ends in
 * the way to add another chat.
 */
export function AccountSlot({
  account,
  platformName,
  editable,
  onSelect,
  telegram,
}: {
  account: PublishingAccount
  platformName: string
  editable: boolean
  onSelect: (accountId: string) => void
  /** Set on a Telegram post: opens the dialog that connects another chat. */
  telegram?: { onAddChat: () => void }
}) {
  const { t } = useTranslation()
  const pill = telegram && (
    <ChatTypePill chatType={account.account?.chat_type} />
  )
  // The picture where we have one; the generic person where we don't, so the
  // value still starts at the same x as every other row's.
  const picture = account.avatarUrl ? (
    <AccountAvatar
      src={account.avatarUrl}
      name={account.name ?? ''}
      size="xs"
    />
  ) : (
    <UserCircleIcon />
  )
  const noneHint = t('posts.editor.settings.accountNoneHint', {
    platform: platformName,
  })
  const disconnected = account.name
    ? t('posts.editor.settings.accountDisconnected', { name: account.name })
    : t('posts.editor.settings.accountNone')
  // `account.name` survives disconnection via the post's hydrated relation,
  // so a published post still names what it went out as even once that
  // account has left the platform's connected list.
  //
  // The warning is for a post that still has to publish. Once it can't change
  // (CON-251) nothing can be connected retroactively — the post has already
  // gone out, or Zernio is holding it — so this would be urging an action
  // against a settled fact. It falls through to "Account not recorded" below,
  // which is the true statement about a post whose account nobody wrote down.
  if (!account.name && !account.connected && editable) {
    return (
      <span className="flex min-w-0 items-center gap-1.5 text-tertiary-foreground">
        <WarningHint focusable text={noneHint} />
        <span className="truncate">
          {t('posts.editor.settings.accountNone')}
        </span>
      </span>
    )
  }

  // Settled: nothing left to decide, or the post has moved past the point
  // where the account can still change. Not on an editable Telegram post with
  // a chat: its menu is also where the next chat is added.
  const menuForAdding = !!telegram && account.accounts.length > 0
  if (
    !editable ||
    (account.accounts.length < 2 && !account.mismatched && !menuForAdding)
  ) {
    // A post scheduled before a second account was connected never recorded
    // which one the worker picked. Saying so beats naming the wrong one.
    if (!account.name) {
      return (
        <Marked mark={<UserCircleIcon />} className="text-tertiary-foreground">
          {t('posts.editor.settings.accountNotRecorded')}
        </Marked>
      )
    }
    return (
      <>
        <Marked mark={picture}>{account.name}</Marked>
        {pill}
      </>
    )
  }

  // The chosen account disconnected and nothing else is left: `mismatched`
  // keeps this out of the settled branch above, but a picker here would open
  // onto an empty menu. There is no choice to offer — say what the warning for
  // an unconnected platform says, keeping the name the post still carries.
  if (account.accounts.length === 0) {
    return (
      <span className="flex min-w-0 items-center gap-1.5 text-tertiary-foreground">
        <WarningHint focusable text={noneHint} />
        <span className="truncate">{disconnected}</span>
      </span>
    )
  }

  return (
    <DropdownMenu>
      <QuickBarTrigger label={t('posts.editor.settings.accountChange')}>
        {account.mismatched ? (
          <>
            <WarningHint
              text={
                account.name
                  ? t('posts.editor.settings.accountGoneHint', {
                      name: account.name,
                      platform: platformName,
                    })
                  : t('posts.editor.settings.accountGoneHintUnnamed', {
                      platform: platformName,
                    })
              }
            />
            <span className="truncate">
              {account.name
                ? t('posts.editor.settings.accountDisconnected', {
                    name: account.name,
                  })
                : t('posts.editor.settings.accountDisconnectedUnnamed')}
            </span>
          </>
        ) : account.account ? (
          <>
            <Mark>{picture}</Mark>
            <span className="truncate">{account.name}</span>
            {pill}
          </>
        ) : (
          <>
            <WarningHint
              text={t('posts.editor.settings.accountPickHint', {
                count: account.accounts.length,
                platform: platformName,
              })}
            />
            <span className={cn(telegram && 'text-warning-ink')}>
              {telegram
                ? t('telegram.selector.pick')
                : t('posts.editor.settings.accountPick')}
            </span>
          </>
        )}
        <CaretDownIcon className="size-3 text-tertiary-foreground" />
      </QuickBarTrigger>
      <DropdownMenuContent align="start">
        {telegram ? (
          <TelegramItems
            accounts={account.accounts}
            selectedId={account.account?.id}
            onSelect={onSelect}
            onAddChat={telegram.onAddChat}
          />
        ) : (
          account.accounts.map((a) => (
            <AccountItem
              key={a.id}
              account={a}
              selected={a.id === account.account?.id}
              onSelect={onSelect}
            />
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function AccountItem({
  account: a,
  selected,
  onSelect,
  subline,
  warning,
}: {
  account: PublisherAccount
  selected: boolean
  onSelect: (accountId: string) => void
  /** In place of `@handle`. */
  subline?: string
  /** Dims the row and says why — it stays selectable. */
  warning?: string
}) {
  return (
    <DropdownMenuItem onSelect={() => onSelect(a.id)}>
      <AccountAvatar
        src={a.avatar_url}
        name={accountLabel(a)}
        size="sm"
        className={cn(warning && 'opacity-50')}
      />
      <div className="flex min-w-0 flex-col">
        <span
          className={cn(
            'truncate',
            selected && 'font-medium',
            warning && 'text-tertiary-foreground',
          )}
        >
          {accountLabel(a)}
        </span>
        {warning ? (
          <span className="flex items-center gap-1 truncate text-xs text-warning-ink">
            <WarningCircleIcon weight="fill" className="size-3 shrink-0" />
            {warning}
          </span>
        ) : subline ? (
          <span className="truncate text-xs text-tertiary-foreground">
            {subline}
          </span>
        ) : (
          a.username && (
            <span className="truncate text-xs text-tertiary-foreground">
              @{a.username}
            </span>
          )
        )}
      </div>
    </DropdownMenuItem>
  )
}

/** Telegram's chats under Channels and Groups, then "Add a channel or group". */
function TelegramItems({
  accounts,
  selectedId,
  onSelect,
  onAddChat,
}: {
  accounts: PublisherAccount[]
  selectedId: string | undefined
  onSelect: (accountId: string) => void
  onAddChat: () => void
}) {
  const { t } = useTranslation()
  // A supergroup is a group to the people in it; only the topic row tells
  // them apart.
  const sections = [
    {
      key: 'channels',
      label: t('telegram.selector.channels'),
      items: accounts.filter((a) => !isGroupChat(a.chat_type)),
    },
    {
      key: 'groups',
      label: t('telegram.selector.groups'),
      items: accounts.filter((a) => isGroupChat(a.chat_type)),
    },
  ].filter((s) => s.items.length > 0)
  return (
    <>
      {sections.map((s) => (
        <div key={s.key} role="group" aria-label={s.label}>
          <DropdownMenuLabel className="text-xs font-normal text-tertiary-foreground">
            {s.label}
          </DropdownMenuLabel>
          {s.items.map((a) => (
            <AccountItem
              key={a.id}
              account={a}
              selected={a.id === selectedId}
              onSelect={onSelect}
              subline={chatSubline(a, t)}
              warning={
                a.publish_issue ? t('telegram.selector.botLostRow') : undefined
              }
            />
          ))}
        </div>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={onAddChat}>
        <PlusIcon className="size-4" />
        <span>{t('telegram.selector.add')}</span>
      </DropdownMenuItem>
    </>
  )
}
