import { CheckCircleIcon } from '@phosphor-icons/react'
import { cn } from '@/lib'

const SIZE = 12
const STROKE = 1.5
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/**
 * How much of a message will go out without further changes (CON-637): an
 * empty track for none, an arc from twelve o'clock for some, a check for all.
 * The server's count (`piece.ready`) — never worked out here.
 *
 * Decorative: the number or the words beside it carry the meaning, and where
 * nothing visible does, the caller adds `readySr` as `sr-only` text.
 */
export function ReadinessRing({
  ready,
  size,
  className,
}: {
  ready: number
  size: number
  className?: string
}) {
  if (size > 0 && ready >= size) {
    return (
      <CheckCircleIcon
        weight="fill"
        aria-hidden
        className={cn('size-3 shrink-0 text-positive', className)}
      />
    )
  }
  const share = size > 0 ? Math.max(0, ready) / size : 0
  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      aria-hidden
      className={cn('size-3 shrink-0', className)}
    >
      <circle
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={RADIUS}
        fill="none"
        strokeWidth={STROKE}
        className="stroke-border"
      />
      {share > 0 && (
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          strokeDasharray={`${share * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          // From twelve o'clock, clockwise.
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          className="stroke-positive"
        />
      )}
    </svg>
  )
}
