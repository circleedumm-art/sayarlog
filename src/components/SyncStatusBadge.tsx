import { CheckCircle2, Cloud, HardDrive } from 'lucide-react'
import type { SyncStatus } from '../lib/store'
import { classNames } from '../lib/utils'

const SYNC_STATUS_LABEL: Record<SyncStatus, string> = {
  local: 'Local Only',
  ready: 'Ready for Firestore',
  synced: 'Synced',
}

const SYNC_STATUS_DETAIL: Record<SyncStatus, string> = {
  local: 'Your notebook is saved safely in this browser.',
  ready:
    'Firestore is optional — flip “Connect Firestore later” on to sync when credentials are ready.',
  synced: 'Changes are syncing in realtime through Firestore with offline cache.',
}

/** Small matte-glass badge that shows where the notebook currently lives. */
export function SyncStatusBadge({
  status,
  className,
  showDetail = false,
}: {
  status: SyncStatus
  className?: string
  showDetail?: boolean
}) {
  const Icon = status === 'synced' ? CheckCircle2 : status === 'ready' ? Cloud : HardDrive
  return (
    <span
      className={classNames(
        'chip px-2.5 py-1 text-[11.5px]',
        status === 'synced'
          ? 'border-sage-strong/45 bg-sage-soft/70 text-sage-strong'
          : status === 'ready'
            ? 'border-amber/45 bg-amber-soft/60 text-ink'
            : 'border-dashed text-ink-soft',
        className,
      )}
      title={SYNC_STATUS_DETAIL[status]}
    >
      <Icon size={13} aria-hidden="true" />
      {SYNC_STATUS_LABEL[status]}
      {showDetail ? (
        <span className="font-normal text-ink-mute"> · {SYNC_STATUS_DETAIL[status]}</span>
      ) : null}
    </span>
  )
}
