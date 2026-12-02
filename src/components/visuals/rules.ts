import { spanOf, type Placement, type Span } from './layout'
import type {
  Axis,
  AxisRule,
  Edge,
  Element,
  ElementOverride,
  Mode,
  Pin,
  Shape,
  Target,
  Template,
} from './model'
import { isArea } from './model'

/**
 * Editing a template: turning what the hand does — a drag, a resize, a new
 * constraint — back into rules. The one idea is Figma's: **a gesture keeps
 * the element's constraints and rewrites their numbers**, so a box dragged
 * on the base format lands where it was dropped and still behaves by the same
 * rule everywhere else. Changing a constraint or what it is pinned to keeps
 * the box where it is, too, and only changes how it will move.
 */

export const MODES: readonly Mode[] = [
  'start',
  'end',
  'stretch',
  'center',
  'scale',
]

/** Where a target's edge is in this placement; a lost target is the canvas. */
export function anchorIn(
  placement: Placement,
  to: Target,
  edge: Edge,
  axis: Axis,
): number {
  const box =
    to === 'canvas'
      ? placement.canvas
      : to === 'safe'
        ? placement.safe
        : (placement.byId.get(to)?.box ?? placement.canvas)
  const span = spanOf(box, axis)
  if (edge === 'start') return span.start
  if (edge === 'end') return span.start + span.size
  return span.start + span.size / 2
}

const round = (n: number) => Math.round(n)
const share = (n: number) => Math.round(n * 10000) / 10000

/** The rule rewritten so the element lands on `span`, constraints unchanged. */
export function fitRule(
  rule: AxisRule,
  axis: Axis,
  span: Span,
  placement: Placement,
): AxisRule {
  const { k } = placement
  const at = (pin: Pin) => anchorIn(placement, pin.to, pin.edge, axis)
  const end = span.start + span.size
  switch (rule.mode) {
    case 'start':
      return {
        ...rule,
        start: {
          ...rule.start,
          offset: round((span.start - at(rule.start)) / k),
        },
        size: round(span.size / k),
      }
    case 'end':
      return {
        ...rule,
        end: { ...rule.end, offset: round((at(rule.end) - end) / k) },
        size: round(span.size / k),
      }
    case 'stretch':
      return {
        ...rule,
        start: {
          ...rule.start,
          offset: round((span.start - at(rule.start)) / k),
        },
        end: { ...rule.end, offset: round((at(rule.end) - end) / k) },
      }
    case 'center':
      return {
        ...rule,
        center: {
          ...rule.center,
          offset: round((span.start + span.size / 2 - at(rule.center)) / k),
        },
        size: round(span.size / k),
      }
    case 'scale': {
      const area = spanOf(
        rule.to === 'safe' ? placement.safe : placement.canvas,
        axis,
      )
      return {
        ...rule,
        start: share((span.start - area.start) / area.size),
        size: share(span.size / area.size),
      }
    }
  }
}

/** What a rule measures from — the first pin's target. */
export function targetOf(rule: AxisRule): Target {
  switch (rule.mode) {
    case 'start':
    case 'stretch':
      return rule.start.to
    case 'end':
      return rule.end.to
    case 'center':
      return rule.center.to
    case 'scale':
      return rule.to
  }
}

/**
 * The edge a new pin takes. To the canvas or the safe zone, the same side —
 * a left inset from the left edge. To another element, edges line up across
 * (left with left) and stack down (top to its bottom), because beside and
 * beneath are what pinning to a sibling is for.
 */
export function defaultEdge(
  side: 'start' | 'end' | 'center',
  to: Target,
  axis: Axis,
): Edge {
  if (side === 'center') return 'center'
  if (to === 'canvas' || to === 'safe' || axis === 'x') return side
  return side === 'start' ? 'end' : 'start'
}

function pin(side: 'start' | 'end' | 'center', to: Target, axis: Axis): Pin {
  return { to, edge: defaultEdge(side, to, axis), offset: 0 }
}

/** A new constraint for the axis, keeping the element where it is. */
export function withMode(
  rule: AxisRule,
  mode: Mode,
  axis: Axis,
  span: Span,
  placement: Placement,
): AxisRule {
  if (rule.mode === mode) return rule
  const to = targetOf(rule)
  const keep = (side: 'start' | 'end' | 'center'): Pin => {
    if (side === 'start' && 'start' in rule && typeof rule.start === 'object')
      return rule.start
    if (side === 'end' && 'end' in rule) return rule.end
    if (side === 'center' && 'center' in rule) return rule.center
    return pin(side, to, axis)
  }
  const area: 'canvas' | 'safe' = isArea(to) ? to : 'canvas'
  const next: AxisRule =
    mode === 'start'
      ? { mode, start: keep('start'), size: 0 }
      : mode === 'end'
        ? { mode, end: keep('end'), size: 0 }
        : mode === 'stretch'
          ? { mode, start: keep('start'), end: keep('end') }
          : mode === 'center'
            ? { mode, center: keep('center'), size: 0 }
            : { mode, to: area, start: 0, size: 0 }
  return fitRule(next, axis, span, placement)
}

export type PinSide = 'start' | 'end' | 'center'

/** One pin re-aimed at another target, keeping the element where it is. */
export function withTarget(
  rule: AxisRule,
  side: PinSide | 'scale',
  to: Target,
  axis: Axis,
  span: Span,
  placement: Placement,
): AxisRule {
  if (rule.mode === 'scale') {
    if (!isArea(to)) return rule
    return fitRule({ ...rule, to }, axis, span, placement)
  }
  if (side === 'scale') return rule
  const fresh = pin(side, to, axis)
  const next = { ...rule, [side]: fresh } as AxisRule
  return fitRule(next, axis, span, placement)
}

/** One pin measured from another edge of its target, keeping the element. */
export function withEdge(
  rule: AxisRule,
  side: PinSide,
  edge: Edge,
  axis: Axis,
  span: Span,
  placement: Placement,
): AxisRule {
  const current = pinsOf(rule).find(([s]) => s === side)?.[1]
  if (!current) return rule
  const next = { ...rule, [side]: { ...current, edge } } as AxisRule
  return fitRule(next, axis, span, placement)
}

/** The pins of a rule, by side. */
export function pinsOf(rule: AxisRule): [PinSide, Pin][] {
  switch (rule.mode) {
    case 'start':
      return [['start', rule.start]]
    case 'end':
      return [['end', rule.end]]
    case 'stretch':
      return [
        ['start', rule.start],
        ['end', rule.end],
      ]
    case 'center':
      return [['center', rule.center]]
    case 'scale':
      return []
  }
}

function targetsOf(element: Pick<Element, 'x' | 'y'>): Target[] {
  return [...pinsOf(element.x), ...pinsOf(element.y)].map(([, p]) => p.to)
}

function overridesOf(template: Template, id: string): ElementOverride[] {
  return Object.values(template.overrides ?? {}).flatMap((set) =>
    set?.[id] ? [set[id]] : [],
  )
}

/**
 * Every element that measures, however indirectly, from `id` — in the base
 * or in any override. None of them can be a target for `id`, or the two
 * would be placed from each other.
 */
export function dependentsOf(template: Template, id: string): Set<string> {
  const direct = new Map<string, Set<string>>()
  for (const element of template.elements) {
    const all = [element, ...overridesOf(template, element.id)].flatMap((e) =>
      targetsOf({ x: e.x ?? element.x, y: e.y ?? element.y }),
    )
    for (const to of all) {
      if (!direct.has(to)) direct.set(to, new Set())
      direct.get(to)!.add(element.id)
    }
  }
  const found = new Set<string>()
  const queue = [id]
  while (queue.length > 0) {
    const next = queue.pop()!
    for (const dependent of direct.get(next) ?? []) {
      if (found.has(dependent)) continue
      found.add(dependent)
      queue.push(dependent)
    }
  }
  return found
}

/**
 * The shape whose override the editor writes to for this element: the
 * base format's own shape when an override covers it, otherwise none and the
 * edit goes to the base rule.
 */
export function overrideShapeFor(
  template: Template,
  id: string,
  axis: Axis,
  shape: Shape,
): Shape | null {
  const sets = template.overrides
  if (sets?.[shape]?.[id]?.[axis]) return shape
  if (shape === 'tall' && !sets?.tall?.[id] && sets?.portrait?.[id]?.[axis])
    return 'portrait'
  return null
}

/** The template with one axis of one element replaced, where it applies. */
export function writeRule(
  template: Template,
  id: string,
  axis: Axis,
  rule: AxisRule,
  shape: Shape,
): Template {
  const into = overrideShapeFor(template, id, axis, shape)
  if (into) {
    const sets = template.overrides ?? {}
    return {
      ...template,
      overrides: {
        ...sets,
        [into]: {
          ...sets[into],
          [id]: { ...sets[into]?.[id], [axis]: rule },
        },
      },
    }
  }
  return {
    ...template,
    elements: template.elements.map((e) =>
      e.id === id ? ({ ...e, [axis]: rule } as Element) : e,
    ),
  }
}

export type Reorder = 'front' | 'forward' | 'backward' | 'back'

/** The stack with one element moved; the last is drawn on top. */
export function reorder(
  elements: Element[],
  id: string,
  to: Reorder,
): Element[] {
  const from = elements.findIndex((e) => e.id === id)
  if (from < 0) return elements
  const rest = elements.filter((e) => e.id !== id)
  const moved = elements[from]!
  const index =
    to === 'front'
      ? rest.length
      : to === 'back'
        ? 0
        : to === 'forward'
          ? Math.min(rest.length, from + 1)
          : Math.max(0, from - 1)
  return [...rest.slice(0, index), moved, ...rest.slice(index)]
}

/**
 * The template without an element. Whatever measured from it is re-pinned
 * to the canvas where it stands, so nothing jumps; an override that measured
 * from it loses that axis and follows the base again.
 */
export function removeElement(
  template: Template,
  id: string,
  placement: Placement,
): Template {
  const repin = (rule: AxisRule, axis: Axis, owner: string): AxisRule => {
    const pins = pinsOf(rule)
    if (!pins.some(([, p]) => p.to === id)) return rule
    let next = rule
    for (const [side, p] of pins)
      if (p.to === id)
        next = { ...next, [side]: pin(side, 'canvas', axis) } as AxisRule
    const box = placement.byId.get(owner)?.box
    return box ? fitRule(next, axis, spanOf(box, axis), placement) : next
  }
  const elements = template.elements
    .filter((e) => e.id !== id)
    .map(
      (e) =>
        ({
          ...e,
          x: repin(e.x, 'x', e.id),
          y: repin(e.y, 'y', e.id),
        }) as Element,
    )
  const pinsTo = (rule: AxisRule | undefined) =>
    !!rule && pinsOf(rule).some(([, p]) => p.to === id)
  const overrides = Object.fromEntries(
    Object.entries(template.overrides ?? {}).map(([shape, set]) => [
      shape,
      Object.fromEntries(
        Object.entries(set ?? {})
          .filter(([owner]) => owner !== id)
          .map(([owner, o]) => {
            const kept: ElementOverride = { ...o }
            if (pinsTo(o.x)) delete kept.x
            if (pinsTo(o.y)) delete kept.y
            return [owner, kept]
          }),
      ),
    ]),
  )
  return { ...template, elements, overrides }
}

/** A rule moved by `delta` base pixels, for a duplicate that sits off its original. */
export function nudged(rule: AxisRule, delta: number): AxisRule {
  switch (rule.mode) {
    case 'start':
      return {
        ...rule,
        start: { ...rule.start, offset: rule.start.offset + delta },
      }
    case 'end':
      return { ...rule, end: { ...rule.end, offset: rule.end.offset - delta } }
    case 'stretch':
      return {
        ...rule,
        start: { ...rule.start, offset: rule.start.offset + delta },
        end: { ...rule.end, offset: rule.end.offset - delta },
      }
    case 'center':
      return {
        ...rule,
        center: { ...rule.center, offset: rule.center.offset + delta },
      }
    case 'scale':
      return rule
  }
}
