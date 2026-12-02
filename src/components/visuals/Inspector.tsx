import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  EyeIcon,
  EyeSlashIcon,
  LockIcon,
  LockOpenIcon,
  TrashIcon,
} from '@phosphor-icons/react'
import { SmallHeading } from '@/components/page-primitives/SmallHeading'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Segmented } from '@/components/ui/segmented'
import { Switch } from '@/components/ui/switch'
import { TextSelect } from '@/components/ui/text-select'
import { Textarea } from '@/components/ui/textarea'
import { formatList } from '@/lib/intl'
import { toast } from '@/stores/toastStore'
import { useVisualsStore } from '@/stores/visualsStore'
import { FileDrop } from './FileDrop'
import { FORMATS } from './formats'
import { overriddenIn, spanOf, type Placed, type Placement } from './layout'
import { elementLabel, templateLabel } from './labels'
import type {
  Axis,
  AxisRule,
  ColorRole,
  Edge,
  Element,
  Fill,
  ImageElement,
  Mode,
  Shape,
  Slot,
  Template,
  TextElement,
  TextSizing,
  TextStyle,
} from './model'
import { isArea } from './model'
import { readAsDataUrl } from './readFile'
import {
  MODES,
  dependentsOf,
  fitRule,
  pinsOf,
  removeElement,
  withEdge,
  withMode,
  withTarget,
  writeRule,
  type PinSide,
} from './rules'

const ROLES: readonly ColorRole[] = [
  'background',
  'text',
  'primary',
  'accent',
  'dark',
  'light',
]
const SLOTS: readonly Slot[] = ['headline', 'subline', 'cta']
const WEIGHTS = [400, 600, 700, 800] as const
const EDGES: readonly Edge[] = ['start', 'center', 'end']
const FADES = ['none', 'top', 'bottom', 'left', 'right'] as const
const IMAGE_MAX_BYTES = 1024 * 1024

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-b border-border px-4 py-4">
      <SmallHeading as="h3">{title}</SmallHeading>
      {children}
    </section>
  )
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor?: string
  children: ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Label htmlFor={htmlFor} className="text-xs text-secondary-foreground">
        {label}
      </Label>
      {children}
    </div>
  )
}

/** A number that can be typed through half-states ("-", "1.") without a fight. */
function NumberField({
  label,
  value,
  onChange,
  step = 1,
  min,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  step?: number
  min?: number
}) {
  const [draft, setDraft] = useState(String(value))
  // A value changed from outside (a drag, another control) replaces the draft.
  const [shown, setShown] = useState(value)
  if (shown !== value) {
    setShown(value)
    setDraft(String(value))
  }
  return (
    <Field label={label}>
      <Input
        type="number"
        inputSize="sm"
        step={step}
        min={min}
        value={draft}
        aria-label={label}
        onChange={(e) => {
          setDraft(e.target.value)
          const n = parseFloat(e.target.value)
          if (Number.isFinite(n))
            onChange(min !== undefined ? Math.max(min, n) : n)
        }}
        className="px-2"
      />
    </Field>
  )
}

function Pick<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly { id: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <Field label={label}>
      <TextSelect
        value={value}
        ariaLabel={label}
        size="sm"
        variant="button"
        className="w-full min-w-0"
        elements={options.map((o) => ({ id: o.id, displayValue: o.label }))}
        onValueChange={(v) => onChange(v as T)}
      />
    </Field>
  )
}

function RolePick({
  label,
  value,
  onChange,
}: {
  label: string
  value: ColorRole
  onChange: (role: ColorRole) => void
}) {
  const { t } = useTranslation()
  return (
    <Pick
      label={label}
      value={value}
      onChange={onChange}
      options={ROLES.map((r) => ({ id: r, label: t(`visuals.role.${r}`) }))}
    />
  )
}

type Context = {
  template: Template
  placement: Placement
  shape: Shape
}

/**
 * The right-hand panel: the selected element's settings, or the template's
 * when nothing is selected. Every position control keeps the element where
 * it is and changes only how it will move in the other formats (`rules.ts`).
 */
export function Inspector({ template, placement, shape }: Context) {
  const selected = useVisualsStore((s) => s.selected)
  const placed = selected ? placement.byId.get(selected) : undefined
  if (!placed) return <TemplateSettings template={template} />
  return (
    <ElementSettings
      key={placed.element.id}
      placed={placed}
      template={template}
      placement={placement}
      shape={shape}
    />
  )
}

function TemplateSettings({ template }: { template: Template }) {
  const { t } = useTranslation()
  const editTemplate = useVisualsStore((s) => s.editTemplate)
  return (
    <div className="flex flex-col">
      <Section title={t('visuals.inspector.template')}>
        <Field
          label={t('visuals.inspector.name')}
          htmlFor="visuals-template-name"
        >
          <Input
            id="visuals-template-name"
            inputSize="sm"
            value={template.name ?? ''}
            placeholder={templateLabel(template, t)}
            onChange={(e) =>
              editTemplate((tpl) => ({ ...tpl, name: e.target.value || null }))
            }
          />
        </Field>
        <Pick
          label={t('visuals.inspector.base')}
          value={template.base}
          onChange={(base) => editTemplate((tpl) => ({ ...tpl, base }))}
          options={FORMATS.map((f) => ({
            id: f.id,
            label: t('visuals.formatLabel', {
              network: t(`visuals.network.${f.network}`),
              use: t(`visuals.format.${f.use}`),
              ratio: f.ratio,
            }),
          }))}
        />
        <RolePick
          label={t('visuals.inspector.background')}
          value={template.background}
          onChange={(background) =>
            editTemplate((tpl) => ({ ...tpl, background }))
          }
        />
      </Section>
      <p className="px-4 py-4 text-xs text-secondary-foreground">
        {t('visuals.inspector.hint')}
      </p>
    </div>
  )
}

function ElementSettings({
  placed,
  template,
  placement,
  shape,
}: Context & { placed: Placed }) {
  const { t } = useTranslation()
  const editTemplate = useVisualsStore((s) => s.editTemplate)
  const editElement = useVisualsStore((s) => s.editElement)
  const select = useVisualsStore((s) => s.select)
  // Settings edit the base element; position goes through `writeRule`, which
  // knows when the base format's own shape has an override.
  const base = template.elements.find((e) => e.id === placed.element.id)
  if (!base) return null
  const element = base
  const id = element.id
  const update = (patch: Partial<Element>) =>
    editElement(id, (e) => ({ ...e, ...patch }) as Element)

  return (
    <div className="flex flex-col">
      <Section title={t(`visuals.kind.${element.kind}`)}>
        <div className="flex items-end gap-1">
          <div className="min-w-0 flex-1">
            <Field
              label={t('visuals.inspector.name')}
              htmlFor="visuals-element-name"
            >
              <Input
                id="visuals-element-name"
                inputSize="sm"
                value={element.name ?? ''}
                placeholder={elementLabel({ ...element, name: undefined }, t)}
                onChange={(e) => update({ name: e.target.value || undefined })}
              />
            </Field>
          </div>
          <Button
            variant="ghost"
            size="smIcon"
            aria-label={t(
              element.hidden ? 'visuals.menu.unhide' : 'visuals.menu.hide',
            )}
            onClick={() => update({ hidden: !element.hidden })}
          >
            {element.hidden ? <EyeSlashIcon /> : <EyeIcon />}
          </Button>
          <Button
            variant="ghost"
            size="smIcon"
            aria-label={t(
              element.locked ? 'visuals.menu.unlock' : 'visuals.menu.lock',
            )}
            onClick={() => update({ locked: !element.locked })}
          >
            {element.locked ? <LockIcon /> : <LockOpenIcon />}
          </Button>
          <Button
            variant="ghost"
            size="smIcon"
            aria-label={t('visuals.menu.delete')}
            onClick={() => {
              editTemplate((tpl) => removeElement(tpl, id, placement))
              select(null)
            }}
          >
            <TrashIcon className="text-destructive" />
          </Button>
        </div>
      </Section>

      {element.kind === 'text' ? (
        <TextContent element={element} update={update} />
      ) : (
        <ImageContent element={element} update={update} />
      )}

      <Section title={t('visuals.inspector.position')}>
        {(['x', 'y'] as const).map((axis) => (
          <AxisEditor
            key={axis}
            axis={axis}
            placed={placed}
            template={template}
            placement={placement}
            shape={shape}
          />
        ))}
        <OverrideNote template={template} id={id} />
      </Section>

      {/* A box — fixed words left blank — has no type to set. */}
      {element.kind === 'text' && (element.slot || element.content.trim()) && (
        <TextSettings
          placed={placed}
          element={element}
          placement={placement}
          shape={shape}
        />
      )}

      <FillSettings element={element} update={update} />
    </div>
  )
}

function OverrideNote({ template, id }: { template: Template; id: string }) {
  const { t } = useTranslation()
  const shapes = overriddenIn(template, id)
  if (shapes.length === 0) return null
  return (
    <p className="text-xs text-secondary-foreground">
      {t('visuals.inspector.overridden', {
        shapes: formatList(shapes.map((s) => t(`visuals.shape.${s}`))),
      })}
    </p>
  )
}

function TextContent({
  element,
  update,
}: {
  element: TextElement
  update: (patch: Partial<TextElement>) => void
}) {
  const { t } = useTranslation()
  return (
    <Section title={t('visuals.inspector.content')}>
      <Segmented
        size="sm"
        fill
        aria-label={t('visuals.inspector.content')}
        value={element.slot ? 'post' : 'fixed'}
        onChange={(v) =>
          update(
            v === 'post'
              ? { slot: element.slot ?? 'headline' }
              : { slot: null },
          )
        }
        options={[
          { value: 'post', label: t('visuals.inspector.fromPost') },
          { value: 'fixed', label: t('visuals.inspector.fixed') },
        ]}
      />
      {element.slot ? (
        <Pick
          label={t('visuals.inspector.slot')}
          value={element.slot}
          onChange={(slot) => update({ slot })}
          options={SLOTS.map((s) => ({ id: s, label: t(`visuals.slot.${s}`) }))}
        />
      ) : (
        <Field
          label={t('visuals.inspector.words')}
          htmlFor="visuals-element-words"
        >
          <Textarea
            id="visuals-element-words"
            value={element.content}
            placeholder={t('visuals.inspector.wordsHint')}
            onChange={(e) => update({ content: e.target.value })}
          />
        </Field>
      )}
    </Section>
  )
}

function ImageContent({
  element,
  update,
}: {
  element: ImageElement
  update: (patch: Partial<ImageElement>) => void
}) {
  const { t } = useTranslation()
  const { source } = element
  const take = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error(t('visuals.photo.notImage'))
      return
    }
    if (file.size > IMAGE_MAX_BYTES) {
      toast.error(t('visuals.inspector.imageTooLarge'))
      return
    }
    update({ source: { kind: 'static', src: await readAsDataUrl(file) } })
  }
  return (
    <Section title={t('visuals.inspector.content')}>
      <Pick
        label={t('visuals.inspector.source')}
        value={source.kind}
        onChange={(kind) =>
          update({
            source:
              kind === 'logo'
                ? { kind, color: 'text' }
                : kind === 'static'
                  ? { kind, src: null }
                  : { kind },
            fit: kind === 'photo' ? 'cover' : 'contain',
          })
        }
        options={(['photo', 'logo', 'static'] as const).map((k) => ({
          id: k,
          label: t(`visuals.source.${k}`),
        }))}
      />
      {source.kind === 'photo' && (
        <p className="text-xs text-secondary-foreground">
          {t('visuals.inspector.photoHint')}
        </p>
      )}
      {source.kind === 'static' && (
        <FileDrop
          accept="image/png,image/svg+xml,image/webp,image/jpeg"
          onFile={take}
        >
          {source.src ? (
            <img
              src={source.src}
              alt={t('visuals.inspector.imageAlt')}
              className="max-h-16 max-w-full object-contain"
            />
          ) : (
            t('visuals.inspector.imageDrop')
          )}
        </FileDrop>
      )}
      {source.kind === 'logo' && (
        <RolePick
          label={t('visuals.inspector.wordmark')}
          value={source.color}
          onChange={(color) => update({ source: { kind: 'logo', color } })}
        />
      )}
      <Segmented
        size="sm"
        fill
        aria-label={t('visuals.inspector.fit')}
        value={element.fit}
        onChange={(fit) => update({ fit })}
        options={[
          { value: 'cover', label: t('visuals.inspector.cover') },
          { value: 'contain', label: t('visuals.inspector.contain') },
        ]}
      />
    </Section>
  )
}

/** Whether the content, not the rule, sizes this axis. */
function autoSized(element: Element, axis: Axis): boolean {
  if (element.kind !== 'text') return false
  if (axis === 'x')
    return element.sizing === 'auto' && element.x.mode !== 'stretch'
  return element.sizing !== 'fixed'
}

function AxisEditor({
  axis,
  placed,
  template,
  placement,
  shape,
}: Context & { axis: Axis; placed: Placed }) {
  const { t } = useTranslation()
  const editTemplate = useVisualsStore((s) => s.editTemplate)
  const { element, box } = placed
  const rule = element[axis]
  const span = spanOf(box, axis)
  const id = element.id

  const write = (next: AxisRule, sizing?: TextSizing) =>
    editTemplate((tpl) => {
      let out = writeRule(tpl, id, axis, next, shape)
      if (sizing)
        out = {
          ...out,
          elements: out.elements.map((e) =>
            e.id === id && e.kind === 'text' ? { ...e, sizing } : e,
          ),
        }
      return out
    })

  const setMode = (mode: Mode) => {
    const next = withMode(rule, mode, axis, span, placement)
    // A stretched axis is sized by its pins, so text there stops sizing
    // itself that way: wider text wraps, taller text is a fixed box.
    let sizing: TextSizing | undefined
    if (element.kind === 'text' && mode === 'stretch') {
      if (axis === 'x' && element.sizing === 'auto') sizing = 'autoHeight'
      if (axis === 'y' && element.sizing !== 'fixed') sizing = 'fixed'
    }
    write(next, sizing)
  }

  const excluded = dependentsOf(template, id)
  const targets = [
    { id: 'canvas', label: t('visuals.target.canvas') },
    { id: 'safe', label: t('visuals.target.safe') },
    ...template.elements
      .filter((e) => e.id !== id && !excluded.has(e.id))
      .map((e) => ({ id: e.id, label: elementLabel(e, t) })),
  ]

  const setOffset = (side: PinSide, offset: number) => {
    const pin = pinsOf(rule).find(([s]) => s === side)?.[1]
    if (!pin) return
    write({ ...rule, [side]: { ...pin, offset } } as AxisRule)
  }

  return (
    <div className="flex flex-col gap-2">
      <Pick
        label={t(`visuals.axis.${axis}`)}
        value={rule.mode}
        onChange={setMode}
        options={MODES.map((m) => ({
          id: m,
          label: t(`visuals.mode.${axis}.${m}`),
        }))}
      />
      {pinsOf(rule).map(([side, pin]) => {
        const toElement = !isArea(pin.to)
        return (
          <div
            key={side}
            className="flex flex-col gap-2 border-l-2 border-border pl-2"
          >
            <div className="grid grid-cols-[1fr_4.5rem] gap-2">
              <Pick
                label={t(`visuals.side.${axis}.${side}`)}
                value={pin.to}
                onChange={(to) =>
                  write(withTarget(rule, side, to, axis, span, placement))
                }
                options={targets}
              />
              <NumberField
                label={t('visuals.inspector.offset')}
                value={pin.offset}
                onChange={(n) => setOffset(side, Math.round(n))}
              />
            </div>
            {toElement && (
              <Pick
                label={t('visuals.inspector.edge')}
                value={pin.edge}
                onChange={(edge) =>
                  write(withEdge(rule, side, edge, axis, span, placement))
                }
                options={EDGES.map((e) => ({
                  id: e,
                  label: t(`visuals.edge.${axis}.${e}`),
                }))}
              />
            )}
          </div>
        )
      })}
      {rule.mode === 'scale' && (
        <div className="grid grid-cols-[1fr_4rem_4rem] gap-2">
          <Pick
            label={t('visuals.inspector.shareOf')}
            value={rule.to}
            onChange={(to) =>
              write(withTarget(rule, 'scale', to, axis, span, placement))
            }
            options={
              targets.slice(0, 2) as { id: 'canvas' | 'safe'; label: string }[]
            }
          />
          <NumberField
            label={t('visuals.inspector.from')}
            value={Math.round(rule.start * 1000) / 10}
            step={0.5}
            onChange={(n) => write({ ...rule, start: n / 100 })}
          />
          <NumberField
            label={t('visuals.inspector.share')}
            value={Math.round(rule.size * 1000) / 10}
            step={0.5}
            min={0}
            onChange={(n) => write({ ...rule, size: n / 100 })}
          />
        </div>
      )}
      {'size' in rule && rule.mode !== 'scale' && !autoSized(element, axis) && (
        <NumberField
          label={t(`visuals.dimension.${axis}`)}
          value={rule.size}
          min={1}
          onChange={(n) => write({ ...rule, size: Math.round(n) })}
        />
      )}
    </div>
  )
}

function TextSettings({
  placed,
  element,
  placement,
  shape,
}: {
  placed: Placed
  element: TextElement
  placement: Placement
  shape: Shape
}) {
  const { t } = useTranslation()
  const editTemplate = useVisualsStore((s) => s.editTemplate)
  const editElement = useVisualsStore((s) => s.editElement)
  const style = element.style
  const set = (patch: Partial<TextStyle>) =>
    editElement(element.id, (e) =>
      e.kind === 'text' ? { ...e, style: { ...e.style, ...patch } } : e,
    )

  /** A new sizing keeps the box where it is: the rules take its current size. */
  const setSizing = (sizing: TextSizing) =>
    editTemplate((tpl) => {
      let next: Template = {
        ...tpl,
        elements: tpl.elements.map((e) =>
          e.id === element.id && e.kind === 'text' ? { ...e, sizing } : e,
        ),
      }
      for (const axis of ['x', 'y'] as const)
        next = writeRule(
          next,
          element.id,
          axis,
          fitRule(
            placed.element[axis],
            axis,
            spanOf(placed.box, axis),
            placement,
          ),
          shape,
        )
      return next
    })

  return (
    <Section title={t('visuals.inspector.text')}>
      <Pick
        label={t('visuals.inspector.sizing')}
        value={element.sizing}
        onChange={setSizing}
        options={(['auto', 'autoHeight', 'fixed'] as const).map((s) => ({
          id: s,
          label: t(`visuals.sizing.${s}`),
        }))}
      />
      <p className="text-xs text-secondary-foreground">
        {t(`visuals.sizingHint.${element.sizing}`)}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Pick
          label={t('visuals.inspector.face')}
          value={style.face}
          onChange={(face) => set({ face })}
          options={(['display', 'body'] as const).map((f) => ({
            id: f,
            label: t(`visuals.brand.font.${f}`),
          }))}
        />
        <Pick
          label={t('visuals.inspector.weight')}
          value={String(style.weight)}
          onChange={(w) => set({ weight: Number(w) })}
          options={WEIGHTS.map((w) => ({
            id: String(w),
            label: t(`visuals.weight.${w}`),
          }))}
        />
        <NumberField
          label={t('visuals.inspector.fontSize')}
          value={style.size}
          min={1}
          onChange={(size) =>
            set({ size, minSize: Math.min(style.minSize, size) })
          }
        />
        {element.sizing !== 'auto' && (
          <NumberField
            label={t('visuals.inspector.minSize')}
            value={style.minSize}
            min={1}
            onChange={(minSize) =>
              set({ minSize: Math.min(minSize, style.size) })
            }
          />
        )}
        <NumberField
          label={t('visuals.inspector.lineHeight')}
          value={style.lineHeight}
          step={0.05}
          min={0.5}
          onChange={(lineHeight) => set({ lineHeight })}
        />
        <NumberField
          label={t('visuals.inspector.tracking')}
          value={style.tracking}
          step={0.01}
          onChange={(tracking) => set({ tracking })}
        />
        {element.sizing !== 'auto' && (
          <NumberField
            label={t('visuals.inspector.maxLines')}
            value={style.maxLines}
            min={0}
            onChange={(n) => set({ maxLines: Math.round(n) })}
          />
        )}
        <RolePick
          label={t('visuals.inspector.color')}
          value={style.color}
          onChange={(color) => set({ color })}
        />
      </div>
      <Field label={t('visuals.inspector.align')}>
        <Segmented
          size="sm"
          fill
          aria-label={t('visuals.inspector.align')}
          value={style.align}
          onChange={(align) => set({ align })}
          options={(['left', 'center', 'right'] as const).map((a) => ({
            value: a,
            label: t(`visuals.align.${a}`),
          }))}
        />
      </Field>
      {element.sizing === 'fixed' && (
        <Field label={t('visuals.inspector.valign')}>
          <Segmented
            size="sm"
            fill
            aria-label={t('visuals.inspector.valign')}
            value={style.valign}
            onChange={(valign) => set({ valign })}
            options={(['top', 'middle', 'bottom'] as const).map((a) => ({
              value: a,
              label: t(`visuals.valign.${a}`),
            }))}
          />
        </Field>
      )}
      <label className="flex items-center justify-between text-sm">
        {t('visuals.inspector.uppercase')}
        <Switch
          checked={style.uppercase}
          onCheckedChange={(uppercase) => set({ uppercase })}
        />
      </label>
    </Section>
  )
}

function FillSettings({
  element,
  update,
}: {
  element: Element
  update: (patch: Partial<Element>) => void
}) {
  const { t } = useTranslation()
  const fill = element.fill
  const setFill = (patch: Partial<Fill>) =>
    fill && update({ fill: { ...fill, ...patch } })
  return (
    <Section title={t('visuals.inspector.backgroundFill')}>
      <label className="flex items-center justify-between text-sm">
        {t('visuals.inspector.fillOn')}
        <Switch
          checked={fill !== null}
          onCheckedChange={(on) =>
            update({
              fill: on ? { color: 'accent', opacity: 1, fade: null } : null,
            })
          }
        />
      </label>
      {fill && (
        <div className="grid grid-cols-2 gap-2">
          <RolePick
            label={t('visuals.inspector.color')}
            value={fill.color}
            onChange={(color) => setFill({ color })}
          />
          <NumberField
            label={t('visuals.inspector.opacity')}
            value={Math.round(fill.opacity * 100)}
            min={0}
            onChange={(n) => setFill({ opacity: Math.min(100, n) / 100 })}
          />
          <Pick
            label={t('visuals.inspector.fade')}
            value={fill.fade ?? 'none'}
            onChange={(f) => setFill({ fade: f === 'none' ? null : f })}
            options={FADES.map((f) => ({
              id: f,
              label: t(`visuals.fade.${f}`),
            }))}
          />
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label={t('visuals.inspector.radius')}
          value={element.radius}
          min={0}
          onChange={(radius) => update({ radius: Math.round(radius) })}
        />
        {element.kind === 'text' && (
          <>
            <NumberField
              label={t('visuals.inspector.padX')}
              value={element.padX}
              min={0}
              onChange={(padX) => update({ padX: Math.round(padX) })}
            />
            <NumberField
              label={t('visuals.inspector.padY')}
              value={element.padY}
              min={0}
              onChange={(padY) => update({ padY: Math.round(padY) })}
            />
          </>
        )}
      </div>
    </Section>
  )
}
