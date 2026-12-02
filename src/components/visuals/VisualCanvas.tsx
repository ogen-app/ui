import { useEffect, useRef, type MouseEvent } from 'react'
import type { Format } from './formats'
import { render, type RenderInput } from './render'

/**
 * One format, drawn at a display height. The canvas is sized in device
 * pixels and the format scaled onto it, so a 1080-wide design drawn 300px
 * tall is sharp on a retina screen and laid out exactly as the export is.
 */
export function VisualCanvas({
  format,
  input,
  height,
  redraw,
  label,
  onPick,
}: {
  format: Format
  input: RenderInput
  /** In CSS pixels. */
  height: number
  /** Bumped when something the canvas can't see changes — a font arriving. */
  redraw: number
  label: string
  /** A click, in the format's own pixels. */
  onPick?: (point: { x: number; y: number }) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const width = Math.round((height * format.width) / format.height)

  useEffect(() => {
    const el = ref.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return
    const dpr = window.devicePixelRatio || 1
    el.width = Math.round(width * dpr)
    el.height = Math.round(height * dpr)
    render(ctx, format, input, (width * dpr) / format.width)
  }, [format, input, width, height, redraw])

  const pick = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!onPick) return
    const rect = e.currentTarget.getBoundingClientRect()
    onPick({
      x: ((e.clientX - rect.left) / rect.width) * format.width,
      y: ((e.clientY - rect.top) / rect.height) * format.height,
    })
  }

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      onClick={pick}
      style={{ width, height }}
      className={onPick ? 'block cursor-crosshair' : 'block'}
    />
  )
}
