import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  CalendarDays,
  LayoutDashboard,
  ListChecks,
  PenLine,
  RefreshCw,
  Settings,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { MY_COPY } from '../lib/copy/my'
import { browserPrefersMyanmar, type ShareLang } from '../lib/i18n'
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
    isActive: (pathname) => pathname.startsWith('/log') || pathname.startsWith('/history'),
  },
  {
    to: '/calendar',
    label: 'Calendar',
    shortLabel: 'Cal',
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
]

const SYNC_DOT: Record<SyncStatus, string> = {
  'signed-out': 'bg-ink-mute',
  syncing: 'bg-[var(--accent-secondary)]',
  synced: 'bg-[var(--accent-primary)]',
  offline: 'bg-[var(--accent-tertiary)]',
  error: 'bg-danger',
}

const SYNC_LABEL = MY_COPY.sync.statusLabelsEn

export function TopBar() {
  const { pathname } = useLocation()
  const { syncStatus, syncNow, cloudProfile } = useData()
  const [syncingNow, setSyncingNow] = useState(false)
  const accountActive = pathname.startsWith('/account')
  const lang: ShareLang =
    cloudProfile?.defaultLanguage ?? (browserPrefersMyanmar() ? 'my' : 'en')
  const syncLabel =
    lang === 'my' ? MY_COPY.sync.statusLabels[syncStatus] : SYNC_LABEL[syncStatus]
  const syncDetail =
    lang === 'my'
      ? MY_COPY.sync.statusDetails[syncStatus]
      : MY_COPY.sync.statusDetailsEn[syncStatus]
  const syncNowLabel = lang === 'my' ? MY_COPY.sync.syncNow : 'Sync now'
  const accountLabel =
    lang === 'my' ? MY_COPY.sync.accountLabel.my : MY_COPY.sync.accountLabel.en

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
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <Link
          to="/"
          aria-label="SayarLog — CEFR Student Progress & Micro-Assessment"
          className="group flex min-w-0 shrink-0 items-center gap-2.5 rounded-full pr-1"
        >
          <LogoMark className="h-8 w-8 drop-shadow-sm transition-transform duration-300 group-hover:-rotate-3 sm:h-9 sm:w-9" />
          <span className="flex min-w-0 flex-col leading-none">
            <span className="hidden truncate font-display text-[17px] font-semibold tracking-[-0.02em] text-ink min-[380px]:inline sm:text-[19px]">
              SayarLog
            </span>
            <span className="mt-1 hidden text-[10px] font-medium leading-none tracking-[0.015em] text-ink-mute lg:block">
              CEFR Student Progress &amp; Micro-Assessment
            </span>
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="desktop-primary-nav no-scrollbar mx-auto flex min-w-0 shrink items-center gap-0.5 overflow-x-auto rounded-full border border-line bg-nav p-1 backdrop-blur-md"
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
                  'relative inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-medium transition-colors duration-200 sm:h-9 sm:px-3 sm:text-[12.5px]',
                  active ? 'text-ink' : 'text-ink-soft hover:text-ink',
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="sayarlog-nav-pill"
                    className="absolute inset-0 rounded-full border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)]"
                    transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.7 }}
                  />
                ) : null}
                <Icon
                  size={15}
                  strokeWidth={1.9}
                  aria-hidden="true"
                  className={classNames(
                    'relative z-10 shrink-0',
                    active ? 'text-[var(--accent-primary)]' : 'text-ink-mute',
                  )}
                />
                <span className="relative z-10 hidden whitespace-nowrap sm:inline">
                  {item.label}
                </span>
                <span className="relative z-10 whitespace-nowrap sm:hidden">
                  {item.shortLabel}
                </span>
              </Link>
            )
          })}
        </nav>

        <button
          type="button"
          onClick={() => void handleSyncNow()}
          disabled={syncingNow}
          aria-label={syncingNow ? syncNowLabel : `${syncLabel} — ${syncNowLabel}`}
          title={`${syncLabel} — ${syncDetail} · ${syncNowLabel}`}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-glass px-2.5 text-[11.5px] font-medium text-ink-soft shadow-soft backdrop-blur-md transition-colors duration-200 hover:border-line-strong hover:text-ink disabled:opacity-70 sm:h-10"
        >
          <span
            aria-hidden="true"
            className={classNames(
              'h-2.5 w-2.5 shrink-0 rounded-full',
              SYNC_DOT[syncStatus],
            )}
          />
          <span className="hidden whitespace-nowrap sm:inline">
            {syncingNow ? (lang === 'my' ? MY_COPY.sync.syncingNow : 'Checking…') : syncLabel}
          </span>
          <RefreshCw
            size={13}
            aria-hidden="true"
            className={classNames(
              'shrink-0',
              syncingNow && 'motion-safe:animate-spin',
            )}
          />
        </button>

        <Link
          to="/account"
          aria-label={`${accountLabel} — ${syncLabel}. ${syncDetail}`}
          aria-current={accountActive ? 'page' : undefined}
          title={`${accountLabel} · ${syncLabel} — ${syncDetail}`}
          className={classNames(
            'relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-glass text-ink-soft shadow-soft backdrop-blur-md transition-colors duration-200 hover:border-line-strong hover:text-ink sm:h-10 sm:w-10',
            accountActive
              ? 'border-[var(--accent-primary-border)] text-[var(--accent-primary)]'
              : 'border-line',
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
