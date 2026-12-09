import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import {
  CheckIcon,
  LockSimpleIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  PushPinIcon,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { Spinner } from '@/components/ui/spinner'
import {
  useCreateBoard,
  usePinterestBoards,
  useSetDefaultBoard,
} from '@/hooks/usePinterest'
import { boardGroups, isSecretBoard } from '@/lib/pinterest'
import { relativeTime } from '@/lib/relativeTime'
import { cn } from '@/lib'
import { toast } from '@/stores/toastStore'
import {
  ZernioError,
  type BoardPrivacy,
  type PinterestBoard,
} from '@/types/integrations'

/**
 * A Pinterest account's boards to pick one from (CON-591 board 3 C): a search
 * over the names, the boards this workspace pinned to lately, then all of
 * them; secret boards marked; and at the foot, making a board and making the
 * chosen one the account's default. Making a board doesn't leave the picker
 * (board 3 D): the form takes its place, and the new board is picked.
 *
 * The same list wherever a board is chosen — a pin's Board row, the "Post to"
 * menu, the account's default in Platform Settings, a campaign's default.
 */
export function BoardPicker({
  accountId,
  handle,
  selectedId,
  onPick,
  defaultOption,
  offerMakeDefault = true,
}: {
  accountId: string
  /** The account's handle, without the @, for the search and the form. */
  handle?: string
  selectedId: string | null
  /** A board, or `null` for the account default when `defaultOption` is set. */
  onPick: (board: PinterestBoard | null) => void
  /**
   * Leads the list with "Account default (…)" — for a campaign, whose pins
   * otherwise go to the account's own default — and marks it chosen while
   * `selectedId` is null.
   */
  defaultOption?: boolean
  /** Offers making the chosen board the account's default. */
  offerMakeDefault?: boolean
}) {
  const { t } = useTranslation()
  const boards = usePinterestBoards(accountId)
  const setDefault = useSetDefaultBoard(accountId)
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  const list = boards.data?.boards
  const groups = useMemo(() => boardGroups(list ?? [], query), [list, query])
  const accountDefault = list?.find((b) => b.isDefault) ?? null
  const selected = list?.find((b) => b.id === selectedId) ?? null

  if (creating) {
    return (
      <CreateBoardForm
        accountId={accountId}
        handle={handle}
        initialName={query}
        onCreated={(board) => {
          setCreating(false)
          onPick(board)
        }}
        onCancel={() => setCreating(false)}
      />
    )
  }

  // Arrows move between the rows, as a listbox's do; typing from a row goes
  // back to the search.
  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const rows = [
      ...(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ??
        []),
    ]
    const at = rows.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next = e.key === 'ArrowDown' ? at + 1 : at - 1
      if (next < 0) searchRef.current?.focus()
      else rows[Math.min(next, rows.length - 1)]?.focus()
    } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      searchRef.current?.focus()
    }
  }

  const row = (board: PinterestBoard) => (
    <BoardOption
      key={board.id}
      board={board}
      selected={board.id === selectedId}
      onPick={() => onPick(board)}
    />
  )

  return (
    <div className="flex w-80 max-w-full flex-col text-sm">
      <div className="flex items-center gap-2 border-b border-border px-2">
        <MagnifyingGlassIcon
          className="size-4 shrink-0 text-tertiary-foreground"
          aria-hidden
        />
        <Input
          ref={searchRef}
          variant="search"
          inputSize="sm"
          className="px-0"
          value={query}
          placeholder={
            handle
              ? t('pinterest.boards.search', { handle })
              : t('pinterest.boards.searchNoHandle')
          }
          aria-label={
            handle
              ? t('pinterest.boards.search', { handle })
              : t('pinterest.boards.searchNoHandle')
          }
          aria-controls={listId}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              listRef.current
                ?.querySelector<HTMLElement>('[role="option"]')
                ?.focus()
            }
          }}
        />
      </div>

      <div
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={t('pinterest.board.label')}
        onKeyDown={onListKey}
        className="flex max-h-[min(26rem,50vh)] flex-col overflow-y-auto p-1"
      >
        {boards.isPending ? (
          <p className="flex items-center gap-2 px-2 py-3 text-tertiary-foreground">
            <Spinner tone="onSurface" className="w-5" />
            {t('pinterest.boards.loading')}
          </p>
        ) : boards.isError ? (
          <p className="flex flex-col items-start gap-2 px-2 py-3">
            <span>
              {boards.error instanceof ZernioError &&
              boards.error.code === 'reconnect_required'
                ? t('pinterest.settings.reconnect')
                : t('pinterest.boards.failed')}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void boards.refetch()}
            >
              {t('pinterest.boards.retry')}
            </Button>
          </p>
        ) : (
          <>
            {defaultOption && (
              <OptionButton
                selected={selectedId === null}
                onPick={() => onPick(null)}
                title={
                  accountDefault
                    ? t('pinterest.boards.useAccountDefault', {
                        board: accountDefault.name,
                      })
                    : t('pinterest.boards.useAccountDefaultNone')
                }
              />
            )}
            {groups.recent.length > 0 && (
              <div role="group" aria-label={t('pinterest.boards.recent')}>
                <GroupLabel>{t('pinterest.boards.recent')}</GroupLabel>
                {groups.recent.map(row)}
              </div>
            )}
            {groups.all.length > 0 && (
              <div
                role="group"
                aria-label={t('pinterest.boards.all', {
                  count: list?.length ?? 0,
                })}
              >
                <GroupLabel>
                  {t('pinterest.boards.all', { count: list?.length ?? 0 })}
                </GroupLabel>
                {groups.all.map(row)}
              </div>
            )}
            {groups.recent.length === 0 && groups.all.length === 0 && (
              <p className="px-2 py-3 text-tertiary-foreground">
                {query.trim()
                  ? t('pinterest.boards.none')
                  : t('pinterest.boards.empty')}
              </p>
            )}
          </>
        )}
      </div>

      <div className="flex flex-col border-t border-border p-1">
        <FooterButton
          icon={<PlusIcon />}
          onClick={() => setCreating(true)}
          disabled={boards.isError}
        >
          {t('pinterest.boards.create')}
        </FooterButton>
        {offerMakeDefault && selected && !selected.isDefault && (
          <FooterButton
            icon={<PushPinIcon />}
            disabled={setDefault.isPending}
            onClick={() =>
              setDefault.mutate(selected.id, {
                onSuccess: () =>
                  toast.success(
                    t('pinterest.boards.madeDefault', {
                      board: selected.name,
                      handle: handle ?? '',
                    }),
                  ),
              })
            }
          >
            {t('pinterest.boards.makeDefault', { board: selected.name })}
          </FooterButton>
        )}
      </div>
    </div>
  )
}

function GroupLabel({ children }: { children: string }) {
  return (
    <p className="px-2 pt-2 pb-1 text-xs text-tertiary-foreground">
      {children}
    </p>
  )
}

/** A board's first letter on a square, standing in for the cover Zernio doesn't send. */
export function BoardMark({
  name,
  className,
}: {
  name: string
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-5 shrink-0 items-center justify-center rounded-sm bg-tertiary text-xs font-medium text-foreground',
        className,
      )}
    >
      {name.trim().charAt(0).toUpperCase() || '·'}
    </span>
  )
}

/** "Public", "Secret · only you and collaborators", or when it was last used. */
function boardLine(board: PinterestBoard, t: TFunction) {
  const when = relativeTime(
    board.lastUsedAt,
    new Date(),
    undefined,
    t('posts.preview.justNow'),
  )
  if (board.isDefault) {
    return when
      ? t('pinterest.boards.accountDefaultUsed', { when })
      : t('pinterest.boards.accountDefault')
  }
  if (when) return t('pinterest.boards.used', { when })
  return isSecretBoard(board.privacy)
    ? t('pinterest.boards.secret')
    : t('pinterest.boards.public')
}

function BoardOption({
  board,
  selected,
  onPick,
}: {
  board: PinterestBoard
  selected: boolean
  onPick: () => void
}) {
  const { t } = useTranslation()
  const secret = isSecretBoard(board.privacy)
  return (
    <OptionButton
      selected={selected}
      onPick={onPick}
      mark={<BoardMark name={board.name} />}
      title={board.name}
      sub={boardLine(board, t)}
      trailing={
        secret ? (
          <LockSimpleIcon
            className="size-4 shrink-0 text-tertiary-foreground"
            aria-label={t('pinterest.boards.secretLock')}
          />
        ) : undefined
      }
    />
  )
}

function OptionButton({
  selected,
  onPick,
  mark,
  title,
  sub,
  trailing,
}: {
  selected: boolean
  onPick: () => void
  mark?: React.ReactNode
  title: string
  sub?: string
  trailing?: React.ReactNode
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onPick}
      className={cn(
        'flex w-full cursor-pointer items-center gap-2 rounded-button px-2 py-1.5 text-left outline-none hover:bg-secondary focus-visible:bg-secondary focus-visible:ring-2 focus-visible:ring-ring',
        selected && 'bg-secondary',
      )}
    >
      {mark}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('truncate', selected && 'font-medium')}>
          {title}
        </span>
        {sub && (
          <span className="truncate text-xs text-tertiary-foreground">
            {sub}
          </span>
        )}
      </span>
      {trailing}
      {selected && <CheckIcon className="size-4 shrink-0" />}
    </button>
  )
}

function FooterButton({
  icon,
  onClick,
  disabled,
  children,
}: {
  icon: React.ReactNode
  onClick: () => void
  disabled?: boolean
  children: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full cursor-pointer items-center gap-2 rounded-button px-2 py-1.5 text-left outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-tertiary-foreground"
    >
      {icon}
      <span className="truncate">{children}</span>
    </button>
  )
}

/**
 * A new board on the account, in the picker's place (board 3 D): a name, an
 * optional description and who can see it. A name the account already has is
 * refused by Pinterest and said under the field; the board made is picked.
 */
export function CreateBoardForm({
  accountId,
  handle,
  initialName = '',
  onCreated,
  onCancel,
}: {
  accountId: string
  handle?: string
  initialName?: string
  onCreated: (board: PinterestBoard) => void
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const create = useCreateBoard(accountId)
  const [name, setName] = useState(initialName.trim())
  const [description, setDescription] = useState('')
  const [privacy, setPrivacy] = useState<BoardPrivacy>('public')
  const nameId = useId()
  const descriptionId = useId()
  const taken =
    create.error instanceof ZernioError &&
    create.error.code === 'board_name_taken'

  const submit = () => {
    const trimmed = name.trim()
    if (!trimmed || create.isPending) return
    create.mutate(
      {
        name: trimmed,
        description: description.trim() || undefined,
        privacy,
      },
      { onSuccess: onCreated },
    )
  }

  return (
    <form
      className="flex w-80 max-w-full flex-col gap-3 p-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault()
        e.stopPropagation()
        submit()
      }}
    >
      <p className="font-medium">
        {handle
          ? t('pinterest.create.title', { handle })
          : t('pinterest.create.titleNoHandle')}
      </p>
      <div className="flex flex-col gap-1">
        <label htmlFor={nameId} className="text-xs text-tertiary-foreground">
          {t('pinterest.create.name')}
        </label>
        <Input
          id={nameId}
          autoFocus
          value={name}
          maxLength={180}
          aria-invalid={taken}
          onChange={(e) => {
            setName(e.target.value)
            if (create.isError) create.reset()
          }}
        />
        {create.isError && (
          <p role="alert" className="text-xs text-destructive">
            {taken
              ? handle
                ? t('pinterest.create.taken', { handle, name: name.trim() })
                : t('pinterest.create.takenNoHandle', { name: name.trim() })
              : t('pinterest.create.failed')}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <label
          htmlFor={descriptionId}
          className="text-xs text-tertiary-foreground"
        >
          {t('pinterest.create.description')}
        </label>
        <Input
          id={descriptionId}
          value={description}
          maxLength={500}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs text-tertiary-foreground">
          {t('pinterest.create.visibility')}
        </span>
        <Segmented
          size="sm"
          value={privacy}
          onChange={setPrivacy}
          aria-label={t('pinterest.create.visibility')}
          options={[
            { value: 'public', label: t('pinterest.create.public') },
            { value: 'secret', label: t('pinterest.create.secret') },
          ]}
          className="self-start"
        />
      </div>
      <div className="flex gap-2">
        <Button
          type="submit"
          size="sm"
          variant="defaultInverted"
          disabled={!name.trim() || create.isPending}
          loading={create.isPending}
        >
          {t('pinterest.create.submit')}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          {t('pinterest.create.cancel')}
        </Button>
      </div>
    </form>
  )
}
