import type { Translation } from '../en'

export const postLanguage: Translation['postLanguage'] = {
  tag: 'Escrito en {{language}}; la campaña escribe en {{campaign}}',
  mismatch: {
    title:
      'Esta publicación está en {{post}}; la campaña escribe en {{campaign}}',
    body: 'Si es a propósito, mantenlo. Si no, Ogen puede traducirla como una versión nueva.',
    translate: 'Traducir al {{campaign}}',
    keep: 'Mantener el {{post}}',
  },
  translated:
    'Traducida al {{language}}. El texto anterior está en el Historial.',
  errors: {
    translate: 'No se pudo traducir la publicación',
    keep: 'No se pudo mantener el idioma',
    unsupported: 'Ogen no escribe en ese idioma.',
    limit:
      'Tu espacio de trabajo ha llegado a su límite de gasto en IA, así que Ogen no puede traducir ahora.',
  },
}
