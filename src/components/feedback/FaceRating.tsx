import { useTranslation } from 'react-i18next'
import { cn } from '@/lib'
import { FACE_ICON, FACES } from './feedbackLook'

/**
 * The five-face rating: Praise's optional one and a faces prompt's answer.
 * A radio group — one face at most — and pressing the chosen face again
 * clears it where the rating is optional.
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
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-2">
      {FACES.map((face, index) => {
        const rating = index + 1
        const on = value === rating
        const FaceIcon = FACE_ICON[face]
        return (
          <button
            key={face}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={t(`feedback.sheet.faces.${face}`)}
            title={t(`feedback.sheet.faces.${face}`)}
            onClick={() => onChange(on && clearable ? null : rating)}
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
