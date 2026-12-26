import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
import type { ColorMode, ThemeId } from '../types'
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

type ThemePaletteMap = Record<ColorMode, ChartPalette>

const CHART_PALETTES: Record<ThemeId, ThemePaletteMap> = {
  monochrome: {
    light: {
      sage: '#1d1d1d',
      secondary: '#6e6e6e',
      tertiary: '#a3a3a3',
      grid: 'rgba(20, 20, 20, 0.10)',
      axis: '#707070',
      tooltipBg: 'rgba(255, 255, 255, 0.97)',
      tooltipBorder: 'rgba(20, 20, 20, 0.16)',
      ink: '#161616',
      muted: '#707070',
      dotFill: '#ffffff',
      radarFill: 'rgba(70, 70, 70, 0.24)',
      areaTop: 'rgba(70, 70, 70, 0.28)',
      areaBottom: 'rgba(70, 70, 70, 0.02)',
    },
    dark: {
      sage: '#f5f5f4',
      secondary: '#a8a8a8',
      tertiary: '#6a6a6a',
      grid: 'rgba(245, 245, 244, 0.12)',
      axis: '#969694',
      tooltipBg: 'rgba(24, 24, 26, 0.97)',
      tooltipBorder: 'rgba(245, 245, 244, 0.22)',
      ink: '#f5f5f4',
      muted: '#969694',
      dotFill: '#1f1f22',
      radarFill: 'rgba(210, 210, 208, 0.24)',
      areaTop: 'rgba(210, 210, 208, 0.28)',
      areaBottom: 'rgba(210, 210, 208, 0.02)',
    },
  },
  matcha: {
    light: {
      sage: '#4f7048',
      secondary: '#965a78',
      tertiary: '#b5873e',
      grid: 'rgba(44, 64, 42, 0.10)',
      axis: '#6b7a6a',
      tooltipBg: 'rgba(251, 252, 248, 0.97)',
      tooltipBorder: 'rgba(44, 64, 42, 0.16)',
      ink: '#1f2a1e',
      muted: '#6b7a6a',
      dotFill: '#f3f5ee',
      radarFill: 'rgba(150, 90, 120, 0.24)',
      areaTop: 'rgba(150, 90, 120, 0.30)',
      areaBottom: 'rgba(150, 90, 120, 0.02)',
    },
    dark: {
      sage: '#b8dab1',
      secondary: '#e5a6c0',
      tertiary: '#e6bd7e',
      grid: 'rgba(224, 240, 219, 0.12)',
      axis: '#94a48e',
      tooltipBg: 'rgba(23, 30, 22, 0.97)',
      tooltipBorder: 'rgba(224, 240, 219, 0.22)',
      ink: '#eef4e9',
      muted: '#94a48e',
      dotFill: '#1d261c',
      radarFill: 'rgba(229, 166, 192, 0.24)',
      areaTop: 'rgba(229, 166, 192, 0.30)',
      areaBottom: 'rgba(229, 166, 192, 0.02)',
    },
  },
  terracotta: {
    light: {
      sage: '#9c4f32',
      secondary: '#477f7b',
      tertiary: '#5d6694',
      grid: 'rgba(88, 57, 40, 0.10)',
      axis: '#806b5e',
      tooltipBg: 'rgba(255, 250, 244, 0.97)',
      tooltipBorder: 'rgba(88, 57, 40, 0.16)',
      ink: '#33231b',
      muted: '#806b5e',
      dotFill: '#faf3ec',
      radarFill: 'rgba(71, 127, 123, 0.24)',
      areaTop: 'rgba(71, 127, 123, 0.30)',
      areaBottom: 'rgba(71, 127, 123, 0.02)',
    },
    dark: {
      sage: '#f0b091',
      secondary: '#8dc4bf',
      tertiary: '#aab2e4',
      grid: 'rgba(250, 225, 205, 0.12)',
      axis: '#b09a8b',
      tooltipBg: 'rgba(35, 25, 20, 0.97)',
      tooltipBorder: 'rgba(250, 225, 205, 0.22)',
      ink: '#f7ece4',
      muted: '#b09a8b',
      dotFill: '#2b1f19',
      radarFill: 'rgba(141, 196, 191, 0.24)',
      areaTop: 'rgba(141, 196, 191, 0.30)',
      areaBottom: 'rgba(141, 196, 191, 0.02)',
    },
  },
  indigo: {
    light: {
      sage: '#4450a0',
      secondary: '#c9875b',
      tertiary: '#87974f',
      grid: 'rgba(40, 50, 92, 0.10)',
      axis: '#6b7391',
      tooltipBg: 'rgba(251, 252, 255, 0.97)',
      tooltipBorder: 'rgba(40, 50, 92, 0.16)',
      ink: '#1b2035',
      muted: '#6b7391',
      dotFill: '#f1f3fa',
      radarFill: 'rgba(201, 135, 91, 0.24)',
      areaTop: 'rgba(201, 135, 91, 0.30)',
      areaBottom: 'rgba(201, 135, 91, 0.02)',
    },
    dark: {
      sage: '#bdc6ff',
      secondary: '#efb488',
      tertiary: '#c8d49a',
      grid: 'rgba(213, 222, 255, 0.12)',
      axis: '#939cc2',
      tooltipBg: 'rgba(21, 26, 48, 0.97)',
      tooltipBorder: 'rgba(213, 222, 255, 0.22)',
      ink: '#eef1ff',
      muted: '#939cc2',
      dotFill: '#1b213b',
      radarFill: 'rgba(239, 180, 136, 0.24)',
      areaTop: 'rgba(239, 180, 136, 0.30)',
      areaBottom: 'rgba(239, 180, 136, 0.02)',
    },
  },
  rosewood: {
    light: {
      sage: '#8d4662',
      secondary: '#6f8455',
      tertiary: '#b8935f',
      grid: 'rgba(83, 48, 58, 0.10)',
      axis: '#836a73',
      tooltipBg: 'rgba(255, 250, 251, 0.97)',
      tooltipBorder: 'rgba(83, 48, 58, 0.16)',
      ink: '#352128',
      muted: '#836a73',
      dotFill: '#f9f1f2',
      radarFill: 'rgba(111, 132, 85, 0.24)',
      areaTop: 'rgba(111, 132, 85, 0.30)',
      areaBottom: 'rgba(111, 132, 85, 0.02)',
    },
    dark: {
      sage: '#efb7cb',
      secondary: '#b2c79a',
      tertiary: '#e7c89c',
      grid: 'rgba(250, 224, 235, 0.12)',
      axis: '#b59ba5',
      tooltipBg: 'rgba(36, 24, 30, 0.97)',
      tooltipBorder: 'rgba(250, 224, 235, 0.22)',
      ink: '#fbeef3',
      muted: '#b59ba5',
      dotFill: '#2c1e25',
      radarFill: 'rgba(111, 132, 85, 0.24)',
      areaTop: 'rgba(178, 199, 154, 0.30)',
      areaBottom: 'rgba(178, 199, 154, 0.02)',
    },
  },
}

const META_COLOR: Record<ThemeId, Record<ColorMode, string>> = {
  monochrome: { light: '#f2f2ef', dark: '#0d0d0f' },
  matcha: { light: '#eef2e6', dark: '#0d140c' },
  terracotta: { light: '#f6ede2', dark: '#150e0b' },
  indigo: { light: '#ebeffa', dark: '#090c18' },
  rosewood: { light: '#f5e8ec', dark: '#150c10' },
}

export interface ThemeContextValue {
  /** Mood-based palette id (data-theme) */
  theme: ThemeId
  /** Light/dark variant of the active palette (data-mode) */
  mode: ColorMode
  setTheme: (theme: ThemeId) => void
  setMode: (mode: ColorMode) => void
  toggleMode: () => void
  palette: ChartPalette
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

/** Tokens that older builds or extensions may have set inline on <html>. */
const INLINE_THEME_TOKENS = [
  '--bg-app',
  '--bg-surface',
  '--bg-elevated',
  '--border-subtle',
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

function applyTheme(theme: ThemeId, mode: ColorMode): void {
  const root = document.documentElement
  // A stale inline token would beat the [data-theme][data-mode] cascade.
  INLINE_THEME_TOKENS.forEach((token) => root.style.removeProperty(token))
  root.style.removeProperty('background')
  root.style.removeProperty('background-color')
  root.style.removeProperty('color')
  root.dataset.theme = theme
  root.dataset.mode = mode
  root.style.colorScheme = mode
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', META_COLOR[theme][mode])
}

/**
 * Applies the active mood theme + colour mode (owned by Preferences so both are
 * persisted locally and mirrored to Firestore users/{uid}).
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme, colorMode, setTheme, setColorMode, toggleColorMode } = usePreferences()

  useEffect(() => {
    applyTheme(theme, colorMode)
  }, [theme, colorMode])

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      mode: colorMode,
      setTheme,
      setMode: setColorMode,
      toggleMode: toggleColorMode,
      palette: CHART_PALETTES[theme][colorMode],
    }),
    [theme, colorMode, setTheme, setColorMode, toggleColorMode],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider>.')
  return context
}
