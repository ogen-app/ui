import type { UkrainianTranslation } from '../uk'

export const activity: UkrainianTranslation['activity'] = {
  stub: {
    campaignTitle: 'Тут буде активність цієї кампанії',
    campaignBody:
      'Та сама стрічка, що й у робочому просторі, але лише з тим, що відбулося в цій кампанії.',
  },
  title: 'Активність',
  loadFailed: 'Не вдалося завантажити активність',
  unavailable: {
    notifications:
      'Не вдалося завантажити сповіщення — показуємо лише щоденні звіти.',
    reports:
      'Не вдалося завантажити щоденні звіти — показуємо те, що записувалося в міру подій.',
    links:
      'Не вдалося завантажити зведення кампаній — деякі записи можуть не вести туди, про що вони.',
  },
  truncated:
    'Показано найновіші записи ({{entries}}) і останні дні, коли щось відбувалося ({{days}}).',
  empty: {
    title: 'Поки нічого не відбулося',
    subtitle:
      'Сюди потрапляють опубліковані дописи, дописи, які не вдалося опублікувати, і звіт за кожен день — у міру того, як це стається.',
  },
  needsYou: {
    title: 'Потребує уваги',
    showMore_one: 'Показати ще {{formatted}}',
    showMore_few: 'Показати ще {{formatted}}',
    showMore_many: 'Показати ще {{formatted}}',
    showMore_other: 'Показати ще {{formatted}}',
    allSet: 'Усе гаразд',
    allSetBody:
      'У жодній кампанії нічого не зламалося, не прострочено і не спливає. Якщо це зміниться, ви побачите це тут.',
  },
  unread: 'Непрочитане',
  recent: 'Нове',
  seenBefore: 'Переглянуто раніше',
  today: 'Сьогодні',
  yesterday: 'Учора',
  entry: {
    reportTitle: 'Щоденний звіт',
    task_created: 'Додано завдання — «{{title}}»',
    task_completed: 'Завдання виконано — «{{title}}»',
    task_resolved: 'Завдання вирішилося саме собою — «{{title}}»',
  },
  notification: {
    connectionExpiring: 'Підключення {{channel}} скоро спливає',
    connectionActionRequired: 'Підключення {{channel}} треба відновити',
    postPublished: 'Допис у {{channel}} опубліковано',
    postPublishFailed: 'Не вдалося опублікувати допис у {{channel}}',
    postFirstCommentFailed: 'Не вдалося опублікувати перший коментар до допису',
    billingTrialEndedUnpaid:
      'Безкоштовний місяць завершився, а тариф не обрано, тож ваші акаунти соцмереж відключено. Оберіть тариф, щоб підключити їх знову.',
    postManualPublishDue: 'Настав час опублікувати допис вручну',
    assetReady: 'Документ оброблено',
    assetIngestFailed: 'Не вдалося обробити документ',
    urlAssetCrawled: 'Посилання прочитано',
    urlAssetFailed: 'Не вдалося прочитати посилання',
    campaignContentPlanReady_one: 'Контент-план готовий — {{count}} допис',
    campaignContentPlanReady_few: 'Контент-план готовий — {{count}} дописи',
    campaignContentPlanReady_many: 'Контент-план готовий — {{count}} дописів',
    campaignContentPlanReady_other: 'Контент-план готовий — {{count}} допису',
    contentPlanFailed: 'Не вдалося створити контент-план',
    assistantCompleted: 'Асистент виконав ваш запит',
    assistantFailed: 'Асистентові не вдалося виконати ваш запит',
    assessmentCompleted: 'Оцінка якості готова',
    assessmentFailed: 'Не вдалося завершити оцінку якості',
    pluginConnected: 'Плагін Figma підключено: {{label}}',
    connectInviteConnected:
      '{{name}} підключили {{account}} вашим посиланням {{channel}}',
    connectInviteConnectedNoName:
      '{{account}} підключено вашим посиланням {{channel}}',
    connectInviteConnectedNoAccount:
      'Ваше посилання {{channel}} підключило акаунт',
    connectInviteFailed:
      '{{name}} не вдалося підключити {{channel}} вашим посиланням',
    connectInviteFailedNoName: 'Ваше посилання {{channel}} не спрацювало',
    connectInviteExpired:
      'Ваше посилання {{channel}} для {{name}} спливло невикористаним',
    connectInviteExpiredNoName:
      'Ваше посилання {{channel}} спливло невикористаним',
    entitlement: {
      seats: {
        reached: 'Усі місця за вашим тарифом зайнято: {{limit}}',
        approaching: 'Зайнято місць за вашим тарифом: {{current}} з {{limit}}',
      },
      campaigns: {
        reached: 'Активні всі кампанії, які дозволяє ваш тариф: {{limit}}',
        approaching:
          'Активних кампаній: {{current}} з {{limit}}, які дозволяє ваш тариф',
      },
      documents: {
        reached: 'Банк контенту заповнено (ліміт документів: {{limit}})',
        approaching: 'Документів у банку контенту: {{current}} з {{limit}}',
      },
      storage: {
        reached: 'Сховище медіа заповнено: {{limit}}',
        approaching: 'Сховище медіа заповнено на {{current}} з {{limit}}',
      },
    },
  },
  report: {
    label: {
      published: 'Опубліковано',
      failed: 'Не вийшло',
      created: 'Створено',
      campaigns: 'Кампанії',
    },
    published_one: 'Опубліковано {{count}} допис',
    published_few: 'Опубліковано {{count}} дописи',
    published_many: 'Опубліковано {{count}} дописів',
    published_other: 'Опубліковано {{count}} допису',
    failed_one: '{{count}} допис не вийшов',
    failed_few: '{{count}} дописи не вийшли',
    failed_many: '{{count}} дописів не вийшло',
    failed_other: '{{count}} допису не вийшло',
    created_one: 'Створено {{count}} допис',
    created_few: 'Створено {{count}} дописи',
    created_many: 'Створено {{count}} дописів',
    created_other: 'Створено {{count}} допису',
    campaignsCreated_one: 'Запущено {{count}} кампанію',
    campaignsCreated_few: 'Запущено {{count}} кампанії',
    campaignsCreated_many: 'Запущено {{count}} кампаній',
    campaignsCreated_other: 'Запущено {{count}} кампанії',
    scheduled_one: '{{count}} запланований',
    scheduled_few: '{{count}} заплановані',
    scheduled_many: '{{count}} запланованих',
    scheduled_other: '{{count}} запланованого',
    byChannel: 'Опубліковано за каналами',
    didNotGoOut: 'Не вийшли',
    createdBy: 'Автори',
    campaignsStarted: 'Запущені кампанії',
    status: {
      failed: 'Не вдалося опублікувати',
      notPublished: 'Так і не опубліковано',
    },
    formerMember: 'Колишній учасник',
    noAuthor: 'Не зазначено',
    loading: 'Підбиваємо підсумки дня…',
    loadFailed: 'Не вдалося завантажити цей звіт.',
    nothing: 'Цього дня нічого не відбулося.',
    coverage:
      'Пораховано за дописами цього робочого простору, за календарним днем у часовому поясі {{zone}}.',
  },
}
