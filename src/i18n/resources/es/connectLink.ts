import type { Translation } from '../en'

export const connectLink: Translation['connectLink'] = {
  eyebrow: 'Solicitud de conexión',
  loading: 'Abriendo el enlace…',
  someone: 'Alguien',
  closePage: 'Ya puedes cerrar esta página.',
  landing: {
    title: 'Conecta {{platform}} a {{workspace}}',
    reconnectTitle: 'Vuelve a conectar {{platform}} a {{workspace}}',
    subtitle:
      '{{sender}} te pide que conectes una cuenta de {{platform}} para que su equipo pueda publicar en ella desde Ogen.',
    reconnectSubtitle:
      '{{sender}} te pide que vuelvas a iniciar sesión en {{platform}} para que las publicaciones de su equipo sigan saliendo.',
    waitingPosts_one: '{{formatted}} publicación pendiente de salir',
    waitingPosts_other: '{{formatted}} publicaciones pendientes de salir',
    sameAccount:
      'Inicia sesión en {{platform}} con la cuenta que gestiona {{account}}.',
    ableTo: 'Cuando esté conectada, {{workspace}} podrá:',
    canPublish: 'Programar y publicar en ella',
    canMeasure: 'Ver qué resultados tienen esas publicaciones',
    noPassword:
      'Inicias sesión en el propio {{platform}}. Ogen nunca ve tu contraseña.',
    continue: 'Continuar con {{platform}}',
    footnote:
      'No necesitas una cuenta de Ogen. Este enlace sirve una vez, hasta el {{date}}.',
    notExpecting: '¿No lo esperabas? Cierra la página y no pasará nada.',
    previewNote: 'Así ven tu enlace. Abrirlo aquí no cuenta como su visita.',
  },
  choose: {
    title: 'Elige la página que quieres conectar',
    subtitle:
      'Tu cuenta de {{platform}} gestiona más de una página. Elige en cuál debe publicar {{workspace}}.',
    subtitleNoWorkspace:
      'Tu cuenta de {{platform}} gestiona más de una página. Elige la que quieres conectar.',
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
    subtitle: 'Ya forma parte de {{workspace}} en Ogen.',
    alreadyTitle: '{{account}} ya estaba conectada',
    alreadySubtitle: '{{account}} ya estaba conectada a {{workspace}}.',
    yourAccount: 'Tu cuenta de {{platform}}',
    connected: '{{workspace}} ya puede publicar en ella.',
    nothingChanged: 'No ha cambiado nada, así que no hay nada más que hacer.',
    takeAway:
      'Puedes retirar el acceso de {{workspace}} cuando quieras desde los ajustes de {{platform}}.',
  },
  failure: {
    noPageTitle: '{{platform}} no ha compartido ninguna página',
    noPageSubtitle:
      'Cuando {{platform}} te lo pida, da acceso a una página o perfil que gestiones y vuelve a intentarlo.',
    upstreamTitle: 'No hemos podido conectar con {{platform}}',
    upstreamSubtitle:
      'El inicio de sesión no ha terminado. Vuelve a intentarlo en un momento.',
    cancelledSubtitle:
      'El inicio de sesión se canceló antes de terminar. Vuelve a intentarlo cuando quieras.',
    wrongAccountTitle: 'Esa es otra cuenta de {{platform}}',
    wrongAccountSubtitle:
      'Inicia sesión en {{platform}} con la cuenta que gestiona {{account}} y vuelve a intentarlo.',
    limitTitle: 'Ahora mismo no se puede conectar',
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
      'Puede que haya caducado, que ya se haya usado o que se haya desactivado. Pide uno nuevo a quien te lo envió.',
  },
  loadFailed: {
    title: 'No hemos podido abrir este enlace',
    subtitle: 'Comprueba tu conexión y vuelve a intentarlo.',
  },
}
