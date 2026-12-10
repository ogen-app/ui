import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CaretDownIcon,
  CheckIcon,
  HashIcon,
  InfoIcon,
  SparkleIcon,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { TextButton } from '@/components/ui/text-button'
import { useTelegramTopics } from '@/hooks/useTelegram'
import { cn } from '@/lib'
import { setOption } from '@/lib/telegramPost'
import { topicFromLink } from '@/lib/telegramText'
import type { PublisherAccount } from '@/types/campaigns'
import type { Post } from '@/types/posts'
import { Mark, SettingList, SettingRow as Row } from '../quickBar/parts'

/**
 * The Telegram-only rows of a post's Overview (CON-592): which forum topic of
 * a supergroup it goes to, the three message switches, and the writing line.
 * All of them write `platform_options`, which the server keeps only on a
 * Telegram post and checks against the account it publishes through.
 */

type ChangeDoc = (fn: (p: Post) => void) => void

/**
 * Under Account, while a group is picked: the bot is the sender there, and
 * nothing in the editor would otherwise say so before the post goes out.
 */
export function GroupSenderNote({ chat }: { chat: string }) {
  const { t } = useTranslation()
  return (
    <span className="flex gap-1.5">
      <InfoIcon className="mt-px size-3.5 shrink-0" aria-hidden />
      <span>
        <span className="font-medium text-secondary-foreground">
          {t('telegram.selector.groupNoticeTitle')}
        </span>{' '}
        {t('telegram.selector.groupNoticeBody', { chat })}
      </span>
    </span>
  )
}

/**
 * The forum topic a supergroup post goes to. General is no id at all;
 * the topics this workspace has posted to come back from the server; any
 * other is reached by pasting a link to a message in it, because Telegram
 * gives bots no way to list a group's topics.
 */
export function TopicRow({
  doc,
  account,
  changeDoc,
  readOnly,
}: {
  doc: Post
  account: PublisherAccount
  changeDoc: ChangeDoc
  readOnly: boolean
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const topics = useTelegramTopics(account.id)
  const id = doc.platform_options?.message_thread_id
  const name =
    doc.platform_options?.message_thread_name ||
    (id ? t('telegram.selector.topicName', { id }) : '')
  const chat = account.display_name || account.username

  const pick = (topic: { id: number; name: string } | null) => {
    setOpen(false)
    changeDoc((d) => {
      setOption(d, 'message_thread_id', topic?.id)
      setOption(d, 'message_thread_name', topic?.name || undefined)
    })
  }

  const label = id ? name : t('telegram.selector.general')
  return (
    <Row label={t('telegram.selector.topic')}>
      <Mark>
        <HashIcon />
      </Mark>
      {readOnly ? (
        <span className="min-w-0 truncate">{label}</span>
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="excluded"
              aria-label={t('telegram.selector.topicChange')}
              className="min-w-0 shrink gap-1.5 text-sm font-normal text-primary-foreground"
            >
              <span className="truncate">{label}</span>
              <CaretDownIcon className="size-3 text-tertiary-foreground" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 p-1">
            <TopicOption
              selected={!id}
              title={t('telegram.selector.general')}
              sub={t('telegram.selector.generalSub')}
              onPick={() => pick(null)}
            />
            {/* A failed lookup says so, apart from a chat with no recent
                topics: General and a pasted link still work either way. */}
            {topics.isError && (
              <p className="flex items-center gap-2 px-2 pt-2 pb-1 text-xs text-destructive">
                {t('telegram.selector.topicsFailed')}
                <TextButton
                  className="text-xs"
                  disabled={topics.isFetching}
                  onClick={() => void topics.refetch()}
                >
                  {t('telegram.selector.topicsRetry')}
                </TextButton>
              </p>
            )}
            {(topics.data ?? []).length > 0 && (
              <p className="px-2 pt-2 pb-1 text-xs text-tertiary-foreground">
                {t('telegram.selector.recent', { chat })}
              </p>
            )}
            {(topics.data ?? []).map((tp) => (
              <TopicOption
                key={tp.id}
                selected={tp.id === id}
                title={
                  tp.name || t('telegram.selector.topicName', { id: tp.id })
                }
                sub={t('telegram.selector.topicSub', { id: tp.id })}
                onPick={() => pick({ id: tp.id, name: tp.name })}
              />
            ))}
            <div className="my-1 border-t border-border" />
            <PasteTopic
              onUse={(topic) =>
                pick({
                  id: topic,
                  name: t('telegram.selector.topicName', { id: topic }),
                })
              }
            />
          </PopoverContent>
        </Popover>
      )}
    </Row>
  )
}

function TopicOption({
  selected,
  title,
  sub,
  onPick,
}: {
  selected: boolean
  title: string
  sub: string
  onPick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={selected}
      className="flex w-full cursor-pointer items-center gap-2 rounded-button px-2 py-1.5 text-left text-sm outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
    >
      <HashIcon className="size-4 shrink-0 text-tertiary-foreground" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('truncate', selected && 'font-medium')}>
          {title}
        </span>
        <span className="truncate text-xs text-tertiary-foreground">{sub}</span>
      </span>
      {selected && <CheckIcon className="size-4 shrink-0" />}
    </button>
  )
}

/** The field a message link goes in, and the topic it names. */
function PasteTopic({ onUse }: { onUse: (topic: number) => void }) {
  const { t } = useTranslation()
  const fieldId = useId()
  const [link, setLink] = useState('')
  const topic = link.trim() ? topicFromLink(link) : null
  const invalid = !!link.trim() && topic === null
  return (
    <div className="flex flex-col gap-1.5 px-2 pt-1 pb-2">
      <label htmlFor={fieldId} className="text-xs text-tertiary-foreground">
        {t('telegram.selector.pasteLabel')}
      </label>
      <Input
        id={fieldId}
        inputSize="sm"
        value={link}
        placeholder={t('telegram.selector.pastePlaceholder')}
        aria-invalid={invalid}
        onChange={(e) => setLink(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && topic) onUse(topic)
        }}
      />
      <p
        className={cn(
          'text-xs',
          invalid ? 'text-destructive' : 'text-tertiary-foreground',
        )}
      >
        {invalid
          ? t('telegram.selector.pasteInvalid')
          : topic
            ? t('telegram.selector.pasteHint', { id: topic })
            : t('telegram.selector.pasteHintEmpty')}
      </p>
      {topic && (
        <div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onUse(topic)}
          >
            {t('telegram.selector.use', { id: topic })}
          </Button>
        </div>
      )}
    </div>
  )
}

/**
 * The Overview's Telegram section: send silently, link preview, protect
 * content. Link preview is the one that defaults to on — Telegram shows the
 * card unless told otherwise. Read-only once the post is locked (CON-251):
 * the message has already gone out with whatever they said.
 */
export function TelegramOptions({
  doc,
  changeDoc,
  readOnly,
}: {
  doc: Post
  changeDoc: ChangeDoc
  readOnly: boolean
}) {
  const { t } = useTranslation()
  const o = doc.platform_options ?? {}
  const rows: {
    key: 'disable_notification' | 'link_preview' | 'protect_content'
    label: string
    body: string
    value: boolean
    fallback: boolean
  }[] = [
    {
      key: 'disable_notification',
      label: t('telegram.options.silent'),
      body: t('telegram.options.silentBody'),
      value: o.disable_notification ?? false,
      fallback: false,
    },
    {
      key: 'link_preview',
      label: t('telegram.options.preview'),
      body: t('telegram.options.previewBody'),
      value: o.link_preview ?? true,
      fallback: true,
    },
    {
      key: 'protect_content',
      label: t('telegram.options.protect'),
      body: t('telegram.options.protectBody'),
      value: o.protect_content ?? false,
      fallback: false,
    },
  ]
  return (
    <ul className="flex flex-col gap-3 text-sm">
      {rows.map((r) => (
        <li key={r.key} className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="leading-5">{r.label}</p>
            <p className="text-xs text-tertiary-foreground">{r.body}</p>
          </div>
          <Switch
            className="mt-1.5"
            checked={r.value}
            disabled={readOnly}
            aria-label={r.label}
            onCheckedChange={(checked) =>
              changeDoc((d) =>
                // The default is left unsaid, so the server's own default
                // stays the one that applies.
                setOption(
                  d,
                  r.key,
                  checked === r.fallback ? undefined : checked,
                ),
              )
            }
          />
        </li>
      ))}
    </ul>
  )
}

/**
 * The Writing section's Telegram line: how a channel post reads, and the
 * offer to have the assistant rewrite this one that way.
 */
export function TelegramWriting({
  onRewrite,
  disabled,
}: {
  onRewrite?: (instruction: string) => void
  disabled?: boolean
}) {
  const { t } = useTranslation()
  return (
    <SettingList>
      <Row label={t('telegram.options.heading')}>
        <span className="text-secondary-foreground">
          {t('telegram.editor.writing')}
        </span>
      </Row>
      {onRewrite && (
        <Row label="">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => onRewrite(t('telegram.editor.rewriteInstruction'))}
          >
            <SparkleIcon />
            <span>{t('telegram.editor.rewrite')}</span>
          </Button>
        </Row>
      )}
    </SettingList>
  )
}
