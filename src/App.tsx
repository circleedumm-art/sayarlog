import { useEffect, type ReactNode } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, MotionConfig } from 'framer-motion'
import { LogoMark } from './components/Logo'
import { ConflictDialog } from './components/ConflictDialog'
import { NoticeBanner } from './components/NoticeBanner'
import { TopBar } from './components/TopBar'
import { PreferencesProvider, usePreferences } from './lib/preferences'
import { DataProvider, useData } from './lib/store'
import { ThemeProvider } from './lib/theme'
import { AccountPage } from './pages/Account'
import { CalendarPage } from './pages/Calendar'
import { DashboardPage } from './pages/Dashboard'
import { HistoryPage } from './pages/History'
import { LogSessionPage } from './pages/LogSession'
import { NotFoundPage } from './pages/NotFound'
import { SettingsPage } from './pages/Settings'
import { StudentProfilePage } from './pages/StudentProfile'

function AppShell() {
  const location = useLocation()
  const { notice, dismissNotice } = useData()

  // Start each page at the top after navigating.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />

      <div className="mx-auto w-full max-w-6xl px-4 pt-5 empty:hidden sm:px-6 lg:px-8">
        <AnimatePresence>
          {notice ? <NoticeBanner key="notice" message={notice} onDismiss={dismissNotice} /> : null}
        </AnimatePresence>
      </div>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
        <AnimatePresence mode="wait" initial={false}>
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/log" element={<LogSessionPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/students/:id" element={<StudentProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AnimatePresence>
      </main>

      <ConflictDialog />

      <footer className="mx-auto w-full max-w-6xl px-4 pb-7 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-2 border-t border-line pt-5 text-[11.5px] text-ink-mute sm:flex-row">
          <p className="flex items-center gap-2 text-center sm:text-left">
            <LogoMark className="h-4 w-4" />
            SayarLog · CEFR Student Progress &amp; Micro-Assessment
          </p>
          <p>Calm records for thoughtful teaching.</p>
        </div>
      </footer>
    </div>
  )
}

function MotionBoundary({ children }: { children: ReactNode }) {
  const { motionEnabled } = usePreferences()
  return (
    <MotionConfig reducedMotion={motionEnabled ? 'user' : 'always'}>{children}</MotionConfig>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <PreferencesProvider>
          <MotionBoundary>
            <DataProvider>
              <BrowserRouter>
                <AppShell />
              </BrowserRouter>
            </DataProvider>
          </MotionBoundary>
        </PreferencesProvider>
      </ThemeProvider>
    </MotionConfig>
  )
}
