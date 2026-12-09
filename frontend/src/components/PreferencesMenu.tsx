import { useState } from 'react'
import { useI18n } from '../i18n/context'
import { Dropdown } from './Dropdown'
import { Segmented } from './ui'

type Theme = 'dark' | 'light'

const THEME_KEY = 'theme'

const currentTheme = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')

export function PreferencesMenu() {
  const { t, language, setLanguage } = useI18n()
  const [theme, setTheme] = useState(currentTheme)

  const changeTheme = (next: Theme) => {
    document.documentElement.dataset.theme = next
    localStorage.setItem(THEME_KEY, next)
    setTheme(next)
  }

  return (
    <Dropdown
      className="w-60"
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
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-subtle">{t.preferences.language}</span>
            <Segmented
              options={[
                { value: 'en', label: 'English' },
                { value: 'ru', label: 'Русский' },
              ]}
              value={language}
              onChange={setLanguage}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-subtle">{t.preferences.theme}</span>
            <Segmented
              options={[
                { value: 'dark', label: t.preferences.dark },
                { value: 'light', label: t.preferences.light },
              ]}
              value={theme}
              onChange={changeTheme}
            />
          </div>
        </div>
      )}
    </Dropdown>
  )
}
