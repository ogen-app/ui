import { isValidElement, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { EyeSlashIcon } from '@phosphor-icons/react'
import {
  FormattingToolbar,
  FormattingToolbarController,
  getFormattingToolbarItems,
  useBlockNoteEditor,
  useComponentsContext,
} from '@blocknote/react'
import { wrapSpoiler } from '@/lib/telegramPost'

/**
 * The formatting toolbar on a Telegram post (CON-592): only what Telegram can
 * show — bold, italic, strikethrough, links, quotes and the block types it
 * flattens to bold lines — plus a spoiler, which Telegram has and Markdown
 * doesn't, saved as `||text||` (`lib/telegramText`). Ends in the note that
 * the formatting is Telegram's, so nobody expects underline or colour.
 */
export function TelegramToolbar() {
  return (
    <FormattingToolbarController
      formattingToolbar={() => (
        <FormattingToolbar>
          {getFormattingToolbarItems().filter(keep)}
          <SpoilerButton key="spoilerButton" />
          <FormattingNote key="telegramFormatting" />
        </FormattingToolbar>
      )}
    />
  )
}

/** Telegram drops alignment, colour, underline and nesting on the way out. */
const DROPPED = /align|color|colour|underline|nest|file|table/i

function keep(item: ReactElement): boolean {
  return !(isValidElement(item) && DROPPED.test(String(item.key ?? '')))
}

function SpoilerButton() {
  const { t } = useTranslation()
  const editor = useBlockNoteEditor()
  const Components = useComponentsContext()!
  return (
    <Components.FormattingToolbar.Button
      mainTooltip={t('telegram.editor.spoilerLabel')}
      label={t('telegram.editor.spoiler')}
      icon={<EyeSlashIcon size={18} />}
      onClick={() => {
        const text = editor.getSelectedText()
        if (!text.trim()) return
        // Plain text inside the bars: a mark inside a spoiler would land its
        // own `**` between them, which Telegram reads as literal stars.
        editor.insertInlineContent(wrapSpoiler(text))
      }}
    />
  )
}

function FormattingNote() {
  const { t } = useTranslation()
  return (
    <span className="flex items-center px-2 text-xs whitespace-nowrap text-tertiary-foreground">
      {t('telegram.editor.formatting')}
    </span>
  )
}
