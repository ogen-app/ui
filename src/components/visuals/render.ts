import { shapeOf, type Format } from './formats'
import { nearestWeight } from './fonts'
import {
  alignOf,
  layoutText,
  resolveFrame,
  unitOf,
  type Canvas,
  type FontSpec,
  type Measure,
} from './layout'
import type {
  BrandKit,
  Box,
  ColorRole,
  Copy,
  Focus,
  Layer,
  Template,
} from './model'

/**
 * Draws a template for one format onto a 2D canvas — the preview and the
 * export are the same call at different scales, so what you see is what
 * downloads (CON-132 §5: one engine, on the client).
 *
 * The canvas, not Satori: the layout is already ours (`layout.ts`), so all a
 * renderer has to do is paint boxes, images and measured lines, which the
 * canvas does with no dependency and no WASM. Satori stays the answer if
 * rendering ever has to run on the server.
 */

export type RenderInput = {
  template: Template
  kit: BrandKit
  copy: Copy
  focus: Focus
  hidden: ReadonlySet<string>
  photo: HTMLImageElement | null
  logo: HTMLImageElement | null
}

export function canvasOf(format: Format): Canvas {
  return {
    width: format.width,
    height: format.height,
    shape: shapeOf(format.width, format.height),
    safe: format.safe,
  }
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

function roundedPath(
  ctx: CanvasRenderingContext2D,
  box: Box,
  radius: number,
): void {
  ctx.beginPath()
  ctx.roundRect(box.x, box.y, box.w, box.h, radius)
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

function drawPhoto(
  ctx: CanvasRenderingContext2D,
  box: Box,
  input: RenderInput,
  radius: number,
): void {
  ctx.save()
  roundedPath(ctx, box, radius)
  ctx.clip()
  const { photo, kit } = input
  if (photo && photo.naturalWidth > 0) {
    const crop = coverCrop(
      { width: photo.naturalWidth, height: photo.naturalHeight },
      box,
      input.focus,
    )
    ctx.drawImage(
      photo,
      crop.x,
      crop.y,
      crop.w,
      crop.h,
      box.x,
      box.y,
      box.w,
      box.h,
    )
  } else {
    // An empty slot: the brand's dark with a faint hatch, so the layout
    // still reads before a photo arrives.
    ctx.fillStyle = kit.colors.dark
    ctx.fillRect(box.x, box.y, box.w, box.h)
    ctx.strokeStyle = rgba(kit.colors.light, 0.07)
    ctx.lineWidth = Math.max(2, box.w / 200)
    const step = Math.max(box.w, box.h) / 24
    for (let d = -box.h; d < box.w; d += step) {
      ctx.beginPath()
      ctx.moveTo(box.x + d, box.y + box.h)
      ctx.lineTo(box.x + d + box.h, box.y)
      ctx.stroke()
    }
  }
  ctx.restore()
}

function drawLogo(
  ctx: CanvasRenderingContext2D,
  box: Box,
  align: 'start' | 'center' | 'end',
  color: string,
  input: RenderInput,
  measure: Measure,
): void {
  const { logo, kit } = input
  if (logo && logo.naturalWidth > 0) {
    const scale = Math.min(
      box.w / logo.naturalWidth,
      box.h / logo.naturalHeight,
    )
    const w = logo.naturalWidth * scale
    const h = logo.naturalHeight * scale
    const x =
      align === 'start'
        ? box.x
        : align === 'end'
          ? box.x + box.w - w
          : box.x + (box.w - w) / 2
    ctx.drawImage(logo, x, box.y + (box.h - h) / 2, w, h)
    return
  }
  // No logo yet: the name, set in the display face, as a wordmark.
  const name = kit.name.trim()
  if (!name) return
  const font: FontSpec = {
    family: kit.fonts.display,
    weight: 700,
    size: box.h * 0.62,
  }
  const width = measure(name, font)
  if (width > box.w) font.size *= box.w / width
  const w = Math.min(width, box.w)
  const x =
    align === 'start'
      ? box.x
      : align === 'end'
        ? box.x + box.w - w
        : box.x + (box.w - w) / 2
  setFont(ctx, font)
  ctx.fillStyle = color
  ctx.textBaseline = 'middle'
  ctx.fillText(name, x, box.y + box.h / 2)
}

function drawLayer(
  ctx: CanvasRenderingContext2D,
  layer: Layer,
  canvas: Canvas,
  input: RenderInput,
  measure: Measure,
): void {
  const color = (role: ColorRole) => input.kit.colors[role]
  const unit = unitOf(canvas)
  switch (layer.kind) {
    case 'fill':
      ctx.fillStyle = color(layer.color)
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      return
    case 'photo':
      drawPhoto(
        ctx,
        resolveFrame(layer.frame, canvas),
        input,
        (layer.radius ?? 0) * unit,
      )
      return
    case 'scrim': {
      const box = resolveFrame(layer.frame, canvas)
      const g =
        layer.from === 'bottom'
          ? ctx.createLinearGradient(0, box.y + box.h, 0, box.y)
          : layer.from === 'top'
            ? ctx.createLinearGradient(0, box.y, 0, box.y + box.h)
            : ctx.createLinearGradient(box.x, 0, box.x + box.w, 0)
      const hex = color(layer.color)
      g.addColorStop(0, rgba(hex, layer.opacity))
      g.addColorStop(0.45, rgba(hex, layer.opacity * 0.65))
      g.addColorStop(1, rgba(hex, 0))
      ctx.fillStyle = g
      ctx.fillRect(box.x, box.y, box.w, box.h)
      return
    }
    case 'block': {
      const box = resolveFrame(layer.frame, canvas)
      ctx.fillStyle = rgba(color(layer.color), layer.opacity ?? 1)
      roundedPath(ctx, box, (layer.radius ?? 0) * unit)
      ctx.fill()
      return
    }
    case 'logo':
      drawLogo(
        ctx,
        resolveFrame(layer.frame, canvas),
        alignOf(layer.frame, canvas.shape),
        color(layer.color),
        input,
        measure,
      )
      return
    case 'text': {
      const box = resolveFrame(layer.frame, canvas)
      const laid = layoutText(layer.items, input.copy, box, {
        unit,
        gap: layer.gap,
        align: layer.align,
        justify: layer.justify,
        families: input.kit.fonts,
        measure,
      })
      ctx.textBaseline = 'middle'
      for (const l of laid) {
        if (l.item.pill) {
          ctx.fillStyle = color(l.item.pill)
          roundedPath(
            ctx,
            { x: l.x, y: l.y, w: l.width, h: l.height },
            l.height / 2,
          )
          ctx.fill()
        }
        setFont(ctx, l.font)
        ctx.fillStyle = color(l.item.color)
        l.lines.forEach((line, i) => {
          const y = l.y + l.padY + i * l.lineHeight + l.lineHeight / 2
          const x =
            layer.align === 'center' && !l.item.pill
              ? box.x + (box.w - measure(line, l.font)) / 2
              : l.x + l.padX
          setFont(ctx, l.font)
          ctx.fillText(line, x, y)
        })
      }
      return
    }
  }
}

/** Paints the whole template; `scale` maps the format's pixels to the canvas. */
export function render(
  ctx: CanvasRenderingContext2D,
  format: Format,
  input: RenderInput,
  scale = 1,
): void {
  const canvas = canvasOf(format)
  const measure = measurer(ctx)
  ctx.save()
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  for (const layer of input.template.layers) {
    if (input.hidden.has(layer.id)) continue
    drawLayer(ctx, layer, canvas, input, measure)
  }
  ctx.restore()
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
