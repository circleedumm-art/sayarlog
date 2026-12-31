import { useEffect, useRef, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, MotionConfig } from 'framer-motion'
import { LogoMark } from './components/Logo'
import { BottomNav } from './components/BottomNav'
import { ConflictDialog } from './components/ConflictDialog'
import { FestivalOverlay } from './components/FestivalOverlay'
import { NoticeBanner } from './components/NoticeBanner'
import { TopBar } from './components/TopBar'
import { PreferencesProvider, usePreferences } from './lib/preferences'
import { SayarCheckLiveProvider } from './lib/sayarcheckSync'
import { DataProvider, useData } from './lib/store'
import { ThemeProvider, useTheme } from './lib/theme'
import type { ColorMode, SayarCheckConfig, ThemeId } from './types'
import {
  DEFAULT_SAYARCHECK_BASE_URL,
  normalizeSayarCheckConfig,
} from './services/sayarcheckBridge'
import { AccountPage } from './pages/Account'
import { CalendarPage } from './pages/Calendar'
import { DashboardPage } from './pages/Dashboard'
import { LogSessionPage } from './pages/LogSession'
import { NotFoundPage } from './pages/NotFound'
import { SettingsPage, TeachingPage } from './pages/Settings'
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
      <FestivalOverlay />

      <div className="mx-auto w-full max-w-6xl px-4 pt-5 empty:hidden sm:px-6 lg:px-8">
        <AnimatePresence>
          {notice ? <NoticeBanner key="notice" message={notice} onDismiss={dismissNotice} /> : null}
        </AnimatePresence>
      </div>

      <main className="app-main mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
        <AnimatePresence mode="wait" initial={false}>
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/log" element={<LogSessionPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/teaching" element={<TeachingPage />} />
            <Route path="/history" element={<Navigate to="/log?tab=history" replace />} />
            <Route path="/students/:id" element={<StudentProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AnimatePresence>
      </main>

      <ConflictDialog />
      <BottomNav />

      <footer className="app-footer mx-auto w-full max-w-6xl px-4 pb-7 sm:px-6 lg:px-8">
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

/**
 * Mirrors the mood theme + colour mode into the signed-in Firestore profile
 * (users/{uid}) and restores them on a new device once the cloud profile loads.
 * Local preferences remain the instant source of truth so guest mode never waits.
 */
function AppearanceCloudSync() {
  const { authUser, backend, cloudProfile, updateCloudProfile } = useData()
  const { theme, colorMode, setTheme, setColorMode } = useTheme()
  const { myanmarNumerals, setMyanmarNumerals } = usePreferences()
  const hydratedUidRef = useRef<string | null>(null)
  const pendingRef = useRef<{
    uid: string
    theme?: ThemeId
    colorMode?: ColorMode
    myanmarNumerals?: boolean
  } | null>(null)
  const lastSeenRef = useRef<{
    theme: ThemeId
    colorMode: ColorMode
    myanmarNumerals: boolean
  }>({
    theme,
    colorMode,
    myanmarNumerals,
  })
  const localOverridesRef = useRef<{
    theme: boolean
    colorMode: boolean
    myanmarNumerals: boolean
  }>({
    theme: false,
    colorMode: false,
    myanmarNumerals: false,
  })
  const applyingCloudRef = useRef(false)
  const previousUidRef = useRef<string | null>(null)
  // Last appearance values read from or written to users/{uid}. Prevents
  // echoing the same value back on hydration or metadata-only snapshots.
  const lastSyncedRef = useRef<{
    uid: string
    theme?: ThemeId
    colorMode?: ColorMode
    myanmarNumerals?: boolean
  } | null>(null)

  // Remember local picks made before (or instead of) cloud hydration so a late
  // Firestore snapshot never snaps the UI back to an older cloud palette.
  useEffect(() => {
    if (applyingCloudRef.current) {
      applyingCloudRef.current = false
      lastSeenRef.current = { theme, colorMode, myanmarNumerals }
      return
    }
    const previous = lastSeenRef.current
    if (theme !== previous.theme) localOverridesRef.current.theme = true
    if (colorMode !== previous.colorMode) localOverridesRef.current.colorMode = true
    if (myanmarNumerals !== previous.myanmarNumerals) {
      localOverridesRef.current.myanmarNumerals = true
    }
    lastSeenRef.current = { theme, colorMode, myanmarNumerals }
  }, [theme, colorMode, myanmarNumerals])

  useEffect(() => {
    const nextUid = authUser?.uid ?? null
    if (previousUidRef.current && nextUid !== previousUidRef.current) {
      // A different account signed in — let its cloud appearance hydrate.
      localOverridesRef.current = { theme: false, colorMode: false, myanmarNumerals: false }
      hydratedUidRef.current = null
      pendingRef.current = null
      lastSyncedRef.current = null
    }
    previousUidRef.current = nextUid
    if (!authUser || backend !== 'cloud') {
      hydratedUidRef.current = null
      pendingRef.current = null
      lastSyncedRef.current = null
    }
  }, [authUser, backend])

  useEffect(() => {
    if (!authUser || backend !== 'cloud' || !cloudProfile) return
    if (hydratedUidRef.current === authUser.uid) return
    hydratedUidRef.current = authUser.uid
    const cloudTheme = cloudProfile.theme
    const cloudMode = cloudProfile.colorMode
    const cloudNumerals = cloudProfile.myanmarNumerals
    // Record the settled cloud values so the write effect never echoes back
    // what it just read on hydration or on a metadata-only snapshot.
    lastSyncedRef.current = {
      uid: authUser.uid,
      theme: cloudTheme,
      colorMode: cloudMode,
      myanmarNumerals: cloudNumerals,
    }
    if (!cloudTheme && !cloudMode && typeof cloudNumerals !== 'boolean') return
    const adoptTheme = Boolean(
      cloudTheme && cloudTheme !== theme && !localOverridesRef.current.theme,
    )
    const adoptMode = Boolean(
      cloudMode && cloudMode !== colorMode && !localOverridesRef.current.colorMode,
    )
    const adoptNumerals = Boolean(
      typeof cloudNumerals === 'boolean' &&
        cloudNumerals !== myanmarNumerals &&
        !localOverridesRef.current.myanmarNumerals,
    )
    if (!adoptTheme && !adoptMode && !adoptNumerals) return
    pendingRef.current = {
      uid: authUser.uid,
      ...(adoptTheme ? { theme: cloudTheme } : {}),
      ...(adoptMode ? { colorMode: cloudMode } : {}),
      ...(adoptNumerals ? { myanmarNumerals: cloudNumerals } : {}),
    }
    applyingCloudRef.current = true
    if (adoptTheme && cloudTheme) setTheme(cloudTheme)
    if (adoptMode && cloudMode) setColorMode(cloudMode)
    if (adoptNumerals && typeof cloudNumerals === 'boolean') setMyanmarNumerals(cloudNumerals)
  }, [
    authUser,
    backend,
    cloudProfile,
    theme,
    colorMode,
    myanmarNumerals,
    setTheme,
    setColorMode,
    setMyanmarNumerals,
  ])

  useEffect(() => {
    if (!authUser || backend !== 'cloud' || !cloudProfile) return
    const uid = authUser.uid
    if (hydratedUidRef.current !== uid) return
    const pending = pendingRef.current
    if (pending && pending.uid === uid) {
      const themeReady = !pending.theme || pending.theme === theme
      const modeReady = !pending.colorMode || pending.colorMode === colorMode
      const numeralsReady =
        pending.myanmarNumerals === undefined ||
        pending.myanmarNumerals === myanmarNumerals
      if (!themeReady || !modeReady || !numeralsReady) return
      pendingRef.current = null
      applyingCloudRef.current = false
    }

    const lastForUid = lastSyncedRef.current?.uid === uid ? lastSyncedRef.current : null
    const patch: {
      theme?: ThemeId
      colorMode?: ColorMode
      myanmarNumerals?: boolean
    } = {}

    if (
      localOverridesRef.current.theme &&
      cloudProfile.theme !== theme &&
      lastForUid?.theme !== theme
    ) {
      patch.theme = theme
    }

    if (
      localOverridesRef.current.colorMode &&
      cloudProfile.colorMode !== colorMode &&
      lastForUid?.colorMode !== colorMode
    ) {
      patch.colorMode = colorMode
    }

    if (
      localOverridesRef.current.myanmarNumerals &&
      (cloudProfile.myanmarNumerals ?? false) !== myanmarNumerals &&
      lastForUid?.myanmarNumerals !== myanmarNumerals
    ) {
      patch.myanmarNumerals = myanmarNumerals
    }

    if (
      patch.theme === undefined &&
      patch.colorMode === undefined &&
      patch.myanmarNumerals === undefined
    ) {
      return
    }
    lastSyncedRef.current = {
      uid,
      theme: patch.theme ?? lastForUid?.theme,
      colorMode: patch.colorMode ?? lastForUid?.colorMode,
      myanmarNumerals:
        patch.myanmarNumerals ?? lastForUid?.myanmarNumerals,
    }
    void updateCloudProfile(patch).catch((error) => {
      console.warn('SayarLog: could not sync appearance preference to the cloud profile.', error)
    })
  }, [
    authUser,
    backend,
    cloudProfile,
    theme,
    colorMode,
    myanmarNumerals,
    updateCloudProfile,
  ])

  return null
}

function sameSayarCheckConfig(
  a: SayarCheckConfig | undefined,
  b: SayarCheckConfig | undefined,
): boolean {
  const left = a ? normalizeSayarCheckConfig(a) : undefined
  const right = b ? normalizeSayarCheckConfig(b) : undefined
  if (!left && !right) return true
  if (!left || !right) return false
  return (
    left.enabled === right.enabled &&
    left.autoSync === right.autoSync &&
    left.baseUrl === right.baseUrl &&
    left.syncKey === right.syncKey &&
    (left.lastImportedAt ?? '') === (right.lastImportedAt ?? '')
  )
}

function sayarCheckSyncKey(config: SayarCheckConfig): string {
  const normalized = normalizeSayarCheckConfig(config)
  return JSON.stringify({
    enabled: normalized.enabled,
    autoSync: normalized.autoSync ?? null,
    baseUrl: normalized.baseUrl,
    syncKey: normalized.syncKey,
    lastImportedAt: normalized.lastImportedAt ?? '',
  })
}

function isDefaultSayarCheckConfig(config: SayarCheckConfig): boolean {
  return (
    !config.enabled &&
    config.autoSync === undefined &&
    !config.syncKey &&
    !config.lastImportedAt &&
    config.baseUrl === DEFAULT_SAYARCHECK_BASE_URL
  )
}

/**
 * Mirrors the optional SayarCheck integration config into the signed-in
 * Firestore profile and restores it on another device. Local preferences stay
 * instant and guest mode never waits for the cloud.
 */
function SayarCheckCloudSync() {
  const { authUser, backend, cloudProfile, updateCloudProfile } = useData()
  const { sayarCheck, setSayarCheckConfig } = usePreferences()
  const hydratedUidRef = useRef<string | null>(null)
  const previousUidRef = useRef<string | null>(null)
  const applyingCloudRef = useRef(false)
  // Loop breaker: remember the last uid + config key we attempted to write.
  // A snapshot that still echoes an older cloud value (or a pending-write
  // metadata event) must never restart the same write over and over.
  const lastAttemptRef = useRef<{ uid: string; key: string } | null>(null)

  useEffect(() => {
    if (!applyingCloudRef.current) return
    applyingCloudRef.current = false
  }, [sayarCheck])

  useEffect(() => {
    const nextUid = authUser?.uid ?? null
    if (previousUidRef.current && nextUid !== previousUidRef.current) {
      lastAttemptRef.current = null
    }
    previousUidRef.current = nextUid
    if (!authUser || backend !== 'cloud') {
      hydratedUidRef.current = null
      lastAttemptRef.current = null
    }
  }, [authUser, backend])

  useEffect(() => {
    if (!authUser || backend !== 'cloud' || !cloudProfile) return
    if (hydratedUidRef.current === authUser.uid) return
    hydratedUidRef.current = authUser.uid
    const cloud = cloudProfile.sayarCheck
    if (!cloud) return
    if (isDefaultSayarCheckConfig(sayarCheck) && !sameSayarCheckConfig(cloud, sayarCheck)) {
      applyingCloudRef.current = true
      lastAttemptRef.current = {
        uid: authUser.uid,
        key: sayarCheckSyncKey(cloud),
      }
      setSayarCheckConfig(cloud)
    }
  }, [authUser, backend, cloudProfile, sayarCheck, setSayarCheckConfig])

  useEffect(() => {
    if (!authUser || backend !== 'cloud' || !cloudProfile) return
    const uid = authUser.uid
    if (hydratedUidRef.current !== uid) return
    if (applyingCloudRef.current) return
    const localConfig = normalizeSayarCheckConfig(sayarCheck)
    if (sameSayarCheckConfig(cloudProfile.sayarCheck, localConfig)) return
    const key = sayarCheckSyncKey(localConfig)
    const lastAttempt = lastAttemptRef.current
    if (lastAttempt && lastAttempt.uid === uid && lastAttempt.key === key) return
    lastAttemptRef.current = { uid, key }
    void updateCloudProfile({ sayarCheck: localConfig }).catch((error) => {
      console.warn('SayarLog: could not sync SayarCheck settings to the cloud profile.', error)
    })
  }, [authUser, backend, cloudProfile, sayarCheck, updateCloudProfile])

  return null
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
      <PreferencesProvider>
        <ThemeProvider>
          <MotionBoundary>
            <DataProvider>
              <AppearanceCloudSync />
              <SayarCheckCloudSync />
              <SayarCheckLiveProvider>
                <BrowserRouter>
                  <AppShell />
                </BrowserRouter>
              </SayarCheckLiveProvider>
            </DataProvider>
          </MotionBoundary>
        </ThemeProvider>
      </PreferencesProvider>
    </MotionConfig>
  )
}
