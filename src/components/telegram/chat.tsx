import { useTranslation } from 'react-i18next'
import { cn } from '@/lib'
import type { TelegramChatType } from '@/types/campaigns'

/**
 * What kind of Telegram chat an account is — Channel, Group, Supergroup — as
 * a small outlined pill beside its name. The one fact a chat's row has that
 * an ordinary account's doesn't, and the one that changes who the sender is.
 */
export function ChatTypePill({
  chatType,
  className,
}: {
  chatType: TelegramChatType | undefined
  className?: string
}) {
  const { t } = useTranslation()
  if (!chatType) return null
  return (
    <span
      className={cn(
        'inline-flex h-5 shrink-0 items-center rounded-full border border-quaternary px-2 text-xs leading-4 text-secondary-foreground',
        className,
      )}
    >
      {t(`telegram.chatType.${chatType}`)}
    </span>
  )
}
