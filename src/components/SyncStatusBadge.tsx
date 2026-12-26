import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  HardDrive,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react'
import { MY_COPY } from '../lib/copy/my'
import { browserPrefersMyanmar, type ShareLang } from '../lib/i18n'
import type { SyncStatus } from '../lib/store'
import { classNames } from '../lib/utils'

const SYNC_STATUS_LABEL = MY_COPY.sync.statusLabelsEn
const SYNC_STATUS_DETAIL = MY_COPY.sync.statusDetailsEn

const SYNC_STATUS_ICON: Record<SyncStatus, LucideIcon> = {
  'signed-out': HardDrive,
  syncing: Cloud,
  synced: CheckCircle2,
  offline: CloudOff,
  error: AlertCircle,
}

const SYNC_STATUS_TONE: Record<SyncStatus, string> = {
  'signed-out': 'border-dashed text-ink-soft',
  syncing: 'border-indigo/40 bg-indigo-soft/50 text-ink',
  synced: 'border-sage-strong/45 bg-sage-soft/70 text-sage-strong',
  offline: 'border-amber/45 bg-amber-soft/60 text-ink',
  error: 'border-danger/40 bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] text-danger',
}

/**
 * Small matte-glass badge that shows where the notebook currently lives.
 * Renders a single language (English or Burmese) to stay compact and calm.
 */
export function SyncStatusBadge({
  status,
  className,
  showDetail = false,
  lang,
}: {
  status: SyncStatus
  className?: string
  showDetail?: boolean
  /** Active UI language; defaults to the browser language. */
  lang?: ShareLang
}) {
  const Icon = SYNC_STATUS_ICON[status] ?? RefreshCw
  const language: ShareLang = lang ?? (browserPrefersMyanmar() ? 'my' : 'en')
  const label =
    language === 'my' ? MY_COPY.sync.statusLabels[status] : SYNC_STATUS_LABEL[status]
  const detail =
    language === 'my' ? MY_COPY.sync.statusDetails[status] : SYNC_STATUS_DETAIL[status]
  return (
    <span
      className={classNames(
        'chip px-2.5 py-1 text-[11.5px]',
        language === 'my' && 'font-myanmar my-safe',
        SYNC_STATUS_TONE[status],
        className,
      )}
      title={detail}
      lang={language === 'my' ? 'my' : undefined}
    >
      <Icon size={13} aria-hidden="true" className="shrink-0" />
      <span className="min-w-0 truncate">{label}</span>
      {showDetail ? (
        <span className="min-w-0 truncate font-normal text-ink-mute"> · {detail}</span>
      ) : null}
    </span>
  )
}
