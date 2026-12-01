import type { UkrainianTranslation } from '../uk'

export const validation: UkrainianTranslation['validation'] = {
  firstName: {
    required: 'Вкажіть імʼя',
    tooLong: 'Імʼя може містити не більше 50 символів',
    whitespace: 'Імʼя не може складатися лише з пробілів',
  },
  lastName: {
    required: 'Вкажіть прізвище',
    tooLong: 'Прізвище може містити не більше 50 символів',
    whitespace: 'Прізвище не може складатися лише з пробілів',
  },
  organizationName: {
    required: 'Вкажіть назву організації',
    tooLong: 'Назва організації може містити не більше 100 символів',
    whitespace: 'Назва організації не може складатися лише з пробілів',
  },
  email: {
    required: 'Вкажіть електронну пошту',
    invalid: 'Неправильний формат електронної пошти',
  },
  password: {
    required: 'Введіть пароль',
    tooShort: 'Пароль має містити щонайменше 8 символів',
    needsUppercase: 'Має містити велику літеру',
    needsLowercase: 'Має містити малу літеру',
    needsDigit: 'Має містити цифру',
  },
  confirmPassword: {
    required: 'Підтвердьте пароль',
    mismatch: 'Паролі не збігаються',
  },
  passwordRules: {
    minChars: 'Мін. 8 символів',
    uppercase: 'велика літера',
    lowercase: 'мала літера',
    digit: 'цифра',
    separator: ', ',
    lastSeparator: ' і ',
  },
}
