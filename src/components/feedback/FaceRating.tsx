import { useRef, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib'
import { FACE_ICON, FACES } from './feedbackLook'

/**
 * The five-face rating: Praise's optional one and a faces prompt's answer.
 * A radio group, keyed as one: a single Tab stop (the chosen face, or the
 * first), and the arrow keys move the choice and the focus together, as
 * `Segmented` does. Pressing the chosen face again clears it where the rating
 * is optional.
 */
export function FaceRating({
  value,
  onChange,
  label,
  clearable = false,
}: {
  value: number | null
  onChange: (value: number | null) => void
  label: string
  clearable?: boolean
}) {
  const { t } = useTranslation()
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const tabStop = value ? value - 1 : 0

  const move = (e: KeyboardEvent, index: number) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0
    if (step === 0) return
    e.preventDefault()
    // Past either end wraps round, as a radio group does.
    const next = (index + step + FACES.length) % FACES.length
    onChange(next + 1)
    refs.current[next]?.focus()
  }

  return (
    <div role="radiogroup" aria-label={label} className="flex gap-2">
      {FACES.map((face, index) => {
        const rating = index + 1
        const on = value === rating
        const FaceIcon = FACE_ICON[face]
        return (
          <button
            key={face}
            ref={(el) => {
              refs.current[index] = el
            }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={t(`feedback.sheet.faces.${face}`)}
            title={t(`feedback.sheet.faces.${face}`)}
            tabIndex={index === tabStop ? 0 : -1}
            onClick={() => onChange(on && clearable ? null : rating)}
            onKeyDown={(e) => move(e, index)}
            className={cn(
              'flex size-10 items-center justify-center rounded-full border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
              on
                ? 'border-accent bg-accent/10 text-foreground'
                : 'border-quaternary text-tertiary-foreground hover:text-foreground',
            )}
          >
            <FaceIcon className="size-6" weight={on ? 'fill' : 'regular'} />
          </button>
        )
      })}
    </div>
  )
}
