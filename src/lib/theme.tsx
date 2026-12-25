import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
import type { ColorMode, ThemeId } from '../types'
import { usePreferences } from './preferences'

export interface ChartPalette {
  sage: string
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
      sage: '#2a2a2a',
      grid: 'rgba(20, 20, 20, 0.10)',
      axis: '#767676',
      tooltipBg: 'rgba(255, 255, 255, 0.97)',
      tooltipBorder: 'rgba(20, 20, 20, 0.16)',
      ink: '#161616',
      muted: '#767676',
      dotFill: '#ffffff',
      radarFill: 'rgba(70, 70, 70, 0.24)',
      areaTop: 'rgba(70, 70, 70, 0.28)',
      areaBottom: 'rgba(70, 70, 70, 0.02)',
    },
    dark: {
      sage: '#e4e4e2',
      grid: 'rgba(245, 245, 244, 0.12)',
      axis: '#9a9a98',
      tooltipBg: 'rgba(24, 24, 26, 0.97)',
      tooltipBorder: 'rgba(245, 245, 244, 0.22)',
      ink: '#f5f5f4',
      muted: '#9a9a98',
      dotFill: '#1f1f22',
      radarFill: 'rgba(210, 210, 208, 0.24)',
      areaTop: 'rgba(210, 210, 208, 0.28)',
      areaBottom: 'rgba(210, 210, 208, 0.02)',
    },
  },
  matcha: {
    light: {
      sage: '#4f7048',
      grid: 'rgba(44, 64, 42, 0.10)',
      axis: '#6b7a6a',
      tooltipBg: 'rgba(251, 252, 248, 0.97)',
      tooltipBorder: 'rgba(44, 64, 42, 0.16)',
      ink: '#1f2a1e',
      muted: '#6b7a6a',
      dotFill: '#f3f5ee',
      radarFill: 'rgba(127, 139, 184, 0.26)',
      areaTop: 'rgba(127, 139, 184, 0.32)',
      areaBottom: 'rgba(127, 139, 184, 0.02)',
    },
    dark: {
      sage: '#b8dab1',
      grid: 'rgba(224, 240, 219, 0.12)',
      axis: '#94a48e',
      tooltipBg: 'rgba(23, 30, 22, 0.97)',
      tooltipBorder: 'rgba(224, 240, 219, 0.22)',
      ink: '#eef4e9',
      muted: '#94a48e',
      dotFill: '#1d261c',
      radarFill: 'rgba(182, 190, 244, 0.26)',
      areaTop: 'rgba(182, 190, 244, 0.32)',
      areaBottom: 'rgba(182, 190, 244, 0.02)',
    },
  },
  terracotta: {
    light: {
      sage: '#9c4f32',
      grid: 'rgba(88, 57, 40, 0.10)',
      axis: '#806b5e',
      tooltipBg: 'rgba(255, 250, 244, 0.97)',
      tooltipBorder: 'rgba(88, 57, 40, 0.16)',
      ink: '#33231b',
      muted: '#806b5e',
      dotFill: '#faf3ec',
      radarFill: 'rgba(124, 127, 180, 0.26)',
      areaTop: 'rgba(124, 127, 180, 0.32)',
      areaBottom: 'rgba(124, 127, 180, 0.02)',
    },
    dark: {
      sage: '#f0b091',
      grid: 'rgba(250, 225, 205, 0.12)',
      axis: '#b09a8b',
      tooltipBg: 'rgba(35, 25, 20, 0.97)',
      tooltipBorder: 'rgba(250, 225, 205, 0.22)',
      ink: '#f7ece4',
      muted: '#b09a8b',
      dotFill: '#2b1f19',
      radarFill: 'rgba(190, 188, 245, 0.26)',
      areaTop: 'rgba(190, 188, 245, 0.32)',
      areaBottom: 'rgba(190, 188, 245, 0.02)',
    },
  },
  indigo: {
    light: {
      sage: '#4450a0',
      grid: 'rgba(40, 50, 92, 0.10)',
      axis: '#6b7391',
      tooltipBg: 'rgba(251, 252, 255, 0.97)',
      tooltipBorder: 'rgba(40, 50, 92, 0.16)',
      ink: '#1b2035',
      muted: '#6b7391',
      dotFill: '#f1f3fa',
      radarFill: 'rgba(92, 107, 208, 0.26)',
      areaTop: 'rgba(92, 107, 208, 0.32)',
      areaBottom: 'rgba(92, 107, 208, 0.02)',
    },
    dark: {
      sage: '#bdc6ff',
      grid: 'rgba(213, 222, 255, 0.12)',
      axis: '#939cc2',
      tooltipBg: 'rgba(21, 26, 48, 0.97)',
      tooltipBorder: 'rgba(213, 222, 255, 0.22)',
      ink: '#eef1ff',
      muted: '#939cc2',
      dotFill: '#1b213b',
      radarFill: 'rgba(167, 178, 242, 0.26)',
      areaTop: 'rgba(167, 178, 242, 0.32)',
      areaBottom: 'rgba(167, 178, 242, 0.02)',
    },
  },
  rosewood: {
    light: {
      sage: '#8d4662',
      grid: 'rgba(83, 48, 58, 0.10)',
      axis: '#836a73',
      tooltipBg: 'rgba(255, 250, 251, 0.97)',
      tooltipBorder: 'rgba(83, 48, 58, 0.16)',
      ink: '#352128',
      muted: '#836a73',
      dotFill: '#f9f1f2',
      radarFill: 'rgba(141, 127, 189, 0.26)',
      areaTop: 'rgba(141, 127, 189, 0.32)',
      areaBottom: 'rgba(141, 127, 189, 0.02)',
    },
    dark: {
      sage: '#efb7cb',
      grid: 'rgba(250, 224, 235, 0.12)',
      axis: '#b59ba5',
      tooltipBg: 'rgba(36, 24, 30, 0.97)',
      tooltipBorder: 'rgba(250, 224, 235, 0.22)',
      ink: '#fbeef3',
      muted: '#b59ba5',
      dotFill: '#2c1e25',
      radarFill: 'rgba(198, 182, 245, 0.26)',
      areaTop: 'rgba(198, 182, 245, 0.32)',
      areaBottom: 'rgba(198, 182, 245, 0.02)',
    },
  },
}

const META_COLOR: Record<ThemeId, Record<ColorMode, string>> = {
  monochrome: { light: '#f7f7f5', dark: '#0f0f10' },
  matcha: { light: '#f3f5ee', dark: '#10150f' },
  terracotta: { light: '#faf3ec', dark: '#18110e' },
  indigo: { light: '#f1f3fa', dark: '#0d1020' },
  rosewood: { light: '#f9f1f2', dark: '#180f13' },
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

function applyTheme(theme: ThemeId, mode: ColorMode): void {
  const root = document.documentElement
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
