import { FORMATS, formatById, shapeOf, type Format } from './formats'
import { nearestWeight } from './fonts'
import {
  place,
  type Canvas,
  type FontSpec,
  type Measure,
  type Placed,
  type Placement,
} from './layout'
import type {
  BrandKit,
  Box,
  ColorRole,
  Copy,
  Fill,
  Focus,
  ImageElement,
  Template,
  TextElement,
  Theme,
} from './model'

/**
 * Draws a template for one format onto a 2D canvas — the builder, the
 * previews and the export are the same call at different scales, so what you
 * see is what downloads (CON-132 §5: one engine, on the client).
 *
 * The canvas, not Satori: the layout is already ours (`layout.ts`), so all a
 * renderer has to do is paint boxes, images and measured lines, which the
 * canvas does with no dependency and no WASM. Satori stays the answer if
 * rendering ever has to run on the server.
 */

export type RenderInput = {
  template: Template
  kit: BrandKit
  theme: Theme
  copy: Copy
  focus: Focus
  photo: HTMLImageElement | null
  logo: HTMLImageElement | null
  /** The template's own pictures, decoded, by their data URL. */
  images: ReadonlyMap<string, HTMLImageElement>
}

export function canvasOf(format: Format): Canvas {
  return {
    width: format.width,
    height: format.height,
    shape: shapeOf(format.width, format.height),
    safe: format.safe,
  }
}

/** The format a template is designed in. */
export function baseOf(template: Template): Format {
  return formatById(template.base) ?? FORMATS[0]!
}

/** A role, in this kit and theme. */
export function colorOf(role: ColorRole, kit: BrandKit, theme: Theme): string {
  if (role === 'background')
    return theme === 'light' ? kit.colors.light : kit.colors.dark
  if (role === 'text')
    return theme === 'light' ? kit.colors.dark : kit.colors.light
  return kit.colors[role]
}

export function fontString(font: FontSpec): string {
  const weight = nearestWeight(font.family, font.weight)
  return `${weight} ${font.size}px "${font.family}", sans-serif`
}

function rgba(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim())
  if (!m) return hex
  const [r, g, b] = [m[1], m[2], m[3]].map((h) => parseInt(h ?? '0', 16))
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function setFont(ctx: CanvasRenderingContext2D, font: FontSpec): void {
  ctx.font = fontString(font)
  ctx.letterSpacing = `${(font.tracking ?? 0) * font.size}px`
}

function measurer(ctx: CanvasRenderingContext2D): Measure {
  return (text, font) => {
    setFont(ctx, font)
    return ctx.measureText(text).width
  }
}

let shared: Measure | null = null

/** A measure that needs no visible canvas — for placing before drawing. */
function sharedMeasure(): Measure {
  if (!shared) {
    const ctx = document.createElement('canvas').getContext('2d')
    if (!ctx) throw new Error('2D canvas unavailable')
    shared = measurer(ctx)
  }
  return shared
}

/** Where everything goes on this format, before a pixel is drawn. */
export function placementFor(
  format: Format,
  input: RenderInput,
  measure: Measure = sharedMeasure(),
): Placement {
  const base = baseOf(input.template)
  return place(input.template, canvasOf(format), {
    copy: input.copy,
    families: input.kit.fonts,
    measure,
    base: { width: base.width, height: base.height },
  })
}

function roundedPath(
  ctx: CanvasRenderingContext2D,
  box: Box,
  radius: number,
): void {
  ctx.beginPath()
  ctx.roundRect(
    box.x,
    box.y,
    box.w,
    box.h,
    Math.max(0, Math.min(radius, box.w / 2, box.h / 2)),
  )
}

/** `object-fit: cover`, with the crop moved to keep the focus in frame. */
export function coverCrop(
  image: { width: number; height: number },
  box: Box,
  focus: Focus,
): Box {
  const scale = Math.max(box.w / image.width, box.h / image.height)
  const w = box.w / scale
  const h = box.h / scale
  const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max)
  return {
    x: clamp(focus.x * image.width - w / 2, image.width - w),
    y: clamp(focus.y * image.height - h / 2, image.height - h),
    w,
    h,
  }
}

/** Which side a contained picture or a wordmark leans to: the pinned one. */
function leanOf(element: ImageElement): 'start' | 'center' | 'end' {
  if (element.x.mode === 'start') return 'start'
  if (element.x.mode === 'end') return 'end'
  return 'center'
}

function leanX(box: Box, width: number, lean: 'start' | 'center' | 'end') {
  if (lean === 'start') return box.x
  if (lean === 'end') return box.x + box.w - width
  return box.x + (box.w - width) / 2
}

function drawFill(
  ctx: CanvasRenderingContext2D,
  box: Box,
  fill: Fill,
  radius: number,
  input: RenderInput,
): void {
  const hex = colorOf(fill.color, input.kit, input.theme)
  if (fill.fade) {
    const { x, y, w, h } = box
    const g =
      fill.fade === 'bottom'
        ? ctx.createLinearGradient(0, y + h, 0, y)
        : fill.fade === 'top'
          ? ctx.createLinearGradient(0, y, 0, y + h)
          : fill.fade === 'left'
            ? ctx.createLinearGradient(x, 0, x + w, 0)
            : ctx.createLinearGradient(x + w, 0, x, 0)
    g.addColorStop(0, rgba(hex, fill.opacity))
    g.addColorStop(0.45, rgba(hex, fill.opacity * 0.65))
    g.addColorStop(1, rgba(hex, 0))
    ctx.fillStyle = g
  } else {
    ctx.fillStyle = rgba(hex, fill.opacity)
  }
  roundedPath(ctx, box, radius)
  ctx.fill()
}

/**
 * An empty picture: a tint of the theme's text colour with a hatch, so the
 * slot reads on a light background and a dark one alike.
 */
function drawPlaceholder(
  ctx: CanvasRenderingContext2D,
  box: Box,
  input: RenderInput,
): void {
  const ink = colorOf('text', input.kit, input.theme)
  ctx.fillStyle = colorOf('background', input.kit, input.theme)
  ctx.fillRect(box.x, box.y, box.w, box.h)
  ctx.fillStyle = rgba(ink, 0.12)
  ctx.fillRect(box.x, box.y, box.w, box.h)
  ctx.strokeStyle = rgba(ink, 0.1)
  ctx.lineWidth = Math.max(2, box.w / 200)
  const step = Math.max(box.w, box.h) / 24
  for (let d = -box.h; d < box.w; d += step) {
    ctx.beginPath()
    ctx.moveTo(box.x + d, box.y + box.h)
    ctx.lineTo(box.x + d + box.h, box.y)
    ctx.stroke()
  }
}

function drawPicture(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  box: Box,
  element: ImageElement,
  focus: Focus,
): void {
  const size = { width: image.naturalWidth, height: image.naturalHeight }
  if (element.fit === 'cover') {
    const crop = coverCrop(size, box, focus)
    ctx.drawImage(
      image,
      crop.x,
      crop.y,
      crop.w,
      crop.h,
      box.x,
      box.y,
      box.w,
      box.h,
    )
    return
  }
  const scale = Math.min(box.w / size.width, box.h / size.height)
  const w = size.width * scale
  const h = size.height * scale
  ctx.drawImage(
    image,
    leanX(box, w, leanOf(element)),
    box.y + (box.h - h) / 2,
    w,
    h,
  )
}

function drawWordmark(
  ctx: CanvasRenderingContext2D,
  box: Box,
  element: ImageElement,
  color: string,
  input: RenderInput,
  measure: Measure,
): void {
  const name = input.kit.name.trim()
  if (!name) return
  const font: FontSpec = {
    family: input.kit.fonts.display,
    weight: 700,
    size: box.h * 0.62,
  }
  const width = measure(name, font)
  if (width > box.w) font.size *= box.w / width
  const w = Math.min(width, box.w)
  setFont(ctx, font)
  ctx.fillStyle = color
  ctx.textBaseline = 'middle'
  ctx.fillText(name, leanX(box, w, leanOf(element)), box.y + box.h / 2)
}

function drawImage(
  ctx: CanvasRenderingContext2D,
  placed: Placed,
  element: ImageElement,
  input: RenderInput,
  measure: Measure,
  k: number,
): void {
  const { box } = placed
  const radius = element.radius * k
  ctx.save()
  roundedPath(ctx, box, radius)
  ctx.clip()
  const { source } = element
  if (source.kind === 'logo') {
    if (input.logo && input.logo.naturalWidth > 0)
      drawPicture(ctx, input.logo, box, element, input.focus)
    else
      drawWordmark(
        ctx,
        box,
        element,
        colorOf(source.color, input.kit, input.theme),
        input,
        measure,
      )
  } else {
    const picture =
      source.kind === 'photo'
        ? input.photo
        : source.src
          ? (input.images.get(source.src) ?? null)
          : null
    if (picture && picture.naturalWidth > 0)
      drawPicture(ctx, picture, box, element, input.focus)
    else drawPlaceholder(ctx, box, input)
  }
  ctx.restore()
}

function drawText(
  ctx: CanvasRenderingContext2D,
  placed: Placed,
  element: TextElement,
  input: RenderInput,
): void {
  const laid = placed.text
  if (!laid || laid.lines.length === 0) return
  const { box } = placed
  const innerX = box.x + laid.padX
  const innerW = box.w - laid.padX * 2
  const innerH = box.h - laid.padY * 2
  const block = laid.lines.length * laid.lineHeight
  const { align, valign } = element.style
  const top =
    box.y +
    laid.padY +
    (valign === 'top'
      ? 0
      : valign === 'middle'
        ? (innerH - block) / 2
        : innerH - block)
  setFont(ctx, laid.font)
  ctx.fillStyle = colorOf(element.style.color, input.kit, input.theme)
  ctx.textBaseline = 'middle'
  laid.lines.forEach((line, i) => {
    const width = ctx.measureText(line).width
    const x =
      align === 'left'
        ? innerX
        : align === 'right'
          ? innerX + innerW - width
          : innerX + (innerW - width) / 2
    ctx.fillText(line, x, top + i * laid.lineHeight + laid.lineHeight / 2)
  })
}

/**
 * Paints the whole template; `scale` maps the format's pixels to the canvas.
 * Returns the placement it drew, which is what the builder hit-tests.
 */
export function render(
  ctx: CanvasRenderingContext2D,
  format: Format,
  input: RenderInput,
  scale = 1,
): Placement {
  const measure = measurer(ctx)
  const placement = placementFor(format, input, measure)
  ctx.save()
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, format.width, format.height)
  ctx.fillStyle = colorOf(input.template.background, input.kit, input.theme)
  ctx.fillRect(0, 0, format.width, format.height)
  for (const placed of placement.placed) {
    const { element } = placed
    if (placed.empty) continue
    if (element.fill)
      drawFill(
        ctx,
        placed.box,
        element.fill,
        element.radius * placement.k,
        input,
      )
    if (element.kind === 'text') drawText(ctx, placed, element, input)
    else drawImage(ctx, placed, element, input, measure, placement.k)
  }
  ctx.restore()
  return placement
}

/** The full-size PNG for one format. */
export function exportPng(format: Format, input: RenderInput): Promise<Blob> {
  const el = document.createElement('canvas')
  el.width = format.width
  el.height = format.height
  const ctx = el.getContext('2d')
  if (!ctx) return Promise.reject(new Error('2D canvas unavailable'))
  render(ctx, format, input)
  return new Promise((resolve, reject) =>
    el.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('PNG encode failed'))),
      'image/png',
    ),
  )
}
