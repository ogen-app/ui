import type { UkrainianTranslation } from '../uk'

export const common: UkrainianTranslation['common'] = {
  clear: 'Очистити',
  today: 'Сьогодні',
  cancel: 'Скасувати',
  close: 'Закрити',
  done: 'Готово',
  save: 'Зберегти',
  tryAgain: 'Спробувати ще раз',
  trying: 'Пробуємо…',
  loading: 'Завантаження…',
  somethingWentWrong: 'Щось пішло не так.',
  opensInNewTab: 'Відкривається в новій вкладці',
  /** A toast after something was put on the clipboard. */
  copied: 'Скопійовано',
  /** The clipboard refused, or the browser has none here. */
  copyFailed:
    'Не вдалося скопіювати. Виділіть текст і скопіюйте його самостійно.',
  /** Leaving a settings page with edits its Save has not sent. */
  unsaved: {
    title: 'Піти без збереження?',
    body: 'Зміни на цій сторінці не збережено. Якщо піти зараз, їх буде втрачено.',
    stay: 'Продовжити редагування',
    discard: 'Відкинути',
  },
  dismiss: 'Закрити сповіщення',
  saving: 'Збереження…',
  loadingPage: 'ЗАВАНТАЖЕННЯ',
  hideExplanation: 'Сховати це пояснення',
  panel: 'Панель',
  tags: {
    add: 'Додати тег…',
    remove: 'Прибрати {{name}}',
    create: 'Створити «{{name}}»',
  },
  pickDate: 'Виберіть дату',
}
