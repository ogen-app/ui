import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowCounterClockwiseIcon,
  EyeIcon,
  EyeSlashIcon,
} from '@phosphor-icons/react'
import { SmallHeading } from '@/components/page-primitives/SmallHeading'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { TextSelect } from '@/components/ui/text-select'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib'
import { useVisualsStore } from '@/stores/visualsStore'
import { toast } from '@/stores/toastStore'
import { FileDrop } from './FileDrop'
import { FONT_CHOICES } from './fonts'
import { FORMATS, NETWORKS } from './formats'
import type { ColorRole, Copy, Slot, Template } from './model'
import { TEMPLATES, hasPhoto } from './templates'
import { VisualCanvas } from './VisualCanvas'
import type { RenderInput } from './render'

const SLOTS: readonly Slot[] = ['headline', 'subline', 'cta']
const ROLES: readonly ColorRole[] = ['primary', 'accent', 'dark', 'light']
const LOGO_MAX_BYTES = 1024 * 1024
const NONE_HIDDEN: string[] = []
const THUMB = FORMATS[0]!

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-b border-border px-4 py-5">
      <SmallHeading as="h2">{title}</SmallHeading>
      {children}
    </section>
  )
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('read failed'))
    reader.readAsDataURL(file)
  })
}

/**
 * Everything that goes into the picture, top to bottom in the order you
 * reach for it: the layout, the words, the photo, the brand, where it goes,
 * and the layers to switch off.
 */
export function StudioSidebar({
  template,
  copy,
  input,
  redraw,
  photoName,
  onPhoto,
  onRemovePhoto,
}: {
  template: Template
  copy: Copy
  /** The live render input, which the template tiles reuse. */
  input: RenderInput
  redraw: number
  photoName: string | null
  onPhoto: (file: File) => void
  onRemovePhoto: () => void
}) {
  const { t } = useTranslation()
  const kit = useVisualsStore((s) => s.kit)
  const setKit = useVisualsStore((s) => s.setKit)
  const resetKit = useVisualsStore((s) => s.resetKit)
  const setTemplate = useVisualsStore((s) => s.setTemplate)
  const setCopy = useVisualsStore((s) => s.setCopy)
  const networks = useVisualsStore((s) => s.networks)
  const toggleNetwork = useVisualsStore((s) => s.toggleNetwork)
  const hidden = useVisualsStore((s) => s.hidden[template.id] ?? NONE_HIDDEN)
  const toggleLayer = useVisualsStore((s) => s.toggleLayer)

  const takeLogo = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error(t('visuals.photo.notImage'))
      return
    }
    if (file.size > LOGO_MAX_BYTES) {
      toast.error(t('visuals.brand.logoTooLarge'))
      return
    }
    const logo = await readAsDataUrl(file)
    setKit((k) => ({ ...k, logo }))
  }

  const fonts = FONT_CHOICES.map((f) => ({
    id: f.family,
    displayValue: f.family,
  }))
  const usesPhoto = hasPhoto(template)

  return (
    <div className="flex flex-col">
      <Section title={t('visuals.sections.template')}>
        <div className="grid grid-cols-2 gap-2">
          {TEMPLATES.map((tpl) => {
            const name = t(`visuals.template.${tpl.id}`)
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setTemplate(tpl.id)}
                aria-pressed={tpl.id === template.id}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-md border p-2 text-xs transition-colors hover:bg-secondary',
                  tpl.id === template.id
                    ? 'border-border-primary'
                    : 'border-border',
                )}
              >
                <VisualCanvas
                  format={THUMB}
                  input={{ ...input, template: tpl, hidden: new Set() }}
                  height={96}
                  redraw={redraw}
                  label={name}
                />
                {name}
              </button>
            )
          })}
        </div>
      </Section>

      <Section title={t('visuals.sections.copy')}>
        {SLOTS.map((slot) => {
          const id = `visuals-copy-${slot}`
          const onChange = (value: string) =>
            setCopy({ ...copy, [slot]: value })
          return (
            <div key={slot} className="flex flex-col gap-1.5">
              <Label htmlFor={id}>{t(`visuals.copy.${slot}`)}</Label>
              {slot === 'cta' ? (
                <Input
                  id={id}
                  value={copy[slot]}
                  onChange={(e) => onChange(e.target.value)}
                />
              ) : (
                <Textarea
                  id={id}
                  value={copy[slot]}
                  onChange={(e) => onChange(e.target.value)}
                />
              )}
            </div>
          )
        })}
      </Section>

      <Section title={t('visuals.sections.photo')}>
        {usesPhoto ? (
          <>
            <FileDrop accept="image/*" onFile={onPhoto}>
              {photoName ?? t('visuals.photo.drop')}
            </FileDrop>
            {photoName && (
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-secondary-foreground">
                  {t('visuals.photo.focusHint')}
                </p>
                <Button variant="outline" size="xs" onClick={onRemovePhoto}>
                  {t('visuals.photo.remove')}
                </Button>
              </div>
            )}
          </>
        ) : (
          <p className="text-xs text-secondary-foreground">
            {t('visuals.photo.unused')}
          </p>
        )}
      </Section>

      <Section title={t('visuals.sections.brand')}>
        <p className="text-xs text-secondary-foreground">
          {t('visuals.brand.stub')}
        </p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="visuals-brand-name">{t('visuals.brand.name')}</Label>
          <Input
            id="visuals-brand-name"
            value={kit.name}
            onChange={(e) => setKit((k) => ({ ...k, name: e.target.value }))}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>{t('visuals.brand.logo')}</Label>
          <FileDrop
            accept="image/png,image/svg+xml,image/webp,image/jpeg"
            onFile={takeLogo}
          >
            {kit.logo ? (
              <img
                src={kit.logo}
                alt={t('visuals.brand.logoAlt')}
                className="max-h-10 max-w-full object-contain"
              />
            ) : (
              t('visuals.brand.logoDrop')
            )}
          </FileDrop>
          {kit.logo ? (
            <Button
              variant="outline"
              size="xs"
              className="self-start"
              onClick={() => setKit((k) => ({ ...k, logo: null }))}
            >
              {t('visuals.brand.removeLogo')}
            </Button>
          ) : (
            <p className="text-xs text-secondary-foreground">
              {t('visuals.brand.logoHint')}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Label>{t('visuals.brand.colors')}</Label>
          <div className="grid grid-cols-2 gap-2">
            {ROLES.map((role) => (
              <label
                key={role}
                className="flex items-center gap-2 rounded-md border border-border p-1.5 text-xs"
              >
                <input
                  type="color"
                  value={kit.colors[role]}
                  onChange={(e) =>
                    setKit((k) => ({
                      ...k,
                      colors: { ...k.colors, [role]: e.target.value },
                    }))
                  }
                  className="size-7 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="flex flex-col">
                  <span className="text-foreground">
                    {t(`visuals.brand.color.${role}`)}
                  </span>
                  <span className="font-mono text-tertiary-foreground uppercase">
                    {kit.colors[role]}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </div>
        {(['display', 'body'] as const).map((face) => (
          <div key={face} className="flex flex-col gap-1.5">
            <Label htmlFor={`visuals-font-${face}`}>
              {t(`visuals.brand.font.${face}`)}
            </Label>
            <TextSelect
              id={`visuals-font-${face}`}
              value={kit.fonts[face]}
              elements={fonts}
              size="default"
              onValueChange={(family) =>
                setKit((k) => ({ ...k, fonts: { ...k.fonts, [face]: family } }))
              }
            />
          </div>
        ))}
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={resetKit}
        >
          <ArrowCounterClockwiseIcon />
          {t('visuals.brand.reset')}
        </Button>
      </Section>

      <Section title={t('visuals.sections.networks')}>
        {NETWORKS.map((network) => (
          <div key={network} className="flex items-center justify-between">
            <span className="text-sm">{t(`visuals.network.${network}`)}</span>
            <Switch
              checked={networks.includes(network)}
              onCheckedChange={() => toggleNetwork(network)}
              aria-label={t(`visuals.network.${network}`)}
            />
          </div>
        ))}
      </Section>

      <Section title={t('visuals.sections.layers')}>
        {/* Top of the stack first, as in every layers panel. */}
        <ul className="flex flex-col">
          {[...template.layers].reverse().map((layer) => {
            const name = t(`visuals.layer.${layer.id}`)
            const off = hidden.includes(layer.id)
            return (
              <li
                key={layer.id}
                className="flex items-center justify-between py-1 text-sm"
              >
                <span className={cn(off && 'text-tertiary-foreground')}>
                  {name}
                </span>
                <Button
                  variant="ghost"
                  size="smIcon"
                  onClick={() => toggleLayer(template.id, layer.id)}
                  aria-label={t(
                    off ? 'visuals.showLayer' : 'visuals.hideLayer',
                    {
                      layer: name,
                    },
                  )}
                >
                  {off ? <EyeSlashIcon /> : <EyeIcon />}
                </Button>
              </li>
            )
          })}
        </ul>
      </Section>
    </div>
  )
}
