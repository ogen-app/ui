/**
 * The typefaces a brand kit can choose from, loaded from Google Fonts when
 * first used.
 *
 * Every face here covers **Cyrillic** as well as Latin: the first people to
 * try this write in Ukrainian, and a face without the glyphs falls back to the
 * system's mid-headline (Fraunces and DM Serif, the obvious picks, both do).
 *
 * A short list on purpose: each is open-licensed (OFL), so embedding it in a
 * rendered PNG is allowed, which is CON-132 §10.2 answered for these faces and
 * no others. A brand's own licensed face is the open question that list
 * leaves, and why this is not a free text field.
 *
 * The canvas only draws a face the document has loaded, so the renderer waits
 * on `loadFonts` before drawing — otherwise the first frame is in the
 * fallback and the text is measured for the wrong face.
 */
export type FontChoice = { family: string; weights: readonly number[] }

export const FONT_CHOICES: readonly FontChoice[] = [
  { family: 'Inter', weights: [400, 600, 700, 800] },
  { family: 'Manrope', weights: [400, 600, 700, 800] },
  { family: 'Montserrat', weights: [400, 600, 700, 800] },
  { family: 'Rubik', weights: [400, 600, 700, 800] },
  { family: 'Raleway', weights: [400, 600, 700, 800] },
  { family: 'Unbounded', weights: [400, 600, 700, 800] },
  { family: 'Oswald', weights: [400, 600, 700] },
  { family: 'Comfortaa', weights: [400, 600, 700] },
  { family: 'Playfair Display', weights: [400, 600, 700, 800] },
  { family: 'Lora', weights: [400, 600, 700] },
  { family: 'Alegreya', weights: [400, 600, 700, 800] },
  { family: 'PT Serif', weights: [400, 700] },
]

function choice(family: string): FontChoice {
  return (
    FONT_CHOICES.find((f) => f.family === family) ?? {
      family,
      weights: [400, 700],
    }
  )
}

/** A single-weight display face asked for 700 is drawn at the 400 it has. */
export function nearestWeight(family: string, weight: number): number {
  const { weights } = choice(family)
  return weights.reduce((best, w) =>
    Math.abs(w - weight) < Math.abs(best - weight) ? w : best,
  )
}

/**
 * Google serves each script as its own subset, and `fonts.load` fetches only
 * the subsets its sample text touches — so the sample names one character
 * from each script we draw, or Cyrillic copy is drawn in the fallback.
 */
const SUBSET_SAMPLE = 'AaĄąЯяЇї'

/** One stylesheet per family, shared by every caller that asks for it. */
const stylesheets = new Map<string, Promise<void>>()

/**
 * Resolves when the family's `@font-face` rules exist. Until then
 * `fonts.load` has no face to match and resolves at once having loaded
 * nothing, which is the bug this waits out.
 */
function link(family: string): Promise<void> {
  const known = stylesheets.get(family)
  if (known) return known
  const { weights } = choice(family)
  const name = encodeURIComponent(family).replace(/%20/g, '+')
  const el = document.createElement('link')
  el.rel = 'stylesheet'
  el.href = `https://fonts.googleapis.com/css2?family=${name}:wght@${weights.join(';')}&display=block`
  const ready = new Promise<void>((resolve) => {
    el.onload = () => resolve()
    // Offline or blocked: draw in the fallback rather than never.
    el.onerror = () => resolve()
  })
  document.head.appendChild(el)
  stylesheets.set(family, ready)
  return ready
}

/** Resolves once every weight of every family is ready to draw. */
export async function loadFonts(families: readonly string[]): Promise<void> {
  const unique = [...new Set(families)]
  await Promise.all(unique.map(link))
  await Promise.all(
    unique.flatMap((family) =>
      choice(family).weights.map((w) =>
        document.fonts
          .load(`${w} 40px "${family}"`, SUBSET_SAMPLE)
          .catch(() => []),
      ),
    ),
  )
}
