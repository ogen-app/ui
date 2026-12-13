import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { UploadSimpleIcon } from '@phosphor-icons/react'
import { cn } from '@/lib'
import { uploadAccept } from '@/lib/assetStatus'

type Props = {
  onFiles: (files: File[]) => void
  className?: string
  /**
   * The line under the invitation — what can be dropped. Absent on the upload
   * modal, which states the limits in full beside it; the brand offer
   * (CON-400) has no room for those and names the formats instead.
   */
  hint?: string
  /** The file input's `accept`; the bank's types when absent. */
  accept?: string
  /** The invitation, when it says more than "browse" (feedback's paste). */
  label?: string
  /** What the zone says while files are dragged over it, by their count. */
  draggingLabel?: (count: number) => string
}

/**
 * Click-to-browse + native drag-and-drop target for the file types the bank
 * takes — .md, .pdf and images.
 *
 * Drawn as an outline rather than a filled slab: a dashed rectangle is the
 * shape every application uses for "put something here", and it reads as an
 * empty space waiting to be filled, which is what it is. A fill made it look
 * like a card that already held something.
 *
 * It no longer repeats the limits — the modal states them directly above, and
 * saying them twice in one dialog made the zone itself hard to find.
 */
export function Dropzone({
  onFiles,
  className,
  hint,
  accept,
  label,
  draggingLabel,
}: Props) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  // How many files are over the zone; 0 when none are.
  const [dragging, setDragging] = useState(0)

  const open = () => inputRef.current?.click()

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          open()
        }
      }}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(Math.max(1, e.dataTransfer.items?.length ?? 1))
      }}
      onDragLeave={() => setDragging(0)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(0)
        const files = Array.from(e.dataTransfer.files)
        if (files.length) onFiles(files)
      }}
      className={cn(
        'flex flex-col items-center justify-center gap-2 px-6 py-10 text-center cursor-pointer transition-colors outline-none',
        'border border-dashed',
        // The drag state deepens the outline rather than filling the box: a
        // fill appearing under the cursor mid-drag reads as "dropped already".
        dragging > 0
          ? 'border-foreground'
          : 'border-quaternary hover:border-tertiary-foreground',
        className,
      )}
    >
      <UploadSimpleIcon className="size-6 text-tertiary-foreground" />
      <p className="text-sm text-foreground">
        {dragging > 0 && draggingLabel
          ? draggingLabel(dragging)
          : (label ?? t('uploads.browse'))}
      </p>
      {hint && <p className="text-xs text-tertiary-foreground">{hint}</p>}
      <input
        ref={inputRef}
        type="file"
        accept={accept ?? uploadAccept()}
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          if (files.length) onFiles(files)
          e.target.value = ''
        }}
      />
    </div>
  )
}
