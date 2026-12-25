import { AnimatePresence, motion } from 'framer-motion'
import { Moon, Sun } from 'lucide-react'
import { usePreferences } from '../lib/preferences'
import { useTheme } from '../lib/theme'

/**
 * Quick light/dark mode toggle for the active mood theme. The choice is stored
 * with preferences and mirrored to the signed-in Firestore profile.
 */
export function ThemeToggle() {
  const { mode, toggleMode } = useTheme()
  const { chime, motionEnabled } = usePreferences()
  const isDark = mode === 'dark'
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode'

  return (
    <button
      type="button"
      onClick={() => {
        toggleMode()
        chime('toggle')
      }}
      aria-label={label}
      title={label}
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-glass text-ink-soft shadow-soft backdrop-blur-md transition-colors duration-200 hover:border-line-strong hover:text-ink sm:h-10 sm:w-10"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={mode}
          initial={motionEnabled ? { rotate: -70, opacity: 0, scale: 0.6 } : false}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={motionEnabled ? { rotate: 70, opacity: 0, scale: 0.6 } : { opacity: 0 }}
          transition={
            motionEnabled
              ? { type: 'spring', stiffness: 420, damping: 26, mass: 0.7 }
              : { duration: 0 }
          }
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
