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
