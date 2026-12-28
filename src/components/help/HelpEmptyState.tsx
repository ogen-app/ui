import { QuestionIcon } from '@phosphor-icons/react'
import { GradientButton } from '@/components/ui/gradient-button'

/**
 * What the help panel says when it has nothing to show: the help mark, a
 * heading, one line, and one way on. The assistant's empty thread is the same
 * shape at the same scale — the two panels share the rail.
 */
export function HelpEmptyState({
  title,
  body,
  action,
  onAction,
}: {
  title: string
  body: string
  action: string
  onAction: () => void
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-12 text-center">
      <QuestionIcon className="text-quinary-foreground size-8" />
      <div className="flex max-w-72 flex-col gap-1">
        <p className="text-foreground text-sm font-medium">{title}</p>
        <p className="text-tertiary-foreground text-sm">{body}</p>
      </div>
      <GradientButton size="sm" onClick={onAction}>
        {action}
      </GradientButton>
    </div>
  )
}
