import {
  AlertCircle,
  CheckCircle2,
  CloudOff,
  HardDrive,
  LoaderCircle,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react'
import { MY_COPY } from '../lib/copy/my'
import type { SyncStatus } from '../lib/store'
import { classNames } from '../lib/utils'

const SYNC_STATUS_LABEL: Record<SyncStatus, string> = {
  'signed-out': 'Local Only',
  syncing: 'Syncing…',
  synced: 'Synced',
  offline: 'Offline',
  error: 'Sync issue',
}

const SYNC_STATUS_DETAIL: Record<SyncStatus, string> = {
  'signed-out':
    'Saved safely in this browser. Connect Firestore from Account & sync when you are ready.',
  syncing: 'Checking authentication and syncing with Firestore…',
  synced: 'Changes are syncing in realtime through Firestore with offline cache.',
  offline: 'Offline — changes stay saved here and sync automatically when you reconnect.',
  error: 'Cloud sync needs attention — open Account & sync for the exact fix.',
}

const SYNC_STATUS_ICON: Record<SyncStatus, LucideIcon> = {
  'signed-out': HardDrive,
  syncing: LoaderCircle,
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

/** Small matte-glass badge that shows where the notebook currently lives. */
export function SyncStatusBadge({
  status,
  className,
  showDetail = false,
  showMyanmar = true,
}: {
  status: SyncStatus
  className?: string
  showDetail?: boolean
  showMyanmar?: boolean
}) {
  const Icon = SYNC_STATUS_ICON[status] ?? RefreshCw
  return (
    <span
      className={classNames(
        'chip px-2.5 py-1 text-[11.5px]',
        SYNC_STATUS_TONE[status],
        className,
      )}
      title={SYNC_STATUS_DETAIL[status]}
    >
      <Icon
        size={13}
        aria-hidden="true"
        className={status === 'syncing' ? 'animate-spin' : undefined}
      />
      {SYNC_STATUS_LABEL[status]}
      {showMyanmar ? (
        <span lang="my" className="font-myanmar my-safe text-[11px] font-normal opacity-85">
          · {MY_COPY.sync.statusLabels[status]}
        </span>
      ) : null}
      {showDetail ? (
        <span className="font-normal text-ink-mute"> · {SYNC_STATUS_DETAIL[status]}</span>
      ) : null}
    </span>
  )
}
