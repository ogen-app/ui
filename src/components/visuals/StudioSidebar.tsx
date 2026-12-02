import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowCounterClockwiseIcon,
  CopyIcon,
  PlusIcon,
  TrashIcon,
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
import { NETWORKS } from './formats'
import { templateLabel } from './labels'
import type { Copy, KitColor, Slot, Template } from './model'
import { readAsDataUrl } from './readFile'
import { baseOf, type RenderInput } from './render'
import { blankTemplate, hasPhoto } from './templates'
import { VisualCanvas } from './VisualCanvas'

const SLOTS: readonly Slot[] = ['headline', 'subline', 'cta']
const KIT_COLORS: readonly KitColor[] = ['primary', 'accent', 'dark', 'light']
const LOGO_MAX_BYTES = 1024 * 1024

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-b border-border px-4 py-5">
      <SmallHeading as="h2">{title}</SmallHeading>
      {children}
    </section>
  )
}

/**
 * Everything around the design, top to bottom in the order you reach for it:
 * which template, the words and photo to try it with, the brand, and where
 * it goes. The design itself is edited on the canvas and in the inspector.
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
  const templates = useVisualsStore((s) => s.templates)
  const setTemplateId = useVisualsStore((s) => s.setTemplateId)
  const addTemplate = useVisualsStore((s) => s.addTemplate)
  const removeTemplate = useVisualsStore((s) => s.removeTemplate)
  const restoreStarters = useVisualsStore((s) => s.restoreStarters)
  const setCopy = useVisualsStore((s) => s.setCopy)
  const networks = useVisualsStore((s) => s.networks)
  const toggleNetwork = useVisualsStore((s) => s.toggleNetwork)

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
          {templates.map((tpl) => {
            const name = templateLabel(tpl, t)
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setTemplateId(tpl.id)}
                aria-pressed={tpl.id === template.id}
                className={cn(
                  'flex min-w-0 flex-col items-center gap-1.5 rounded-md border p-2 text-xs transition-colors hover:bg-secondary',
                  tpl.id === template.id
                    ? 'border-border-primary'
                    : 'border-border',
                )}
              >
                <VisualCanvas
                  format={baseOf(tpl)}
                  input={{ ...input, template: tpl }}
                  height={96}
                  redraw={redraw}
                  label={name}
                />
                <span className="w-full truncate">{name}</span>
              </button>
            )
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="xs"
            onClick={() =>
              addTemplate(
                blankTemplate(newId(), t('visuals.template.untitled')),
              )
            }
          >
            <PlusIcon />
            {t('visuals.templates.new')}
          </Button>
          <Button
            variant="outline"
            size="xs"
            onClick={() =>
              addTemplate({
                ...structuredClone(template),
                id: newId(),
                starter: undefined,
                name: t('visuals.templates.copyName', {
                  name: templateLabel(template, t),
                }),
              })
            }
          >
            <CopyIcon />
            {t('visuals.templates.duplicate')}
          </Button>
          <Button
            variant="outline"
            size="xs"
            onClick={() => removeTemplate(template.id)}
          >
            <TrashIcon className="text-destructive" />
            {t('visuals.templates.delete')}
          </Button>
          <Button variant="outline" size="xs" onClick={restoreStarters}>
            <ArrowCounterClockwiseIcon />
            {t('visuals.templates.restore')}
          </Button>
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
            {KIT_COLORS.map((role) => (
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
    </div>
  )
}

function newId(): string {
  return crypto.randomUUID().slice(0, 8)
}
