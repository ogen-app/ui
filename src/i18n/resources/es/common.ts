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
  /** A toast after something was put on the clipboard. */
  copied: 'Copiado',
  /** The clipboard refused, or the browser has none here. */
  copyFailed: 'No se ha podido copiar. Selecciona el texto y cópialo tú.',
  /** Leaving a settings page with edits its Save has not sent. */
  unsaved: {
    title: '¿Salir sin guardar?',
    body: 'Los cambios de esta página no se han guardado. Si sales ahora, se pierden.',
    stay: 'Seguir editando',
    discard: 'Descartar',
  },
  dismiss: 'Cerrar aviso',
  saving: 'Guardando…',
  loadingPage: 'CARGANDO',
  hideExplanation: 'Ocultar esta explicación',
  panel: 'Panel',
  tags: {
    add: 'Añadir una etiqueta…',
    remove: 'Quitar {{name}}',
    create: 'Crear «{{name}}»',
  },
  pickDate: 'Elige una fecha',
}
