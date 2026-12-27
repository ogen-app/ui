import type { Translation } from '../en'

export const connectLink: Translation['connectLink'] = {
  eyebrow: 'Solicitud de conexión',
  loading: 'Abriendo el enlace…',
  someone: 'Alguien',
  closePage: 'Ya puedes cerrar esta página.',
  landing: {
    title: 'Conecta {{platform}} a {{workspace}}',
    reconnectTitle: 'Vuelve a conectar {{account}}',
    subtitle:
      '{{sender}} te pide que conectes una cuenta de {{platform}} que gestionas, para que {{workspace}} pueda publicar en ella desde Ogen.',
    reconnectSubtitle:
      '{{sender}} te pide que renueves la conexión de {{workspace}} con esta página de {{platform}}. {{platform}} lo pide de vez en cuando.',
    waitingPosts_one: '{{formatted}} publicación programada está esperando',
    waitingPosts_other:
      '{{formatted}} publicaciones programadas están esperando',
    sameAccount:
      'Inicia sesión con la cuenta de {{platform}} que gestiona {{account}}. Tus publicaciones y ajustes en {{workspace}} siguen como están.',
    ableTo: '{{workspace}} podrá',
    canPublish: 'Publicar en la página o el perfil que elijas',
    canMeasure: 'Ver qué resultados tienen esas publicaciones',
    noPassword: 'Nunca ver tu contraseña ni leer tus mensajes',
    noteBy: '{{sender}} · {{workspace}}',
    continue: 'Continuar con {{platform}}',
    footnote:
      'No necesitas una cuenta de Ogen. Este enlace sirve una vez, hasta el {{date}}.',
    notExpecting: '¿No lo esperabas? Cierra la página y no pasará nada.',
    previewNote: 'Así ven tu enlace. Abrirlo aquí no cuenta como su visita.',
  },
  choose: {
    title: 'Elige qué conectar',
    subtitle:
      'Tu cuenta de {{platform}} gestiona más de un perfil. Elige en cuál debe publicar {{workspace}}.',
    subtitleNoWorkspace:
      'Tu cuenta de {{platform}} gestiona más de un perfil. Elige el que quieres conectar.',
    legend: 'Tus páginas de {{platform}}',
    alreadyIn: 'Ya está conectada a {{workspace}}',
    already: 'Ya está conectada',
    submit: 'Conectar {{name}}',
    submitNone: 'Conectar',
    signedInAs:
      'Has iniciado sesión en {{platform}} como {{name}}. Esta elección sigue abierta 15 minutos.',
    staysOpen: 'Esta elección sigue abierta 15 minutos.',
    wrongAccount:
      '¿No es tu cuenta de {{platform}}? <start>Empieza de nuevo</start>',
    expiredTitle: 'Esta elección ha caducado',
    expiredSubtitle:
      'La lista de páginas sigue abierta 15 minutos. Empieza de nuevo desde el enlace para volver a iniciar sesión.',
    startAgainButton: 'Empezar de nuevo',
    alreadyError: 'Esa página ya está conectada a {{workspace}}. Elige otra.',
    alreadyErrorNoWorkspace: 'Esa página ya está conectada. Elige otra.',
    limitError:
      'El espacio no puede añadir otra cuenta ahora mismo. Avisa a quien te envió el enlace.',
    invalidTarget:
      'Esa página ya no está disponible. Empieza de nuevo desde el enlace.',
  },
  done: {
    title: '{{account}} está conectada',
    subtitle:
      '{{workspace}} ya puede publicar en esta página de {{platform}}. Ya puedes cerrar esta pestaña.',
    alreadyTitle: '{{account}} ya estaba conectada',
    alreadySubtitle: '{{account}} ya estaba conectada a {{workspace}}.',
    nothingMore: 'No hay nada más que hacer. Ya puedes cerrar esta pestaña.',
    yourAccount: 'Tu cuenta de {{platform}}',
    takeAway:
      'Para retirar el acceso de Ogen más adelante, quítalo en los ajustes de {{platform}} o pide a {{workspace}} que lo desconecte.',
  },
  failure: {
    noPageTitle: '{{platform}} no ha compartido ninguna página',
    noPageSubtitle:
      'Has iniciado sesión, pero {{platform}} no ha dado a Ogen acceso a ninguna página que gestiones. Vuelve a intentarlo y, en la pantalla de {{platform}}, da acceso a la página.',
    upstreamTitle: 'No hemos podido conectar con {{platform}}',
    upstreamSubtitle:
      'El inicio de sesión no ha terminado. Vuelve a intentarlo en un momento.',
    cancelledSubtitle:
      'El inicio de sesión se canceló antes de terminar. Vuelve a intentarlo cuando quieras.',
    wrongAccountTitle: 'Esa es otra cuenta de {{platform}}',
    wrongAccountSubtitle:
      'Has iniciado sesión con una cuenta que no gestiona {{account}}. Cierra sesión en {{platform}} y vuelve a intentarlo con la cuenta que gestiona la página.',
    limitTitle: 'Ahora mismo no se puede conectar',
    stillWorksTold:
      'El enlace sigue funcionando hasta el {{date}}. Ya hemos avisado a {{sender}}.',
    stillWorks: 'El enlace sigue funcionando hasta el {{date}}.',
    unchanged: '{{account}} no ha cambiado.',
  },
  errors: {
    limitReached:
      '{{workspace}} no puede añadir otra cuenta ahora mismo. Avisa a {{sender}}.',
    busy: 'Alguien está iniciando sesión con este enlace ahora mismo. Vuelve a intentarlo en un momento.',
    rateLimited: 'Demasiados intentos. Espera un minuto y vuelve a intentarlo.',
    upstream:
      'No hemos podido conectar con {{platform}}. Vuelve a intentarlo en un momento.',
  },
  dead: {
    title: 'Este enlace ya no funciona',
    subtitle:
      'Los enlaces de conexión sirven una vez y solo durante un tiempo. Pide uno nuevo a quien te lo envió.',
    footnote: 'Si ya conectaste la cuenta, no hay nada más que hacer.',
  },
  loadFailed: {
    title: 'No hemos podido abrir este enlace',
    subtitle: 'Comprueba tu conexión y vuelve a intentarlo.',
  },
}
