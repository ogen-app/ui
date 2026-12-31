import type { Translation } from '../en'

export const calendar: Translation['calendar'] = {
  unscheduled: 'Sin programar',
  unscheduledPosts: 'Publicaciones sin programar',
  settings: 'Ajustes del calendario',
  viewWeek: 'Semana',
  viewMonth: 'Mes',

  previousWeek: 'Semana anterior',
  nextWeek: 'Semana siguiente',
  previousMonth: 'Mes anterior',
  nextMonth: 'Mes siguiente',
  preferences: 'PREFERENCIAS',
  daysVisibility: 'VISIBILIDAD DE LOS DÍAS',
  firstDayOfWeek: 'Primer día de la semana',
  statusColourAlways:
    'El color de estado del borde izquierdo de la tarjeta siempre se muestra.',
  notAPublishingDay: 'No es un día de publicación',
  seriesDay: 'Una serie publica este día',
  showDay: 'Mostrar {{day}}',

  field: {
    status: 'Etiqueta de estado',
    time: 'Hora',
    title: 'Título',
    platform: 'Plataforma',
    account: 'Cuenta',
  },
  fieldNoteStatus: 'Escribe el estado y da a la hora su propia línea',
  showFieldOnWeek: 'Mostrar {{field}} en la tarjeta de semana',
  showFieldOnMonth: 'Mostrar {{field}} en la tarjeta de mes',

  untitledCampaign: 'Campaña sin título',

  loadFailed:
    'No se pudieron cargar tus publicaciones: el calendario se rellenará cuando vuelvan a estar disponibles.',
  loadFailedCampaign:
    'No se pudieron cargar las publicaciones de esta campaña: el calendario se rellenará cuando vuelvan a estar disponibles.',

  imagePreviews: 'Mostrar las tarjetas con vista previa de la imagen',
  imagePreviewsNote:
    'Solo las publicaciones que tienen imagen y, en el mes, solo en los días con espacio para una',
  weekCard: 'TARJETA DE SEMANA',
  monthCard: 'TARJETA DE MES',
  addPostOn: 'Añadir una publicación el {{date}}',
  addPostTo: 'Añadir una publicación a',
  density_one: '{{count}} publicación el {{date}} — abrir esta semana',
  density_other: '{{count}} publicaciones el {{date}} — abrir esta semana',
  densityTicked_one: '{{formatted}} marcada',
  densityTicked_other: '{{formatted}} marcadas',
  today: 'Hoy',

  notScheduled: 'Sin programar',
  /**
   * The Not scheduled panel's two groups: posts with an account to publish
   * as, and the ones the schedule gate would refuse for want of one —
   * folded away by default, with each row's reason in amber.
   */
  readyToSchedule: 'Listas para programar',
  noneReady: 'Nada está listo para programar',
  needsAccount: 'Necesitan una cuenta',
  /** A row's reason, worded as what to do about it. */
  accountGap: {
    noPlatform: 'Elige una plataforma',
    noAccount: 'Conecta una cuenta',
    chooseAccount: 'Elige una cuenta',
    accountGone: 'Cuenta desconectada',
  },
  justWritten: 'RECIÉN ESCRITA',
  fromIdeas_one: 'de {{formatted}} idea',
  fromIdeas_other: 'de {{formatted}} ideas',
  addPost: 'Añadir publicación',
  dateLocked: 'La fecha de esta publicación está bloqueada',

  empty: {
    calendarTitle: 'Tu calendario está vacío',
    calendarSubtitle:
      'Añade tu primera publicación y aparecerá aquí, lista para programar.',
    listTitle: 'Aún no hay publicaciones',
    listSubtitle:
      'Añade tu primera publicación para empezar a construir esta campaña.',
    panelTitle: 'Nada sin programar',
    panelSubtitle:
      'Las publicaciones sin fecha esperan aquí — arrastra una fuera del calendario o añade una nueva.',
    workspaceTitle: 'Todavía no hay nada planificado',
    workspaceSubtitle:
      'Las publicaciones se escriben dentro de una campaña. Programa una y aparecerá aquí, sea cual sea la campaña a la que pertenezca.',
    workspacePanelSubtitle:
      'Las publicaciones sin fecha esperan aquí — arrastra una al calendario para darle una.',
    workspaceListTitle: 'Aún no hay publicaciones',
    workspaceListSubtitle:
      'Las publicaciones se escriben dentro de una campaña. Añade una allí y aparecerá aquí, sea cual sea la campaña a la que pertenezca.',
  },
  adaptations: {
    ready: '{{ready}}/{{formatted}}',
    readyLong_one: '{{ready}} de {{formatted}} lista',
    readyLong_other: '{{ready}} de {{formatted}} listas',
    allPublished_one: 'Publicada',
    allPublished_other: 'Las {{formatted}} publicadas',
    readySr_one:
      '{{ready}} de {{formatted}} publicación saldrá sin más cambios',
    readySr_other:
      '{{ready}} de {{formatted}} publicaciones saldrán sin más cambios',
    platforms_one: 'En {{formatted}} plataforma',
    platforms_other: 'En {{formatted}} plataformas',
    moreStack: '+{{formatted}}',
    moreOnDay_one: '{{formatted}} más este día',
    moreOnDay_other: '{{formatted}} más este día',
    backRow: '{{platform}} · {{when}}',
    backRowLabel: 'Original: {{platform}}, {{when}}',
    footerLabel_one: 'Ver la publicación, {{ready}} de {{formatted}} lista',
    footerLabel_other:
      'Ver las {{formatted}} publicaciones, {{ready}} de {{formatted}} listas',
    lineLabel: '{{platform}}, {{time}}, {{status}}: {{title}}',
    platformAccount: '{{platform}} · {{account}}',
    statusProblem: '{{status}}, {{problem}}',
    from: 'De <mark/>{{platform}} · {{when}}',
    original: 'Original',
    notScheduled: 'Sin programar',
    peekAll_one: 'Ver',
    peekAll_other: 'Ver las {{formatted}}',
    open: 'Abrir',
    peek: {
      crumb: 'Vista rápida',
      summary: '{{readiness}} · {{range}}',
      openOriginal: 'Abrir el original',
      close: 'Cerrar',
      move: 'Moverse',
      textTile: 'Texto',
      rowLabel: '{{platform}}, {{type}}, {{status}}, {{when}}',
      originalSuffix: ', original',
      loadFailed: 'No se han podido cargar estas publicaciones.',
    },
  },
  move: {
    ask_one: 'Movida al {{day}}. ¿Mover también su adaptación {{by}}?',
    ask_other:
      'Movida al {{day}}. ¿Mover también sus {{formatted}} adaptaciones {{by}}?',
    later_one: 'un día después',
    later_other: '{{formatted}} días después',
    earlier_one: 'un día antes',
    earlier_other: '{{formatted}} días antes',
    /** Exactly one — no number (CON-672); `_one` also covers 21, 31… in uk. */
    ask_single: 'Movida al {{day}}. ¿Mover también su adaptación {{by}}?',
    laterSingle: 'un día después',
    earlierSingle: 'un día antes',
    keepsTime: 'Cada una conserva su hora.',
    previewHint: 'Las líneas discontinuas muestran dónde quedarían.',
    onlyThis: 'Solo esta publicación',
    moveAll_one: 'Moverla también',
    moveAll_other: 'Mover las {{formatted}}',
    wouldLand: 'Quedaría aquí',
    moreWouldLand_one: '{{formatted}} más quedaría aquí',
    moreWouldLand_other: '{{formatted}} más quedarían aquí',
    dialog: {
      title: '¿Mover también las adaptaciones?',
      leadFailed:
        'El original de {{platform}} falló el {{from}} y lo moviste al {{day}}.',
      lead: 'Moviste el original de {{platform}} del {{from}} al {{day}}.',
      staysPublished_one:
        '{{published}} ya está publicada, así que se queda donde está.',
      staysPublished_other:
        '{{published}} ya están publicadas, así que esas {{those}} se quedan donde están.',
      staysScheduled_one:
        '{{scheduled}} está programada, así que se queda donde está; desprográmala para moverla.',
      staysScheduled_other:
        '{{scheduled}} están programadas, así que esas {{those}} se quedan donde están; desprográmalas para moverlas.',
      staysMixed_one:
        '{{publishedClause}} y {{scheduledClause}}, así que esas {{those}} se quedan donde están; {{unschedule}}.',
      staysMixed_other:
        '{{publishedClause}} y {{scheduledClause}}, así que esas {{those}} se quedan donde están; {{unschedule}}.',
      publishedClause_one: '{{names}} ya está publicada',
      publishedClause_other: '{{names}} ya están publicadas',
      scheduledClause_one: '{{names}} está programada',
      scheduledClause_other: '{{names}} están programadas',
      unschedule_one: 'desprograma {{names}} para moverla',
      unschedule_other: 'desprográmalas para moverlas',
      staysPublishedSingle:
        '{{published}} ya está publicada, así que se queda donde está.',
      staysScheduledSingle:
        '{{scheduled}} está programada, así que se queda donde está; desprográmala para moverla.',
      unscheduleSingle: 'desprograma {{names}} para moverla',
      two: 'dos',
      stays: 'Se queda',
      onlyOriginal: 'Solo el original',
      move_one: 'Mover {{formatted}} adaptación',
      move_other: 'Mover {{formatted}} adaptaciones',
      rowLabel: '{{platform}}, {{when}}, {{status}}, {{outcome}}',
    },
    moved_one: '{{formatted}} adaptación movida',
    moved_other: '{{formatted}} adaptaciones movidas',
    allStay: 'Sus adaptaciones se quedan donde están',
    failed: 'No se pudieron mover las adaptaciones',
  },
  saveFailed: 'No se han podido guardar tus preferencias del calendario',
}
