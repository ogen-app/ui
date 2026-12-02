/**
 * The visual studio's model (CON-132, Tier 2: the template builder).
 *
 * **A template is one design in one base format, and every other format is
 * derived from it by rules.** No element stores a position. Each axis of an
 * element carries a Figma constraint — Left, Right, Left & right, Center or
 * Scale (Top, Bottom… vertically) — and every pin in it names what it
 * measures from: the image's edge, the network's safe zone, or **another
 * element**. That last one is what stands in for auto layout: a subline whose
 * top is pinned to the headline's bottom moves down when the headline wraps
 * to a third line, in every format, without a stack container to manage.
 *
 * Lengths are pixels of the base format. Another format scales them by the
 * ratio of the two canvases' shorter sides, so a margin, a type size and a
 * logo keep their proportion on a story and on a banner alike; a Scale rule
 * is the exception, a share of what it is pinned to.
 *
 * **Overrides are a difference, not a copy** (the Webflow model): a shape that
 * needs another arrangement — a photo beside the copy on a landscape canvas,
 * above it everywhere else — stores only the axes it changes, per element.
 * The starters use them; editing them is the next step, so the builder edits
 * the base and shows where a shape departs from it.
 */

/** What a canvas is shaped like — the unit an override varies by. */
export type Shape = 'tall' | 'portrait' | 'square' | 'wide'

export type Axis = 'x' | 'y'

/** An edge of what a pin measures from, along the pin's axis. */
export type Edge = 'start' | 'center' | 'end'

/** The image, the network's safe zone, or an element by id. */
export type Target = 'canvas' | 'safe' | (string & {})

/**
 * One measurement: an edge of the element sits `offset` base pixels from an
 * edge of the target. The offset counts *into* the element's own direction —
 * a start pin's offset moves it right or down from the anchor, an end pin's
 * left or up — so an inset from the canvas edge is positive on both sides.
 */
export type Pin = { to: Target; edge: Edge; offset: number }

/**
 * One axis of an element, as Figma's constraints. `size` is in base pixels;
 * for text that sizes itself it is the last size drawn and is not read.
 * Scale is a share of the canvas or the safe zone, position and size alike.
 */
export type AxisRule =
  | { mode: 'start'; start: Pin; size: number }
  | { mode: 'end'; end: Pin; size: number }
  | { mode: 'stretch'; start: Pin; end: Pin }
  | { mode: 'center'; center: Pin; size: number }
  | { mode: 'scale'; to: 'canvas' | 'safe'; start: number; size: number }

export type Mode = AxisRule['mode']

/**
 * The brand's colours by what they do. `background` and `text` follow the
 * theme; `dark` and `light` never do, which is how white type sits on a black
 * box in either theme — a shade on a photo stays dark when the template goes
 * light.
 */
export type ColorRole =
  'background' | 'text' | 'primary' | 'accent' | 'dark' | 'light'

/** The colours the brand kit holds; `background` and `text` derive. */
export type KitColor = 'primary' | 'accent' | 'dark' | 'light'

/** Which way `background` and `text` run: light paper and dark type, or back. */
export type Theme = 'light' | 'dark'

/** Where a post's words go. */
export type Slot = 'headline' | 'subline' | 'cta'

/**
 * Figma's three text boxes: **auto** grows sideways and never wraps,
 * **autoHeight** keeps its width and grows down a line at a time, **fixed**
 * keeps both and fits the text inside. Auto-height and fixed shrink the type
 * toward `minSize` before they cut a line — a headline a size smaller is
 * still the headline, one cut off is not (CON-132 §4.1).
 */
export type TextSizing = 'auto' | 'autoHeight' | 'fixed'

export type TextStyle = {
  face: 'display' | 'body'
  weight: number
  /** Base pixels; the fit shrinks from `size` to `minSize`. */
  size: number
  minSize: number
  lineHeight: number
  /** Letter-spacing in em. */
  tracking: number
  uppercase: boolean
  align: 'left' | 'center' | 'right'
  /** Where the lines sit in a fixed box taller than they are. */
  valign: 'top' | 'middle' | 'bottom'
  color: ColorRole
  /** 0 is no limit. */
  maxLines: number
}

/**
 * What an element sits on. A filled text with padding is a button; a filled
 * text with no words is a plain box; a fade turns the box into a shade that
 * clears towards the opposite edge.
 */
export type Fill = {
  color: ColorRole
  /** 0–1. */
  opacity: number
  /** The edge it is solid at; null is solid all over. */
  fade: 'top' | 'bottom' | 'left' | 'right' | null
}

type Common = {
  id: string
  /** The user's name for it; without one its source names it. */
  name?: string
  x: AxisRule
  y: AxisRule
  hidden?: boolean
  locked?: boolean
  fill: Fill | null
  /** Corner radius in base pixels; clips an image too. */
  radius: number
}

export type TextElement = Common & {
  kind: 'text'
  /** The post's words that fill it, or null for words the template fixes. */
  slot: Slot | null
  content: string
  sizing: TextSizing
  style: TextStyle
  /** Space between the fill's edge and the words, in base pixels. */
  padX: number
  padY: number
}

/** Where an image's picture comes from. */
export type ImageSource =
  /** The post's photo — a placeholder until there is one. */
  | { kind: 'photo' }
  /** The brand kit's logo, or its name as a wordmark in `color`. */
  | { kind: 'logo'; color: ColorRole }
  /** A picture the template carries: a pattern, a badge. A data URL. */
  | { kind: 'static'; src: string | null }

export type ImageElement = Common & {
  kind: 'image'
  source: ImageSource
  /** Cover crops to fill; contain shows it whole, set to the pinned side. */
  fit: 'cover' | 'contain'
}

export type Element = TextElement | ImageElement

export type ElementKind = Element['kind']

/** What an override may change: where an element is, and whether it shows. */
export type ElementOverride = Partial<Pick<Element, 'x' | 'y' | 'hidden'>>

export type StarterId = 'overlay' | 'split' | 'framed' | 'statement'

export type Template = {
  id: string
  /** The user's name; null names a starter by its catalogue entry. */
  name: string | null
  starter?: StarterId
  /** The format it is designed in — a `formats.ts` id. */
  base: string
  background: ColorRole
  /** Bottom first: the last element is drawn on top. */
  elements: Element[]
  overrides?: Partial<Record<Shape, Record<string, ElementOverride>>>
}

export type BrandKit = {
  name: string
  /** A data URL, kept with the kit; null draws the name as a wordmark. */
  logo: string | null
  colors: Record<KitColor, string>
  fonts: { display: string; body: string }
}

export type Copy = Record<Slot, string>

/** Where the photo's subject is, 0–1 on each axis; every crop keeps it in. */
export type Focus = { x: number; y: number }

export type Box = { x: number; y: number; w: number; h: number }

export type Insets = {
  top: number
  right: number
  bottom: number
  left: number
}

/** Whether a target is an area of the canvas rather than an element. */
export function isArea(to: Target): to is 'canvas' | 'safe' {
  return to === 'canvas' || to === 'safe'
}
