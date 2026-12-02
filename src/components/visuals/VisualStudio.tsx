import { useEffect, useMemo, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import * as Dialog from '@radix-ui/react-dialog'
import { DownloadSimpleIcon, XIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { ZIndex } from '@/config/zIndex'
import { cn } from '@/lib'
import { formatNumber } from '@/lib/intl'
import { toast } from '@/stores/toastStore'
import { useVisualsStore } from '@/stores/visualsStore'
import { carriesFiles } from './dnd'
import { loadFonts } from './fonts'
import { FORMATS, NETWORKS, type Format } from './formats'
import { resolveFrame } from './layout'
import type { Copy } from './model'
import { canvasOf, coverCrop, exportPng, type RenderInput } from './render'
import { StudioSidebar } from './StudioSidebar'
import { hasPhoto, templateById } from './templates'
import { useImage } from './useImage'
import { VisualCanvas } from './VisualCanvas'

/** How tall each preview is drawn; widths follow the ratio. */
const PREVIEW_HEIGHT = 300

function slug(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'visual'
  )
}

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * The visual studio (CON-132 POC, `image-templates`): one template, every
 * format it is published in, side by side and live.
 *
 * A full-screen layer rather than a page in the frame, so the work area owes
 * nothing to the app's navigation and can be laid out however the tool needs.
 * Closing it is the only way out, and goes back to where it was opened from.
 */
export function VisualStudio({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const kit = useVisualsStore((s) => s.kit)
  const templateId = useVisualsStore((s) => s.templateId)
  const storedCopy = useVisualsStore((s) => s.copy)
  const focus = useVisualsStore((s) => s.focus)
  const setFocus = useVisualsStore((s) => s.setFocus)
  const networks = useVisualsStore((s) => s.networks)
  const hiddenIds = useVisualsStore((s) => s.hidden[templateId])
  const showSafe = useVisualsStore((s) => s.showSafe)
  const setShowSafe = useVisualsStore((s) => s.setShowSafe)

  const template = templateById(templateId)
  const copy: Copy = storedCopy ?? {
    headline: t('visuals.sample.headline'),
    subline: t('visuals.sample.subline'),
    cta: t('visuals.sample.cta'),
  }

  const [photo, setPhoto] = useState<{ url: string; name: string } | null>(null)
  const photoImage = useImage(photo?.url ?? null)
  const logoImage = useImage(kit.logo)
  const [dragging, setDragging] = useState(false)

  // A canvas can only draw a face the document has loaded; redraw when it has.
  const [fontsLoaded, setFontsLoaded] = useState(0)
  useEffect(() => {
    let live = true
    void loadFonts([kit.fonts.display, kit.fonts.body]).then(
      () => live && setFontsLoaded((n) => n + 1),
    )
    return () => {
      live = false
    }
  }, [kit.fonts.display, kit.fonts.body])

  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo.url)
    },
    [photo],
  )

  const input: RenderInput = useMemo(
    () => ({
      template,
      kit,
      copy,
      focus,
      hidden: new Set(hiddenIds ?? []),
      photo: photoImage,
      logo: logoImage,
    }),
    // `copy` is rebuilt each render from the store or the catalogue; its
    // three strings are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      template,
      kit,
      copy.headline,
      copy.subline,
      copy.cta,
      focus,
      hiddenIds,
      photoImage,
      logoImage,
    ],
  )

  const takePhoto = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error(t('visuals.photo.notImage'))
      return
    }
    setPhoto({ url: URL.createObjectURL(file), name: file.name })
    setFocus({ x: 0.5, y: 0.5 })
  }

  /** A click on a preview moves what every crop keeps in frame. */
  const pickFocus = (format: Format, point: { x: number; y: number }) => {
    const layer = template.layers.find((l) => l.kind === 'photo')
    if (!layer || layer.kind !== 'photo' || !photoImage) return
    const box = resolveFrame(layer.frame, canvasOf(format))
    if (
      point.x < box.x ||
      point.y < box.y ||
      point.x > box.x + box.w ||
      point.y > box.y + box.h
    )
      return
    const image = {
      width: photoImage.naturalWidth,
      height: photoImage.naturalHeight,
    }
    const crop = coverCrop(image, box, focus)
    setFocus({
      x: (crop.x + ((point.x - box.x) / box.w) * crop.w) / image.width,
      y: (crop.y + ((point.y - box.y) / box.h) * crop.h) / image.height,
    })
  }

  const fileName = (format: Format) =>
    `${slug(kit.name)}-${template.id}-${format.id}.png`

  const exportOne = async (format: Format) => {
    try {
      download(await exportPng(format, input), fileName(format))
    } catch {
      toast.error(t('visuals.exportFailed'))
    }
  }

  const shown = FORMATS.filter((f) => networks.includes(f.network))

  const exportAll = async () => {
    for (const format of shown) {
      await exportOne(format)
      // Browsers drop downloads fired in the same tick.
      await new Promise((r) => setTimeout(r, 250))
    }
  }

  const dropOnStage = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file && hasPhoto(template)) takePhoto(file)
  }

  const formatLabel = (format: Format) =>
    t('visuals.formatLabel', {
      network: t(`visuals.network.${format.network}`),
      use: t(`visuals.format.${format.use}`),
      ratio: format.ratio,
    })

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 flex flex-col bg-background outline-none"
          style={{ zIndex: ZIndex.sheetContent }}
        >
          <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-primary px-4">
            <Dialog.Title className="text-sm font-semibold">
              {t('visuals.title')}
            </Dialog.Title>
            <span className="rounded-sm border border-border px-1.5 text-xs text-secondary-foreground">
              {t('visuals.badge')}
            </span>
            <div className="ml-auto flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                {t('visuals.safeZones')}
                <Switch checked={showSafe} onCheckedChange={setShowSafe} />
              </label>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void exportAll()}
                disabled={shown.length === 0}
              >
                <DownloadSimpleIcon />
                {t('visuals.exportAll')}
              </Button>
              <Dialog.Close asChild>
                <Button
                  variant="ghost"
                  size="smIcon"
                  aria-label={t('visuals.close')}
                >
                  <XIcon />
                </Button>
              </Dialog.Close>
            </div>
          </header>

          <div className="flex min-h-0 flex-1">
            <aside className="w-80 shrink-0 overflow-y-auto border-r border-border bg-primary">
              <StudioSidebar
                template={template}
                copy={copy}
                input={input}
                redraw={fontsLoaded}
                photoName={photo?.name ?? null}
                onPhoto={takePhoto}
                onRemovePhoto={() => setPhoto(null)}
              />
            </aside>

            <main
              className={cn(
                'relative min-w-0 flex-1 overflow-auto p-8',
                dragging && 'bg-secondary',
              )}
              onDragOver={(e) => {
                if (!carriesFiles(e) || !hasPhoto(template)) return
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={(e) => {
                if (e.currentTarget === e.target) setDragging(false)
              }}
              onDrop={dropOnStage}
            >
              {shown.length === 0 && (
                <p className="text-sm text-secondary-foreground">
                  {t('visuals.empty')}
                </p>
              )}
              <div className="flex flex-col gap-10">
                {NETWORKS.filter((n) => networks.includes(n)).map((network) => (
                  <section key={network} className="flex flex-col gap-3">
                    <h2 className="text-sm font-semibold">
                      {t(`visuals.network.${network}`)}
                    </h2>
                    <div className="flex flex-wrap items-end gap-6">
                      {shown
                        .filter((f) => f.network === network)
                        .map((format) => (
                          <figure
                            key={format.id}
                            className="flex flex-col gap-2"
                          >
                            <div className="relative shadow-sm">
                              <VisualCanvas
                                format={format}
                                input={input}
                                height={PREVIEW_HEIGHT}
                                redraw={fontsLoaded}
                                label={formatLabel(format)}
                                onPick={
                                  photoImage
                                    ? (point) => pickFocus(format, point)
                                    : undefined
                                }
                              />
                              {showSafe &&
                                Object.values(format.safe).some(
                                  (v) => v > 0,
                                ) && (
                                  <div
                                    aria-hidden
                                    className="pointer-events-none absolute border border-dashed border-accent"
                                    style={{
                                      top: `${format.safe.top * 100}%`,
                                      right: `${format.safe.right * 100}%`,
                                      bottom: `${format.safe.bottom * 100}%`,
                                      left: `${format.safe.left * 100}%`,
                                    }}
                                  />
                                )}
                            </div>
                            <figcaption className="flex items-center justify-between gap-2">
                              <span className="flex flex-col">
                                <span className="text-sm">
                                  {t(`visuals.format.${format.use}`)}{' '}
                                  <span className="text-secondary-foreground">
                                    {format.ratio}
                                  </span>
                                </span>
                                <span className="text-xs text-tertiary-foreground">
                                  {t('visuals.size', {
                                    width: formatNumber(format.width),
                                    height: formatNumber(format.height),
                                  })}
                                </span>
                              </span>
                              <Button
                                variant="ghost"
                                size="smIcon"
                                onClick={() => void exportOne(format)}
                                aria-label={t('visuals.download', {
                                  format: formatLabel(format),
                                })}
                              >
                                <DownloadSimpleIcon />
                              </Button>
                            </figcaption>
                          </figure>
                        ))}
                    </div>
                  </section>
                ))}
              </div>
              {dragging && (
                <div className="pointer-events-none fixed inset-x-0 bottom-8 flex justify-center">
                  <span className="rounded-md bg-primary-foreground px-3 py-2 text-sm text-primary shadow">
                    {t('visuals.photo.dropOverlay')}
                  </span>
                </div>
              )}
            </main>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
