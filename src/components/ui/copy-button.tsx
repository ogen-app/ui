import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CopyIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib'
import { toast } from '@/stores/toastStore'

/**
 * Copies `text` and says so with a toast. An outline sm button with the copy
 * mark; `label` is what it reads, `aria` a fuller name when the label alone
 * doesn't say what is copied ("Copy" beside a bot's name).
 */
export function CopyButton({
  text,
  label,
  aria,
  className,
}: {
  text: string
  label: string
  aria?: string
  className?: string
}) {
  const { t } = useTranslation()
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn('shrink-0', className)}
      aria-label={aria}
      onClick={() => {
        void navigator.clipboard
          ?.writeText(text)
          .then(() => toast.success(t('common.copied')))
      }}
    >
      <CopyIcon />
      <span>{label}</span>
    </Button>
  )
}

/**
 * Something to copy, on a grey strip: a mark, the value in mono over a line
 * about it, and the copy button at the end. The Telegram bot's name (CON-592)
 * and a connect link (CON-616).
 */
export function CopyField({
  icon,
  value,
  note,
  copyLabel,
  copyAria,
}: {
  icon?: ReactNode
  value: string
  note?: ReactNode
  copyLabel: string
  copyAria?: string
}) {
  return (
    <div className="flex items-center gap-3 bg-secondary px-3 py-2.5">
      {icon}
      <div className="min-w-0 flex-1">
        <p className="truncate font-mono text-sm font-medium">{value}</p>
        {note && <p className="text-xs text-tertiary-foreground">{note}</p>}
      </div>
      <CopyButton text={value} label={copyLabel} aria={copyAria} />
    </div>
  )
}
