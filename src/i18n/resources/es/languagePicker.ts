import type { Translation } from '../en'

export const languagePicker: Translation['languagePicker'] = {
  label: 'Idioma',
  placeholder: 'Elige un idioma',
  unsupported: 'No es un idioma admitido',
  search_one: 'Buscar entre {{formatted}} idioma',
  search_other: 'Buscar entre {{formatted}} idiomas',
  loading: 'Cargando idiomas…',
  loadFailed: 'No se pudieron cargar los idiomas.',
  retry: 'Reintentar',
  usedInWorkspace: 'Usados en este espacio de trabajo',
  all: 'Todos los idiomas',
  matches_one: '{{formatted}} coincidencia',
  matches_other: '{{formatted}} coincidencias',
  noMatch: 'Ningún idioma coincide con «{{query}}».',
  footer_one:
    '¿No encuentras el tuyo? Por ahora Ogen escribe en este {{formatted}} idioma europeo.',
  footer_other:
    '¿No encuentras el tuyo? Por ahora Ogen escribe en estos {{formatted}} idiomas europeos.',
}
