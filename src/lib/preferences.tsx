import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  COLOR_MODES,
  DEFAULT_SCHOOL_TAGS,
  FESTIVAL_IDS,
  LEGACY_THEME_ID_MAP,
  THEME_IDS,
  type ColorMode,
  type Density,
  type FestivalPreference,
  type MotionPreference,
  type ResolvedColorMode,
  type SayarCheckConfig,
  type SchoolTag,
  type ThemeId,
} from '../types'
import { normalizeSayarCheckConfig } from '../services/sayarcheckBridge'

const STORAGE_KEY = 'sayarlog:prefs:v1'
/** Palette and appearance mode are stored separately so they mix freely. */
const THEME_STORAGE_KEY = 'sayarlog:theme:v2'
const COLOR_MODE_STORAGE_KEY = 'sayarlog:color-mode:v1'
const LEGACY_THEME_KEY = 'sayarlog:theme'

export interface Preferences {
  /** Palette id (data-theme) */
  theme: ThemeId
  /** Requested appearance: light, dark, or system (data-color-mode) */
  colorMode: ColorMode
  density: Density
  sound: boolean
  motion: MotionPreference
  /** Custom brand mark: uploaded data URL, https URL or a `public/logo.*` path */
  logoUrl: string
  /** Optional custom Myanmar font family name (falls back to built-in stack) */
  myanmarFont: string
  /** Teacher attribution shown on PNG reports (defaults to Sayar Peter) */
  teacherName: string
  /** Customizable school tags (label + emoji) stored on this device */
  schoolTags: SchoolTag[]
  /** Seasonal festival overlay: auto by date, off, or preview/override a festival */
  festivalMode: FestivalPreference
  /** Display-only metrics in Myanmar numerals (၀–၉); off by default */
  myanmarNumerals: boolean
  /** Optional Connected Apps → SayarCheck configuration */
  sayarCheck: SayarCheckConfig
}

export const DEFAULT_TEACHER_NAME = 'Sayar Peter'

const DEFAULT_PREFERENCES: Preferences = {
  theme: 'crimson-cream',
  colorMode: 'system',
  density: 'comfortable',
  sound: true,
  motion: 'system',
  logoUrl: '',
  myanmarFont: '',
  teacherName: DEFAULT_TEACHER_NAME,
  schoolTags: [...DEFAULT_SCHOOL_TAGS],
  festivalMode: 'auto',
  myanmarNumerals: false,
  sayarCheck: normalizeSayarCheckConfig(undefined),
}

const DEFAULT_MYANMAR_STACK =
  '"MyanmarSanpya", "SayarLog Myanmar", "Noto Sans Myanmar", "Padauk", "Myanmar Text", "Pyidaungsu", sans-serif'

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function readStoredItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Accepts current palette ids and migrates legacy SayarLog palette ids. */
function cleanThemeId(value: unknown): ThemeId | null {
  if (typeof value !== 'string') return null
  if ((THEME_IDS as readonly string[]).includes(value)) return value as ThemeId
  return LEGACY_THEME_ID_MAP[value] ?? null
}

function cleanFestivalMode(value: unknown): FestivalPreference {
  if (value === 'auto' || value === 'off') return value
  return typeof value === 'string' && (FESTIVAL_IDS as readonly string[]).includes(value)
    ? (value as FestivalPreference)
    : 'auto'
}

function cleanColorMode(value: unknown): ColorMode | null {
  return typeof value === 'string' && (COLOR_MODES as readonly string[]).includes(value)
    ? (value as ColorMode)
    : null
}

function readStoredTheme(prefsTheme: unknown): ThemeId {
  return (
    cleanThemeId(readStoredItem(THEME_STORAGE_KEY)) ??
    cleanThemeId(prefsTheme) ??
    cleanThemeId(readStoredItem(LEGACY_THEME_KEY)) ??
    DEFAULT_PREFERENCES.theme
  )
}

function readStoredColorMode(prefsColorMode: unknown): ColorMode {
  return (
    cleanColorMode(readStoredItem(COLOR_MODE_STORAGE_KEY)) ??
    cleanColorMode(prefsColorMode) ??
    cleanColorMode(readStoredItem(LEGACY_THEME_KEY)) ??
    DEFAULT_PREFERENCES.colorMode
  )
}

function cleanFontFamily(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value.replace(/["'\\;{}<>]/g, '').trim().slice(0, 48)
}

function cleanTeacherName(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_TEACHER_NAME
  const cleaned = value.replace(/\s+/g, ' ').trim().slice(0, 48)
  return cleaned || DEFAULT_TEACHER_NAME
}

function cleanSchoolTags(value: unknown): SchoolTag[] {
  if (!Array.isArray(value)) return [...DEFAULT_SCHOOL_TAGS]
  const seen = new Set<string>()
  const cleaned: SchoolTag[] = []
  value.forEach((raw) => {
    if (!raw || typeof raw !== 'object') return
    const entry = raw as Partial<SchoolTag>
    const id = typeof entry.id === 'string' ? entry.id.trim().slice(0, 48) : ''
    const label = typeof entry.label === 'string' ? entry.label.trim().slice(0, 32) : ''
    if (!id || !label || seen.has(id)) return
    seen.add(id)
    const emoji =
      typeof entry.emoji === 'string' && entry.emoji.trim()
        ? Array.from(entry.emoji.trim()).slice(0, 2).join('')
        : '🏷️'
    const hint = typeof entry.hint === 'string' ? entry.hint.trim().slice(0, 80) : undefined
    cleaned.push({ id, label, emoji, ...(hint ? { hint } : {}) })
  })
  return cleaned.length > 0 ? cleaned : [...DEFAULT_SCHOOL_TAGS]
}

function readPreferences(): Preferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return {
        ...DEFAULT_PREFERENCES,
        theme: readStoredTheme(undefined),
        colorMode: readStoredColorMode(undefined),
      }
    }
    const parsed = JSON.parse(raw) as Partial<Preferences> | null
    if (!parsed || typeof parsed !== 'object') {
      return {
        ...DEFAULT_PREFERENCES,
        theme: readStoredTheme(undefined),
        colorMode: readStoredColorMode(undefined),
      }
    }
    return {
      theme: readStoredTheme(parsed.theme),
      colorMode: readStoredColorMode(parsed.colorMode),
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      sound: typeof parsed.sound === 'boolean' ? parsed.sound : true,
      motion:
        parsed.motion === 'on' || parsed.motion === 'off' || parsed.motion === 'system'
          ? parsed.motion
          : 'system',
      logoUrl: typeof parsed.logoUrl === 'string' ? parsed.logoUrl.slice(0, 400_000) : '',
      myanmarFont: cleanFontFamily(parsed.myanmarFont),
      teacherName: cleanTeacherName(parsed.teacherName),
      schoolTags: cleanSchoolTags(parsed.schoolTags),
      festivalMode: cleanFestivalMode(parsed.festivalMode),
      myanmarNumerals: parsed.myanmarNumerals === true,
      sayarCheck: normalizeSayarCheckConfig(parsed.sayarCheck),
    }
  } catch {
    return DEFAULT_PREFERENCES
  }
}

function systemPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export type SoundName = 'save' | 'check' | 'success' | 'toggle' | 'error'

/**
 * Tiny Web Audio API synth for subtle, non-intrusive confirmation chimes.
 * Uses sine tones with a very low gain envelope — no audio assets required.
 */
export function playChime(name: SoundName): void {
  if (typeof window === 'undefined') return
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return

  try {
    const context = new Ctor()
    const now = context.currentTime
    const notes: Record<SoundName, Array<{ freq: number; at: number; dur: number; gain: number }>> = {
      save: [
        { freq: 523.25, at: 0, dur: 0.16, gain: 0.035 },
        { freq: 659.25, at: 0.09, dur: 0.2, gain: 0.03 },
      ],
      check: [{ freq: 659.25, at: 0, dur: 0.11, gain: 0.028 }],
      success: [
        { freq: 523.25, at: 0, dur: 0.16, gain: 0.035 },
        { freq: 659.25, at: 0.08, dur: 0.18, gain: 0.032 },
        { freq: 783.99, at: 0.16, dur: 0.26, gain: 0.03 },
      ],
      toggle: [{ freq: 440, at: 0, dur: 0.09, gain: 0.02 }],
      error: [
        { freq: 246.94, at: 0, dur: 0.16, gain: 0.03 },
        { freq: 196, at: 0.1, dur: 0.2, gain: 0.028 },
      ],
    }

    notes[name].forEach((note) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(note.freq, now + note.at)
      gain.gain.setValueAtTime(0.0001, now + note.at)
      gain.gain.exponentialRampToValueAtTime(note.gain, now + note.at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.at + note.dur)
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.start(now + note.at)
      oscillator.stop(now + note.at + note.dur + 0.04)
    })

    window.setTimeout(() => {
      void context.close().catch(() => undefined)
    }, 1200)
  } catch {
    // Audio may be blocked by autoplay policies — silently ignore.
  }
}

export interface PreferencesContextValue extends Preferences {
  /** Requested mode resolved against the OS colour scheme (`light` or `dark`). */
  effectiveColorMode: ResolvedColorMode
  /** Motion is effectively enabled (user preference + OS reduced-motion) */
  motionEnabled: boolean
  systemReducedMotion: boolean
  setTheme: (theme: ThemeId) => void
  setColorMode: (mode: ColorMode) => void
  toggleColorMode: () => void
  setDensity: (density: Density) => void
  setSound: (enabled: boolean) => void
  setMotion: (motion: MotionPreference) => void
  setLogoUrl: (url: string) => void
  setMyanmarFont: (family: string) => void
  setTeacherName: (name: string) => void
  setSchoolTags: (tags: SchoolTag[]) => void
  setFestivalMode: (mode: FestivalPreference) => void
  setMyanmarNumerals: (enabled: boolean) => void
  setSayarCheckConfig: (patch: Partial<SayarCheckConfig>) => void
  /** Play a confirmation chime when sound effects are enabled */
  chime: (name: SoundName) => void
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null)

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(readPreferences)
  const [systemDark, setSystemDark] = useState<boolean>(systemPrefersDark)
  const [systemReducedMotion, setSystemReducedMotion] = useState<boolean>(
    systemPrefersReducedMotion,
  )

  const effectiveColorMode: ResolvedColorMode =
    preferences.colorMode === 'system'
      ? systemDark
        ? 'dark'
        : 'light'
      : preferences.colorMode

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
      // Palette and colour mode are stored separately (SayarCheck-aligned).
      window.localStorage.setItem(THEME_STORAGE_KEY, preferences.theme)
      window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, preferences.colorMode)
      // Keep the legacy key in sync for older builds and pre-paint fallbacks.
      window.localStorage.setItem(LEGACY_THEME_KEY, effectiveColorMode)
    } catch {
      // Storage may be unavailable; preferences still apply for this session.
    }
  }, [preferences, effectiveColorMode])

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    setSystemDark(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (event: MediaQueryListEvent) => setSystemReducedMotion(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const motionEnabled =
    preferences.motion === 'on'
      ? true
      : preferences.motion === 'off'
        ? false
        : !systemReducedMotion

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = preferences.theme
    root.dataset.mode = effectiveColorMode
    root.dataset.scheme = effectiveColorMode
    root.dataset.colorMode = preferences.colorMode
    root.style.colorScheme = effectiveColorMode
    root.dataset.density = preferences.density
    root.dataset.motion = motionEnabled ? 'on' : 'off'
  }, [
    preferences.theme,
    preferences.colorMode,
    effectiveColorMode,
    preferences.density,
    motionEnabled,
  ])

  // Optional custom Myanmar font family — sits first in the Burmese fallback chain.
  useEffect(() => {
    const root = document.documentElement
    if (preferences.myanmarFont) {
      root.style.setProperty(
        '--font-myanmar-stack',
        `"${preferences.myanmarFont}", ${DEFAULT_MYANMAR_STACK}`,
      )
    } else {
      root.style.removeProperty('--font-myanmar-stack')
    }
  }, [preferences.myanmarFont])

  const update = useCallback((patch: Partial<Preferences>) => {
    setPreferences((current) => ({ ...current, ...patch }))
  }, [])

  const setSayarCheckConfig = useCallback((patch: Partial<SayarCheckConfig>) => {
    setPreferences((current) => ({
      ...current,
      sayarCheck: normalizeSayarCheckConfig({ ...current.sayarCheck, ...patch }),
    }))
  }, [])

  const chime = useCallback(
    (name: SoundName) => {
      if (preferences.sound) playChime(name)
    },
    [preferences.sound],
  )

  const value = useMemo<PreferencesContextValue>(
    () => ({
      ...preferences,
      effectiveColorMode,
      motionEnabled,
      systemReducedMotion,
      setTheme: (theme) => update({ theme }),
      setColorMode: (colorMode) => update({ colorMode }),
      toggleColorMode: () => update({ colorMode: effectiveColorMode === 'dark' ? 'light' : 'dark' }),
      setDensity: (density) => update({ density }),
      setSound: (sound) => update({ sound }),
      setMotion: (motion) => update({ motion }),
      setLogoUrl: (logoUrl) => update({ logoUrl }),
      setMyanmarFont: (family) => update({ myanmarFont: cleanFontFamily(family) }),
      setTeacherName: (name) => update({ teacherName: cleanTeacherName(name) }),
      setSchoolTags: (tags) => update({ schoolTags: cleanSchoolTags(tags) }),
      setFestivalMode: (festivalMode) => update({ festivalMode: cleanFestivalMode(festivalMode) }),
      setMyanmarNumerals: (myanmarNumerals) => update({ myanmarNumerals: myanmarNumerals === true }),
      setSayarCheckConfig,
      chime,
    }),
    [
      preferences,
      effectiveColorMode,
      motionEnabled,
      systemReducedMotion,
      update,
      setSayarCheckConfig,
      chime,
    ],
  )

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences(): PreferencesContextValue {
  const context = useContext(PreferencesContext)
  if (!context) throw new Error('usePreferences must be used inside <PreferencesProvider>.')
  return context
}
