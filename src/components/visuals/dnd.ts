import type { DragEvent } from 'react'

/** True when a drag carries files, so text dragged over a zone is ignored. */
export function carriesFiles(e: DragEvent): boolean {
  return Array.from(e.dataTransfer.types).includes('Files')
}
