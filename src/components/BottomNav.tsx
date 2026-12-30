import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  LayoutDashboard,
  ListChecks,
  PenLine,
  Settings,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { usePreferences } from '../lib/preferences'
import { classNames } from '../lib/utils'

interface IslandRoute {
  to: string
  label: string
  shortLabel: string
  icon: LucideIcon
  isActive: (pathname: string) => boolean
}

const ISLAND_ROUTES: IslandRoute[] = [
  {
    to: '/',
    label: 'Dashboard',
    shortLabel: 'Home',
    icon: LayoutDashboard,
    isActive: (pathname) => pathname === '/' || pathname.startsWith('/students'),
  },
  {
    to: '/log',
    label: 'Log session',
    shortLabel: 'Log',
    icon: PenLine,
    isActive: (pathname) => pathname.startsWith('/log') || pathname.startsWith('/history'),
  },
  {
    to: '/calendar',
    label: 'Calendar',
    shortLabel: 'Calendar',
    icon: CalendarDays,
    isActive: (pathname) => pathname.startsWith('/calendar'),
  },
  {
    to: '/teaching',
    label: 'Teaching',
    shortLabel: 'Teaching',
    icon: ListChecks,
    isActive: (pathname) => pathname.startsWith('/teaching'),
  },
  {
    to: '/settings',
    label: 'Settings',
    shortLabel: 'Settings',
    icon: Settings,
    isActive: (pathname) => pathname.startsWith('/settings'),
  },
  {
    to: '/account',
    label: 'Account',
    shortLabel: 'Account',
    icon: UserRound,
    isActive: (pathname) => pathname.startsWith('/account'),
  },
]

/**
 * Compact mobile Dynamic Island navigation. Collapsed it shows the active
 * route as an icon quick pill plus an expand trigger; expanded it springs
 * into a click-driven route chooser for all six primary destinations.
 */
export function BottomNav() {
  const { pathname } = useLocation()
  const { motionEnabled } = usePreferences()
  const [expanded, setExpanded] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const active =
    ISLAND_ROUTES.find((route) => route.isActive(pathname)) ?? ISLAND_ROUTES[0]
  const ActiveIcon = active.icon
  const spring = motionEnabled
    ? { type: 'spring' as const, stiffness: 380, damping: 30, mass: 0.78 }
    : { duration: 0 }

  useEffect(() => {
    setExpanded(false)
  }, [pathname])

  useEffect(() => {
    if (!expanded) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false)
    }
    const handlePointerDown = (event: PointerEvent) => {
      const node = event.target as Node | null
      if (node && rootRef.current?.contains(node)) return
      setExpanded(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown, true)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown, true)
    }
  }, [expanded])

  return (
    <div
      ref={rootRef}
      className="bottom-island pointer-events-none fixed inset-x-0 z-50 flex justify-center px-3 md:hidden"
    >
      <motion.nav
        layout={motionEnabled}
        transition={spring}
        aria-label="Mobile primary navigation"
        className={classNames(
          'island-shell pointer-events-auto',
          expanded ? 'island-shell-expanded' : 'island-shell-collapsed',
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {expanded ? (
            <motion.div
              key="island-expanded"
              initial={motionEnabled ? { opacity: 0, scale: 0.94, y: 8 } : false}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={motionEnabled ? { opacity: 0, scale: 0.94, y: 8 } : { opacity: 0 }}
              transition={motionEnabled ? { duration: 0.18, ease: 'easeOut' } : { duration: 0 }}
              className="island-chooser"
            >
              {ISLAND_ROUTES.map((route) => {
                const isActive = route === active
                const Icon = route.icon
                return (
                  <Link
                    key={route.to}
                    to={route.to}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setExpanded(false)}
                    className={classNames(
                      'island-route',
                      isActive ? 'island-route-active' : '',
                    )}
                  >
                    <span className="island-route-icon">
                      <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <span className="truncate">{route.label}</span>
                  </Link>
                )
              })}
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Collapse navigation"
                aria-expanded="true"
                className="island-collapse"
              >
                <ChevronDown size={15} aria-hidden="true" />
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="island-collapsed"
              initial={motionEnabled ? { opacity: 0, scale: 0.96 } : false}
              animate={{ opacity: 1, scale: 1 }}
              exit={motionEnabled ? { opacity: 0, scale: 0.96 } : { opacity: 0 }}
              transition={motionEnabled ? { duration: 0.16, ease: 'easeOut' } : { duration: 0 }}
              className="island-quick"
            >
              <Link
                to={active.to}
                aria-current="page"
                aria-label={`Current page: ${active.label}`}
                className="island-active-quick relative isolate"
              >
                <span className="island-active-glow" aria-hidden="true" />
                <ActiveIcon size={17} strokeWidth={1.9} aria-hidden="true" />
                <span className="island-active-label">{active.shortLabel}</span>
              </Link>
              <button
                type="button"
                onClick={() => setExpanded(true)}
                aria-label="Open navigation menu"
                aria-expanded="false"
                aria-haspopup="true"
                className="island-expand-trigger"
              >
                <ChevronUp size={16} aria-hidden="true" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>
    </div>
  )
}
