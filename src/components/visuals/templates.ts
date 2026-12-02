import type {
  AxisRule,
  Edge,
  Element,
  Fill,
  ImageElement,
  ImageSource,
  Pin,
  Slot,
  StarterId,
  Target,
  Template,
  TextElement,
  TextStyle,
} from './model'

/**
 * The starters: four templates to begin from, written in the builder's own
 * terms so each is something to edit rather than a fixed layout. All are
 * designed on the Instagram portrait (1080 × 1350) and pin their words to one
 * another — the subline under the headline, the button under the subline —
 * so a longer headline pushes the rest instead of running into it.
 *
 * Only the landscape arrangement is an override: a photo beside the copy
 * rather than above it is a different design, not a different size.
 */

export const DEFAULT_BASE = 'instagram-portrait'

/* -- Writing rules -------------------------------------------------------- */

const at = (to: Target, offset = 0, edge?: Edge): Pin => ({
  to,
  offset,
  edge: edge ?? 'start',
})
const atEnd = (to: Target, offset = 0, edge: Edge = 'end'): Pin => ({
  to,
  offset,
  edge,
})

const pinStart = (pin: Pin, size = 0): AxisRule => ({
  mode: 'start',
  start: pin,
  size,
})
const pinEnd = (pin: Pin, size = 0): AxisRule => ({
  mode: 'end',
  end: pin,
  size,
})
const stretch = (start: Pin, end: Pin): AxisRule => ({
  mode: 'stretch',
  start,
  end,
})
const fill = (to: 'canvas' | 'safe' = 'canvas', inset = 0): AxisRule =>
  stretch(at(to, inset), atEnd(to, inset))
const centered = (pin: Pin, size = 0): AxisRule => ({
  mode: 'center',
  center: pin,
  size,
})
const scaled = (
  to: 'canvas' | 'safe',
  start: number,
  size: number,
): AxisRule => ({ mode: 'scale', to, start, size })

/* -- Elements ------------------------------------------------------------- */

export const BASE_STYLE: TextStyle = {
  face: 'body',
  weight: 400,
  size: 40,
  minSize: 40,
  lineHeight: 1.3,
  tracking: 0,
  uppercase: false,
  align: 'left',
  valign: 'top',
  color: 'text',
  maxLines: 0,
}

type TextOptions = Partial<
  Pick<TextElement, 'sizing' | 'fill' | 'padX' | 'padY' | 'radius' | 'content'>
> & { style?: Partial<TextStyle> }

function text(
  id: string,
  slot: Slot | null,
  x: AxisRule,
  y: AxisRule,
  options: TextOptions = {},
): TextElement {
  const { style, ...rest } = options
  return {
    id,
    kind: 'text',
    slot,
    content: '',
    sizing: 'autoHeight',
    fill: null,
    radius: 0,
    padX: 0,
    padY: 0,
    x,
    y,
    ...rest,
    style: { ...BASE_STYLE, ...style },
  }
}

/** Fixed words left blank on a fill: a plain box, a bar, a shade. */
function box(
  id: string,
  x: AxisRule,
  y: AxisRule,
  fill: Fill,
  radius = 0,
): TextElement {
  return text(id, null, x, y, { sizing: 'fixed', fill, radius })
}

function image(
  id: string,
  source: ImageSource,
  x: AxisRule,
  y: AxisRule,
  options: Partial<Pick<ImageElement, 'fit' | 'radius' | 'fill'>> = {},
): ImageElement {
  return {
    id,
    kind: 'image',
    source,
    fit: source.kind === 'photo' ? 'cover' : 'contain',
    fill: null,
    radius: 0,
    x,
    y,
    ...options,
  }
}

const solid = (color: Fill['color']): Fill => ({
  color,
  opacity: 1,
  fade: null,
})

const headline = (style: Partial<TextStyle> = {}): Partial<TextStyle> => ({
  face: 'display',
  weight: 700,
  size: 97,
  minSize: 50,
  lineHeight: 1.08,
  maxLines: 4,
  ...style,
})

const subline = (style: Partial<TextStyle> = {}): Partial<TextStyle> => ({
  size: 41,
  minSize: 30,
  lineHeight: 1.35,
  maxLines: 3,
  ...style,
})

/** A call to action: the button's words, sized to them. */
const button = (
  color: Fill['color'],
  ink: TextStyle['color'],
): TextOptions => ({
  sizing: 'auto',
  fill: solid(color),
  radius: 999,
  padX: 38,
  padY: 19,
  style: { weight: 600, size: 35, minSize: 35, lineHeight: 1.2, color: ink },
})

/* -- The starters --------------------------------------------------------- */

function overlay(): Template {
  return {
    id: 'overlay',
    name: null,
    starter: 'overlay',
    base: DEFAULT_BASE,
    background: 'dark',
    elements: [
      image('photo', { kind: 'photo' }, fill(), fill()),
      box('shade', fill(), scaled('canvas', 0.32, 0.68), {
        color: 'dark',
        opacity: 0.88,
        fade: 'bottom',
      }),
      image(
        'logo',
        { kind: 'logo', color: 'light' },
        pinStart(at('safe', 32), 281),
        pinStart(at('safe', 65), 86),
      ),
      text(
        'cta',
        'cta',
        pinStart(at('safe', 32)),
        pinEnd(atEnd('safe', 76)),
        button('accent', 'dark'),
      ),
      text(
        'subline',
        'subline',
        fill('safe', 32),
        pinEnd(atEnd('cta', 32, 'start')),
        { style: subline({ color: 'light' }) },
      ),
      text(
        'headline',
        'headline',
        fill('safe', 32),
        pinEnd(atEnd('subline', 32, 'start')),
        { style: headline({ color: 'light' }) },
      ),
    ],
    overrides: {
      wide: {
        shade: { y: scaled('canvas', 0.15, 0.85) },
        // The words take the left half, clear of the subject.
        headline: {
          x: stretch(at('safe', 32), atEnd('canvas', -40, 'center')),
        },
        subline: { x: stretch(at('safe', 32), atEnd('canvas', -40, 'center')) },
      },
    },
  }
}

function split(): Template {
  const besidePhoto = (inset: number) =>
    stretch(at('photo', inset, 'end'), atEnd('safe', 54))
  return {
    id: 'split',
    name: null,
    starter: 'split',
    base: DEFAULT_BASE,
    background: 'primary',
    elements: [
      image('photo', { kind: 'photo' }, fill(), scaled('canvas', 0, 0.5)),
      box(
        'accent',
        pinStart(at('canvas', 65), 151),
        pinStart(at('photo', 0, 'end'), 15),
        solid('accent'),
      ),
      text(
        'headline',
        'headline',
        fill('safe', 32),
        pinStart(at('photo', 65, 'end')),
        { style: headline({ size: 76, minSize: 43, color: 'light' }) },
      ),
      text(
        'subline',
        'subline',
        fill('safe', 32),
        pinStart(at('headline', 26, 'end')),
        { style: subline({ maxLines: 2, color: 'light' }) },
      ),
      text(
        'cta',
        'cta',
        pinStart(at('safe', 32)),
        pinStart(at('subline', 32, 'end')),
        button('accent', 'dark'),
      ),
      image(
        'logo',
        { kind: 'logo', color: 'light' },
        pinEnd(atEnd('safe', 54), 238),
        pinEnd(atEnd('safe', 54), 76),
      ),
    ],
    overrides: {
      wide: {
        photo: { x: scaled('canvas', 0, 0.48), y: fill() },
        accent: { x: pinStart(at('photo', 0, 'end'), 15), y: fill() },
        headline: { x: besidePhoto(76), y: pinStart(at('safe', 76)) },
        subline: { x: besidePhoto(76) },
        cta: { x: pinStart(at('photo', 76, 'end')) },
      },
    },
  }
}

function framed(): Template {
  const besidePhoto = (inset: number) =>
    stretch(at('photo', inset, 'end'), atEnd('safe', 65))
  return {
    id: 'framed',
    name: null,
    starter: 'framed',
    base: DEFAULT_BASE,
    background: 'background',
    elements: [
      box('stripe', pinStart(at('canvas'), 26), fill(), solid('primary')),
      image(
        'photo',
        { kind: 'photo' },
        fill('safe', 43),
        scaled('safe', 0.056, 0.46),
        {
          radius: 17,
        },
      ),
      text(
        'headline',
        'headline',
        fill('safe', 43),
        pinStart(at('photo', 65, 'end')),
        { style: headline({ size: 76, minSize: 43, maxLines: 3 }) },
      ),
      text(
        'subline',
        'subline',
        fill('safe', 43),
        pinStart(at('headline', 26, 'end')),
        { style: subline({ maxLines: 2 }) },
      ),
      text(
        'cta',
        'cta',
        pinStart(at('safe', 43)),
        pinStart(at('subline', 32, 'end')),
        button('primary', 'light'),
      ),
      image(
        'logo',
        { kind: 'logo', color: 'text' },
        pinStart(at('safe', 43), 238),
        pinEnd(atEnd('safe', 54), 76),
      ),
    ],
    overrides: {
      wide: {
        photo: { x: scaled('canvas', 0.04, 0.5), y: fill('canvas', 65) },
        headline: { x: besidePhoto(76), y: pinStart(at('safe', 86)) },
        subline: { x: besidePhoto(76) },
        cta: { x: pinStart(at('photo', 76, 'end')) },
        logo: { x: pinEnd(atEnd('safe', 65), 216) },
      },
    },
  }
}

function statement(): Template {
  return {
    id: 'statement',
    name: null,
    starter: 'statement',
    base: DEFAULT_BASE,
    background: 'background',
    elements: [
      box(
        'accent',
        pinStart(at('safe', 86), 130),
        pinStart(at('safe', 97), 17),
        solid('accent'),
      ),
      text(
        'headline',
        'headline',
        fill('safe', 86),
        centered(at('canvas', -60, 'center')),
        {
          style: headline({
            size: 119,
            minSize: 54,
            lineHeight: 1.04,
            maxLines: 6,
          }),
        },
      ),
      text(
        'subline',
        'subline',
        fill('safe', 86),
        pinStart(at('headline', 37, 'end')),
        { style: subline({ size: 45 }) },
      ),
      text(
        'cta',
        'cta',
        pinStart(at('safe', 86)),
        pinStart(at('subline', 37, 'end')),
        button('accent', 'dark'),
      ),
      image(
        'logo',
        { kind: 'logo', color: 'text' },
        pinStart(at('safe', 86), 259),
        pinEnd(atEnd('safe', 76), 86),
      ),
    ],
    overrides: {
      wide: {
        headline: { x: stretch(at('safe', 86), atEnd('safe', 360)) },
        subline: { x: stretch(at('safe', 86), atEnd('safe', 360)) },
      },
    },
  }
}

const BUILDERS: Record<StarterId, () => Template> = {
  overlay,
  split,
  framed,
  statement,
}

export const STARTER_IDS = Object.keys(BUILDERS) as StarterId[]

/** Fresh copies of every starter, to seed or restore the list with. */
export function starters(): Template[] {
  return STARTER_IDS.map((id) => BUILDERS[id]())
}

/** A template with nothing on it but its background. */
export function blankTemplate(id: string, name: string): Template {
  return {
    id,
    name,
    base: DEFAULT_BASE,
    background: 'background',
    elements: [],
  }
}

/* -- New elements --------------------------------------------------------- */

export type NewElement = 'text' | 'image' | 'box'

/**
 * An element added from the toolbar, centred on the base canvas. It starts
 * pinned left and top to the safe zone, the constraint a person expects
 * until they choose another. A new image is the post's photo — the slot is
 * what a template is mostly for; the inspector makes it a fixed picture.
 */
export function newElement(
  what: NewElement,
  id: string,
  canvas: { width: number; height: number },
  content: string,
): Element {
  const place = (w: number, h: number) => ({
    x: pinStart(at('canvas', Math.round((canvas.width - w) / 2)), w),
    y: pinStart(at('canvas', Math.round((canvas.height - h) / 2)), h),
  })
  switch (what) {
    case 'text': {
      const { x, y } = place(600, 0)
      return text(id, null, x, y, { content, style: { size: 56 } })
    }
    case 'box': {
      const { x, y } = place(400, 240)
      return box(id, x, y, solid('accent'), 24)
    }
    case 'image': {
      const { x, y } = place(640, 640)
      return image(id, { kind: 'photo' }, x, y)
    }
  }
}

export function hasPhoto(template: Template): boolean {
  return template.elements.some(
    (e) => e.kind === 'image' && e.source.kind === 'photo' && !e.hidden,
  )
}
