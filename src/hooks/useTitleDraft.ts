import { useState } from 'react'

/**
 * The words in a title field, over a title the server can change too.
 *
 * The field keeps a copy of its own because a controlled input fed from the
 * query cache repaints a tick late, which throws the caret to the end of the
 * line. But the cache is not only written by the field: a restored version or
 * a translation replaces the title under it, and a field still showing the old
 * one writes it back with the next keystroke. So a title that arrives from
 * outside is taken.
 *
 * One that differs only by the spaces around it is the field's own coming back
 * from a save, and is left alone: taking it would eat the space between two
 * words of somebody who paused there.
 */
export function useTitleDraft(title: string) {
  const [draft, setDraft] = useState(title)
  const [seen, setSeen] = useState(title)
  if (title !== seen) {
    setSeen(title)
    if (title.trim() !== draft.trim()) setDraft(title)
  }
  return [draft, setDraft] as const
}
