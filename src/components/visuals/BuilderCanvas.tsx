import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { CheckIcon } from '@phosphor-icons/react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib'
import { useVisualsStore } from '@/stores/visualsStore'
import type { Format } from './formats'
import { hitTest, spanOf, type Placed, type Placement } from './layout'
import { elementLabel } from './labels'
import type { Axis, AxisRule, Box, Element, Template } from './model'
import { isArea } from './model'
import type { RenderInput } from './render'
import { canvasOf } from './render'
import {
  anchorIn,
  fitRule,
  nudged,
  pinsOf,
  removeElement,
  reorder,
  writeRule,
  type Reorder,
} from './rules'
import { VisualCanvas } from './VisualCanvas'

/** Smallest box a resize leaves, in format pixels. */
const MIN_SIZE = 8

type Drag = {
  id: string
  /** -1, 0 or 1 per axis: which edges move. Both 0 is a move. */
  dir: { x: -1 | 0 | 1; y: -1 | 0 | 1 }
  origin: { x: number; y: number }
  box: Box
  placement: Placement
}

const HANDLES: Drag['dir'][] = [
  { x: -1, y: -1 },
  { x: 0, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: 0 },
]

function moved(box: Box, drag: Drag, dx: number, dy: number): Box {
  const { dir } = drag
  if (dir.x === 0 && dir.y === 0)
    return { ...box, x: box.x + dx, y: box.y + dy }
  let { x, y, w, h } = box
  if (dir.x === -1) {
    const d = Math.min(dx, w - MIN_SIZE)
    x += d
    w -= d
  } else if (dir.x === 1) w = Math.max(MIN_SIZE, w + dx)
  if (dir.y === -1) {
    const d = Math.min(dy, h - MIN_SIZE)
    y += d
    h -= d
  } else if (dir.y === 1) h = Math.max(MIN_SIZE, h + dy)
  return { x, y, w, h }
}

/** Whether a key press belongs to a field rather than to the canvas. */
function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  return (
    !!el &&
    (el.tagName === 'INPUT' ||
      el.tagName === 'TEXTAREA' ||
      el.tagName === 'SELECT' ||
      el.isContentEditable)
  )
}

function newId(): string {
  return crypto.randomUUID().slice(0, 8)
}

/**
 * The base format, drawn large and editable: click to select, drag to move,
 * pull a handle to resize. Every gesture is written back as the element's
 * existing constraints with new numbers (`rules.ts`), so the other formats
 * follow it live.
 *
 * There is no layers panel. The order is changed and a buried element
 * reached from the right-click menu, which lists everything under the
 * pointer; Alt-click selects the next one down.
 */
export function BuilderCanvas({
  format,
  input,
  placement,
  redraw,
  showSafe,
}: {
  format: Format
  input: RenderInput
  placement: Placement
  redraw: number
  showSafe: boolean
}) {
  const { t } = useTranslation()
  const template = input.template
  const selected = useVisualsStore((s) => s.selected)
  const select = useVisualsStore((s) => s.select)
  const editTemplate = useVisualsStore((s) => s.editTemplate)
  const shape = canvasOf(format).shape

  const frame = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(480)
  useLayoutEffect(() => {
    const el = frame.current
    if (!el) return
    const fit = () => {
      const { width, height: h } = el.getBoundingClientRect()
      const byWidth = (width * format.height) / format.width
      setHeight(Math.max(200, Math.floor(Math.min(h, byWidth))))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    return () => observer.disconnect()
  }, [format.width, format.height])
  const scale = height / format.height
  const width = format.width * scale

  const [drag, setDrag] = useState<Drag | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [menu, setMenu] = useState<{
    x: number
    y: number
    hits: Placed[]
  } | null>(null)

  const current = selected ? placement.byId.get(selected) : undefined

  const point = (e: { clientX: number; clientY: number }, el: HTMLElement) => {
    const rect = el.getBoundingClientRect()
    return {
      x: (e.clientX - rect.left) / scale,
      y: (e.clientY - rect.top) / scale,
    }
  }

  const beginDrag = (
    e: PointerEvent<HTMLElement>,
    placed: Placed,
    dir: Drag['dir'],
    surface: HTMLElement,
  ) => {
    if (placed.element.locked) return
    surface.setPointerCapture(e.pointerId)
    setDrag({
      id: placed.element.id,
      dir,
      origin: point(e, surface),
      box: placed.box,
      placement,
    })
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const p = point(e, e.currentTarget)
    const hits = hitTest(placement, p)
    let target = hits[0]
    // Alt-click goes one deeper than the current selection.
    if (e.altKey && selected) {
      const at = hits.findIndex((h) => h.element.id === selected)
      if (at >= 0) target = hits[(at + 1) % hits.length]
    }
    if (!target) {
      select(null)
      return
    }
    select(target.element.id)
    beginDrag(e, target, { x: 0, y: 0 }, e.currentTarget)
  }

  const surface = useRef<HTMLDivElement>(null)

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = surface.current
    if (!el) return
    const p = point(e, el)
    if (!drag) {
      setHover(hitTest(placement, p)[0]?.element.id ?? null)
      return
    }
    const placed = drag.placement.byId.get(drag.id)
    if (!placed) return
    const box = moved(drag.box, drag, p.x - drag.origin.x, p.y - drag.origin.y)
    const { element } = placed
    const resizedX = drag.dir.x !== 0
    const resizedY = drag.dir.y !== 0
    editTemplate((tpl) => {
      let next = tpl
      const write = (axis: Axis, rule: AxisRule) => {
        next = writeRule(next, drag.id, axis, rule, shape)
      }
      write('x', fitRule(element.x, 'x', spanOf(box, 'x'), drag.placement))
      write('y', fitRule(element.y, 'y', spanOf(box, 'y'), drag.placement))
      // Pulling a text box's side fixes its width; its top or foot, its
      // height — Figma's rule for auto-sized text.
      if (element.kind === 'text' && (resizedX || resizedY)) {
        const sizing = resizedY
          ? 'fixed'
          : element.sizing === 'auto'
            ? 'autoHeight'
            : element.sizing
        if (sizing !== element.sizing)
          next = {
            ...next,
            elements: next.elements.map((e) =>
              e.id === drag.id ? ({ ...e, sizing } as Element) : e,
            ),
          }
      }
      return next
    })
  }

  const endDrag = () => setDrag(null)

  const act = (what: Reorder | 'duplicate' | 'hide' | 'lock' | 'delete') => {
    if (!selected) return
    editTemplate((tpl) => edit(tpl, selected, what, placement))
    if (what === 'delete') select(null)
  }

  // Delete and arrow keys act on the selection when no field has focus.
  const keys = useRef({ selected, act })
  useEffect(() => {
    keys.current = { selected, act }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!keys.current.selected || typing(e.target)) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        keys.current.act('delete')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const hidden = template.elements.filter((e) => e.hidden)
  const box = (b: Box) => ({
    left: b.x * scale,
    top: b.y * scale,
    width: b.w * scale,
    height: b.h * scale,
  })

  return (
    <div
      ref={frame}
      className="flex min-h-0 flex-1 items-center justify-center"
    >
      <div className="relative shadow-sm" style={{ width, height }}>
        <VisualCanvas
          format={format}
          input={input}
          height={height}
          redraw={redraw}
          label={t('visuals.builder.canvas')}
        />
        {showSafe && Object.values(format.safe).some((v) => v > 0) && (
          <div
            aria-hidden
            className="pointer-events-none absolute border border-dashed border-accent"
            style={box(placement.safe)}
          />
        )}
        <div
          ref={surface}
          className={cn(
            'absolute inset-0',
            drag ? 'cursor-grabbing' : 'cursor-default',
          )}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onPointerLeave={() => !drag && setHover(null)}
          onContextMenu={(e) => {
            e.preventDefault()
            const hits = hitTest(placement, point(e, e.currentTarget))
            if (hits[0] && !hits.some((h) => h.element.id === selected))
              select(hits[0].element.id)
            setMenu({ x: e.clientX, y: e.clientY, hits })
          }}
        >
          {hover && hover !== selected && placement.byId.get(hover) && (
            <div
              aria-hidden
              className="pointer-events-none absolute border border-accent opacity-60"
              style={box(placement.byId.get(hover)!.box)}
            />
          )}
          {current && (
            <Pins placed={current} placement={placement} scale={scale} />
          )}
          {current && (
            <div
              aria-hidden
              className={cn(
                'pointer-events-none absolute border-2 border-accent',
                current.empty && 'border-dashed',
              )}
              style={box(current.box)}
            >
              {!current.element.locked &&
                !current.empty &&
                HANDLES.map((dir) => (
                  <span
                    key={`${dir.x}${dir.y}`}
                    className="pointer-events-auto absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-xs border border-accent bg-primary"
                    style={{
                      left: `${((dir.x + 1) / 2) * 100}%`,
                      top: `${((dir.y + 1) / 2) * 100}%`,
                      cursor:
                        dir.x === 0
                          ? 'ns-resize'
                          : dir.y === 0
                            ? 'ew-resize'
                            : dir.x === dir.y
                              ? 'nwse-resize'
                              : 'nesw-resize',
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      if (surface.current)
                        beginDrag(e, current, dir, surface.current)
                    }}
                  />
                ))}
            </div>
          )}
        </div>
      </div>

      <DropdownMenu
        open={menu !== null}
        onOpenChange={(o) => !o && setMenu(null)}
      >
        <DropdownMenuTrigger asChild>
          <span
            aria-hidden
            className="pointer-events-none fixed size-0"
            style={{ left: menu?.x ?? 0, top: menu?.y ?? 0 }}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-52">
          {menu && menu.hits.length > 0 && (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                {t('visuals.menu.select')}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {menu.hits.map((h) => (
                  <DropdownMenuItem
                    key={h.element.id}
                    onSelect={() => select(h.element.id)}
                  >
                    <CheckIcon
                      className={cn(h.element.id !== selected && 'invisible')}
                    />
                    {elementLabel(h.element, t)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          )}
          {hidden.length > 0 && (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                {t('visuals.menu.hidden')}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {hidden.map((e) => (
                  <DropdownMenuItem
                    key={e.id}
                    onSelect={() => {
                      editTemplate((tpl) => edit(tpl, e.id, 'hide', placement))
                      select(e.id)
                    }}
                  >
                    {t('visuals.menu.show', { element: elementLabel(e, t) })}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          )}
          {selected && current && (
            <>
              {(menu?.hits.length || hidden.length) && (
                <DropdownMenuSeparator />
              )}
              <DropdownMenuItem onSelect={() => act('front')}>
                {t('visuals.menu.front')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => act('forward')}>
                {t('visuals.menu.forward')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => act('backward')}>
                {t('visuals.menu.backward')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => act('back')}>
                {t('visuals.menu.back')}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => act('duplicate')}>
                {t('visuals.menu.duplicate')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => act('hide')}>
                {t(
                  current.element.hidden
                    ? 'visuals.menu.unhide'
                    : 'visuals.menu.hide',
                )}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => act('lock')}>
                {t(
                  current.element.locked
                    ? 'visuals.menu.unlock'
                    : 'visuals.menu.lock',
                )}
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => act('delete')}
              >
                {t('visuals.menu.delete')}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

/** One menu or key action on an element, as a new template. */
function edit(
  template: Template,
  id: string,
  what: Reorder | 'duplicate' | 'hide' | 'lock' | 'delete',
  placement: Placement,
): Template {
  const toggle = (key: 'hidden' | 'locked') => ({
    ...template,
    elements: template.elements.map((e) =>
      e.id === id ? ({ ...e, [key]: !e[key] } as Element) : e,
    ),
  })
  switch (what) {
    case 'hide':
      return toggle('hidden')
    case 'lock':
      return toggle('locked')
    case 'delete':
      return removeElement(template, id, placement)
    case 'duplicate': {
      const index = template.elements.findIndex((e) => e.id === id)
      const original = template.elements[index]
      if (!original) return template
      const copy = {
        ...original,
        id: newId(),
        name: undefined,
        x: nudged(original.x, 24),
        y: nudged(original.y, 24),
      } as Element
      const elements = [...template.elements]
      elements.splice(index + 1, 0, copy)
      return { ...template, elements }
    }
    default:
      return { ...template, elements: reorder(template.elements, id, what) }
  }
}

/**
 * The selected element's pins, drawn: a dashed line from each anchor to the
 * edge it holds, with the distance on it, and the element it is pinned to
 * outlined — so "pinned under the headline" is something you can see.
 */
function Pins({
  placed,
  placement,
  scale,
}: {
  placed: Placed
  placement: Placement
  scale: number
}) {
  const { box, element } = placed
  const lines: {
    axis: Axis
    from: number
    to: number
    at: number
    value: number
  }[] = []
  const targets = new Set<string>()
  for (const axis of ['x', 'y'] as const) {
    const rule = element[axis]
    const span = spanOf(box, axis)
    const cross = spanOf(box, axis === 'x' ? 'y' : 'x')
    const pins = pinsOf(rule)
    pins.forEach(([side, pin], i) => {
      if (!isArea(pin.to)) targets.add(pin.to)
      const anchor = anchorIn(placement, pin.to, pin.edge, axis)
      const edge =
        side === 'start'
          ? span.start
          : side === 'end'
            ? span.start + span.size
            : span.start + span.size / 2
      lines.push({
        axis,
        from: Math.min(anchor, edge),
        to: Math.max(anchor, edge),
        // Two pins on one axis sit a little apart, so both stay readable.
        at: cross.start + cross.size * (pins.length > 1 ? 0.35 + i * 0.3 : 0.5),
        value: pin.offset,
      })
    })
  }
  return (
    <>
      {[...targets].map((id) => {
        const target = placement.byId.get(id)
        if (!target) return null
        const b = target.box
        return (
          <div
            key={id}
            aria-hidden
            className="pointer-events-none absolute border border-dotted border-accent"
            style={{
              left: b.x * scale,
              top: b.y * scale,
              width: b.w * scale,
              height: b.h * scale,
            }}
          />
        )
      })}
      {lines.map((l, i) => {
        const length = (l.to - l.from) * scale
        if (length < 2) return null
        const horizontal = l.axis === 'x'
        return (
          <div
            key={i}
            aria-hidden
            className={cn(
              'pointer-events-none absolute flex items-center justify-center border-accent',
              horizontal ? 'border-t border-dashed' : 'border-l border-dashed',
            )}
            style={
              horizontal
                ? {
                    left: l.from * scale,
                    top: l.at * scale,
                    width: length,
                    height: 0,
                  }
                : {
                    left: l.at * scale,
                    top: l.from * scale,
                    width: 0,
                    height: length,
                  }
            }
          >
            <span className="rounded-xs bg-accent px-1 text-xs leading-4 text-primary">
              {Math.round(l.value)}
            </span>
          </div>
        )
      })}
    </>
  )
}
