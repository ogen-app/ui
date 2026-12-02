import { useEffect, useMemo, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import * as Dialog from '@radix-ui/react-dialog'
import {
  DownloadSimpleIcon,
  ImageIcon,
  SquareIcon,
  TextTIcon,
  XIcon,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { Switch } from '@/components/ui/switch'
import { ZIndex } from '@/config/zIndex'
import { cn } from '@/lib'
import { formatNumber } from '@/lib/intl'
import { toast } from '@/stores/toastStore'
import { useCurrentTemplate, useVisualsStore } from '@/stores/visualsStore'
import { BuilderCanvas } from './BuilderCanvas'
import { carriesFiles } from './dnd'
import { loadFonts } from './fonts'
import { FORMATS, NETWORKS, type Format } from './formats'
import { Inspector } from './Inspector'
import { templateLabel } from './labels'
import type { Copy, Theme } from './model'
import {
  baseOf,
  canvasOf,
  coverCrop,
  exportPng,
  placementFor,
  type RenderInput,
} from './render'
import { StudioSidebar } from './StudioSidebar'
import { hasPhoto, newElement, type NewElement } from './templates'
import { useImage, useImages } from './useImage'
import { VisualCanvas } from './VisualCanvas'

/** How tall each format preview under the canvas is drawn. */
const PREVIEW_HEIGHT = 180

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
 * The visual studio (CON-132 POC, `image-templates`): a template builder.
 * The base format is edited large in the middle; every other format the
 * networks publish is drawn live underneath, so a drag on the base shows at
 * once what it does to a story and a banner.
 *
 * A full-screen layer rather than a page in the frame, so the work area owes
 * nothing to the app's navigation and can be laid out however the tool needs.
 * Closing it is the only way out, and goes back to where it was opened from.
 */
export function VisualStudio({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const kit = useVisualsStore((s) => s.kit)
  const template = useCurrentTemplate()
  const theme = useVisualsStore((s) => s.theme)
  const setTheme = useVisualsStore((s) => s.setTheme)
  const storedCopy = useVisualsStore((s) => s.copy)
  const focus = useVisualsStore((s) => s.focus)
  const setFocus = useVisualsStore((s) => s.setFocus)
  const networks = useVisualsStore((s) => s.networks)
  const showSafe = useVisualsStore((s) => s.showSafe)
  const setShowSafe = useVisualsStore((s) => s.setShowSafe)
  const selected = useVisualsStore((s) => s.selected)
  const select = useVisualsStore((s) => s.select)
  const editTemplate = useVisualsStore((s) => s.editTemplate)

  const sample = {
    headline: t('visuals.sample.headline'),
    subline: t('visuals.sample.subline'),
    cta: t('visuals.sample.cta'),
  }
  const copy: Copy = storedCopy ?? sample

  const [photo, setPhoto] = useState<{ url: string; name: string } | null>(null)
  const photoImage = useImage(photo?.url ?? null)
  const logoImage = useImage(kit.logo)
  const templates = useVisualsStore((s) => s.templates)
  const images = useImages(
    templates.flatMap((tpl) =>
      tpl.elements.flatMap((e) =>
        e.kind === 'image' && e.source.kind === 'static' && e.source.src
          ? [e.source.src]
          : [],
      ),
    ),
  )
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
      theme,
      copy,
      focus,
      photo: photoImage,
      logo: logoImage,
      images,
    }),
    // `copy` is rebuilt each render from the store or the catalogue; its
    // three strings are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      template,
      kit,
      theme,
      copy.headline,
      copy.subline,
      copy.cta,
      focus,
      photoImage,
      logoImage,
      images,
    ],
  )

  const base = baseOf(template)
  const placement = useMemo(
    () => placementFor(base, input),
    // Fonts arriving change every measurement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base, input, fontsLoaded],
  )

  const takePhoto = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error(t('visuals.photo.notImage'))
      return
    }
    setPhoto({ url: URL.createObjectURL(file), name: file.name })
    setFocus({ x: 0.5, y: 0.5 })
  }

  /** A click on a preview's photo moves what every crop keeps in frame. */
  const pickFocus = (format: Format, point: { x: number; y: number }) => {
    if (!photoImage) return
    const hit = placementFor(format, input).placed.find(
      ({ element, box, empty }) =>
        !empty &&
        element.kind === 'image' &&
        element.source.kind === 'photo' &&
        point.x >= box.x &&
        point.y >= box.y &&
        point.x <= box.x + box.w &&
        point.y <= box.y + box.h,
    )
    if (!hit) return
    const { box } = hit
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

  const add = (what: NewElement) => {
    const id = crypto.randomUUID().slice(0, 8)
    editTemplate((tpl) => ({
      ...tpl,
      elements: [
        ...tpl.elements,
        newElement(what, id, base, t('visuals.element.newText')),
      ],
    }))
    select(id)
  }

  const fileName = (format: Format) =>
    `${slug(kit.name)}-${slug(templateLabel(template, t))}-${format.id}.png`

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
          // Escape lets go of the selection before it closes the studio.
          onEscapeKeyDown={(e) => {
            if (!selected) return
            e.preventDefault()
            select(null)
          }}
        >
          <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-primary px-4">
            <Dialog.Title className="text-sm font-semibold">
              {t('visuals.title')}
            </Dialog.Title>
            <span className="rounded-sm border border-border px-1.5 text-xs text-secondary-foreground">
              {t('visuals.badge')}
            </span>
            <div className="ml-auto flex items-center gap-4">
              <Segmented<Theme>
                size="sm"
                aria-label={t('visuals.theme.label')}
                value={theme}
                onChange={setTheme}
                options={[
                  { value: 'light', label: t('visuals.theme.light') },
                  { value: 'dark', label: t('visuals.theme.dark') },
                ]}
              />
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
            <aside className="w-72 shrink-0 overflow-y-auto border-r border-border bg-primary">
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
                'relative flex min-w-0 flex-1 flex-col',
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
              <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-2">
                <span className="text-xs text-secondary-foreground">
                  {t('visuals.builder.add')}
                </span>
                <Button variant="outline" size="xs" onClick={() => add('text')}>
                  <TextTIcon />
                  {t('visuals.builder.text')}
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => add('image')}
                >
                  <ImageIcon />
                  {t('visuals.builder.image')}
                </Button>
                <Button variant="outline" size="xs" onClick={() => add('box')}>
                  <SquareIcon />
                  {t('visuals.builder.box')}
                </Button>
                <span className="ml-auto text-xs text-tertiary-foreground">
                  {t('visuals.builder.editing', { format: formatLabel(base) })}
                </span>
              </div>

              <div className="flex min-h-0 flex-1 p-6">
                <BuilderCanvas
                  format={base}
                  input={input}
                  placement={placement}
                  redraw={fontsLoaded}
                  showSafe={showSafe}
                />
              </div>

              <section
                aria-label={t('visuals.builder.formats')}
                className="shrink-0 overflow-x-auto border-t border-border bg-primary px-4 py-3"
              >
                {shown.length === 0 ? (
                  <p className="text-sm text-secondary-foreground">
                    {t('visuals.empty')}
                  </p>
                ) : (
                  <div className="flex items-end gap-5">
                    {NETWORKS.filter((n) => networks.includes(n)).flatMap(
                      (network) =>
                        shown
                          .filter((f) => f.network === network)
                          .map((format) => (
                            <figure
                              key={format.id}
                              className="flex shrink-0 flex-col gap-1.5"
                            >
                              <div className="relative w-fit shadow-sm">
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
                                  <span className="text-xs">
                                    {t(`visuals.network.${format.network}`)}{' '}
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
                          )),
                    )}
                  </div>
                )}
              </section>

              {dragging && (
                <div className="pointer-events-none fixed inset-x-0 bottom-8 flex justify-center">
                  <span className="rounded-md bg-primary-foreground px-3 py-2 text-sm text-primary shadow">
                    {t('visuals.photo.dropOverlay')}
                  </span>
                </div>
              )}
            </main>

            <aside className="w-80 shrink-0 overflow-y-auto border-l border-border bg-primary">
              <Inspector
                template={template}
                placement={placement}
                shape={canvasOf(base).shape}
              />
            </aside>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
