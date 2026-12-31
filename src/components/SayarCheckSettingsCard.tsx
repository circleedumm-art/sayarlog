import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  Upload,
} from 'lucide-react'
import { usePreferences } from '../lib/preferences'
import { useSayarCheckLive } from '../lib/sayarcheckSync'
import { normalizeSafeUrl } from '../lib/safeUrl'
import { classNames } from '../lib/utils'
import {
  DEFAULT_SAYARCHECK_BASE_URL,
  normalizeSayarCheckBaseUrl,
} from '../services/sayarcheckBridge'
import { SayarCheckImportDialog } from './SayarCheckImportDialog'

function validatePortalUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return 'Portal URL must start with http:// or https://.'
    }
    return null
  } catch {
    return 'Enter a valid portal URL, e.g. https://sayar-check.vercel.app.'
  }
}

function formatSyncedAt(value: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

/**
 * Connected Apps → SayarCheck settings card. Auto-syncs live SayarCheck exams
 * and submissions through the shared Google/Firebase account, shows live
 * stats, and keeps manual JSON import as an optional fallback.
 */
export function SayarCheckSettingsCard() {
  const { sayarCheck, setSayarCheckConfig, chime } = usePreferences()
  const live = useSayarCheckLive()
  const [baseUrlDraft, setBaseUrlDraft] = useState(sayarCheck.baseUrl)
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null,
  )
  const [importOpen, setImportOpen] = useState(false)

  useEffect(() => {
    setBaseUrlDraft(sayarCheck.baseUrl)
  }, [sayarCheck.baseUrl])

  const autoSyncOn = live.signedIn && sayarCheck.autoSync !== false
  const connected = live.connected && autoSyncOn
  const lastSyncedLabel = formatSyncedAt(live.lastSyncedAt)
  const lastImportedLabel = sayarCheck.lastImportedAt
    ? new Date(sayarCheck.lastImportedAt).toLocaleString()
    : null
  const openUrl =
    normalizeSafeUrl(baseUrlDraft) ??
    normalizeSafeUrl(sayarCheck.baseUrl) ??
    DEFAULT_SAYARCHECK_BASE_URL

  const handleAutoSyncToggle = () => {
    if (!live.signedIn) {
      setNote({
        kind: 'error',
        text: 'Sign in with Google first so SayarLog can read your SayarCheck exams and submissions.',
      })
      chime('error')
      return
    }
    const next = !autoSyncOn
    setSayarCheckConfig({ enabled: next, autoSync: next })
    setNote({
      kind: 'ok',
      text: next
        ? 'Auto-sync is on. New SayarCheck submissions will appear in SayarLog automatically.'
        : 'Auto-sync paused. You can still import a JSON export from the fallback below.',
    })
    chime('toggle')
  }

  const handleSavePortalUrl = () => {
    const baseError = validatePortalUrl(baseUrlDraft)
    if (baseError) {
      setNote({ kind: 'error', text: baseError })
      chime('error')
      return
    }
    const normalizedBase = normalizeSayarCheckBaseUrl(baseUrlDraft)
    setSayarCheckConfig({ baseUrl: normalizedBase })
    setBaseUrlDraft(normalizedBase)
    setNote({ kind: 'ok', text: 'SayarCheck portal URL saved.' })
    chime('save')
  }

  const handleSyncNow = () => {
    live.refresh()
    setNote({ kind: 'ok', text: 'Refreshing live SayarCheck exams and submissions…' })
    chime('check')
  }

  const handleDisconnect = () => {
    const normalizedBase = normalizeSayarCheckBaseUrl(baseUrlDraft)
    setSayarCheckConfig({
      enabled: false,
      autoSync: false,
      baseUrl: normalizedBase,
      syncKey: '',
      lastImportedAt: undefined,
    })
    setBaseUrlDraft(normalizedBase)
    setNote({
      kind: 'ok',
      text: 'SayarCheck disconnected. SayarLog continues to work exactly as before.',
    })
    chime('toggle')
  }

  return (
    <>
      <div
        id="sayarcheck"
        data-tint="indigo"
        className="glass card-pad scroll-mt-24 rounded-[28px]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-line bg-input text-ink-soft">
              <CheckCircle2 size={18} aria-hidden="true" />
            </span>
            <div>
              <p className="eyebrow">Connected Apps · SayarCheck</p>
              <h3 className="section-heading mt-0.5 font-display text-[21px] font-medium leading-tight text-ink">
                SayarCheck exam portal
              </h3>
              <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-ink-soft">
                Live connection to your SayarCheck exams and submissions through the same
                Google account you use for SayarLog. No sync key or JSON copy-paste needed.
              </p>
            </div>
          </div>
          <span
            className={classNames(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
              connected
                ? 'border-sage-strong/40 bg-sage-soft text-sage-strong'
                : 'border-line bg-input text-ink-mute',
            )}
          >
            <span
              className={classNames(
                'h-1.5 w-1.5 rounded-full',
                connected ? 'bg-sage-strong' : 'bg-ink-mute/50',
              )}
              aria-hidden="true"
            />
            {connected ? 'Connected' : autoSyncOn ? 'Connecting…' : 'Not Connected'}
          </span>
        </div>

        <div className="mt-4 rounded-2xl border border-line bg-input px-3.5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[13px] font-medium text-ink">
                Auto-Synced via Google Account
              </p>
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-mute">
                {live.signedIn
                  ? 'Published SayarCheck exams appear in the assign-exam dropdown, and new submissions merge into matched learners automatically.'
                  : 'Sign in with Google in SayarLog to enable automatic SayarCheck sync. You can still use the manual JSON fallback below.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoSyncOn}
              aria-label="Auto-Synced via Google Account"
              title={
                live.signedIn
                  ? 'Toggle SayarCheck auto-sync'
                  : 'Sign in with Google to enable auto-sync'
              }
              onClick={handleAutoSyncToggle}
              className={classNames('toggle', !live.signedIn && 'opacity-50')}
            >
              <span className="toggle-knob" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-input px-3.5 py-3">
            <p className="detail-label">Published SayarCheck exams</p>
            <p className="mt-1 font-display text-[26px] font-medium leading-none text-ink">
              {live.publishedTestCount}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-ink-mute">
              {live.signedIn
                ? autoSyncOn
                  ? 'Live published tests found in your SayarCheck workspace.'
                  : 'Turn on auto-sync to load published tests.'
                : 'Available after signing in with Google.'}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-input px-3.5 py-3">
            <p className="detail-label">Submissions synced</p>
            <p className="mt-1 font-display text-[26px] font-medium leading-none text-ink">
              {live.syncedSubmissionCount}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-ink-mute">
              {live.signedIn && autoSyncOn
                ? live.totalSubmissionCount > live.syncedSubmissionCount
                  ? `${live.totalSubmissionCount} live submission${live.totalSubmissionCount === 1 ? '' : 's'} found · ${live.totalSubmissionCount - live.syncedSubmissionCount} waiting for a learner match.`
                  : 'Merged into matched learners’ exam history.'
                : 'Scores merged into matched learner exam records.'}
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSyncNow}
            disabled={!live.signedIn || !autoSyncOn}
            title={
              !live.signedIn
                ? 'Sign in with Google to sync SayarCheck'
                : !autoSyncOn
                  ? 'Turn on auto-sync to refresh SayarCheck data'
                  : 'Refresh SayarCheck live data now'
            }
            className="btn btn-primary px-3.5 py-2 text-[12.5px] disabled:opacity-45"
          >
            {live.syncing ? (
              <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw size={14} aria-hidden="true" />
            )}
            Sync Now
          </button>
          <a
            href={openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-soft px-3.5 py-2 text-[12.5px] no-underline"
          >
            <ExternalLink size={14} aria-hidden="true" />
            Open SayarCheck
          </a>
          <button
            type="button"
            onClick={handleDisconnect}
            disabled={
              !sayarCheck.enabled && !sayarCheck.syncKey && sayarCheck.autoSync !== true
            }
            className="btn btn-ghost px-3.5 py-2 text-[12.5px] text-danger disabled:opacity-45"
          >
            Disconnect
          </button>
        </div>

        {live.signedIn && autoSyncOn ? (
          <p className="mt-2.5 text-[11.5px] text-ink-mute">
            {live.error
              ? 'Live sync needs attention.'
              : lastSyncedLabel
                ? `Live · Last refreshed ${lastSyncedLabel}${
                    lastImportedLabel ? ` · Last score merge ${lastImportedLabel}` : ''
                  }`
                : 'Live · Listening for SayarCheck updates'}
          </p>
        ) : null}

        {live.error ? (
          <p
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-2xl border border-danger/30 px-3.5 py-2.5 text-[12px] leading-relaxed text-danger"
          >
            <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            {live.error}
          </p>
        ) : null}

        {note ? (
          <p
            role={note.kind === 'error' ? 'alert' : 'status'}
            className={classNames(
              'mt-3 flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-[12px] leading-relaxed',
              note.kind === 'error'
                ? 'border-danger/30 text-danger'
                : 'border-sage-strong/30 bg-sage-soft/40 text-ink-soft',
            )}
          >
            {note.kind === 'error' ? (
              <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2
                size={14}
                className="mt-0.5 shrink-0 text-sage-strong"
                aria-hidden="true"
              />
            )}
            {note.text}
          </p>
        ) : null}

        <details className="group mt-4 rounded-2xl border border-line bg-input px-3.5 py-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[12px] font-medium text-ink-soft [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-1.5">
              <Upload size={13} aria-hidden="true" />
              Manual JSON import fallback
            </span>
            <ChevronDown
              size={14}
              className="text-ink-mute transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="mt-3 space-y-3 border-t border-line pt-3">
            <p className="text-[11.5px] leading-relaxed text-ink-mute">
              Optional fallback if you need to import a SayarCheck JSON export manually or
              change the portal address for generated exam links. Automatic Google-account
              sync stays the recommended path.
            </p>
            <div>
              <label htmlFor="sayarcheck-base-url" className="detail-label block">
                Portal URL
              </label>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input
                  id="sayarcheck-base-url"
                  value={baseUrlDraft}
                  onChange={(event) => {
                    setBaseUrlDraft(event.target.value)
                    setNote(null)
                  }}
                  className="field min-w-[220px] flex-1"
                  placeholder={DEFAULT_SAYARCHECK_BASE_URL}
                  autoComplete="off"
                  spellCheck={false}
                />
                <button
                  type="button"
                  onClick={handleSavePortalUrl}
                  className="btn btn-soft px-3 py-2 text-[12px]"
                >
                  <Check size={13} aria-hidden="true" />
                  Save URL
                </button>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-ink-mute">
                Defaults to{' '}
                <span className="font-medium text-ink-soft">
                  {DEFAULT_SAYARCHECK_BASE_URL}
                </span>
                . Change only if you host SayarCheck elsewhere.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="btn btn-soft px-3.5 py-2 text-[12.5px]"
              >
                <Upload size={14} aria-hidden="true" />
                Import scores from JSON
              </button>
            </div>
          </div>
        </details>
      </div>

      <SayarCheckImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
      />
    </>
  )
}
