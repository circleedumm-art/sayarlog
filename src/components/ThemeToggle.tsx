import { AnimatePresence, motion } from 'framer-motion'
import { Moon, Sun } from 'lucide-react'
import { usePreferences } from '../lib/preferences'
import { useTheme } from '../lib/theme'

/**
 * Persistent light/dark toggle. The choice is stored under
 * `sayarlog:theme` and applied before first paint by index.html.
 */
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const { chime, motionEnabled } = usePreferences()
  const isDark = theme === 'dark'
  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme'

  return (
    <button
      type="button"
      onClick={() => {
        toggleTheme()
        chime('toggle')
      }}
      aria-label={label}
      title={label}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-glass text-ink-soft shadow-soft backdrop-blur-md transition-colors duration-200 hover:border-line-strong hover:text-ink"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={motionEnabled ? { rotate: -70, opacity: 0, scale: 0.6 } : false}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={motionEnabled ? { rotate: 70, opacity: 0, scale: 0.6 } : { opacity: 0 }}
          transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
          className="inline-flex"
        >
          {isDark ? (
            <Sun size={18} strokeWidth={1.8} aria-hidden="true" />
          ) : (
            <Moon size={18} strokeWidth={1.8} aria-hidden="true" />
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}
