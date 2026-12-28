import type { Translation } from '../en'

export const help: Translation['help'] = {
  title: 'Ayuda',
  back: 'Atrás',
  related: 'Relacionado',
  trigger: {
    label: '¿Qué es esto?',
  },
  empty: {
    failed: {
      title: 'No se pudo cargar la ayuda',
      body: 'Comprueba tu conexión e inténtalo de nuevo.',
      retry: 'Reintentar',
    },
    none: {
      title: 'Todavía no hay ayuda para esta página',
      body: 'Aún la estamos escribiendo. Mientras tanto, Ogen puede explicarte cualquier cosa de esta pantalla.',
    },
    notFound: {
      title: 'Este artículo no está aquí',
      body: 'Puede que se haya renombrado o retirado. Ogen puede responder a tu pregunta.',
    },
    askOgen: 'Preguntar a Ogen',
  },
  embed: {
    open: 'Abrir',
    openLabel: 'Abrir «{{title}}» por separado',
  },
  untranslated: 'Este artículo todavía no está disponible en tu idioma.',
  menu: {
    page: 'Ayuda para esta página',
    whatsNew: 'Novedades',
    unread: 'Una nueva versión',
  },
  release: {
    name: 'Ogen {{number}}',
    menuLine: 'Ogen {{number}} · {{title}}',
    availability: {
      rollingOut: 'En despliegue',
      beta: 'Beta',
    },
    openHelp: 'Abrir la ayuda',
    openHelpOn: 'Abrir la ayuda: {{title}}',
    readOnSite: 'Leer en getogen.com',
    untranslated: 'Esta versión todavía no está disponible en tu idioma.',
    notFound: {
      title: 'Esta versión no está aquí',
      body: 'Puede que aún no se haya publicado. Ogen puede contarte qué ha cambiado.',
    },
  },
}
