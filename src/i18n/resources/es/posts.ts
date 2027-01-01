import type { Translation } from '../en'

export const posts: Translation['posts'] = {
  preview: {
    notesHeading: 'Notas',
    title: 'Vista previa',
    noPlatform:
      'Elige una plataforma para esta publicación y su vista previa aparecerá aquí.',
    noRenderer: 'Todavía no hay vista previa de {{platform}}.',
    justNow: 'Ahora mismo',
    placeholderName: 'Tu cuenta',
    placeholderHandle: 'tu.cuenta',
    showMore: 'Mostrar más',
    more: 'más',
    notes: {
      storyCaption:
        'El texto no se publica: una historia no tiene campo de texto. Todo lo que haya que leer tiene que estar en la propia imagen.',
      storyNoImage:
        'Una historia es una imagen a pantalla completa. Esta publicación no tiene ninguna, así que no se puede programar.',
      storyManyImages_one:
        'Una historia admite exactamente una imagen y esta publicación tiene {{formatted}}: {{platform}} no la aceptará. Quita las demás o repártelas entre varias publicaciones.',
      storyManyImages_other:
        'Una historia admite exactamente una imagen y esta publicación tiene {{formatted}}: {{platform}} no la aceptará. Quita las demás o repártelas entre varias publicaciones.',
      titleNotPublished:
        'El título no se publica. Las publicaciones de {{platform}} no tienen campo de título, así que se queda en Ogen como nombre de la publicación.',
      noTitle:
        'No hay título, así que {{platform}} usa la primera línea de la descripción, o «Untitled Video» si no hay ninguna.',
      formatting:
        'El formato no se publica: los textos de {{platform}} son texto plano, así que las negritas, los encabezados y las listas se aplanan antes de publicar. Los enlaces conservan su dirección en el texto, y cuenta para el límite.',
      imagesCapped_one:
        'Solo se publicarán las primeras {{cap}} de {{formatted}} imágenes: {{platform}} admite {{cap}} en una publicación. Quita las demás o repártelas entre varias publicaciones.',
      imagesCapped_other:
        'Solo se publicarán las primeras {{cap}} de {{formatted}} imágenes: {{platform}} admite {{cap}} en una publicación. Quita las demás o repártelas entre varias publicaciones.',
      feedTiles_one:
        'Se publica {{formatted}} imagen y el feed muestra las primeras {{tiles}}; el resto se abre cuando el lector toca la publicación.',
      feedTiles_other:
        'Se publican {{formatted}} imágenes y el feed muestra las primeras {{tiles}}; el resto se abre cuando el lector toca la publicación.',
      carousel:
        'Un carrusel: el lector pasa las diapositivas y solo la primera aparece en el feed, así que es la que sostiene la publicación. Cada diapositiva se recorta a la forma de la primera.',
      videos_one:
        'El vídeo se muestra con su fotograma de portada, el mismo que {{platform}} enseña antes de reproducirlo. Aquí no se reproduce nada, y la portada se genera, no se elige.',
      videos_other:
        'Los {{formatted}} vídeos se muestran con sus fotogramas de portada, los mismos que {{platform}} enseña antes de reproducirlos. Aquí no se reproduce nada, y las portadas se generan, no se eligen.',
      pdfs_one:
        'Hay un PDF adjunto que no se muestra arriba: {{platform}} trata los documentos como un tipo de publicación propio, que esta vista previa no cubre.',
      pdfs_other:
        'Hay {{formatted}} PDF adjuntos que no se muestran arriba: {{platform}} trata los documentos como un tipo de publicación propio, que esta vista previa no cubre.',
      missingImages_one:
        'Una imagen todavía no tiene enlace de descarga, así que falta en la tarjeta; puede que el almacenamiento de objetos no esté configurado.',
      missingImages_other:
        '{{formatted}} imágenes todavía no tienen enlace de descarga, así que faltan en la tarjeta; puede que el almacenamiento de objetos no esté configurado.',
      missingPosters_one:
        'Un vídeo no tiene fotograma de portada, así que falta en la tarjeta. La subida está bien: el fotograma se toma después, y ese paso no se ejecutó.',
      missingPosters_other:
        '{{formatted}} vídeos no tienen fotograma de portada, así que faltan en la tarjeta. La subida está bien: el fotograma se toma después, y ese paso no se ejecutó.',
      noAccount:
        'No hay ninguna cuenta de {{platform}} conectada, así que el nombre y la imagen de arriba son provisionales.',
      overLimit:
        'El texto supera el límite de {{limit}} caracteres de {{platform}} y será rechazado.',
      approximation:
        'Todo lo demás es una aproximación: la publicación real depende del dispositivo del lector y de lo que {{platform}} haya cambiado esta semana.',
    },
    placeholderPage: 'Tu página',
    noPoster: 'Sin fotograma de portada',
    imageUnavailable: 'Imagen no disponible',
    previousImage: 'Imagen anterior',
    nextImage: 'Imagen siguiente',
    imageNumber: 'Imagen {{n}}',
    facebook: {
      seeMore: 'Ver más',
      like: 'Me gusta',
      comment: 'Comentar',
      share: 'Compartir',
    },
    linkedin: {
      seeMore: 'ver más',
      like: 'Recomendar',
      comment: 'Comentar',
      repost: 'Compartir',
      send: 'Enviar',
    },
    instagram: {
      noMedia:
        'Las publicaciones de Instagram necesitan una imagen o un vídeo, y esta no tiene ninguno.',
    },
    story: {
      noMedia:
        'Una historia es una foto o un vídeo a pantalla completa. Esta publicación no tiene ninguno.',
      sendMessage: 'Enviar mensaje',
      reply: 'Responder a la historia',
    },
    youtube: {
      placeholderName: 'Tu canal',
      placeholderHandle: 'tucanal',
      subscribe: 'Suscribirse',
      share: 'Compartir',
      noVideo: 'Todavía no hay ningún vídeo adjunto.',
      noDescription: 'Todavía no hay descripción.',
      noShort:
        'Un Short es un vídeo vertical a pantalla completa. Esta publicación no tiene ninguno.',
      originalAudio: 'audio original · {{when}}',
    },
  },
  transition: {
    actions: {
      backToDraft: 'Volver a borrador',
      markReady: 'Marcar como lista',
      schedule: 'Programar',
      unschedule: 'Desprogramar',
      unscheduleToDraft: 'Desprogramar y pasar a borrador',
      switchToManual: 'Cambiar a publicación manual',
      markPublished: 'Marcar como publicada',
      markNotPublished: 'Marcar como no publicada',
      markFailed: 'Marcar como fallida',
      retry: 'Reintentar la publicación',
      reschedule: 'Reprogramar',
      moveToReady: 'Pasar a lista para publicar',
    },
    blockers: {
      platform: 'Elige primero una plataforma',
      postType: 'Elige primero un tipo de publicación',
      date: 'Fija primero una fecha de publicación',
      datePast: 'La fecha de publicación tiene que ser futura',
      accountGone: 'Elige una cuenta conectada con la que publicar',
      accountUnchosen: 'Elige con qué cuenta se publica',
    },
    notReady: 'Aún no está lista',
    scheduled: 'Publicación programada',
    scheduledManual: 'Programada para publicación manual',
    scheduledManualBody:
      'Esta plataforma no tiene configurada la publicación automática, así que tendrás que publicarla tú cuando llegue el aviso.',
    failed: {
      notLoaded: 'La publicación no se ha cargado',
      update: 'No se pudo actualizar la publicación',
      schedule: 'No se pudo programar la publicación',
      unschedule: 'No se pudo desprogramar la publicación',
      verify: 'No se pudo verificar la publicación',
    },
  },
  delete: {
    keep: 'Conservar publicación',
    title: '¿Eliminar «{{title}}»?',
    titleUntitled: '¿Eliminar esta publicación?',
    done: 'Publicación eliminada',
    failed: 'No se pudo eliminar la publicación',
    body: 'Esta publicación se eliminará definitivamente. No se puede deshacer.',
    published: {
      confirm: 'Eliminar de todos modos',
      body: 'Esta publicación ya salió. Eliminarla solo la quita de Ogen: <strong>lo publicado sigue visible en la red social</strong> y no se retirará.',
      loses:
        'Perderás el contenido, los ajustes y el historial que guardamos aquí. No se puede deshacer.',
    },
    scheduled: {
      confirm: 'Cancelar la programación y eliminar',
      body: 'Esta publicación está <strong>programada para el {{when}}</strong>. Eliminarla cancela la publicación programada: no llegará a salir.',
      bodyNoDate:
        'Esta publicación está <strong>programada</strong>. Eliminarla cancela la publicación programada: no llegará a salir.',
      sure: 'Confírmalo. No se puede deshacer.',
    },
  },
  publishStatus: {
    auto: 'Publicación automática {{when}}',
    manual: 'Recordatorio {{when}}',
    compactNow: 'ahora',
    compactLate: '{{amount}} de retraso',
  },

  publishedLink: {
    view: 'Ver publicación',
    add: 'Añadir enlace a la publicación',
    added: 'Enlace añadido',
    saved: 'Enlace guardado',
    published: 'Publicación marcada como publicada',
    publishedUnverified:
      'Publicación marcada como publicada, con el enlace guardado sin verificar',
    saveFailed: 'No se pudo guardar el enlace',
    publishFailed: 'No se pudo marcar la publicación como publicada',
    title: '¿Dónde la publicaste?',
    addTitle: 'Añade el enlace a la publicación',
    body: 'Pega el enlace a lo que acabas de publicar en {{platform}}. Comprobaremos que está ahí antes de marcar esta como publicada, y es lo que nos permite medir cómo funciona.',
    bodyUnnamed:
      'Pega el enlace a lo que acabas de publicar. Comprobaremos que está ahí antes de marcar esta como publicada, y es lo que nos permite medir cómo funciona.',
    addBody:
      'Pega el enlace a esta publicación en {{platform}} y la vincularemos, para que sus resultados aparezcan en Ogen.',
    addBodyUnnamed:
      'Pega el enlace a esta publicación y la vincularemos, para que sus resultados aparezcan en Ogen.',
    field: 'Enlace a la publicación',
    notFound:
      'No encontramos esa publicación en {{platform}}. Comprueba que el enlace lleva a la propia publicación e inténtalo de nuevo: si acaba de salir, también puede tardar un momento en aparecer.',
    notFoundUnnamed:
      'No encontramos esa publicación. Comprueba que el enlace lleva a la propia publicación e inténtalo de nuevo: si acaba de salir, también puede tardar un momento en aparecer.',
    saveUnchecked: 'Guardar sin comprobar',
    publishUnchecked: 'Publicar sin comprobar',
    noLink: 'No tengo el enlace',
    addLink: 'Añadir enlace',
    confirm: 'Confirmar publicación',
  },

  sequence: {
    explainer:
      'Cada parte numerada sale como una publicación propia, en respuesta a la anterior. Pulsa + para añadir una publicación, o escribe --- en una línea aparte para cortar ahí.',

    splitSingle: 'Se publica como una sola publicación.',
    splitPending: 'Calculando en cuántas publicaciones se divide esto…',
    splitEmpty: 'Escribe el hilo y la vista previa mostrará cada publicación.',
    splitNoPlatform: 'Elige X o Threads para ver cómo se divide.',
    splitFailed: 'No se pudo calcular cómo se divide esto.',
    splitOutdated: 'Puede que esto no esté actualizado.',
    retry: 'Reintentar',
    moveFailed: 'No se pudo mover este archivo a otra publicación.',
    typeWithCount: '{{type}} · {{n}}',
    line: {
      count: '{{length}} / {{limit}}',
      countNoLimit: '{{length}} caracteres',
      images_one: '{{formatted}} imagen',
      images_other: '{{formatted}} imágenes',
      videos_one: '{{formatted}} vídeo',
      videos_other: '{{formatted}} vídeos',
      aria: 'Publicación {{n}} de {{total}}, {{length}} de {{limit}} caracteres',
      ariaNoLimit: 'Publicación {{n}} de {{total}}, {{length}} caracteres',
      ariaNoCount: 'Publicación {{n}} de {{total}}',
      shownInFeed: 'Se ve en el feed',
      addMedia: 'Añadir multimedia',
      moveUp: 'Subir',
      moveDown: 'Bajar',
      merge: 'Unir con la publicación {{n}}',
      addHere: 'Añadir una publicación aquí',
      addEnd: 'Añadir una publicación al final',
      autoBreak: 'Ogen corta aquí por longitud',
      keepBreak: 'Mantener este corte',
      over_one: '{{formatted}} por encima del límite.',
      over_other: '{{formatted}} por encima del límite.',
      splitAfter: 'Cortar tras «…{{words}}»',
      empty: 'Las publicaciones vacías no se publican.',
      write: 'Escribe la publicación {{n}}',
      dropRefused:
        'Escribe algo en esta publicación primero y luego añade sus archivos.',
      file: '{{name}}, en la publicación {{n}}. Alt+Arriba o Alt+Abajo lo mueve a otra publicación.',
      image: 'Imagen',
    },
    summary: {
      posts_one: '{{formatted}} publicación',
      posts_other: '{{formatted}} publicaciones',
      limit: '{{posts}} · {{platform}} · {{limit}} caracteres cada una',
      noLimit: '{{posts}} · {{platform}}',
      over_one: ' · {{formatted}} por encima del límite',
      over_other: ' · {{formatted}} por encima del límite',
    },
    preview: {
      position: '{{n}}/{{total}}',
      select: 'Publicación {{n}} de {{total}}: ir a ella en el editor',
      tooLong: 'Demasiado larga · {{length}} / {{limit}}',
      tooLongNoLimit: 'Demasiado larga',
      tooManyImages: 'Más imágenes de las que admite una publicación',
      tooManyVideos: 'Más vídeos de los que admite una publicación',
      runt: 'Muy corta: ¿un corte involuntario?',
      viewLabel: 'Mostrar el hilo',
      wholeThread: 'Hilo completo',
      inFeed: 'En el feed',
      showThread: 'Mostrar este hilo',
      replies_one: '{{formatted}} respuesta',
      replies_other: '{{formatted}} respuestas',
    },
    splitOverflow:
      'Esto son más de {{max}} publicaciones. Acórtalo o publícalo como más de un hilo.',

    postCount_one: '{{count}} publicación',
    postCount_other: '{{count}} publicaciones',

    check: {
      label: 'Hilo',
      pending: 'Comprobando…',
      overflow: 'Más de {{max}} publicaciones',
      tooLong_one: 'La publicación {{positions}} pasa de {{limit}} caracteres',
      tooLong_other:
        'Las publicaciones {{positions}} pasan de {{limit}} caracteres',
      tooLongNoLimit_one:
        'La publicación {{positions}} supera el límite de longitud de la plataforma',
      tooLongNoLimit_other:
        'Las publicaciones {{positions}} superan el límite de longitud de la plataforma',
      issues_one:
        'La publicación {{positions}} lleva más archivos de los que admite una publicación',
      issues_other:
        'Las publicaciones {{positions}} llevan más archivos de los que admite una publicación',
      singular: 'Un solo mensaje, así que se publica como una publicación.',
      singularAs: 'Un solo mensaje, así que se publica como «{{type}}».',
      runts_one:
        'La publicación {{positions}} es muy corta: ¿es un salto involuntario?',
      runts_other:
        'Las publicaciones {{positions}} son muy cortas: ¿son saltos involuntarios?',
      refused: 'Aún no se puede publicar',
      strayBreaks: 'Esto tiene cortes entre publicaciones, pero no es un hilo.',
      makeThread: 'Convertir en hilo',
      singularBreaks:
        'Hay un corte sin nada a uno de sus lados. Quítalo o escribe la siguiente publicación.',
    },

    previewNote:
      'Un hilo: cada publicación de abajo sale por separado, respondiendo a la anterior.',
  },

  status: {
    draft: 'Borrador',
    planned: 'Planificada',
    ready_for_publish: 'Lista para publicar',
    scheduled: 'Publicación automática',
    scheduled_for_manual_publishing: 'Publicación manual',
    failed: 'Fallida',
    published: 'Publicada',
    not_published: 'No publicada',
  },

  noPlatform: 'Sin plataforma',
  noAccount: 'Sin cuenta',
  noPostType: 'Sin tipo de publicación',

  postType: {
    auto: 'Automático',
    // El nombre del formato no se traduce: las etiquetas de tipo de
    // publicación son del front-end y están en inglés en toda la app.
    autoResolved: 'Automático · {{type}}',
    autoHint: 'Según la publicación',
    checkLabel: 'Tipo de publicación',
    autoPending: 'Determinando el formato…',
    autoUnfit: {
      tooLong:
        'Demasiado largo para cualquier formato de esta campaña: el más amplio admite {{limit}} caracteres',
      mediaKind:
        'Ningún formato que publique esta campaña admite los archivos adjuntos',
      tooMany: 'Demasiados archivos para cualquier formato de esta campaña',
      noCandidates:
        'Esta campaña no habilita ningún formato que pueda elegirse automáticamente',
    },
  },

  editor: {
    titlePlaceholder: 'Título',
    untitled: 'Publicación sin título',
    back: 'Volver a las publicaciones',
    more: 'Más acciones',
    downloadMarkdown: 'Descargar como Markdown',
    delete: 'Eliminar publicación',
    previous: 'Publicación anterior',
    next: 'Publicación siguiente',
    position: '{{position}} de {{total}}',
    tabs: {
      label: 'Sobre esta publicación',
      overview: 'Resumen',
      preview: 'Vista',
      checks: 'Revisión',
      quality: 'Calidad',
      sources: 'Fuentes',
      notes: 'Notas',
      history: 'Historial',
      withWarnings_one: '{{label}}: 1 cosa por revisar',
      withWarnings_other: '{{label}}: {{count}} cosas por revisar',
    },
    settings: {
      platform: 'Plataforma',
      postType: 'Tipo',
      account: 'Cuenta',
      date: 'Publicar',
      publishing: 'Publicación',
      phase: 'Fase',
      noPhase: 'Sin fase',
      format: 'Formato',
      platformChange: 'Cambiar de plataforma',
      platformPick: 'Elegir plataforma',
      platformPickHint:
        'Elige la plataforma en la que se publica: decide los tipos de publicación disponibles y la cuenta que publica.',
      platformNone: 'Esta campaña no tiene plataformas',
      platformDeselect: 'Quitar la plataforma',
      postTypeChange: 'Cambiar el tipo de publicación',
      postTypePick: 'Elegir tipo de publicación',
      postTypePickHint:
        'Elige el tipo de publicación de {{platform}}: fija el formato con el que se publica.',
      postTypeNone: 'Esta campaña no tiene tipos de publicación',
      notConnected: 'Sin conectar',
      accountChange: 'Cambiar la cuenta con la que se publica',
      accountNone: 'Ninguna cuenta conectada',
      accountNoneHint:
        'No hay ninguna cuenta de {{platform}} conectada, así que nada puede publicar esta publicación. Conecta una en los ajustes de plataformas.',
      accountNotRecorded: 'Cuenta sin registrar',
      accountDisconnected: '{{name}}: desconectada',
      accountDisconnectedUnnamed: 'Cuenta desconectada',
      accountGoneHint:
        '{{name}} ya no está conectada a {{platform}}, así que esta publicación no puede salir con ella. Elige otra cuenta.',
      accountGoneHintUnnamed:
        'La cuenta con la que se publica ya no está conectada a {{platform}}. Elige otra.',
      accountPick: 'Elegir cuenta',
      accountPickHint_one:
        'Este espacio de trabajo tiene {{count}} cuenta de {{platform}} conectada: elige con cuál se publica.',
      accountPickHint_other:
        'Este espacio de trabajo tiene {{count}} cuentas de {{platform}} conectadas: elige con cuál se publica.',
      methodChange: 'Cambiar cómo se publica',
      methodNotAllowed:
        'No está permitido para {{platform}} en este espacio de trabajo: cámbialo en los ajustes del espacio de trabajo.',
      methodNotAllowedUnnamed:
        'No está permitido para esta plataforma en este espacio de trabajo: cámbialo en los ajustes del espacio de trabajo.',
      methodNoAccount:
        'No hay ninguna cuenta de {{platform}} conectada: se quedará en un recordatorio.',
      methodNoAccountUnnamed:
        'No hay ninguna cuenta para publicar conectada: se quedará en un recordatorio.',
      methodHint: {
        auto: 'Ogen la publica por ti a la hora programada.',
        manual: 'Ogen te avisa a la hora programada y la publicas tú.',
      },
    },
    overview: {
      publishing: 'Publicación',
      health: 'Estado',
      quality: 'Calidad',
      notes: 'Notas',
      sources: 'Fuentes',
      writing: 'Redacción',
      open: 'Abrir {{tab}}',
      moreChecks_one: 'y {{count}} más',
      moreChecks_other: 'y {{count}} más',
      moreNotes_one: 'y {{count}} nota más',
      moreNotes_other: 'y {{count}} notas más',
      score: 'Puntuación',
      notAssessed: 'Aún sin evaluar',
      note: 'Nota',
      attached: 'Adjuntas',
      sourceCount_one: '{{count}} fuente',
      sourceCount_other: '{{count}} fuentes',
      noSources: 'Sin fuentes',
      notGrounded: 'Sin fundamentar: escrita con conocimiento general',
      problems: {
        platform: 'Elige una plataforma.',
        postType: 'Elige un tipo de publicación.',
        videoUnsupported:
          'Este tipo de publicación necesita vídeo, y la plataforma no lo publica.',
        videoTitle: 'El vídeo necesita un título.',
        titleOver_one: 'El título se pasa en {{count}} carácter.',
        titleOver_other: 'El título se pasa en {{count}} caracteres.',
        copy: 'La publicación necesita texto.',
        copyEmpty: 'Aún no hay texto.',
        lengthOver_one: 'Se pasa de largo en {{count}} carácter.',
        lengthOver_other: 'Se pasa de largo en {{count}} caracteres.',
        needVideo: 'La publicación necesita un vídeo.',
        needImage: 'La publicación necesita una imagen.',
        needFile: 'La publicación necesita un archivo.',
        tooFew_one: 'La publicación necesita {{count}} archivo más.',
        tooFew_other: 'La publicación necesita {{count}} archivos más.',
        tooMany_one: 'Sobra un archivo: la plataforma admite {{max}}.',
        tooMany_other:
          'Sobran {{count}} archivos: la plataforma admite {{max}}.',
        unwanted: 'Este tipo de publicación sale sin archivos.',
        wrongKind_one:
          '{{count}} archivo no puede salir con este tipo de publicación.',
        wrongKind_other:
          '{{count}} archivos no pueden salir con este tipo de publicación.',
        altText_one: '{{count}} imagen no tiene texto alternativo.',
        altText_other: '{{count}} imágenes no tienen texto alternativo.',
      },
    },
    schedule: {
      setDate: 'Fijar la fecha de publicación',
      pickDate: 'Elegir fecha de publicación',
      time: 'Hora de publicación',
      noDateHint:
        'Esta publicación no tiene fecha, así que no se puede programar. Elige una fecha y una hora.',
      pastHint:
        'La fecha de publicación ya ha pasado. Para programarla hace falta una fecha futura: elige otra.',
      unscheduling: 'Desprogramando…',
      noDate: 'Sin fecha de publicación',
      autoAt: 'Se publica sola el {{when}}',
      manualAt: 'Publicación manual: aviso el {{when}}',
      publishedAt: 'Publicada el {{when}}',
      published: 'Publicada',
      failedAt: 'No se pudo publicar: estaba programada para el {{when}}',
      failed: 'No se pudo publicar',
      notPublishedAt: 'Sin publicar: estaba prevista para el {{when}}',
      notPublished: 'Sin publicar',
      plannedAt: 'Prevista para el {{when}}',
      notScheduled: 'Aún sin programar',
      localTime: 'hora local',
    },
    checks: {
      notAssessed: 'Aún sin evaluar.',
      pickPlatform: 'Elige una plataforma',
      pickPostType: 'Elige un tipo de publicación',
      videoUnsupported:
        '{{type}} necesita vídeo, y esta plataforma no lo publica',
      videoTitle: '{{platform}} rechaza los vídeos sin título',
      videoTitleUnnamed: 'Esta plataforma rechaza los vídeos sin título',
      titleLength: 'Longitud del título',
      copy: 'Texto',
      copyNeeded: 'Este tipo de publicación necesita texto',
      copyEmpty: 'Aún no hay texto',
      length: 'Longitud',
      noLimit_one: '{{formatted}} carácter: esta plataforma no tiene límite',
      noLimit_other:
        '{{formatted}} caracteres: esta plataforma no tiene límite',
      need: {
        video: 'Este tipo de publicación necesita un vídeo',
        image: 'Este tipo de publicación necesita una imagen',
        file: 'Este tipo de publicación necesita un archivo',
      },
      needAtLeast: {
        video_one:
          'Este tipo de publicación necesita al menos {{formatted}} vídeo; adjuntos: {{attached}}',
        video_other:
          'Este tipo de publicación necesita al menos {{formatted}} vídeos; adjuntos: {{attached}}',
        image_one:
          'Este tipo de publicación necesita al menos {{formatted}} imagen; adjuntas: {{attached}}',
        image_other:
          'Este tipo de publicación necesita al menos {{formatted}} imágenes; adjuntas: {{attached}}',
        file_one:
          'Este tipo de publicación necesita al menos {{formatted}} archivo; adjuntos: {{attached}}',
        file_other:
          'Este tipo de publicación necesita al menos {{formatted}} archivos; adjuntos: {{attached}}',
      },
      attached: 'Adjuntos: {{n}}',
      noneAttached: 'Sin adjuntos',
      tooManyAttached: 'Adjuntos: {{n}}; esta plataforma admite {{max}}',
      unwanted:
        'Adjuntos: {{n}}, pero este tipo de publicación sale sin archivos',
      mediaType: 'Tipo de archivo',
      wrongKind_one:
        '{{formatted}} adjunto que este tipo de publicación no puede publicar',
      wrongKind_other:
        '{{formatted}} adjuntos que este tipo de publicación no puede publicar',
      mediaRules: 'Reglas de archivos',
      described_one: 'La imagen tiene descripción',
      described_other: 'Las {{formatted}} imágenes tienen descripción',
      altMissingOnly: 'La imagen no tiene texto alternativo',
      altMissing_one:
        '{{formatted}} de {{total}} imágenes no tiene texto alternativo',
      altMissing_other:
        '{{formatted}} de {{total}} imágenes no tienen texto alternativo',
      heading: {
        full: 'Requisitos de {{platform}} · {{postType}}',
        platform: 'Requisitos de {{platform}}',
        generic: 'Requisitos de la plataforma',
      },
      summary: {
        noPlatform: 'Elige una plataforma para ver los requisitos',
        pending: 'Comprobando esta publicación…',
        toFix_one: '{{formatted}} problema por corregir',
        toFix_other: '{{formatted}} problemas por corregir',
        toFixAndLook_one:
          '{{formatted}} problema por corregir, {{more}} por revisar',
        toFixAndLook_other:
          '{{formatted}} problemas por corregir, {{more}} por revisar',
        toLook_one: '{{formatted}} problema por revisar',
        toLook_other: '{{formatted}} problemas por revisar',
        met: 'La publicación cumple los requisitos de la plataforma',
      },
    },
    notFound: 'No se encontró la publicación',
    saveFailed: 'No se pudieron guardar tus cambios',
  },

  hasProblem: 'Esta publicación tiene un problema',
  outsideCampaign: {
    check: 'Campaña',
    platform: 'No es una plataforma de esta campaña',
    postType: 'No es un tipo de publicación de esta campaña',
  },

  /**
   * Adjuntar una imagen de Recursos a una publicación (CON-290).
   */
  media: {
    /** The shut media card's one action. */
    skipped: 'Archivo omitido',
    overCap_one: 'Solo cabe {{formatted}} archivo en este tipo de publicación',
    overCap_other:
      'Solo caben {{formatted}} archivos en este tipo de publicación',
    notUploaded_one: '{{formatted}} archivo no se subió.',
    notUploaded_other: '{{formatted}} archivos no se subieron.',
    add: 'Añadir medios',
    addMore: 'Añadir más',
    fromAssets: {
      tile: 'Desde Recursos',
      title: 'Añadir imágenes desde Recursos',
      scopeCampaign: 'Esta campaña',
      scopeWorkspace: 'Todos los recursos',
      search: 'Buscar imágenes',
      searchLabel: 'Buscar imágenes en Recursos',
      clearSearch: 'Borrar búsqueda',
      room_one: 'Cabe una imagen más en esta publicación.',
      room_other: 'Caben {{count}} imágenes más en esta publicación.',
      error: 'No se pudieron leer los Recursos.',
      emptyCampaign:
        'Esta campaña aún no tiene imágenes. Cambia a Todos los recursos para elegir entre todo el espacio de trabajo.',
      emptyWorkspace: 'Aún no hay imágenes en Recursos.',
      noMatch: 'Ninguna imagen coincide.',
      onPost: 'En esta publicación',
      processing: 'Procesando',
      failed: 'Error',
      add: 'Añadir',
      addCount_one: 'Añadir {{count}} imagen',
      addCount_other: 'Añadir {{count}} imágenes',
      failedToast: 'No se pudo añadir {{title}}',
      errors: {
        locked:
          'Esta publicación está programada o publicada, así que su contenido multimedia ya no puede cambiar.',
        gone: 'Esta imagen ya no está en Recursos.',
        postGone: 'Esta publicación se ha eliminado.',
        noFile: 'Este recurso no tiene una imagen guardada que adjuntar.',
      },
    },
    tile: {
      label: 'Adjunto {{index}} de {{total}}',
      labelMovable:
        'Adjunto {{index}} de {{total}}: Alt+flechas para reordenar',
      pages_one: '{{count}} página',
      pages_other: '{{count}} páginas',
      pagesUnknown: '? páginas',
      video: 'Vídeo',
      noPreview: 'Sin vista previa',
      remove: 'Quitar adjunto',
      pdf: 'PDF · {{size}}',
    },
    /**
     * Descripción accesible de una imagen, que se publica con ella.
     */
    altText: {
      missing: 'Sin texto alternativo',
      edit: 'Editar texto alternativo',
      view: 'Ver texto alternativo',
      title: 'Texto alternativo',
      help: 'Describe lo que muestra la imagen para quienes usan un lector de pantalla. Se publica con la imagen.',
      generatedNote:
        'Ogen escribió esta descripción a partir de la imagen. Se publica tal cual salvo que la cambies; guardarla, aunque no la cambies, evita que se reescriba.',
      placeholder: 'p. ej., Un barista dibuja arte latte en una taza blanca',
      count: '{{length}} / {{limit}} caracteres',
      over: '{{length}} / {{limit}} caracteres — {{over}} de más',
      save: 'Guardar',
      cancel: 'Cancelar',
      close: 'Cerrar',
      saveFailed: 'No se pudo guardar el texto alternativo',
    },
    title: 'Medios',
    unwanted:
      'Este tipo de publicación sale sin archivos. Estos se quedan adjuntos: quítalos o elige un tipo de publicación que los use.',
    videoUnsupported:
      'Este tipo de publicación necesita vídeo, y esta plataforma no lo publica.',
    need: {
      video:
        'Este tipo de publicación necesita un vídeo para poder publicarse.',
      image:
        'Este tipo de publicación necesita una imagen para poder publicarse.',
      file: 'Este tipo de publicación necesita un archivo para poder publicarse.',
    },
    needAtLeast: {
      video_one:
        'Este tipo de publicación necesita al menos {{formatted}} vídeo para poder publicarse.',
      video_other:
        'Este tipo de publicación necesita al menos {{formatted}} vídeos para poder publicarse.',
      image_one:
        'Este tipo de publicación necesita al menos {{formatted}} imagen para poder publicarse.',
      image_other:
        'Este tipo de publicación necesita al menos {{formatted}} imágenes para poder publicarse.',
      file_one:
        'Este tipo de publicación necesita al menos {{formatted}} archivo para poder publicarse.',
      file_other:
        'Este tipo de publicación necesita al menos {{formatted}} archivos para poder publicarse.',
    },
    refused: {
      unsupported: '{{name}}: solo se admiten imágenes, PDF y vídeo',
      pdf: '{{name}}: este tipo de publicación no admite PDF',
      video: '{{name}}: este tipo de publicación no admite vídeo',
      image: '{{name}}: este tipo de publicación no admite imágenes',
      platformVideo: '{{name}}: esta plataforma no publica vídeo',
      videoTooBig: '{{name}} supera el límite de {{size}} para vídeos',
      tooBigFor:
        '{{name}} pesa más de lo que admite esta plataforma ({{size}})',
      tooBig: '{{name}} pesa más de lo que admite esta plataforma',
      videoFormat: '{{name}}: esta plataforma no admite vídeo {{format}}',
      format: '{{name}}: esta plataforma no admite ese formato',
    },
    limits: {
      size: 'hasta {{size}}',
      sizeWithGif: 'hasta {{size}} (GIF hasta {{gif}})',
      perPost: 'máx. {{n}} por publicación',
      longest: 'hasta {{duration}}',
      shortest: 'mínimo {{duration}}',
      hours: '{{n}} h',
      seconds: '{{n}} s',
    },
    uploadFailed: 'No se pudo subir {{name}}',
    removeFailed: 'No se pudo quitar el archivo',
    reorderFailed: 'No se pudieron reordenar los archivos',
  },

  /**
   * Por qué no se pudo publicar una publicación (CON-200).
   */
  failure: {
    noAccount:
      'No hay ninguna cuenta conectada para esta red, así que no había dónde publicarla. Conecta una y vuelve a programarla.',
    chooseAccount:
      'Hay más de una cuenta conectada para esta red y no se eligió ninguna. Elige una y vuelve a programarla.',
    accountGone:
      'La cuenta elegida para esta publicación ya no está conectada. Elige otra y vuelve a programarla.',
    accountMismatch:
      'La cuenta elegida para esta publicación pertenece a otra red. Elige una de esta red y vuelve a programarla.',
    duplicate:
      'Ya se envió un contenido idéntico en las últimas 24 horas, así que el servicio de publicación lo rechazó. Cambia el texto y vuelve a programarla.',
    rejected: 'El servicio de publicación rechazó esta publicación. Respondió:',
    rejectedAlone: 'El servicio de publicación rechazó esta publicación.',
    retryRejected:
      'El servicio de publicación se negó a volver a enviar esta publicación. Respondió:',
    retryRejectedAlone:
      'El servicio de publicación se negó a volver a enviar esta publicación.',
    networkRefused: 'La red rechazó esta publicación al ir a publicarla.',
    partial:
      'Esta publicación solo se publicó en parte, así que figura como fallida.',
    noPlatform:
      'Esta publicación no tenía ninguna red asignada, así que no se pudo publicar.',
    unsupported:
      'En esta red no se puede publicar automáticamente. Publícala a mano.',
    notSetUp:
      'La publicación automática aún no está configurada en este espacio de trabajo.',
    unknown: 'La publicación falló. El servidor respondió:',
    unknownAlone:
      'La publicación falló por un motivo que esta versión de la aplicación no reconoce.',
  },

  sources: {
    attachFailed: {
      title: 'No se ha podido añadir a la publicación',
      body: 'El documento se ha guardado, pero la publicación no lo usa como fuente.',
    },
    detachFailed: {
      title: 'No se ha podido quitar de la publicación',
      body: 'La publicación sigue usando ese documento como fuente.',
    },
    heading: 'Fuentes',
    sectionTitle: 'FUENTES',
    add: 'Añadir una fuente',
    fromBank: 'Elegir del banco de contenido',
    upload: 'Subir archivos',
    webPage: 'Añadir una página web',
    emptyCard:
      'Esta publicación se basa únicamente en el brief de la campaña. Añade los documentos de los que también debería partir: el asistente lee exactamente lo que aparece aquí.',
    emptyRail:
      'Nada todavía — esta publicación se basa únicamente en el brief de la campaña.',
    emptyLocked:
      'Esta publicación se basa únicamente en el brief de la campaña.',
    loading: 'Cargando…',
    unreadable: 'No se puede leer',
    unreadableHint:
      'No se extrajo nada de este documento, así que la recuperación lo omite.',
    reading: 'Leyendo todavía',
    remove: 'Quitar {{title}} de esta publicación',
    picker: {
      title: 'Elegir del banco de contenido',
      explainer:
        'La publicación se basa en lo que elijas aquí, y su asistente también. Todo lo que elijas se añade además a la campaña.',
      search: 'Buscar documentos',
      searchLabel: 'Buscar en el banco de contenido',
      error: 'No se pudo leer el banco de contenido.',
      noMatch: 'Ningún documento coincide',
      empty: 'Todavía no hay nada en el banco de contenido',
      addCount: 'Añadir ({{n}})',
      alreadyAdded: 'Ya añadido',
    },
  },

  locked: {
    scheduled:
      'Esta publicación está programada. Cancela la programación para modificarla.',
    scheduledAt:
      'Programada para {{when}}. Cancela la programación para editarla.',
    published:
      'Esta publicación ya salió — lo que ves es el registro de lo que se publicó.',
  },

  performance: {
    title: 'Analíticas',
    unlinked: {
      body: 'Nada conecta esta publicación con lo que se publicó. Salió a mano, así que no podemos encontrarla en la plataforma ni tenemos cifras suyas. Añadir el enlace conecta las dos — a partir de ahí se mide como cualquier otra.',
      action: 'Añadir enlace',
    },
    waiting: {
      body: 'Las cifras están en camino. Esta publicación ya salió y aún no han vuelto las primeras cifras. Suelen llegar en unas horas; esto se rellenará solo.',
    },
    unavailable: {
      body: 'Las analíticas no están activadas en esta instalación, así que no se recogen cifras de las publicaciones.',
    },
    error: {
      body: 'No se han podido cargar las cifras de esta publicación.',
    },
  },

  quality: {
    bands: {
      strong: 'Buena',
      workable: 'Aceptable',
      weak: 'Floja',
    },
    score: 'Calidad de la publicación {{score}}',
    assess: 'Evaluar la calidad',
    reassess: 'Volver a evaluar',
    assessing: 'Evaluando…',
    neverScored: 'Esta publicación nunca se evaluó.',
    scoringIsForDrafts:
      'La evaluación es para una publicación que todavía puedes cambiar.',

    dimensions: {
      correctness: 'Precisión',
      clarity: 'Claridad',
      engagement: 'Interacción',
      delivery: 'Encaje con el canal',
    },
    outOfTen: '/10',

    summary: {
      upFrom: 'Sube desde <strong>{{score}}</strong> antes de tus cambios',
      downFrom: 'Baja desde <strong>{{score}}</strong> antes de tus cambios',
      sameAs: 'Igual que antes de tus cambios',
      weighsMost: '{{dimension}} es lo que más pesa en este formato.',
    },

    radar: {
      writing: 'El texto',
      channel: 'Encaje con {{platform}}',
      channelGeneric: 'Encaje con el canal',
      scores: '{{scores}}.',
      scoreItem: '{{dimension}} {{score}}',
      lowest: '{{dimension}} es la más baja.',
      corner: '{{dimension}}: {{score}} de 10. Ver por qué.',
      legendNow: 'Esta evaluación',
      legendBefore: 'Antes de tus cambios',
      legendGood: '8+ es buena',
    },

    guide: {
      open: 'Cómo leer el radar',
      title: 'Cómo leer el radar',
      close: 'Cerrar',
      ringsTitle: 'Anillos en 5 y 8',
      ringsBody: 'Por debajo de 5 es floja, de 5 a 7 aceptable, 8+ buena.',
      halvesTitle: 'Dos mitades',
      halvesBody: 'Izquierda: el texto. Derecha: encaje con {{platform}}.',
      halvesBodyGeneric: 'Izquierda: el texto. Derecha: encaje con el canal.',
      linesTitle: 'Continua y discontinua',
      linesBody:
        'La línea continua es esta evaluación. La discontinua, la anterior a tus cambios.',
      cornersTitle: 'Esquinas',
      cornersBody:
        'Nombre, puntuación y cambio desde la última evaluación. Pulsa una para ver su valoración.',
      zoneTitle: 'Borde sombreado',
      zoneBody: 'Aquí caen las puntuaciones de 8 o más.',
    },

    fixFirst: {
      title: 'Corrige primero',
      order: 'Primero lo de mayor impacto',
      none: 'Esta evaluación no tiene sugerencias.',
      edited: 'Editado',
      wholePost: 'Todo el post <muted>· sin marcar en el texto</muted>',
      announce: 'Resaltado en el post: {{span}}',
      announceWhole: 'Esta sugerencia trata del post entero.',
    },

    reasons: {
      title: 'Por qué estas puntuaciones',
    },

    inline: {
      countNoneHigh_one: '{{count}} sugerencia, no prioritaria.',
      countNoneHigh_other: '{{count}} sugerencias, ninguna prioritaria.',
      countAllHigh_one: '{{count}} sugerencia, prioritaria.',
      countAllHigh_other: '{{count}} sugerencias, todas prioritarias.',
      countSomeHigh_one:
        '{{count}} sugerencias, {{high}} de ellas prioritarias.',
      countSomeHigh_other:
        '{{count}} sugerencias, {{high}} de ellas prioritarias.',
      seeAll_one: 'Ver la sugerencia',
      seeAll_other: 'Ver las {{count}} sugerencias',
    },

    title: 'Calidad',
    inlineHeading: 'Calidad del contenido',
    seeBreakdown: 'Ver el desglose completo',
    assessPost: 'Evaluar esta publicación',
    reassessPost: 'Volver a evaluar esta publicación',
    assessingPost: 'Evaluando esta publicación…',
    scored: 'Evaluada',
    scoredAt: 'Evaluada {{when}}',
    scoredCached: 'Evaluada · sin cambios desde la última vez',
    scoredAtCached: 'Evaluada {{when}} · sin cambios desde la última vez',
    captionScoped:
      'Solo se evaluó el texto. Esta publicación lleva contenido multimedia que el modelo no puede ver, así que lo visual no cuenta en la cifra de arriba.',
    runFailed: 'La evaluación no terminó',
    loadFailed: 'No se ha podido cargar la evaluación',
    suggestionCount_one: '{{count}} sugerencia',
    suggestionCount_other: '{{count}} sugerencias',
    severity: {
      high: 'Alta',
      medium: 'Media',
      low: 'Baja',
    },

    trigger: {
      ready: 'Evaluada automáticamente al marcarla como lista',
      version: 'Evaluada automáticamente al guardar una versión',
      scheduled: 'Evaluada automáticamente al programarla',
      published: 'Evaluada automáticamente al publicarla',
    },

    auto: {
      running: {
        ready:
          'Evaluando automáticamente, porque la publicación se marcó como lista.',
        version: 'Evaluando automáticamente, porque se guardó una versión.',
        scheduled:
          'Evaluando automáticamente, porque la publicación se programó.',
        published:
          'Evaluando automáticamente, porque la publicación se publicó.',
      },
      runningGeneric: 'Evaluando automáticamente.',
    },

    stale: {
      badge: 'Puede estar desactualizada',
      content:
        'La publicación ha cambiado desde que se evaluó. Se vuelve a evaluar automáticamente en el siguiente punto de control, o puedes hacerlo ahora.',
      context:
        'El briefing de la campaña, sus recursos o la forma de evaluar han cambiado desde esta evaluación. Esto nunca se vuelve a evaluar automáticamente.',
      both: 'Tanto la publicación como el contexto de su campaña han cambiado desde esta evaluación. Vuelve a evaluarla para ver cómo está ahora.',
      action: 'Volver a evaluar',
    },

    runs: {
      left_one:
        'Te queda {{count}} de {{limit}} revisiones para esta publicación',
      left_other:
        'Te quedan {{count}} de {{limit}} revisiones para esta publicación',
      none_one:
        'Has usado la única revisión que tu plan permite para esta publicación.',
      none_other:
        'Has usado las {{count}} revisiones que tu plan permite para esta publicación.',
      noneFlat:
        'Has usado todas las revisiones que tu plan permite para esta publicación.',
      noneShort: 'Sin revisiones',
      limitTitle: 'No quedan revisiones para esta publicación',
    },

    empty: {
      unavailable: 'La evaluación está desactivada en este espacio de trabajo.',
      unavailableHint:
        'Alguien con permisos de administración puede activarla en los ajustes.',
      goToSettings: 'Ir a los ajustes del espacio de trabajo',
      broke: 'Vaya, algo ha fallado.',
      loadFailed:
        'Ahora mismo no hemos podido obtener la evaluación de esta publicación.',
      tryAgain: 'Reintentar',
      runFailed:
        'La evaluación se detuvo antes de terminar. No se guardó nada, así que puedes volver a ejecutarla sin problema.',
      notScored: 'Esta publicación todavía no se ha evaluado.',
      notScoredHow:
        'Ogen la lee frente al briefing de la campaña y las convenciones del canal, y evalúa la corrección, la claridad, el engagement y la entrega.',
      notScoredAuto:
        'También se evalúa automáticamente cuando la marcas como lista para publicar.',
    },
    steps: {
      validateInput: 'Revisando la publicación',
      buildContext: 'Reuniendo el contexto de la campaña',
      evaluate: 'Puntuando las cuatro dimensiones',
      validateOutput: 'Validando el resultado',
      composeScore: 'Calculando la puntuación global',
      persist: 'Guardando',
    },
    stepsNote:
      'La evaluación usa un modelo pequeño y suele tardar menos de un minuto. Puedes seguir editando: se evalúa la publicación tal como estaba al empezar.',
  },

  versions: {
    create: 'Crear nueva versión',
    restore: 'Restaurar esta versión',
    deleteVersion: 'Eliminar',
    liveDraft: 'Borrador',
    liveDraftTime: 'Sin guardar',
    liveDraftNote: 'Todavía sin instantánea',
    liveSubmitted: 'Texto actual',
    liveSubmittedNote: 'Nunca se guardó una instantánea',
    creator: {
      user: 'Tú',
      assistant: 'Asistente',
      system: 'Ogen',
    },
    systemNote: {
      markedReady: 'Marcada como lista para publicar',
      submitted: 'Enviada para su publicación programada',
      published: 'Publicada',
    },
    title: 'Versiones',
    number: 'Versión {{n}}',
    current: 'Actual',
    currentDraft: 'Borrador actual',
    more: 'Más opciones de la versión {{n}}',
    deleteThis: 'Eliminar versión',
    deleteConfirm:
      '¿Eliminar esta instantánea? La publicación conserva su texto; solo pierdes la posibilidad de volver a esta.',
    view: 'Ver',
    restoreShort: 'Restaurar',
    back: 'Volver a todas las versiones',
    restoreHint:
      'Se guarda como una versión nueva encima: no se sobrescribe nada y puedes volver a donde estás ahora.',
    liveNote: 'La publicación tal como está, todavía sin instantánea',
    empty: 'Aquí todavía no hay texto.',
    notePlaceholder: '¿Qué ha cambiado? (opcional)',
    noteLabel: 'Nota de la versión',
    restoredFrom: 'Restaurada desde la versión {{n}}',
    inNote: 'versión {{n}}',
    saved: 'Versión guardada',
    restored: 'Versión {{n}} restaurada',
    restoredBody:
      'Se guardó como una versión nueva; las anteriores siguen aquí.',
    deleted: 'Versión {{n}} eliminada',
    saveFailed: 'No se pudo guardar una versión',
    restoreFailed: 'No se pudo restaurar la versión',
    deleteFailed: 'No se pudo eliminar la versión',
  },

  firstComment: {
    heading: 'Primer comentario',
    helper:
      'Ideal para enlaces: LinkedIn e Instagram favorecen las publicaciones sin enlaces en el texto.',
    add: 'Añadir primer comentario',
    remove: 'Quitar',
    fieldLabel: 'Primer comentario',
    placeholder: 'Un enlace, una fuente o el resto de la historia',
    delayLabel: 'Publicarlo',
    delay: {
      now: 'De inmediato, con la publicación',
      minutes_one: '{{count}} min después de publicar',
      minutes_other: '{{count}} min después de publicar',
    },
    accountNote:
      'Ogen lo publica desde la cuenta con la que sale esta publicación.',
    target: '{{platform}} ({{type}})',
    unsupported:
      '{{target}} no admite un primer comentario, así que esta publicación no puede salir con uno. Quítalo o elige otra plataforma u otro tipo de publicación.',
    check: {
      label: 'Primer comentario',
      unsupported: 'No disponible en {{target}}',
      within: '{{length}} / {{limit}} caracteres',
      over: '{{length}} / {{limit}} caracteres: {{over}} de más',
    },
    blocker: {
      over: 'Acorta el primer comentario a {{limit}} caracteres',
      unsupported: 'Quita el primer comentario: {{target}} no lo admite',
    },
    timing: {
      withPost: 'Con la publicación',
      after_one: '{{count}} min después de publicar',
      after_other: '{{count}} min después de publicar',
    },
    status: {
      withPost: 'Sale con la publicación',
      afterPublish_one: 'Se publica ~{{count}} min después',
      afterPublish_other: 'Se publica ~{{count}} min después',
      postingIn_one: 'Se publica en ~{{count}} min',
      postingIn_other: 'Se publica en ~{{count}} min',
      postingNow: 'Publicándose ahora',
      delegated: 'Enviado con la publicación',
      posted: 'Publicado · {{at}}',
      postedUndated: 'Publicado',
      failed: 'No publicado: {{error}}',
      failedPermission:
        'No publicado: la cuenta no tiene permiso para comentar.',
      failedUnexplained: 'No publicado',
      reconnect: 'Volver a conectar la cuenta',
      skipped: 'No publicado: la publicación no salió',
    },
  },

  splitThread: {
    label: 'Demasiado largo para una publicación',
    over: '<figure>{{count}}</figure> caracteres, escrito para un formato más largo. Una publicación en {{platform}} admite {{limit}}.',
    split: 'Dividir en un hilo',
    rewrite: 'Reescribir como hilo',
    makes_one:
      'Al dividirlo se conservan todas las palabras y queda {{formatted}} publicación. Puedes mover o quitar cualquier corte.',
    makes_other:
      'Al dividirlo se conservan todas las palabras y quedan {{formatted}} publicaciones. Puedes mover o quitar cualquier corte.',
    keepsWords:
      'Al dividirlo se conservan todas las palabras. Puedes mover o quitar cualquier corte.',
    tooLong:
      'Serían más de {{max}} publicaciones, así que solo cabe una reescritura.',
    done_one: 'Dividido en {{formatted}} publicación por párrafos y frases.',
    done_other:
      'Dividido en {{formatted}} publicaciones por párrafos y frases.',
    mediaStays_one: 'La imagen se queda en la publicación 1.',
    mediaStays_other:
      'Las {{formatted}} imágenes se quedan en la publicación 1.',
    undo: 'Deshacer',
    undone: 'De nuevo una sola publicación.',
    undoFailed: 'No se pudo deshacer la división',
    failed: 'No se pudo dividir en un hilo. Inténtalo de nuevo.',
    changed: 'La publicación cambió mientras se dividía. Inténtalo de nuevo.',
    instruction: 'Reescribe esto como un hilo',
  },

  duplicate: {
    action: 'Duplicar como borrador',
    pending: 'Duplicando…',
    success: 'Borrador creado',
    error: 'No se pudo duplicar la publicación. Inténtalo de nuevo.',
    titleSuffix: '{{title}} (copia)',
    tooLong:
      'Son más de {{max}} publicaciones, demasiado para un hilo, así que no se copió.',
  },

  adaptations: {
    strip: {
      label: 'Plataformas de esta publicación',
      adapt: 'Adaptar',
      tabLabel: '{{platform}}, {{type}}, {{status}}',
      tabLabelOriginal: '{{platform}}, {{type}}, {{status}}, original',
      platforms_one: '{{formatted}} plataforma',
      platforms_other: '{{formatted}} plataformas',
      stepHint: 'Publicación siguiente o anterior',
      behind: 'desactualizada respecto al original',
    },
    adaptedFrom: 'Adaptada del original de <link>{{platform}}</link>',
    section: {
      title_one: 'En {{formatted}} plataforma',
      title_other: 'En {{formatted}} plataformas',
      thisPost: 'Esta publicación',
      noDate: 'Sin fecha',
      kind: '{{platform}} · {{type}}',
      threadPosts_one: '{{formatted}} publicación',
      threadPosts_other: '{{formatted}} publicaciones',
      typeWithPosts: '{{type}} · {{posts}}',
      adapt: 'Adaptar a otra plataforma',
      link: 'Vincular una publicación',
      more: 'Más para la publicación de {{platform}}',
    },
    menu: {
      makeOriginal: 'Convertir en el original',
      unlinkAdaptation: 'Desvincular del original',
      unlinkOriginal: 'Desvincular de sus adaptaciones',
    },
    madeOriginal: 'Ahora es el original',
    unlink: {
      title: '¿Desvincular esta publicación?',
      body: 'Queda como publicación independiente; no cambia nada en ella.',
      handover: 'La publicación de {{platform}} pasa a ser el original.',
      confirm: 'Desvincular',
    },
    behind: {
      title: 'El original cambió después de adaptar esta',
      scheduledTitle: 'El original cambió después de programar esta',
      scheduledBody: 'Desprográmala para trasladar el cambio.',
      bodyYou:
        'Editaste la publicación de {{platform}} el {{date}}. {{this}} todavía dice lo anterior.',
      bodyYouWhat:
        'Editaste la publicación de {{platform}} el {{date}}: {{what}}. {{this}} todavía dice lo anterior.',
      bodyMember:
        '{{name}} editó la publicación de {{platform}} el {{date}}. {{this}} todavía dice lo anterior.',
      bodyMemberWhat:
        '{{name}} editó la publicación de {{platform}} el {{date}}: {{what}}. {{this}} todavía dice lo anterior.',
      bodyNobody:
        'La publicación de {{platform}} se editó el {{date}}. {{this}} todavía dice lo anterior.',
      bodyNobodyWhat:
        'La publicación de {{platform}} se editó el {{date}}: {{what}}. {{this}} todavía dice lo anterior.',
      what: {
        added: 'el {{ordinal}} párrafo es nuevo',
        changed: 'el {{ordinal}} párrafo cambió',
        addedAt: 'el párrafo {{n}} es nuevo',
        changedAt: 'el párrafo {{n}} cambió',
        removed: 'se eliminó un párrafo',
        many_one: 'cambió {{formatted}} párrafo',
        many_other: 'cambiaron {{formatted}} párrafos',
      },
      ordinal: {
        first: 'primer',
        second: 'segundo',
        third: 'tercer',
        fourth: 'cuarto',
        fifth: 'quinto',
      },
      this: {
        thread: 'Este hilo de {{platform}}',
        carousel: 'Este carrusel de {{platform}}',
        'text-post': 'Esta publicación de texto de {{platform}}',
        'image-post': 'Esta publicación con imagen de {{platform}}',
        'link-post': 'Esta publicación con enlace de {{platform}}',
        video: 'Este vídeo de {{platform}}',
        reel: 'Este reel de {{platform}}',
        short: 'Este short de {{platform}}',
        story: 'Esta historia de {{platform}}',
        album: 'Este álbum de {{platform}}',
        article: 'Este artículo de {{platform}}',
        post: 'Esta publicación de {{platform}}',
      },
      carry: 'Trasladar el cambio',
      carrying: 'Trasladando…',
      carried: 'Trasladado. Comprueba que se lee bien.',
      undo: 'Deshacer',
      show: 'Ver qué cambió',
      diffTitle: 'En el original desde que se adaptó esta',
      diffFailed: 'No se pudieron cargar los cambios.',
      retry: 'Reintentar',
      keep: 'Dejarla como está',
      kept: 'Se queda como está',
      wentOut:
        'Se publicó mientras tanto; las publicaciones publicadas se dejan como están.',
    },
    adapt: {
      button: 'Adaptar',
      header: 'Adaptar en un borrador nuevo',
      several: 'Varias plataformas…',
      unlinked: 'Duplicar sin vincular',
      already: 'Ya adaptada',
      created: 'Adaptación creada',
      toPinterest: 'Adaptar a Pinterest',
    },
    dialog: {
      title: 'Adaptar a otras plataformas',
      subtitle:
        'Desde el original de {{platform}}, «{{title}}». Cada publicación nueva es un borrador adaptado de él.',
      accounts: 'Cuentas',
      how: 'Cómo',
      when: 'Cuándo',
      account: '{{platform}} · {{account}}',
      typeFor: 'Tipo para {{platform}} · {{account}}',
      resolvesTo: 'Saldrá como {{type}}',
      rewrite: 'Escribir cada una para su plataforma',
      rewriteHint:
        'El asistente adapta la longitud, el tono y el formato, y divide los hilos. Usa créditos de IA.',
      copy: 'Copiar el texto tal cual',
      copyHint:
        'Lo divide en un hilo donde la plataforma lo necesita, como hace hoy Duplicar.',
      emptyBody: 'Todavía no hay de qué escribir',
      spread: 'Repartir después del original',
      spreadLine: '{{from}} → {{to}}',
      spreadPending: 'Una al día después del original',
      sameTime: 'A la misma hora que el original',
      unscheduled: 'Dejar sin programar',
      noDate: 'El original aún no tiene fecha',
      create_one: 'Crear {{formatted}} borrador',
      create_other: 'Crear {{formatted}} borradores',
      writing_one: 'Escribiendo {{formatted}} borrador…',
      writing_other: 'Escribiendo {{formatted}} borradores…',
      copying: 'Copiando…',
      done_one: '{{formatted}} borrador creado',
      done_other: '{{formatted}} borradores creados',
      retry_one: 'Reintentar {{formatted}}',
      retry_other: 'Reintentar {{formatted}}',
      created: 'Creada',
      open: 'Abrir',
      max: 'Hasta 8 a la vez',
      none: 'Todas las cuentas conectadas en las plataformas de esta campaña ya tienen una adaptación.',
      noneLink: 'Ajustes › Plataformas',
      failed: {
        account_already_in_piece: 'Ya adaptada',
        usage_limit_exceeded: 'Límite de gasto en IA alcanzado',
        writer_failed: 'No se pudo escribir esta',
        timeout: 'Tardó demasiado',
        internal: 'Algo salió mal',
        account_unavailable: 'Vuelve a conectar esta cuenta primero',
        invalid_platform: 'No disponible para esta campaña',
        invalid_post_type: 'No disponible para esta campaña',
      },
    },
    link: {
      title: 'Vincular una publicación',
      subtitle:
        'Para una publicación escrita por separado con el mismo mensaje. Pasa a ser una adaptación de esta; no cambia nada en ella.',
      subtitleAdaptation:
        'Para una publicación escrita por separado con el mismo mensaje. Pasa a ser una adaptación del original de {{platform}}; no cambia nada en ella.',
      search: 'Buscar publicaciones en {{campaign}}',
      suggested: 'Parece el mismo mensaje',
      others: 'Otras publicaciones',
      reason: {
        same_idea: 'misma idea',
        same_title: 'mismo título',
        similar_title: 'título parecido',
        similar_opening: 'inicio parecido',
      },
      inOther:
        'Ya es una adaptación de otra publicación. Desvincúlala allí primero.',
      hasOwn: 'Ya tiene sus propias adaptaciones.',
      button_one: 'Vincular {{formatted}} publicación',
      button_other: 'Vincular {{formatted}} publicaciones',
      done_one: '{{formatted}} publicación vinculada',
      done_other: '{{formatted}} publicaciones vinculadas',
      empty: 'Todavía no hay otras publicaciones en esta campaña.',
      noMatch: 'Ninguna publicación coincide con «{{query}}».',
      differentCampaign:
        'Solo se pueden vincular publicaciones de esta campaña.',
      inAnother:
        'Esa publicación ya es una adaptación de otra. Desvincúlala allí primero.',
    },
    errors: {
      gone: 'Esa publicación ya no existe.',
      limitAdapt:
        'Tu espacio de trabajo ha llegado a su límite de gasto en IA, así que Ogen no puede escribirlas ahora. Copia el texto tal cual.',
      limitCarry:
        'Tu espacio de trabajo ha llegado a su límite de gasto en IA, así que Ogen no puede trasladar el cambio ahora.',
      noTargets: 'Elige al menos una cuenta.',
      makeOriginal: 'No se pudo convertir en el original. Inténtalo de nuevo.',
      unlink: 'No se pudo desvincular la publicación. Inténtalo de nuevo.',
      link: 'No se pudieron vincular las publicaciones. Inténtalo de nuevo.',
      adapt: 'No se pudo adaptar la publicación. Inténtalo de nuevo.',
      carry: 'No se pudo trasladar el cambio. Inténtalo de nuevo.',
      keep: 'No se pudo dejar como está. Inténtalo de nuevo.',
    },
  },

  notes: {
    heading: 'Notas',
    add: 'Añadir nota',
    save: 'Guardar',
    cancel: 'Cancelar',
    delete: 'Eliminar',
    edit: 'Editar la nota',

    titlePlaceholder: 'Título (opcional)',
    titleLabel: 'Título de la nota',
    bodyPlaceholder: '¿Qué debería recordar esta publicación?',
    bodyLabel: 'Nota',

    deleteConfirm: '¿Eliminar esta nota? No se podrá recuperar.',

    loadError:
      'No se pudieron cargar las notas. Vuelve a cargar la página para intentarlo de nuevo.',

    origin: {
      assistant: 'Escrita por el asistente de publicaciones',
      generated: 'Capturada cuando se generó esta publicación',
    },

    type: {
      note: 'Nota',
      draftThesis: 'Tesis del borrador',
      imagePrompt: 'Prompt de imagen',
    },
    added: 'Nota añadida',
    deleted: 'Nota eliminada',
    addFailed: 'No se pudo añadir la nota',
    saveFailed: 'No se pudo guardar la nota',
    deleteFailed: 'No se pudo eliminar la nota',
  },
}
