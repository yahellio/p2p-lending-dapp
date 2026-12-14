import { useEffect, useState } from 'react'
import { useI18n } from '../i18n/context'
import { Dropdown } from './Dropdown'
import { CheckIcon } from './ui'

type Theme = 'dark' | 'light'

const THEME_KEY = 'theme'

const currentTheme = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')

function PreferenceOption({
  selected,
  onClick,
  children,
}: {
  selected: boolean
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[13px] transition-colors ${
        selected ? 'bg-hover text-fg' : 'text-muted hover:bg-hover hover:text-fg'
      }`}
    >
      <span>{children}</span>
      {selected && <CheckIcon className="size-4 text-primary" />}
    </button>
  )
}

export function PreferencesMenu() {
  const { t, language, setLanguage } = useI18n()
  const [theme, setTheme] = useState(currentTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  return (
    <Dropdown
      className="w-60 max-sm:left-0 max-sm:right-auto"
      trigger={() => (
        <button
          type="button"
          aria-label={t.preferences.title}
          className="flex size-10 items-center justify-center rounded-lg text-muted hover:bg-field hover:text-fg"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5s1.1-6.1 3.4-8.5Z" />
          </svg>
        </button>
      )}
    >
      {() => (
        <div className="flex flex-col gap-3 p-2">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-subtle">{t.preferences.language}</span>
            <div className="-mx-2 flex flex-col gap-0.5">
              {(
                [
                  { value: 'en', label: 'English' },
                  { value: 'ru', label: 'Русский' },
                ] as const
              ).map((option) => (
                <PreferenceOption
                  key={option.value}
                  selected={language === option.value}
                  onClick={() => setLanguage(option.value)}
                >
                  {option.label}
                </PreferenceOption>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-subtle">{t.preferences.theme}</span>
            <div className="-mx-2 flex flex-col gap-0.5">
              {(
                [
                  { value: 'dark', label: t.preferences.dark },
                  { value: 'light', label: t.preferences.light },
                ] as const
              ).map((option) => (
                <PreferenceOption
                  key={option.value}
                  selected={theme === option.value}
                  onClick={() => setTheme(option.value)}
                >
                  {option.label}
                </PreferenceOption>
              ))}
            </div>
          </div>
        </div>
      )}
    </Dropdown>
  )
}
