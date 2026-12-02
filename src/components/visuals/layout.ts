import type {
  Axis,
  AxisRule,
  Box,
  Copy,
  Edge,
  Element,
  Insets,
  Pin,
  Shape,
  Target,
  Template,
  TextElement,
  TextStyle,
} from './model'
import { isArea } from './model'

/**
 * Turning a template's rules into boxes for one canvas, and its words into
 * lines that fit them. Pure: text is measured through a function the caller
 * passes, so the renderer hands in a canvas context and the tests a fake.
 */

export type Canvas = {
  width: number
  height: number
  shape: Shape
  safe: Insets
}

export type FontSpec = {
  family: string
  weight: number
  /** In pixels of the canvas being drawn. */
  size: number
  /** In em. */
  tracking?: number
}

export type Measure = (text: string, font: FontSpec) => number

/** A span along one axis. */
export type Span = { start: number; size: number }

export function spanOf(box: Box, axis: Axis): Span {
  return axis === 'x'
    ? { start: box.x, size: box.w }
    : { start: box.y, size: box.h }
}

export function safeBox(canvas: Canvas): Box {
  const { width: w, height: h, safe } = canvas
  return {
    x: safe.left * w,
    y: safe.top * h,
    w: w * (1 - safe.left - safe.right),
    h: h * (1 - safe.top - safe.bottom),
  }
}

/** How much bigger this canvas draws than the base: shorter side to side. */
export function scaleOf(
  canvas: Pick<Canvas, 'width' | 'height'>,
  base: Pick<Canvas, 'width' | 'height'>,
): number {
  return (
    Math.min(canvas.width, canvas.height) / Math.min(base.width, base.height)
  )
}

/**
 * An element as this shape draws it: the base, with the shape's override on
 * top. A tall canvas with none of its own borrows the portrait one — a story
 * is a stretched portrait far more often than it is a square.
 */
export function elementFor(
  template: Template,
  element: Element,
  shape: Shape,
): Element {
  const sets = template.overrides
  const override =
    sets?.[shape]?.[element.id] ??
    (shape === 'tall' ? sets?.portrait?.[element.id] : undefined)
  return override ? ({ ...element, ...override } as Element) : element
}

/** The shapes whose override moves this element, for the inspector to say. */
export function overriddenIn(template: Template, id: string): Shape[] {
  const sets = template.overrides ?? {}
  return (Object.keys(sets) as Shape[]).filter((s) => sets[s]?.[id])
}

/* -- Text ----------------------------------------------------------------- */

const ELLIPSIS = '…'

/** Splits a word too long for the line at the last character that fits. */
function breakWord(
  word: string,
  maxWidth: number,
  measure: Measure,
  font: FontSpec,
): string[] {
  const parts: string[] = []
  let rest = word
  while (rest.length > 0) {
    let n = rest.length
    while (n > 1 && measure(rest.slice(0, n), font) > maxWidth) n--
    parts.push(rest.slice(0, n))
    rest = rest.slice(n)
  }
  return parts
}

/**
 * Greedy word wrap, keeping the author's line breaks. Past `maxLines` the
 * last kept line ends in an ellipsis — clipped copy says so rather than
 * stopping mid-word with no sign anything is missing.
 */
export function wrap(
  text: string,
  maxWidth: number,
  maxLines: number,
  measure: Measure,
  font: FontSpec,
): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    const words = paragraph.split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      lines.push('')
      continue
    }
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word
      if (measure(candidate, font) <= maxWidth) {
        line = candidate
        continue
      }
      if (line) lines.push(line)
      if (measure(word, font) <= maxWidth) {
        line = word
      } else {
        const pieces = breakWord(word, maxWidth, measure, font)
        lines.push(...pieces.slice(0, -1))
        line = pieces[pieces.length - 1] ?? ''
      }
    }
    lines.push(line)
  }
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  if (lines.length <= maxLines) return lines

  const kept = lines.slice(0, Math.max(1, maxLines))
  const lastIndex = kept.length - 1
  let last = kept[lastIndex] ?? ''
  while (last.length > 0 && measure(last + ELLIPSIS, font) > maxWidth)
    last = last.slice(0, -1).trimEnd()
  kept[lastIndex] = last + ELLIPSIS
  return kept
}

export type LaidText = {
  font: FontSpec
  lines: string[]
  lineHeight: number
  padX: number
  padY: number
  /** The widest line plus padding — what an auto-width box takes. */
  width: number
  /** Every line plus padding — what an auto-height box takes. */
  height: number
}

/** Each shrink step, as a share of the largest size. */
const STEP = 0.04

/**
 * Sets the words at the largest size that fits, down to the floor, then cuts
 * lines. `maxWidth` null is an auto-width box (no wrapping); `maxHeight` null
 * an auto-height one (the line cap is the only limit).
 */
export function layText(
  text: string,
  style: TextStyle,
  pad: { x: number; y: number },
  limits: { maxWidth: number | null; maxHeight: number | null },
  k: number,
  family: string,
  measure: Measure,
): LaidText {
  const padX = pad.x * k
  const padY = pad.y * k
  const cap = style.maxLines > 0 ? style.maxLines : Infinity
  const largest = style.size * k
  const floor = Math.min(largest, Math.max(1, style.minSize * k))

  const set = (size: number, lineCap: number) => {
    const font: FontSpec = {
      family,
      weight: style.weight,
      size,
      tracking: style.tracking,
    }
    const lines =
      text.length === 0
        ? []
        : limits.maxWidth === null
          ? text.split('\n')
          : wrap(text, limits.maxWidth - padX * 2, lineCap, measure, font)
    const lineHeight = size * style.lineHeight
    const widest = Math.max(0, ...lines.map((l) => measure(l, font)))
    return {
      font,
      lines,
      lineHeight,
      padX,
      padY,
      width: widest + padX * 2,
      height: lines.length * lineHeight + padY * 2,
    }
  }

  const fits = (laid: LaidText, size: number) => {
    if (limits.maxHeight !== null && laid.height > limits.maxHeight + 0.5)
      return false
    if (limits.maxWidth === null) return true
    // Wrapping with no cap says how many lines the words want at this size.
    const wanted = set(size, Infinity).lines.length
    return wanted <= cap
  }

  if (limits.maxWidth === null) return set(largest, Infinity)

  for (let size = largest; size >= floor; size -= largest * STEP) {
    const laid = set(size, cap)
    if (fits(laid, size)) return laid
  }
  // At the floor and still too much: as many lines as the box holds.
  const lineHeight = floor * style.lineHeight
  const room =
    limits.maxHeight === null
      ? cap
      : Math.max(1, Math.floor((limits.maxHeight - padY * 2) / lineHeight))
  return set(floor, Math.min(cap, room))
}

/** The words an element shows: the slot's, or its own. */
export function textOf(element: TextElement, copy: Copy): string {
  const raw = (element.slot ? copy[element.slot] : element.content).trim()
  return element.style.uppercase ? raw.toUpperCase() : raw
}

/* -- Placing -------------------------------------------------------------- */

export type Placed = {
  /** As this shape draws it, overrides applied. */
  element: Element
  box: Box
  text: LaidText | null
  /**
   * Hidden, or a text element with nothing to say. It takes no room: it
   * collapses onto its own anchor, so whatever is pinned to it closes the
   * gap — an empty subline leaves no hole between headline and button.
   */
  empty: boolean
}

export type Placement = {
  canvas: Box
  safe: Box
  /** Base pixels to this canvas's pixels. */
  k: number
  /** Every element, hidden or not, in drawing order. */
  placed: Placed[]
  byId: ReadonlyMap<string, Placed>
}

export type PlaceOptions = {
  copy: Copy
  families: { display: string; body: string }
  measure: Measure
  /** The base format's size. */
  base: { width: number; height: number }
}

export function place(
  template: Template,
  canvas: Canvas,
  options: PlaceOptions,
): Placement {
  const { copy, families, measure } = options
  const k = scaleOf(canvas, options.base)
  const canvasBox: Box = { x: 0, y: 0, w: canvas.width, h: canvas.height }
  const safe = safeBox(canvas)
  const source = new Map(
    template.elements.map((e) => [e.id, elementFor(template, e, canvas.shape)]),
  )
  const done = new Map<string, Placed>()
  const visiting = new Set<string>()

  const areaOf = (to: 'canvas' | 'safe', axis: Axis) =>
    spanOf(to === 'safe' ? safe : canvasBox, axis)

  /** Where a pin's target edge is. A missing or circular target is the canvas. */
  const anchor = (to: Target, edge: Edge, axis: Axis): number => {
    let span: Span
    if (isArea(to)) span = areaOf(to, axis)
    else {
      const target = resolve(to)
      span = target ? spanOf(target.box, axis) : areaOf('canvas', axis)
    }
    if (edge === 'start') return span.start
    if (edge === 'end') return span.start + span.size
    return span.start + span.size / 2
  }

  const at = (pin: Pin, axis: Axis) => anchor(pin.to, pin.edge, axis)

  /**
   * One axis. `own` is a size the content decides (auto text), which wins
   * over the rule's; `empty` collapses the span onto its anchor.
   */
  const span = (
    rule: AxisRule,
    axis: Axis,
    own: number | null,
    empty: boolean,
  ): Span => {
    const off = (pin: Pin) => (empty ? 0 : pin.offset * k)
    const sized = (fixed: number) => (empty ? 0 : (own ?? fixed))
    switch (rule.mode) {
      case 'start':
        return {
          start: at(rule.start, axis) + off(rule.start),
          size: sized(rule.size * k),
        }
      case 'end': {
        const size = sized(rule.size * k)
        return { start: at(rule.end, axis) - off(rule.end) - size, size }
      }
      case 'stretch': {
        const start = at(rule.start, axis) + off(rule.start)
        if (own !== null || empty) return { start, size: sized(0) }
        const end = at(rule.end, axis) - off(rule.end)
        return { start, size: Math.max(0, end - start) }
      }
      case 'center': {
        const size = sized(rule.size * k)
        return {
          start: at(rule.center, axis) + off(rule.center) - size / 2,
          size,
        }
      }
      case 'scale': {
        const area = areaOf(rule.to, axis)
        const size = sized(rule.size * area.size)
        return { start: area.start + rule.start * area.size, size }
      }
    }
  }

  function resolve(id: string): Placed | null {
    const known = done.get(id)
    if (known) return known
    const element = source.get(id)
    if (!element || visiting.has(id)) return null
    visiting.add(id)

    let placed: Placed
    if (element.kind === 'text') {
      const text = textOf(element, copy)
      // A post's slot with nothing in it goes, fill and all — no empty
      // button. Fixed words left blank on a fill are a plain box, and stay.
      const empty =
        !!element.hidden ||
        (text.length === 0 && (element.slot !== null || !element.fill))
      const family = families[element.style.face]
      const lay = (maxWidth: number | null, maxHeight: number | null) =>
        layText(
          text,
          element.style,
          { x: element.padX, y: element.padY },
          { maxWidth, maxHeight },
          k,
          family,
          measure,
        )
      // Auto width only means something where the rule leaves width open.
      const autoWidth =
        element.sizing === 'auto' && element.x.mode !== 'stretch'
      const natural = autoWidth && !empty ? lay(null, null) : null
      const x = span(element.x, 'x', natural ? natural.width : null, empty)
      let laid: LaidText | null
      let y: Span
      if (element.sizing === 'fixed') {
        y = span(element.y, 'y', null, empty)
        laid = empty ? null : lay(x.size, y.size)
      } else {
        laid = empty ? null : (natural ?? lay(x.size, null))
        y = span(element.y, 'y', laid ? laid.height : 0, empty)
      }
      placed = {
        element,
        box: { x: x.start, y: y.start, w: x.size, h: y.size },
        text: laid,
        empty,
      }
    } else {
      const empty = !!element.hidden
      const x = span(element.x, 'x', null, empty)
      const y = span(element.y, 'y', null, empty)
      placed = {
        element,
        box: { x: x.start, y: y.start, w: x.size, h: y.size },
        text: null,
        empty,
      }
    }

    visiting.delete(id)
    done.set(id, placed)
    return placed
  }

  const placed = template.elements
    .map((e) => resolve(e.id))
    .filter((p): p is Placed => p !== null)
  return { canvas: canvasBox, safe, k, placed, byId: done }
}

/** Every element drawn under a point, the top one first. */
export function hitTest(
  placement: Placement,
  point: { x: number; y: number },
): Placed[] {
  return [...placement.placed]
    .reverse()
    .filter(
      ({ box, empty }) =>
        !empty &&
        point.x >= box.x &&
        point.x <= box.x + box.w &&
        point.y >= box.y &&
        point.y <= box.y + box.h,
    )
}
