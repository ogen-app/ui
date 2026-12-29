import { cn } from '@/lib'

/**
 * A key, drawn as a tile — the shortcuts sheet's, and the key hints that
 * point at a shortcut where it is used (the calendar's hover card and peek).
 * `sm` is the hint's size, which sits on a line of 12px text.
 */
export function KeyCap({
  children,
  size = 'md',
}: {
  children: string
  size?: 'md' | 'sm'
}) {
  return (
    <kbd
      className={cn(
        'inline-flex items-center justify-center bg-secondary font-sans font-medium text-foreground',
        size === 'md'
          ? 'h-6 min-w-6 px-1.5 text-control'
          : 'h-5 min-w-5 px-1 text-xs',
      )}
    >
      {children}
    </kbd>
  )
}
