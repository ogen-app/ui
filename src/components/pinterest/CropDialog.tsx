import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { CropIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { ModalContainer } from '@/components/ui/modal'
import { useCropAttachment } from '@/hooks/usePinterest'
import { fitPinCrop, largestPinCrop, type CropRect } from '@/lib/pinterest'
import { formatNumber } from '@/lib/intl'
import { ApiError, EntitlementError } from '@/services/api/errors'
import { toast } from '@/stores/toastStore'
import {
  attachmentDisplayUrl,
  type PostAttachmentWithValidation,
} from '@/types/attachments'

/** The longest side the image is drawn at in the dialog. */
const STAGE = 320

/**
 * Crop to 2:3 (CON-591 board 4 C): a fixed-shape frame over the picture,
 * dragged to choose what stays and resized from its corner without leaving
 * 2:3. The rectangle goes to the server in the source image's own pixels, and
 * the attachment that comes back takes the old one's place, alt text and all.
 *
 * Opened by a press — the Media card's Crop, the Checks row — and never by
 * itself: a square image still publishes, as a smaller pin.
 */
export function CropDialog({
  postId,
  attachment,
  onClose,
}: {
  postId: string
  attachment: PostAttachmentWithValidation
  onClose: () => void
}) {
  const { t } = useTranslation()
  const crop = useCropAttachment(postId)
  const { width: srcW, height: srcH } = attachment
  const [rect, setRect] = useState<CropRect>(() => largestPinCrop(srcW, srcH))
  const url = attachmentDisplayUrl(attachment)
  // The picture's size on screen, fitted to the stage, and the factor from
  // source pixels to it.
  const scale = srcW > 0 && srcH > 0 ? STAGE / Math.max(srcW, srcH) : 1
  const dw = Math.round(srcW * scale)
  const dh = Math.round(srcH * scale)
  const drag = useRef<{
    mode: 'move' | 'resize'
    x: number
    y: number
    start: CropRect
  } | null>(null)

  const begin = (mode: 'move' | 'resize', e: ReactPointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { mode, x: e.clientX, y: e.clientY, start: rect }
  }
  const move = (e: ReactPointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = (e.clientX - d.x) / scale
    const dy = (e.clientY - d.y) / scale
    setRect(
      fitPinCrop(
        d.mode === 'move'
          ? { ...d.start, x: d.start.x + dx, y: d.start.y + dy }
          : { ...d.start, width: d.start.width + Math.max(dx, dy * (2 / 3)) },
        srcW,
        srcH,
      ),
    )
  }
  const end = () => {
    drag.current = null
  }
  const nudge = (e: React.KeyboardEvent) => {
    const step = Math.max(1, Math.round(Math.max(srcW, srcH) / 100))
    const by: Partial<Record<string, Partial<CropRect>>> = {
      ArrowLeft: { x: rect.x - step },
      ArrowRight: { x: rect.x + step },
      ArrowUp: { y: rect.y - step },
      ArrowDown: { y: rect.y + step },
      '+': { width: rect.width + step * 2 },
      '=': { width: rect.width + step * 2 },
      '-': { width: rect.width - step * 2 },
    }
    const change = by[e.key]
    if (!change) return
    e.preventDefault()
    setRect(fitPinCrop({ ...rect, ...change }, srcW, srcH))
  }

  const submit = () =>
    crop.mutate(
      { attachmentId: attachment.id, rect },
      {
        onSuccess: () => {
          toast.success(t('pinterest.crop.done'))
          onClose()
        },
        onError: (err) =>
          toast.error(
            err instanceof EntitlementError
              ? t('pinterest.crop.tooBig')
              : err instanceof ApiError && err.status === 409
                ? t('pinterest.crop.locked')
                : t('pinterest.crop.failed'),
          ),
      },
    )

  // The result, drawn from the same picture: the frame's part of it, scaled
  // into a 2:3 box.
  const thumbW = 80
  const thumbScale = thumbW / rect.width
  const box = (px: number) => `${px * scale}px`

  return (
    <ModalContainer
      isOpen
      onClose={onClose}
      title={t('pinterest.crop.title')}
      size="large"
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-5 sm:flex-row">
          <div
            className="flex shrink-0 items-center justify-center bg-secondary"
            style={{ width: STAGE, height: STAGE, maxWidth: '100%' }}
          >
            <div
              className="relative overflow-hidden select-none"
              style={{ width: dw, height: dh }}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
            >
              {url ? (
                <img
                  src={url}
                  alt={attachment.alt_text}
                  draggable={false}
                  className="size-full object-fill"
                />
              ) : (
                <div className="size-full bg-tertiary" />
              )}
              <div
                role="slider"
                tabIndex={0}
                aria-label={t('pinterest.crop.frame')}
                aria-valuemin={0}
                aria-valuemax={srcW}
                aria-valuenow={rect.x}
                aria-valuetext={t('pinterest.crop.kept', {
                  width: formatNumber(rect.width),
                  height: formatNumber(rect.height),
                })}
                onPointerDown={(e) => begin('move', e)}
                onKeyDown={nudge}
                className="absolute cursor-move outline-2 outline-foreground focus-visible:outline-ring"
                style={{
                  left: box(rect.x),
                  top: box(rect.y),
                  width: box(rect.width),
                  height: box(rect.height),
                  // Everything outside the frame is dimmed.
                  boxShadow:
                    '0 0 0 9999px color-mix(in oklab, var(--color-foreground) 45%, transparent)',
                }}
              >
                <span
                  aria-hidden
                  title={t('pinterest.crop.resize')}
                  onPointerDown={(e) => begin('resize', e)}
                  className="absolute -right-1.5 -bottom-1.5 size-3 cursor-nwse-resize border border-foreground bg-primary"
                />
              </div>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-3 text-sm">
            <p>{t('pinterest.crop.body')}</p>
            <div className="flex items-end gap-3">
              <div
                aria-label={t('pinterest.crop.result')}
                role="img"
                className="shrink-0 overflow-hidden bg-tertiary"
                style={{ width: thumbW, height: thumbW * 1.5 }}
              >
                {url && (
                  <div
                    style={{
                      width: srcW * thumbScale,
                      height: srcH * thumbScale,
                      transform: `translate(${-rect.x * thumbScale}px, ${-rect.y * thumbScale}px)`,
                      backgroundImage: `url("${url}")`,
                      backgroundSize: '100% 100%',
                    }}
                  />
                )}
              </div>
              <p className="flex flex-col text-xs text-tertiary-foreground">
                <span>
                  {t('pinterest.crop.source', {
                    width: formatNumber(srcW),
                    height: formatNumber(srcH),
                  })}
                </span>
                <span>
                  {t('pinterest.crop.kept', {
                    width: formatNumber(rect.width),
                    height: formatNumber(rect.height),
                  })}
                </span>
              </p>
            </div>
            <p className="text-xs text-tertiary-foreground">
              {t('pinterest.crop.note')}
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('pinterest.crop.cancel')}
          </Button>
          <Button
            type="button"
            variant="defaultInverted"
            onClick={submit}
            disabled={crop.isPending || srcW <= 0 || srcH <= 0}
            loading={crop.isPending}
          >
            <CropIcon />
            <span>{t('pinterest.crop.submit')}</span>
          </Button>
        </div>
      </div>
    </ModalContainer>
  )
}
