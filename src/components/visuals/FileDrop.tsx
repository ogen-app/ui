import { useRef, useState, type DragEvent, type ReactNode } from 'react'
import { cn } from '@/lib'
import { carriesFiles } from './dnd'

/**
 * A dashed tile that takes a dropped file or opens the picker on click.
 * Only the first file is used; the caller decides what it will accept.
 */
export function FileDrop({
  accept,
  onFile,
  children,
  className,
}: {
  accept: string
  onFile: (file: File) => void
  children: ReactNode
  className?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  const drop = (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setOver(false)
    const file = e.dataTransfer.files[0]
    if (file) onFile(file)
  }

  return (
    <button
      type="button"
      onClick={() => input.current?.click()}
      onDragOver={(e) => {
        if (!carriesFiles(e)) return
        e.preventDefault()
        e.stopPropagation()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      className={cn(
        'flex w-full flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-secondary-foreground transition-colors hover:bg-secondary',
        over && 'border-accent bg-secondary',
        className,
      )}
    >
      {children}
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onFile(file)
          e.target.value = ''
        }}
      />
    </button>
  )
}
