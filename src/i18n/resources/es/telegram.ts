import type { Translation } from '../en'

export const telegram: Translation['telegram'] = {
  chatType: {
    channel: 'Canal',
    group: 'Grupo',
    supergroup: 'Supergrupo',
  },
  private: 'privado',
  postsAsBot: 'publica como Social Media Connector',
  connect: {
    title: 'Conectar Telegram',
    intro:
      'Ogen publica a través de un bot que es administrador de tu canal o grupo. Sin iniciar sesión en Telegram.',
    step1: 'Añade el bot como administrador de tu canal o grupo',
    lookalike:
      'Aparece como «Social Media Connector». Comprueba el nombre de usuario exacto: hay bots que copian el nombre.',
    rights:
      'En un canal, dale el permiso de publicar mensajes. En un grupo vale cualquier rol de administrador. Solo tiene los permisos que marques.',
    botFailed: 'No hemos podido cargar el nombre del bot.',
    retry: 'Reintentar',
    copyBot: 'Copiar',
    copyBotLabel: 'Copiar el nombre de usuario del bot',
    copied: 'Copiado',
    openTelegram: 'Abrir Telegram',
    step2: 'Indica a Ogen qué chat es',
    publicTitle: 'Tiene un @usuario público',
    publicBody: 'Canales y grupos públicos. Ogen lo conecta al momento.',
    usernameLabel: 'Usuario del canal o grupo',
    usernamePlaceholder: '@tucanal',
    privateTitle: 'Es privado',
    privateBody:
      'Sin @usuario. En su lugar envías al bot un código de un solo uso desde Telegram.',
    submit: 'Conectar',
    next: 'Obtener un código',
    cancel: 'Cancelar',
    back: 'Atrás',
    notAdmin:
      'El bot aún no es administrador de {{chat}}, o el chat no existe.',
    fixTitle: 'Para arreglarlo en Telegram',
    fixBody:
      'Abre los ajustes del chat → Administradores → Añadir administrador → busca {{bot}} → activa Publicar mensajes → Guardar. Luego pulsa Conectar de nuevo.',
    invalidChat:
      'Eso no es un usuario de canal o grupo. Usa @nombre o el enlace t.me del chat.',
    failed: 'No se ha podido conectar el chat. Inténtalo de nuevo.',
    connected:
      '{{chat}} está conectado. Lo encontrarás en Ajustes de plataformas.',
    code: {
      title: 'Conectar un chat privado',
      botAdded: 'Bot añadido como administrador',
      botAddedNote: 'Hecho en el paso anterior.',
      send: 'Envía este código al bot',
      copy: 'Copiar código',
      howOpen: 'Abre un chat privado con {{bot}}.',
      howForward:
        'Reenvía al bot cualquier mensaje de tu canal o grupo privado.',
      howSend: 'Envía el código en ese mismo chat.',
      open: 'Abrir {{bot}}',
      waiting: 'Esperando a que el bot reciba el código…',
      left: 'Quedan {{time}}',
      checkFailed: 'No se ha podido comprobar el código ahora: {{reason}}',
      checkAgain: 'Comprobar de nuevo',
      expiredTitle: 'El código ha caducado',
      expiredBody:
        'Los códigos duran 15 minutos. Obtén uno nuevo y envíalo al bot de nuevo.',
      newCode: 'Obtener un código nuevo',
      failed: 'No se ha podido iniciar la conexión. Inténtalo de nuevo.',
    },
  },
  settings: {
    addChat: 'Añadir un canal o grupo',
    botLost: 'El bot no es administrador',
    fix: 'Arreglar',
  },
  selector: {
    pick: 'Elige un canal o grupo',
    channels: 'Canales',
    groups: 'Grupos',
    add: 'Añadir un canal o grupo',
    botLostRow: 'el bot no es administrador',
    groupNoticeTitle: 'En los grupos publica el bot',
    groupNoticeBody:
      'Los miembros ven «Social Media Connector» como remitente, no {{chat}}. En los canales, las publicaciones muestran el nombre del canal.',
    topic: 'Tema',
    topicChange: 'Cambiar el tema',
    general: 'General',
    generalSub: 'Tema predeterminado',
    recent: 'Temas recientes en {{chat}}',
    topicsFailed: 'No se pudieron cargar los temas recientes.',
    topicsRetry: 'Reintentar',
    topicSub: 'Tema {{id}}',
    topicName: 'Tema {{id}}',
    pasteLabel: 'Otro tema: pega el enlace de cualquier mensaje suyo',
    pastePlaceholder: 't.me/c/…/…/…',
    pasteHint:
      'Ogen lee el tema {{id}} del enlace. Telegram no deja que las apps listen los temas.',
    pasteHintEmpty: 'Telegram no deja que las apps listen los temas.',
    pasteInvalid: 'Ese enlace no apunta a un tema.',
    use: 'Usar el tema {{id}}',
  },
  editor: {
    titleHint:
      'Solo para ti en Ogen. Las publicaciones de Telegram no llevan título.',
    formatting: 'Se envía con el formato de Telegram',
    spoiler: 'Spoiler',
    spoilerLabel: 'Ocultar la selección como spoiler',
    counterText:
      'Mensaje de texto. Con multimedia el límite del pie es {{caption}}.',
    counterCaption: 'Pie de una publicación con fotos o vídeos',
    overCaptionTitle: 'Supera el límite del pie en {{over}}',
    overCaptionBody:
      'Telegram limita el texto bajo fotos y vídeos a {{limit}} caracteres.',
    overTextTitle: 'Supera el límite de Telegram en {{over}}',
    overTextBody:
      'Los mensajes de texto de Telegram admiten hasta {{limit}} caracteres.',
    shorten: 'Acortar para que quepa',
    shortenInstruction:
      'Acorta esta publicación de Telegram a {{limit}} caracteres o menos. Conserva el formato y la primera línea en negrita.',
    textDropped: 'Texto quitado',
    undo: 'Deshacer',
    dropText: 'Publicar las fotos sin texto',
    rewrite: 'Reescribir para Telegram',
    rewriteInstruction:
      'Reescribe esta publicación para un canal de Telegram: una novedad personal para quien eligió seguirte, una primera línea en negrita, párrafos cortos y formato en lugar de hashtags.',
    writing:
      'Escrito para un canal de Telegram: una novedad personal para quien eligió seguirte, primera línea en negrita, párrafos cortos, sin hashtags.',
  },
  options: {
    heading: 'Telegram',
    silent: 'Enviar en silencio',
    silentBody: 'Los suscriptores la reciben sin sonido.',
    preview: 'Vista previa del enlace',
    previewBody: 'Muestra una tarjeta para el primer enlace del texto.',
    protect: 'Proteger el contenido',
    protectBody: 'Nadie puede reenviar ni guardar esta publicación.',
  },
  preview: {
    channel: 'canal',
    group: 'grupo',
    bot: 'bot',
    botName: 'Social Media Connector',
    topicLine: '{{chat}} · tema {{id}}',
    silent: 'Enviado en silencio',
    spoiler: 'Spoiler',
    noteSender:
      'En un grupo el remitente es el bot, «Social Media Connector», con su propia foto.',
    noteViews: 'Telegram no comparte las visualizaciones con las apps.',
  },
  checks: {
    botSender: 'En los grupos lo envía el bot',
    botSenderBody:
      'Los miembros de {{chat}} ven «Social Media Connector» como remitente.',
    downgraded: 'Los encabezados pasan a líneas en negrita',
    downgradedBody:
      'Telegram no tiene encabezados ni listas; Ogen los envía como negrita y «•».',
    unreachable: 'El bot ya no es administrador allí',
    unreachableBody:
      'Vuelve a añadirlo como administrador de {{chat}} y programa la publicación de nuevo.',
  },
  live: {
    edit: 'Editar en Telegram',
    editSub: 'Cambiar el texto de la publicación en directo',
    open: 'Abrir en Telegram',
    delete: 'Eliminar de Telegram',
    deleteSub: 'Posible hasta {{time}}',
    deleteLate:
      'Se envió hace más de 48 horas: elimínala desde la app de Telegram.',
    badge: 'Editando la publicación en directo',
    noticeTitle: 'Estás editando la publicación en directo en {{chat}}',
    noticeBody:
      'Los suscriptores ven el cambio con la marca «editado». Solo texto: en Telegram no se pueden cambiar las fotos ni los vídeos.',
    cancel: 'Cancelar',
    update: 'Actualizar en Telegram',
    updated: 'Actualizada en Telegram',
    unchanged:
      'La edición no llegó a Telegram: el texto es el mismo que el de la publicación.',
    empty: 'Una publicación en directo no puede quedarse sin texto.',
    tooLong: 'Supera el límite en {{over}}.',
    moved:
      'La publicación cambió mientras tanto. Recárgala y edítala de nuevo.',
    failed: 'Telegram no aceptó la edición: {{reason}}',
    deleteTitle: '¿Eliminar de Telegram?',
    deleteBody:
      'La publicación desaparece de {{chat}} para todos los suscriptores. Ogen la conserva aquí, marcada como «Eliminada de Telegram».',
    deleteWindowTitle: 'Solo durante 48 horas',
    deleteWindowBody:
      'Telegram deja que el bot elimine sus publicaciones durante 48 horas tras enviarlas. Esta puede eliminarse hasta {{time}}.',
    keep: 'Conservarla',
    confirmDelete: 'Eliminar de Telegram',
    deleted: 'Eliminada de Telegram',
    deleteFailed: 'Telegram no eliminó la publicación: {{reason}}',
    windowPassed:
      'Se envió hace más de 48 horas: elimínala desde la app de Telegram.',
  },
  duplicateChat: 'Telegram · {{chat}}',
  analytics: {
    noStats:
      'Telegram no comparte las cifras de las publicaciones con las apps',
    noStatsBody:
      'Las visualizaciones, los reenvíos y las reacciones solo se ven en Telegram. Abre allí la publicación para verlas. Ogen la sigue contando como publicada en tu campaña y en el informe semanal.',
    open: 'Abrir en Telegram',
    filterNoStats: 'sin cifras',
    filterNoStatsTitle: '{{platform}} no comparte cifras con las apps',
    totalsNote:
      'Telegram no comparte cifras, así que sus publicaciones solo cuentan en Publicaciones.',
  },
  failure: {
    retry: 'Reintentar',
    title: 'Telegram no aceptó esta publicación',
    body: 'El bot ya no es administrador de {{chat}}: alguien lo quitó o le retiró los permisos.',
    step1: 'En Telegram, abre {{chat}} → Administradores.',
    step2: 'Vuelve a añadir a {{bot}} como administrador.',
    step3: 'Pulsa Reintentar. Ogen comprueba antes el chat.',
  },
}
