import { Link, NavLink, useNavigate } from 'react-router'
import { useAuth } from '../auth/context'
import { useI18n } from '../i18n/context'
import { NotificationBell } from '../notifications/NotificationBell'
import { Dropdown, MenuItem } from './Dropdown'
import { PreferencesMenu } from './PreferencesMenu'
import { ButtonLink } from './ui'
import { WalletButton } from './WalletButton'

const links = [
  { to: '/', key: 'markets' },
  { to: '/lend', key: 'lend' },
  { to: '/requests', key: 'requests' },
  { to: '/portfolio', key: 'portfolio' },
] as const

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-[13px] transition-colors ${isActive ? 'bg-field text-fg' : 'text-muted hover:text-fg'}`

export function Header() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const { t } = useI18n()

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-[70px] max-w-6xl items-center gap-2 px-4">
        <Dropdown
          align="left"
          className="w-48"
          trigger={() => (
            <button
              type="button"
              aria-label={t.nav.menu}
              className="flex size-10 items-center justify-center rounded-lg text-muted hover:bg-field md:hidden"
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            </button>
          )}
        >
          {(close) =>
            links.map((link) => (
              <MenuItem
                key={link.to}
                onClick={() => {
                  close()
                  navigate(link.to)
                }}
              >
                {t.nav[link.key]}
              </MenuItem>
            ))
          }
        </Dropdown>

        <Link to="/" className="mr-4 flex items-center gap-2">
          <img src="/favicon.svg" alt="" className="size-7" />
          <span className="hidden text-[15px] sm:inline">P2P Lending</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end className={navClass}>
              {t.nav[link.key]}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <PreferencesMenu />
          {user && <NotificationBell />}
          <WalletButton />
          {user ? (
            <Dropdown
              className="w-48"
              trigger={() => (
                <button
                  type="button"
                  aria-label={t.nav.account}
                  className="flex size-10 items-center justify-center rounded-lg bg-field text-[13px] uppercase hover:bg-hover"
                >
                  {user.displayName.charAt(0)}
                </button>
              )}
            >
              {(close) => (
                <>
                  <p className="truncate px-3 py-2 text-xs text-subtle">{user.email}</p>
                  <MenuItem
                    onClick={() => {
                      close()
                      navigate('/profile')
                    }}
                  >
                    {t.nav.profile}
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      close()
                      signOut()
                    }}
                  >
                    {t.nav.logOut}
                  </MenuItem>
                </>
              )}
            </Dropdown>
          ) : (
            <ButtonLink to="/login" variant="secondary">
              {t.nav.logIn}
            </ButtonLink>
          )}
        </div>
      </div>
    </header>
  )
}
