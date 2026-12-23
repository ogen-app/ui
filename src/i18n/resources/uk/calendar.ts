import type { UkrainianTranslation } from '../uk'

export const calendar: UkrainianTranslation['calendar'] = {
  unscheduled: 'Незаплановані',
  unscheduledPosts: 'Незаплановані дописи',
  settings: 'Налаштування календаря',

  viewWeek: 'Тиждень',
  viewMonth: 'Місяць',

  previousWeek: 'Попередній тиждень',
  nextWeek: 'Наступний тиждень',
  previousMonth: 'Попередній місяць',
  nextMonth: 'Наступний місяць',

  preferences: 'НАЛАШТУВАННЯ',
  daysVisibility: 'ВИДИМІСТЬ ДНІВ',
  firstDayOfWeek: 'Перший день тижня',
  statusColourAlways:
    'Колір статусу вздовж лівого краю картки показано завжди.',
  notAPublishingDay: 'Не день публікацій',
  seriesDay: 'У цей день виходить серія',
  showDay: 'Показувати день: {{day}}',

  field: {
    status: 'Мітка статусу',
    time: 'Час',
    title: 'Назва',
    platform: 'Платформа',
    account: 'Акаунт',
  },
  fieldNoteStatus: 'Пише статус словами й виносить час в окремий рядок',
  showFieldOnWeek: 'Показувати «{{field}}» на картці тижня',
  showFieldOnMonth: 'Показувати «{{field}}» на картці місяця',

  untitledCampaign: 'Кампанія без назви',

  loadFailed:
    'Не вдалося завантажити ваші дописи — календар заповниться, щойно вони знову будуть доступні.',
  loadFailedCampaign:
    'Не вдалося завантажити дописи цієї кампанії — календар заповниться, щойно вони знову будуть доступні.',

  imagePreviews: 'Показувати картки як превʼю зображень',
  imagePreviewsNote:
    'Лише для дописів із зображенням, а в місяці — лише в дні, де для нього є місце',
  weekCard: 'КАРТКА ТИЖНЯ',
  monthCard: 'КАРТКА МІСЯЦЯ',

  addPostOn: 'Додати допис на {{date}}',
  addPostTo: 'Додати допис до кампанії',
  density_one: '{{date}}: {{count}} допис — відкрити тиждень',
  density_few: '{{date}}: {{count}} дописи — відкрити тиждень',
  density_many: '{{date}}: {{count}} дописів — відкрити тиждень',
  density_other: '{{date}}: {{count}} допису — відкрити тиждень',
  densityTicked_one: 'Позначено: {{formatted}}',
  densityTicked_few: 'Позначено: {{formatted}}',
  densityTicked_many: 'Позначено: {{formatted}}',
  densityTicked_other: 'Позначено: {{formatted}}',
  today: 'Сьогодні',

  notScheduled: 'Не заплановано',
  readyToSchedule: 'Готові до планування',
  noneReady: 'Немає нічого готового до планування',
  needsAccount: 'Потрібен акаунт',
  accountGap: {
    noPlatform: 'Оберіть платформу',
    noAccount: 'Підключіть акаунт',
    chooseAccount: 'Оберіть акаунт',
    accountGone: 'Акаунт відключено',
  },
  justWritten: 'ЩОЙНО НАПИСАНО',
  fromIdeas_one: 'з {{formatted}} ідеї',
  fromIdeas_few: 'з {{formatted}} ідей',
  fromIdeas_many: 'з {{formatted}} ідей',
  fromIdeas_other: 'з {{formatted}} ідеї',

  addPost: 'Додати допис',

  dateLocked: 'Дату цього допису заблоковано',

  empty: {
    calendarTitle: 'Ваш календар порожній',
    calendarSubtitle:
      'Додайте перший допис — він зʼявиться тут, готовий до планування.',
    listTitle: 'Дописів ще немає',
    listSubtitle: 'Додайте перший допис, щоб почати наповнювати цю кампанію.',
    panelTitle: 'Усе заплановано',
    panelSubtitle:
      'Дописи без дати чекають тут — перетягніть сюди допис із календаря або додайте новий.',
    workspaceTitle: 'Поки нічого не заплановано',
    workspaceSubtitle:
      'Дописи створюються всередині кампанії. Заплануйте допис — і він зʼявиться тут, хоч би до якої кампанії належав.',
    workspacePanelSubtitle:
      'Дописи без дати чекають тут — перетягніть допис у календар, щоб призначити йому дату.',
    workspaceListTitle: 'Дописів ще немає',
    workspaceListSubtitle:
      'Дописи створюються всередині кампанії. Додайте допис там — і він зʼявиться тут, хоч би до якої кампанії належав.',
  },
  saveFailed: 'Не вдалося зберегти налаштування календаря',
}
