import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowUpRightIcon,
  CaretDownIcon,
  ImageIcon,
} from '@phosphor-icons/react'
import { linkDomain } from '@/lib/pinterest'
import { Frame, PreviewAvatar, PreviewSurface } from './previewParts.tsx'
import { PINTEREST as C } from './previewTheme.ts'
import type { PreviewMediaItem, PreviewProps } from './types.ts'

/**
 * A pin, twice (CON-591 board 4 B): as a tile in the home feed — the picture
 * at its own shape with rounded corners, the red Save, the link's domain, the
 * title cut to two lines and who pinned it — and opened, the picture beside
 * the board, the title, the description cut to three lines and Visit site.
 *
 * The title is the pin's own (Pinterest publishes it), so it is drawn from the
 * post's title rather than the body, and the description is the plain text
 * the body flattens to.
 */
export function PinterestPreview({
  text,
  title,
  media,
  author,
  pinterest,
}: PreviewProps) {
  const { t } = useTranslation()
  const lead = media[0]
  const name = author.name ?? t('pinterest.preview.placeholderName')
  const domain = pinterest?.link ? linkDomain(pinterest.link) : ''
  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <h4 className="text-xs text-tertiary-foreground">
          {t('pinterest.preview.feed')}
        </h4>
        <div style={{ width: 236, fontFamily: 'inherit' }}>
          <PreviewSurface
            style={{
              border: 'none',
              boxShadow: 'none',
              background: 'transparent',
            }}
          >
            <div
              className="relative overflow-hidden"
              style={{ borderRadius: 16, background: C.placeholder }}
            >
              <PinImage item={lead} cover={pinterest?.coverFrame} />
              <span
                className="absolute top-2 right-2 rounded-full px-3 py-2 font-semibold text-white"
                style={{ background: C.brand, fontSize: 14 }}
                aria-hidden
              >
                {t('pinterest.preview.save')}
              </span>
              {domain && (
                <span
                  className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full px-2 py-1 font-semibold"
                  style={{ background: C.chip, color: C.text, fontSize: 12 }}
                >
                  <ArrowUpRightIcon
                    className="size-3"
                    weight="bold"
                    aria-hidden
                  />
                  {domain}
                </span>
              )}
            </div>
            {title.trim() && (
              <p
                className="line-clamp-2 px-1 pt-2 font-semibold"
                style={{ color: C.text, fontSize: 14, lineHeight: 1.3 }}
              >
                {title.trim()}
              </p>
            )}
            <div className="flex items-center gap-2 px-1 pt-1.5">
              <PreviewAvatar
                src={author.avatarUrl}
                name={name}
                size={24}
                background={C.muted}
              />
              <span
                className="truncate"
                style={{ color: C.text, fontSize: 12 }}
              >
                {name}
              </span>
            </div>
          </PreviewSurface>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h4 className="text-xs text-tertiary-foreground">
          {t('pinterest.preview.opened')}
        </h4>
        <PreviewSurface style={{ borderRadius: 24 }}>
          <div className="grid grid-cols-2">
            <div style={{ background: C.placeholder }}>
              <PinImage item={lead} cover={pinterest?.coverFrame} />
            </div>
            <div className="flex min-w-0 flex-col gap-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="flex min-w-0 items-center gap-1 font-semibold"
                  style={{ color: C.text, fontSize: 14 }}
                >
                  <span className="truncate">
                    {pinterest?.boardName || t('pinterest.preview.board')}
                  </span>
                  <CaretDownIcon className="size-3 shrink-0" aria-hidden />
                </span>
                <span
                  className="shrink-0 rounded-full px-3 py-2 font-semibold text-white"
                  style={{ background: C.brand, fontSize: 14 }}
                  aria-hidden
                >
                  {t('pinterest.preview.save')}
                </span>
              </div>
              {domain && (
                <span
                  className="truncate underline"
                  style={{ color: C.text, fontSize: 12 }}
                >
                  {domain}
                </span>
              )}
              {title.trim() && (
                <p
                  className="font-semibold"
                  style={{ color: C.text, fontSize: 20, lineHeight: 1.2 }}
                >
                  {title.trim()}
                </p>
              )}
              {text.trim() && <Description text={text.trim()} />}
              <div className="flex items-center gap-2 pt-1">
                <PreviewAvatar
                  src={author.avatarUrl}
                  name={name}
                  size={32}
                  background={C.muted}
                />
                <span
                  className="truncate font-semibold"
                  style={{ color: C.text, fontSize: 14 }}
                >
                  {name}
                </span>
              </div>
              {domain && (
                <span
                  className="self-start rounded-full px-3 py-2 font-semibold"
                  style={{ background: C.chip, color: C.text, fontSize: 14 }}
                  aria-hidden
                >
                  {t('pinterest.preview.visitSite')}
                </span>
              )}
            </div>
          </div>
        </PreviewSurface>
      </section>
    </div>
  )
}

/** The pin's picture at its own shape, or the empty space it would fill. */
function PinImage({
  item,
  cover,
}: {
  item: PreviewMediaItem | undefined
  /** A Video Pin's chosen frame, drawn from the video in place of its poster. */
  cover?: { src: string; ms: number }
}) {
  const { t } = useTranslation()
  if (item?.kind === 'video' && cover) {
    return (
      <video
        src={`${cover.src}#t=${(cover.ms / 1000).toFixed(1)}`}
        preload="metadata"
        muted
        playsInline
        aria-hidden
        className="block w-full object-cover"
        style={{
          aspectRatio:
            item.width > 0 && item.height > 0
              ? item.width / item.height
              : 2 / 3,
        }}
      />
    )
  }
  if (!item) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-1.5"
        style={{ aspectRatio: 2 / 3, color: C.muted, fontSize: 12 }}
      >
        <ImageIcon className="size-6" aria-hidden />
        {t('pinterest.preview.noImage')}
      </div>
    )
  }
  const aspect =
    item.width > 0 && item.height > 0 ? item.width / item.height : 2 / 3
  return <Frame item={item} aspect={aspect} />
}

/** The description, three lines and "more", which opens the rest. */
function Description({ text }: { text: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <div style={{ color: C.text, fontSize: 14, lineHeight: 1.4 }}>
      <p className={open ? 'whitespace-pre-line' : 'line-clamp-3'}>{text}</p>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="cursor-pointer font-semibold"
          style={{ color: C.text }}
        >
          {t('pinterest.preview.more')}
        </button>
      )}
    </div>
  )
}
