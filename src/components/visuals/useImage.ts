import { useEffect, useState } from 'react'

/** The decoded image at `src`, or null while it loads or if it can't. */
export function useImage(src: string | null): HTMLImageElement | null {
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  useEffect(() => {
    if (!src) return
    let live = true
    const img = new Image()
    img.onload = () => live && setImage(img)
    img.onerror = () => live && setImage(null)
    img.src = src
    return () => {
      live = false
    }
  }, [src])
  return src ? image : null
}

/** Every picture in `srcs`, decoded, by src; each appears once it has loaded. */
export function useImages(
  srcs: readonly string[],
): ReadonlyMap<string, HTMLImageElement> {
  const [images, setImages] = useState<ReadonlyMap<string, HTMLImageElement>>(
    () => new Map(),
  )
  const key = srcs.join('\n')
  useEffect(() => {
    let live = true
    for (const src of new Set(key.split('\n').filter(Boolean))) {
      const img = new Image()
      img.onload = () =>
        live && setImages((m) => (m.has(src) ? m : new Map(m).set(src, img)))
      img.src = src
    }
    return () => {
      live = false
    }
  }, [key])
  return images
}
