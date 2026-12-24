import type { Translation } from '../en'

export const common: Translation['common'] = {
  clear: 'Borrar',
  today: 'Hoy',
  cancel: 'Cancelar',
  close: 'Cerrar',
  done: 'Listo',
  save: 'Guardar',
  tryAgain: 'Reintentar',
  trying: 'Intentando…',
  loading: 'Cargando…',
  somethingWentWrong: 'Algo ha salido mal.',
  opensInNewTab: 'Se abre en una pestaña nueva',
  /** Leaving a settings page with edits its Save has not sent. */
  unsaved: {
    title: '¿Salir sin guardar?',
    body: 'Los cambios de esta página no se han guardado. Si sales ahora, se pierden.',
    stay: 'Seguir editando',
    discard: 'Descartar',
  },
}
