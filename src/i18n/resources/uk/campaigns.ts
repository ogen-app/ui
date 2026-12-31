import type { UkrainianTranslation } from '../uk'

export const campaigns: UkrainianTranslation['campaigns'] = {
  accounts: {
    groups: {
      available_one: 'Доступний акаунт',
      available_few: 'Доступні акаунти',
      available_many: 'Доступні акаунти',
      available_other: 'Доступні акаунти',
      inactive: 'Неактивні',
      active: 'Активні',
    },
    use: 'Використати',
    activate: 'Активувати',
    activateLabel: 'Активувати {{name}} для цієї кампанії',
    postTypesLabel: '{{name}} — типи дописів',
    useLabel: 'Використати {{name}} замість тимчасової платформи',
    noneActive: 'Немає активних акаунтів — цій кампанії нікуди публікувати.',
    summary: 'Активно {{accounts}}: {{postTypes}}.',
    accountCount_one: '{{formatted}} акаунт',
    accountCount_few: '{{formatted}} акаунти',
    accountCount_many: '{{formatted}} акаунтів',
    accountCount_other: '{{formatted}} акаунта',
    placeholders_one: '{{formatted}} з них ще не має акаунта.',
    placeholders_few: '{{formatted}} з них ще не мають акаунта.',
    placeholders_many: '{{formatted}} з них ще не мають акаунта.',
    placeholders_other: '{{formatted}} з них ще не мають акаунта.',
    noPostTypes: 'Не вибрано жодного типу дописів',
    noPostTypesAccount:
      'Не вибрано жодного типу дописів — цей акаунт нічого не публікуватиме.',
    noPostTypesPlatform:
      'Не вибрано жодного типу дописів — ця платформа нічого не публікуватиме.',
    found_one: 'Є доступний акаунт.',
    found_few: 'Є доступні акаунти.',
    found_many: 'Є доступні акаунти.',
    found_other: 'Є доступні акаунти.',
    foundInside_one:
      'Є доступний акаунт — відкрийте рядок, щоб його використати.',
    foundInside_few:
      'Є доступні акаунти — відкрийте рядок, щоб використати один із них.',
    foundInside_many:
      'Є доступні акаунти — відкрийте рядок, щоб використати один із них.',
    foundInside_other:
      'Є доступні акаунти — відкрийте рядок, щоб використати один із них.',
    notConnected: 'Акаунт не підключено.',
    addPlaceholder: 'Акаунт не підключено — платформу можна додати наперед.',
    deactivateAccount: 'Вимкнути акаунт',
    deactivatePlatform: 'Вимкнути платформу',
    staysConnected: 'Акаунт лишається підключеним до робочого простору.',
    removesPlatform: 'Прибирає цю платформу з кампанії.',
  },
  platforms: {
    deactivateAll: 'Вимкнути всі',
    none: 'Немає доступних платформ',
    noneSelected:
      'Не вибрано жодної платформи — цій кампанії нікуди публікувати.',
    summary: 'Додано {{platforms}}: {{postTypes}}.',
    platformCount_one: '{{formatted}} платформу',
    platformCount_few: '{{formatted}} платформи',
    platformCount_many: '{{formatted}} платформ',
    platformCount_other: '{{formatted}} платформи',
    postTypeCount_one: '{{formatted}} тип дописів',
    postTypeCount_few: '{{formatted}} типи дописів',
    postTypeCount_many: '{{formatted}} типів дописів',
    postTypeCount_other: '{{formatted}} типу дописів',
    postTypesChosen_one: '{{chosen}} з {{formatted}} типу дописів',
    postTypesChosen_few: '{{chosen}} з {{formatted}} типів дописів',
    postTypesChosen_many: '{{chosen}} з {{formatted}} типів дописів',
    postTypesChosen_other: '{{chosen}} з {{formatted}} типу дописів',
    postTypesAvailable_one: 'Доступний {{formatted}} тип дописів',
    postTypesAvailable_few: 'Доступні {{formatted}} типи дописів',
    postTypesAvailable_many: 'Доступно {{formatted}} типів дописів',
    postTypesAvailable_other: 'Доступно {{formatted}} типу дописів',
    manualOnly: 'Лише ручна публікація',
    notConnected: 'Не підключено до робочого простору.',
    add: 'Додати {{platform}}',
    addToCampaign: 'Додати {{platform}} до кампанії',
  },
  create: {
    title: 'Нова кампанія',
    name: 'Назва кампанії',
    namePlaceholder: 'напр., Весняний запуск продукту',
    type: 'Тип кампанії',
    typeExplainer:
      'Тип задає фази, за якими планується й пишеться ваш контент, тож він визначає кожен допис кампанії. Оберіть результат, якого прагнете, — згодом змінити його непросто.',
    submit: 'Створити кампанію',
    language: {
      workspace:
        'Та сама, що й в інших кампаніях вашого робочого простору. Ogen пише нею ідеї, чернетки й дописи цієї кампанії.',
      mixed:
        'Та сама, що й у більшості ваших кампаній. Ogen пише нею ідеї, чернетки й дописи цієї кампанії.',
      other:
        'Ogen пише ідеї, чернетки й дописи цієї кампанії мовою {{language}}. Оберіть іншу, якщо ваша аудиторія читає іншою мовою.',
    },
  },
  bulk: {
    selected_one: 'Вибрано: {{formatted}}',
    selected_few: 'Вибрано: {{formatted}}',
    selected_many: 'Вибрано: {{formatted}}',
    selected_other: 'Вибрано: {{formatted}}',
    allMatching_one: 'Вибрано всі відповідні дописи: {{formatted}}',
    allMatching_few: 'Вибрано всі відповідні дописи: {{formatted}}',
    allMatching_many: 'Вибрано всі відповідні дописи: {{formatted}}',
    allMatching_other: 'Вибрано всі відповідні дописи: {{formatted}}',
    changeDate: 'Змінити дату',
    changeTime: 'Змінити час',
    unschedule: 'Скасувати планування',
    delete: 'Видалити',
    clear: 'Зняти вибір',
    schedule: 'Запланувати',
    moveToDraft: 'Перенести в чернетки',
    scheduleFailed: 'Не вдалося запланувати допис',
    moveToDraftFailed: 'Не вдалося перенести допис у чернетки',
    moveToDraftUnconfirmed:
      'Видавець ще не підтвердив скасування. Перевірте допис трохи згодом.',
    moveToDraftRaced:
      'Допис отримав статус «{{status}}» раніше, ніж скасування набуло чинності.',
    scheduled_one: 'Заплановано {{formatted}} допис',
    scheduled_few: 'Заплановано {{formatted}} дописи',
    scheduled_many: 'Заплановано {{formatted}} дописів',
    scheduled_other: 'Заплановано {{formatted}} допису',
    movedToDraft_one: 'У чернетки перенесено {{formatted}} допис',
    movedToDraft_few: 'У чернетки перенесено {{formatted}} дописи',
    movedToDraft_many: 'У чернетки перенесено {{formatted}} дописів',
    movedToDraft_other: 'У чернетки перенесено {{formatted}} допису',
    unlink: 'Від’єднати',
    unlinkFailed: 'Не вдалося від’єднати допис',
    unlinked_one: 'Від’єднано дописів: {{formatted}}',
    unlinked_few: 'Від’єднано дописів: {{formatted}}',
    unlinked_many: 'Від’єднано дописів: {{formatted}}',
    unlinked_other: 'Від’єднано дописів: {{formatted}}',
    deleted_one: 'Видалено {{formatted}} допис',
    deleted_few: 'Видалено {{formatted}} дописи',
    deleted_many: 'Видалено {{formatted}} дописів',
    deleted_other: 'Видалено {{formatted}} допису',
    updated_one: 'Оновлено {{formatted}} допис',
    updated_few: 'Оновлено {{formatted}} дописи',
    updated_many: 'Оновлено {{formatted}} дописів',
    updated_other: 'Оновлено {{formatted}} допису',
    skipped: {
      scheduled_one: '{{formatted}} уже заплановано',
      scheduled_few: '{{formatted}} уже заплановано',
      scheduled_many: '{{formatted}} уже заплановано',
      scheduled_other: '{{formatted}} уже заплановано',
      published_one: '{{formatted}} уже опубліковано',
      published_few: '{{formatted}} уже опубліковано',
      published_many: '{{formatted}} уже опубліковано',
      published_other: '{{formatted}} уже опубліковано',
      undated_one: '{{formatted}} ще без дати',
      undated_few: '{{formatted}} ще без дати',
      undated_many: '{{formatted}} ще без дати',
      undated_other: '{{formatted}} ще без дати',
      draft_one: '{{formatted}} уже чернетка',
      draft_few: '{{formatted}} уже чернетки',
      draft_many: '{{formatted}} уже чернетки',
      draft_other: '{{formatted}} уже чернетки',
      planned_one: '{{formatted}} лише в плані',
      planned_few: '{{formatted}} лише в плані',
      planned_many: '{{formatted}} лише в плані',
      planned_other: '{{formatted}} лише в плані',
      unpublished_one: '{{formatted}} спершу треба повернути в чернетки',
      unpublished_few: '{{formatted}} спершу треба повернути в чернетки',
      unpublished_many: '{{formatted}} спершу треба повернути в чернетки',
      unpublished_other: '{{formatted}} спершу треба повернути в чернетки',
    },
    dialog: {
      date: {
        title: 'Змінити дату публікації',
        field: 'Нова дата',
        placeholder: 'Оберіть дату',
        help: 'Кожен допис зберігає свій час. Дописи, які ще не мають дати, отримають 09:00.',
      },
      time: {
        title: 'Змінити час публікації',
        field: 'Новий час ({{zone}})',
        help: 'Кожен допис зберігає свою дату. Дописи без дати лишаються як є.',
      },
      unschedule: {
        title: 'Скасувати планування дописів',
        body: 'Дату й час публікації буде очищено. Дописи лишаться чернетками й нікуди не вийдуть, доки їх не заплановано знову.',
      },
      unlink: {
        title_one: 'Від’єднати цей допис?',
        title_few: 'Від’єднати {{formatted}} дописи?',
        title_many: 'Від’єднати {{formatted}} дописів?',
        title_other: 'Від’єднати {{formatted}} допису?',
        body_one: 'Він лишиться окремим дописом; у ньому нічого не зміниться.',
        body_few: 'Кожен лишиться окремим дописом; у них нічого не зміниться.',
        body_many: 'Кожен лишиться окремим дописом; у них нічого не зміниться.',
        body_other:
          'Кожен лишиться окремим дописом; у них нічого не зміниться.',
      },
      schedule: {
        title_one: 'Запланувати {{formatted}} допис?',
        title_few: 'Запланувати {{formatted}} дописи?',
        title_many: 'Запланувати {{formatted}} дописів?',
        title_other: 'Запланувати {{formatted}} допису?',
        body: 'Кожен вийде у свої дату й час.',
      },
      moveToDraft: {
        title_one: 'Перенести {{formatted}} допис у чернетки?',
        title_few: 'Перенести {{formatted}} дописи в чернетки?',
        title_many: 'Перенести {{formatted}} дописів у чернетки?',
        title_other: 'Перенести {{formatted}} допису в чернетки?',
        body: 'Заплановані дописи спершу буде знято з планування.',
      },
      delete: {
        title: 'Видалити дописи',
        body: 'Ці дописи буде остаточно видалено з Ogen. Цю дію неможливо скасувати.',
        confirm: 'Видалити дописи',
      },
      moved_one: 'Буде перенесено {{formatted}} допис.',
      moved_few: 'Буде перенесено {{formatted}} дописи.',
      moved_many: 'Буде перенесено {{formatted}} дописів.',
      moved_other: 'Буде перенесено {{formatted}} допису.',
      noneMoved: 'Жодного допису не буде перенесено.',
      unscheduled_one: 'Планування буде скасовано: {{formatted}} допис.',
      unscheduled_few: 'Планування буде скасовано: {{formatted}} дописи.',
      unscheduled_many: 'Планування буде скасовано: {{formatted}} дописів.',
      unscheduled_other: 'Планування буде скасовано: {{formatted}} допису.',
      noneUnscheduled: 'Планування не буде скасовано для жодного допису.',
      scheduled_one: 'Буде заплановано {{formatted}} допис.',
      scheduled_few: 'Буде заплановано {{formatted}} дописи.',
      scheduled_many: 'Буде заплановано {{formatted}} дописів.',
      scheduled_other: 'Буде заплановано {{formatted}} допису.',
      noneScheduled: 'Жодного допису не буде заплановано.',
      movedToDraft_one: 'У чернетки буде перенесено {{formatted}} допис.',
      movedToDraft_few: 'У чернетки буде перенесено {{formatted}} дописи.',
      movedToDraft_many: 'У чернетки буде перенесено {{formatted}} дописів.',
      movedToDraft_other: 'У чернетки буде перенесено {{formatted}} допису.',
      noneMovedToDraft: 'Жодного допису не буде перенесено в чернетки.',
      deleted_one: 'Буде видалено {{formatted}} допис.',
      deleted_few: 'Буде видалено {{formatted}} дописи.',
      deleted_many: 'Буде видалено {{formatted}} дописів.',
      deleted_other: 'Буде видалено {{formatted}} допису.',
      unlinked_one: 'Буде від’єднано дописів: {{formatted}}.',
      unlinked_few: 'Буде від’єднано дописів: {{formatted}}.',
      unlinked_many: 'Буде від’єднано дописів: {{formatted}}.',
      unlinked_other: 'Буде від’єднано дописів: {{formatted}}.',
      unlinkNotLinked_one:
        'Без змін: {{formatted}} не є ні оригіналом, ні адаптацією.',
      unlinkNotLinked_few:
        'Без змін: {{formatted}} не є ні оригіналами, ні адаптаціями.',
      unlinkNotLinked_many:
        'Без змін: {{formatted}} не є ні оригіналами, ні адаптаціями.',
      unlinkNotLinked_other:
        'Без змін: {{formatted}} не є ні оригіналами, ні адаптаціями.',
      originalHandOver:
        'Якщо від’єднати оригінал, оригіналом стане його найраніша адаптація.',
      deleteHandOver:
        'Якщо видалити оригінал, оригіналом стане його найраніша адаптація.',
      leftAlone: 'Лишаються як є: {{reasons}}.',
      deleteBlocked_one:
        'Лишається як є: {{formatted}} запланований чи опублікований — його спершу треба скасувати.',
      deleteBlocked_few:
        'Лишаються як є: {{formatted}} заплановані чи опубліковані — їх спершу треба скасувати.',
      deleteBlocked_many:
        'Лишаються як є: {{formatted}} запланованих чи опублікованих — їх спершу треба скасувати.',
      deleteBlocked_other:
        'Лишаються як є: {{formatted}} запланованого чи опублікованого — їх спершу треба скасувати.',
    },
  },
  add: 'Додати кампанію',
  error: 'Не вдалося завантажити кампанії',
  list: {
    group: {
      live: 'Тривають',
      planning: 'Плануються',
      new: 'Нові',
      ended: 'Завершені',
    },
    open: 'Відкрити {{name}}',
    actions: 'Дії з {{name}}',
    noChannels: 'Каналів ще немає',
    goodShape: 'Усе гаразд',
    line: {
      published_one:
        'Опубліковано {{formatted}} допис за останні {{days}} днів',
      published_few:
        'Опубліковано {{formatted}} дописи за останні {{days}} днів',
      published_many:
        'Опубліковано {{formatted}} дописів за останні {{days}} днів',
      published_other:
        'Опубліковано {{formatted}} допису за останні {{days}} днів',
      publishedTotal_one: 'Опубліковано {{formatted}} допис',
      publishedTotal_few: 'Опубліковано {{formatted}} дописи',
      publishedTotal_many: 'Опубліковано {{formatted}} дописів',
      publishedTotal_other: 'Опубліковано {{formatted}} допису',
      publishedOf_one: 'Опубліковано {{formatted}} з {{goal}}',
      publishedOf_few: 'Опубліковано {{formatted}} з {{goal}}',
      publishedOf_many: 'Опубліковано {{formatted}} з {{goal}}',
      publishedOf_other: 'Опубліковано {{formatted}} з {{goal}}',
      publishedOfWeek_one: 'Опубліковано {{formatted}} з {{goal}} цього тижня',
      publishedOfWeek_few: 'Опубліковано {{formatted}} з {{goal}} цього тижня',
      publishedOfWeek_many: 'Опубліковано {{formatted}} з {{goal}} цього тижня',
      publishedOfWeek_other:
        'Опубліковано {{formatted}} з {{goal}} цього тижня',
      publishedOfMonth_one:
        'Опубліковано {{formatted}} з {{goal}} цього місяця',
      publishedOfMonth_few:
        'Опубліковано {{formatted}} з {{goal}} цього місяця',
      publishedOfMonth_many:
        'Опубліковано {{formatted}} з {{goal}} цього місяця',
      publishedOfMonth_other:
        'Опубліковано {{formatted}} з {{goal}} цього місяця',
      publishedOfFirstWeek_one:
        'Опубліковано {{formatted}} з {{goal}} за 1-й тиждень',
      publishedOfFirstWeek_few:
        'Опубліковано {{formatted}} з {{goal}} за 1-й тиждень',
      publishedOfFirstWeek_many:
        'Опубліковано {{formatted}} з {{goal}} за 1-й тиждень',
      publishedOfFirstWeek_other:
        'Опубліковано {{formatted}} з {{goal}} за 1-й тиждень',
      publishedOfFirstMonth_one:
        'Опубліковано {{formatted}} з {{goal}} за перший місяць',
      publishedOfFirstMonth_few:
        'Опубліковано {{formatted}} з {{goal}} за перший місяць',
      publishedOfFirstMonth_many:
        'Опубліковано {{formatted}} з {{goal}} за перший місяць',
      publishedOfFirstMonth_other:
        'Опубліковано {{formatted}} з {{goal}} за перший місяць',
      publishedSinceLaunch_one: 'Від старту опубліковано {{formatted}} допис',
      publishedSinceLaunch_few: 'Від старту опубліковано {{formatted}} дописи',
      publishedSinceLaunch_many:
        'Від старту опубліковано {{formatted}} дописів',
      publishedSinceLaunch_other:
        'Від старту опубліковано {{formatted}} допису',
      scheduledNext_one:
        'Заплановано {{formatted}} допис на наступні {{days}} днів',
      scheduledNext_few:
        'Заплановано {{formatted}} дописи на наступні {{days}} днів',
      scheduledNext_many:
        'Заплановано {{formatted}} дописів на наступні {{days}} днів',
      scheduledNext_other:
        'Заплановано {{formatted}} допису на наступні {{days}} днів',
      scheduled_one: 'Заплановано {{formatted}} допис',
      scheduled_few: 'Заплановано {{formatted}} дописи',
      scheduled_many: 'Заплановано {{formatted}} дописів',
      scheduled_other: 'Заплановано {{formatted}} допису',
      pace_one: 'Темп: {{formatted}} допис на тиждень',
      pace_few: 'Темп: {{formatted}} дописи на тиждень',
      pace_many: 'Темп: {{formatted}} дописів на тиждень',
      pace_other: 'Темп: {{formatted}} допису на тиждень',
      pacePlanned_one: 'Запланований темп: {{formatted}} допис на тиждень',
      pacePlanned_few: 'Запланований темп: {{formatted}} дописи на тиждень',
      pacePlanned_many: 'Запланований темп: {{formatted}} дописів на тиждень',
      pacePlanned_other: 'Запланований темп: {{formatted}} допису на тиждень',
      nothingYet: 'Ще нічого не опубліковано й не заплановано',
      failed_one: 'Не вдалося опублікувати {{formatted}} допис',
      failed_few: 'Не вдалося опублікувати {{formatted}} дописи',
      failed_many: 'Не вдалося опублікувати {{formatted}} дописів',
      failed_other: 'Не вдалося опублікувати {{formatted}} допису',
      neverPublished_one: 'Так і не вийшов {{formatted}} допис',
      neverPublished_few: 'Так і не вийшли {{formatted}} дописи',
      neverPublished_many: 'Так і не вийшло {{formatted}} дописів',
      neverPublished_other: 'Так і не вийшло {{formatted}} допису',
      reach: 'Охоплення: {{formatted}}',
      interactions_one: '{{formatted}} взаємодія',
      interactions_few: '{{formatted}} взаємодії',
      interactions_many: '{{formatted}} взаємодій',
      interactions_other: '{{formatted}} взаємодії',
    },
    setUp: 'Налаштувати',
    notDated: 'Дат ще немає',
    loadFailed:
      'Не вдалося завантажити дописи. Цифри зʼявляться, щойно вони знову будуть доступні.',
  },
  untitled: 'цю кампанію',
  empty: {
    title: 'Кампаній ще немає',
    subtitle: 'Створіть першу кампанію, щоб почати',
  },
  archivedSection: 'Архівовані кампанії',
  archivedError: 'Не вдалося завантажити архівовані кампанії',
  archivedOn: 'Архівовано {{archivedOn}}',
  unarchive: 'Повернути з архіву',
  archivedEmpty:
    'В архіві порожньо. Архівування прибирає кампанію зі списку, нічого не видаляючи: її дописи, розклад і контент лишаються такими, як були.',
  language: {
    title: 'Мова кампанії',
    hint: 'Ogen пише мовою {{language}} підсумки матеріалів, ідеї, бриф, чернетки й дописи цієї кампанії. Щоб отримати окремий текст іншою мовою, назвіть її в запиті, наприклад «напиши це англійською». Зміниться лише цей текст.',
    unset:
      'Оберіть мову, якою має писати Ogen. Доки ви її не оберете, він пише англійською.',
    previewLoading: 'З’ясовуємо, що зміниться…',
    previewAssets_one:
      'Після збереження Ogen перечитає {{formatted}} матеріал цієї кампанії мовою {{language}} і перепише його підсумок.',
    previewAssets_few:
      'Після збереження Ogen перечитає {{formatted}} матеріали цієї кампанії мовою {{language}} і перепише їхні підсумки.',
    previewAssets_many:
      'Після збереження Ogen перечитає {{formatted}} матеріалів цієї кампанії мовою {{language}} і перепише їхні підсумки.',
    previewAssets_other:
      'Після збереження Ogen перечитає {{formatted}} матеріалу цієї кампанії мовою {{language}} і перепише їхні підсумки.',
    previewIdeas_one:
      '{{formatted}} ідею, щодо якої ще ніхто не вирішив, буде замінено новою.',
    previewIdeas_few:
      '{{formatted}} ідеї, щодо яких ще ніхто не вирішив, буде замінено новими.',
    previewIdeas_many:
      '{{formatted}} ідей, щодо яких ще ніхто не вирішив, буде замінено новими.',
    previewIdeas_other:
      '{{formatted}} ідеї, щодо яких ще ніхто не вирішив, буде замінено новими.',
    previewStays:
      'Залишаються мовою {{old}}: збережені ідеї {{kept}} · чернетки {{drafts}} · заплановані чи опубліковані дописи {{scheduled}}.',
    previewNothing:
      'Нічого переробляти: у цієї кампанії ще немає підсумків матеріалів чи відкритих ідей. Усе, що Ogen писатиме далі, буде мовою {{language}}.',
    previewFailed: 'Не вдалося з’ясувати, що зміниться.',
    previewRetry: 'Спробувати ще раз',
    previewFailedTitle: 'Мову ще не збережено',
    previewFailedBody:
      'Ogen не зміг з’ясувати, що переробить зміна мови, тож нічого не змінено. Спробуйте зберегти ще раз за хвилину.',
    dialog: {
      title: 'Писати цю кампанію мовою {{language}}?',
      body: 'Відтепер Ogen писатиме мовою {{language}} ідеї, бриф, плани, чернетки та правки Асистента для кампанії {{campaign}}.',
      assets_one: 'Буде переписано {{formatted}} підсумок матеріалу.',
      assets_few: 'Буде переписано {{formatted}} підсумки матеріалів.',
      assets_many: 'Буде переписано {{formatted}} підсумків матеріалів.',
      assets_other: 'Буде переписано {{formatted}} підсумку матеріалів.',
      allowance_one:
        'Це використає {{formatted}} з {{left}} аналізів матеріалів, що залишилися цього місяця.',
      allowance_few:
        'Це використає {{formatted}} з {{left}} аналізів матеріалів, що залишилися цього місяця.',
      allowance_many:
        'Це використає {{formatted}} з {{left}} аналізів матеріалів, що залишилися цього місяця.',
      allowance_other:
        'Це використає {{formatted}} з {{left}} аналізів матеріалів, що залишилися цього місяця.',
      ideas_one:
        '{{formatted}} ідею, щодо якої ще ніхто не вирішив, буде замінено новою мовою {{language}}.',
      ideas_few:
        '{{formatted}} ідеї, щодо яких ще ніхто не вирішив, буде замінено новими мовою {{language}}.',
      ideas_many:
        '{{formatted}} ідей, щодо яких ще ніхто не вирішив, буде замінено новими мовою {{language}}.',
      ideas_other:
        '{{formatted}} ідеї, щодо яких ще ніхто не вирішив, буде замінено новими мовою {{language}}.',
      stays:
        'Збережені ідеї ({{kept}}), чернетки ({{drafts}}) і заплановані чи опубліковані дописи ({{scheduled}}) залишаються мовою {{old}}.',
      cancel: 'Скасувати',
      confirm: 'Перейти на {{language}}',
    },
    unsupportedTitle: 'Ogen не пише цією мовою',
    unsupportedBody: 'Кампанія залишається мовою {{language}}.',
    reread_one:
      'Перечитуємо матеріали мовою {{language}} · готово {{done}} з {{formatted}}',
    reread_few:
      'Перечитуємо матеріали мовою {{language}} · готово {{done}} з {{formatted}}',
    reread_many:
      'Перечитуємо матеріали мовою {{language}} · готово {{done}} з {{formatted}}',
    reread_other:
      'Перечитуємо матеріали мовою {{language}} · готово {{done}} з {{formatted}}',
    rereadFailed:
      'Не вдалося перевірити, як просувається перечитування мовою {{language}}.',
    rereadRetry: 'Спробувати ще раз',
  },
  strategy: {
    commitment: 'Зобовʼязання',
    startDate: 'Дата початку',
    endDate: 'Дата завершення',
    noEndDate: 'Без дати завершення',
    runsOn: 'Триває без дати завершення',
    horizonWeek: 'Ogen планує на 4 тижні наперед.',
    horizonMonth: 'Ogen планує на місяць наперед.',
    endDateNeeded_one:
      'Цей тип має {{formatted}} етап, і йому потрібна дата завершення, щоб його розподілити.',
    endDateNeeded_few:
      'Цей тип має {{formatted}} етапи, і їм потрібна дата завершення, щоб їх розподілити.',
    endDateNeeded_many:
      'Цей тип має {{formatted}} етапів, і їм потрібна дата завершення, щоб їх розподілити.',
    endDateNeeded_other:
      'Цей тип має {{formatted}} етапу, і їм потрібна дата завершення, щоб їх розподілити.',
    removedByAssistant: 'Асистент прибрав: {{what}}',
    undoInThread: 'Скасувати можна в розмові',
    targets: {
      accountsTitle: 'Акаунти й типи дописів',
      platformsTitle: 'Платформи й типи дописів',
      noAccounts: 'Не вибрано жодного акаунта',
      noPlatforms: 'Не вибрано жодної платформи',
      updateFailed: 'Не вдалося оновити платформи',
    },
    scheduling: {
      title: 'Планування',
      explainer:
        'Асистент ставить кожен допис на час публікації, а потім трохи зсуває його в той чи інший бік, щоб дописи за тиждень не виходили в ту саму хвилину. Вимкнені дні пропускаються повністю.',
      time: 'Час публікації',
      timeHelp:
        'Дописи ставляться приблизно на цей час, у цьому часовому поясі, кожного дня публікацій.',
      spread: 'Відхилення',
      spreadHelp: 'Наскільки допис може відхилитися від часу публікації.',
      spreadNone: 'Точно вчасно',
      spreadMinutes_one: '± {{formatted}} хвилина',
      spreadMinutes_few: '± {{formatted}} хвилини',
      spreadMinutes_many: '± {{formatted}} хвилин',
      spreadMinutes_other: '± {{formatted}} хвилини',
      spreadHours_one: '± {{formatted}} година',
      spreadHours_few: '± {{formatted}} години',
      spreadHours_many: '± {{formatted}} годин',
      spreadHours_other: '± {{formatted}} години',
      days: 'Дні публікацій',
      everyDay: 'Публікуємо щодня.',
      skipping: 'Пропускаємо: {{days}}.',
    },
    goals: {
      title: 'Цілі',
      off: 'Без цілі за дописами — Ogen планує кампанію без цифри, якої треба досягти.',
      explainer:
        'Ціль за дописами — це те, на що Ogen орієнтується, коли планує: скільки контенту готувати для кампанії і з чим огляд порівнює поступ. Ви задаєте темп, а Ogen обчислює загальну кількість за тривалістю кампанії.',
      posts: 'Дописи',
      postsPlaceholder: 'напр., 3',
      notANumber: 'Має бути число',
      counted: 'Рахувати',
      everyWeek: 'Щотижня',
      everyMonth: 'Щомісяця',
      switchOn: 'Увімкнути',
      switchOff: 'Вимкнути',
      total: {
        needsCount: 'Тут зʼявиться загальна кількість дописів.',
        sum_one: 'усього {{formatted}} допис',
        sum_few: 'усього {{formatted}} дописи',
        sum_many: 'усього {{formatted}} дописів',
        sum_other: 'усього {{formatted}} допису',
        weeks_one: '{{formatted}} тиждень',
        weeks_few: '{{formatted}} тижні',
        weeks_many: '{{formatted}} тижнів',
        weeks_other: '{{formatted}} тижня',
        months_one: '{{formatted}} місяць',
        months_few: '{{formatted}} місяці',
        months_many: '{{formatted}} місяців',
        months_other: '{{formatted}} місяця',
        formula: '{{rate}} × {{periods}} = {{sum}}.',
        undated:
          '{{rate}}. Задайте дати кампанії — без них ціль рахується один раз: {{sum}}.',
        openEndedWeek_one:
          '{{rate}}. Без дати завершення Ogen планує по чотири тижні: {{formatted}} допис.',
        openEndedWeek_few:
          '{{rate}}. Без дати завершення Ogen планує по чотири тижні: {{formatted}} дописи.',
        openEndedWeek_many:
          '{{rate}}. Без дати завершення Ogen планує по чотири тижні: {{formatted}} дописів.',
        openEndedWeek_other:
          '{{rate}}. Без дати завершення Ogen планує по чотири тижні: {{formatted}} допису.',
        openEndedMonth_one:
          '{{rate}}. Без дати завершення Ogen планує по місяцю: {{formatted}} допис.',
        openEndedMonth_few:
          '{{rate}}. Без дати завершення Ogen планує по місяцю: {{formatted}} дописи.',
        openEndedMonth_many:
          '{{rate}}. Без дати завершення Ogen планує по місяцю: {{formatted}} дописів.',
        openEndedMonth_other:
          '{{rate}}. Без дати завершення Ogen планує по місяцю: {{formatted}} допису.',
      },
    },
    messaging: {
      title: 'Повідомлення',
      description: 'Опис',
      descriptionPlaceholder: 'Про що ця кампанія і чому це важливо?',
      keyMessages: 'Ключові повідомлення',
      keyMessagesPlaceholder: 'Головні думки, які має донести кожен матеріал.',
      askImprove:
        'Покращте бриф кампанії — зробіть його стислішим і конкретнішим.',
      askWrite:
        'Напишіть бриф кампанії: опис, цільову персону, ключові повідомлення й настанови щодо тону.',
      askFinish:
        'Допишіть бриф кампанії — заповніть те, чого бракує ({{fields}}), і не змінюйте вже написаного.',
      generateBrief: 'Створити бриф',
      improveBrief: 'Покращити бриф',
    },
    campaigns: {
      title: 'Кампанії',
      empty: 'Кампаній ще немає.',
      windowAndRate: '{{window}} · {{rate}}',
      perWeek_one: '{{formatted}} допис на тиждень',
      perWeek_few: '{{formatted}} дописи на тиждень',
      perWeek_many: '{{formatted}} дописів на тиждень',
      perWeek_other: '{{formatted}} допису на тиждень',
      perMonth_one: '{{formatted}} допис на місяць',
      perMonth_few: '{{formatted}} дописи на місяць',
      perMonth_many: '{{formatted}} дописів на місяць',
      perMonth_other: '{{formatted}} допису на місяць',
      noRate: 'Без цілі за дописами',
      noPlatforms: 'Без платформ',
      noVoice: 'Без голосу',
      defaultVoice: '{{voice}} (типовий)',
    },
  },
  type: {
    label: 'Тип кампанії',
    change: 'Змінити',
    cancel: 'Скасувати',
    locked_one:
      'Заблоковано — {{count}} допис уже заплановано на етапи цього типу.',
    locked_few:
      'Заблоковано — {{count}} дописи вже заплановано на етапи цього типу.',
    locked_many:
      'Заблоковано — {{count}} дописів уже заплановано на етапи цього типу.',
    locked_other:
      'Заблоковано — {{count}} допису вже заплановано на етапи цього типу.',
    lockedUncounted:
      'Заблоковано — на етапи цього типу вже заплановано дописи.',
    lockedToastTitle: 'Тип кампанії більше не можна змінити',
    required: 'Оберіть тип кампанії',
    none: 'Тип не задано',
    noneHint: 'Оберіть тип, щоб контент кампанії мав план, якого триматися.',
    lockedToastBody:
      'На його етапи вже заплановано дописи, тож тип повернуто. Інші ваші зміни ще не збережено.',
  },
  phases: {
    title: 'Етапи',
    derived: 'Рівномірно розподілено між датами кампанії.',
    manual: 'Дати задано вручну.',
    reset: 'Знову розподілити рівномірно',
    unscheduled:
      'Задайте дати початку й завершення, щоб побачити, коли триває кожен етап.',
    openEnded:
      'Кампанія не має дати завершення, тож її єдиний етап триває від дати початку.',
    needsEndDate:
      'Задайте дату завершення, щоб побачити, коли триває кожен етап: їх розподіляють між двома датами.',
    tooShort_one:
      'Кампанія коротша за {{count}} етап, тому її не можна розподілити.',
    tooShort_few:
      'Кампанія коротша за {{count}} етапи, тому їх не можна розподілити.',
    tooShort_many:
      'Кампанія коротша за {{count}} етапів, тому їх не можна розподілити.',
    tooShort_other:
      'Кампанія коротша за {{count}} етапу, тому їх не можна розподілити.',
    pendingDates: 'Збережіть нові дати, щоб перепланувати етапи.',
    pendingType: 'Збережіть новий тип, щоб побачити його етапи.',
    empty: 'У цього типу кампанії немає етапів.',
    loadError: 'Не вдалося завантажити етапи.',
    meta: '{{range}} · {{days}} · {{posts}}',
    explainer:
      'Кампанія проходить етапи по черзі, і Ogen пише кожен допис для того етапу, на який припадає його дата, — тож допис першого етапу працює на завдання саме цього етапу. Дати визначають, коли кампанія переходить далі.',
    howToMove:
      'Змініть дату завершення етапу, щоб дати йому більше або менше часу; наступний почнеться наступного дня.',
    timeline: 'Коли триває кожен етап',
    now: 'Зараз',
    done: 'Завершено',
    days_one: '{{count}} день',
    days_few: '{{count}} дні',
    days_many: '{{count}} днів',
    days_other: '{{count}} дня',
    ends: 'Завершується',
    endsWithCampaign: 'Завершується разом із кампанією, {{date}}',
    posts_one: '{{count}} допис',
    posts_few: '{{count}} дописи',
    posts_many: '{{count}} дописів',
    posts_other: '{{count}} допису',
    endsLabel: 'Коли завершується «{{phase}}»',
    saveError: 'Не вдалося зберегти дати етапів',
    resetError: 'Не вдалося знову розподілити етапи рівномірно',
    resetBySave:
      'Дати етапів знову розподілено рівномірно, бо змінилися дати або тип кампанії.',
  },
  settings: {
    record: 'Основні дані',
    tags: 'Теги',
    workspace: {
      title: 'Налаштування простору',
      body: 'Підключені акаунти, люди, інтеграції й тариф належать робочому простору, і всі кампанії користуються ними спільно.',
      open: 'Відкрити налаштування простору',
    },
  },
  dangerZone: {
    title: 'Небезпечна зона',
    body: 'Є два способи зупинити цю кампанію. Архівування зберігає все, і його можна скасувати; видалення прибирає кампанію та її дописи назавжди.',
    archive: {
      action: 'Архівувати кампанію',
      confirmTitle: 'Архівувати {{name}}?',
      confirmBody:
        'Кампанія зникне зі списку кампаній і більше не пропонуватиметься там, де розподіляють нову роботу. Нічого не видаляється. Її дописи, розклад, бриф і контент лишаються такими, як були, і ви будь-коли можете повернути її з архіву.',
      keep: 'Залишити активною',
      confirm: 'Архівувати кампанію',
    },
    delete: {
      action: 'Видалити кампанію',
      confirmTitle: 'Видалити {{name}}?',
      confirmBody:
        'Кампанію, її дописи й розклад буде видалено, і в застосунку їх уже не повернути. Дописи, які вже опубліковано, лишаться в соцмережах. Якщо ви просто хочете прибрати кампанію зі списку, архівуйте її.',
      keep: 'Залишити кампанію',
      confirm: 'Видалити кампанію',
    },
  },
  accountsSaveFailed: 'Не вдалося зберегти акаунти кампанії',
  createFailed: 'Не вдалося створити кампанію',
  attachFailed: {
    title: 'Не вдалося додати до цієї кампанії',
    body: 'Документ збережено, але до кампанії його не додано.',
  },
  notFound: 'Кампанію не знайдено',
  types: {
    evergreen: {
      label: 'Вічнозелений контент',
      description:
        'Контент поза часом, який зберігає цінність місяцями й роками: посібники й довідкові матеріали.',
    },
    awareness: {
      label: 'Впізнаваність',
      description: 'Познайомте з брендом людей, які його ще не зустрічали.',
    },
    engagement: {
      label: 'Залучення',
      description:
        'Дайте аудиторії те, на що хочеться відповісти, чим поділитися й до чого повернутися.',
    },
    conversion: {
      label: 'Конверсія',
      description:
        'Спонукайте до однієї конкретної дії: покупки, реєстрації, демо, підписки.',
    },
    retention: {
      label: 'Утримання',
      description:
        'Підтримуйте активність наявних клієнтів і допомагайте їм отримувати більше від того, що вони вже мають.',
    },
  },
  briefField: {
    description: 'опис',
    key_messages: 'ключові повідомлення',
  },
  unknownChannel: 'Невідомий канал',
  attention: {
    failedPosts_one: 'Не вдалося опублікувати {{formatted}} допис',
    failedPosts_few: 'Не вдалося опублікувати {{formatted}} дописи',
    failedPosts_many: 'Не вдалося опублікувати {{formatted}} дописів',
    failedPosts_other: 'Не вдалося опублікувати {{formatted}} допису',
    manualPublishDue_one: '{{formatted}} допис чекає на вашу публікацію',
    manualPublishDue_few: '{{formatted}} дописи чекають на вашу публікацію',
    manualPublishDue_many: '{{formatted}} дописів чекають на вашу публікацію',
    manualPublishDue_other: '{{formatted}} допису чекають на вашу публікацію',
    autoPublishOverdue_one: '{{formatted}} допис не вийшов вчасно',
    autoPublishOverdue_few: '{{formatted}} дописи не вийшли вчасно',
    autoPublishOverdue_many: '{{formatted}} дописів не вийшли вчасно',
    autoPublishOverdue_other: '{{formatted}} допису не вийшли вчасно',
    notPublished_one: '{{formatted}} допис так і не вийшов',
    notPublished_few: '{{formatted}} дописи так і не вийшли',
    notPublished_many: '{{formatted}} дописів так і не вийшли',
    notPublished_other: '{{formatted}} допису так і не вийшли',
    plannedTodayUnscheduled_one:
      '{{formatted}} допис на сьогодні ще не поставлено в розклад',
    plannedTodayUnscheduled_few:
      '{{formatted}} дописи на сьогодні ще не поставлено в розклад',
    plannedTodayUnscheduled_many:
      '{{formatted}} дописів на сьогодні ще не поставлено в розклад',
    plannedTodayUnscheduled_other:
      '{{formatted}} допису на сьогодні ще не поставлено в розклад',
    pipelineGap: 'На наступні 7 днів нічого не заплановано',
    slotCollision_one:
      '{{formatted}} допис припадає на той самий час: {{channels}}',
    slotCollision_few:
      '{{formatted}} дописи припадають на той самий час: {{channels}}',
    slotCollision_many:
      '{{formatted}} дописів припадають на той самий час: {{channels}}',
    slotCollision_other:
      '{{formatted}} допису припадають на той самий час: {{channels}}',
    accountMissing_one:
      '{{channel}}: {{formatted}} запланований допис, але акаунт не підключено',
    accountMissing_few:
      '{{channel}}: {{formatted}} заплановані дописи, але акаунт не підключено',
    accountMissing_many:
      '{{channel}}: {{formatted}} запланованих дописів, але акаунт не підключено',
    accountMissing_other:
      '{{channel}}: {{formatted}} запланованого допису, але акаунт не підключено',
    accountsMissing_one:
      '{{formatted}} запланований допис без підключеного акаунта: {{channels}}',
    accountsMissing_few:
      '{{formatted}} заплановані дописи без підключеного акаунта: {{channels}}',
    accountsMissing_many:
      '{{formatted}} запланованих дописів без підключеного акаунта: {{channels}}',
    accountsMissing_other:
      '{{formatted}} запланованого допису без підключеного акаунта: {{channels}}',
    accountInactive: 'Акаунт {{channel}} неактивний',
    accountsInactive: 'Неактивні акаунти: {{channels}}',
    noConnectedChannel: 'Жоден канал не має підключеного акаунта',
    noPostTypes: 'Не вибрано тип дописів: {{channels}}',
    droppedScheduled_one:
      '{{formatted}} запланований допис у {{channel}}, але це вже не канал кампанії',
    droppedScheduled_few:
      '{{formatted}} заплановані дописи у {{channel}}, але це вже не канал кампанії',
    droppedScheduled_many:
      '{{formatted}} запланованих дописів у {{channel}}, але це вже не канал кампанії',
    droppedScheduled_other:
      '{{formatted}} запланованого допису у {{channel}}, але це вже не канал кампанії',
    droppedScheduledSeveral_one:
      '{{formatted}} запланований допис у каналах, яких у кампанії вже немає: {{channels}}',
    droppedScheduledSeveral_few:
      '{{formatted}} заплановані дописи у каналах, яких у кампанії вже немає: {{channels}}',
    droppedScheduledSeveral_many:
      '{{formatted}} запланованих дописів у каналах, яких у кампанії вже немає: {{channels}}',
    droppedScheduledSeveral_other:
      '{{formatted}} запланованого допису у каналах, яких у кампанії вже немає: {{channels}}',
    dropped_one:
      '{{formatted}} допис для {{channel}}, але це вже не канал кампанії',
    dropped_few:
      '{{formatted}} дописи для {{channel}}, але це вже не канал кампанії',
    dropped_many:
      '{{formatted}} дописів для {{channel}}, але це вже не канал кампанії',
    dropped_other:
      '{{formatted}} допису для {{channel}}, але це вже не канал кампанії',
    droppedSeveral_one:
      '{{formatted}} допис для каналів, яких у кампанії вже немає: {{channels}}',
    droppedSeveral_few:
      '{{formatted}} дописи для каналів, яких у кампанії вже немає: {{channels}}',
    droppedSeveral_many:
      '{{formatted}} дописів для каналів, яких у кампанії вже немає: {{channels}}',
    droppedSeveral_other:
      '{{formatted}} допису для каналів, яких у кампанії вже немає: {{channels}}',
    outsideDates_one: '{{formatted}} допис заплановано поза датами кампанії',
    outsideDates_few: '{{formatted}} дописи заплановано поза датами кампанії',
    outsideDates_many: '{{formatted}} дописів заплановано поза датами кампанії',
    outsideDates_other: '{{formatted}} допису заплановано поза датами кампанії',
    postTypeDropped_one:
      '{{formatted}} допис має тип, якого в кампанії вже немає',
    postTypeDropped_few:
      '{{formatted}} дописи мають тип, якого в кампанії вже немає',
    postTypeDropped_many:
      '{{formatted}} дописів мають тип, якого в кампанії вже немає',
    postTypeDropped_other:
      '{{formatted}} допису мають тип, якого в кампанії вже немає',
    phaseOrphaned_one:
      '{{formatted}} допис належить до етапу, якого немає в плані «{{type}}»',
    phaseOrphaned_few:
      '{{formatted}} дописи належать до етапу, якого немає в плані «{{type}}»',
    phaseOrphaned_many:
      '{{formatted}} дописів належать до етапу, якого немає в плані «{{type}}»',
    phaseOrphaned_other:
      '{{formatted}} допису належать до етапу, якого немає в плані «{{type}}»',
    briefEmpty: 'Бриф не заповнено',
    briefPartial: 'У брифі бракує: {{fields}}',
    noDates: 'Дати кампанії не задано',
    noEndDate: 'Задайте дату завершення, щоб спланувати цю кампанію',
    noChannels: 'Не вибрано жодного каналу',
    readyNotScheduled_one: '{{formatted}} допис готовий, але не запланований',
    readyNotScheduled_few: '{{formatted}} дописи готові, але не заплановані',
    readyNotScheduled_many: '{{formatted}} дописів готові, але не заплановані',
    readyNotScheduled_other: '{{formatted}} допису готові, але не заплановані',
    nothingScheduled_one: '{{formatted}} чернетка, ще нічого не заплановано',
    nothingScheduled_few: '{{formatted}} чернетки, ще нічого не заплановано',
    nothingScheduled_many: '{{formatted}} чернеток, ще нічого не заплановано',
    nothingScheduled_other: '{{formatted}} чернетки, ще нічого не заплановано',
    channelUncovered: 'Ще немає дописів для {{channels}}',
    behindPace: 'Минуло {{elapsed}} кампанії, опубліковано {{done}}',
    endedOpenItems_one:
      'Кампанія завершилася, а {{formatted}} допис не опубліковано',
    endedOpenItems_few:
      'Кампанія завершилася, а {{formatted}} дописи не опубліковано',
    endedOpenItems_many:
      'Кампанія завершилася, а {{formatted}} дописів не опубліковано',
    endedOpenItems_other:
      'Кампанія завершилася, а {{formatted}} допису не опубліковано',
    staleDrafts_one: '{{formatted}} чернетка без змін уже два тижні',
    staleDrafts_few: '{{formatted}} чернетки без змін уже два тижні',
    staleDrafts_many: '{{formatted}} чернеток без змін уже два тижні',
    staleDrafts_other: '{{formatted}} чернетки без змін уже два тижні',
    action: {
      reviewPosts: 'Переглянути дописи',
      publishNow: 'Опублікувати зараз',
      checkPosts: 'Перевірити дописи',
      schedulePosts: 'Запланувати дописи',
      connectAccounts: 'Підключити акаунти',
      connectAccount: 'Підключити акаунт',
      reconnect: 'Підключити знову',
      choosePostTypes: 'Обрати типи дописів',
      reassignPosts: 'Перерозподілити дописи',
      startBrief: 'Почати бриф',
      completeBrief: 'Доповнити бриф',
      setEndDate: 'Задати дату завершення',
      addPosts: 'Додати дописи',
      reviewDrafts: 'Переглянути чернетки',
    },
  },
  checks: {
    dates: 'Дати кампанії',
    datesFrom: 'Від {{date}}, без дати завершення',
    endDateNeeded: 'Кампанії потрібна дата завершення',
    endDateNeededDetail_one:
      'Її тип має {{formatted}} етап, який розподіляють між датами початку й завершення.',
    endDateNeededDetail_few:
      'Її тип має {{formatted}} етапи, які розподіляють між датами початку й завершення.',
    endDateNeededDetail_many:
      'Її тип має {{formatted}} етапів, які розподіляють між датами початку й завершення.',
    endDateNeededDetail_other:
      'Її тип має {{formatted}} етапу, які розподіляють між датами початку й завершення.',
    datesIncomplete: 'Дати кампанії неповні',
    datesIncompleteDetail:
      'Задано лише завершення; розклад починається з дати початку.',
    noDates: 'Дати кампанії не задано',
    noDatesDetail:
      'Дати окреслюють кампанію — за ними рахуються розклад і темп.',
    channels: 'Канали',
    noChannelsDetail:
      'Канали визначають, де публікує ця кампанія і які формати дописів їй доступні.',
    notConnected: 'Акаунт не підключено: {{channels}}',
    notConnectedDetail:
      'Щоб публікувати в каналі, до нього треба підключити акаунт.',
    noPostTypesDetail:
      'Типи дописів підказують Ogen, що писати: текстовий допис, допис із зображенням, карусель.',
    publishing: 'Публікує в {{channels}}',
    publishingPartly:
      'Публікує в {{channels}} (не готово {{notReady}} з {{total}})',
  },
}
