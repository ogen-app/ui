import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueries } from '@tanstack/react-query'
import {
  CaretDownIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CheckIcon,
  CircleDashedIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { BoardPicker } from '@/components/pinterest/BoardPicker'
import { BOARDS_STALE_MS, pinterestBoardsKey } from '@/hooks/usePinterest'
import type { PublishingAccount } from '@/hooks/usePublishingAccount'
import { connectedAccounts, type PlatformView } from '@/lib/platformDictionary'
import { PINTEREST } from '@/lib/pinterest'
import { chatSubline } from '@/lib/telegramPost'
import { TELEGRAM } from '@/lib/telegramText'
import { accountLabel } from '@/lib/publishingAccount'
import { cn } from '@/lib'
import { listPinterestBoards } from '@/services/api/zernio'
import type { PublisherAccount } from '@/types/campaigns'
import type { PinterestBoard, PinterestBoards } from '@/types/integrations'
import { Marked, WarningHint } from './parts'

/** What a pick in the selector writes, in one save. */
export type PostToChoice = {
  platformId: string
  /** Empty for a platform picked with no account (none connected). */
  accountId: string
  /** On Pinterest: the board, or undefined to leave the pin's as it is. */
  board?: PinterestBoard
}

/**
 * Where the post goes, as one choice (CON-591 board 3 B): the network, the
 * account on it and — on Pinterest — the board, picked from one menu and
 * written in one save. Replaces the Overview's Platform and Account rows for
 * every network.
 *
 * The menu is grouped by network in the catalog's order, each group the
 * campaign's connected accounts; networks the campaign takes with nothing
 * connected are listed last with a way to connect one. A Pinterest row opens
 * that account's boards. An account that needs reconnecting is listed but
 * can't be picked, marked with why — the one the post already names stays as
 * it is — and so is a network whose publisher the operator switched off.
 *
 * Search runs over accounts, handles, network names and the boards already
 * loaded for Pinterest accounts; typing from anywhere in the list goes to it.
 */
export function PostToSelector({
  platforms,
  platformView,
  account,
  boardName,
  boardId,
  disabled,
  readOnly,
  onSelect,
  onDeselect,
  onConnect,
  onAddTelegramChat,
}: {
  /** The networks the campaign takes, as the platform picker had them. */
  platforms: PlatformView[]
  /** The post's own network, when it has one. */
  platformView: PlatformView | undefined
  account: PublishingAccount
  /** The pin's board, to name beside the account on Pinterest. */
  boardName?: string
  /** …and its id, to mark it in that account's boards. */
  boardId?: string | null
  disabled?: boolean
  readOnly?: boolean
  onSelect: (choice: PostToChoice) => void
  onDeselect: () => void
  onConnect: (view: PlatformView) => void
  /** Opens Telegram's connect for another chat, from its group's foot. */
  onAddTelegramChat?: () => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [boardsFor, setBoardsFor] = useState<{
    view: PlatformView
    account: PublisherAccount
  } | null>(null)

  const info = platformView?.info
  const chosen = account.account
  const line1 = chosen
    ? boardName
      ? t('postTo.trigger.withBoard', {
          account: accountLabel(chosen),
          board: boardName,
        })
      : accountLabel(chosen)
    : info
      ? account.ambiguous
        ? t('postTo.trigger.pickAccount', { platform: info.name })
        : account.connected
          ? info.name
          : t('postTo.trigger.noAccount', { platform: info.name })
      : t('postTo.trigger.pick')
  const line2 = info
    ? chosen?.username
      ? t('postTo.trigger.network', {
          platform: info.name,
          handle: chosen.username,
        })
      : info.name
    : t('postTo.trigger.pickHint')
  const warn = !info || account.ambiguous || account.mismatched

  const face = (
    <span className="flex min-w-0 items-center gap-2.5 text-left">
      {info ? (
        <AccountAvatar
          src={chosen?.avatar_url}
          name={chosen ? accountLabel(chosen) : info.name}
          platform={info}
          size="sm"
        />
      ) : (
        <span className="flex size-6 shrink-0 items-center justify-center text-tertiary-foreground">
          <CircleDashedIcon className="size-5" />
        </span>
      )}
      <span className="flex min-w-0 flex-col">
        <span className="flex min-w-0 items-center gap-1.5">
          {warn && !readOnly && (
            <WarningHint
              text={
                account.mismatched
                  ? t('postTo.trigger.goneHint')
                  : account.ambiguous && info
                    ? t('postTo.trigger.pickAccount', { platform: info.name })
                    : t('postTo.trigger.pickHint')
              }
            />
          )}
          <span className="truncate text-sm text-foreground">{line1}</span>
        </span>
        <span className="truncate text-xs text-tertiary-foreground">
          {line2}
        </span>
      </span>
    </span>
  )

  if (readOnly) {
    return info ? (
      face
    ) : (
      <Marked mark={<CircleDashedIcon />} className="text-tertiary-foreground">
        {t('posts.noPlatform')}
      </Marked>
    )
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setBoardsFor(null)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          aria-label={t('postTo.trigger.label')}
          aria-haspopup="listbox"
          className="h-auto w-full justify-between gap-2 px-2.5 py-1.5 font-normal"
        >
          {face}
          <CaretDownIcon className="size-3.5 shrink-0 text-tertiary-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        {boardsFor ? (
          <div className="flex flex-col">
            <button
              type="button"
              onClick={() => setBoardsFor(null)}
              className="flex cursor-pointer items-center gap-1.5 border-b border-border px-3 py-2 text-left text-sm outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
            >
              <CaretLeftIcon className="size-3.5 text-tertiary-foreground" />
              <span className="truncate">
                {t('postTo.menu.boardsOf', {
                  account: accountLabel(boardsFor.account),
                })}
              </span>
            </button>
            <BoardPicker
              accountId={boardsFor.account.id}
              handle={boardsFor.account.username || undefined}
              selectedId={
                boardsFor.account.id === chosen?.id ? (boardId ?? null) : null
              }
              onPick={(board) => {
                setOpen(false)
                setBoardsFor(null)
                onSelect({
                  platformId: boardsFor.view.platform.id,
                  accountId: boardsFor.account.id,
                  board: board ?? undefined,
                })
              }}
            />
          </div>
        ) : (
          <PostToMenu
            platforms={platforms}
            selectedPlatformId={platformView?.platform.id}
            selectedAccountId={chosen?.id}
            canDeselect={!!platformView}
            onPick={(choice) => {
              setOpen(false)
              onSelect(choice)
            }}
            onBoards={(view, a) => setBoardsFor({ view, account: a })}
            onConnect={(view) => {
              setOpen(false)
              onConnect(view)
            }}
            onDeselect={() => {
              setOpen(false)
              onDeselect()
            }}
            onAddTelegramChat={
              onAddTelegramChat
                ? () => {
                    setOpen(false)
                    onAddTelegramChat()
                  }
                : undefined
            }
          />
        )}
      </PopoverContent>
    </Popover>
  )
}

type Row =
  | {
      kind: 'account'
      key: string
      view: PlatformView
      account: PublisherAccount
      board?: PinterestBoard
      reconnect: boolean
      off: boolean
    }
  | { kind: 'platform'; key: string; view: PlatformView; off: boolean }

/** The menu itself: the search, the groups, and the rows. */
function PostToMenu({
  platforms,
  selectedPlatformId,
  selectedAccountId,
  canDeselect,
  onPick,
  onBoards,
  onConnect,
  onDeselect,
  onAddTelegramChat,
}: {
  platforms: PlatformView[]
  selectedPlatformId?: string
  selectedAccountId?: string
  canDeselect: boolean
  onPick: (choice: PostToChoice) => void
  onBoards: (view: PlatformView, account: PublisherAccount) => void
  onConnect: (view: PlatformView) => void
  onDeselect: () => void
  onAddTelegramChat?: () => void
}) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const listId = useId()

  // The boards of every Pinterest account, so search can find a board by
  // name. Read through the same cache the picker fills, at its stale time.
  const pinAccounts = useMemo(
    () =>
      platforms
        .filter((v) => v.info.zernioId === PINTEREST)
        .flatMap((v) => connectedAccounts(v)),
    [platforms],
  )
  const boardLists = useQueries({
    queries: pinAccounts.map((a) => ({
      queryKey: pinterestBoardsKey(a.id),
      queryFn: () => listPinterestBoards(a.id),
      staleTime: BOARDS_STALE_MS,
      retry: false,
    })),
  })
  const boardsByAccount = new Map<string, PinterestBoards | undefined>(
    pinAccounts.map((a, i) => [a.id, boardLists[i]?.data]),
  )

  const q = query.trim().toLowerCase()
  const matches = (...texts: (string | undefined)[]) =>
    !q || texts.some((s) => s?.toLowerCase().includes(q))

  const groups: { view: PlatformView; rows: Row[] }[] = []
  const unconnected: Row[] = []
  for (const view of platforms) {
    const accounts = connectedAccounts(view)
    const off = view.connectedPublishers.every((p) => p.state === 'disabled')
    if (accounts.length === 0) {
      if (matches(view.info.name))
        unconnected.push({
          kind: 'platform',
          key: view.platform.id,
          view,
          off: false,
        })
      continue
    }
    const rows: Row[] = []
    for (const a of accounts) {
      const reconnect = !a.is_active
      if (matches(accountLabel(a), a.username, view.info.name)) {
        rows.push({
          kind: 'account',
          key: `${view.platform.id}:${a.id}`,
          view,
          account: a,
          reconnect,
          off,
        })
      }
      // A board found by name is a row of its own: the account with it.
      if (q && view.info.zernioId === PINTEREST) {
        for (const board of boardsByAccount.get(a.id)?.boards ?? []) {
          if (!board.name.toLowerCase().includes(q)) continue
          rows.push({
            kind: 'account',
            key: `${view.platform.id}:${a.id}:${board.id}`,
            view,
            account: a,
            board,
            reconnect,
            off,
          })
        }
      }
    }
    if (rows.length > 0) groups.push({ view, rows })
  }

  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const options = [
      ...(listRef.current?.querySelectorAll<HTMLElement>(
        '[role="option"]:not([aria-disabled="true"])',
      ) ?? []),
    ]
    const at = options.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next = e.key === 'ArrowDown' ? at + 1 : at - 1
      if (next < 0) searchRef.current?.focus()
      else options[Math.min(next, options.length - 1)]?.focus()
    } else if (e.key === 'ArrowRight') {
      // Into a Pinterest account's boards, as its chevron does.
      const row = (document.activeElement as HTMLElement | null)?.dataset
      if (row?.boards) {
        e.preventDefault()
        ;(
          listRef.current?.querySelector(
            `[data-boards-for="${row.boards}"]`,
          ) as HTMLElement | null
        )?.click()
      }
    } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      searchRef.current?.focus()
    }
  }

  const empty = groups.length === 0 && unconnected.length === 0

  return (
    <div className="flex w-96 max-w-[calc(100vw-2rem)] flex-col text-sm">
      <div className="flex items-center gap-2 border-b border-border px-3">
        <MagnifyingGlassIcon
          className="size-4 shrink-0 text-tertiary-foreground"
          aria-hidden
        />
        <Input
          ref={searchRef}
          autoFocus
          variant="search"
          inputSize="sm"
          className="px-0"
          value={query}
          placeholder={t('postTo.menu.search')}
          aria-label={t('postTo.menu.search')}
          aria-controls={listId}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              listRef.current
                ?.querySelector<HTMLElement>(
                  '[role="option"]:not([aria-disabled="true"])',
                )
                ?.focus()
            }
          }}
        />
      </div>
      <div
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={t('postTo.menu.label')}
        onKeyDown={onListKey}
        className="flex max-h-96 flex-col overflow-y-auto p-1"
      >
        {groups.map(({ view, rows }) => (
          <div key={view.platform.id} role="group" aria-label={view.info.name}>
            <p className="flex items-center gap-1.5 px-2 pt-2 pb-1 text-xs text-tertiary-foreground">
              <view.info.icon
                size={14}
                weight="fill"
                color={view.info.color}
                aria-hidden
              />
              {view.info.name}
            </p>
            {rows.map((row) =>
              row.kind === 'account' ? (
                <AccountOption
                  key={row.key}
                  row={row}
                  selected={
                    !row.board &&
                    row.view.platform.id === selectedPlatformId &&
                    row.account.id === selectedAccountId
                  }
                  boards={
                    row.view.info.zernioId === PINTEREST
                      ? boardsByAccount.get(row.account.id)
                      : undefined
                  }
                  onPick={() =>
                    onPick({
                      platformId: row.view.platform.id,
                      accountId: row.account.id,
                      board: row.board,
                    })
                  }
                  onBoards={
                    row.view.info.zernioId === PINTEREST &&
                    !row.board &&
                    !row.off &&
                    !row.reconnect
                      ? () => onBoards(row.view, row.account)
                      : undefined
                  }
                />
              ) : null,
            )}
            {/* A Telegram workspace connects chats one at a time, so the
                next one is added where the chats are chosen. */}
            {view.info.zernioId === TELEGRAM && onAddTelegramChat && !q && (
              <button
                type="button"
                onClick={onAddTelegramChat}
                className="flex w-full cursor-pointer items-center gap-2 rounded-button px-2 py-1.5 text-left outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
              >
                <PlusIcon className="size-4 text-tertiary-foreground" />
                <span>{t('telegram.selector.add')}</span>
              </button>
            )}
          </div>
        ))}

        {unconnected.length > 0 && (
          <div
            role="group"
            aria-label={t('postTo.menu.notConnected')}
            className={cn(groups.length > 0 && 'mt-1 border-t border-border')}
          >
            <p className="px-2 pt-2 pb-1 text-xs text-tertiary-foreground">
              {t('postTo.menu.notConnected')}
            </p>
            {unconnected.map((row) => (
              <div key={row.key} className="flex items-center gap-1">
                <button
                  type="button"
                  role="option"
                  aria-selected={row.view.platform.id === selectedPlatformId}
                  onClick={() =>
                    onPick({ platformId: row.view.platform.id, accountId: '' })
                  }
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-button px-2 py-1.5 text-left outline-none hover:bg-secondary focus-visible:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <row.view.info.icon
                    size={18}
                    weight="fill"
                    color={row.view.info.color}
                    aria-hidden
                  />
                  <span
                    className={cn(
                      'truncate',
                      row.view.platform.id === selectedPlatformId &&
                        'font-medium',
                    )}
                  >
                    {row.view.info.name}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onConnect(row.view)}
                  aria-label={t('postTo.menu.connectLabel', {
                    platform: row.view.info.name,
                  })}
                  className="shrink-0 cursor-pointer rounded-button px-2 py-1.5 text-sm font-medium text-accent outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {t('postTo.menu.connect')}
                </button>
              </div>
            ))}
          </div>
        )}

        {empty && (
          <p className="px-2 py-3 text-tertiary-foreground">
            {q
              ? t('postTo.menu.noMatch')
              : t('posts.editor.settings.platformNone')}
          </p>
        )}
      </div>
      {canDeselect && (
        <div className="border-t border-border p-1">
          <button
            type="button"
            onClick={onDeselect}
            className="flex w-full cursor-pointer items-center rounded-button px-2 py-1.5 text-left outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t('posts.editor.settings.platformDeselect')}
          </button>
        </div>
      )}
    </div>
  )
}

function AccountOption({
  row,
  selected,
  boards,
  onPick,
  onBoards,
}: {
  row: Extract<Row, { kind: 'account' }>
  selected: boolean
  /** A Pinterest account's boards, to name its default beside the handle. */
  boards?: PinterestBoards
  onPick: () => void
  onBoards?: () => void
}) {
  const { t } = useTranslation()
  const { account: a, view, board, reconnect, off } = row
  // A Telegram chat whose bot lost its admin rights still takes posts once
  // the bot is back, so it stays pickable, marked.
  const botLost = view.info.zernioId === TELEGRAM && !!a.publish_issue
  // Nothing new goes to an account that needs reconnecting, but the one the
  // post already names is left where it is.
  const unavailable = off || (reconnect && !selected)
  const defaultBoard = boards?.boards.find((b) => b.isDefault)
  const handle = a.username ? `@${a.username}` : ''
  const sub = off
    ? t('postTo.menu.off', { platform: view.info.name })
    : botLost
      ? t('telegram.selector.botLostRow')
      : view.info.zernioId === TELEGRAM
        ? chatSubline(a, t)
        : reconnect
          ? t('postTo.menu.reconnect', { handle: handle || view.info.name })
          : board
            ? t('postTo.menu.withBoard', {
                handle: handle || view.info.name,
                board: board.name,
              })
            : defaultBoard
              ? t('postTo.menu.withBoard', {
                  handle: handle || view.info.name,
                  board: defaultBoard.name,
                })
              : handle
  return (
    <div className="flex items-center">
      <button
        type="button"
        role="option"
        aria-selected={selected}
        aria-disabled={unavailable}
        disabled={unavailable}
        data-boards={onBoards ? a.id : undefined}
        onClick={onPick}
        className={cn(
          'flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-button px-2 py-1.5 text-left outline-none hover:bg-secondary focus-visible:bg-secondary focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-50',
          selected && 'bg-secondary',
        )}
      >
        <AccountAvatar
          src={a.avatar_url}
          name={accountLabel(a)}
          platform={view.info}
          size="sm"
          className={cn(reconnect && 'opacity-50')}
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            className={cn(
              'truncate',
              selected && 'font-medium',
              reconnect && 'text-tertiary-foreground',
            )}
          >
            {board
              ? t('postTo.trigger.withBoard', {
                  account: accountLabel(a),
                  board: board.name,
                })
              : accountLabel(a)}
          </span>
          {sub && (
            <span
              className={cn(
                'truncate text-xs',
                reconnect || botLost
                  ? 'text-warning-ink'
                  : 'text-tertiary-foreground',
              )}
            >
              {sub}
            </span>
          )}
        </span>
        {(reconnect || botLost) && (
          <WarningCircleIcon
            weight="fill"
            className="size-4 shrink-0 text-warning"
            aria-hidden
          />
        )}
        {selected && <CheckIcon className="size-4 shrink-0" />}
      </button>
      {onBoards && (
        <button
          type="button"
          data-boards-for={a.id}
          onClick={onBoards}
          tabIndex={-1}
          aria-label={t('postTo.menu.boardsOf', { account: accountLabel(a) })}
          className="shrink-0 cursor-pointer rounded-button p-1.5 text-tertiary-foreground outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CaretRightIcon className="size-4" />
        </button>
      )}
    </div>
  )
}
