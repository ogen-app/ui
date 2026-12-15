import type { Translation } from '../en'

export const languagePicker: Translation['languagePicker'] = {
  label: 'Idioma',
  placeholder: 'Elige un idioma',
  unsupported: 'No es un idioma admitido',
  search_one: 'Buscar entre {{count}} idioma',
  search_other: 'Buscar entre {{count}} idiomas',
  loading: 'Cargando idiomas…',
  usedInWorkspace: 'Usados en este espacio de trabajo',
  all: 'Todos los idiomas',
  matches_one: '{{count}} coincidencia',
  matches_other: '{{count}} coincidencias',
  noMatch: 'Ningún idioma coincide con «{{query}}».',
  footer_one:
    '¿No encuentras el tuyo? Por ahora Ogen escribe en este {{count}} idioma europeo.',
  footer_other:
    '¿No encuentras el tuyo? Por ahora Ogen escribe en estos {{count}} idiomas europeos.',
}
