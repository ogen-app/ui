import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import {
  ArrowUUpLeftIcon,
  CaretLeftIcon,
  ClockCounterClockwiseIcon,
  DotsThreeVerticalIcon,
  EyeIcon,
  FloppyDiskIcon,
  PlusIcon,
  SparkleIcon,
  TrashIcon,
  UserIcon,
} from '@phosphor-icons/react'
import { RailPanel } from '@/components/page-primitives/RailPanel'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/ui/status-badge'
import { useFeatureFlag } from '@/config/featureFlags'
import { isSubmitted } from '@/lib/postStatusMachine'
import { usePostVersions } from '@/hooks/usePostVersions'
import type { PostVersion } from '@/services/api/posts'
import type { Post } from '@/types/posts'
import { formatNumber } from '@/lib/intl'
import { relativeTime } from '@/lib/relativeTime'
import { cn } from '@/lib'

type Props = {
  doc: Post
  onClose?: () => void
}

/**
 * What the list shows. The live document is always the first entry, because
 * the post always has *some* current text — a post with no snapshots yet has a
 * history of one, not an empty state.
 *
 * When the newest snapshot still matches the live text, the two are the same
 * thing and collapse into one row. When they don't, the live entry stands on
 * its own and says so: marking a stale snapshot "Current" would name the wrong
 * text as the post's.
 */
type Entry =
  | { kind: 'live'; content: string; saved: PostVersion | null }
  | { kind: 'saved'; version: PostVersion }

/**
 * The UI names a snapshot "Version 3", never "v3" — including inside notes the
 * server wrote. `post_actions/restore` stamps `"Restored from v3"`, which is
 * the same reference in the same list under a different name; the front end
 * owns how these read, so it is renamed on the way in rather than left to two
 * spellings sitting one row apart.
 */
function versionNote(t: TFunction, version: PostVersion): string {
  if (version.creator === 'system') {
    const key = SYSTEM_NOTE_KEY[version.note]
    if (key) return t(key)
  }
  const from = /^Restored from v(\d+)$/.exec(version.note)
  if (from) return t('posts.versions.restoredFrom', { n: from[1] })
  return version.note.replace(/\bv(\d+)\b/g, (_, n: string) =>
    t('posts.versions.inNote', { n }),
  )
}

/**
 * The notes the server stamps on its own snapshots (`models.PostVersionNote*`
 * in the Go backend), mapped to their catalogue entries so they read in the
 * user's language. Matched exactly and only on `system` snapshots — a person
 * who types "Published" as their own note keeps their words. A system note
 * missing from here falls back to the server's English rather than to nothing.
 */
const SYSTEM_NOTE_KEY: Record<
  string,
  | 'posts.versions.systemNote.markedReady'
  | 'posts.versions.systemNote.submitted'
  | 'posts.versions.systemNote.published'
> = {
  'Marked ready for publish': 'posts.versions.systemNote.markedReady',
  'Submitted for scheduled publishing': 'posts.versions.systemNote.submitted',
  Published: 'posts.versions.systemNote.published',
}

function buildEntries(doc: Post, versions: PostVersion[]): Entry[] {
  const [head, ...rest] = versions
  const headIsLive = head?.content === doc.content
  return [
    { kind: 'live', content: doc.content, saved: headIsLive ? head : null },
    ...(headIsLive ? rest : versions).map((v): Entry => ({
      kind: 'saved',
      version: v,
    })),
  ]
}

/**
 * A post's version history (CON-168): every saved snapshot, a read-only look
 * at any of them, and the writes — snapshot, roll back, discard.
 *
 * Reading a version never touches the post. That is why the reader lives
 * inside the panel rather than in the editor: the editor keeps showing the
 * live document throughout, so there is no state where the user is looking at
 * old text in the place they normally type.
 *
 * "Restore" and not "make current", because the server doesn't move a pointer
 * — it copies the chosen text into a new version on top. Nothing is
 * overwritten, which the copy has to say, or rolling back reads as destroying
 * whatever came after.
 *
 * On a submitted post the panel keeps every read and loses every write
 * (CON-251). Restore is the important one: it writes the chosen text back into
 * the post, so on a published post it would rewrite the record of what went
 * out — worse than creating a snapshot, and easy to miss because it reads as
 * navigation rather than as an edit.
 */
export function PostVersionsPanel({ doc, onClose }: Props) {
  const { t } = useTranslation()
  const {
    versions,
    loading,
    save,
    saving,
    restore,
    restoring,
    remove,
    removing,
  } = usePostVersions(doc.id)
  const deleteEnabled = useFeatureFlag('post-version-delete')
  const [viewing, setViewing] = useState<Entry | null>(null)
  const locked = isSubmitted(doc.status)
  // Discarding a snapshot of a submitted post throws away part of the record
  // of what went out, so the lock outranks the flag.
  const canDelete = deleteEnabled && !locked

  // The panel outlives the post — the sidebar keeps it mounted across
  // navigation — so an entry being read must not survive into another post's
  // history, where its number would name a different snapshot.
  useEffect(() => setViewing(null), [doc.id])

  if (viewing) {
    return (
      <VersionReader
        entry={viewing}
        onBack={() => setViewing(null)}
        onRestore={
          viewing.kind === 'saved' && !locked
            ? // `.catch` because the mutations rethrow after their own error
              // toast — the chain only sequences the success side (leave the
              // reader once the restore is in), and a failure should keep the
              // reader open, not surface as an unhandled rejection.
              () =>
                void restore(viewing.version.version_number)
                  .then(() => setViewing(null))
                  .catch(() => {})
            : undefined
        }
        restoring={restoring}
        onClose={onClose}
      />
    )
  }

  const entries = buildEntries(doc, versions)

  return (
    <RailPanel
      title={t('posts.versions.title')}
      titleAdornment={
        <span className="text-sm text-tertiary-foreground">
          {formatNumber(entries.length)}
        </span>
      }
      onClose={onClose}
      className="h-full"
      bodyClassName="flex-1"
      // No footer at all on a submitted post, rather than a disabled button:
      // there is nothing to snapshot that the post has not already become.
      footer={
        locked ? undefined : <SaveVersionForm onSave={save} saving={saving} />
      }
    >
      {loading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-24 w-full shrink-0" />
          <Skeleton className="h-24 w-full shrink-0" />
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {entries.map((entry) => (
            <EntryRow
              key={entry.kind === 'live' ? 'live' : entry.version.id}
              entry={entry}
              locked={locked}
              onView={() => setViewing(entry)}
              onRestore={
                entry.kind === 'saved' && !locked
                  ? () =>
                      void restore(entry.version.version_number).catch(() => {})
                  : undefined
              }
              restoring={restoring}
              onDelete={
                entry.kind === 'saved'
                  ? () => void remove(entry.version).catch(() => {})
                  : undefined
              }
              canDelete={canDelete}
              removing={removing}
            />
          ))}
        </ul>
      )}
    </RailPanel>
  )
}

const CREATOR_ICON = {
  user: UserIcon,
  assistant: SparkleIcon,
  system: ClockCounterClockwiseIcon,
} satisfies Record<PostVersion['creator'], unknown>

/**
 * Who took the snapshot — the assistant saves one before it rewrites, and
 * the server one at each lifecycle moment it keeps a record of. Those are not
 * "You": the author marked the post ready, but Ogen chose to keep the copy,
 * and the note beside the mark says which moment it was.
 */
function CreatorMark({ creator }: { creator: PostVersion['creator'] }) {
  const { t } = useTranslation()
  const known = creator in CREATOR_ICON ? creator : 'user'
  const Icon = CREATOR_ICON[known]
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-tertiary-foreground">
      <Icon className="size-3.5" weight="regular" aria-hidden />
      {t(`posts.versions.creator.${known}`)}
    </span>
  )
}

function EntryRow({
  entry,
  locked,
  onView,
  onRestore,
  restoring,
  onDelete,
  canDelete,
  removing,
}: {
  entry: Entry
  /** The post is submitted, which changes what the live row *is*. */
  locked: boolean
  onView: () => void
  /** Absent on the live entry — it is already the post's text. */
  onRestore?: () => void
  restoring: boolean
  /** Absent on the live entry — there is no snapshot to discard. */
  onDelete?: () => void
  /** `post-version-delete`, read once by the panel rather than per row. */
  canDelete: boolean
  removing: boolean
}) {
  const { t } = useTranslation()
  const [confirming, setConfirming] = useState(false)
  const live = entry.kind === 'live'
  // The live row borrows the matching snapshot's identity when there is one,
  // so "Current" and "v4" stay the same row rather than two claiming the text.
  const version = live ? entry.saved : entry.version

  return (
    <li
      className={cn(
        'flex flex-col gap-2 border px-3 py-3 min-w-0',
        // Lighter than `border-foreground`: the accent only has to separate one
        // row from the ones around it, and full black reads as a selection.
        live ? 'border-tertiary-foreground' : 'border-border',
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-sm font-medium shrink-0">
          {version
            ? t('posts.versions.number', { n: version.version_number })
            : locked
              ? t('posts.versions.liveSubmitted')
              : t('posts.versions.liveDraft')}
        </span>
        {live && (
          <StatusBadge
            tone="positive"
            label={t('posts.versions.current')}
            className="shrink-0"
          />
        )}
        <span className="ml-auto shrink-0 text-xs text-tertiary-foreground">
          {version
            ? relativeTime(version.created_at)
            : locked
              ? null
              : t('posts.versions.liveDraftTime')}
        </span>
        {/* The whole column disappears with the flag: with nothing to put in
            it, the spacer would only push the timestamp off the right edge. */}
        {!canDelete ? null : onDelete ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="xsIcon"
                className="shrink-0"
                aria-label={t('posts.versions.more', {
                  n: entry.kind === 'saved' ? entry.version.version_number : '',
                })}
              >
                <DotsThreeVerticalIcon weight="regular" className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => setConfirming(true)}
              >
                <TrashIcon />
                <span>{t('posts.versions.deleteThis')}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          // Holds the column so the live row's timestamp lines up with the
          // ones below it, which sit left of a menu button.
          <span className="size-4 shrink-0" aria-hidden />
        )}
      </div>

      <div className="flex items-center gap-2 min-w-0">
        {version ? (
          <CreatorMark creator={version.creator} />
        ) : (
          <span className="shrink-0 text-xs text-tertiary-foreground">
            {/* "yet" promises a snapshot that is coming. On a submitted post
                none is — the server does not write one at publish (CON-253) —
                so the two states are worded apart. */}
            {locked
              ? t('posts.versions.liveSubmittedNote')
              : t('posts.versions.liveDraftNote')}
          </span>
        )}
        {version?.note && (
          <span
            className="truncate text-xs text-secondary-foreground"
            title={versionNote(t, version)}
          >
            · {versionNote(t, version)}
          </span>
        )}
      </div>

      {confirming ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-secondary-foreground">
            {t('posts.versions.deleteConfirm')}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="destructiveInverted"
              size="sm"
              disabled={removing}
              loading={removing}
              onClick={() => onDelete?.()}
            >
              {t('posts.versions.deleteVersion')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirming(false)}
            >
              {t('common.cancel')}
            </Button>
          </div>
        </div>
      ) : (
        // `px-0`: a ghost button has no fill, so its horizontal padding is
        // invisible — all it does is indent the icon past the text column
        // above it. Spacing between the two comes from the gap instead.
        <div className="flex items-center gap-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="px-0"
            onClick={onView}
          >
            <EyeIcon />
            <span>{t('posts.versions.view')}</span>
          </Button>
          {onRestore && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="px-0"
              disabled={restoring}
              onClick={onRestore}
            >
              <ArrowUUpLeftIcon />
              <span>{t('posts.versions.restoreShort')}</span>
            </Button>
          )}
        </div>
      )}
    </li>
  )
}

/**
 * One entry's text, read-only. The live post is untouched behind it — the back
 * arrow is the only way out, and nothing here writes until Restore.
 */
function VersionReader({
  entry,
  onBack,
  onRestore,
  restoring,
  onClose,
}: {
  entry: Entry
  onBack: () => void
  onRestore?: () => void
  restoring: boolean
  onClose?: () => void
}) {
  const { t } = useTranslation()
  const version = entry.kind === 'live' ? entry.saved : entry.version
  const content = entry.kind === 'live' ? entry.content : entry.version.content

  return (
    <RailPanel
      title={
        version
          ? t('posts.versions.number', { n: version.version_number })
          : t('posts.versions.currentDraft')
      }
      onClose={onClose}
      className="h-full"
      bodyClassName="flex-1"
      actions={
        <Button
          type="button"
          variant="ghost"
          size="smIcon"
          onClick={onBack}
          aria-label={t('posts.versions.back')}
        >
          <CaretLeftIcon className="size-5" />
        </Button>
      }
      footer={
        onRestore ? (
          <div className="flex flex-col gap-2">
            {/* Outline, like every other panel's main action: the default
                variant's fill is `bg-primary`, which is the panel's own
                background — it disappears in here. */}
            <Button
              type="button"
              variant="outline"
              className="w-full justify-center"
              disabled={restoring}
              loading={restoring}
              onClick={onRestore}
            >
              <ArrowUUpLeftIcon />
              <span>{t('posts.versions.restore')}</span>
            </Button>
            <p className="text-xs text-tertiary-foreground">
              {t('posts.versions.restoreHint')}
            </p>
          </div>
        ) : undefined
      }
    >
      <div className="flex items-center gap-2 min-w-0">
        {version ? (
          <>
            <CreatorMark creator={version.creator} />
            <span className="shrink-0 text-xs text-tertiary-foreground">
              · {relativeTime(version.created_at)}
            </span>
          </>
        ) : (
          <span className="shrink-0 text-xs text-tertiary-foreground">
            {t('posts.versions.liveNote')}
          </span>
        )}
        {version?.note && (
          <span
            className="truncate text-xs text-secondary-foreground"
            title={versionNote(t, version)}
          >
            · {versionNote(t, version)}
          </span>
        )}
      </div>
      {content.trim() === '' ? (
        <p className="text-sm text-tertiary-foreground">
          {t('posts.versions.empty')}
        </p>
      ) : (
        // Preserving the author's line breaks: this is the post as written, not
        // a rendering of it, and the editor below is plain text too.
        <p className="whitespace-pre-wrap break-words text-sm text-primary-foreground">
          {content}
        </p>
      )}
    </RailPanel>
  )
}

/**
 * Takes a snapshot of the post as it stands.
 *
 * Collapsed to a single action until asked for, because the note is the
 * optional half of this: an unlabelled version is still a version, and a text
 * field parked under the list all day reads as something to fill in before you
 * are allowed to save. Opening it is the same click either way.
 */
function SaveVersionForm({
  onSave,
  saving,
}: {
  onSave: (note: string) => Promise<void>
  saving: boolean
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')

  if (!open) {
    return (
      <Button
        type="button"
        variant="outline"
        className="w-full justify-center"
        onClick={() => setOpen(true)}
      >
        <PlusIcon />
        <span>{t('posts.versions.create')}</span>
      </Button>
    )
  }

  const close = () => {
    setOpen(false)
    setNote('')
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    // A failed save keeps the note in the field for a retry; the mutation
    // already toasts the failure, so the rejection is deliberately swallowed.
    void onSave(note.trim())
      .then(close)
      .catch(() => {})
  }

  return (
    <form className="flex items-center gap-2" onSubmit={submit}>
      <Button
        type="button"
        variant="ghost"
        size="defaultIcon"
        onClick={close}
        aria-label={t('common.cancel')}
      >
        <CaretLeftIcon className="size-5" />
      </Button>
      <Input
        autoFocus
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={t('posts.versions.notePlaceholder')}
        aria-label={t('posts.versions.noteLabel')}
        className="flex-1 min-w-0"
      />
      {/* Default size, not `sm`: the input beside it is h-10, and an h-8
          button next to it reads as a mistake rather than a hierarchy. */}
      <Button
        type="submit"
        variant="outline"
        disabled={saving}
        loading={saving}
      >
        <FloppyDiskIcon />
        <span>{t('common.save')}</span>
      </Button>
    </form>
  )
}
