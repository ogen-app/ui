import type { Translation } from '../en'

export const errors: Translation['errors'] = {
  notFound: {
    code: '404',
    title: 'Página no encontrada',
    message: 'La página que buscas no existe o se ha movido.',
    type: 'NO ENCONTRADA',
    home: 'Ir al inicio',
  },
  serverUnavailable: {
    code: '503',
    title: 'No se puede contactar con el servidor',
    message: 'La aplicación no puede conectarse al servidor ahora mismo.',
    messageSecondLine:
      'Puede que se esté reiniciando o que esté temporalmente sin servicio.',
    type: 'SIN CONEXIÓN',
  },
  crash: {
    code: '500',
    title: 'Algo salió mal',
    message:
      'La aplicación tuvo un error inesperado. Recargar suele solucionarlo.',
    type: 'ERROR',
    reload: 'Recargar',
  },
  generic: {
    title: 'Algo ha salido mal',
    message: 'Se ha producido un error. Inténtalo una vez más.',
    type: 'ERROR',
  },
  accounts: {
    disconnected: {
      title: 'Se ha desconectado una cuenta social',
      body: 'Las publicaciones programadas en ella no saldrán hasta que la vuelvas a conectar en los ajustes del espacio.',
    },
    attachFailed: {
      title: 'No se ha podido conectar esa cuenta social',
      body: 'Intenta conectarla de nuevo desde los ajustes del espacio.',
    },
  },
}
