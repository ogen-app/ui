import { useTranslation } from 'react-i18next'
import {
  ArrowClockwiseIcon,
  FileIcon,
  FilmStripIcon,
  XIcon,
} from '@phosphor-icons/react'
import { Dropzone } from '@/components/uploads/Dropzone'
import { formatBytes } from '@/lib/assetStatus'
import { cn } from '@/lib'
import type { FeedbackConfig } from '@/services/api/feedback'
import { counted as countedNumber, formatNumber } from '@/lib/intl'
import { refused, type UploadTile } from './useFeedbackUploads'

/**
 * The sheet's upload area (board 2A): a dashed zone while empty, a row of
 * tiles once files are in, and a compact line under them for more. Paste is
 * the sheet's (`FeedbackSheet`), so ⌘V works wherever the focus is in it.
 */
export function FeedbackUploads({
  config,
  tiles,
  full,
  disabled = false,
  onFiles,
  onRemove,
  onRetry,
}: {
  config: FeedbackConfig
  tiles: UploadTile[]
  full: boolean
  /** A send is running: nothing can be added. */
  disabled?: boolean
  onFiles: (files: File[]) => void
  onRemove: (key: string) => void
  onRetry: (key: string) => void
}) {
  const { t } = useTranslation()
  const accept = config.acceptedTypes.join(',')
  const hint = t('feedback.uploads.hint', {
    size: formatBytes(config.maxFileBytes),
    max: formatNumber(config.maxFiles),
  })
  const counted = tiles.filter((tile) => !refused(tile)).length

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-foreground">
        {t('feedback.uploads.label')}
      </p>
      {tiles.length === 0 ? (
        !disabled && (
          <Dropzone
            onFiles={onFiles}
            accept={accept}
            label={t('feedback.uploads.empty')}
            draggingLabel={(count) =>
              t('feedback.uploads.dragging', countedNumber(count))
            }
            hint={hint}
            className="rounded-lg py-6"
          />
        )
      ) : (
        <>
          <ul className="flex flex-wrap gap-2">
            {tiles.map((tile) => (
              <Tile
                key={tile.key}
                tile={tile}
                maxBytes={config.maxFileBytes}
                onRemove={() => onRemove(tile.key)}
                onRetry={() => onRetry(tile.key)}
              />
            ))}
          </ul>
          {counted < config.maxFiles && !disabled && (
            <Dropzone
              onFiles={onFiles}
              accept={accept}
              label={t('feedback.uploads.more', {
                count: formatNumber(counted),
                max: formatNumber(config.maxFiles),
              })}
              draggingLabel={(count) =>
                t('feedback.uploads.dragging', countedNumber(count))
              }
              className="rounded-lg py-3 [&>svg]:hidden"
            />
          )}
        </>
      )}
      {full && (
        <p role="status" className="text-xs text-warning">
          {t('feedback.uploads.full', { max: formatNumber(config.maxFiles) })}
        </p>
      )}
      {tiles.some((tile) => tile.problem === 'processing') && (
        <p role="status" className="text-xs text-negative">
          {t('feedback.uploads.processing', {
            name: tiles.find((tile) => tile.problem === 'processing')!.name,
          })}
        </p>
      )}
      <p className="text-xs text-tertiary-foreground">
        {t('feedback.uploads.privacy')}
      </p>
    </div>
  )
}

function Tile({
  tile,
  maxBytes,
  onRemove,
  onRetry,
}: {
  tile: UploadTile
  maxBytes: number
  onRemove: () => void
  onRetry: () => void
}) {
  const { t } = useTranslation()
  const failed = tile.state === 'failed'
  const reason =
    tile.problem === 'tooBig'
      ? t('feedback.uploads.tooBig', {
          size: formatBytes(tile.size),
          max: formatBytes(maxBytes),
        })
      : tile.problem === 'notSupported'
        ? t('feedback.uploads.notSupported')
        : tile.problem
          ? t('feedback.uploads.failed')
          : formatBytes(tile.size)
  const retryable =
    failed &&
    tile.file &&
    (tile.problem === 'processing' || tile.problem === 'failed')

  return (
    <li
      className={cn(
        'relative flex w-31 flex-col overflow-hidden rounded-lg border bg-secondary',
        failed ? 'border-negative' : 'border-quaternary',
      )}
    >
      <div className="flex h-18 items-center justify-center bg-tertiary">
        {tile.previewUrl && !failed ? (
          <img
            src={tile.previewUrl}
            alt=""
            className="size-full object-cover"
          />
        ) : tile.kind === 'video' ? (
          <FilmStripIcon className="size-6 text-tertiary-foreground" />
        ) : (
          <FileIcon className="size-6 text-tertiary-foreground" />
        )}
      </div>
      <div className="flex flex-col gap-0.5 px-2 py-1.5">
        <span className="truncate text-xs font-medium" title={tile.name}>
          {tile.name}
        </span>
        <span
          className={cn(
            'truncate text-xs',
            failed ? 'text-negative' : 'text-tertiary-foreground',
          )}
        >
          {reason}
        </span>
      </div>
      {tile.state === 'uploading' && (
        <div
          role="progressbar"
          aria-label={t('feedback.uploads.uploading', { name: tile.name })}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={tile.progress}
          className="h-1 w-full bg-quaternary"
        >
          <div
            className="h-full bg-accent transition-[width]"
            style={{ width: `${tile.progress}%` }}
          />
        </div>
      )}
      <div className="absolute right-1 top-1 flex gap-1">
        {retryable && (
          <button
            type="button"
            onClick={onRetry}
            aria-label={t('feedback.uploads.retryLabel', { name: tile.name })}
            title={t('feedback.uploads.retry')}
            className="flex size-6 items-center justify-center rounded-full bg-background/90 text-foreground outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowClockwiseIcon className="size-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={onRemove}
          aria-label={t('feedback.uploads.remove', { name: tile.name })}
          className="flex size-6 items-center justify-center rounded-full bg-background/90 text-foreground outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-ring"
        >
          <XIcon className="size-3.5" />
        </button>
      </div>
    </li>
  )
}
