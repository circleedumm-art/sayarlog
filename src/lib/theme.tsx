import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
import type { ColorMode, ResolvedColorMode, ThemeId } from '../types'
import { META_COLOR } from './themeMeta'
import { usePreferences } from './preferences'

export interface ChartPalette {
  sage: string
  secondary: string
  tertiary: string
  grid: string
  axis: string
  tooltipBg: string
  tooltipBorder: string
  ink: string
  muted: string
  dotFill: string
  radarFill: string
  areaTop: string
  areaBottom: string
}

type ThemePaletteMap = Record<ResolvedColorMode, ChartPalette>

const CHART_PALETTES: Record<ThemeId, ThemePaletteMap> = {
  'crimson-cream': {
    light: {
      sage: '#A8323E',
      secondary: '#2D6A6E',
      tertiary: '#C86D2D',
      grid: 'rgba(30, 32, 40, 0.1)',
      axis: '#575B66',
      tooltipBg: 'rgba(255, 252, 246, 0.97)',
      tooltipBorder: 'rgba(38, 28, 33, 0.2)',
      ink: '#1E2028',
      muted: '#575B66',
      dotFill: '#FFFCF6',
      radarFill: 'rgba(45, 106, 110, 0.24)',
      areaTop: 'rgba(45, 106, 110, 0.3)',
      areaBottom: 'rgba(45, 106, 110, 0.02)',
    },
    dark: {
      sage: '#EC97A6',
      secondary: '#6CC0B8',
      tertiary: '#EDAA74',
      grid: 'rgba(247, 236, 232, 0.12)',
      axis: '#C6A9AE',
      tooltipBg: 'rgba(47, 30, 37, 0.97)',
      tooltipBorder: 'rgba(247, 236, 232, 0.24)',
      ink: '#F7ECE8',
      muted: '#C6A9AE',
      dotFill: '#2F1E25',
      radarFill: 'rgba(108, 192, 184, 0.24)',
      areaTop: 'rgba(108, 192, 184, 0.3)',
      areaBottom: 'rgba(108, 192, 184, 0.02)',
    },
  },
  'inle-slate': {
    light: {
      sage: '#3B7F8A',
      secondary: '#C06648',
      tertiary: '#C06648',
      grid: 'rgba(24, 38, 43, 0.1)',
      axis: '#4E6269',
      tooltipBg: 'rgba(248, 251, 251, 0.97)',
      tooltipBorder: 'rgba(24, 38, 43, 0.2)',
      ink: '#18262B',
      muted: '#4E6269',
      dotFill: '#F8FBFB',
      radarFill: 'rgba(192, 102, 72, 0.24)',
      areaTop: 'rgba(192, 102, 72, 0.3)',
      areaBottom: 'rgba(192, 102, 72, 0.02)',
    },
    dark: {
      sage: '#84D6D0',
      secondary: '#E29C7A',
      tertiary: '#E29C7A',
      grid: 'rgba(232, 243, 243, 0.12)',
      axis: '#98B4B8',
      tooltipBg: 'rgba(22, 42, 50, 0.97)',
      tooltipBorder: 'rgba(232, 243, 243, 0.24)',
      ink: '#E8F3F3',
      muted: '#98B4B8',
      dotFill: '#162A32',
      radarFill: 'rgba(226, 156, 122, 0.24)',
      areaTop: 'rgba(226, 156, 122, 0.3)',
      areaBottom: 'rgba(226, 156, 122, 0.02)',
    },
  },
  'bagan-amber': {
    light: {
      sage: '#C46E2E',
      secondary: '#46587C',
      tertiary: '#B8611F',
      grid: 'rgba(43, 33, 24, 0.1)',
      axis: '#6A5848',
      tooltipBg: 'rgba(252, 248, 240, 0.97)',
      tooltipBorder: 'rgba(43, 33, 24, 0.2)',
      ink: '#2B2118',
      muted: '#6A5848',
      dotFill: '#FCF8F0',
      radarFill: 'rgba(70, 88, 124, 0.24)',
      areaTop: 'rgba(70, 88, 124, 0.3)',
      areaBottom: 'rgba(70, 88, 124, 0.02)',
    },
    dark: {
      sage: '#F0BE7D',
      secondary: '#8198BE',
      tertiary: '#E6AA64',
      grid: 'rgba(247, 238, 223, 0.12)',
      axis: '#C4B09A',
      tooltipBg: 'rgba(46, 33, 24, 0.97)',
      tooltipBorder: 'rgba(247, 238, 223, 0.24)',
      ink: '#F7EEDF',
      muted: '#C4B09A',
      dotFill: '#2E2118',
      radarFill: 'rgba(129, 152, 190, 0.24)',
      areaTop: 'rgba(129, 152, 190, 0.3)',
      areaBottom: 'rgba(129, 152, 190, 0.02)',
    },
  },
  'laphet-sage': {
    light: {
      sage: '#4A7A63',
      secondary: '#B46A4F',
      tertiary: '#B46A4F',
      grid: 'rgba(27, 38, 33, 0.1)',
      axis: '#506157',
      tooltipBg: 'rgba(248, 251, 246, 0.97)',
      tooltipBorder: 'rgba(27, 38, 33, 0.2)',
      ink: '#1B2621',
      muted: '#506157',
      dotFill: '#F8FBF6',
      radarFill: 'rgba(180, 106, 79, 0.24)',
      areaTop: 'rgba(180, 106, 79, 0.3)',
      areaBottom: 'rgba(180, 106, 79, 0.02)',
    },
    dark: {
      sage: '#86D2AF',
      secondary: '#D89F84',
      tertiary: '#D89F84',
      grid: 'rgba(233, 244, 236, 0.12)',
      axis: '#99B4A4',
      tooltipBg: 'rgba(22, 39, 31, 0.97)',
      tooltipBorder: 'rgba(233, 244, 236, 0.24)',
      ink: '#E9F4EC',
      muted: '#99B4A4',
      dotFill: '#16271F',
      radarFill: 'rgba(216, 159, 132, 0.24)',
      areaTop: 'rgba(216, 159, 132, 0.3)',
      areaBottom: 'rgba(216, 159, 132, 0.02)',
    },
  },
  'irrawaddy-dusk': {
    light: {
      sage: '#5A5DA0',
      secondary: '#D06A54',
      tertiary: '#D06A54',
      grid: 'rgba(30, 32, 48, 0.1)',
      axis: '#5A5D76',
      tooltipBg: 'rgba(250, 249, 253, 0.97)',
      tooltipBorder: 'rgba(30, 32, 48, 0.2)',
      ink: '#1E2030',
      muted: '#5A5D76',
      dotFill: '#FAF9FD',
      radarFill: 'rgba(208, 106, 84, 0.24)',
      areaTop: 'rgba(208, 106, 84, 0.3)',
      areaBottom: 'rgba(208, 106, 84, 0.02)',
    },
    dark: {
      sage: '#ADB0F6',
      secondary: '#F3AA8C',
      tertiary: '#F3AA8C',
      grid: 'rgba(240, 238, 250, 0.12)',
      axis: '#A8A8C8',
      tooltipBg: 'rgba(26, 28, 56, 0.97)',
      tooltipBorder: 'rgba(240, 238, 250, 0.24)',
      ink: '#F0EEFA',
      muted: '#A8A8C8',
      dotFill: '#1A1C38',
      radarFill: 'rgba(243, 170, 140, 0.24)',
      areaTop: 'rgba(243, 170, 140, 0.3)',
      areaBottom: 'rgba(243, 170, 140, 0.02)',
    },
  },
}

export interface ThemeContextValue {
  /** Palette id (data-theme) */
  theme: ThemeId
  /** Effective light/dark appearance after resolving `system` (data-mode) */
  mode: ResolvedColorMode
  /** Requested appearance mode: light, dark, or system (data-color-mode) */
  colorMode: ColorMode
  /** Alias for the resolved effective mode. */
  effectiveMode: ResolvedColorMode
  isDark: boolean
  setTheme: (theme: ThemeId) => void
  setMode: (mode: ColorMode) => void
  setColorMode: (mode: ColorMode) => void
  toggleMode: () => void
  palette: ChartPalette
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

/** Tokens that older builds or extensions may have set inline on <html>. */
const INLINE_THEME_TOKENS = [
  '--bg-app',
  '--bg',
  '--surface',
  '--surface-elevated',
  '--bg-surface',
  '--bg-elevated',
  '--border',
  '--border-subtle',
  '--text',
  '--text-primary',
  '--text-muted',
  '--canvas',
  '--canvas-art',
  '--glass',
  '--glass-strong',
  '--line',
  '--line-strong',
  '--ink',
  '--ink-soft',
  '--ink-mute',
  '--sage',
  '--sage-strong',
  '--sage-strong-hover',
  '--sage-soft',
  '--on-sage',
  '--accent',
  '--accent-soft',
  '--accent-primary',
  '--accent-secondary',
  '--accent-tertiary',
  '--coral',
  '--amber',
  '--indigo',
  '--plum',
  '--topbar-bg',
  '--nav-bg',
  '--chip-bg',
  '--input-bg',
  '--option-bg',
] as const

function applyTheme(theme: ThemeId, mode: ResolvedColorMode, colorMode: ColorMode): void {
  const root = document.documentElement
  // A stale inline token would beat the [data-theme][data-mode] cascade.
  INLINE_THEME_TOKENS.forEach((token) => root.style.removeProperty(token))
  root.style.removeProperty('background')
  root.style.removeProperty('background-color')
  root.style.removeProperty('color')
  root.dataset.theme = theme
  root.dataset.mode = mode
  root.dataset.scheme = mode
  root.dataset.colorMode = colorMode
  root.style.colorScheme = mode
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', META_COLOR[theme][mode])
}

/**
 * Applies the active palette + appearance mode (owned by Preferences so both
 * are persisted locally and mirrored to Firestore users/{uid}).
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme, colorMode, effectiveColorMode, setTheme, setColorMode, toggleColorMode } =
    usePreferences()

  useEffect(() => {
    applyTheme(theme, effectiveColorMode, colorMode)
  }, [theme, colorMode, effectiveColorMode])

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      mode: effectiveColorMode,
      colorMode,
      effectiveMode: effectiveColorMode,
      isDark: effectiveColorMode === 'dark',
      setTheme,
      setMode: setColorMode,
      setColorMode,
      toggleMode: toggleColorMode,
      palette: CHART_PALETTES[theme][effectiveColorMode],
    }),
    [theme, colorMode, effectiveColorMode, setTheme, setColorMode, toggleColorMode],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider>.')
  return context
}
