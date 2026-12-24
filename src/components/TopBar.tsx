import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  CalendarDays,
  History,
  LayoutDashboard,
  PenLine,
  RefreshCw,
  Settings,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { MY_COPY } from '../lib/copy/my'
import type { SyncStatus } from '../lib/store'
import { useData } from '../lib/store'
import { classNames } from '../lib/utils'
import { LogoMark } from './Logo'
import { ThemeToggle } from './ThemeToggle'

interface NavItem {
  to: string
  label: string
  shortLabel: string
  icon: LucideIcon
  isActive: (pathname: string) => boolean
}

const NAV_ITEMS: NavItem[] = [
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
    isActive: (pathname) => pathname.startsWith('/log'),
  },
  {
    to: '/calendar',
    label: 'Calendar',
    shortLabel: 'Cal',
    icon: CalendarDays,
    isActive: (pathname) => pathname.startsWith('/calendar'),
  },
  {
    to: '/history',
    label: 'History',
    shortLabel: 'History',
    icon: History,
    isActive: (pathname) => pathname.startsWith('/history'),
  },
  {
    to: '/settings',
    label: 'Settings',
    shortLabel: 'Settings',
    icon: Settings,
    isActive: (pathname) => pathname.startsWith('/settings'),
  },
]

const SYNC_DOT: Record<SyncStatus, string> = {
  'signed-out': 'bg-ink-mute',
  syncing: 'bg-indigo',
  synced: 'bg-sage-strong',
  offline: 'bg-amber',
  error: 'bg-danger',
}

const SYNC_LABEL: Record<SyncStatus, string> = {
  'signed-out': 'Local Only',
  syncing: 'Syncing…',
  synced: 'Synced',
  offline: 'Offline',
  error: 'Sync issue',
}

export function TopBar() {
  const { pathname } = useLocation()
  const { syncStatus, syncNow } = useData()
  const [syncingNow, setSyncingNow] = useState(false)
  const accountActive = pathname.startsWith('/account')
  const busy = syncingNow || syncStatus === 'syncing'

  const handleSyncNow = async () => {
    if (syncingNow) return
    setSyncingNow(true)
    try {
      await syncNow()
    } finally {
      setSyncingNow(false)
    }
  }

  return (
    <header className="topbar sticky top-0 z-40">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          aria-label="SayarLog — CEFR Student Progress & Micro-Assessment"
          className="group flex min-w-0 items-center gap-2.5 rounded-full pr-1"
        >
          <LogoMark className="h-8 w-8 drop-shadow-sm transition-transform duration-300 group-hover:-rotate-3 sm:h-9 sm:w-9" />
          <span className="flex min-w-0 flex-col leading-none">
            <span className="hidden truncate font-display text-[17px] font-semibold tracking-[-0.01em] text-ink min-[380px]:inline sm:text-[19px]">
              SayarLog
            </span>
            <span className="mt-1 hidden text-[10.5px] font-medium leading-none tracking-[0.01em] text-ink-mute md:block">
              CEFR Student Progress &amp; Micro-Assessment
            </span>
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="no-scrollbar mx-auto flex min-w-0 shrink items-center gap-0.5 overflow-x-auto rounded-full border border-line bg-nav p-1 backdrop-blur-md"
        >
          {NAV_ITEMS.map((item) => {
            const active = item.isActive(pathname)
            const Icon = item.icon
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={classNames(
                  'relative flex items-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-medium transition-colors duration-200 sm:px-3.5 sm:text-[13px]',
                  active ? 'text-ink' : 'text-ink-soft hover:text-ink',
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="sayarlog-nav-pill"
                    className="absolute inset-0 rounded-full border border-line bg-sage-soft"
                    transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                  />
                ) : null}
                <Icon
                  size={15}
                  strokeWidth={1.9}
                  aria-hidden="true"
                  className={classNames('relative z-10', active ? 'text-sage-strong' : 'text-ink-mute')}
                />
                <span className="relative z-10 hidden sm:inline">{item.label}</span>
                <span className="relative z-10 sm:hidden">{item.shortLabel}</span>
              </Link>
            )
          })}
        </nav>

        <button
          type="button"
          onClick={() => void handleSyncNow()}
          disabled={syncingNow}
          aria-label={`Sync now — ${SYNC_LABEL[syncStatus]}`}
          title={`Tap to sync now · ${SYNC_LABEL[syncStatus]} · ${MY_COPY.sync.statusLabels[syncStatus]}`}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line bg-glass px-2 text-[11px] font-medium text-ink-soft shadow-soft backdrop-blur-md transition-colors duration-200 hover:border-line-strong hover:text-ink disabled:opacity-70 sm:px-2.5"
        >
          <span
            aria-hidden="true"
            className={classNames(
              'h-2.5 w-2.5 shrink-0 rounded-full',
              SYNC_DOT[syncStatus],
              busy && 'animate-pulse',
            )}
          />
          <span className="hidden flex-col items-start leading-tight xl:inline-flex">
            <span>{syncingNow ? 'Syncing…' : SYNC_LABEL[syncStatus]}</span>
            <span
              lang="my"
              className="font-myanmar my-safe text-[9.5px] font-normal text-ink-mute"
            >
              {MY_COPY.sync.statusLabels[syncStatus]}
            </span>
          </span>
          <RefreshCw
            size={13}
            aria-hidden="true"
            className={classNames('shrink-0', busy && 'animate-spin')}
          />
        </button>

        <Link
          to="/account"
          aria-label={`Account & sync — ${SYNC_LABEL[syncStatus]} ${MY_COPY.sync.statusLabels[syncStatus]}`}
          aria-current={accountActive ? 'page' : undefined}
          title={`Account & sync · ${SYNC_LABEL[syncStatus]} · ${MY_COPY.sync.statusLabels[syncStatus]}`}
          className={classNames(
            'relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border bg-glass text-ink-soft shadow-soft backdrop-blur-md transition-colors duration-200 hover:border-line-strong hover:text-ink',
            accountActive ? 'border-sage-strong/60 text-sage-strong' : 'border-line',
          )}
        >
          <UserRound size={18} strokeWidth={1.8} aria-hidden="true" />
          <span
            aria-hidden="true"
            className={classNames(
              'absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-[var(--canvas)]',
              SYNC_DOT[syncStatus],
            )}
          />
        </Link>

        <ThemeToggle />
      </div>
    </header>
  )
}
