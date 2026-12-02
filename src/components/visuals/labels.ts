import type { TFunction } from 'i18next'
import type { Element, Template } from './model'

/**
 * What the builder calls an element: the name someone gave it, else what
 * fills it — the post's headline, the logo, the first words of fixed text, a
 * box for a fill with no words.
 */
export function elementLabel(element: Element, t: TFunction): string {
  if (element.name?.trim()) return element.name.trim()
  if (element.kind === 'image')
    return t(`visuals.source.${element.source.kind}`)
  if (element.slot) return t(`visuals.slot.${element.slot}`)
  const words = element.content.trim()
  if (!words) return t('visuals.element.box')
  return words.length > 28 ? `${words.slice(0, 27).trimEnd()}…` : words
}

export function templateLabel(template: Template, t: TFunction): string {
  if (template.name?.trim()) return template.name.trim()
  if (template.starter) return t(`visuals.template.${template.starter}`)
  return t('visuals.template.untitled')
}
