import { type ReactNode, useEffect, useMemo, useState } from 'react'
import type { BaseError } from 'viem'
import { ApiError } from '../api/client'
import { createFormatters } from '../lib/format'
import { I18nContext, type Language } from './context'
import { en } from './en'
import { ru } from './ru'

const LANGUAGE_KEY = 'language'

const dictionaries = { en, ru }

const initialLanguage = (): Language => {
  const saved = localStorage.getItem(LANGUAGE_KEY)
  if (saved === 'en' || saved === 'ru') return saved
  return navigator.language.startsWith('ru') ? 'ru' : 'en'
}

const rawMessages = (error: unknown) =>
  error instanceof ApiError
    ? error.messages
    : [(error as BaseError | null)?.shortMessage ?? (error as Error | null)?.message ?? 'Unknown error']

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(initialLanguage)

  useEffect(() => {
    localStorage.setItem(LANGUAGE_KEY, language)
    document.documentElement.lang = language
  }, [language])

  const value = useMemo(() => {
    const t = dictionaries[language]
    return {
      language,
      setLanguage,
      t,
      fmt: createFormatters(t),
      errorText: (error: unknown) =>
        rawMessages(error)
          .map((message) => t.knownErrors[message] ?? message)
          .join('. '),
    }
  }, [language])

  return <I18nContext value={value}>{children}</I18nContext>
}
