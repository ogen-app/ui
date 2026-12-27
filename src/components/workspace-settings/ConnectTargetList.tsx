import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { BoardMark } from '@/components/pinterest/BoardPicker'
import { cn } from '@/lib'
import { isSecretBoard } from '@/lib/pinterest'
import type { PlatformInfo } from '@/lib/platformDictionary'
import type { ConnectTarget } from '@/types/integrations'

/**
 * The pages, profiles or boards a sign-in reached, one radio row each — the
 * list both pickers draw: the signed-in one in Settings (CON-217) and a
 * connect link's public one (CON-616).
 *
 * A row the caller names in `unavailable` is drawn but can't be chosen, with
 * its reason in place of its handle: on a link's picker, a page the workspace
 * already has.
 */
export function ConnectTargetList({
  options,
  platform,
  platformName,
  chosen,
  onChoose,
  unavailable,
}: {
  options: ConnectTarget[]
  platform?: PlatformInfo
  platformName: string
  chosen: string | null
  onChoose: (id: string) => void
  /** Why a target can't be chosen, by id. */
  unavailable?: ReadonlyMap<string, string>
}) {
  return (
    <ul className="flex flex-col gap-2">
      {options.map((option) => (
        <li key={option.id} className="min-w-0">
          {option.kind === 'board' ? (
            <BoardTargetRow
              target={option}
              selected={chosen === option.id}
              onSelect={() => onChoose(option.id)}
              unavailable={unavailable?.get(option.id)}
            />
          ) : (
            <TargetRow
              target={option}
              platformName={platformName}
              platform={platform}
              selected={chosen === option.id}
              onSelect={() => onChoose(option.id)}
              unavailable={unavailable?.get(option.id)}
            />
          )}
        </li>
      ))}
    </ul>
  )
}

/**
 * One selectable target.
 *
 * A native radio, visually hidden but doing all the work: arrow-key movement
 * within the group, one tab stop for the whole set, and the checked state
 * announced without a single aria attribute of our own. The row is the label,
 * so the entire card is the click target rather than a dot beside it.
 */
function TargetRow({
  target,
  platform,
  platformName,
  selected,
  onSelect,
  unavailable,
}: {
  target: ConnectTarget
  platform?: PlatformInfo
  platformName: string
  selected: boolean
  onSelect: () => void
  unavailable?: string
}) {
  const { t } = useTranslation()
  const kind = kindLabel(target.kind, t)
  return (
    <label
      className={cn(
        'block min-w-0',
        unavailable ? 'cursor-not-allowed' : 'cursor-pointer',
      )}
    >
      <input
        type="radio"
        name="connect-target"
        value={target.id}
        checked={selected}
        disabled={!!unavailable}
        onChange={onSelect}
        className="peer sr-only"
      />
      <div
        className={cn(
          'flex items-center gap-3 rounded-md border border-border bg-primary px-4 py-3 min-w-0',
          'peer-checked:border-accent peer-checked:bg-secondary',
          'peer-focus-visible:outline-2 peer-focus-visible:outline-ring',
          unavailable ? 'opacity-50' : 'transition-colors hover:bg-secondary',
        )}
      >
        <AccountAvatar
          src={target.avatarUrl}
          name={target.name}
          platform={platform}
          size="md"
        />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium">{target.name}</span>
          <span className="flex min-w-0 items-center gap-2 text-xs text-tertiary-foreground">
            {kind && (
              <span className="shrink-0 rounded-sm bg-tertiary px-1.5 py-0.5">
                {kind}
              </span>
            )}
            {/* Why it can't be picked, where its handle would be (board 6A). */}
            {unavailable ? (
              <span className="truncate">{unavailable}</span>
            ) : (
              target.username && (
                <span className="truncate">@{target.username}</span>
              )
            )}
          </span>
        </div>
        <span className="sr-only">{platformName}</span>
      </div>
    </label>
  )
}

/**
 * One of the account's boards: its letter, its name, and who can see it —
 * a secret board tagged, as Pinterest marks one. The radio is the row's own,
 * as on `TargetRow`, and so is the way an unavailable one is drawn.
 */
function BoardTargetRow({
  target,
  selected,
  onSelect,
  unavailable,
}: {
  target: ConnectTarget
  selected: boolean
  onSelect: () => void
  unavailable?: string
}) {
  const { t } = useTranslation()
  const secret = isSecretBoard(target.privacy)
  return (
    <label
      className={cn(
        'block min-w-0',
        unavailable ? 'cursor-not-allowed' : 'cursor-pointer',
      )}
    >
      <input
        type="radio"
        name="connect-target"
        value={target.id}
        checked={selected}
        disabled={!!unavailable}
        onChange={onSelect}
        className="peer sr-only"
      />
      <div
        className={cn(
          'flex items-center gap-3 rounded-md border border-border bg-primary px-4 py-3 min-w-0',
          'peer-checked:border-accent peer-checked:bg-secondary',
          'peer-focus-visible:outline-2 peer-focus-visible:outline-ring',
          unavailable ? 'opacity-50' : 'transition-colors hover:bg-secondary',
        )}
      >
        <BoardMark name={target.name} className="size-8 text-sm" />
        <div className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-medium">{target.name}</span>
            {secret && (
              <span className="shrink-0 rounded-sm bg-tertiary px-1.5 py-0.5 text-xs text-tertiary-foreground">
                {t('pinterest.connect.secret')}
              </span>
            )}
          </span>
          <span className="truncate text-xs text-tertiary-foreground">
            {unavailable ??
              (secret
                ? t('pinterest.connect.secretLine')
                : target.description?.trim() || t('pinterest.connect.public'))}
          </span>
        </div>
      </div>
    </label>
  )
}

/**
 * `kind` in words. Absent when the backend couldn't classify the target — a
 * missing badge says less than a wrong one.
 */
function kindLabel(kind: ConnectTarget['kind'], t: TFunction): string | null {
  switch (kind) {
    case 'organization':
      return t('workspaceSettings.connect.picker.kind.organization')
    case 'page':
      return t('workspaceSettings.connect.picker.kind.page')
    case 'personal':
      return t('workspaceSettings.connect.picker.kind.personal')
    default:
      return null
  }
}
