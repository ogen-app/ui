import type { Translation } from '../en'

export const campaigns: Translation['campaigns'] = {
  accounts: {
    groups: {
      available_other: 'Cuentas disponibles',
      available_one: 'Cuenta disponible',
      inactive: 'Inactivas',
      active: 'Activas',
    },
    use: 'Usar',
    activate: 'Activar',
    activateLabel: 'Activar {{name}} para esta campaña',
    postTypesLabel: '{{name}}: tipos de publicación',
    useLabel: 'Usar {{name}} en lugar del marcador provisional',
    noneActive: 'Ninguna cuenta activa: esta campaña no tiene dónde publicar.',
    summary: '{{accounts}} con {{postTypes}}.',
    accountCount_one: '{{formatted}} cuenta activa',
    accountCount_other: '{{formatted}} cuentas activas',
    placeholders_one: '{{formatted}} de ellas aún no tiene una cuenta detrás.',
    placeholders_other:
      '{{formatted}} de ellas aún no tienen una cuenta detrás.',
    noPostTypes: 'Ningún tipo de publicación seleccionado',
    noPostTypesAccount:
      'Ningún tipo de publicación seleccionado: esta cuenta no publicará nada.',
    noPostTypesPlatform:
      'Ningún tipo de publicación seleccionado: esta plataforma no publicará nada.',
    found_one: 'Cuenta disponible.',
    found_other: 'Cuentas disponibles.',
    foundInside_one: 'Cuenta disponible: abre la fila para usarla.',
    foundInside_other: 'Cuentas disponibles: abre la fila para usar una.',
    notConnected: 'Ninguna cuenta conectada.',
    addPlaceholder:
      'Ninguna cuenta conectada: añádela como marcador provisional.',
    deactivateAccount: 'Desactivar cuenta',
    deactivatePlatform: 'Desactivar plataforma',
    staysConnected: 'La cuenta sigue conectada al espacio de trabajo.',
    removesPlatform: 'Quita esta plataforma de la campaña.',
  },
  platforms: {
    deactivateAll: 'Desactivar todas',
    none: 'No hay plataformas disponibles',
    noneSelected:
      'Ninguna plataforma seleccionada: esta campaña no tiene dónde publicar.',
    summary: '{{platforms}} con {{postTypes}}.',
    platformCount_one: '{{formatted}} plataforma añadida',
    platformCount_other: '{{formatted}} plataformas añadidas',
    postTypeCount_one: '{{formatted}} tipo de publicación',
    postTypeCount_other: '{{formatted}} tipos de publicación',
    postTypesChosen_one: '{{chosen}} de {{formatted}} tipo de publicación',
    postTypesChosen_other: '{{chosen}} de {{formatted}} tipos de publicación',
    postTypesAvailable_one: '{{formatted}} tipo de publicación disponible',
    postTypesAvailable_other: '{{formatted}} tipos de publicación disponibles',
    manualOnly: 'Solo publicación manual',
    notConnected: 'Sin conectar al espacio de trabajo.',
    add: 'Añadir {{platform}}',
    addToCampaign: 'Añadir {{platform}} a la campaña',
  },
  create: {
    title: 'Nueva campaña',
    name: 'Nombre de la campaña',
    namePlaceholder: 'p. ej., Lanzamiento de primavera',
    type: 'Tipo de campaña',
    typeExplainer:
      'El tipo fija las fases con las que se planifica y escribe tu contenido, así que da forma a cada publicación de la campaña. Elige el resultado que buscas: después no es fácil cambiarlo.',
    submit: 'Crear campaña',
    language: {
      workspace:
        'El mismo que en las demás campañas de tu espacio de trabajo. Ogen escribe en él las ideas, los borradores y las publicaciones de esta campaña.',
      mixed:
        'El mismo que en la mayoría de tus campañas. Ogen escribe en él las ideas, los borradores y las publicaciones de esta campaña.',
      other:
        'Ogen escribe las ideas, los borradores y las publicaciones de esta campaña en {{language}}. Elige otro si tu público lee en un idioma distinto.',
    },
  },
  bulk: {
    selected_one: '{{formatted}} seleccionada',
    selected_other: '{{formatted}} seleccionadas',
    allMatching_one: 'Seleccionada la {{formatted}} publicación que coincide',
    allMatching_other:
      'Seleccionadas las {{formatted}} publicaciones que coinciden',
    changeDate: 'Cambiar la fecha',
    changeTime: 'Cambiar la hora',
    unschedule: 'Desprogramar',
    delete: 'Eliminar',
    clear: 'Borrar selección',
    schedule: 'Programar',
    moveToDraft: 'Pasar a borrador',
    scheduleFailed: 'No se pudo programar la publicación',
    moveToDraftFailed: 'No se pudo pasar la publicación a borrador',
    moveToDraftUnconfirmed:
      'El publicador aún no ha confirmado la cancelación. Vuelve a revisar la publicación en un momento.',
    moveToDraftRaced:
      'Pasó a «{{status}}» antes de que se aplicara la cancelación.',
    scheduled_one: '{{formatted}} publicación programada',
    scheduled_other: '{{formatted}} publicaciones programadas',
    movedToDraft_one: '{{formatted}} publicación pasada a borrador',
    movedToDraft_other: '{{formatted}} publicaciones pasadas a borrador',
    unlink: 'Desvincular',
    unlinkFailed: 'No se pudo desvincular la publicación',
    unlinked_one: '{{formatted}} publicación desvinculada',
    unlinked_other: '{{formatted}} publicaciones desvinculadas',
    deleted_one: '{{formatted}} publicación eliminada',
    deleted_other: '{{formatted}} publicaciones eliminadas',
    updated_one: '{{formatted}} publicación actualizada',
    updated_other: '{{formatted}} publicaciones actualizadas',
    skipped: {
      scheduled_one: '{{formatted}} ya programada',
      scheduled_other: '{{formatted}} ya programadas',
      published_one: '{{formatted}} ya publicada',
      published_other: '{{formatted}} ya publicadas',
      undated_one: '{{formatted}} todavía sin fecha',
      undated_other: '{{formatted}} todavía sin fecha',
      draft_one: '{{formatted}} ya es borrador',
      draft_other: '{{formatted}} ya son borradores',
      planned_one: '{{formatted}} solo está planificada',
      planned_other: '{{formatted}} solo están planificadas',
      unpublished_one: '{{formatted}} debe volver primero a borrador',
      unpublished_other: '{{formatted}} deben volver primero a borrador',
    },
    dialog: {
      date: {
        title: 'Cambiar la fecha de publicación',
        field: 'Nueva fecha',
        placeholder: 'Elige una fecha',
        help: 'Cada publicación conserva su hora. Las que aún no tienen fecha quedan a las 09:00.',
      },
      time: {
        title: 'Cambiar la hora de publicación',
        field: 'Nueva hora ({{zone}})',
        help: 'Cada publicación conserva su fecha. Las que no tienen fecha se quedan como están.',
      },
      unschedule: {
        title: 'Desprogramar publicaciones',
        body: 'Se borran la fecha y la hora de publicación. Las publicaciones quedan como borradores y no salen hasta que se vuelvan a programar.',
      },
      unlink: {
        title_one: '¿Desvincular esta publicación?',
        title_other: '¿Desvincular {{formatted}} publicaciones?',
        body_one:
          'Queda como publicación independiente; no cambia nada en ella.',
        body_other:
          'Cada una queda como publicación independiente; no cambia nada en ellas.',
      },
      schedule: {
        title_one: '¿Programar esta publicación?',
        title_other: '¿Programar {{formatted}} publicaciones?',
        body: 'Cada una sale en su propia fecha y hora.',
      },
      moveToDraft: {
        title_one: '¿Pasar esta publicación a borrador?',
        title_other: '¿Pasar {{formatted}} publicaciones a borrador?',
        body: 'Las programadas se desprograman primero.',
      },
      delete: {
        title: 'Eliminar publicaciones',
        body: 'Estas publicaciones se eliminan de Ogen de forma permanente. Esta acción no se puede deshacer.',
        confirm: 'Eliminar publicaciones',
      },
      moved_one: 'Se moverá {{formatted}} publicación.',
      moved_other: 'Se moverán {{formatted}} publicaciones.',
      noneMoved: 'No se moverá ninguna publicación.',
      unscheduled_one: 'Se desprogramará {{formatted}} publicación.',
      unscheduled_other: 'Se desprogramarán {{formatted}} publicaciones.',
      noneUnscheduled: 'No se desprogramará ninguna publicación.',
      scheduled_one: 'Se programará {{formatted}} publicación.',
      scheduled_other: 'Se programarán {{formatted}} publicaciones.',
      noneScheduled: 'No se programará ninguna publicación.',
      movedToDraft_one: '{{formatted}} publicación pasará a borrador.',
      movedToDraft_other: '{{formatted}} publicaciones pasarán a borrador.',
      noneMovedToDraft: 'Ninguna publicación pasará a borrador.',
      deleted_one: 'Se eliminará {{formatted}} publicación.',
      deleted_other: 'Se eliminarán {{formatted}} publicaciones.',
      unlinked_one: 'Se desvinculará {{formatted}} publicación.',
      unlinked_other: 'Se desvincularán {{formatted}} publicaciones.',
      unlinkNotLinked_one:
        'Sin cambios: {{formatted}} no es original ni adaptación.',
      unlinkNotLinked_other:
        'Sin cambios: {{formatted}} no son originales ni adaptaciones.',
      originalHandOver:
        'Si se desvincula un original, su adaptación más temprana pasa a ser el original.',
      deleteHandOver:
        'Al eliminar un original, su adaptación más temprana pasa a ser el original.',
      leftAlone: 'Se quedan como están: {{reasons}}.',
      deleteBlocked_one:
        'Se queda como está {{formatted}} programada o publicada, que hay que cancelar antes.',
      deleteBlocked_other:
        'Se quedan como están {{formatted}} programadas o publicadas, que hay que cancelar antes.',
    },
  },
  add: 'Añadir campaña',
  error: 'No se pudieron cargar las campañas',
  list: {
    group: {
      live: 'En curso',
      planning: 'En preparación',
      new: 'Nuevas',
      ended: 'Terminadas',
    },
    open: 'Abrir {{name}}',
    actions: 'Acciones de {{name}}',
    noChannels: 'Sin canales todavía',
    goodShape: 'Todo en orden',
    line: {
      published_one: '{{formatted}} publicada en los últimos {{days}} días',
      published_other: '{{formatted}} publicadas en los últimos {{days}} días',
      publishedTotal_one: '{{formatted}} publicada',
      publishedTotal_other: '{{formatted}} publicadas',
      publishedOf_one: '{{formatted}} de {{goal}} publicada',
      publishedOf_other: '{{formatted}} de {{goal}} publicadas',
      publishedOfWeek_one: '{{formatted}} de {{goal}} publicada esta semana',
      publishedOfWeek_other: '{{formatted}} de {{goal}} publicadas esta semana',
      publishedOfMonth_one: '{{formatted}} de {{goal}} publicada este mes',
      publishedOfMonth_other: '{{formatted}} de {{goal}} publicadas este mes',
      publishedOfFirstWeek_one:
        '{{formatted}} de {{goal}} publicada en la semana 1',
      publishedOfFirstWeek_other:
        '{{formatted}} de {{goal}} publicadas en la semana 1',
      publishedOfFirstMonth_one:
        '{{formatted}} de {{goal}} publicada en el primer mes',
      publishedOfFirstMonth_other:
        '{{formatted}} de {{goal}} publicadas en el primer mes',
      publishedSinceLaunch_one: '{{formatted}} publicada desde el lanzamiento',
      publishedSinceLaunch_other:
        '{{formatted}} publicadas desde el lanzamiento',
      scheduledNext_one:
        '{{formatted}} programada en los próximos {{days}} días',
      scheduledNext_other:
        '{{formatted}} programadas en los próximos {{days}} días',
      scheduled_one: '{{formatted}} programada',
      scheduled_other: '{{formatted}} programadas',
      pace_one: 'Ritmo de {{formatted}} publicación por semana',
      pace_other: 'Ritmo de {{formatted}} publicaciones por semana',
      pacePlanned_one: 'Ritmo previsto de {{formatted}} publicación por semana',
      pacePlanned_other:
        'Ritmo previsto de {{formatted}} publicaciones por semana',
      nothingYet: 'Nada publicado ni programado todavía',
      failed_one: '{{formatted}} fallida',
      failed_other: '{{formatted}} fallidas',
      neverPublished_one: '{{formatted}} no llegó a salir',
      neverPublished_other: '{{formatted}} no llegaron a salir',
      reach: 'Alcance de {{formatted}}',
      interactions_one: '{{formatted}} interacción',
      interactions_other: '{{formatted}} interacciones',
    },
    setUp: 'Por configurar',
    notDated: 'Sin fechas todavía',
    loadFailed:
      'No se pudieron cargar las publicaciones. Las cifras aparecerán en cuanto se pueda volver a acceder a ellas.',
  },
  untitled: 'esta campaña',
  empty: {
    title: 'Todavía no hay campañas',
    subtitle: 'Crea tu primera campaña para empezar',
  },
  archivedSection: 'Campañas archivadas',
  archivedError: 'No se pudieron cargar las campañas archivadas',
  archivedOn: 'Archivada el {{archivedOn}}',
  unarchive: 'Desarchivar',
  archivedEmpty:
    'No hay nada archivado. Archivar una campaña la quita de la lista sin borrar nada: sus publicaciones, su calendario y su contenido siguen tal cual.',
  language: {
    title: 'Idioma de la campaña',
    hint: 'Ogen escribe en {{language}} los resúmenes de recursos, las ideas, el brief, los borradores y las publicaciones de esta campaña. Para tener una pieza en otro idioma, nómbralo en tu petición, por ejemplo «escríbelo en inglés». Solo cambia esa pieza.',
    unset:
      'Elige el idioma en el que debe escribir Ogen. Hasta entonces, escribe en inglés.',
    previewLoading: 'Calculando qué cambia…',
    previewAssets_one:
      'Al guardar, Ogen vuelve a leer en {{language}} {{formatted}} recurso de esta campaña y reescribe su resumen.',
    previewAssets_other:
      'Al guardar, Ogen vuelve a leer en {{language}} los {{formatted}} recursos de esta campaña y reescribe sus resúmenes.',
    previewIdeas_one:
      '{{formatted}} idea sin decidir se sustituye por una nueva.',
    previewIdeas_other:
      '{{formatted}} ideas sin decidir se sustituyen por otras nuevas.',
    previewStays:
      'Se quedan en {{old}}: ideas guardadas {{kept}} · borradores {{drafts}} · publicaciones programadas o publicadas {{scheduled}}.',
    previewNothing:
      'No hay nada que rehacer: esta campaña aún no tiene resúmenes de recursos ni ideas abiertas. Lo que Ogen escriba a partir de ahora será en {{language}}.',
    previewFailed: 'No se pudo calcular qué cambia.',
    previewRetry: 'Reintentar',
    previewFailedTitle: 'El idioma aún no se ha guardado',
    previewFailedBody:
      'Ogen no pudo calcular qué rehace el cambio de idioma, así que no se cambió nada. Vuelve a guardar en un momento.',
    dialog: {
      title: '¿Escribir esta campaña en {{language}}?',
      body: 'A partir de ahora, Ogen escribe en {{language}} las ideas, el brief, los planes, los borradores y las ediciones del Asistente de {{campaign}}.',
      assets_one: 'Se reescribe {{formatted}} resumen de recurso.',
      assets_other: 'Se reescriben {{formatted}} resúmenes de recursos.',
      allowance_one:
        'Esto usa {{formatted}} de los {{left}} análisis de recursos que te quedan este mes.',
      allowance_other:
        'Esto usa {{formatted}} de los {{left}} análisis de recursos que te quedan este mes.',
      ideas_one:
        '{{formatted}} idea sin decidir se sustituye por una nueva en {{language}}.',
      ideas_other:
        '{{formatted}} ideas sin decidir se sustituyen por otras nuevas en {{language}}.',
      stays:
        'Las ideas guardadas ({{kept}}), los borradores ({{drafts}}) y las publicaciones programadas o publicadas ({{scheduled}}) se quedan en {{old}}.',
      cancel: 'Cancelar',
      confirm: 'Cambiar a {{language}}',
    },
    unsupportedTitle: 'Ogen no escribe en ese idioma',
    unsupportedBody: 'La campaña sigue en {{language}}.',
    reread_one:
      'Releyendo recursos en {{language}} · {{done}} de {{formatted}} listo',
    reread_other:
      'Releyendo recursos en {{language}} · {{done}} de {{formatted}} listos',
    rereadFailed: 'No se pudo comprobar cómo va la relectura en {{language}}.',
    rereadRetry: 'Reintentar',
  },
  strategy: {
    commitment: 'El compromiso',
    startDate: 'Fecha de inicio',
    endDate: 'Fecha de fin',
    noEndDate: 'Sin fecha de fin',
    runsOn: 'Sigue sin fecha de fin',
    horizonWeek: 'Ogen planifica 4 semanas cada vez.',
    horizonMonth: 'Ogen planifica un mes cada vez.',
    endDateNeeded_one:
      'Este tipo tiene {{formatted}} fase, que necesita una fecha de fin para repartirse.',
    endDateNeeded_other:
      'Este tipo tiene {{formatted}} fases, que necesitan una fecha de fin para repartirse.',
    removedByAssistant: '{{what}} quitado por el asistente',
    undoInThread: 'DESHACER está en la conversación',
    targets: {
      accountsTitle: 'Cuentas y tipos de publicación',
      platformsTitle: 'Plataformas y tipos de publicación',
      noAccounts: 'Ninguna cuenta seleccionada',
      noPlatforms: 'Ninguna plataforma seleccionada',
      updateFailed: 'No se han podido actualizar las plataformas',
    },
    scheduling: {
      title: 'Programación',
      explainer:
        'El asistente coloca cada publicación a la hora de publicación y luego la mueve un poco antes o después, para que las de una semana no caigan todas en el mismo minuto. Los días que desactivas se omiten por completo.',
      time: 'Hora de publicación',
      timeHelp:
        'Las publicaciones se colocan en torno a esta hora, en esta zona, todos los días de publicación.',
      spread: 'Margen',
      spreadHelp:
        'Cuánto puede alejarse una publicación de la hora de publicación.',
      spreadNone: 'A la hora exacta',
      spreadMinutes_one: '± {{formatted}} minuto',
      spreadMinutes_other: '± {{formatted}} minutos',
      spreadHours_one: '± {{formatted}} hora',
      spreadHours_other: '± {{formatted}} horas',
      days: 'Días de publicación',
      everyDay: 'Se publica todos los días de la semana.',
      skipping: 'Se omiten: {{days}}.',
    },
    /** The Goals card's one action: it opens or closes the section. */
    goals: {
      title: 'Objetivos',
      off: 'Sin objetivo de publicaciones: Ogen planifica la campaña sin una cifra que alcanzar.',
      explainer:
        'El objetivo de publicaciones es la referencia con la que Ogen planifica: cuánto contenido redacta para la campaña y con qué mide el progreso el resumen. Tú fijas el ritmo y Ogen calcula el total de la campaña según lo que dure.',
      posts: 'Publicaciones',
      postsPlaceholder: 'p. ej., 3',
      notANumber: 'Tiene que ser un número',
      counted: 'Se cuentan',
      everyWeek: 'Cada semana',
      everyMonth: 'Cada mes',
      switchOn: 'Activar',
      switchOff: 'Desactivar',
      total: {
        needsCount: 'Aquí aparecerá el número total de publicaciones.',
        sum_one: '{{formatted}} publicación en total',
        sum_other: '{{formatted}} publicaciones en total',
        weeks_one: '{{formatted}} semana',
        weeks_other: '{{formatted}} semanas',
        months_one: '{{formatted}} mes',
        months_other: '{{formatted}} meses',
        formula: '{{rate}} × {{periods}} = {{sum}}.',
        undated:
          '{{rate}}. Fija las fechas de la campaña: sin ellas el objetivo cuenta una sola vez, {{sum}}.',
        openEndedWeek_one:
          '{{rate}}. Sin fecha de fin, Ogen planifica cuatro semanas cada vez: {{formatted}} publicación.',
        openEndedWeek_other:
          '{{rate}}. Sin fecha de fin, Ogen planifica cuatro semanas cada vez: {{formatted}} publicaciones.',
        openEndedMonth_one:
          '{{rate}}. Sin fecha de fin, Ogen planifica un mes cada vez: {{formatted}} publicación.',
        openEndedMonth_other:
          '{{rate}}. Sin fecha de fin, Ogen planifica un mes cada vez: {{formatted}} publicaciones.',
      },
    },
    /** The Messaging card's one action, which asks the assistant. */
    messaging: {
      title: 'Mensajes',
      description: 'Descripción',
      descriptionPlaceholder: '¿De qué trata esta campaña y por qué importa?',
      keyMessages: 'Mensajes clave',
      keyMessagesPlaceholder:
        'Las ideas centrales que debe transmitir cada contenido.',
      askImprove:
        'Mejora el brief de la campaña: hazlo más conciso y más concreto.',
      askWrite:
        'Escribe el brief de la campaña: la descripción, la persona objetivo, los mensajes clave y las pautas de tono.',
      askFinish:
        'Termina el brief de la campaña: completa lo que falta ({{fields}}) y deja como está lo que ya está escrito.',
      generateBrief: 'Generar briefing',
      improveBrief: 'Mejorar briefing',
    },
    campaigns: {
      title: 'Campañas',
      empty: 'Todavía no hay campañas.',
      windowAndRate: '{{window}} · {{rate}}',
      perWeek_one: '{{formatted}} publicación a la semana',
      perWeek_other: '{{formatted}} publicaciones a la semana',
      perMonth_one: '{{formatted}} publicación al mes',
      perMonth_other: '{{formatted}} publicaciones al mes',
      noRate: 'Sin objetivo de publicaciones',
      noPlatforms: 'Sin plataformas',
      noVoice: 'Sin voz',
      defaultVoice: '{{voice}} (predeterminada)',
    },
  },
  type: {
    label: 'Tipo de campaña',
    change: 'Cambiar',
    cancel: 'Cancelar',
    locked_one:
      'Bloqueado: {{count}} publicación está planificada en las fases de este tipo.',
    locked_other:
      'Bloqueado: {{count}} publicaciones están planificadas en las fases de este tipo.',
    lockedUncounted:
      'Bloqueado: hay publicaciones planificadas en las fases de este tipo.',
    lockedToastTitle: 'El tipo de campaña ya no se puede cambiar',
    required: 'El tipo de campaña es obligatorio',
    none: 'Sin tipo',
    noneHint:
      'Elige uno para que el contenido de la campaña tenga un plan que seguir.',
    lockedToastBody:
      'Ya hay publicaciones planificadas en sus fases, así que se ha restablecido el tipo. Tus otros cambios siguen sin guardar.',
  },
  phases: {
    title: 'Fases',
    derived: 'Repartidas por igual entre las fechas de la campaña.',
    manual: 'Fechas fijadas a mano.',
    reset: 'Repartir por igual de nuevo',
    unscheduled:
      'Fija una fecha de inicio y de fin para ver cuándo se ejecuta cada fase.',
    openEnded:
      'La campaña no tiene fecha de fin, así que su única fase sigue desde la fecha de inicio.',
    needsEndDate:
      'Fija una fecha de fin para ver cuándo se ejecuta cada fase: se reparten entre las dos fechas.',
    tooShort_one:
      'La campaña es más corta que su {{count}} fase, así que no se puede dividir.',
    tooShort_other:
      'La campaña es más corta que sus {{count}} fases, así que no se pueden dividir.',
    pendingDates: 'Guarda las nuevas fechas para replanificar las fases.',
    pendingType: 'Guarda el nuevo tipo para ver sus fases.',
    empty: 'Este tipo de campaña no tiene fases.',
    loadError: 'No se pudieron cargar las fases.',
    meta: '{{range}} · {{days}} · {{posts}}',
    explainer:
      'Una campaña avanza por sus fases en orden, y Ogen escribe cada publicación para la fase en la que cae su fecha — así, una publicación de la primera fase se escribe para lo que esa fase busca. Las fechas deciden cuándo pasa la campaña a la siguiente.',
    howToMove:
      'Cambia cuándo termina una fase para darle más o menos tiempo; la siguiente empieza al día siguiente.',
    timeline: 'Cuándo se ejecuta cada fase',
    now: 'Ahora',
    done: 'Terminada',
    days_one: '{{count}} día',
    days_other: '{{count}} días',
    ends: 'Termina',
    endsWithCampaign: 'Termina con la campaña, el {{date}}',
    posts_one: '{{count}} publicación',
    posts_other: '{{count}} publicaciones',
    endsLabel: 'Cuándo termina {{phase}}',
    saveError: 'No se pudieron guardar las fechas de las fases',
    resetError: 'No se pudieron volver a repartir las fases por igual',
    resetBySave:
      'Las fechas de las fases volvieron a un reparto igual, porque cambiaron las fechas o el tipo de la campaña.',
  },
  settings: {
    record: 'El registro',
    tags: 'Etiquetas',
    workspace: {
      title: 'Ajustes del espacio',
      body: 'Las cuentas conectadas, las personas, las integraciones y el plan pertenecen al espacio de trabajo, y todas las campañas los comparten.',
      open: 'Abrir ajustes del espacio',
    },
  },
  dangerZone: {
    title: 'Zona de peligro',
    body: 'Dos maneras de dejar de ejecutar esta campaña. Archivarla lo conserva todo y se puede deshacer; eliminarla borra la campaña y sus publicaciones para siempre.',
    archive: {
      action: 'Archivar campaña',
      confirmTitle: '¿Archivar {{name}}?',
      confirmBody:
        'La campaña sale de la lista de campañas y deja de ofrecerse allí donde se archiva trabajo nuevo. No se borra nada. Sus publicaciones, su calendario, su brief y su contenido siguen tal cual, y puedes recuperarla desde el archivo cuando quieras.',
      keep: 'Mantenerla activa',
      confirm: 'Archivar campaña',
    },
    delete: {
      action: 'Eliminar campaña',
      confirmTitle: '¿Eliminar {{name}}?',
      confirmBody:
        'Se borran la campaña, sus publicaciones y su calendario, y nada en la aplicación puede recuperarlos. Las publicaciones ya publicadas siguen activas en las redes sociales. Archívala si solo quieres quitarla de la lista.',
      keep: 'Mantener campaña',
      confirm: 'Eliminar campaña',
    },
  },
  accountsSaveFailed: 'No se han podido guardar las cuentas de la campaña',
  createFailed: 'No se ha podido crear la campaña',
  attachFailed: {
    title: 'No se ha podido añadir a esta campaña',
    body: 'El documento se ha guardado, pero no está vinculado a la campaña.',
  },
  notFound: 'Campaña no encontrada',
  types: {
    evergreen: {
      label: 'Atemporal',
      description:
        'Contenido que conserva su valor durante meses y años: guías y material de referencia.',
    },
    awareness: {
      label: 'Notoriedad',
      description:
        'Presenta la marca a personas que todavía no se la han encontrado.',
    },
    engagement: {
      label: 'Interacción',
      description:
        'Da al público algo a lo que responder, que compartir y por lo que volver.',
    },
    conversion: {
      label: 'Conversión',
      description:
        'Impulsa una acción concreta: una compra, un registro, una demo, una suscripción.',
    },
    retention: {
      label: 'Fidelización',
      description:
        'Mantén activos a los clientes actuales y ayúdales a sacar más partido a lo que tienen.',
    },
  },
  briefField: {
    description: 'descripción',
    key_messages: 'mensajes clave',
  },
  unknownChannel: 'Canal desconocido',
  attention: {
    failedPosts_one: 'No se pudo publicar {{formatted}} publicación',
    failedPosts_other: 'No se pudieron publicar {{formatted}} publicaciones',
    manualPublishDue_one: '{{formatted}} publicación espera a que la publiques',
    manualPublishDue_other:
      '{{formatted}} publicaciones esperan a que las publiques',
    autoPublishOverdue_one:
      '{{formatted}} publicación no salió a la hora prevista',
    autoPublishOverdue_other:
      '{{formatted}} publicaciones no salieron a la hora prevista',
    notPublished_one: '{{formatted}} publicación no llegó a publicarse',
    notPublished_other: '{{formatted}} publicaciones no llegaron a publicarse',
    plannedTodayUnscheduled_one:
      '{{formatted}} publicación prevista para hoy sigue sin programar',
    plannedTodayUnscheduled_other:
      '{{formatted}} publicaciones previstas para hoy siguen sin programar',
    pipelineGap: 'Nada programado para los próximos 7 días',
    slotCollision_one:
      '{{formatted}} publicación comparte hora en {{channels}}',
    slotCollision_other:
      '{{formatted}} publicaciones comparten hora en {{channels}}',
    accountMissing_one:
      '{{channel}} tiene {{formatted}} publicación programada, pero ninguna cuenta conectada',
    accountMissing_other:
      '{{channel}} tiene {{formatted}} publicaciones programadas, pero ninguna cuenta conectada',
    accountsMissing_one:
      '{{formatted}} publicación programada en {{channels}} no tiene cuenta conectada',
    accountsMissing_other:
      '{{formatted}} publicaciones programadas en {{channels}} no tienen cuenta conectada',
    accountInactive: 'La cuenta de {{channel}} está inactiva',
    accountsInactive: 'Las cuentas de {{channels}} están inactivas',
    noConnectedChannel: 'Ningún canal tiene una cuenta conectada',
    noPostTypes: 'Ningún tipo de publicación seleccionado para {{channels}}',
    droppedScheduled_one:
      '{{formatted}} publicación está programada en {{channel}}, que ya no es un canal de la campaña',
    droppedScheduled_other:
      '{{formatted}} publicaciones están programadas en {{channel}}, que ya no es un canal de la campaña',
    droppedScheduledSeveral_one:
      '{{formatted}} publicación programada va a canales que la campaña ya no incluye: {{channels}}',
    droppedScheduledSeveral_other:
      '{{formatted}} publicaciones programadas van a canales que la campaña ya no incluye: {{channels}}',
    dropped_one:
      '{{formatted}} publicación va a {{channel}}, que ya no es un canal de la campaña',
    dropped_other:
      '{{formatted}} publicaciones van a {{channel}}, que ya no es un canal de la campaña',
    droppedSeveral_one:
      '{{formatted}} publicación va a canales que la campaña ya no incluye: {{channels}}',
    droppedSeveral_other:
      '{{formatted}} publicaciones van a canales que la campaña ya no incluye: {{channels}}',
    outsideDates_one:
      '{{formatted}} publicación está programada fuera de las fechas de la campaña',
    outsideDates_other:
      '{{formatted}} publicaciones están programadas fuera de las fechas de la campaña',
    postTypeDropped_one:
      '{{formatted}} publicación usa un tipo que la campaña ya no incluye',
    postTypeDropped_other:
      '{{formatted}} publicaciones usan un tipo que la campaña ya no incluye',
    phaseOrphaned_one:
      '{{formatted}} publicación está en una fase que el plan «{{type}}» no tiene',
    phaseOrphaned_other:
      '{{formatted}} publicaciones están en una fase que el plan «{{type}}» no tiene',
    briefEmpty: 'El brief está sin rellenar',
    briefPartial: 'Al brief le falta: {{fields}}',
    noDates: 'La campaña no tiene fechas',
    noEndDate: 'Fija una fecha de fin para planificar esta campaña',
    noChannels: 'Ningún canal seleccionado',
    readyNotScheduled_one:
      '{{formatted}} publicación está lista pero sin programar',
    readyNotScheduled_other:
      '{{formatted}} publicaciones están listas pero sin programar',
    nothingScheduled_one: '{{formatted}} borrador, nada programado todavía',
    nothingScheduled_other: '{{formatted}} borradores, nada programado todavía',
    channelUncovered: 'Todavía no hay publicaciones para {{channels}}',
    behindPace:
      'Ha pasado el {{elapsed}} de la campaña y se ha publicado el {{done}}',
    endedOpenItems_one:
      'La campaña terminó con {{formatted}} publicación sin publicar',
    endedOpenItems_other:
      'La campaña terminó con {{formatted}} publicaciones sin publicar',
    staleDrafts_one: '{{formatted}} borrador sin tocar desde hace dos semanas',
    staleDrafts_other:
      '{{formatted}} borradores sin tocar desde hace dos semanas',
    action: {
      reviewPosts: 'Revisar publicaciones',
      publishNow: 'Publicar ahora',
      checkPosts: 'Comprobar publicaciones',
      schedulePosts: 'Programar publicaciones',
      connectAccounts: 'Conectar cuentas',
      connectAccount: 'Conectar una cuenta',
      reconnect: 'Volver a conectar',
      choosePostTypes: 'Elegir tipos de publicación',
      reassignPosts: 'Reasignar publicaciones',
      startBrief: 'Empezar el brief',
      completeBrief: 'Completar el brief',
      setEndDate: 'Fijar fecha de fin',
      addPosts: 'Añadir publicaciones',
      reviewDrafts: 'Revisar borradores',
    },
  },
  checks: {
    dates: 'Fechas de la campaña',
    datesFrom: 'Desde el {{date}}, sin fecha de fin',
    endDateNeeded: 'La campaña necesita una fecha de fin',
    endDateNeededDetail_one:
      'Su tipo tiene {{formatted}} fase, que se reparte entre las fechas de inicio y de fin.',
    endDateNeededDetail_other:
      'Su tipo tiene {{formatted}} fases, que se reparten entre las fechas de inicio y de fin.',
    datesIncomplete: 'Las fechas de la campaña están incompletas',
    datesIncompleteDetail:
      'Solo está fijado el final; el inicio delimita el calendario.',
    noDates: 'Fechas de la campaña sin fijar',
    noDatesDetail:
      'Las fechas delimitan la campaña: la programación y el ritmo se miden con ellas.',
    channels: 'Canales',
    noChannelsDetail:
      'Los canales deciden dónde publica esta campaña y qué formatos puede usar.',
    notConnected: 'Ninguna cuenta conectada para {{channels}}',
    notConnectedDetail:
      'Un canal necesita una cuenta conectada antes de poder publicar en él.',
    noPostTypesDetail:
      'Los tipos de publicación le dicen a Ogen qué escribir: un texto, una imagen, un carrusel.',
    publishing: 'Publica en {{channels}}',
    publishingPartly:
      'Publica en {{channels}} ({{notReady}} de {{total}} sin preparar)',
  },
}
