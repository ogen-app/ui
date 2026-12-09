import type { Translation } from '../en'

export const pinterest: Translation['pinterest'] = {
  connect: {
    title: 'Elige un tablero predeterminado',
    legend: 'Tableros de @{{handle}}',
    legendNoHandle: 'Tus tableros de Pinterest',
    body: 'Pinterest pide un tablero al conectar. Los pines van ahí salvo que una publicación elija otro. Puedes cambiarlo después en Ajustes de plataformas.',
    submit: 'Conectar Pinterest',
    public: 'Público',
    secret: 'Secreto',
    secretLine: 'Solo tú y quienes colaboran',
    personalAccount:
      'Pinterest rechazó la conexión. Cambia la cuenta a una cuenta de empresa gratuita de Pinterest y vuelve a conectarla.',
  },
  settings: {
    defaultBoard: 'Tablero predeterminado',
    defaultBoardBody:
      'Los pines de esta cuenta van aquí salvo que la publicación elija otro tablero.',
    defaultBoardNone: 'Elige un tablero',
    saveFailed: 'No se han podido guardar los ajustes de la cuenta',
    tagLinks: 'Etiquetar los enlaces de los pines',
    tagLinksBody: 'Añade <code/> a los enlaces de destino.',
    noBoards: 'Esta cuenta aún no tiene tableros',
    noBoardsBody:
      'Pinterest se saltó el paso del tablero. Ogen pedirá un tablero en el primer pin, o puedes crear uno aquí.',
    reconnect:
      'Pinterest ya no acepta la conexión de esta cuenta. Vuelve a conectarla para ver sus tableros.',
    autoPublish:
      'Los pines programados se publican solos. Pinterest acepta hasta {{count}} pines al día por cuenta.',
  },
  boards: {
    search: 'Buscar tableros de @{{handle}}',
    searchNoHandle: 'Buscar tableros',
    recent: 'Recientes',
    all: 'Todos los tableros · {{count}}',
    none: 'Ningún tablero coincide.',
    empty: 'Esta cuenta aún no tiene tableros.',
    loading: 'Cargando tableros…',
    failed: 'No hemos podido cargar los tableros.',
    retry: 'Reintentar',
    public: 'Público',
    secret: 'Secreto · solo tú y quienes colaboran',
    accountDefault: 'Predeterminado de la cuenta',
    accountDefaultUsed: 'Predeterminado de la cuenta · usado {{when}}',
    used: 'Usado {{when}}',
    defaultFailed: 'No se ha podido fijar el tablero predeterminado',
    create: 'Crear un tablero',
    makeDefault: 'Hacer de {{board}} el predeterminado de esta cuenta',
    madeDefault: '{{board}} es ahora el predeterminado de @{{handle}}',
    secretLock: 'Tablero secreto',
    useAccountDefault: 'Predeterminado de la cuenta ({{board}})',
    useAccountDefaultNone: 'Predeterminado de la cuenta',
  },
  create: {
    title: 'Nuevo tablero en @{{handle}}',
    titleNoHandle: 'Nuevo tablero',
    name: 'Nombre',
    description: 'Descripción · opcional',
    visibility: 'Quién puede verlo',
    public: 'Público',
    secret: 'Secreto',
    submit: 'Crear y usar',
    cancel: 'Cancelar',
    taken: '@{{handle}} ya tiene un tablero llamado {{name}}',
    takenNoHandle: 'Esta cuenta ya tiene un tablero llamado {{name}}',
    failed: 'No hemos podido crear el tablero. Inténtalo de nuevo.',
  },
  board: {
    label: 'Tablero',
    change: 'Cambiar el tablero',
    accountDefault: '· predeterminado de la cuenta',
    campaignDefault: '· predeterminado de la campaña',
    none: 'Elige un tablero',
    noneHint:
      'Esta cuenta no tiene tablero predeterminado. Elige uno o el pin no podrá programarse.',
    pickAccount: 'Elige antes una cuenta',
    gone: '{{name}} · ya no está en Pinterest',
    goneUnnamed: 'El tablero ya no está en Pinterest',
    goneBody:
      'El tablero se eliminó o se renombró en Pinterest. Este pin queda retenido hasta que elijas otro tablero.',
    pick: 'Elegir un tablero',
    useDefault: 'Usar el predeterminado ({{board}})',
  },
  editor: {
    titleHint: 'Se publica como título del pin. Escríbelo para la búsqueda.',
    description:
      'Descripción · texto sin formato, Pinterest no muestra el formato',
    writingLabel: 'Pinterest',
    writing:
      'Escrito para Pinterest: un título que la gente buscaría, una descripción con las palabras clave y un motivo para hacer clic, sin hashtags.',
    rewrite: 'Reescribir para la búsqueda de Pinterest',
    rewriteInstruction:
      'Reescribe este pin para la búsqueda de Pinterest: un título de menos de 100 caracteres que la gente buscaría, y una descripción en texto plano de menos de 800 caracteres que lleve las palabras clave, dé un motivo para hacer clic y no tenga hashtags.',
  },
  link: {
    title: 'Enlace',
    qualifier: 'adónde envía el pin a la gente',
    label: 'Enlace de destino',
    placeholder: 'https://',
    checking: 'Comprobando el enlace…',
    ok: 'Accesible · HTTPS · no es un enlace corto',
    unreachable:
      'Puede que Pinterest no llegue a esta página: no respondió cuando Ogen la comprobó.',
    invalid: 'Eso no es una dirección web.',
    notHttps: 'Pinterest solo acepta enlaces https://.',
    shortened:
      'Los enlaces cortos pueden tratarse como spam. Usa la dirección completa.',
    sentAs:
      'Se envía como {{url}}. El etiquetado está activado para @{{handle}}.',
    sentAsNoHandle:
      'Se envía como {{url}}. El etiquetado está activado para esta cuenta.',
    untagged:
      'Se envía tal cual: el etiquetado está desactivado para esta cuenta.',
    none: 'Sin enlace: la gente puede guardar este pin, pero no visitar tu sitio.',
    imageAlt: 'La imagen de la página',
  },
  media: {
    ratioOk:
      '2:3, {{width}} × {{height}}. La forma que Pinterest muestra mejor.',
    ratioOff:
      '{{width}} × {{height}} no es 2:3. Pinterest muestra otras formas como un pin más pequeño.',
    altText: 'Texto alternativo ·',
    editAltText: 'Editar texto alternativo',
    crop: 'Recortar',
    replace: 'Sustituir',
    cover: 'Portada',
    coverHint:
      'Elige un fotograma para mostrar antes de que se reproduzca el vídeo.',
    coverFrame: 'Fotograma en {{time}}',
    coverAuto: 'La elección de Pinterest',
  },
  ai: {
    title: 'Hecho con IA',
    label: 'Etiquetar este pin como modificado con IA',
    body: 'Pinterest muestra la etiqueta en el pin. Actívala cuando la imagen o el vídeo se haya creado o cambiado con IA.',
  },
  crop: {
    title: 'Recortar a 2:3',
    body: 'Arrastra el marco para elegir qué se queda. El marco mantiene su forma 2:3.',
    frame:
      'Marco de recorte. Usa las flechas para moverlo, y más o menos para cambiar su tamaño.',
    resize: 'Cambiar el tamaño del marco',
    source: 'Original {{width}} × {{height}}',
    kept: 'Se conserva {{width}} × {{height}}',
    result: 'Resultado',
    note: 'El recorte se guarda como una imagen nueva en esta publicación. El original sigue en el banco de recursos y en las demás publicaciones que lo usan.',
    cancel: 'Cancelar',
    submit: 'Recortar',
    done: 'Recortada a 2:3',
    failed: 'No hemos podido recortar la imagen.',
    locked:
      'Esta publicación está programada o publicada, así que su imagen no puede cambiar.',
    tooBig: 'No queda almacenamiento suficiente para la imagen recortada.',
  },
  checks: {
    blockHeading: 'Antes de poder programarlo',
    adviceHeading: 'Merece un vistazo',
    title: 'Título',
    titleMissing: 'Pinterest publica el título, así que un pin necesita uno.',
    titleOk: '{{length}} / {{max}}. Se publica como título del pin.',
    board: 'Tablero',
    boardOk: '{{board}} en @{{handle}}',
    boardOkNoHandle: '{{board}}',
    boardMissing: '{{name}} ya no está en Pinterest. Elige otro tablero.',
    boardNone:
      'No hay tablero donde fijarlo: esta cuenta no tiene predeterminado.',
    link: 'Enlace',
    linkInvalid: 'El enlace no es una dirección web.',
    linkNotHttps: 'Pinterest solo acepta enlaces https://.',
    linkShortened:
      '{{url}} es un enlace corto. Pinterest puede tratar los enlaces cortos como spam. Usa la dirección completa.',
    shortLinkTitle: 'El enlace es un enlace corto',
    useFull: 'Usar {{url}}',
    pickBoard: 'Elegir un tablero',
    advice: {
      imageTitle: 'La imagen no es 2:3',
      image:
        '{{width}} × {{height}}. Otras formas se ven más pequeñas en el feed. Recórtala, o déjala y acepta un pin más pequeño.',
      imageUnknown:
        'Otras formas se ven más pequeñas en el feed. Recórtala, o déjala y acepta un pin más pequeño.',
      crop: 'Recortar a 2:3',
      keep: 'Mantener esta forma',
      altTitle: 'Sin texto alternativo',
      alt: 'Describe la imagen para los lectores de pantalla. Se publica con el pin.',
      writeAlt: 'Escribir texto alternativo',
      linkTitle: 'Sin enlace',
      link: 'La gente puede guardar este pin, pero no visitar tu sitio.',
      addLink: 'Añadir un enlace',
      repeatedTitle_one: 'Mismo enlace que {{formatted}} pin más',
      repeatedTitle_other: 'Mismo enlace que {{formatted}} pines más',
      repeated:
        'Pinterest puede ocultar pines repetidos de un mismo enlace. Sepáralos al menos dos días.',
      spaceOut: 'Mover al {{date}}',
      problems: {
        titleMissing: 'El pin necesita un título.',
        board: 'El pin no tiene tablero al que ir.',
        link: 'El enlace no se puede usar tal cual.',
      },
    },
  },
  preview: {
    feed: 'En el feed',
    opened: 'Abierto',
    save: 'Guardar',
    more: 'más',
    visitSite: 'Visitar sitio',
    board: 'Tablero',
    noImage: 'Aún no hay imagen',
    placeholderName: 'Tu cuenta',
    noteTitle: 'Pinterest corta el título a unas dos líneas en el feed.',
  },
  pins: {
    title: 'Pines de este enlace',
    status: {
      published: 'Publicado',
      scheduled: 'Programado',
      planned: 'Planificado',
      draft: 'Borrador',
      other: 'No publicado',
    },
    thisPin: 'Este pin',
    another: 'Crear otro pin',
    spaceOut: 'Separarlos',
    spaced: '{{title}} movido al {{date}}',
    noBoard: 'Tablero predeterminado',
    noDate: 'Aún sin fecha',
  },
  duplicate: {
    title: 'Duplicar en Pinterest',
    source: '{{platform}} · {{media}}',
    account: 'Cuenta',
    image: 'Imagen',
    imageOk: 'La imagen ya es 2:3',
    imageCrop: 'Recortar a 2:3 en el pin nuevo',
    imageNone: 'Aún no hay imagen: añade una en el pin nuevo',
    changes: 'Qué cambia',
    changeTitle:
      'Se conserva el título, cortado a {{max}} caracteres en una palabra',
    changeTitleKept: 'Se conserva el título: {{title}}',
    changeLink: 'Enlace: {{url}}',
    changeLinkCampaign: 'Enlace tomado de la campaña: {{url}}',
    changeLinkNone: 'Sin enlace: añade uno en el pin nuevo',
    changeImage:
      'La imagen es de {{width}} × {{height}}. Recórtala a 2:3 en el pin nuevo.',
    changeBoardCampaign:
      'Tablero: {{board}} (predeterminado de la campaña para @{{handle}})',
    changeBoardAccount: 'Tablero: {{board}} (predeterminado de la cuenta)',
    changeBoardNone: 'Aún sin tablero: elige uno en el pin nuevo',
    cancel: 'Cancelar',
    submit: 'Crear el pin',
    noAccount: 'Conecta antes una cuenta de Pinterest.',
  },
  campaign: {
    title: 'Pinterest',
    body: 'Los pines de esta campaña van a estos tableros salvo que un pin elija otro.',
    link: 'Enlace de la campaña',
    linkBody:
      'Se usa cuando un pin se crea a partir de una publicación sin enlace.',
    linkPlaceholder: 'https://',
    failed: 'No se han podido guardar los ajustes de Pinterest de la campaña',
    noAccounts: 'Conecta una cuenta de Pinterest para elegir sus tableros.',
  },
  analytics: {
    card: 'Pinterest · @{{handle}}',
    cardNoHandle: 'Pinterest · {{name}}',
    addon: 'Complemento de analítica',
    outboundClicks: 'Clics salientes',
    outboundClicksSub: 'a tu sitio · {{range}}',
    pinClicks: 'Clics en pines',
    pinClicksSub: 'abrieron un pin',
    followers: 'Seguidores',
    followersGained: '+{{count}} en este periodo',
    followersLost: '−{{count}} en este periodo',
    footnote:
      'Totales de la cuenta según Pinterest. Pinterest aún está contando los últimos 1–2 días. El historial llega a 89 días.',
    failed: 'No hemos podido cargar las cifras de esta cuenta.',
    notReported: 'Por pin, Pinterest no informa de',
    measures: {
      reach: 'Alcance',
      outboundClicks: 'Clics salientes',
      comments: 'Comentarios',
      shares: 'Compartidos',
    },
    pace: 'Sigue creciendo tras {{age}}. Tus pines alcanzan la mitad de sus impresiones en unos {{typical}}.',
  },
  outcome: {
    editLink: 'Editar enlace',
    retry: 'Reintentar',
    pickBoard: 'Elegir un tablero',
    anotherTime: 'Publicar en otro momento',
    rewriteTitle: 'Reescribir el título',
    rewriteTitleInstruction:
      'Reescribe el título de este pin para que no repita un pin reciente: que se pueda buscar, en menos de 100 caracteres.',
    linkUnreachable: {
      title: 'Pinterest no pudo llegar al enlace',
      body: '{{domain}} no respondió cuando Pinterest lo comprobó. Arregla la página o el enlace y vuelve a publicar.',
    },
    linkInvalid: {
      title: 'Pinterest rechazó el enlace',
      body: 'Pinterest no acepta este enlace. Usa la dirección https:// completa y vuelve a publicar.',
    },
    boardMissing: {
      title: 'El tablero ya no existe',
      body: '{{board}} ya no existe en @{{handle}}. Elige otro tablero y vuelve a publicar.',
      bodyUnnamed:
        'El tablero ya no existe en Pinterest. Elige otro tablero y vuelve a publicar.',
    },
    boardRequired: {
      title: 'El pin no tiene tablero',
      body: 'Esta cuenta no tiene tablero predeterminado. Elige un tablero y vuelve a publicar.',
    },
    dailyLimit: {
      title: 'Límite diario de pines alcanzado',
      body: '@{{handle}} ha publicado {{count}} pines hoy, el límite de Pinterest. Publica este pin en otro momento.',
      bodyUnnamed:
        'Esta cuenta ha publicado {{count}} pines hoy, el límite de Pinterest. Publica este pin en otro momento.',
    },
    duplicate: {
      title: 'Demasiado parecido a un pin reciente',
      body: 'Pinterest rechazó la misma imagen y el mismo texto en esta cuenta en menos de 24 horas. Cambia el título o la imagen, o espera.',
    },
    editing: {
      title: 'En Pinterest la edición es limitada',
      body: 'Tras publicar, el título, la imagen, el enlace y el tablero quedan fijos.',
    },
  },
}
