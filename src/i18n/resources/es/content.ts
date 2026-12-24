import type { Translation } from '../en'

export const content: Translation['content'] = {
  figmaOrigin: {
    chip: 'Desde Figma',
  },
  page: {
    title: 'Recursos',
    add: {
      button: 'Añadir contenido',
      note: 'Escribir una nota',
      upload: 'Subir archivo',
      webPage: 'Añadir una página web',
    },
    openedForSource:
      'Abierto por el asistente — la petición espera a que se lea un archivo.',
    bank: 'el banco de contenido',
    loadFailed: 'No se ha podido cargar el banco de contenido',
    loadFailedCampaign: 'No se ha podido cargar el contenido de esta campaña',
    reading: {
      title: 'Leyendo esa página',
      body: 'Aparece en la lista de abajo y se completa cuando termina la lectura.',
    },
    rereading: {
      title: 'Volviendo a leer esa página',
      body: 'Su contenido se sustituirá por la versión actual de la página.',
    },
    back: 'Volver',
  },

  kinds: {
    text_one: 'archivo de texto',
    text_other: 'archivos de texto',
    page_one: 'página web',
    page_other: 'páginas web',
    pdf_one: 'PDF',
    pdf_other: 'PDF',
    document_one: 'documento',
    document_other: 'documentos',
    image_one: 'imagen',
    image_other: 'imágenes',
    audio_one: 'grabación',
    audio_other: 'grabaciones',
    waiting: '{{count}} aún en lectura',
    unreadable: '{{count}} no se pudieron leer',
  },

  unsupported: {
    title: 'Esto no es un documento',
    body: 'Esta versión de la aplicación no sabe mostrar este tipo de recurso. No se ha cambiado nada: sigue aquí, y una versión más reciente lo abrirá.',
  },

  titlePlaceholder: 'Título',
  titleLabel: 'Título',

  extent: {
    words_one: '{{formatted}} palabra',
    words_other: '{{formatted}} palabras',
    pages_one: '{{count}} página',
    pages_other: '{{count}} páginas',
    waiting: 'Aún sin leer',
    nothing: 'No se extrajo nada',
    noDescription: 'Sin descripción',
  },

  list: {
    empty: {
      campaign: {
        title: 'Esta campaña escribe solo a partir de su brief',
        subtitle:
          'Añade los documentos que también debería leer: posicionamiento, transcripciones, un tono de voz, el informe del último trimestre.',
      },
      bank: {
        title: 'No hay nada archivado fuera de una campaña',
        subtitle:
          'Los documentos que se añaden aquí no pertenecen a ninguna campaña: una campaña solo lee lo que está en su propia página de contenido.',
      },
    },
    start: {
      addWebPage: 'Añadir una página web',
      upload: 'Subir archivos',
      write: 'Escribir una nota',
    },
    label: 'Documentos',
    untitled: 'Sin título',
    selectRow: 'Seleccionar {{title}}',
    selectGroup: 'Seleccionar todo en {{group}}',
    justNow: 'ahora mismo',
    minutes_one: '{{count}} min',
    minutes_other: '{{count}} min',
    publishedAgo: 'publicado {{when}}',
    addedAgo: 'añadido {{when}}',
    reading: 'Leyéndolo…',
    failed: 'No se pudo leer',
    failedNext: 'Vuelve a subirlo o elimínalo.',
    noIdeas: 'No ha salido ninguna idea',
    ideasOff: 'Ideas desactivadas',
    analyseAgain: 'Analizar de nuevo',
    uploading: 'Subiendo, {{progress}} %',
    retryUpload: 'Volver a subir {{name}}',
    dismissUpload: 'Descartar {{name}}',
    ideasWaiting_one: '{{formatted}} idea →',
    ideasWaiting_other: '{{formatted}} ideas →',
    fold: 'Plegar {{group}}',
    unfold: 'Desplegar {{group}}',
    otherIdeasLoading: 'Cargando las ideas…',
    otherIdeasNone: 'No hay ideas de esta lectura.',
    fitScore: 'Encaje {{score}} de 100',
    fitUnscored: 'Sin puntuar',
    ideaVerdict: {
      waiting: 'Sobre la mesa',
      yes: 'En marcha',
      later: 'En el cajón',
      no: 'Apartada',
    },
    band: {
      created: {
        '1d': 'Hoy',
        '7d': 'Última semana',
        '30d': 'Último mes',
        earlier: 'Antes',
      },
    },
    status: {
      partial: 'Parcial: no se leyó todo',
      partialPage: 'Parcial: la página se cortó',
      partialAudio: 'Parcial: no se transcribió todo',
    },
    verdict: {
      waiting_one: '{{count}} sobre la mesa',
      waiting_other: '{{count}} sobre la mesa',
      yes_one: '{{count}} en marcha',
      yes_other: '{{count}} en marcha',
      later_one: '{{count}} en el cajón',
      later_other: '{{count}} en el cajón',
      no_one: '{{count}} apartada',
      no_other: '{{count}} apartadas',
    },
    kind: {
      pdf: 'PDF',
      document: 'Documento',
      spreadsheet: 'Hoja de cálculo',
      csv: 'CSV',
      web: 'Página web',
      presentation: 'Presentación',
      audio: 'Grabación',
      image: 'Imagen',
      note: 'Nota',
    },
  },
  filter: {
    status: {
      partial: 'Parcial',
      failed: 'Fallido',
      pending: 'Procesando',
      ready: 'Listo',
    },
    ideas: {
      undecided: 'Sobre la mesa',
      yes: 'En marcha',
      later: 'En el cajón',
      no: 'Apartadas',
      none: 'Sin ideas',
      unread: 'Aún sin leer',
    },
    updated: {
      today: 'Hoy',
      week: 'Últimos 7 días',
      days30: 'Últimos 30 días',
      month: 'Este mes',
      custom: 'Intervalo personalizado…',
      date: 'Una fecha…',
      from: 'Desde',
      to: 'Hasta',
      on: 'Antes de',
      apply: 'Aplicar',
    },
    noCampaign: 'Sin campaña',
    noTags: 'Sin etiquetas',
    unknownCampaign: 'Una campaña eliminada',
    unknownTag: 'Una etiqueta eliminada',
    count_one: '{{shown}} de {{total}}',
    count_other: '{{shown}} de {{total}}',
    textTooShort_one: 'Escribe al menos {{count}} carácter',
    textTooShort_other: 'Escribe al menos {{count}} caracteres',
    nothingMatches: 'Nada coincide',
    matchAt: '{{place}} ·',
    loadingMore: 'Cargando más…',
    loadFailed:
      'No se han podido cargar estos recursos. Prueba a quitar un filtro.',
    moreFailed: 'No se han podido cargar más recursos.',
    retry: 'Reintentar',
    keys: {
      move: 'mover',
      pick: 'elegir',
      close: 'cerrar',
      escape: 'esc',
    },
    empty: {
      title: 'Ningún recurso coincide con estos filtros',
      removing_one: 'Si quitas «{{filter}}» se mostraría {{formatted}}.',
      removing_other: 'Si quitas «{{filter}}» se mostrarían {{formatted}}.',
      remove: 'Quitar «{{filter}}»',
      clearAll: 'Quitar todos los filtros',
    },
  },
  sentence: {
    clause: {
      kind: '<v>{{values}}</v>',
      kind_not: 'que no son <v>{{values}}</v>',
      campaign: 'en <v>{{values}}</v>',
      campaign_not: 'fuera de <v>{{values}}</v>',
      tag: 'etiquetados <v>{{values}}</v>',
      tag_none: '<v>sin etiquetas</v>',
      tag_not: 'no etiquetados <v>{{values}}</v>',
      title: 'con <v>{{values}}</v> en el título',
      title_not: 'sin <v>{{values}}</v> en el título',
      status: '<v>{{values}}</v>',
      status_not: 'no <v>{{values}}</v>',
      updated: 'actualizados <v>{{values}}</v>',
      updated_range: 'actualizados <v>entre el {{from}} y el {{to}}</v>',
      updated_not: 'actualizados <v>antes del {{values}}</v>',
      ideas: 'con ideas <v>{{values}}</v>',
      ideas_none: '<v>sin ideas</v>',
      ideas_unread: '<v>aún sin analizar</v>',
      ideas_not: 'sin ideas <v>{{values}}</v>',
      text: 'que mencionan <v>«{{values}}»</v>',
    },
    quoted: '«{{text}}»',
    kind: {
      pdf: 'PDF',
      web: 'páginas web',
      audio: 'grabaciones',
      note: 'notas',
      image: 'imágenes',
      document: 'documentos',
      spreadsheet: 'hojas de cálculo',
      csv: 'CSV',
      presentation: 'presentaciones',
    },
    status: {
      partial: 'leídos solo en parte',
      pending: 'aún en lectura',
      failed: 'que no se pudieron leer',
      ready: 'listos',
    },
    ideas: {
      undecided: 'sobre la mesa',
      yes: 'en marcha',
      later: 'en el cajón',
      no: 'apartadas',
      none: 'ninguna',
      unread: 'aún sin analizar',
    },
    updated: {
      today: 'hoy',
      week: 'en los últimos 7 días',
      days30: 'en los últimos 30 días',
      month: 'este mes',
    },
    noCampaign: 'ninguna campaña',
    question: {
      kind: 'Recursos que son…',
      campaign: 'Recursos archivados en…',
      tag: 'Recursos etiquetados…',
      title: 'Recursos con, en el título…',
      status: 'Recursos que están…',
      updated: 'Recursos actualizados…',
      ideas: 'Recursos con ideas…',
      text: 'Recursos que mencionan…',
    },
    include: {
      kind: 'son',
      campaign: 'en',
      tag: 'etiquetados',
      title: 'con',
      status: 'están',
      updated: 'en',
      ideas: 'con',
    },
    exclude: {
      kind: 'no son',
      campaign: 'fuera de',
      tag: 'no etiquetados',
      title: 'sin',
      status: 'no están',
      updated: 'antes',
      ideas: 'sin',
    },
    find: {
      kind: 'Buscar un tipo',
      campaign: 'Buscar una campaña',
      tag: 'Buscar una etiqueta',
    },
    textPlaceholder: {
      title: 'Palabras del título, separadas por comas',
      text: 'Palabras dentro de los documentos',
    },
    starter: {
      kind: 'que son…',
      campaign: 'en una campaña…',
      tag: 'etiquetados…',
      title: 'con «…» en el título',
      status: 'leídos…',
      updated: 'actualizados…',
      ideas: 'con ideas…',
    },
    starterHint: {
      kind: 'PDF, páginas web',
      status: 'en parte, aún no',
      updated: 'últimos 7 días',
      ideas: 'sobre la mesa, en marcha',
    },
    assets_one: '{{formatted}} recurso',
    assets_other: '{{formatted}} recursos',
  },

  ingest: {
    readingTitle: 'Leyendo este archivo',
    readingBody:
      'Esto ocurre en segundo plano y puede tardar unos minutos. Puedes salir: se completará aquí solo, y la campaña podrá usarlo en cuanto lo haga.',
    failedTitle: 'No hemos podido leer este archivo',
    failedUnstated:
      'El servidor no ha dicho por qué. Elimínalo y vuelve a subirlo, o prueba con otra copia del archivo.',
  },

  extracted: {
    readOnly:
      'Este es el texto leído del archivo, en las secciones que cita el asistente. No se puede editar aquí: sube una versión nueva para cambiarlo.',
    partial:
      'Solo se ha podido leer una parte de este archivo. El resto no se puede buscar.',
    empty:
      'No se ha podido leer nada de este archivo; puede que solo contenga imágenes.',
    loadFailed:
      'No se ha podido cargar el texto de este archivo. Prueba a recargar la página.',
    shown: 'Se muestran {{shown}} de {{total}} secciones',
    more: 'Mostrar más',
    page: 'Página {{page}}',
    pages: 'Páginas {{from}}–{{to}}',
  },

  audio: {
    transcript: 'Transcripción',
    playFrom: 'Reproducir desde {{time}}',
    normalizing: 'Preparando la grabación…',
    progress: 'Transcritas {{done}} de {{total}} partes',
    partial: 'Algunas partes de la grabación no se pudieron transcribir.',
    empty: 'No se ha encontrado voz en esta grabación.',
    loadFailed:
      'No se ha podido cargar la transcripción. Prueba a recargar la página.',
    missing: 'Esta grabación no se guardó, así que no hay nada que reproducir.',
    retry_one: 'Reintentar la parte fallida',
    retry_other: 'Reintentar las {{count}} partes fallidas',
    reextract: 'Transcribir de nuevo',
  },

  locked: {
    title: 'El texto de este archivo no se puede editar',
    body: 'Se leyó del archivo subido. Sube una versión nueva para cambiarlo.',
  },

  image: {
    altLabel: 'Texto alternativo',
    altPlaceholder: 'Una persona en un taller sosteniendo un implante dental',
    altHelp:
      'Lo que se le dice de la imagen a quien no puede verla. Acompaña a la imagen cuando esta pasa a una publicación.',
    altCount_one: 'Queda {{count}} carácter',
    altCount_other: 'Quedan {{count}} caracteres',
    descriptionLabel: 'Descripción',
    descriptionPlaceholder:
      'Qué hay en esta imagen y para qué sirve: las palabras con las que debería encontrarse.',
    descriptionHelp:
      'No se muestra a nadie. Es lo que consulta el asistente cuando busca una imagen que usar.',
    tagsLabel: 'Etiquetas',
    tagsPlaceholder: 'Añade una etiqueta…',
    tagsHelp: 'Cómo vuelves a encontrar esta imagen en la lista.',
    missing: 'Esta imagen no se guardó, así que no hay nada que mostrar.',
    animated: 'Animada',
    altGenerated:
      'Escrito automáticamente a partir de la imagen. Edítalo para hacerlo tuyo: al volver a leer la imagen se conserva lo que escribas.',
    altRegenerate: 'Escribir uno nuevo',
    failedTitle: 'Esta imagen no se procesó',
    partialTitle: 'Esta imagen solo se procesó en parte',
    partial:
      'La imagen se describió, pero no se pudo leer todo el texto que contiene.',
    reextract: 'Volver a leer',
    undrawable:
      'El formato de esta imagen no se puede mostrar en un navegador y no se creó una copia visible.',
  },

  selection: {
    count_one: '{{count}} seleccionado',
    count_other: '{{count}} seleccionados',
    delete: 'Eliminar',
    selectPage: 'Seleccionar los documentos que se muestran',
    selectAll_one: 'Seleccionar el documento',
    selectAll_other: 'Seleccionar los {{formatted}} documentos',
    allSelected_one: 'El documento está seleccionado',
    allSelected_other: 'Los {{formatted}} documentos están seleccionados',
    elsewhere_one: '{{formatted}} más seleccionado en otro sitio',
    elsewhere_other: '{{formatted}} más seleccionados en otro sitio',
    clearAll: 'Quitar la selección',
    failed: 'No se han podido seleccionar todas las coincidencias',
  },

  view: {
    undecided_one:
      '<ideas>{{formatted}} idea</ideas> de {{documents}} está sobre la mesa.',
    undecided_other:
      '<ideas>{{formatted}} ideas</ideas> de {{documents}} están sobre la mesa.',
    documents_one: '{{formatted}} documento',
    documents_other: '{{formatted}} documentos',
    groupBy: 'Agrupar por',
    groupByHeading: 'Agrupar por',
    sortBy: 'Ordenar',
    group: {
      created: 'Fecha de alta',
      campaign: 'Campaña',
      tag: 'Etiqueta',
      kind: 'Tipo',
      none: 'Sin agrupar',
    },
    groupHint: {
      tag: 'una vez por etiqueta',
    },
    sort: {
      updatedNewest: 'Actualizados hace poco',
      updatedOldest: 'Actualizados hace más tiempo',
      addedNewest: 'Más recientes primero',
      addedOldest: 'Más antiguos primero',
      titleAsc: 'Título A–Z',
      titleDesc: 'Título Z–A',
      relevance: 'Mejor coincidencia',
    },
  },

  delete: {
    titleNamed: '¿Eliminar «{{title}}»?',
    title_one: '¿Eliminar este documento?',
    title_other: '¿Eliminar {{count}} documentos?',
    bodyCampaign_one:
      'Este documento se eliminará de forma permanente y esta campaña dejará de escribir a partir de él. Esto no se puede deshacer.',
    bodyCampaign_other:
      'Estos documentos se eliminarán de forma permanente y esta campaña dejará de escribir a partir de ellos. Esto no se puede deshacer.',
    bodyBank_one:
      'Este documento se eliminará de forma permanente y cualquier campaña que lo use dejará de escribir a partir de él. Esto no se puede deshacer.',
    bodyBank_other:
      'Estos documentos se eliminarán de forma permanente y cualquier campaña que los use dejará de escribir a partir de ellos. Esto no se puede deshacer.',
    keep_one: 'Conservar documento',
    keep_other: 'Conservar documentos',
    confirm_one: 'Eliminar documento',
    confirm_other: 'Eliminar {{count}} documentos',
    done_one: '{{count}} documento eliminado',
    done_other: '{{count}} documentos eliminados',
    failed_one: 'No se ha podido eliminar {{count}} documento',
    failed_other: 'No se han podido eliminar {{count}} documentos',
  },

  tagging: {
    failed: 'No se han podido etiquetar esos documentos',
    action: 'Etiquetar',
    title_one: 'Etiquetar este documento',
    title_other: 'Etiquetar {{count}} documentos',
    addLabel: 'Añadir etiquetas',
    addPlaceholder: 'Añade una etiqueta…',
    addHelp:
      'Todos los documentos seleccionados las reciben. Los que ya tienen una etiqueta se quedan como están.',
    removeLabel: 'Quitar etiquetas',
    removeHelp:
      'Haz clic en una etiqueta para quitarla de los documentos que la llevan.',
    removeNone: 'Nada de esta selección tiene etiquetas todavía.',
    onCount: 'en {{count}} de {{total}}',
    cancel: 'Cancelar',
    submit: 'Aplicar',
    done_one: '{{count}} documento actualizado',
    done_other: '{{count}} documentos actualizados',
  },
  updateFailed: 'No se ha podido actualizar el recurso',
  webPage: {
    body: {
      campaign:
        'Leemos la página y guardamos aquí su texto y sus imágenes como un documento, para que esta campaña pueda escribir a partir de él. Si envías una página que ya guardaste, se sustituye por la versión actual.',
      bank: 'Leemos la página y guardamos aquí su texto y sus imágenes como un documento, archivado con el resto de tus documentos. Si envías una página que ya guardaste, se sustituye por la versión actual.',
      post: 'Leemos la página y guardamos aquí su texto y sus imágenes como un documento, para que esta publicación pueda escribirse a partir de él. Si envías una página que ya guardaste, se sustituye por la versión actual.',
    },
    addressLabel: 'Dirección de la página',
    addressPlaceholder: 'https://example.com/articulo',
    submit: 'Añadir página',
    problem: {
      empty: 'Pega primero un enlace.',
      invalid: 'Eso no parece una dirección web.',
      scheme: 'Solo se pueden leer enlaces http y https.',
    },
  },
  scrape: {
    readingTitle: 'Leyendo {{page}}',
    readingBody:
      'Tarda hasta un minuto. Puedes irte: la página se completa aquí por sí sola, y la campaña puede usarla en cuanto lo haga.',
    failedTitle: 'No hemos podido leer esta página',
    failedBody:
      '{{page}} ya no existe o no deja entrar a un lector. Inténtalo de nuevo, o elimina esto y pega otro enlace.',
  },
  readPage: {
    notConfigured:
      'La lectura de páginas web aún no está activada en este espacio.',
    failed: 'No se ha podido leer esa página',
  },
}
