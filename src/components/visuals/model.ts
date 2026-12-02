/**
 * The visual studio's model (CON-132, Tier 1).
 *
 * **A template is a stack of layers, and no layer has a position.** It has a
 * *rule* for one — insets and sizes relative to the canvas or its safe area,
 * with a variant per canvas shape where the arrangement itself has to change
 * (a photo above the copy in a portrait, beside it in a landscape). The
 * positions are computed for each format at render time, which is what lets
 * one design come out right at 1:1, 4:5, 9:16, 1.91:1 and 16:9 without anyone
 * placing anything five times. That is CON-132 §4.2, and the reason a
 * scene graph with stored coordinates was not the starting point.
 *
 * Templates are authored in code (`templates.ts`). The user picks one, types
 * the copy, drops a photo and edits the brand kit; nobody drags a box.
 *
 * **Tier 2 is Figma's model, and `Frame` already is it.** Each axis of a
 * frame is a Figma constraint: `left` alone is Left, `right` alone is Right,
 * both are Left & right, a size alone is Center, and a `%` length is Scale.
 * `ref` is the one addition — stick to the image's edge or to the network's
 * safe zone. An editor that lets someone drag a layer writes these rules from
 * the drag (the nearest edge wins, as in Figma); it never stores coordinates.
 */

/** What a canvas is shaped like — the unit a layout varies by. */
export type Shape = 'tall' | 'portrait' | 'square' | 'wide'

/**
 * A length. A number is in **units**, 1 = 1% of the canvas's shorter side, so
 * a margin looks the same on a story as on a banner. A percentage is of the
 * reference area's own width or height, which is what "the photo takes the
 * top half" means.
 */
export type Len = number | `${number}%`

/**
 * Where a layer sits, as rules. Per axis: two insets stretch it, one inset
 * and a size pin it to that side, a size alone centres it, nothing fills.
 * `ref: 'safe'` measures from the format's safe area (clear of a story's
 * header and reply bar), `'canvas'` from the edge — a photo bleeds, copy does
 * not.
 */
export type Frame = {
  ref?: 'canvas' | 'safe'
  left?: Len
  right?: Len
  top?: Len
  bottom?: Len
  width?: Len
  height?: Len
}

/**
 * A frame and its per-shape overrides. A tall canvas with no rule of its own
 * borrows the portrait one before the default — a story is a stretched
 * portrait far more often than it is a square.
 */
export type FrameSet = { default: Frame } & Partial<Record<Shape, Frame>>

/** The brand's colours by what they do, so a template can ask for a role. */
export type ColorRole = 'primary' | 'accent' | 'dark' | 'light'

export type Slot = 'headline' | 'subline' | 'cta'

export type TextItem = {
  slot: Slot
  face: 'display' | 'body'
  weight: number
  /** Largest and smallest size, in units; the fit shrinks between them. */
  size: number
  minSize: number
  maxLines: number
  lineHeight: number
  color: ColorRole
  uppercase?: boolean
  /** Letter-spacing in em. */
  tracking?: number
  /** Drawn as a pill in this colour — a call to action, not a sentence. */
  pill?: ColorRole
}

/** Every layer's name, across templates — each is a catalogue entry. */
export type LayerId =
  'background' | 'photo' | 'scrim' | 'logo' | 'copy' | 'accent' | 'stripe'

type LayerBase = {
  /** Unique within its template; what the layer list toggles. */
  id: LayerId
}

export type Layer = LayerBase &
  (
    | { kind: 'fill'; color: ColorRole }
    | { kind: 'photo'; frame: FrameSet; radius?: number }
    | {
        kind: 'scrim'
        frame: FrameSet
        color: ColorRole
        /** The edge it is darkest at. */
        from: 'bottom' | 'top' | 'left'
        opacity: number
      }
    | {
        kind: 'block'
        frame: FrameSet
        color: ColorRole
        opacity?: number
        radius?: number
      }
    | { kind: 'logo'; frame: FrameSet; color: ColorRole }
    | {
        kind: 'text'
        frame: FrameSet
        items: TextItem[]
        /** Space between items, in units. */
        gap: number
        align: 'left' | 'center'
        /** Where the stack sits when it is shorter than its frame. */
        justify: 'start' | 'center' | 'end'
      }
  )

export type LayerKind = Layer['kind']

export type TemplateId = 'overlay' | 'split' | 'framed' | 'statement'

export type Template = {
  id: TemplateId
  layers: Layer[]
}

export type BrandKit = {
  name: string
  /** A data URL, kept with the kit; null draws the name as a wordmark. */
  logo: string | null
  colors: Record<ColorRole, string>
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
