import type { Translation } from '../en'

export const postTo: Translation['postTo'] = {
  label: 'Publicar en',
  trigger: {
    label: 'Cambiar dónde se publica',
    pick: 'Elige dónde se publica',
    pickHint: 'Elige una red y una cuenta en la que publicar.',
    pickAccount: 'Elige una cuenta de {{platform}}',
    noAccount: '{{platform}} · ninguna cuenta conectada',
    goneHint:
      'La cuenta con la que se iba a publicar ya no está conectada. Elige otra.',
    withBoard: '{{account}} · {{board}}',
    network: '{{platform}} · @{{handle}}',
  },
  menu: {
    label: 'Redes y cuentas',
    search: 'Buscar una cuenta o un tablero',
    notConnected: 'Sin conectar',
    connect: 'Conectar',
    connectLabel: 'Conectar {{platform}}',
    noMatch: 'No hay coincidencias.',
    withBoard: '{{handle}} · {{board}}',
    reconnect: '{{handle}} · hay que volver a conectarla',
    off: '{{platform}} está desactivado',
    boardsOf: 'Tableros de {{account}}',
  },
}
