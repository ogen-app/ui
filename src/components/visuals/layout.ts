import type {
  Box,
  Copy,
  Frame,
  FrameSet,
  Insets,
  Len,
  Shape,
  TextItem,
} from './model'

/**
 * Turning a template's rules into boxes for one canvas, and its copy into
 * lines that fit them. Pure: text is measured through a function the caller
 * passes, so the renderer hands in a canvas context and the tests a fake.
 */

export type Canvas = {
  width: number
  height: number
  shape: Shape
  safe: Insets
}

/** 1% of the shorter side — what a numeric `Len` counts in. */
export function unitOf(canvas: Pick<Canvas, 'width' | 'height'>): number {
  return Math.min(canvas.width, canvas.height) / 100
}

export function pickFrame(set: FrameSet, shape: Shape): Frame {
  return (
    set[shape] ?? (shape === 'tall' ? set.portrait : undefined) ?? set.default
  )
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

function length(
  value: Len | undefined,
  unit: number,
  extent: number,
): number | undefined {
  if (value === undefined) return undefined
  if (typeof value === 'number') return value * unit
  return (parseFloat(value) / 100) * extent
}

/** One axis: two insets stretch, an inset and a size pin, a size centres. */
function axis(
  start: number | undefined,
  end: number | undefined,
  size: number | undefined,
  extent: number,
): [number, number] {
  if (start !== undefined && end !== undefined)
    return [start, Math.max(0, extent - start - end)]
  if (start !== undefined) return [start, size ?? extent - start]
  if (end !== undefined) {
    const s = size ?? extent - end
    return [extent - end - s, s]
  }
  if (size !== undefined) return [(extent - size) / 2, size]
  return [0, extent]
}

export function resolveFrame(set: FrameSet, canvas: Canvas): Box {
  const frame = pickFrame(set, canvas.shape)
  const unit = unitOf(canvas)
  const area =
    frame.ref === 'safe'
      ? safeBox(canvas)
      : { x: 0, y: 0, w: canvas.width, h: canvas.height }
  const [x, w] = axis(
    length(frame.left, unit, area.w),
    length(frame.right, unit, area.w),
    length(frame.width, unit, area.w),
    area.w,
  )
  const [y, h] = axis(
    length(frame.top, unit, area.h),
    length(frame.bottom, unit, area.h),
    length(frame.height, unit, area.h),
    area.h,
  )
  return { x: area.x + x, y: area.y + y, w, h }
}

/** Which way a pinned box leans — a logo hugs the side it is pinned to. */
export function alignOf(
  set: FrameSet,
  shape: Shape,
): 'start' | 'center' | 'end' {
  const frame = pickFrame(set, shape)
  if (frame.left !== undefined && frame.right === undefined) return 'start'
  if (frame.right !== undefined && frame.left === undefined) return 'end'
  return frame.left === undefined ? 'center' : 'start'
}

/* -- Text ----------------------------------------------------------------- */

export type FontSpec = {
  family: string
  weight: number
  /** In pixels of the full-size canvas. */
  size: number
  /** In em. */
  tracking?: number
}

export type Measure = (text: string, font: FontSpec) => number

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

  const kept = lines.slice(0, maxLines)
  let last = kept[maxLines - 1] ?? ''
  while (last.length > 0 && measure(last + ELLIPSIS, font) > maxWidth)
    last = last.slice(0, -1).trimEnd()
  kept[maxLines - 1] = last + ELLIPSIS
  return kept
}

export type LaidText = {
  item: TextItem
  font: FontSpec
  lines: string[]
  /** Top-left of the item's block (of the pill, for a pill). */
  x: number
  y: number
  width: number
  height: number
  lineHeight: number
  /** Inner padding when drawn as a pill. */
  padX: number
  padY: number
}

/** The share of a pill's font size it is padded by. */
const PILL_PAD_X = 1.1
const PILL_PAD_Y = 0.55
/** Each shrink step, as a share of the item's largest size. */
const STEP = 0.04

/**
 * Lays a stack of copy into a box: biggest first, then smaller in even steps
 * until it fits or every item is at its floor, then fewer lines — the
 * subordinate items first, the headline last. Empty slots take no room.
 *
 * Shrinking before truncating is the order that matters (CON-132 §4.1): a
 * headline a size smaller is still the headline, one cut off is not.
 */
export function layoutText(
  items: TextItem[],
  copy: Copy,
  box: Box,
  options: {
    unit: number
    gap: number
    align: 'left' | 'center'
    justify: 'start' | 'center' | 'end'
    families: { display: string; body: string }
    measure: Measure
  },
): LaidText[] {
  const { unit, measure, families } = options
  const present = items
    .map((item) => {
      const raw = copy[item.slot].trim()
      return { item, text: item.uppercase ? raw.toUpperCase() : raw }
    })
    .filter(({ text }) => text.length > 0)
  if (present.length === 0) return []

  const gap = options.gap * unit
  const lineCaps = new Map(present.map(({ item }) => [item, item.maxLines]))

  const build = (scale: number) =>
    present.map(({ item, text }) => {
      const size = Math.max(item.minSize, item.size * scale) * unit
      const font: FontSpec = {
        family: families[item.face],
        weight: item.weight,
        size,
        tracking: item.tracking,
      }
      const padX = item.pill ? size * PILL_PAD_X : 0
      const padY = item.pill ? size * PILL_PAD_Y : 0
      const lines = wrap(
        text,
        box.w - padX * 2,
        lineCaps.get(item) ?? item.maxLines,
        measure,
        font,
      )
      const lineHeight = size * item.lineHeight
      const textWidth = Math.max(0, ...lines.map((l) => measure(l, font)))
      return {
        item,
        font,
        lines,
        lineHeight,
        padX,
        padY,
        width: item.pill ? textWidth + padX * 2 : box.w,
        height: lines.length * lineHeight + padY * 2,
      }
    })

  const total = (laid: ReturnType<typeof build>) =>
    laid.reduce((sum, l) => sum + l.height, 0) + gap * (laid.length - 1)

  let scale = 1
  let laid = build(scale)
  const floor = Math.min(...present.map(({ item }) => item.minSize / item.size))
  while (total(laid) > box.h && scale > floor) {
    scale = Math.max(floor, scale - STEP)
    laid = build(scale)
  }

  // Still too tall at the floor: give up lines, least important first.
  const order = [...present].reverse().map(({ item }) => item)
  for (const item of order) {
    if (item.pill) continue
    while (total(laid) > box.h && (lineCaps.get(item) ?? 1) > 1) {
      lineCaps.set(item, (lineCaps.get(item) ?? 1) - 1)
      laid = build(scale)
    }
  }

  const height = total(laid)
  let y =
    options.justify === 'start'
      ? box.y
      : options.justify === 'end'
        ? box.y + box.h - height
        : box.y + (box.h - height) / 2
  return laid.map((l) => {
    const x =
      options.align === 'center' && l.item.pill
        ? box.x + (box.w - l.width) / 2
        : box.x
    const placed: LaidText = { ...l, x, y }
    y += l.height + gap
    return placed
  })
}
