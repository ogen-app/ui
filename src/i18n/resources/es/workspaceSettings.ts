import type { Translation } from '../en'

export const workspaceSettings: Translation['workspaceSettings'] = {
  title: 'Ajustes del espacio',
  loadFailed: 'No se han podido cargar los ajustes',
  workspace: {
    rowTitle: 'Espacio de {{name}}',
    loadFailed: 'No se ha podido cargar el espacio de trabajo.',
    nameLabel: 'Nombre del espacio',
    nameEmpty: 'El nombre no puede estar vacío',
    slugLabel: 'Identificador',
    slugNote:
      'Se genera a partir del nombre al crearlo; cambiar el nombre del espacio no lo modifica.',
    switch: 'Cambiar',
  },
  people: {
    title: 'Personas',
    membersHeading: 'Miembros del espacio',
    pendingHeading: 'Invitaciones pendientes',
    inviteHeading: 'Invitar a alguien',
    you: '(eres tú)',
    memberNote:
      'Solo el propietario del espacio puede invitar personas o cambiar roles.',
    emailLabel: 'Correo electrónico',
    emailPlaceholder: 'nombre@empresa.com',
    roleLabel: 'Rol',
    invite: 'Invitar',
    remove: 'Eliminar',
    resend: 'Reenviar',
    cancel: 'Cancelar',
    cancelInvitation: 'Cancelar la invitación a {{email}}',
    // Agrees with the (elided) "invitación", never with the person — the
    // invitee's gender is unknown.
    invitedBy: 'invitación de {{name}}',
    expiresToday: 'caduca hoy',
    expiresIn_one: 'caduca mañana',
    expiresIn_other: 'caduca en {{count}} días',
    expiredToday: 'caducó hoy',
    expiredAgo_one: 'caducó ayer',
    expiredAgo_other: 'caducó hace {{count}} días',
    roleChanged: 'Rol actualizado para {{name}}',
    roleChangeFailed: 'No se ha podido cambiar el rol',
    // Impersonal construction on purpose: no participle agreeing with a
    // person whose gender we don't know.
    removed: 'Se ha eliminado a {{name}}',
    removeFailed: 'No se ha podido eliminar',
    invitationSent: 'Invitación enviada a {{email}}',
    inviteFailed: 'No se ha podido enviar la invitación',
    resendFailed: 'No se ha podido volver a enviar',
    invitationRevoked: 'Invitación revocada',
    revokeFailed: 'No se ha podido revocar',
    removeTitle: '¿Eliminar a {{name}}?',
    removeBody:
      'Esto elimina a {{name}} del espacio y borra todo lo que creó en él — sus campañas, las publicaciones de esas campañas y los archivos que subió — para todo el mundo. Su cuenta de acceso y sus otros espacios no se tocan. Las publicaciones ya enviadas siguen activas en las redes sociales. No se puede deshacer.',
    removeConfirmLabel: 'Escribe su correo electrónico para confirmar',
    // No clitic pronoun: "MANTENERLA/LO" would gender the member being kept.
    removeDismiss: 'No eliminar',
    removeConfirm: 'Eliminar de este espacio',
  },
  dangerZone: {
    title: 'Zona de peligro',
    body: 'Eliminar este espacio elimina sus campañas, publicaciones, recursos y cuentas sociales conectadas, y todos los miembros pierden el acceso. Las publicaciones ya enviadas siguen activas en las redes sociales. No puedes deshacerlo tú mismo — recuperar un espacio eliminado es una solicitud manual a soporte.',
    lastWorkspace:
      'Este es tu único espacio. Eliminarlo te deja sin ningún sitio donde trabajar — crea otro primero.',
    action: 'Eliminar espacio',
    confirmTitle: '¿Eliminar {{name}}?',
    confirmBody:
      'Todo lo que hay en este espacio se elimina, para todos los miembros, y no puedes restaurarlo tú mismo. Escribe <strong>{{name}}</strong> para confirmar.',
    confirmLabel: 'Nombre del espacio',
    keep: 'Mantener espacio',
    confirm: 'Eliminar espacio',
    onlyWorkspace: 'Este es tu único espacio',
    onlyWorkspaceNote: 'Crea otro espacio antes de eliminar este.',
    deleteFailed: 'No se ha podido eliminar el espacio',
  },
  platforms: {
    title: 'Ajustes de plataformas',
    empty:
      'Aún no hay plataformas conectadas — elige una en «Conectar plataformas», más abajo.',
    contentTypes: 'Tipos de contenido disponibles',
    contentTypesEmpty: 'Ninguno',
    needsReconnect: 'Hay que reconectarla',
    /** An account the expiry sweep flags as running out (CON-628). */
    expiresSoon: 'Caduca pronto',
    reconnectDialog: {
      title: 'Reconectar {{platform}}',
      body: 'Iniciarás sesión en {{platform}} y volverás aquí. Tus publicaciones y ajustes no cambian, y las publicaciones programadas en esta cuenta saldrán en cuanto vuelva.',
      continue: 'Continuar en {{platform}}',
      cancel: 'Cancelar',
    },
    reconnect: 'Reconectar',
    disconnectAccount: 'Desconectar {{name}}',
    disconnectTooltip: 'Desconectar esta cuenta',
    status: {
      connected: 'Conectada',
      degradedMessage:
        'Conectada, pero la sincronización con {{publisher}} está degradada — lo reintentamos automáticamente.',
      disabledMessage:
        'Conectada, pero la integración de publicación está desactivada en el servidor.',
    },
  },
  autoPublish: {
    allowedTitle: 'Publicación automática permitida',
    allowedBody:
      'Las publicaciones programadas salen solas, en todas las campañas.',
    blockedTitle: 'Publicación automática no permitida',
    blockedBody:
      'Las publicaciones programadas esperan a que las publiques a mano.',
    allow: 'Permitir',
    disallow: 'No permitir',
    checkFailed:
      'No se han podido consultar las publicaciones programadas de {{platform}}',
    pending: {
      title_one: '{{platform}} tiene {{count}} publicación en cola',
      title_other: '{{platform}} tiene {{count}} publicaciones en cola',
      body_one:
        'Desactivar la publicación automática solo cambia cómo se programan las publicaciones a partir de ahora. Esta publicación ya está en cola con el proveedor y saldrá igualmente si no se convierte.',
      body_other:
        'Desactivar la publicación automática solo cambia cómo se programan las publicaciones a partir de ahora. Estas publicaciones ya están en cola con el proveedor y saldrán igualmente si no se convierten.',
      untitledPost: 'Publicación sin título',
      noDate: 'sin fecha',
      progress:
        'Convirtiendo {{done}} de {{total}} — cada publicación hay que sacarla antes de la cola del proveedor. Deja esto abierto hasta que termine.',
      keep: 'Mantener la publicación automática',
      convert_one: 'Pasarla a manual',
      convert_other: 'Pasar las {{count}} a manual',
      converted_one: '{{count}} publicación pasada a publicación manual',
      converted_other: '{{count}} publicaciones pasadas a publicación manual',
      convertFailed_one:
        'No se ha podido convertir {{failed}} de {{count}} publicación',
      convertFailed_other:
        'No se han podido convertir {{failed}} de {{count}} publicaciones',
      convertFailedDetail:
        'Siguen programadas para publicarse solas. La publicación automática se ha dejado activada.',
      switchedAway:
        'Cambiaste de espacio de trabajo antes de que se pudiera desactivar la publicación automática, así que sigue activa para {{platform}} en el espacio que dejaste.',
    },
  },
  connect: {
    title: 'Conectar plataformas',
    integrationOff:
      'La integración de publicación no está configurada en este servidor, así que por ahora no se puede conectar.',
    noPlatforms: 'No hay plataformas disponibles para conectar.',
    connect: 'Conectar',
    connectedCount_one: '{{count}} conectada',
    connectedCount_other: '{{count}} conectadas',
    onePerPlatform: 'Mejora el plan para añadir otra',
    modalTitle: 'Conectar {{platform}}',
    preparing: 'Preparando tu enlace de conexión…',
    redirecting: 'Te llevamos a {{platform}}…',
    success:
      '{{platform}} está conectada. La encontrarás en Ajustes de plataformas.',
    settling:
      'Terminando la configuración — la cuenta aparecerá aquí en un momento.',
    errors: {
      expired:
        'Ese enlace de conexión ha caducado. Vuelve a empezar la conexión.',
      mismatch: 'Algo ha fallado al conectar tu cuenta. Inténtalo de nuevo.',
      upstream:
        'No hemos podido contactar con la plataforma. Inténtalo dentro de un momento.',
      permission:
        'No hemos podido conectar una página o perfil. Vuelve a conectar y asegúrate de permitir el acceso a una página o perfil que gestiones.',
      noTargets:
        'Esta cuenta no tiene páginas ni perfiles en los que podamos publicar.',
      generic: 'No hemos podido conectar tu cuenta. Inténtalo de nuevo.',
    },
    picker: {
      title: 'Elige qué conectar',
      body: 'Tu cuenta de {{platform}} gestiona más de un perfil. Elige en cuál debe publicar Ogen.',
      legend: 'Perfiles de {{platform}} disponibles',
      submit: 'Conectar {{platform}}',
      cancel: 'Cancelar',
      nothingTitle: 'Nada que conectar',
      back: 'Volver a Ajustes del espacio',
      backToAccounts: 'Volver a Ajustes del espacio',
      expired:
        'Esta conexión ha caducado o ya se ha usado. Vuelve a empezar desde Ajustes del espacio.',
      empty: 'No hay nada en esta cuenta en lo que podamos publicar.',
      invalidTarget:
        'Esa opción ya no está disponible. Recarga la página y vuelve a elegir.',
      kind: {
        organization: 'Página de empresa',
        page: 'Página',
        personal: 'Perfil personal',
      },
    },
  },
  connectLinks: {
    title: 'Enlaces enviados',
    sendLink: 'Enviar un enlace',
    empty:
      'Aquí aparecen los enlaces que envías a los propietarios de las cuentas.',
    explainer:
      'Los enlaces permiten que alguien de fuera del espacio conecte o vuelva a conectar una cuenta suya sin iniciar sesión en Ogen.',
    loadFailed:
      'No hemos podido cargar los enlaces. Recarga la página para volver a intentarlo.',
    showOlder_one: 'Mostrar {{formatted}} enlace anterior',
    showOlder_other: 'Mostrar {{formatted}} enlaces anteriores',
    showRecent: 'Mostrar solo los recientes',
    noRecipient: 'El propietario de la cuenta',
    someone: 'Alguien',
    thePlatform: 'la plataforma',
    askOwner: 'Pedir al propietario',
    status: {
      pending: 'Pendiente',
      opened: 'Abierto',
      connected: 'Conectado',
      failed: 'Fallido',
      expired: 'Caducado',
      revoked: 'Revocado',
    },
    chooser: {
      platformLabel: 'Plataforma',
      platformPlaceholder: 'Elige una plataforma',
      titleAny: 'Conectar una cuenta',
      questionAny: 'Elige la plataforma y luego quién inicia sesión.',
      question: '¿Quién inicia sesión en esta cuenta de {{platform}}?',
      selfTitle: 'Inicio sesión yo',
      selfBody:
        'Gestionas esta cuenta. Inicias sesión en {{platform}} ahora y vuelves aquí.',
      linkTitle: 'Enviar un enlace al propietario de la cuenta',
      linkBody:
        'Otra persona es su propietaria. Abre un enlace de Ogen, sin cuenta de Ogen, y la conecta a {{workspace}}.',
      continue: 'Continuar',
    },
    form: {
      title: 'Enviar un enlace de {{platform}}',
      reconnectTitle: 'Pedir al propietario que vuelva a conectar',
      reconnectNote:
        '{{platform}} · inicia sesión y esta cuenta se renueva, no se añade otra',
      nameLabel: 'Su nombre',
      namePlaceholder: 'Ana Gómez',
      emailLabel: 'Su correo',
      emailPlaceholder: 'ana@ejemplo.com',
      emailInvalid: 'Escribe un correo válido o déjalo vacío.',
      emailHint:
        'Ambos opcionales. Con un correo, Ogen envía el enlace por ti. Sin él, lo copias tú.',
      prefilled:
        'Rellenado a partir del enlace que {{name}} usó para conectarla el {{date}}.',
      noteLabel: 'Nota para esa persona',
      notePlaceholder: 'Hola, Ana: ¿puedes conectar nuestra página? ¡Gracias!',
      noteLeft_one: 'Queda {{formatted}} carácter',
      noteLeft_other: 'Quedan {{formatted}} caracteres',
      lifetimeLabel: 'El enlace sirve durante',
      days_one: '{{formatted}} día',
      days_other: '{{formatted}} días',
      shield:
        'Quien abra este enlace puede conectar a {{workspace}} una cuenta de {{platform}} que gestione. Sirve una vez y puedes revocarlo cuando quieras desde Enlaces enviados.',
      conflict:
        '{{name}} ya tiene un enlace de {{platform}} que sigue funcionando.',
      conflictToday: '{{name}} ya tiene un enlace de {{platform}} de hoy.',
      /** The recipient's live link is another kind, or for another account. */
      conflictOther:
        '{{name}} ya tiene otro enlace de {{platform}} que sigue funcionando. Al crear este, aquel deja de funcionar.',
      conflictAgo_one:
        '{{name}} ya tiene un enlace de {{platform}} de hace {{formatted}} día.',
      conflictAgo_other:
        '{{name}} ya tiene un enlace de {{platform}} de hace {{formatted}} días.',
      sendThatAgain: 'Volver a enviar ese',
      createNew: 'Crear uno nuevo',
      back: 'Atrás',
      submit: 'Crear enlace',
      submitEmail: 'Crear y enviar enlace',
    },
    ready: {
      title: 'Enlace listo',
      emailed: 'Enviado a <b>{{email}}</b>. También puedes enviarlo tú:',
      copy: 'Copia el enlace y envíaselo tú.',
      worksOnce: 'Sirve una vez · hasta el {{date}}',
      copyButton: 'Copiar',
      copyAria: 'Copiar el enlace',
      tellYou:
        'Te avisaremos cuando {{name}} conecte la cuenta. El enlace aparece en Enlaces enviados, en los Ajustes del espacio.',
      tellYouNoName:
        'Te avisaremos cuando se conecte la cuenta de {{platform}}. El enlace aparece en Enlaces enviados, en los Ajustes del espacio.',
      preview: 'Ver su página',
    },
    row: {
      title: '{{name}} · {{platform}}',
      reconnectTitle: 'Reconectar {{account}} · {{platform}}',
      connectedTitle: '{{account}} · {{platform}}',
      reconnectTag: 'Reconectar',
      sentBy: 'enviado por {{name}}',
      daysLeft_one: 'caduca en {{formatted}} día',
      daysLeft_other: 'caduca en {{formatted}} días',
      expiresToday: 'caduca hoy',
      expiredToday: 'caducó hoy',
      expiredAgo_one: 'caducó hace {{formatted}} día',
      expiredAgo_other: 'caducó hace {{formatted}} días',
      connectedBy: 'Conectado por {{name}} · {{when}}',
      noEmail: 'sin correo, enlace copiado',
      neverOpened: 'Nunca se abrió',
      openedUnused: 'Se abrió, nunca se usó',
      revoked: 'revocado',
      bounced: 'el correo rebotó',
      copy: 'Copiar enlace',
      viewAccount: 'Ver cuenta',
      sendAgain: 'Volver a enviar',
      dismiss: 'Quitar el enlace de {{name}}',
      more: 'Más opciones del enlace de {{name}}',
    },
    menu: {
      resend: 'Reenviar el correo',
      extend: 'Ampliar 7 días',
      details: 'Detalles',
      revoke: 'Revocar enlace',
    },
    revoke: {
      title: '¿Revocar este enlace?',
      body: 'El enlace de {{platform}} para {{name}} deja de funcionar al instante. Quien lo abra verá que ya no funciona.',
      keep: 'Mantener enlace',
      confirm: 'Revocar enlace',
    },
    details: {
      title: 'Enlace de {{platform}} para {{name}}',
      notFound:
        'No hemos podido cargar este enlace. Puede que se haya quitado.',
      status: 'Estado',
      connected: 'Conectada',
      renews: 'Renueva',
      sentBy: 'Enviado por',
      sentTo: 'Enviado a',
      note: 'Nota',
      timeline: 'Qué ha pasado',
    },
    event: {
      created: 'Creado por {{name}}',
      createdEmailed: 'Creado y enviado por correo',
      emailed: 'Enviado por correo',
      emailedTo: 'Enviado a {{email}}',
      emailBounced: 'El correo rebotó',
      opened: 'Abierto',
      signInStarted: 'Empezó a iniciar sesión en {{platform}}',
      failed: 'El inicio de sesión falló: {{reason}}',
      connected: 'Conectado',
      connectedAccount: 'Conectó {{account}}',
      revoked: 'Revocado',
      extended: 'Ampliado',
      alreadyConnected: 'Todas las páginas que podía conectar ya estaban aquí',
    },
    failure: {
      permission: 'Inició sesión, pero no compartió ninguna página con Ogen',
      noTargets:
        'La cuenta no tiene ninguna página en la que Ogen pueda publicar',
      wrongAccount: 'Inició sesión con otra cuenta',
      upstream: 'No pudimos conectar con {{platform}}',
      cancelled: 'Canceló el inicio de sesión',
      limitReached: 'El espacio ha llegado a su límite de cuentas',
      generic: 'El inicio de sesión no terminó',
    },
    errors: {
      pendingExists:
        'Ya tiene un enlace de {{platform}} que sigue funcionando. Copia o reenvía ese.',
      limit: 'Tu plan no tiene espacio para otra cuenta.',
      noteTooLong: 'La nota es demasiado larga. Que no pase de 500 caracteres.',
      accountGone: 'Esa cuenta ya no está conectada aquí.',
      unsupported:
        '{{platform}} se conecta a través de su bot, así que no se puede enviar como enlace.',
      noEmail: 'Este enlace no tiene ningún correo al que enviarlo.',
      closed: 'Este enlace está cerrado, así que no se puede cambiar.',
      expired: 'Este enlace ha caducado. Amplíalo primero.',
      ownersOnly:
        'Solo los propietarios del espacio pueden gestionar los enlaces.',
      generic: 'Algo ha fallado con el enlace. Vuelve a intentarlo.',
    },
    toast: {
      resent: 'Hemos vuelto a enviar el enlace a {{email}}',
      extended: 'El enlace sirve hasta el {{date}}',
      revoked: 'Enlace revocado',
      connectedTitle: '{{account}} está conectada',
      connectedTitleNoAccount: 'Se ha conectado una cuenta',
      connectedBody:
        '{{name}} usó tu enlace de {{platform}}. La encontrarás en Ajustes de plataformas.',
      connectedBodyNoName:
        'Se usó tu enlace de {{platform}}. La encontrarás en Ajustes de plataformas.',
    },
  },
  disconnect: {
    title: '¿Desconectar {{name}}?',
    body: 'Ogen dejará de publicar en esta cuenta de {{platform}}, y la conexión también se elimina en el proveedor de publicación — así que no volverá en la siguiente sincronización.',
    published:
      'Las publicaciones ya publicadas siguen visibles en {{platform}}. Puedes volver a conectar la cuenta más adelante, pero tendrá que pasar otra vez por el flujo de autorización.',
    keep: 'Mantener conectada',
    confirm: 'Desconectar cuenta',
    succeeded: '{{name}} desconectada',
    blocked: {
      title: 'Esta cuenta tiene publicaciones programadas',
      body_one:
        '<strong>1 publicación programada se publica</strong> como {{name}}. Desconectar ahora la deja apuntando a una cuenta que ya no existe, así que fallará al publicarse.',
      body_other:
        '<strong>{{count}} publicaciones programadas se publican</strong> como {{name}}. Desconectar ahora las deja apuntando a una cuenta que ya no existe, así que fallarán al publicarse.',
      keep_one:
        'Para conservarla, cierra esto y desprográmala primero — después podrás elegirle otra cuenta.',
      keep_other:
        'Para conservarlas, cierra esto y desprograma esas publicaciones primero — después podrás elegir otra cuenta para cada una.',
      confirm: 'Desconectar igualmente',
    },
  },
}
