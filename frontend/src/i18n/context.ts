import { createContext, useContext } from 'react'
import type { Formatters } from '../lib/format'
import type { Dictionary } from './en'

export type Language = 'en' | 'ru'

export interface I18nValue {
  language: Language
  setLanguage: (language: Language) => void
  t: Dictionary
  fmt: Formatters
  errorText: (error: unknown) => string
}

export const I18nContext = createContext<I18nValue | null>(null)

export function useI18n() {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n must be used inside I18nProvider')
  return value
}
