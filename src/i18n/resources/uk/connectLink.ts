import type { UkrainianTranslation } from '../uk'

export const connectLink: UkrainianTranslation['connectLink'] = {
  eyebrow: 'Запит на підключення',
  loading: 'Відкриваємо посилання…',
  someone: 'Хтось',
  closePage: 'Можете закрити цю сторінку.',
  landing: {
    title: 'Підключіть {{platform}} до {{workspace}}',
    reconnectTitle: 'Знову підключіть {{platform}} до {{workspace}}',
    subtitle:
      '{{sender}} просить вас підключити акаунт {{platform}}, щоб команда могла публікувати в ньому з Ogen.',
    reconnectSubtitle:
      '{{sender}} просить вас знову увійти в {{platform}}, щоб дописи команди й далі виходили.',
    waitingPosts_one: '{{formatted}} допис чекає на публікацію',
    waitingPosts_few: '{{formatted}} дописи чекають на публікацію',
    waitingPosts_many: '{{formatted}} дописів чекають на публікацію',
    waitingPosts_other: '{{formatted}} допису чекає на публікацію',
    sameAccount: 'Увійдіть у {{platform}} з акаунтом, який керує {{account}}.',
    ableTo: 'Після підключення {{workspace}} зможе:',
    canPublish: 'Планувати й публікувати в ньому дописи',
    canMeasure: 'Бачити, як ці дописи працюють',
    noPassword:
      'Ви входите на самому {{platform}}. Ogen ніколи не бачить ваш пароль.',
    continue: 'Продовжити з {{platform}}',
    footnote:
      'Акаунт Ogen не потрібен. Посилання спрацює один раз, до {{date}}.',
    notExpecting: 'Не чекали на це? Закрийте сторінку, і нічого не станеться.',
    previewNote:
      'Так ваше посилання бачитимуть вони. Відкриття тут не рахується як їхній візит.',
  },
  choose: {
    title: 'Виберіть сторінку для підключення',
    subtitle:
      'Ваш акаунт {{platform}} керує кількома сторінками. Виберіть ту, у якій публікуватиме {{workspace}}.',
    subtitleNoWorkspace:
      'Ваш акаунт {{platform}} керує кількома сторінками. Виберіть ту, яку треба підключити.',
    legend: 'Ваші сторінки {{platform}}',
    alreadyIn: 'Уже підключено до {{workspace}}',
    already: 'Уже підключено',
    submit: 'Підключити {{name}}',
    submitNone: 'Підключити',
    signedInAs:
      'Ви увійшли в {{platform}} як {{name}}. Вибір лишається відкритим 15 хвилин.',
    staysOpen: 'Вибір лишається відкритим 15 хвилин.',
    wrongAccount: 'Не той акаунт {{platform}}? <start>Почніть знову</start>',
    expiredTitle: 'Час на вибір минув',
    expiredSubtitle:
      'Список сторінок відкритий 15 хвилин. Почніть знову з посилання, щоб увійти ще раз.',
    startAgainButton: 'Почати знову',
    alreadyError: 'Ця сторінка вже підключена до {{workspace}}. Виберіть іншу.',
    alreadyErrorNoWorkspace: 'Ця сторінка вже підключена. Виберіть іншу.',
    limitError:
      'Робочий простір зараз не може додати ще один акаунт. Повідомте людину, яка надіслала посилання.',
    invalidTarget: 'Ця сторінка більше недоступна. Почніть знову з посилання.',
  },
  done: {
    title: '{{account}} підключено',
    subtitle: 'Тепер це частина {{workspace}} в Ogen.',
    alreadyTitle: '{{account}} уже підключено',
    alreadySubtitle: '{{account}} уже підключено до {{workspace}}.',
    yourAccount: 'Ваш акаунт {{platform}}',
    connected: '{{workspace}} тепер може в ньому публікувати.',
    nothingChanged: 'Нічого не змінилося, тож більше нічого робити не треба.',
    takeAway:
      'Ви будь-коли можете забрати доступ у {{workspace}} в налаштуваннях {{platform}}.',
  },
  failure: {
    noPageTitle: '{{platform}} не надав доступу до сторінки',
    noPageSubtitle:
      'Коли {{platform}} запитає, дозвольте доступ до сторінки чи профілю, якими ви керуєте, і спробуйте знову.',
    upstreamTitle: 'Не вдалося зв’язатися з {{platform}}',
    upstreamSubtitle: 'Вхід не завершився. Спробуйте ще раз за мить.',
    cancelledSubtitle:
      'Вхід скасовано, перш ніж він завершився. Спробуйте знову, коли будете готові.',
    wrongAccountTitle: 'Це інший акаунт {{platform}}',
    wrongAccountSubtitle:
      'Увійдіть у {{platform}} з акаунтом, який керує {{account}}, і спробуйте знову.',
    limitTitle: 'Зараз підключити не вийде',
  },
  errors: {
    limitReached:
      '{{workspace}} зараз не може додати ще один акаунт. Повідомте {{sender}}.',
    busy: 'Хтось саме входить за цим посиланням. Спробуйте ще раз за мить.',
    rateLimited: 'Забагато спроб. Зачекайте хвилину і спробуйте знову.',
    upstream: 'Не вдалося зв’язатися з {{platform}}. Спробуйте ще раз за мить.',
  },
  dead: {
    title: 'Це посилання більше не працює',
    subtitle:
      'Можливо, воно спливло, ним уже скористалися або його вимкнули. Попросіть нове в того, хто його надіслав.',
  },
  loadFailed: {
    title: 'Не вдалося відкрити посилання',
    subtitle: 'Перевірте з’єднання і спробуйте знову.',
  },
}
