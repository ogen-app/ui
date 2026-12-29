import { useTranslation } from 'react-i18next'

/** Keys drawn as symbols rather than words. */
const SYMBOL: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
}
const WORD_KEYS = ['Enter', 'Escape', 'Home', 'End'] as const

/**
 * How a key's cap reads: a symbol, a word in the language, or the key. The
 * table writes the space bar as `' '`, which would otherwise be a blank tile.
 */
export function useKeyCap() {
  const { t } = useTranslation()
  return (key: string) =>
    key === ' '
      ? t('shortcuts.key.Space')
      : (SYMBOL[key] ??
        ((WORD_KEYS as readonly string[]).includes(key)
          ? t(`shortcuts.key.${key as (typeof WORD_KEYS)[number]}`)
          : key))
}
