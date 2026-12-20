import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Theme } from '../types'

const STORAGE_KEY = 'sayarlog:theme'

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

const CHART_PALETTES: Record<Theme, ChartPalette> = {
  light: {
    sage: '#5f845e',
    grid: 'rgba(73, 68, 60, 0.10)',
    axis: '#7c808a',
    tooltipBg: 'rgba(255, 252, 247, 0.97)',
    tooltipBorder: 'rgba(73, 68, 60, 0.15)',
    ink: '#2d3138',
    muted: '#7c808a',
    dotFill: '#fdf9f3',
    radarFill: 'rgba(118, 129, 196, 0.28)',
    areaTop: 'rgba(118, 129, 196, 0.34)',
    areaBottom: 'rgba(118, 129, 196, 0.02)',
  },
  dark: {
    sage: '#b4d6b2',
    grid: 'rgba(235, 238, 246, 0.12)',
    axis: '#959ca9',
    tooltipBg: 'rgba(25, 30, 36, 0.97)',
    tooltipBorder: 'rgba(235, 238, 246, 0.22)',
    ink: '#f2f4f9',
    muted: '#959ca9',
    dotFill: '#1e232a',
    radarFill: 'rgba(174, 186, 244, 0.28)',
    areaTop: 'rgba(174, 186, 244, 0.34)',
    areaBottom: 'rgba(174, 186, 244, 0.02)',
  },
}

const META_COLOR: Record<Theme, string> = {
  light: '#F5F0E8',
  dark: '#11151A',
}

export interface ThemeContextValue {
  theme: Theme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
  palette: ChartPalette
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function readStoredTheme(): Theme | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return stored === 'light' || stored === 'dark' ? stored : null
  } catch {
    return null
  }
}

function systemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function readInitialTheme(): Theme {
  const stored = readStoredTheme()
  if (stored) return stored
  const attr = document.documentElement.dataset.theme
  if (attr === 'light' || attr === 'dark') return attr
  return systemTheme()
}

function applyTheme(theme: Theme): void {
  const root = document.documentElement
  root.dataset.theme = theme
  root.style.colorScheme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', META_COLOR[theme])
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(readInitialTheme)
  const [hasExplicitChoice, setHasExplicitChoice] = useState<boolean>(() => readStoredTheme() !== null)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  // Follow the OS preference until the person picks a theme explicitly.
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => {
      if (!hasExplicitChoice) setTheme(event.matches ? 'dark' : 'light')
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [hasExplicitChoice])

  const chooseTheme = useCallback((next: Theme) => {
    setTheme(next)
    setHasExplicitChoice(true)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Storage may be blocked; the theme still changes for this session.
    }
  }, [])

  const toggleTheme = useCallback(() => {
    chooseTheme(theme === 'light' ? 'dark' : 'light')
  }, [theme, chooseTheme])

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme: chooseTheme, toggleTheme, palette: CHART_PALETTES[theme] }),
    [theme, chooseTheme, toggleTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider>.')
  return context
}
