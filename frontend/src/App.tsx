import { Outlet, Route, Routes } from 'react-router'
import { RequireAuth } from './auth/RequireAuth'
import { Header } from './components/Header'
import { ButtonLink, Empty } from './components/ui'
import { useI18n } from './i18n/context'
import { NotificationsListener } from './notifications/NotificationsListener'
import { AuthPage } from './pages/AuthPage'
import { LendPage } from './pages/LendPage'
import { LoanPage } from './pages/LoanPage'
import { MarketsPage } from './pages/MarketsPage'
import { PortfolioPage } from './pages/PortfolioPage'
import { ProfilePage } from './pages/ProfilePage'
import { RequestsPage } from './pages/RequestsPage'

function Layout() {
  return (
    <>
      <Header />
      <NotificationsListener />
      <main className="mx-auto max-w-6xl px-4 py-8 md:py-12">
        <Outlet />
      </main>
    </>
  )
}

function NotFound() {
  const { t } = useI18n()
  return (
    <Empty>
      <p className="mb-4">{t.notFound.title}</p>
      <ButtonLink to="/" variant="secondary">
        {t.notFound.back}
      </ButtonLink>
    </Empty>
  )
}

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<MarketsPage />} />
        <Route path="loans/:id" element={<LoanPage />} />
        <Route path="lend" element={<LendPage />} />
        <Route path="requests" element={<RequestsPage />} />
        <Route path="portfolio" element={<PortfolioPage />} />
        <Route path="login" element={<AuthPage mode="login" />} />
        <Route path="register" element={<AuthPage mode="register" />} />
        <Route
          path="profile"
          element={
            <RequireAuth>
              <ProfilePage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
