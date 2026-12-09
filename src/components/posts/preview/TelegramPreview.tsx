import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { BellSlashIcon, HashIcon, PlayIcon } from '@phosphor-icons/react'
import { telegramHtml } from '@/lib/telegramText'
import { PreviewAvatar, PreviewSurface } from './previewParts.tsx'
import { TELEGRAM as C } from './previewTheme.ts'
import type { PreviewMediaItem, PreviewProps } from './types.ts'

/**
 * A Telegram post as its chat shows it (CON-592): a chat header, then one
 * message bubble. Drawn from the same HTML the server sends (`telegramHtml`),
 * so the bold, the quote and the spoiler here are the ones subscribers get.
 *
 * Three shapes. A channel's posts carry no author line — the channel is the
 * sender. A group's come from the bot, with its own picture and a "bot" label,
 * because that is who members see. A forum topic adds the topic to the header.
 * No view counter: Telegram tells apps nothing about views, so a number here
 * would be invented.
 */
export function TelegramPreview({
  text,
  markdown,
  media,
  author,
  timeLabel,
  telegram,
}: PreviewProps) {
  const { t } = useTranslation()
  const chat =
    author.name ?? author.username ?? t('posts.preview.placeholderHandle')
  const group =
    telegram?.chatType === 'group' || telegram?.chatType === 'supergroup'
  const html = telegramHtml(markdown ?? text)
  const link =
    telegram?.linkPreview === false ? null : firstLink(markdown ?? text)

  return (
    <PreviewSurface style={{ borderRadius: 12, background: C.chat }}>
      <header
        className="flex items-center gap-2.5 px-3 py-2"
        style={{ background: '#ffffff', borderBottom: `1px solid ${C.border}` }}
      >
        <PreviewAvatar
          src={author.avatarUrl}
          name={chat}
          size={36}
          background={C.brand}
        />
        <div className="min-w-0 flex-1">
          {telegram?.topic ? (
            <>
              <p
                className="flex items-center gap-1 truncate font-semibold"
                style={{ color: C.text, fontSize: 15 }}
              >
                <HashIcon size={14} />
                {telegram.topic.name}
              </p>
              <p className="truncate" style={{ color: C.muted, fontSize: 13 }}>
                {t('telegram.preview.topicLine', {
                  chat,
                  id: telegram.topic.id,
                })}
              </p>
            </>
          ) : (
            <>
              <p
                className="truncate font-semibold"
                style={{ color: C.text, fontSize: 15 }}
              >
                {chat}
              </p>
              <p style={{ color: C.muted, fontSize: 13 }}>
                {group
                  ? t('telegram.preview.group')
                  : t('telegram.preview.channel')}
              </p>
            </>
          )}
        </div>
      </header>

      <div className="flex items-end gap-2 p-3">
        {group && (
          <PreviewAvatar
            name={t('telegram.preview.botName')}
            size={32}
            background={C.bot}
          />
        )}
        <div
          className="min-w-0 flex-1 overflow-hidden"
          style={{
            background: C.bubble,
            borderRadius: 12,
            boxShadow: '0 1px 1px rgba(0,0,0,0.08)',
            maxWidth: 420,
          }}
        >
          {media.length > 0 && <Album items={media} />}
          <div className="px-2.5 pt-1.5 pb-1.5">
            {group && (
              <p
                className="flex items-center gap-1.5 font-semibold"
                style={{ color: C.bot, fontSize: 14 }}
              >
                {t('telegram.preview.botName')}
                <span
                  className="font-normal"
                  style={{ color: C.muted, fontSize: 12 }}
                >
                  {t('telegram.preview.bot')}
                </span>
              </p>
            )}
            {html.trim() && (
              <div
                className="break-words whitespace-pre-wrap"
                style={{ color: C.text, fontSize: 15, lineHeight: 1.35 }}
              >
                {renderHtml(html)}
              </div>
            )}
            {link && <LinkCard url={link} />}
            <p
              className="flex items-center justify-end gap-1 pt-0.5"
              style={{ color: C.muted, fontSize: 12 }}
            >
              {telegram?.silent && (
                <BellSlashIcon
                  size={12}
                  aria-label={t('telegram.preview.silent')}
                />
              )}
              {timeLabel}
            </p>
          </div>
        </div>
      </div>
    </PreviewSurface>
  )
}

/**
 * The album: one file at its own width, several in Telegram's grid — two
 * side by side, three as one over two, four as a square, and so on in rows.
 */
function Album({ items }: { items: PreviewMediaItem[] }) {
  if (items.length === 1)
    return <Tile item={items[0]} aspect={tileAspect(items[0])} />
  const rows: PreviewMediaItem[][] = []
  const shown = items.slice(0, 10)
  // The first row carries one when the count is odd, the rest go in pairs.
  let i = 0
  if (shown.length % 2 === 1) rows.push([shown[i++]])
  while (i < shown.length) rows.push(shown.slice(i, (i += 2)))
  return (
    <div className="grid gap-0.5" data-testid="telegram-album">
      {rows.map((row, r) => (
        <div
          key={r}
          className="grid gap-0.5"
          style={{ gridTemplateColumns: `repeat(${row.length}, 1fr)` }}
        >
          {row.map((item) => (
            <Tile
              key={item.id}
              item={item}
              aspect={row.length === 1 ? 16 / 9 : 1}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

function tileAspect(item: PreviewMediaItem): number {
  if (!item.width || !item.height) return 4 / 3
  return Math.min(Math.max(item.width / item.height, 0.6), 2)
}

function Tile({ item, aspect }: { item: PreviewMediaItem; aspect: number }) {
  return (
    <div
      className="relative overflow-hidden"
      style={{ aspectRatio: aspect, background: '#000' }}
    >
      <img src={item.url} alt="" className="size-full object-cover" />
      {item.kind === 'video' && (
        <span
          className="absolute inset-0 m-auto flex size-10 items-center justify-center rounded-full"
          style={{ background: 'rgba(0,0,0,0.45)', color: '#ffffff' }}
        >
          <PlayIcon weight="fill" size={18} />
        </span>
      )}
    </div>
  )
}

/** The card Telegram puts under the first link of a message. */
function LinkCard({ url }: { url: string }) {
  let host = url
  try {
    host = new URL(url).hostname.replace(/^www\./, '')
  } catch {
    // Kept as written: the card still says where it goes.
  }
  return (
    <div
      className="mt-1.5 pl-2"
      style={{ borderLeft: `3px solid ${C.link}`, fontSize: 14 }}
      data-testid="telegram-link-card"
    >
      <p className="font-semibold" style={{ color: C.link }}>
        {host}
      </p>
      <p className="truncate" style={{ color: C.muted }}>
        {url}
      </p>
    </div>
  )
}

/** The first link the message carries, as Telegram would preview it. */
function firstLink(markdown: string): string | null {
  // Whichever comes first in the text, a Markdown link or a bare address —
  // a bare one inside a Markdown link's target is that link.
  const marked = /\[[^\]]*\]\((https?:\/\/[^)\s]+)/.exec(markdown)
  const bare = /(https?:\/\/[^\s<>)\]]+)/.exec(markdown)
  if (!marked || !bare) return (marked ?? bare)?.[1] ?? null
  return bare.index < marked.index ? bare[1] : marked[1]
}

/**
 * Telegram's HTML as React elements. Only the tags `telegramHtml` emits are
 * drawn; anything else is its text, so nothing in a post can reach the page
 * as markup.
 */
function renderHtml(html: string): ReactNode {
  const doc = new DOMParser().parseFromString(
    `<body>${html}</body>`,
    'text/html',
  )
  return Array.from(doc.body.childNodes).map((n, i) => toReact(n, i))
}

function toReact(node: ChildNode, key: number): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent
  if (node.nodeType !== Node.ELEMENT_NODE) return null
  const el = node as Element
  const children = Array.from(el.childNodes).map((n, i) => toReact(n, i))
  switch (el.tagName.toLowerCase()) {
    case 'b':
    case 'strong':
      return <strong key={key}>{children}</strong>
    case 'i':
    case 'em':
      return <em key={key}>{children}</em>
    case 's':
      return <s key={key}>{children}</s>
    case 'u':
      return <u key={key}>{children}</u>
    case 'code':
      return (
        <code
          key={key}
          style={{ fontFamily: 'ui-monospace, monospace', fontSize: 14 }}
        >
          {children}
        </code>
      )
    case 'pre':
      return (
        <pre
          key={key}
          className="my-1 overflow-x-auto rounded p-2"
          style={{ background: 'rgba(0,0,0,0.05)', fontSize: 13 }}
        >
          {children}
        </pre>
      )
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="my-1 pl-2"
          style={{ borderLeft: `3px solid ${C.link}` }}
        >
          {children}
        </blockquote>
      )
    case 'a': {
      const href = el.getAttribute('href') ?? ''
      return (
        <a
          key={key}
          href={/^(https?|mailto):/i.test(href) ? href : undefined}
          target="_blank"
          rel="noreferrer"
          style={{ color: C.link }}
        >
          {children}
        </a>
      )
    }
    case 'tg-spoiler':
      return <Spoiler key={key}>{children}</Spoiler>
    default:
      return el.textContent
  }
}

/** A spoiler, blurred until it is clicked — as Telegram draws one. */
function Spoiler({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [shown, setShown] = useState(false)
  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={shown ? undefined : t('telegram.preview.spoiler')}
      onClick={() => setShown(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') setShown(true)
      }}
      className="cursor-pointer rounded-sm"
      style={
        shown
          ? undefined
          : {
              filter: 'blur(5px)',
              background: 'rgba(0,0,0,0.12)',
              userSelect: 'none',
            }
      }
      data-testid="telegram-spoiler"
    >
      {children}
    </span>
  )
}
