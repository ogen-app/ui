import type { Template, TextItem } from './model'

/**
 * The layouts, authored in code (CON-132 Tier 1). Each is a layer stack whose
 * frames are rules, so one template covers every format; a shape-specific
 * frame appears only where the arrangement itself changes — the split puts its
 * photo beside the copy on a landscape canvas and above it everywhere else.
 *
 * A layout authored here cannot drift, which is the consistency promise; the
 * cost is that a fifth layout is a change to this file, not a user action.
 */

const headline = (over: Partial<TextItem> = {}): TextItem => ({
  slot: 'headline',
  face: 'display',
  weight: 700,
  size: 9,
  minSize: 4.6,
  maxLines: 4,
  lineHeight: 1.08,
  color: 'light',
  ...over,
})

const subline = (over: Partial<TextItem> = {}): TextItem => ({
  slot: 'subline',
  face: 'body',
  weight: 400,
  size: 3.8,
  minSize: 2.8,
  maxLines: 3,
  lineHeight: 1.35,
  color: 'light',
  ...over,
})

const cta = (over: Partial<TextItem> = {}): TextItem => ({
  slot: 'cta',
  face: 'body',
  weight: 600,
  size: 3.2,
  minSize: 2.6,
  maxLines: 1,
  lineHeight: 1.2,
  color: 'dark',
  pill: 'accent',
  ...over,
})

export const TEMPLATES: readonly Template[] = [
  {
    // The photo is the picture; the copy sits on a scrim at its foot.
    id: 'overlay',
    layers: [
      { id: 'background', kind: 'fill', color: 'dark' },
      { id: 'photo', kind: 'photo', frame: { default: {} } },
      {
        id: 'scrim',
        kind: 'scrim',
        color: 'dark',
        from: 'bottom',
        opacity: 0.88,
        frame: {
          default: { bottom: 0, height: '68%' },
          tall: { bottom: 0, height: '60%' },
          wide: { bottom: 0, height: '85%' },
        },
      },
      {
        id: 'logo',
        kind: 'logo',
        color: 'light',
        frame: {
          default: { ref: 'safe', left: 6, top: 6, width: 26, height: 8 },
        },
      },
      {
        id: 'copy',
        kind: 'text',
        gap: 3,
        align: 'left',
        justify: 'end',
        items: [headline(), subline(), cta()],
        frame: {
          default: { ref: 'safe', left: 6, right: 6, bottom: 7, height: '52%' },
          wide: { ref: 'safe', left: 6, width: '52%', bottom: 7, top: 18 },
        },
      },
    ],
  },
  {
    // Photo and a brand-colour panel, stacked or side by side by shape.
    id: 'split',
    layers: [
      { id: 'background', kind: 'fill', color: 'primary' },
      {
        id: 'photo',
        kind: 'photo',
        frame: {
          default: { top: 0, left: 0, right: 0, height: '52%' },
          tall: { top: 0, left: 0, right: 0, height: '50%' },
          wide: { top: 0, bottom: 0, left: 0, width: '48%' },
        },
      },
      {
        id: 'accent',
        kind: 'block',
        color: 'accent',
        frame: {
          default: { left: 6, top: '52%', width: 14, height: 1.4 },
          tall: { left: 6, top: '50%', width: 14, height: 1.4 },
          wide: { left: '48%', top: 0, bottom: 0, width: 1.4 },
        },
      },
      {
        id: 'copy',
        kind: 'text',
        gap: 2.6,
        align: 'left',
        justify: 'center',
        items: [headline({ size: 7.4, minSize: 4 }), subline(), cta()],
        frame: {
          default: { ref: 'safe', left: 6, right: 6, top: '55%', bottom: 15 },
          // The safe area starts 13% down, so 58% of it clears the photo's
          // 50% with a margin.
          tall: { ref: 'safe', left: 6, right: 6, top: '58%', bottom: 14 },
          wide: { ref: 'safe', left: '53%', right: 5, top: 7, bottom: 16 },
        },
      },
      {
        id: 'logo',
        kind: 'logo',
        color: 'light',
        frame: {
          default: { ref: 'safe', right: 6, bottom: 5, width: 22, height: 7 },
        },
      },
    ],
  },
  {
    // A matted photo on the paper colour, the copy beneath or beside it.
    id: 'framed',
    layers: [
      { id: 'background', kind: 'fill', color: 'light' },
      {
        id: 'stripe',
        kind: 'block',
        color: 'primary',
        frame: {
          default: { left: 0, top: 0, bottom: 0, width: 2.4 },
        },
      },
      {
        id: 'photo',
        kind: 'photo',
        radius: 1.6,
        frame: {
          default: { ref: 'safe', left: 7, right: 7, top: 7, height: '48%' },
          tall: { ref: 'safe', left: 7, right: 7, top: 6, height: '50%' },
          wide: { left: 6, top: 6, bottom: 6, width: '50%' },
        },
      },
      {
        id: 'copy',
        kind: 'text',
        gap: 2.4,
        align: 'left',
        justify: 'start',
        items: [
          headline({ size: 7, minSize: 4, color: 'dark', maxLines: 3 }),
          subline({ color: 'dark' }),
          cta({ color: 'light', pill: 'primary' }),
        ],
        frame: {
          default: { ref: 'safe', left: 7, right: 7, top: '60%', bottom: 14 },
          tall: { ref: 'safe', left: 7, right: 7, top: '58%', bottom: 14 },
          wide: { ref: 'safe', left: '58%', right: 6, top: 8, bottom: 16 },
        },
      },
      {
        id: 'logo',
        kind: 'logo',
        color: 'dark',
        frame: {
          default: { ref: 'safe', left: 7, bottom: 5, width: 22, height: 7 },
          wide: { ref: 'safe', right: 6, bottom: 6, width: 20, height: 7 },
        },
      },
    ],
  },
  {
    // No photo: the copy is the picture.
    id: 'statement',
    layers: [
      { id: 'background', kind: 'fill', color: 'primary' },
      {
        id: 'accent',
        kind: 'block',
        color: 'accent',
        frame: {
          default: { ref: 'safe', left: 8, top: 9, width: 12, height: 1.6 },
        },
      },
      {
        id: 'copy',
        kind: 'text',
        gap: 3.4,
        align: 'left',
        justify: 'center',
        items: [
          headline({ size: 11, minSize: 5, maxLines: 6, lineHeight: 1.04 }),
          subline({ size: 4.2 }),
          cta(),
        ],
        frame: {
          default: { ref: 'safe', left: 8, right: 8, top: 14, bottom: 18 },
          wide: { ref: 'safe', left: 8, right: '30%', top: 14, bottom: 16 },
        },
      },
      {
        id: 'logo',
        kind: 'logo',
        color: 'light',
        frame: {
          default: { ref: 'safe', left: 8, bottom: 7, width: 24, height: 8 },
        },
      },
    ],
  },
]

export function templateById(id: string): Template {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0]!
}

export function hasPhoto(template: Template): boolean {
  return template.layers.some((l) => l.kind === 'photo')
}
