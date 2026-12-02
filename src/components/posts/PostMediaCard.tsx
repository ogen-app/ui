import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CaretDownIcon,
  FileArrowUpIcon,
  FilePdfIcon,
  ImageBrokenIcon,
  PlayCircleIcon,
  TrashIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { HugeiconsIcon } from '@hugeicons/react'
import { Image02Icon, PlusSignIcon } from '@hugeicons/core-free-icons'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu.tsx'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip.tsx'
import { toast } from '@/stores/toastStore.ts'
import { isSubmitted } from '@/lib/postStatusMachine.ts'
import { cn } from '@/lib'
import { formatBytes } from '@/lib/platformMedia.ts'
import { UpgradeDialog } from '@/components/entitlements/UpgradeDialog.tsx'
import { useUpgradeGate } from '@/components/entitlements/useUpgradeGate.ts'
import { formatTimecode } from '@/lib/platformVideo.ts'
import {
  acceptAttribute,
  checkFile,
  describeConstraints,
  mediaNoun,
  type MediaPolicy,
} from '@/lib/postMedia.ts'
import {
  attachmentDisplayUrl,
  attachmentKind,
  type PostAttachmentWithValidation,
} from '@/types/attachments.ts'
import { bankAttachErrorMessage } from '@/lib/bankAttachError.ts'
import type {
  AttachResult,
  BankImage,
  PendingUpload,
  UploadResult,
} from '@/hooks/usePostAttachments.ts'
import { AddFromAssetsModal } from './AddFromAssetsModal.tsx'
import { AltTextControl } from './AltTextControl.tsx'
import type { Post } from '@/types/posts.ts'

/**
 * A tile that adds a file: the shape of the tile it makes, dashed and on no
 * surface of its own — what every "make a new one" looks like (`NewCard`).
 */
const NEW_TILE =
  'flex size-32 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-border bg-transparent text-tertiary-foreground transition-colors hover:border-tertiary-foreground hover:text-primary-foreground'

/**
 * The posts of a thread, when this post publishes as one (CON-196).
 *
 * A thread's ceilings are per post, and so is its media — which is the only
 * part of a thread the body cannot express. So this is where it is said: every
 * thumbnail gains one control naming the post it rides.
 */
export type ThreadMediaTargets = {
  /** The first few words of each post, in order. Empty string is allowed. */
  excerpts: string[]
  /** Which post carries this file, 0-based. */
  indexFor: (attachmentId: string) => number
  assign: (attachmentId: string, index: number) => void
}

type Props = {
  post: Post
  attachments: PostAttachmentWithValidation[]
  pending: PendingUpload[]
  policy: MediaPolicy
  upload: (files: File[]) => Promise<UploadResult>
  attachFromAssets: (images: BankImage[]) => Promise<AttachResult>
  /** Content-bank images this tab has attached, still on the post. */
  attachedAssetIds: ReadonlySet<string>
  remove: (attachmentId: string) => Promise<void>
  reorder: (ordered: PostAttachmentWithValidation[]) => void
  /** Saves an image's alt text; rejects when the save fails. */
  describe: (attachmentId: string, altText: string) => Promise<unknown>
  /** Absent for every post that is not a thread, which is nearly all of them. */
  thread?: ThreadMediaTargets
}

/**
 * The post's attachments, below the copy. Deliberately outside BlockNote:
 * these are platform media (what actually publishes), not illustrations
 * inside the body text, and the editor's image block stays disabled.
 *
 * Changing the post type never touches what's attached — a carousel turned
 * text post keeps its images, marked as not publishing, so the user decides
 * whether to delete them. The card only disappears when there is nothing to
 * show and nothing to add.
 */
export function PostMediaCard({
  post,
  attachments,
  pending,
  policy,
  upload,
  attachFromAssets,
  attachedAssetIds,
  remove,
  reorder,
  describe,
  thread,
}: Props) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [choosingAssets, setChoosingAssets] = useState(false)
  const storage = useUpgradeGate('media_storage_bytes')

  // Attachments freeze once a copy of the post exists outside Ogen, so the
  // card becomes a read-only record (CON-251). `published` was always frozen —
  // the server rejects those mutations with a 409 — and `scheduled` joins it
  // for the reason the date and the account already lock there: Zernio holds
  // the submission, so removing an image here would change what the card shows
  // and not what publishes.
  const frozen = isSubmitted(post.status)
  // On a thread `policy.max` is what *one post* takes, so it is not a ceiling
  // on the card: a four-image cap across five posts is twenty files. The cap
  // still holds where it means something — per post, on the thread's own row
  // in the pre-publish bar.
  const totalMax = thread ? null : policy.max
  // What already holds a place against the cap: the files on the post and
  // every one still on its way — queued, in flight, or landed but not yet
  // listed (`pending` covers all three). Counting only the first let a pick
  // made during an upload overrun the type's cap.
  const occupied = attachments.length + pending.length
  const room = totalMax === null ? null : Math.max(0, totalMax - occupied)
  const canAdd = !frozen && policy.accepts && (room === null || room > 0)

  if (
    attachments.length === 0 &&
    pending.length === 0 &&
    (!policy.accepts || frozen)
  ) {
    return null
  }

  // Without a platform the policy is a guess — `mediaPolicy` falls back to
  // "accepts everything" so an unconfigured post isn't blocked, which means
  // the dropzone would be advertising limits nobody has agreed to. So the
  // card offers the one thing that is certainly true (you may attach
  // something) and stays shut until asked. Once open it stays open: a card
  // that closed itself again would look like the upload had failed.
  const collapsed =
    !post.platform_id &&
    !revealed &&
    attachments.length === 0 &&
    pending.length === 0

  const handleFiles = async (files: File[]) => {
    const accepted: File[] = []
    for (const file of files) {
      const verdict = checkFile(file, policy)
      if (verdict.ok) {
        accepted.push(file)
      } else {
        toast.error('File skipped', { description: verdict.reason })
      }
    }
    if (accepted.length === 0) return
    const within = accepted.slice(0, room ?? accepted.length)
    if (within.length < accepted.length) {
      toast.warning(`Only ${policy.max} files fit on this post type`, {
        description: `${accepted.length - within.length} file(s) were not uploaded.`,
      })
    }
    if (within.length === 0) return
    const { errors } = await upload(within)
    for (const error of errors) {
      toast.error('Upload failed', { description: error })
    }
  }

  // Nothing to check client-side, unlike a file: the picker lists images
  // only and stops at the cap, and the server applies the platform's rules to
  // the copy exactly as it would to an upload.
  const handleAssets = async (images: BankImage[]) => {
    const { failures } = await attachFromAssets(images)
    for (const failure of failures) {
      toast.error(
        t('posts.media.fromAssets.failedToast', { title: failure.title }),
        { description: bankAttachErrorMessage(t, failure.error) },
      )
    }
  }

  // The bank holds images only as far as this goes — the endpoint copies an
  // `IMG` asset and refuses anything else — so a post type that takes no
  // images is not offered it.
  const canAddFromAssets =
    canAdd && !collapsed && policy.kinds.includes('image')

  const moveTo = (from: number, to: number) => {
    if (to < 0 || to >= attachments.length || from === to) return
    const next = [...attachments]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    reorder(next)
  }

  return (
    <Card
      title="Media"
      qualifier={
        attachments.length > 0
          ? // Only against a cap the post type can actually reach — a text
            // post caps at 0, and "2 / 0" reads as a broken counter. A thread
            // reaches none: its cap is per post of the chain.
            `${attachments.length}${policy.accepts && totalMax !== null ? ` / ${totalMax}` : ''}`
          : undefined
      }
      // The header's button, as on the first comment's card: the one way in
      // whether the card is shut or open. It opens the picker, and opens the
      // card with it. The tiles below stay for dropping files on.
      action={
        canAdd
          ? {
              label: t('posts.media.add'),
              icon: PlusSignIcon,
              onClick: () => {
                storage.intent(() => {
                  setRevealed(true)
                  inputRef.current?.click()
                })()
              },
            }
          : undefined
      }
    >
      {thread && policy.accepts && (
        <p className="text-xs text-tertiary-foreground">
          {t('posts.sequence.mediaPerPost')}
        </p>
      )}

      {!policy.accepts && attachments.length > 0 && (
        <Notice>
          This post type publishes without media. These files stay attached —
          remove them, or pick a post type that uses them.
        </Notice>
      )}
      {policy.videoUnsupported && (
        <Notice>
          This post type needs video, which this platform doesn&apos;t publish.
        </Notice>
      )}

      <div
        onDragOver={(e) => {
          if (!canAdd) return
          e.preventDefault()
          // Reordering drags carry no files; only a file drag arms the zone.
          if (dragIndex === null) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          if (!canAdd) return
          e.preventDefault()
          setDragging(false)
          const files = Array.from(e.dataTransfer.files)
          if (files.length) void handleFiles(files)
        }}
        className={cn(
          // `items-start` because a thread's tiles carry a picker under them
          // and the add-media tile must not stretch to match.
          'flex flex-wrap items-start gap-3 transition-colors',
          dragging && 'bg-tertiary',
        )}
      >
        {attachments.map((att, index) => (
          // The picker sits under the tile rather than on it: the tile's four
          // corners are already spoken for (order, warning, size, delete), and
          // this is the one control that has to read as a word rather than an
          // icon — "which post carries this" is not guessable from a glyph.
          <div key={att.id} className="flex flex-col gap-1">
            <MediaTile
              attachment={att}
              index={index}
              total={attachments.length}
              frozen={frozen}
              dropTarget={
                overIndex === index && dragIndex !== null && dragIndex !== index
              }
              onDragStart={() => setDragIndex(index)}
              onDragEnter={() => dragIndex !== null && setOverIndex(index)}
              onDragEnd={() => {
                setDragIndex(null)
                setOverIndex(null)
              }}
              onDrop={() => {
                if (dragIndex !== null) moveTo(dragIndex, index)
                setDragIndex(null)
                setOverIndex(null)
              }}
              onMove={(to) => moveTo(index, to)}
              onRemove={async () => {
                // The toast is the mutation's `errorTitle`; this only stops the
                // rejection escaping as an unhandled promise.
                await remove(att.id).catch(() => {})
              }}
            />
            {/* Images only, and not on a platform that publishes none: a field
                whose text goes nowhere would let the author think they had
                done the accessible thing. */}
            {attachmentKind(att.mime_type) === 'image' &&
              policy.altTextMax !== 0 && (
                <AltTextControl
                  attachment={att}
                  limit={policy.altTextMax}
                  frozen={frozen}
                  onSave={(altText) => describe(att.id, altText)}
                />
              )}
            {thread && !frozen && (
              <ThreadPostPicker attachmentId={att.id} thread={thread} />
            )}
          </div>
        ))}

        {pending.map((p) => (
          <div
            key={p.key}
            className="flex size-32 flex-col items-center justify-center gap-2 bg-tertiary px-2 text-center"
          >
            <FileArrowUpIcon className="size-5 text-tertiary-foreground" />
            <span className="w-full truncate text-xs text-tertiary-foreground">
              {p.name}
            </span>
            <span className="h-[2px] w-20 bg-quaternary">
              {/* A copy from the bank moves no bytes through the browser, so
                  there is no fraction to draw — only that it is under way. */}
              {p.percent === null ? (
                <span className="block h-full w-full animate-pulse bg-foreground" />
              ) : (
                <span
                  className="block h-full bg-foreground transition-[width]"
                  style={{ width: `${p.percent}%` }}
                />
              )}
            </span>
          </div>
        ))}

        {/* While collapsed the surrounding flex row renders empty, which
            costs nothing — this tile is the only thing in it. */}
        {canAdd && !collapsed && (
          <button
            type="button"
            // The gate is wrapped inside the handler rather than around it:
            // built during render, the closure reads `inputRef.current` where
            // the compiler cannot see that it only ever runs on a click.
            onClick={() => {
              storage.intent(() => inputRef.current?.click())()
            }}
            // What fits is said on the way in rather than on the card: the
            // limits matter at the moment a file is picked, and a refused one
            // is told why in its toast. With no platform there are none to
            // state — they would be the fallback policy's, not a platform's.
            title={post.platform_id ? describeConstraints(policy) : undefined}
            className={NEW_TILE}
          >
            <HugeiconsIcon
              icon={PlusSignIcon}
              size={20}
              strokeWidth={1.5}
              aria-hidden
            />
            <span className="text-xs">
              {attachments.length === 0
                ? t('posts.media.add')
                : t('posts.media.addMore')}
            </span>
          </button>
        )}

        {/* Beside the file tile rather than inside a menu on it: the two are
            the two places media comes from, and a second click to discover
            the bank is how the bank stays undiscovered. Gated on storage like
            the file tile — the copy is counted against the same allowance. */}
        {canAddFromAssets && (
          <button
            type="button"
            onClick={() => {
              storage.intent(() => setChoosingAssets(true))()
            }}
            className={NEW_TILE}
          >
            <HugeiconsIcon
              icon={Image02Icon}
              size={20}
              strokeWidth={1.5}
              aria-hidden
            />
            <span className="text-xs">{t('posts.media.fromAssets.tile')}</span>
          </button>
        )}
      </div>

      {policy.accepts && policy.required && attachments.length < policy.min && (
        <p className="text-xs text-warning">
          {policy.min === 1
            ? `This post type needs ${mediaNoun(policy)} before it can be published.`
            : `This post type needs at least ${policy.min} ${mediaNoun(policy, true)} before it can be published.`}
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={acceptAttribute(policy)}
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          if (files.length) void handleFiles(files)
          e.target.value = ''
        }}
      />

      {/* Answered before the picker opens rather than after the file is chosen:
          a workspace out of storage should not be asked which file to send. */}
      <UpgradeDialog gate={storage} />

      {choosingAssets && (
        <AddFromAssetsModal
          campaignId={post.campaign_id}
          room={room}
          attachedAssetIds={attachedAssetIds}
          onAdd={(images) => void handleAssets(images)}
          onClose={() => setChoosingAssets(false)}
        />
      )}
    </Card>
  )
}

/**
 * Which post of the thread this file rides — the one thing about a thread that
 * cannot be said in the body, so it is said here (CON-196).
 *
 * A radio group rather than a list of "move to" actions: the current post is
 * as much of the answer as the choice is, and on a thumbnail there is no room
 * to show it twice.
 */
function ThreadPostPicker({
  attachmentId,
  thread,
}: {
  attachmentId: string
  thread: ThreadMediaTargets
}) {
  const { t } = useTranslation()
  const current = thread.indexFor(attachmentId)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t('posts.sequence.mediaOnLabel', {
            position: current + 1,
          })}
          className={cn(
            'flex w-32 items-center justify-between gap-1 px-1.5 py-1 cursor-pointer',
            'bg-tertiary hover:bg-quaternary text-xs text-tertiary-foreground',
          )}
        >
          <span className="truncate">
            {t('posts.sequence.mediaOn', { position: current + 1 })}
          </span>
          <CaretDownIcon className="size-3 shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-w-72">
        <DropdownMenuRadioGroup
          value={String(current)}
          onValueChange={(value) => thread.assign(attachmentId, Number(value))}
        >
          {thread.excerpts.map((excerpt, i) => (
            <DropdownMenuRadioItem key={i} value={String(i)}>
              <span className="shrink-0">
                {t('posts.sequence.mediaOn', { position: i + 1 })}
              </span>
              {/* The excerpt is the post's own words, not copy of ours — it is
                  how you tell post 4 from post 5 without counting paragraphs
                  back in the editor. */}
              {excerpt && (
                <span className="truncate text-tertiary-foreground">
                  {excerpt}
                </span>
              )}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

type TileProps = {
  attachment: PostAttachmentWithValidation
  index: number
  total: number
  frozen: boolean
  dropTarget: boolean
  onDragStart: () => void
  onDragEnter: () => void
  onDragEnd: () => void
  onDrop: () => void
  onMove: (to: number) => void
  onRemove: () => void
}

function MediaTile({
  attachment,
  index,
  total,
  frozen,
  dropTarget,
  onDragStart,
  onDragEnter,
  onDragEnd,
  onDrop,
  onMove,
  onRemove,
}: TileProps) {
  const { t } = useTranslation()
  const kind = attachmentKind(attachment.mime_type)
  const issues = attachment.platform_validation ?? []
  // A 128px tile: the display copy, never the original — unless the image is
  // animated, whose copy is a still.
  const src = attachmentDisplayUrl(attachment)

  return (
    <div
      draggable={!frozen}
      onDragStart={onDragStart}
      onDragEnter={onDragEnter}
      onDragOver={(e) => e.preventDefault()}
      onDragEnd={onDragEnd}
      onDrop={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onDrop()
      }}
      // Alt+arrows reorder from the keyboard — the drag handle alone would
      // leave ordering mouse-only.
      onKeyDown={(e) => {
        if (frozen || !e.altKey) return
        if (e.key === 'ArrowLeft') {
          e.preventDefault()
          onMove(index - 1)
        } else if (e.key === 'ArrowRight') {
          e.preventDefault()
          onMove(index + 1)
        }
      }}
      tabIndex={0}
      role="group"
      aria-label={t(
        frozen ? 'posts.media.tile.label' : 'posts.media.tile.labelMovable',
        { index: index + 1, total },
      )}
      className={cn(
        'group relative size-32 bg-tertiary outline-none',
        !frozen && 'cursor-grab active:cursor-grabbing',
        'focus-visible:ring-2 focus-visible:ring-foreground',
        dropTarget && 'ring-2 ring-foreground',
      )}
    >
      {src ? (
        <>
          <img
            src={src}
            alt={kind === 'image' ? attachment.alt_text : ''}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
            draggable={false}
          />
          {/* The poster is a still — without this the tile is
              indistinguishable from an image attachment. */}
          {kind === 'video' && (
            <PlayCircleIcon
              weight="fill"
              className="pointer-events-none absolute inset-0 m-auto size-8 text-primary/90"
            />
          )}
        </>
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-1 text-tertiary-foreground">
          {kind === 'pdf' ? (
            <FilePdfIcon className="size-6" />
          ) : kind === 'video' ? (
            <PlayCircleIcon className="size-6" />
          ) : (
            <ImageBrokenIcon className="size-6" />
          )}
          <span className="text-xs">
            {kind === 'pdf'
              ? attachment.page_count
                ? t('posts.media.tile.pages', { count: attachment.page_count })
                : t('posts.media.tile.pagesUnknown')
              : kind === 'video'
                ? t('posts.media.tile.video')
                : t('posts.media.tile.noPreview')}
          </span>
        </div>
      )}

      <span className="absolute left-1 top-1 bg-primary/90 px-1 text-xs text-tertiary-foreground">
        {index + 1}
      </span>

      {issues.length > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="absolute right-1 top-1 bg-primary/90 p-0.5">
              <WarningCircleIcon
                weight="fill"
                className="size-4 text-warning"
              />
            </span>
          </TooltipTrigger>
          <TooltipContent>
            <ul className="flex flex-col gap-1">
              {issues.map((issue, i) => (
                <li key={i}>{issue.message}</li>
              ))}
            </ul>
          </TooltipContent>
        </Tooltip>
      )}

      <span className="absolute inset-x-0 bottom-0 truncate bg-primary/90 px-1 py-0.5 text-xs text-tertiary-foreground">
        {kind === 'pdf'
          ? `PDF · ${formatBytes(attachment.size_bytes)}`
          : kind === 'video'
            ? videoTileLabel(attachment)
            : `${attachment.width}×${attachment.height} · ${formatBytes(attachment.size_bytes)}`}
      </span>

      {!frozen && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={t('posts.media.tile.remove')}
          className="absolute right-1 bottom-6 hidden bg-primary/90 p-1 cursor-pointer group-hover:block group-focus-within:block"
        >
          <TrashIcon className="size-4 text-destructive" />
        </button>
      )}
    </div>
  )
}

/**
 * "1:04 · 1920×1080 · 24.6 MB", dropping whatever the probe didn't fill in.
 *
 * `duration_ms: 0` and `width: 0` mean video-service was unreachable at
 * finalize, not a zero-length or zero-pixel file — so they are omitted rather
 * than rendered as "0:00", which would read as a broken upload.
 */
function videoTileLabel(attachment: PostAttachmentWithValidation): string {
  const parts: string[] = []
  if (attachment.duration_ms > 0)
    parts.push(formatTimecode(attachment.duration_ms))
  if (attachment.width > 0 && attachment.height > 0) {
    parts.push(`${attachment.width}×${attachment.height}`)
  }
  parts.push(formatBytes(attachment.size_bytes))
  return parts.join(' · ')
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-xs text-warning">
      <WarningCircleIcon weight="fill" className="mt-0.5 size-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  )
}
